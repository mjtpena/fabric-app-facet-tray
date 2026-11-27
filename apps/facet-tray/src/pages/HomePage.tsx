import { useCallback, useEffect, useMemo, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Dialog,
  IconButton,
  Kbd,
  Legend,
  LensBar,
  Select,
  StageMessage,
  StagePage,
  TodayPanel,
  ViewAsSwitch,
  ViewToggle,
  useHotkeys,
  useReducedMotion,
  useThemeColors,
  type LegendItem,
  type LensOption,
} from '@x10/shared/ui';

import type { Schema } from '../model';
import { loadTraySnapshot } from '../domain/plans';
import { buildTodayItems, type TrayLens, type TrayRole, type TrayTodayItem } from '../domain/today';
import { LapidaryTraySvg } from '../tray/LapidaryTraySvg';
import { StoneInspector } from '../tray/StoneInspector';
import { buildTrayPalette } from '../tray/theme';
import { TrayList } from '../tray/TrayList';

const LENSES: LensOption<TrayLens>[] = [
  { value: 'mastery', label: 'Mastery', description: 'Facet brilliance by weighted mastery (frosted = < 2 mocks)' },
  { value: 'time', label: 'Time', description: 'Study minutes logged and weekly hour cut' },
  { value: 'score', label: 'Score', description: 'Latest practice-test score and overdue spaced reviews' },
  { value: 'readiness', label: 'Readiness', description: 'Go/No-Go check against pass mark + 10% and 50% floor' },
  { value: 'cohort', label: 'Cohort', description: 'All five candidates and voucher expiry status' },
];

