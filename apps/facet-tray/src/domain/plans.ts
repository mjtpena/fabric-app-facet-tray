import type { DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import {
  limits,
  type Exam,
  type PlanStatus,
  type Schema,
  type SessionKind,
  type SkillArea,
  type StudyPlan,
  type StudySession,
} from '../model';
import {
  PermissionError,
  RuleError,
  evaluateStudyPlan,
  toIsoDay,
  validateVoucherDate,
  type PlanMetrics,
} from './rules';

export interface TraySnapshot {
  nowIso: string;
  exams: Exam[];
  skillAreas: SkillArea[];
  plans: StudyPlan[];
  sessions: StudySession[];
  planMetrics: PlanMetrics[];
}

export async function loadTraySnapshot(
  store: DataStore<Schema>,
  nowIso: string = new Date().toISOString(),
): Promise<TraySnapshot> {
  const [exams, skillAreas, plans, sessions] = await Promise.all([
    store.repo('Exam').list(),
    store.repo('SkillArea').list(),
    store.repo('StudyPlan').list(),
    store.repo('StudySession').list(),
  ]);

  const examById = new Map(exams.map((e) => [e.id, e]));
  const areasByExam = new Map<string, SkillArea[]>();
  for (const a of skillAreas) {
    const list = areasByExam.get(a.examId) ?? [];
    list.push(a);
    areasByExam.set(a.examId, list);
  }
  for (const list of areasByExam.values()) {
    list.sort((a, b) => b.weightPct - a.weightPct || a.name.localeCompare(b.name));
  }

  const sessionsByPlan = new Map<string, StudySession[]>();
  for (const s of sessions) {
    const list = sessionsByPlan.get(s.planId) ?? [];
    list.push(s);
    sessionsByPlan.set(s.planId, list);
  }

  const planMetrics: PlanMetrics[] = [];
  for (const plan of plans) {
    const exam = examById.get(plan.examId);
    if (!exam) continue;
    const areas = areasByExam.get(plan.examId) ?? [];
    const pSessions = sessionsByPlan.get(plan.id) ?? [];
    planMetrics.push(evaluateStudyPlan(plan, exam, areas, pSessions, nowIso));
  }

  planMetrics.sort((a, b) => a.daysToExam - b.daysToExam || a.plan.ownerName.localeCompare(b.plan.ownerName));

  return {
    nowIso,
    exams: [...exams].sort((a, b) => a.code.localeCompare(b.code)),
    skillAreas,
    plans,
    sessions: [...sessions].sort((a, b) => b.on.localeCompare(a.on)),
    planMetrics,
  };
}

export interface CreatePlanInput {
  examId: string;
  startsOn: string;
  examOn: string;
  hoursPerWeek: number;
  voucherExpiresOn?: string | null;
  status?: PlanStatus;
}

export async function createStudyPlan(
  store: DataStore<Schema>,
  me: Person,
  input: CreatePlanInput,
): Promise<StudyPlan> {
  const exams = await store.repo('Exam').list();
  if (!exams.some((e) => e.id === input.examId)) {
    throw new RuleError('Selected exam was not found.');
  }
  if (toIsoDay(input.examOn) <= toIsoDay(input.startsOn)) {
    throw new RuleError('Exam date must be after the study start date.');
  }
  if (!Number.isFinite(input.hoursPerWeek) || input.hoursPerWeek < 1 || input.hoursPerWeek > 60) {
    throw new RuleError('Weekly study hours must be between 1 and 60.');
  }
  // Rule 5: Voucher date check
  validateVoucherDate(input.examOn, input.voucherExpiresOn);

  return store.repo('StudyPlan').create({
    examId: input.examId,
    ownerSub: me.sub,
    ownerName: me.displayName,
    startsOn: new Date(`${toIsoDay(input.startsOn)}T00:00:00.000Z`).toISOString(),
    examOn: new Date(`${toIsoDay(input.examOn)}T00:00:00.000Z`).toISOString(),
    hoursPerWeek: Math.round(input.hoursPerWeek * 4) / 4,
    voucherExpiresOn: input.voucherExpiresOn
      ? new Date(`${toIsoDay(input.voucherExpiresOn)}T00:00:00.000Z`).toISOString()
      : null,
    status: input.status ?? 'studying',
  });
}

export interface LogSessionInput {
  planId: string;
  skillAreaId: string;
  on: string;
  minutes: number;
  kind: SessionKind;
  scorePct?: number | null;
  note?: string | null;
}

export async function logStudySession(
  store: DataStore<Schema>,
  me: Person,
  input: LogSessionInput,
): Promise<StudySession> {
  const plans = await store.repo('StudyPlan').list();
  const plan = plans.find((p) => p.id === input.planId);
  if (!plan) throw new RuleError('Study plan not found.');
  if (plan.ownerSub !== me.sub) {
    throw new PermissionError('You can only log study sessions on your own plan.');
  }
  if (!Number.isInteger(input.minutes) || input.minutes < limits.minutes.min || input.minutes > limits.minutes.max) {
    throw new RuleError(`Duration must be ${limits.minutes.min}–${limits.minutes.max} minutes.`);
  }
  let score: number | null = null;
  if (input.kind === 'practice_test') {
    if (input.scorePct === null || input.scorePct === undefined || !Number.isInteger(input.scorePct) || input.scorePct < 0 || input.scorePct > 100) {
      throw new RuleError('Practice tests require a score between 0 and 100%.');
    }
    score = input.scorePct;
  }
  const cleanNote = input.note?.trim() || null;
  if (cleanNote && cleanNote.length > limits.note.max) {
    throw new RuleError(`Note must be at most ${limits.note.max} characters.`);
  }

  return store.repo('StudySession').create({
    planId: input.planId,
    skillAreaId: input.skillAreaId,
    ownerSub: me.sub,
    on: new Date(`${toIsoDay(input.on)}T12:00:00.000Z`).toISOString(),
    minutes: input.minutes,
    kind: input.kind,
    scorePct: score,
    note: cleanNote,
  });
}

export async function createExamWithAreas(
  store: DataStore<Schema>,
  me: Person,
  examInput: { code: string; title: string; passMarkPct: number; durationMin: number },
  areasInput: { name: string; weightPct: number }[],
): Promise<Exam> {
  if (!me.isAdmin) {
    throw new PermissionError('Only the Study lead can manage the exam catalogue.');
  }
  const sum = areasInput.reduce((s, a) => s + a.weightPct, 0);
  if (sum !== 100) {
    throw new RuleError(`Skill area weights must sum to 100% (currently ${sum}%).`);
  }
  const exam = await store.repo('Exam').create({
    code: examInput.code.trim(),
    title: examInput.title.trim(),
    passMarkPct: examInput.passMarkPct,
    durationMin: examInput.durationMin,
  });
  const areaRepo = store.repo('SkillArea');
  for (const a of areasInput) {
    await areaRepo.create({
      examId: exam.id,
      name: a.name.trim(),
      weightPct: a.weightPct,
    });
  }
  return exam;
}
