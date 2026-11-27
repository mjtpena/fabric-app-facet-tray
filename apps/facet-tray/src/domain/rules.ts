import type { Exam, SkillArea, StudyPlan, StudySession } from '../model';
import {
  ALLOCATION_QUANTUM_MIN,
  AREA_FLOOR,
  GO_MARGIN,
  HOURS_PER_POINT,
  MASTERY_HALF_LIFE_DAYS,
  MIN_PRACTICE_TESTS,
  UNMEASURED_PRIOR,
  VOUCHER_WARNING_DAYS,
} from './config';

export class RuleError extends Error {
  readonly category = 'validation' as const;
  constructor(message: string) {
    super(message);
    this.name = 'RuleError';
  }
}

export class PermissionError extends Error {
  readonly category = 'permission' as const;
  constructor(message: string) {
    super(message);
    this.name = 'PermissionError';
  }
}

const DAY_MS = 86_400_000;

export function toIsoDay(dateOrIso: string | Date): string {
  const d = typeof dateOrIso === 'string' ? new Date(dateOrIso) : dateOrIso;
  return d.toISOString().slice(0, 10);
}

export function daysBetween(startIso: string, endIso: string): number {
  const a = Date.parse(`${toIsoDay(startIso)}T00:00:00Z`);
  const b = Date.parse(`${toIsoDay(endIso)}T00:00:00Z`);
  return Math.round((b - a) / DAY_MS);
}

