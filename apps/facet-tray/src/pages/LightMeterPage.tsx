import { useCallback, useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import { SimpleBarChart } from '@x10/shared/charts';
import {
  Badge,
  Button,
  Callout,
  DataState,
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
import { toIsoDay } from '../domain/rules';

export function LightMeterPage() {
  const { store, me } = useApp<Schema>();
  const loader = useCallback(() => loadTraySnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  const [planId, setPlanId] = useState('');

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

  const chartData = useMemo(
    () =>
      (activePlan?.areas ?? []).map((a) => ({
        area: a.area.name.length > 18 ? `${a.area.name.slice(0, 17)}…` : a.area.name,
        Mastery: Math.round(a.masteryPct),
        Target: activePlan?.goTargetPct ?? 80,
      })),
    [activePlan],
  );

  return (
    <AppShell>
      <div className="space-y-6 py-6">
        <PageHeader
          title="Light meter"
          subtitle="Honest exam readiness, Go/No-Go verdict, and cohort voucher report."
          actions={
            <div className="flex items-center gap-2 x-noprint">
              {state.data && state.data.planMetrics.length > 1 && (
                <Select
                  aria-label="Choose candidate report"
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
              )}
              <Button variant="secondary" icon={<Printer size={15} />} onClick={() => window.print()}>
                Print report
              </Button>
            </div>
          }
        />

        <DataState state={state}>
          {(data) =>
            activePlan ? (
              <div className="space-y-6">
                <Callout
                  tone={activePlan.verdict === 'go' ? 'ok' : 'warn'}
                  title={
                    activePlan.verdict === 'go'
                      ? `Verdict: GO — Ready to sit ${activePlan.exam.code}`
                      : `Verdict: HOLD — Not yet ready for ${activePlan.exam.code}`
                  }
                >
                  {activePlan.verdict === 'go'
                    ? `Weighted readiness is ${activePlan.readinessPct.toFixed(1)}% (above the ${activePlan.goTargetPct}% Go bar) and every skill area clears the 50% floor.`
                    : `Readiness is ${activePlan.readinessPct.toFixed(1)}% vs ${activePlan.goTargetPct}% Go target. Focus next on ${activePlan.weakestAreas.map((a) => `${a.area.name} (${Math.round(a.masteryPct)}%, ${a.area.weightPct}% wt)`).join(' and ')}.`}
                </Callout>

                <StatStrip columns={4}>
                  <Stat
                    label="Weighted readiness"
                    value={`${activePlan.readinessPct.toFixed(1)}%`}
                    hint={`Pass ${activePlan.exam.passMarkPct}% · Go ${activePlan.goTargetPct}%`}
                    tone={activePlan.verdict === 'go' ? 'ok' : 'brand'}
                  />
                  <Stat
                    label="Unmeasured areas"
                    value={`${activePlan.unmeasuredAreas.length} / ${activePlan.areas.length}`}
                    hint="Using 40% prior"
                    tone={activePlan.unmeasuredAreas.length > 0 ? 'warn' : 'ok'}
                  />
                  <Stat
                    label="Below 50% floor"
                    value={`${activePlan.belowFloorAreas.length}`}
                    tone={activePlan.belowFloorAreas.length > 0 ? 'bad' : 'ok'}
                  />
                  <Stat
                    label="Days to exam"
                    value={`${activePlan.daysToExam}d`}
                    hint={activePlan.plan.voucherExpiresOn ? `Voucher ${toIsoDay(activePlan.plan.voucherExpiresOn)}` : 'No voucher'}
                    tone={activePlan.voucherExpiringSoon ? 'warn' : 'neutral'}
                  />
                </StatStrip>

                <SimpleBarChart
                  title="Mastery by skill area vs Go target (%)"
                  summary="Bar chart comparing exponentially weighted mastery per skill area against the exam Go threshold."
                  data={chartData}
                  xKey="area"
                  series={[
                    { key: 'Mastery', label: 'Mastery (%)' },
                    { key: 'Target', label: 'Go target (%)' },
                  ]}
                  height={240}
                />

                <Section title="Cohort readiness &amp; voucher expiry">
                  <TableWrap label="Cohort certification readiness">
                    <Table>
                      <thead>
                        <tr>
                          <Th>Candidate</Th>
                          <Th>Exam</Th>
                          <Th numeric>Readiness</Th>
                          <Th numeric>Slack (h)</Th>
                          <Th numeric>Exam date</Th>
                          <Th>Voucher</Th>
                          <Th>Verdict</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.planMetrics.map((pm) => (
                          <Tr key={pm.plan.id} selected={pm.plan.id === activePlan.plan.id} onClick={() => setPlanId(pm.plan.id)}>
                            <Td className="font-medium text-fg">{pm.plan.ownerName}</Td>
                            <Td className="font-mono text-xs">{pm.exam.code}</Td>
                            <Td numeric>{pm.readinessPct.toFixed(1)}%</Td>
                            <Td numeric>
                              {pm.slackHours >= 0 ? '+' : ''}
                              {pm.slackHours.toFixed(1)}
                            </Td>
                            <Td numeric>{toIsoDay(pm.plan.examOn)}</Td>
                            <Td>
                              {pm.voucherExpiringSoon && pm.voucherDaysLeft !== null ? (
                                <Badge tone="warn">Expires in {pm.voucherDaysLeft}d</Badge>
                              ) : pm.plan.voucherExpiresOn ? (
                                <span className="font-mono text-xs text-muted">{toIsoDay(pm.plan.voucherExpiresOn)}</span>
                              ) : (
                                <span className="text-xs text-faint">—</span>
                              )}
                            </Td>
                            <Td>
                              <Badge tone={pm.verdict === 'go' ? 'ok' : 'warn'}>
                                {pm.verdict === 'go' ? 'Go' : 'Hold'}
                              </Badge>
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