const ROLES: { value: TrayRole; label: string }[] = [
  { value: 'lead', label: 'Study lead' },
  { value: 'candidate', label: 'Candidate' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const colors = useThemeColors();
  const palette = useMemo(() => buildTrayPalette(colors), [colors]);
  const reduced = useReducedMotion();

  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<TrayLens>('mastery');
  const [role, setRole] = useState<TrayRole>(me.isAdmin ? 'lead' : 'candidate');
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [focusAreaId, setFocusAreaId] = useState<string | null>(null);
  const [sideOpen, setSideOpen] = useState(true);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    setRole(me.isAdmin ? 'lead' : 'candidate');
  }, [me.isAdmin]);

  const loader = useCallback(() => loadTraySnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  usePolling(state.reload, 5000);

  const snapshot = state.data ?? null;
  const effectiveRole: TrayRole = me.isAdmin ? role : 'candidate';

  const activePlan = useMemo(() => {
    if (!snapshot || snapshot.planMetrics.length === 0) return null;
    if (selectedPlanId) {
      const found = snapshot.planMetrics.find((p) => p.plan.id === selectedPlanId);
      if (found) return found;
    }
    const mine = snapshot.planMetrics.find((p) => p.plan.ownerSub === me.sub);
    if (mine) return mine;
    // Default to Sam Taylor (has frosted unmeasured heavy area + active studying)
    return snapshot.planMetrics.find((p) => p.plan.ownerSub === 'demo-sam') ?? snapshot.planMetrics[0];
  }, [snapshot, selectedPlanId, me.sub]);

  const today = useMemo(
    () => (snapshot ? buildTodayItems(snapshot, activePlan, effectiveRole) : []),
    [snapshot, activePlan, effectiveRole],
  );

  const focusedArea = useMemo(
    () => (activePlan && focusAreaId ? activePlan.areas.find((a) => a.area.id === focusAreaId) ?? null : null),
    [activePlan, focusAreaId],
  );

  const clearFocus = useCallback(() => setFocusAreaId(null), []);

  useHotkeys({
    escape: () => {
      if (shortcutsOpen) setShortcutsOpen(false);
      else clearFocus();
    },
    'shift+?': () => setShortcutsOpen((o) => !o),
  });

  const legendItems = useMemo<LegendItem[]>(() => {
    switch (lens) {
      case 'mastery':
        return [
          { label: 'Brilliant (≥ 85%)', color: palette.stoneBrilliant, shape: 'dot' },
          { label: 'Clear (70–84%)', color: palette.stoneClear, shape: 'dot' },
          { label: 'Smoky (50–69%)', color: palette.stoneSmoky, shape: 'dot' },
          { label: 'Frosted (< 2 mocks · 40% prior)', color: palette.stoneFrosted, shape: 'ring' },
          { label: 'Rough (< 50% floor)', color: palette.stoneRough, shape: 'square' },
        ];
      case 'time':
        return [
          { label: '≥ 90 min logged', color: palette.stoneBrilliant, shape: 'dot' },
          { label: '45–89 min logged', color: palette.stoneClear, shape: 'dot' },
          { label: '< 45 min logged', color: palette.stoneSmoky, shape: 'dot' },
        ];
      case 'score':
        return [
          { label: '≥ 85% latest mock', color: palette.stoneBrilliant, shape: 'dot' },
          { label: '70–84% latest mock', color: palette.stoneClear, shape: 'dot' },
          { label: '< 70% / overdue review', color: palette.warnAmber, shape: 'dot' },
        ];
      case 'readiness':
        return [
          { label: 'At or above Go target', color: palette.stoneBrilliant, shape: 'dot' },
          { label: 'Above 50% floor', color: palette.stoneClear, shape: 'dot' },
          { label: 'Below 50% floor (blocks Go)', color: palette.stoneRough, shape: 'square' },
        ];
      case 'cohort':
        return [
          { label: 'Go verdict', color: palette.okViolet, shape: 'dot' },
          { label: 'Hold / voucher warning', color: palette.warnAmber, shape: 'dot' },
          { label: 'Unmeasured stone', color: palette.stoneFrosted, shape: 'ring' },
        ];
    }
  }, [lens, palette]);

  const handleTodaySelect = (item: TrayTodayItem) => {
    setLens(item.targetLens);
    if (item.focusPlanId) setSelectedPlanId(item.focusPlanId);
    setFocusAreaId(item.focusAreaId);
    if (view === 'list') setView('stage');
  };

  const stageBg = `radial-gradient(ellipse at 44% 40%, ${palette.trayBgInner} 0%, ${palette.trayBgOuter} 100%)`;

  const metaText = activePlan
    ? `${activePlan.exam.code} · ${Math.round(activePlan.readinessPct)}% readiness (Go ≥ ${activePlan.goTargetPct}%) · ${activePlan.daysToExam}d to exam · ${activePlan.verdict === 'go' ? 'Go' : 'Hold'}`
    : 'Loading lapidary tray…';

  const stageNode =
    state.loading && !snapshot ? (
      <StageMessage title="Opening the lapidary tray…">Calculating weighted mastery, spaced reviews, and hour allocations.</StageMessage>
    ) : state.error ? (
      <StageMessage title="Unable to load Facet Tray">{state.error.message}</StageMessage>
    ) : !snapshot || !activePlan ? null : (
      <div className="relative h-full w-full">
        <LapidaryTraySvg
          snapshot={snapshot}
          activePlan={activePlan}
          lens={lens}
          focusAreaId={focusAreaId}
          reduced={reduced}
          label={`Lapidary tray for ${activePlan.plan.ownerName} studying ${activePlan.exam.code}`}
          onPickArea={setFocusAreaId}
          onPickPlan={(pid) => {
            setSelectedPlanId(pid);
            setLens('mastery');
            setFocusAreaId(null);
          }}
        />

        {focusedArea && lens !== 'cohort' && (
          <div className="pointer-events-auto absolute left-4 top-28 z-20 sm:left-6 sm:top-32">
            <StoneInspector area={focusedArea} plan={activePlan} onClose={clearFocus} />
          </div>
        )}
      </div>
    );

  return (
    <AppShell immersive>
      <StagePage
        label="Lapidary certification study tray"
        view={view}
        background={stageBg}
        title="The lapidary tray"
        meta={metaText}
        breadcrumb={
          focusedArea
            ? [
                { label: activePlan?.exam.code ?? 'Tray', onClick: clearFocus },
                { label: focusedArea.area.name },
              ]
            : [{ label: activePlan?.exam.code ?? 'Tray', onClick: clearFocus }, { label: activePlan?.plan.ownerName ?? '' }]
        }
        topRight={
          <div className="flex items-center gap-1.5">
            {snapshot && snapshot.planMetrics.length > 1 && effectiveRole === 'lead' && (
              <Select
                aria-label="Select candidate tray"
                controlSize="sm"
                value={activePlan?.plan.id ?? ''}
                onChange={(e) => {
                  setSelectedPlanId(e.target.value);
                  setFocusAreaId(null);
                }}
                className="max-w-[170px]"
              >
                {snapshot.planMetrics.map((pm) => (
                  <option key={pm.plan.id} value={pm.plan.id}>
                    {pm.plan.ownerName} ({pm.exam.code})
                  </option>
                ))}
              </Select>
            )}
            <IconButton
              label="Keyboard shortcuts"
              icon={<HelpCircle size={15} />}
              size="sm"
              variant="secondary"
              onClick={() => setShortcutsOpen(true)}
            />
            <ViewToggle
              value={view}
              onChange={setView}
              stageLabel="Tray"
              listLabel="List"
              glass={view === 'stage'}
            />
          </div>
        }
        lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} />}
        legend={<Legend title="Facet key" items={legendItems} collapsible />}
        bottomRight={me.isAdmin ? <ViewAsSwitch options={ROLES} value={role} onChange={setRole} /> : undefined}
        side={
          <TodayPanel
            bare
            items={today}
            activeId={focusAreaId ? today.find((t) => t.focusAreaId === focusAreaId)?.id ?? null : null}
            onSelect={(it) => handleTodaySelect(it as TrayTodayItem)}
          />
        }
        sideTitle="Today"
        sideCount={today.length}
        sideOpen={sideOpen}
        onSideOpenChange={setSideOpen}
        stage={stageNode}
        list={
          activePlan ? (
            <TrayList
              plan={activePlan}
              focusAreaId={focusAreaId}
              onSelect={(id) => {
                setFocusAreaId(id);
                setView('stage');
              }}
            />
          ) : null
        }
      />

      <Dialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} title="Keyboard shortcuts">
        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between py-1">
            <span className="text-muted">Switch lens (Mastery, Time, Score, Readiness, Cohort)</span>
            <span className="flex gap-1"><Kbd>1</Kbd>–<Kbd>5</Kbd></span>
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-muted">Toggle View as (Study lead / Candidate)</span>
            <Kbd>V</Kbd>
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-muted">Clear selected gemstone</span>
            <Kbd>Esc</Kbd>
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-muted">Show shortcuts</span>
            <Kbd>?</Kbd>
          </div>
        </div>
      </Dialog>
    </AppShell>
  );
}
