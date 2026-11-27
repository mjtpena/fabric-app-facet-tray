import { entity, int, role, text, uuid } from '@microsoft/rayfin-core';

/** Published skill area weight within an exam (weights per exam sum to 100 in domain). */
@entity()
@role('authenticated', 'read')
@role('authenticated', ['create', 'update', 'delete'])
export class SkillArea {
  @uuid() id!: string;
  @uuid() examId!: string;
  @text({ min: 2, max: 60 }) name!: string;
  @int() weightPct!: number;
}
