import { entity, int, role, text, uuid } from '@microsoft/rayfin-core';

/** Certification exam definition. Admin-only writes enforced in src/domain. */
@entity()
@role('authenticated', 'read')
@role('authenticated', ['create', 'update', 'delete'])
export class Exam {
  @uuid() id!: string;
  @text({ min: 2, max: 20 }) code!: string;
  @text({ min: 3, max: 80 }) title!: string;
  @int() passMarkPct!: number;
  @int() durationMin!: number;
}
