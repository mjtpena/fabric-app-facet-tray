import { date, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

export const SESSION_KINDS = ['read', 'lab', 'flashcards', 'practice_test'] as const;
export type SessionKind = (typeof SESSION_KINDS)[number];

/** Study or practice-test session belonging to a candidate's plan. */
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
export class StudySession {
  @uuid() id!: string;
  @uuid() planId!: string;
  @uuid() skillAreaId!: string;
  @text({ min: 1, max: 60 }) ownerSub!: string;
  @date() on!: Date;
  @int() minutes!: number;
  @set('read', 'lab', 'flashcards', 'practice_test') kind!: SessionKind;
  @int({ optional: true }) scorePct?: number;
  @text({ max: 200, optional: true }) note?: string;
}
