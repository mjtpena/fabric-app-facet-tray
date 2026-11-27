import { describe, expect, it } from 'vitest';

import type { Exam, SkillArea, StudyPlan, StudySession } from '../model';
import {
  allocateHours,
  computeAreaMastery,
  evaluateStudyPlan,
  spacedReviewDays,
  validateVoucherDate,
} from './rules';

const EXAM: Exam = {
  id: 'ex-1',
  code: 'DP-700',
  title: 'Fabric Data Engineer Associate',
  passMarkPct: 70,
  durationMin: 120,
};

const AREAS: SkillArea[] = [
  { id: 'a-1', examId: 'ex-1', name: 'Ingest & Transform', weightPct: 35 },
  { id: 'a-2', examId: 'ex-1', name: 'Lakehouse & Warehouse', weightPct: 25 },
  { id: 'a-3', examId: 'ex-1', name: 'Real-Time Intelligence', weightPct: 20 },
  { id: 'a-4', examId: 'ex-1', name: 'Security & Governance', weightPct: 20 },
];

const PLAN: StudyPlan = {
  id: 'pl-1',
  examId: 'ex-1',
  ownerSub: 'u-1',
  ownerName: 'Sam Taylor',
  startsOn: '2026-01-01T00:00:00.000Z',
  examOn: '2026-03-01T00:00:00.000Z',
  hoursPerWeek: 10,
  voucherExpiresOn: '2026-03-15T00:00:00.000Z',
  status: 'studying',
};

describe('Rule 1: Mastery per area & unmeasured prior', () => {
  it('uses 40% prior when an area has fewer than 2 practice tests (0 or 1)', () => {
    const oneTest: StudySession[] = [
      {
        id: 's-1',
        planId: 'pl-1',
        skillAreaId: 'a-1',
        ownerSub: 'u-1',
        on: '2026-02-01T00:00:00.000Z',
        minutes: 45,
        kind: 'practice_test',
        scorePct: 92,
        note: null,
      },
    ];
    const m = computeAreaMastery(oneTest, '2026-02-02');
    expect(m.isMeasured).toBe(false);
    expect(m.masteryPct).toBe(40);
  });

  it('computes exponentially weighted mean with 14-day half-life for >= 2 tests', () => {
    const twoTests: StudySession[] = [
      {
        id: 's-old',
        planId: 'pl-1',
        skillAreaId: 'a-1',
        ownerSub: 'u-1',
        on: '2026-01-19T00:00:00.000Z', // 14 days old -> weight 0.5
        minutes: 45,
        kind: 'practice_test',
        scorePct: 60,
        note: null,
      },
      {
        id: 's-new',
        planId: 'pl-1',
        skillAreaId: 'a-1',
        ownerSub: 'u-1',
        on: '2026-02-02T00:00:00.000Z', // 0 days old -> weight 1.0
        minutes: 45,
        kind: 'practice_test',
        scorePct: 90,
        note: null,
      },
    ];
    const m = computeAreaMastery(twoTests, '2026-02-02');
    expect(m.isMeasured).toBe(true);
    // (0.5 * 60 + 1.0 * 90) / 1.5 = 120 / 1.5 = 80
    expect(m.masteryPct).toBeCloseTo(80, 4);
  });
});

