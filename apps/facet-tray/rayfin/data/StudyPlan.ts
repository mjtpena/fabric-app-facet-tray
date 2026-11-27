import { date, decimal, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

export const PLAN_STATUSES = ['studying', 'booked', 'passed', 'failed', 'deferred'] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

/** Candidate certification study plan. Readable by all authenticated (lead sees cohort); owner-only writes. */
@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub'],
})
@role('authenticated', 'delete', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
})
export class StudyPlan {
  @uuid() id!: string;
  @uuid() examId!: string;
  @text({ min: 1, max: 60 }) ownerSub!: string;
  @text({ min: 1, max: 100 }) ownerName!: string;
  @date() startsOn!: Date;
  @date() examOn!: Date;
  @decimal() hoursPerWeek!: number;
  @date({ optional: true }) voucherExpiresOn?: Date;
  @set('studying', 'booked', 'passed', 'failed', 'deferred') status!: PlanStatus;
}
