import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Flame } from 'lucide-react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Card,
  DataState,
  EmptyState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  SegmentedControl,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Toast,
  Tr,
} from '@x10/shared/ui';

import { SESSION_KIND_LABELS } from '../domain/config';
import { loadTraySnapshot, logStudySession } from '../domain/plans';
import { addIsoDays, spacedReviewDays, toIsoDay } from '../domain/rules';
import type { Schema, SessionKind } from '../model';

export function KilnPage() {
  const { store, me } = useApp<Schema>();
  const [params] = useSearchParams();
  const loader = useCallback(() => loadTraySnapshot(store), [store]);
  const state = useAsync(loader, [loader]);

  const myPlans = useMemo(
    () => (state.data ? state.data.planMetrics.filter((p) => p.plan.ownerSub === me.sub) : []),
    [state.data, me.sub],
  );

  const [planId, setPlanId] = useState('');
  const [areaId, setAreaId] = useState('');
  const [kind, setKind] = useState<SessionKind>('practice_test');
  const [on, setOn] = useState(() => toIsoDay(new Date()));
  const [minutes, setMinutes] = useState('45');
  const [scorePct, setScorePct] = useState('82');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const activePlan = myPlans.find((p) => p.plan.id === planId) ?? myPlans[0] ?? null;

  useEffect(() => {
    if (!planId && myPlans.length > 0) setPlanId(myPlans[0].plan.id);
  }, [planId, myPlans]);

  useEffect(() => {
    const reqArea = params.get('area');
    if (activePlan) {
      if (reqArea && activePlan.areas.some((a) => a.area.id === reqArea)) {
        setAreaId(reqArea);
      } else if (!areaId || !activePlan.areas.some((a) => a.area.id === areaId)) {
        setAreaId(activePlan.areas[0]?.area.id ?? '');
      }
    }
  }, [params, activePlan, areaId]);

  const previewReviewDays = kind === 'practice_test' ? spacedReviewDays(Number(scorePct) || 0) : null;
  const previewNextReview = previewReviewDays !== null ? addIsoDays(on, previewReviewDays) : null;

  const mySessions = useMemo(
    () => (state.data && activePlan ? state.data.sessions.filter((s) => s.planId === activePlan.plan.id).slice(0, 14) : []),
    [state.data, activePlan],
  );

  const areaNameById = useMemo(
    () => new Map((state.data?.skillAreas ?? []).map((a) => [a.id, a.name])),
    [state.data],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan || !areaId) return;
    setError(null);
    setBusy(true);
    try {
      await logStudySession(store, me, {
        planId: activePlan.plan.id,
        skillAreaId: areaId,
        on,
        minutes: Math.round(Number(minutes)),
        kind,
        scorePct: kind === 'practice_test' ? Math.round(Number(scorePct)) : null,
        note: note.trim() || null,
      });
      setNote('');
      await state.reload();
      setToast(
        kind === 'practice_test' && previewReviewDays
          ? `Practice test scored (${scorePct}%). Next spaced review in ${previewReviewDays}d.`
          : 'Study session logged.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log session.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6 py-6">
        <PageHeader
          title="Kiln"
          subtitle="Score practice tests and study sessions to polish facets and schedule spaced reviews."
        />

        <DataState
          state={state}
          isEmpty={() => myPlans.length === 0}
          empty={
            <EmptyState title="No personal study plan found" icon={<Flame size={20} />}>
              Create a plan on the Glazier's bench first, or switch persona.
            </EmptyState>
          }
        >
          {() => (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-6">
                <Card>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <SegmentedControl
                      label="Session kind"
                      size="sm"
                      fullWidth
                      value={kind}
                      onChange={(v) => setKind(v as SessionKind)}
                      options={[
                        { value: 'practice_test', label: 'Practice test' },
                        { value: 'lab', label: 'Lab' },
                        { value: 'read', label: 'Read' },
                        { value: 'flashcards', label: 'Flashcards' },
                      ]}
                    />

                    {error && <InlineError error={error} />}

                    <Field label="Skill area" htmlFor="kiln-area" required>
                      <Select id="kiln-area" value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                        {(activePlan?.areas ?? []).map((a) => (
                          <option key={a.area.id} value={a.area.id}>
                            {a.area.name} ({a.area.weightPct}% · {Math.round(a.masteryPct)}%)
                          </option>
                        ))}
                      </Select>
                    </Field>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <Field label="Date" htmlFor="kiln-date" required>
                        <Input id="kiln-date" type="date" value={on} onChange={(e) => setOn(e.target.value)} />
                      </Field>
                      <Field label="Minutes" htmlFor="kiln-min" required>
                        <Input
                          id="kiln-min"
                          type="number"
                          min={5}
                          max={480}
                          value={minutes}
                          onChange={(e) => setMinutes(e.target.value)}
                        />
                      </Field>
                      {kind === 'practice_test' && (
                        <Field label="Score (%)" htmlFor="kiln-score" required>
                          <Input
                            id="kiln-score"
                            type="number"
                            min={0}
                            max={100}
                            value={scorePct}
                            onChange={(e) => setScorePct(e.target.value)}
                          />
                        </Field>
                      )}
                    </div>

                    <Field label="Note (optional)" htmlFor="kiln-note">
                      <Input
                        id="kiln-note"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Topics missed or lab takeaways"
                      />
                    </Field>

                    {kind === 'practice_test' && previewReviewDays !== null && (
                      <StatStrip bare columns={2}>
                        <Stat label="Spaced review interval" value={`${previewReviewDays} ${previewReviewDays === 1 ? 'day' : 'days'}`} tone="brand" />
                        <Stat label="Next review due" value={previewNextReview ?? '—'} />
                      </StatStrip>
                    )}

                    <div className="flex justify-end">
                      <Button type="submit" variant="primary" busy={busy} icon={<Flame size={15} />}>
                        Record session
                      </Button>
                    </div>
                  </form>
                </Card>
              </div>

              <div className="min-w-0 lg:col-span-6">
                <Section title={`Recent sessions (${mySessions.length})`}>
                  <TableWrap label="Recent study sessions">
                    <Table density="compact">
                      <thead>
                        <tr>
                          <Th>Date</Th>
                          <Th>Skill area</Th>
                          <Th>Kind</Th>
                          <Th numeric>Min</Th>
                          <Th numeric>Score</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {mySessions.map((s) => (
                          <Tr key={s.id}>
                            <Td className="font-mono text-xs">{toIsoDay(s.on)}</Td>
                            <Td className="text-xs font-medium text-fg">{areaNameById.get(s.skillAreaId) ?? '—'}</Td>
                            <Td>
                              <Badge tone={s.kind === 'practice_test' ? 'brand' : 'neutral'} size="sm">
                                {SESSION_KIND_LABELS[s.kind]}
                              </Badge>
                            </Td>
                            <Td numeric>{s.minutes}</Td>
                            <Td numeric>{s.scorePct !== null ? `${s.scorePct}%` : '—'}</Td>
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
