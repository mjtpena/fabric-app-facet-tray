/**
 * App data types and runtime entity definitions. Keep in step with rayfin/data/*.ts.
 */
import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export const PLAN_STATUSES = ['studying', 'booked', 'passed', 'failed', 'deferred'] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

export const SESSION_KINDS = ['read', 'lab', 'flashcards', 'practice_test'] as const;
export type SessionKind = (typeof SESSION_KINDS)[number];

export const limits = {
  examCode: { min: 2, max: 20 },
  examTitle: { min: 3, max: 80 },
  passMarkPct: { min: 50, max: 95 },
  skillAreaName: { min: 2, max: 60 },
  weightPct: { min: 1, max: 60 },
  minutes: { min: 5, max: 480 },
  scorePct: { min: 0, max: 100 },
  note: { max: 200 },
} as const;

export interface Exam {
  id: string;
  code: string;
  title: string;
  passMarkPct: number;
  durationMin: number;
}

export interface SkillArea {
  id: string;
  examId: string;
  name: string;
  weightPct: number;
}

export interface StudyPlan {
  id: string;
  examId: string;
  ownerSub: string;
  ownerName: string;
  startsOn: string;
  examOn: string;
  hoursPerWeek: number;
  voucherExpiresOn: string | null;
  status: PlanStatus;
}

export interface StudySession {
  id: string;
  planId: string;
  skillAreaId: string;
  ownerSub: string;
  on: string;
  minutes: number;
  kind: SessionKind;
  scorePct: number | null;
  note: string | null;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Exam: Exam;
  SkillArea: SkillArea;
  StudyPlan: StudyPlan;
  StudySession: StudySession;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Exam: {
    name: 'Exam',
    fields: { id: 'uuid', code: 'text', title: 'text', passMarkPct: 'int', durationMin: 'int' },
  },
  SkillArea: {
    name: 'SkillArea',
    fields: { id: 'uuid', examId: 'uuid', name: 'text', weightPct: 'int' },
  },
  StudyPlan: {
    name: 'StudyPlan',
    fields: {
      id: 'uuid',
      examId: 'uuid',
      ownerSub: 'text',
      ownerName: 'text',
      startsOn: 'date',
      examOn: 'date',
      hoursPerWeek: 'decimal',
      voucherExpiresOn: 'date',
      status: 'text',
    },
  },
  StudySession: {
    name: 'StudySession',
    fields: {
      id: 'uuid',
      planId: 'uuid',
      skillAreaId: 'uuid',
      ownerSub: 'text',
      on: 'date',
      minutes: 'int',
      kind: 'text',
      scorePct: 'int',
      note: 'text',
    },
  },
};
