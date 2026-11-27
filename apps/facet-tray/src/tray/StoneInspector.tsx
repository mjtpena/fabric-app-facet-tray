import { Flame, Scissors, X } from 'lucide-react';
import { Badge, FloatingPanel, IconButton, LinkButton, Meter } from '@x10/shared/ui';

import { AREA_FLOOR, UNMEASURED_PRIOR } from '../domain/config';
import type { AreaMetrics, PlanMetrics } from '../domain/rules';

export interface StoneInspectorProps {
  area: AreaMetrics;
  plan: PlanMetrics;
  onClose(): void;
}

export function StoneInspector({ area, plan, onClose }: StoneInspectorProps) {
  const tone = !area.isMeasured ? 'warn' : area.belowFloor ? 'bad' : area.masteryPct >= 80 ? 'ok' : 'info';

  return (
    <FloatingPanel
      title={`${plan.exam.code} · ${area.area.weightPct}% exam weight`}
      actions={<IconButton label="Close stone inspector" icon={<X size={15} />} onClick={onClose} size="sm" />}
      className="w-[min(340px,calc(100vw-2rem))]"
    >
      <div className="space-y-3" data-testid="stone-inspector">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-fg leading-snug">{area.area.name}</h3>
          <Badge tone={tone}>
            {!area.isMeasured ? 'Frosted (unmeasured)' : area.belowFloor ? 'Below 50% floor' : 'Measured'}
          </Badge>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-lg bg-surface-sunken px-2.5 py-2 text-xs">
          <div>
            <div className="text-faint">Mastery</div>
            <div className="font-mono font-semibold text-fg num">{Math.round(area.masteryPct)}%</div>
          </div>
          <div>
            <div className="text-faint">Mocks</div>
            <div className="font-mono font-semibold text-fg num">{area.practiceCount}</div>
          </div>
          <div>
            <div className="text-faint">Weekly cut</div>
            <div className="font-mono font-semibold text-fg num">{area.allocatedWeeklyHours.toFixed(2)}h</div>
          </div>
        </div>

        <Meter
          label={`Mastery vs ${AREA_FLOOR}% floor`}
          value={Math.round(area.masteryPct)}
          max={100}
          tone={tone}
          markers={[{ value: AREA_FLOOR, label: `${AREA_FLOOR}%` }]}
          size="sm"
        />

        <div className="space-y-1 text-xs text-muted">
          <div className="flex justify-between gap-2">
            <span>Total study logged</span>
            <span className="font-mono text-fg num">{area.totalMinutes} min</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>Allocated to exam</span>
            <span className="font-mono text-fg num">{area.allocatedTotalHours.toFixed(2)} h</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>Next spaced review</span>
            <span className="font-mono text-fg num">
              {area.nextReviewOn ?? 'Log a mock'}
              {area.reviewOverdueDays > 0 && (
                <span className="ml-1 text-warn-text font-sans">({area.reviewOverdueDays}d late)</span>
              )}
            </span>
          </div>
        </div>

        {!area.isMeasured && (
          <div className="rounded-md border border-warn-line bg-warn-soft px-2.5 py-1.5 text-xs text-warn-text">
            Fewer than 2 practice tests logged ({area.practiceCount}). Readiness uses the {UNMEASURED_PRIOR}% unmeasured prior until a second mock is scored.
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <LinkButton to={`/kiln?area=${area.area.id}`} size="sm" variant="primary" icon={<Flame size={14} />}>
            Log practice test
          </LinkButton>
          <LinkButton to="/cut-list" size="sm" variant="secondary" icon={<Scissors size={14} />}>
            Cut list
          </LinkButton>
        </div>
      </div>
    </FloatingPanel>
  );
}
