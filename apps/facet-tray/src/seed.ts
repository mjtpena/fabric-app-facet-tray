import type { DataStore } from '@x10/shared/data';
import { addDays } from '@x10/shared/lib';
import type { SeedContext } from '@x10/shared/runtime';

import type { Schema, SessionKind } from './model';

/**
 * Spec seed:
 * - 2 fictional exams with 6 skill areas each (weights sum to 100)
 * - 5 candidates at different stages
 * - 46 sessions:
 *   - practice scores trending up for two candidates
 *   - one candidate flat
 *   - one with a voucher expiring in 19 days
 *   - one with an unmeasured heavy area (only 1 practice test -> 40% prior)
 */
export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const now = ctx.now;
  const examRepo = store.repo('Exam');
  const areaRepo = store.repo('SkillArea');
  const planRepo = store.repo('StudyPlan');
  const sessionRepo = store.repo('StudySession');

  // 2 exams with 6 skill areas each (weights sum to 100)
  const exam1 = await examRepo.create({
    code: 'FA-400',
    title: 'Fabric Analytics Architecture',
    passMarkPct: 70,
    durationMin: 120,
  });

  const exam2 = await examRepo.create({
    code: 'DG-310',
    title: 'Enterprise Data Governance Specialist',
    passMarkPct: 75,
    durationMin: 100,
  });

  const e1AreasDef = [
    { name: 'Lakehouse & Delta Storage', weightPct: 24 },
    { name: 'Semantic Models & DAX', weightPct: 22 },
    { name: 'Real-Time Eventstreams', weightPct: 18 },
    { name: 'Pipelines & Orchestration', weightPct: 16 },
    { name: 'Security & Row Policies', weightPct: 12 },
    { name: 'Capacity & Monitoring', weightPct: 8 },
  ];

  const e2AreasDef = [
    { name: 'Purview Catalog & Lineage', weightPct: 26 },
    { name: 'Sensitivity & DLP Controls', weightPct: 22 },
    { name: 'Data Quality Rules', weightPct: 18 },
    { name: 'Access Review & RBAC', weightPct: 14 },
    { name: 'Retention & Audit Trails', weightPct: 12 },
    { name: 'Stewardship Workflows', weightPct: 8 },
  ];

  const e1Areas = [];
  for (const a of e1AreasDef) {
    e1Areas.push(await areaRepo.create({ examId: exam1.id, ...a }));
  }
  const e2Areas = [];
  for (const a of e2AreasDef) {
    e2Areas.push(await areaRepo.create({ examId: exam2.id, ...a }));
  }

  const [lead, sam, maya] = ctx.people;

  // 5 candidates at different stages
  // 1. Sam Taylor (default candidate): FA-400, trending up, BUT heavy area 0 ("Lakehouse & Delta Storage", 24%) has only 1 practice test (unmeasured -> frosted 40% prior!)
  const planSam = await planRepo.create({
    examId: exam1.id,
    ownerSub: sam.sub,
    ownerName: sam.displayName,
    startsOn: addDays(now, -32),
    examOn: addDays(now, 34),
    hoursPerWeek: 10,
    voucherExpiresOn: addDays(now, 55),
    status: 'studying',
  });

  // 2. Maya Chen: FA-400, strong upward trend, ready for Go verdict!
  const planMaya = await planRepo.create({
    examId: exam1.id,
    ownerSub: maya.sub,
    ownerName: maya.displayName,
    startsOn: addDays(now, -45),
    examOn: addDays(now, 14),
    hoursPerWeek: 12,
    voucherExpiresOn: addDays(now, 40),
    status: 'booked',
  });

  // 3. Alex Rivera (Study lead): DG-310, voucher expiring in 19 days!
  const planLead = await planRepo.create({
    examId: exam2.id,
    ownerSub: lead.sub,
    ownerName: lead.displayName,
    startsOn: addDays(now, -28),
    examOn: addDays(now, 17),
    hoursPerWeek: 8,
    voucherExpiresOn: addDays(now, 19),
    status: 'studying',
  });

  // 4. Dev Patel: FA-400, flat scores hovering around 62%
  const planDev = await planRepo.create({
    examId: exam1.id,
    ownerSub: 'c-dev',
    ownerName: 'Dev Patel',
    startsOn: addDays(now, -38),
    examOn: addDays(now, 26),
    hoursPerWeek: 6,
    voucherExpiresOn: addDays(now, 60),
    status: 'studying',
  });

  // 5. Nora Lindqvist: DG-310, trending up steadily
  const planNora = await planRepo.create({
    examId: exam2.id,
    ownerSub: 'c-nora',
    ownerName: 'Nora Lindqvist',
    startsOn: addDays(now, -30),
    examOn: addDays(now, 29),
    hoursPerWeek: 9,
    voucherExpiresOn: null,
    status: 'studying',
  });

  // Helper to create session rows cleanly; total = 46 sessions
  const addS = (
    planId: string,
    ownerSub: string,
    skillAreaId: string,
    daysAgo: number,
    minutes: number,
    kind: SessionKind,
    scorePct: number | null,
    note: string | null = null,
  ) =>
    sessionRepo.create({
      planId,
      ownerSub,
      skillAreaId,
      on: addDays(now, -daysAgo),
      minutes,
      kind,
      scorePct,
      note,
    });

  // Sam Taylor (11 sessions): area 0 has ONLY 1 practice_test (unmeasured frosted stone!), others trending up
  await addS(planSam.id, sam.sub, e1Areas[0].id, 18, 60, 'read', null, 'Delta table optimization chapters');
  await addS(planSam.id, sam.sub, e1Areas[0].id, 9, 45, 'practice_test', 76, 'First mock only — still unmeasured');
  await addS(planSam.id, sam.sub, e1Areas[1].id, 20, 45, 'practice_test', 58, 'Initial DAX benchmark');
  await addS(planSam.id, sam.sub, e1Areas[1].id, 7, 50, 'practice_test', 78, 'Calculation groups improved');
  await addS(planSam.id, sam.sub, e1Areas[2].id, 16, 40, 'practice_test', 52, 'Eventstream windows baseline');
  await addS(planSam.id, sam.sub, e1Areas[2].id, 5, 45, 'practice_test', 68, 'KQL query practice');
  await addS(planSam.id, sam.sub, e1Areas[3].id, 14, 40, 'practice_test', 72, 'Pipeline parameterization');
  await addS(planSam.id, sam.sub, e1Areas[3].id, 3, 45, 'practice_test', 86, 'Incremental refresh lab');
  await addS(planSam.id, sam.sub, e1Areas[4].id, 12, 35, 'practice_test', 64, 'RLS policy drill');
  await addS(planSam.id, sam.sub, e1Areas[4].id, 2, 40, 'practice_test', 81, 'Workspace roles mock');
  await addS(planSam.id, sam.sub, e1Areas[5].id, 10, 30, 'lab', null, 'Capacity metrics app review');

  // Maya Chen (12 sessions): all 6 areas measured & >= 82% -> Go verdict!
  await addS(planMaya.id, maya.sub, e1Areas[0].id, 22, 50, 'practice_test', 74, 'First full Lakehouse mock');
  await addS(planMaya.id, maya.sub, e1Areas[0].id, 4, 50, 'practice_test', 91, 'Strong Direct Lake score');
  await addS(planMaya.id, maya.sub, e1Areas[1].id, 19, 45, 'practice_test', 78, 'DAX measures drill');
  await addS(planMaya.id, maya.sub, e1Areas[1].id, 3, 45, 'practice_test', 88, 'VertiPaq tuning');
  await addS(planMaya.id, maya.sub, e1Areas[2].id, 17, 45, 'practice_test', 70, 'Eventhouse mock 1');
  await addS(planMaya.id, maya.sub, e1Areas[2].id, 2, 45, 'practice_test', 85, 'Eventhouse mock 2');
  await addS(planMaya.id, maya.sub, e1Areas[3].id, 15, 40, 'practice_test', 80, 'Data Factory orchestration');
  await addS(planMaya.id, maya.sub, e1Areas[3].id, 2, 40, 'practice_test', 92, 'Clean pipeline run');
  await addS(planMaya.id, maya.sub, e1Areas[4].id, 14, 35, 'practice_test', 76, 'Object-level security');
  await addS(planMaya.id, maya.sub, e1Areas[4].id, 1, 35, 'practice_test', 89, 'Endorsement & sensitivity');
  await addS(planMaya.id, maya.sub, e1Areas[5].id, 12, 30, 'practice_test', 82, 'Smoothing & throttling');
  await addS(planMaya.id, maya.sub, e1Areas[5].id, 1, 30, 'practice_test', 94, 'Ready for exam');

  // Alex Rivera (9 sessions): voucher expiring in 19 days, mixed readiness
  await addS(planLead.id, lead.sub, e2Areas[0].id, 15, 50, 'practice_test', 72, 'Purview lineage baseline');
  await addS(planLead.id, lead.sub, e2Areas[0].id, 4, 50, 'practice_test', 84, 'Unified catalog drill');
  await addS(planLead.id, lead.sub, e2Areas[1].id, 13, 45, 'practice_test', 66, 'DLP policy rules');
  await addS(planLead.id, lead.sub, e2Areas[1].id, 5, 45, 'practice_test', 76, 'Sensitivity inheritance');
  await addS(planLead.id, lead.sub, e2Areas[2].id, 11, 40, 'practice_test', 55, 'Data quality scoring');
  await addS(planLead.id, lead.sub, e2Areas[2].id, 6, 40, 'practice_test', 61, 'Overdue spaced review');
  await addS(planLead.id, lead.sub, e2Areas[3].id, 8, 35, 'practice_test', 80, 'RBAC assignment lab');
  await addS(planLead.id, lead.sub, e2Areas[3].id, 2, 35, 'practice_test', 88, 'Access review pass');
  await addS(planLead.id, lead.sub, e2Areas[4].id, 10, 40, 'flashcards', null, 'Retention label glossary');

  // Dev Patel (7 sessions): flat scores ~62%
  await addS(planDev.id, 'c-dev', e1Areas[0].id, 21, 45, 'practice_test', 62, 'Baseline mock');
  await addS(planDev.id, 'c-dev', e1Areas[0].id, 6, 45, 'practice_test', 63, 'Flat trend');
  await addS(planDev.id, 'c-dev', e1Areas[1].id, 18, 45, 'practice_test', 60, 'DAX flat');
  await addS(planDev.id, 'c-dev', e1Areas[1].id, 5, 45, 'practice_test', 61, 'Still flat');
  await addS(planDev.id, 'c-dev', e1Areas[2].id, 14, 40, 'practice_test', 46, 'Below floor');
  await addS(planDev.id, 'c-dev', e1Areas[2].id, 4, 40, 'practice_test', 48, 'Still below 50% floor');
  await addS(planDev.id, 'c-dev', e1Areas[3].id, 9, 45, 'read', null, 'Pipeline notes');

  // Nora Lindqvist (7 sessions): trending up on DG-310
  await addS(planNora.id, 'c-nora', e2Areas[0].id, 18, 45, 'practice_test', 64, 'Catalog intro');
  await addS(planNora.id, 'c-nora', e2Areas[0].id, 3, 45, 'practice_test', 82, 'Strong jump');
  await addS(planNora.id, 'c-nora', e2Areas[1].id, 15, 45, 'practice_test', 60, 'DLP start');
  await addS(planNora.id, 'c-nora', e2Areas[1].id, 2, 45, 'practice_test', 79, 'Improved policy design');
  await addS(planNora.id, 'c-nora', e2Areas[2].id, 12, 40, 'practice_test', 68, 'DQ rules');
  await addS(planNora.id, 'c-nora', e2Areas[2].id, 2, 40, 'practice_test', 84, 'Rule coverage solid');
  await addS(planNora.id, 'c-nora', e2Areas[3].id, 6, 35, 'lab', null, 'RBAC simulation');
}
