import { useCallback, useEffect, useMemo, useState } from 'react';
import { Hammer, Plus } from 'lucide-react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { addDays, useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Callout,
  Card,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Table,
  TableWrap,
  Td,
  Th,
  Toast,
  Tr,
} from '@x10/shared/ui';

import type { Schema } from '../model';
import { createStudyPlan, loadTraySnapshot } from '../domain/plans';
import { toIsoDay } from '../domain/rules';

export function BenchPage() {
  const { store, me } = useApp<Schema>();
  const loader = useCallback(() => loadTraySnapshot(store), [store]);
  const state = useAsync(loader, [loader]);

  const [examId, setExamId] = useState('');
  const [startsOn, setStartsOn] = useState(() => toIsoDay(new Date()));
  const [examOn, setExamOn] = useState(() => toIsoDay(addDays(new Date(), 42)));
  const [hoursPerWeek, setHoursPerWeek] = useState('10');
  const [voucherExpiresOn, setVoucherExpiresOn] = useState(() => toIsoDay(addDays(new Date(), 60)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!examId && state.data && state.data.exams.length > 0) {
      setExamId(state.data.exams[0].id);
    }
  }, [examId, state.data]);

  const selectedExamAreas = useMemo(
    () => (state.data ? state.data.skillAreas.filter((a) => a.examId === examId) : []),
    [state.data, examId],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await createStudyPlan(store, me, {
        examId,
        startsOn,
        examOn,
        hoursPerWeek: Number(hoursPerWeek),
        voucherExpiresOn: voucherExpiresOn.trim() || null,
      });
      await state.reload();
      setToast('Study plan created on your tray.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create plan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6 py-6">
        <PageHeader
          title="Glazier's bench"
          subtitle="Build a backwards-scheduled study plan from an exam blueprint and voucher date."
        />

        <DataState state={state}>
          {(data) => (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-6">
                <Card>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-fg">
                      <Hammer size={16} className="text-accent-11" />
                      <span>New study plan</span>
                    </div>

                    {error && <InlineError error={error} />}

                    <Field label="Certification exam" htmlFor="plan-exam" required>
                      <Select id="plan-exam" value={examId} onChange={(e) => setExamId(e.target.value)}>
                        {data.exams.map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            {ex.code} — {ex.title} (pass {ex.passMarkPct}%)
                          </option>
                        ))}
                      </Select>
                    </Field>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Start date" htmlFor="plan-start" required>
                        <Input id="plan-start" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
                      </Field>
                      <Field label="Target exam date" htmlFor="plan-exam-on" required>
                        <Input id="plan-exam-on" type="date" value={examOn} onChange={(e) => setExamOn(e.target.value)} />
                      </Field>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Study hours / week" htmlFor="plan-hours" required>
                        <Input
                          id="plan-hours"
                          type="number"
                          min={1}
                          max={60}
                          step={0.5}
                          value={hoursPerWeek}
                          onChange={(e) => setHoursPerWeek(e.target.value)}
                        />
                      </Field>
                      <Field
                        label="Voucher expiry date (optional)"
                        htmlFor="plan-voucher"
                        hint="Exam date after expiry is blocked"
                      >
                        <Input
                          id="plan-voucher"
                          type="date"
                          value={voucherExpiresOn}
                          onChange={(e) => setVoucherExpiresOn(e.target.value)}
                        />
                      </Field>
                    </div>

                    {voucherExpiresOn && examOn > voucherExpiresOn && (
                      <Callout tone="bad" title="Voucher expires before exam date">
                        Exam date ({examOn}) is after voucher expiry ({voucherExpiresOn}). Saving will be refused until adjusted.
                      </Callout>
                    )}

                    <div className="flex justify-end">
                      <Button type="submit" variant="primary" busy={busy} icon={<Plus size={15} />}>
                        Build study plan
                      </Button>
                    </div>
                  </form>
                </Card>
              </div>

              <div className="min-w-0 lg:col-span-6 space-y-4">
                <Section title={`Exam blueprint (${selectedExamAreas.length} skill areas)`}>
                  <TableWrap label="Exam skill area weights">
                    <Table density="compact">
                      <thead>
                        <tr>
                          <Th>Skill area</Th>
                          <Th numeric>Weight</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedExamAreas.map((a) => (
                          <Tr key={a.id}>
                            <Td className="font-medium text-fg">{a.name}</Td>
                            <Td numeric>{a.weightPct}%</Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableWrap>
                </Section>

                <Section title={`Active cohort plans (${data.planMetrics.length})`}>
                  <TableWrap label="Active study plans">
                    <Table density="compact">
                      <thead>
                        <tr>
                          <Th>Candidate</Th>
                          <Th>Exam</Th>
                          <Th numeric>Exam date</Th>
                          <Th>Voucher</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.planMetrics.map((pm) => (
                          <Tr key={pm.plan.id}>
                            <Td className="font-medium text-fg">{pm.plan.ownerName}</Td>
                            <Td className="font-mono text-xs">{pm.exam.code}</Td>
                            <Td numeric>{toIsoDay(pm.plan.examOn)}</Td>
                            <Td>
                              {pm.voucherExpiringSoon && pm.voucherDaysLeft !== null ? (
                                <Badge tone="warn">Expires in {pm.voucherDaysLeft}d</Badge>
                              ) : pm.plan.voucherExpiresOn ? (
                                <span className="font-mono text-xs text-muted">{toIsoDay(pm.plan.voucherExpiresOn)}</span>
                              ) : (
                                <span className="text-xs text-faint">None</span>
                              )}
                            </Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableWrap>
                </Section>
              </div>
            </div>
          )}
        </DataState>
      </div>

      {toast && <Toast message={toast} tone="ok" onDone={() => setToast(null)} />}
    </AppShell>
  );
}
