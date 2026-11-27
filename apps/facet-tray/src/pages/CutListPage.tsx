import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  DataState,
  Meter,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import type { Schema } from '../model';
import { loadTraySnapshot } from '../domain/plans';

export function CutListPage() {
  const { store, me } = useApp<Schema>();
  const loader = useCallback(() => loadTraySnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  const [planId, setPlanId] = useState<string>('');

  const activePlan = useMemo(() => {
    if (!state.data || state.data.planMetrics.length === 0) return null;
    if (planId) {
      const found = state.data.planMetrics.find((p) => p.plan.id === planId);
      if (found) return found;
    }
    return (
      state.data.planMetrics.find((p) => p.plan.ownerSub === me.sub) ??
      state.data.planMetrics.find((p) => p.plan.ownerSub === 'demo-sam') ??
      state.data.planMetrics[0]
    );
  }, [state.data, planId, me.sub]);

  const weeklySum = activePlan
    ? activePlan.areas.reduce((s, a) => s + a.allocatedWeeklyHours, 0)
    : 0;
  const totalSum = activePlan
    ? activePlan.areas.reduce((s, a) => s + a.allocatedTotalHours, 0)
    : 0;

  return (
    <AppShell>
      <div className="space-y-6 py-6">
        <PageHeader
          title="Cut list"
          subtitle="Weekly hour allocation per skill area rounded to exact 15-minute increments."
          actions={
            state.data && state.data.planMetrics.length > 1 ? (
              <Select
                aria-label="Choose candidate cut list"
                controlSize="sm"
                value={activePlan?.plan.id ?? ''}
                onChange={(e) => setPlanId(e.target.value)}
              >
                {state.data.planMetrics.map((pm) => (
                  <option key={pm.plan.id} value={pm.plan.id}>
                    {pm.plan.ownerName} ({pm.exam.code})
                  </option>
                ))}
              </Select>
            ) : undefined
          }
        />

        <DataState state={state}>
          {() =>
            activePlan ? (
              <div className="space-y-6">
                <StatStrip columns={4}>
                  <Stat
                    label="Weekly budget"
                    value={`${weeklySum.toFixed(2)} h`}
                    hint={`Target ${activePlan.plan.hoursPerWeek} h/wk`}
                    tone="brand"
                  />
                  <Stat
                    label="Available to exam"
                    value={`${totalSum.toFixed(2)} h`}
                    hint={`${activePlan.daysToExam} days left`}
                  />
                  <Stat
                    label="Required for Go"
                    value={`${activePlan.requiredHours.toFixed(1)} h`}
                    hint={`Target ${activePlan.goTargetPct}%`}
                  />
                  <Stat
                    label="Schedule slack"
                    value={`${activePlan.slackHours >= 0 ? '+' : ''}${activePlan.slackHours.toFixed(1)} h`}
                    tone={activePlan.slackHours >= 0 ? 'ok' : 'bad'}
                  />
                </StatStrip>

                <Section title="Weighted gap hour allocation (highest ROI first)">
                  <TableWrap label="Weekly hour allocation per skill area">
                    <Table>
                      <thead>
                        <tr>
                          <Th>Skill area</Th>
                          <Th numeric>Weight</Th>
                          <Th numeric>Mastery</Th>
                          <Th numeric>Weighted gap</Th>
                          <Th numeric>This week (h)</Th>
                          <Th numeric>To exam (h)</Th>
                          <Th>Next review</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...activePlan.areas]
                          .sort((a, b) => b.allocatedWeeklyHours - a.allocatedWeeklyHours)
                          .map((a) => (
                            <Tr key={a.area.id}>
                              <Td>
                                <div className="font-medium text-fg">{a.area.name}</div>
                                <div className="mt-1 max-w-[200px]">
                                  <Meter
                                    value={a.allocatedWeeklyHours}
                                    max={Math.max(0.25, weeklySum)}
                                    tone={!a.isMeasured ? 'warn' : a.belowFloor ? 'bad' : 'brand'}
                                    size="sm"
                                  />
                                </div>
                              </Td>
                              <Td numeric>{a.area.weightPct}%</Td>
                              <Td numeric>
                                {Math.round(a.masteryPct)}%
                                {!a.isMeasured && (
                                  <span className="ml-1 font-sans text-xs text-warn-text">(prior)</span>
                                )}
                              </Td>
                              <Td numeric>{a.weightedGap.toFixed(1)}</Td>
                              <Td numeric className="font-semibold text-fg">
                                {a.allocatedWeeklyHours.toFixed(2)}
                              </Td>
                              <Td numeric>{a.allocatedTotalHours.toFixed(2)}</Td>
                              <Td>
                                {a.nextReviewOn ? (
                                  <Badge tone={a.reviewOverdueDays > 0 ? 'warn' : 'info'}>
                                    {a.nextReviewOn}
                                    {a.reviewOverdueDays > 0 ? ` (${a.reviewOverdueDays}d late)` : ''}
                                  </Badge>
                                ) : (
                                  <Badge tone="neutral">Needs mock</Badge>
                                )}
                              </Td>
                            </Tr>
                          ))}
                      </tbody>
                    </Table>
                  </TableWrap>
                </Section>
              </div>
            ) : null
          }
        </DataState>
      </div>
    </AppShell>
  );
}