export function addIsoDays(iso: string, deltaDays: number): string {
  const base = Date.parse(`${toIsoDay(iso)}T00:00:00Z`);
  return new Date(base + deltaDays * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Rule 4: Spaced review interval in days after a practice test.
 * < 60% -> 1d, 60–79% -> 3d, 80–89% -> 7d, >= 90% -> 14d.
 */
export function spacedReviewDays(scorePct: number): number {
  if (scorePct < 60) return 1;
  if (scorePct < 80) return 3;
  if (scorePct < 90) return 7;
  return 14;
}

/**
 * Rule 1: Mastery per area.
 * Exponentially weighted mean of practice_test scores with half-life 14 days:
 * weight = 0.5^(ageDays / 14).
 * Fewer than 2 practice tests -> unmeasured, carries UNMEASURED_PRIOR (40%).
 */
export function computeAreaMastery(
  sessions: readonly StudySession[],
  nowIso: string,
): {
  masteryPct: number;
  isMeasured: boolean;
  practiceCount: number;
  latestScorePct: number | null;
  latestPracticeOn: string | null;
  nextReviewOn: string | null;
  reviewOverdueDays: number;
} {
  const nowDay = toIsoDay(nowIso);
  const tests = sessions
    .filter((s) => s.kind === 'practice_test' && s.scorePct !== null && s.scorePct !== undefined)
    .sort((a, b) => toIsoDay(b.on).localeCompare(toIsoDay(a.on)));

  const latest = tests[0] ?? null;
  const latestScorePct = latest ? latest.scorePct! : null;
  const latestPracticeOn = latest ? toIsoDay(latest.on) : null;
  const nextReviewOn =
    latest && latestScorePct !== null
      ? addIsoDays(latestPracticeOn!, spacedReviewDays(latestScorePct))
      : null;
  const reviewOverdueDays = nextReviewOn ? Math.max(0, daysBetween(nextReviewOn, nowDay)) : 0;

  if (tests.length < MIN_PRACTICE_TESTS) {
    return {
      masteryPct: UNMEASURED_PRIOR,
      isMeasured: false,
      practiceCount: tests.length,
      latestScorePct,
      latestPracticeOn,
      nextReviewOn,
      reviewOverdueDays,
    };
  }

  let weightedSum = 0;
  let weightTotal = 0;
  for (const t of tests) {
    const ageDays = Math.max(0, daysBetween(toIsoDay(t.on), nowDay));
    const w = Math.pow(0.5, ageDays / MASTERY_HALF_LIFE_DAYS);
    weightedSum += w * t.scorePct!;
    weightTotal += w;
  }

  return {
    masteryPct: weightTotal > 0 ? weightedSum / weightTotal : UNMEASURED_PRIOR,
    isMeasured: true,
    practiceCount: tests.length,
    latestScorePct,
    latestPracticeOn,
    nextReviewOn,
    reviewOverdueDays,
  };
}

/**
 * Rule 3: Allocate available hours across skill areas proportional to need = weightPct * (1 - mastery/100),
 * using largest-remainder rounding to 15-minute increments so the total is exact.
 */
export function allocateHours(
  areas: readonly { id: string; weightPct: number; masteryPct: number }[],
  availableHours: number,
): Map<string, number> {
  const result = new Map<string, number>();
  if (areas.length === 0) return result;

  // Snap total available minutes to exact 15-minute quantum
  const totalQuanta = Math.max(0, Math.round((availableHours * 60) / ALLOCATION_QUANTUM_MIN));
  if (totalQuanta === 0) {
    for (const a of areas) result.set(a.id, 0);
    return result;
  }

  const needs = areas.map((a) => ({
    id: a.id,
    need: Math.max(0, a.weightPct * (1 - a.masteryPct / 100)),
    weightPct: a.weightPct,
  }));
  const sumNeed = needs.reduce((s, n) => s + n.need, 0);

  // If all areas are 100% mastered, distribute by weightPct
  const denom = sumNeed > 0 ? sumNeed : needs.reduce((s, n) => s + n.weightPct, 0);

  const exact = needs.map((n, idx) => {
    const share = (sumNeed > 0 ? n.need : n.weightPct) / Math.max(1, denom);
    const rawQuanta = totalQuanta * share;
    const floorQ = Math.floor(rawQuanta);
    return { id: n.id, idx, floorQ, rem: rawQuanta - floorQ };
  });

  let allocated = exact.reduce((s, e) => s + e.floorQ, 0);
  const byRemainder = [...exact].sort((a, b) => b.rem - a.rem || a.idx - b.idx);
  let i = 0;
  while (allocated < totalQuanta) {
    byRemainder[i % byRemainder.length].floorQ += 1;
    allocated += 1;
    i += 1;
  }

  for (const e of exact) {
    result.set(e.id, (e.floorQ * ALLOCATION_QUANTUM_MIN) / 60);
  }
  return result;
}

/**
 * Rule 5: Voucher expiry check.
 * Refuses examOn after voucherExpiresOn with both dates shown.
 */
export function validateVoucherDate(examOnIso: string, voucherExpiresOnIso: string | null | undefined): void {
  if (!voucherExpiresOnIso) return;
  const examDay = toIsoDay(examOnIso);
  const expDay = toIsoDay(voucherExpiresOnIso);
  if (examDay > expDay) {
    throw new RuleError(
      `Exam date (${examDay}) cannot be after the voucher expiry date (${expDay}). Move the exam earlier or renew the voucher.`,
    );
  }
}

export interface AreaMetrics {
  area: SkillArea;
  masteryPct: number;
  isMeasured: boolean;
  practiceCount: number;
  latestScorePct: number | null;
  latestPracticeOn: string | null;
  nextReviewOn: string | null;
  reviewOverdueDays: number;
  totalMinutes: number;
  sessionCount: number;
  weightedGap: number; // weightPct * (1 - masteryPct/100)
  allocatedTotalHours: number;
  allocatedWeeklyHours: number;
  belowFloor: boolean;
}

export interface PlanMetrics {
  plan: StudyPlan;
  exam: Exam;
  areas: AreaMetrics[];
  readinessPct: number;
  goTargetPct: number;
  verdict: 'go' | 'no_go';
  weakestAreas: AreaMetrics[];
  belowFloorAreas: AreaMetrics[];
  unmeasuredAreas: AreaMetrics[];
  daysToExam: number;
  weeksToExam: number;
  availableHours: number;
  requiredHours: number;
  slackHours: number;
  totalLoggedMinutes: number;
  voucherDaysLeft: number | null;
  voucherExpiringSoon: boolean;
}

/**
 * Rules 1–5 combined evaluation for a StudyPlan.
 */
export function evaluateStudyPlan(
  plan: StudyPlan,
  exam: Exam,
  examAreas: readonly SkillArea[],
  planSessions: readonly StudySession[],
  nowIso: string,
): PlanMetrics {
  const nowDay = toIsoDay(nowIso);
  const daysToExam = Math.max(0, daysBetween(nowDay, toIsoDay(plan.examOn)));
  const weeksToExam = daysToExam / 7;
  const availableHours = Math.max(0, plan.hoursPerWeek * weeksToExam);

  const sessionsByArea = new Map<string, StudySession[]>();
  for (const s of planSessions) {
    const list = sessionsByArea.get(s.skillAreaId) ?? [];
    list.push(s);
    sessionsByArea.set(s.skillAreaId, list);
  }

  const rawAreas = examAreas.map((area) => {
    const list = sessionsByArea.get(area.id) ?? [];
    const m = computeAreaMastery(list, nowIso);
    const totalMinutes = list.reduce((sum, s) => sum + s.minutes, 0);
    return {
      area,
      ...m,
      totalMinutes,
      sessionCount: list.length,
      weightedGap: area.weightPct * (1 - m.masteryPct / 100),
      belowFloor: m.masteryPct < AREA_FLOOR,
    };
  });

  const totalAlloc = allocateHours(
    rawAreas.map((a) => ({ id: a.area.id, weightPct: a.area.weightPct, masteryPct: a.masteryPct })),
    availableHours,
  );
  const weeklyAlloc = allocateHours(
    rawAreas.map((a) => ({ id: a.area.id, weightPct: a.area.weightPct, masteryPct: a.masteryPct })),
    plan.hoursPerWeek,
  );

  const areas: AreaMetrics[] = rawAreas.map((a) => ({
    ...a,
    allocatedTotalHours: totalAlloc.get(a.area.id) ?? 0,
    allocatedWeeklyHours: weeklyAlloc.get(a.area.id) ?? 0,
  }));

  // Rule 2: Readiness & Go/No-Go verdict
  const readinessPct = areas.reduce((sum, a) => sum + (a.area.weightPct * a.masteryPct) / 100, 0);
  const goTargetPct = exam.passMarkPct + GO_MARGIN;
  const belowFloorAreas = areas.filter((a) => a.belowFloor);
  const unmeasuredAreas = areas.filter((a) => !a.isMeasured);
  const verdict: 'go' | 'no_go' =
    readinessPct >= goTargetPct - 1e-6 && belowFloorAreas.length === 0 ? 'go' : 'no_go';

  const weakestAreas = [...areas].sort((a, b) => b.weightedGap - a.weightedGap).slice(0, 2);

  // Rule 3: Feasibility
  const requiredHours = areas.reduce(
    (sum, a) => sum + (a.area.weightPct / 100) * Math.max(0, goTargetPct - a.masteryPct) * HOURS_PER_POINT,
    0,
  );
  const slackHours = availableHours - requiredHours;

  // Rule 5: Voucher warning
  const voucherDaysLeft = plan.voucherExpiresOn ? daysBetween(nowDay, toIsoDay(plan.voucherExpiresOn)) : null;
  const voucherExpiringSoon = voucherDaysLeft !== null && voucherDaysLeft <= VOUCHER_WARNING_DAYS;

  return {
    plan,
    exam,
    areas,
    readinessPct,
    goTargetPct,
    verdict,
    weakestAreas,
    belowFloorAreas,
    unmeasuredAreas,
    daysToExam,
    weeksToExam,
    availableHours,
    requiredHours,
    slackHours,
    totalLoggedMinutes: planSessions.reduce((s, x) => s + x.minutes, 0),
    voucherDaysLeft,
    voucherExpiringSoon,
  };
}
