import type { TodayItem } from '@x10/shared/ui';

import type { PlanMetrics } from './rules';
import type { TraySnapshot } from './plans';

export type TrayLens = 'mastery' | 'time' | 'score' | 'readiness' | 'cohort';
export type TrayRole = 'candidate' | 'lead';

export interface TrayTodayItem extends TodayItem {
  targetLens: TrayLens;
  focusAreaId: string | null;
  focusPlanId?: string;
}

/**
 * Ranked Today items (3–5 clickable items) per spec:
 * - Highest-ROI study domain next (largest weighted gap)
 * - Domains below 50% pass floor
 * - Exam countdown / voucher expiry warning
 * - Overdue spaced-review practice mocks
 */
export function buildTodayItems(
  snapshot: TraySnapshot,
  activePlan: PlanMetrics | null,
  role: TrayRole,
): TrayTodayItem[] {
  const items: TrayTodayItem[] = [];
  if (!activePlan) return items;

  // 1. Highest-ROI study domain next (largest weighted gap)
  const topGap = [...activePlan.areas].sort((a, b) => b.weightedGap - a.weightedGap)[0];
  if (topGap) {
    items.push({
      id: `roi-${topGap.area.id}`,
      title: `Study ${topGap.area.name} next`,
      meta: `${topGap.area.weightPct}% weight · ${Math.round(topGap.masteryPct)}% mastery · ${topGap.allocatedWeeklyHours.toFixed(2)}h/wk`,
      severity: !topGap.isMeasured ? 'warn' : 'info',
      value: !topGap.isMeasured ? 'Unmeasured' : `${Math.round(topGap.masteryPct)}%`,
      lens: 'Mastery',
      targetLens: 'mastery',
      focusAreaId: topGap.area.id,
    });
  }

  // 2. Domains below 50% pass floor
  const below = activePlan.belowFloorAreas.sort((a, b) => a.masteryPct - b.masteryPct)[0];
  if (below && below.area.id !== topGap?.area.id) {
    items.push({
      id: `floor-${below.area.id}`,
      title: `${below.area.name} below 50% floor`,
      meta: `${Math.round(below.masteryPct)}% mastery blocks a Go verdict`,
      severity: 'bad',
      value: `${Math.round(below.masteryPct)}%`,
      lens: 'Readiness',
      targetLens: 'readiness',
      focusAreaId: below.area.id,
    });
  } else if (activePlan.belowFloorAreas.length > 0 && topGap && topGap.belowFloor) {
    // Also surface second below-floor if any
    const second = activePlan.belowFloorAreas.find((a) => a.area.id !== topGap.area.id);
    if (second) {
      items.push({
        id: `floor-${second.area.id}`,
        title: `${second.area.name} below 50% floor`,
        meta: `${Math.round(second.masteryPct)}% mastery (${second.practiceCount} tests)`,
        severity: 'bad',
        value: `${Math.round(second.masteryPct)}%`,
        lens: 'Readiness',
        targetLens: 'readiness',
        focusAreaId: second.area.id,
      });
    }
  }

  // 3. Overdue spaced review practice mock
  const overdue = [...activePlan.areas]
    .filter((a) => a.reviewOverdueDays > 0)
    .sort((a, b) => b.reviewOverdueDays - a.reviewOverdueDays)[0];
  if (overdue) {
    items.push({
      id: `review-${overdue.area.id}`,
      title: `Overdue mock: ${overdue.area.name}`,
      meta: `Review was due ${overdue.nextReviewOn} (${overdue.reviewOverdueDays}d overdue)`,
      severity: 'warn',
      value: `${overdue.reviewOverdueDays}d late`,
      lens: 'Score',
      targetLens: 'score',
      focusAreaId: overdue.area.id,
    });
  }

  // 4. Voucher expiry warning (either active plan or cohort plan when in lead role)
  const voucherTarget =
    activePlan.voucherExpiringSoon
      ? activePlan
      : role === 'lead'
        ? snapshot.planMetrics.find((p) => p.voucherExpiringSoon) ?? null
        : null;
  if (voucherTarget && voucherTarget.voucherDaysLeft !== null) {
    items.push({
      id: `voucher-${voucherTarget.plan.id}`,
      title: `Voucher expires in ${voucherTarget.voucherDaysLeft} days`,
      meta: `${voucherTarget.plan.ownerName} · ${voucherTarget.exam.code} · expires ${voucherTarget.plan.voucherExpiresOn?.slice(0, 10)}`,
      severity: 'bad',
      value: `${voucherTarget.voucherDaysLeft}d`,
      lens: role === 'lead' ? 'Cohort' : 'Readiness',
      targetLens: role === 'lead' ? 'cohort' : 'readiness',
      focusAreaId: null,
      focusPlanId: voucherTarget.plan.id,
    });
  }

  // 5. Exam countdown & feasibility
  items.push({
    id: `countdown-${activePlan.plan.id}`,
    title: `${activePlan.exam.code} exam in ${activePlan.daysToExam} days`,
    meta: `Readiness ${Math.round(activePlan.readinessPct)}% vs ${activePlan.goTargetPct}% Go · ${activePlan.slackHours >= 0 ? `+${activePlan.slackHours.toFixed(1)}h slack` : `${activePlan.slackHours.toFixed(1)}h short`}`,
    severity: activePlan.verdict === 'go' ? 'ok' : activePlan.slackHours < 0 ? 'bad' : 'info',
    value: activePlan.verdict === 'go' ? 'Go' : 'Hold',
    lens: 'Readiness',
    targetLens: 'readiness',
    focusAreaId: null,
  });

  return items.slice(0, 5);
}