describe('Rule 2: Readiness & Go/No-Go boundary cases', () => {
  it('returns Go when readiness >= passMark + 10 (80%) and no area < 50%', () => {
    const sessions: StudySession[] = AREAS.flatMap((a) => [
      { id: `${a.id}-1`, planId: 'pl-1', skillAreaId: a.id, ownerSub: 'u-1', on: '2026-02-01T00:00:00.000Z', minutes: 40, kind: 'practice_test', scorePct: 80, note: null },
      { id: `${a.id}-2`, planId: 'pl-1', skillAreaId: a.id, ownerSub: 'u-1', on: '2026-02-02T00:00:00.000Z', minutes: 40, kind: 'practice_test', scorePct: 80, note: null },
    ]);
    const evalGo = evaluateStudyPlan(PLAN, EXAM, AREAS, sessions, '2026-02-02');
    expect(evalGo.readinessPct).toBeCloseTo(80, 4);
    expect(evalGo.verdict).toBe('go');
  });

  it('returns No-Go when readiness >= 80% but one area is 49% (< 50% floor)', () => {
    // 35*95 + 25*95 + 20*95 + 20*49 = 8580 / 100 = 85.8% >= 80%, but a-4 is 49%
    const scores: Record<string, number> = { 'a-1': 95, 'a-2': 95, 'a-3': 95, 'a-4': 49 };
    const sessions: StudySession[] = AREAS.flatMap((a) => [
      { id: `${a.id}-1`, planId: 'pl-1', skillAreaId: a.id, ownerSub: 'u-1', on: '2026-02-02T00:00:00.000Z', minutes: 40, kind: 'practice_test', scorePct: scores[a.id], note: null },
      { id: `${a.id}-2`, planId: 'pl-1', skillAreaId: a.id, ownerSub: 'u-1', on: '2026-02-02T00:00:00.000Z', minutes: 40, kind: 'practice_test', scorePct: scores[a.id], note: null },
    ]);
    const evalNoGo = evaluateStudyPlan(PLAN, EXAM, AREAS, sessions, '2026-02-02');
    expect(evalNoGo.readinessPct).toBeGreaterThan(80);
    expect(evalNoGo.verdict).toBe('no_go');
    expect(evalNoGo.belowFloorAreas.map((a) => a.area.id)).toEqual(['a-4']);
  });

  it('returns No-Go when all areas >= 50% but readiness is 79.9% (< passMark + 10)', () => {
    const sessions: StudySession[] = AREAS.flatMap((a) => [
      { id: `${a.id}-1`, planId: 'pl-1', skillAreaId: a.id, ownerSub: 'u-1', on: '2026-02-02T00:00:00.000Z', minutes: 40, kind: 'practice_test', scorePct: 79, note: null },
      { id: `${a.id}-2`, planId: 'pl-1', skillAreaId: a.id, ownerSub: 'u-1', on: '2026-02-02T00:00:00.000Z', minutes: 40, kind: 'practice_test', scorePct: 79, note: null },
    ]);
    const evalNoGo = evaluateStudyPlan(PLAN, EXAM, AREAS, sessions, '2026-02-02');
    expect(evalNoGo.readinessPct).toBeCloseTo(79, 4);
    expect(evalNoGo.verdict).toBe('no_go');
  });
});

describe('Rule 3: Largest-remainder 15-min hour allocation & feasibility', () => {
  it('sums exactly to available hours and favours heaviest low-mastery area', () => {
    const alloc = allocateHours(
      [
        { id: 'heavy-low', weightPct: 40, masteryPct: 40 }, // need 24
        { id: 'med-mid', weightPct: 30, masteryPct: 70 }, // need 9
        { id: 'light-high', weightPct: 30, masteryPct: 90 }, // need 3
      ],
      10,
    );
    const total = [...alloc.values()].reduce((s, v) => s + v, 0);
    expect(total).toBeCloseTo(10, 5);
    expect(alloc.get('heavy-low')!).toBeGreaterThan(alloc.get('med-mid')!);
    expect(alloc.get('med-mid')!).toBeGreaterThan(alloc.get('light-high')!);
    // Every value is a 0.25h (15-min) multiple
    for (const v of alloc.values()) {
      expect(Math.round(v * 4)).toBeCloseTo(v * 4, 6);
    }
  });

  it('computes exact feasibility: mastery 40 everywhere vs target 80 needs 60 hours', () => {
    const evalUnmeasured = evaluateStudyPlan(PLAN, EXAM, AREAS, [], '2026-02-01');
    expect(evalUnmeasured.readinessPct).toBeCloseTo(40, 4);
    expect(evalUnmeasured.requiredHours).toBeCloseTo(60, 4);
  });
});

describe('Rule 4: Spaced review intervals', () => {
  it('maps 59, 60, 79, 80, 89, 90 to 1, 3, 3, 7, 7, 14 days', () => {
    expect(spacedReviewDays(59)).toBe(1);
    expect(spacedReviewDays(60)).toBe(3);
    expect(spacedReviewDays(79)).toBe(3);
    expect(spacedReviewDays(80)).toBe(7);
    expect(spacedReviewDays(89)).toBe(7);
    expect(spacedReviewDays(90)).toBe(14);
  });
});

describe('Rule 5: Voucher expiry validation', () => {
  it('refuses examOn after voucherExpiresOn with both dates shown', () => {
    expect(() => validateVoucherDate('2026-03-20', '2026-03-15')).toThrow(/2026-03-20.*2026-03-15/);
    expect(() => validateVoucherDate('2026-03-15', '2026-03-15')).not.toThrow();
  });
});
