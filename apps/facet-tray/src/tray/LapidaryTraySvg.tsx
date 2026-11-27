import { useMemo } from 'react';
import { useThemeColors } from '@x10/shared/ui';

import type { AreaMetrics, PlanMetrics } from '../domain/rules';
import type { TrayLens } from '../domain/today';
import type { TraySnapshot } from '../domain/plans';
import { buildTrayPalette, type TrayPalette } from './theme';

export interface LapidaryTraySvgProps {
  snapshot: TraySnapshot;
  activePlan: PlanMetrics;
  lens: TrayLens;
  focusAreaId: string | null;
  reduced: boolean;
  label: string;
  onPickArea(areaId: string | null): void;
  onPickPlan(planId: string): void;
}

interface CellRect {
  area: AreaMetrics;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Deterministic proportional 2-row lapidary compartment layout.
 * Compartment area is strictly proportional to each skill area's exam weightPct.
 */
function layoutCompartments(
  areas: readonly AreaMetrics[],
  x0: number,
  y0: number,
  width: number,
  height: number,
): CellRect[] {
  if (areas.length === 0) return [];
  const sorted = [...areas].sort((a, b) => b.area.weightPct - a.area.weightPct);
  const split = Math.ceil(sorted.length / 2);
  const topRow = sorted.slice(0, split);
  const botRow = sorted.slice(split);

  const topWeight = topRow.reduce((s, a) => s + a.area.weightPct, 0);
  const botWeight = botRow.reduce((s, a) => s + a.area.weightPct, 0);
  const totalW = Math.max(1, topWeight + botWeight);

  const topH = botRow.length > 0 ? height * (topWeight / totalW) : height;
  const botH = height - topH;

  const rects: CellRect[] = [];
  let cx = x0;
  for (const a of topRow) {
    const w = width * (a.area.weightPct / Math.max(1, topWeight));
    rects.push({ area: a, x: cx, y: y0, w, h: topH });
    cx += w;
  }
  cx = x0;
  for (const a of botRow) {
    const w = width * (a.area.weightPct / Math.max(1, botWeight));
    rects.push({ area: a, x: cx, y: y0 + topH, w, h: botH });
    cx += w;
  }
  return rects;
}

/** Draw an octagonal brilliant gemstone or frosted unpolished ore stone inside a compartment. */
function Gemstone({
  rect,
  lens,
  focused,
  p,
}: {
  rect: CellRect;
  lens: TrayLens;
  focused: boolean;
  p: TrayPalette;
}) {
  const { area } = rect;
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2 - 8;
  const maxR = Math.min(rect.w * 0.34, rect.h * 0.31, 68);
  const r = Math.max(22, maxR);

  // Determine stone fill & brilliance from lens & mastery
  let fill = p.stoneClear;
  let brilliance = 0.65;

  if (!area.isMeasured) {
    fill = p.stoneFrosted;
    brilliance = 0.16;
  } else if (lens === 'time') {
    brilliance = Math.min(1, 0.25 + area.totalMinutes / 140);
    fill = area.totalMinutes >= 90 ? p.stoneBrilliant : area.totalMinutes >= 45 ? p.stoneClear : p.stoneSmoky;
  } else if (lens === 'score') {
    const sc = area.latestScorePct ?? 40;
    brilliance = sc / 100;
    fill = sc >= 85 ? p.stoneBrilliant : sc >= 70 ? p.stoneClear : sc >= 50 ? p.stoneSmoky : p.stoneRough;
  } else if (lens === 'readiness') {
    brilliance = area.belowFloor ? 0.2 : area.masteryPct >= 80 ? 0.95 : 0.6;
    fill = area.belowFloor ? p.stoneRough : area.masteryPct >= 80 ? p.stoneBrilliant : p.stoneClear;
  } else {
    // Mastery vs weight (default)
    if (area.masteryPct >= 85) {
      fill = p.stoneBrilliant;
      brilliance = 0.96;
    } else if (area.masteryPct >= 70) {
      fill = p.stoneClear;
      brilliance = 0.72;
    } else if (area.masteryPct >= 50) {
      fill = p.stoneSmoky;
      brilliance = 0.44;
    } else {
      fill = p.stoneRough;
      brilliance = 0.24;
    }
  }

  // Outer octagon vertices
  const outerPts = Array.from({ length: 8 }, (_, i) => {
    const ang = (i * Math.PI) / 4 + Math.PI / 8;
    const jitter = !area.isMeasured ? (i % 2 === 0 ? 0.92 : 1.04) : 1;
    return [cx + Math.cos(ang) * r * jitter, cy + Math.sin(ang) * r * 0.86 * jitter] as const;
  });
  const tableScale = area.isMeasured ? 0.54 : 0.44;
  const innerPts = outerPts.map(([x, y]) => [cx + (x - cx) * tableScale, cy + (y - cy) * tableScale] as const);

  const toStr = (pts: readonly (readonly [number, number])[]) =>
    pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  return (
    <g>
      {/* Subtle drop shadow onto velvet */}
      <ellipse cx={cx} cy={cy + r * 0.78} rx={r * 0.85} ry={r * 0.22} fill="#000000" fillOpacity={p.isDark ? 0.45 : 0.16} />

      {/* Focus halo */}
      {focused && (
        <polygon
          points={toStr(
            outerPts.map(([x, y]) => [cx + (x - cx) * 1.15, cy + (y - cy) * 1.15] as const),
          )}
          fill="none"
          stroke={p.brassHighlight}
          strokeWidth={2}
          strokeDasharray="5 3"
        />
      )}

      {/* Crown & pavilion facets */}
      {outerPts.map((pt, i) => {
        const next = outerPts[(i + 1) % 8];
        const inA = innerPts[i];
        const inB = innerPts[(i + 1) % 8];
        const shade = i === 0 || i === 7 ? 0.34 : i === 1 || i === 6 ? 0.18 : i === 3 || i === 4 ? -0.22 : -0.06;
        const opacity = Math.max(0.28, Math.min(0.98, 0.58 + shade * brilliance));
        return (
          <polygon
            key={i}
            points={`${pt[0].toFixed(1)},${pt[1].toFixed(1)} ${next[0].toFixed(1)},${next[1].toFixed(1)} ${inB[0].toFixed(1)},${inB[1].toFixed(1)} ${inA[0].toFixed(1)},${inA[1].toFixed(1)}`}
            fill={fill}
            fillOpacity={opacity}
            stroke={area.isMeasured ? p.specular : p.brassDim}
            strokeOpacity={area.isMeasured ? 0.35 * brilliance : 0.35}
            strokeWidth={0.8}
          />
        );
      })}

      {/* Center table facet */}
      <polygon
        points={toStr(innerPts)}
        fill={fill}
        fillOpacity={area.isMeasured ? 0.88 : 0.52}
        stroke={p.specular}
        strokeOpacity={area.isMeasured ? 0.55 * brilliance : 0.25}
        strokeWidth={1}
      />

      {/* Frosted hatch overlay for unmeasured stones (< 2 practice tests) */}
      {!area.isMeasured && (
        <polygon points={toStr(outerPts)} fill="url(#ft-frosted)" fillOpacity={0.55} />
      )}

      {/* Crisp specular highlight glint for polished measured stones */}
      {area.isMeasured && brilliance >= 0.65 && (
        <g opacity={brilliance}>
          <polygon
            points={`${(cx - r * 0.28).toFixed(1)},${(cy - r * 0.26).toFixed(1)} ${(cx + r * 0.08).toFixed(1)},${(cy - r * 0.34).toFixed(1)} ${(cx - r * 0.05).toFixed(1)},${(cy - r * 0.06).toFixed(1)}`}
            fill={p.specular}
            fillOpacity={0.48}
          />
          {brilliance >= 0.85 && (
            <path
              d={`M ${cx - r * 0.3} ${cy - r * 0.28} l 0 -8 m -4 4 l 8 0`}
              stroke={p.specular}
              strokeWidth={1.3}
              strokeLinecap="round"
            />
          )}
        </g>
      )}
    </g>
  );
}

export function LapidaryTraySvg({
  snapshot,
  activePlan,
  lens,
  focusAreaId,
  label,
  onPickArea,
  onPickPlan,
}: LapidaryTraySvgProps) {
  const colors = useThemeColors();
  const p = useMemo(() => buildTrayPalette(colors), [colors]);

  const W = 1040;
  const H = 620;
  const padX = 56;
  const padY = 82;
  const trayW = W - padX * 2;
  const trayH = H - padY - 76;

  const cells = useMemo(
    () => layoutCompartments(activePlan.areas, padX + 12, padY + 12, trayW - 24, trayH - 24),
    [activePlan.areas, padX, padY, trayW, trayH],
  );

  // Cohort lens: render all 5 candidates as mini velvet trays
  if (lens === 'cohort') {
    return (
      <div
        className="relative h-full w-[calc(100%-var(--side-w,0px))] select-none overflow-hidden"
        data-testid="facet-tray-svg"
        data-lens="cohort"
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`${label} — cohort overview`} className="h-full w-full">
          <defs>
            <radialGradient id="ft-vignette" cx="50%" cy="45%" r="65%">
              <stop offset="0%" stopColor={p.trayBgInner} />
              <stop offset="100%" stopColor={p.trayBgOuter} />
            </radialGradient>
          </defs>
          <rect x={0} y={0} width={W} height={H} fill="url(#ft-vignette)" />

          {snapshot.planMetrics.map((pm, idx) => {
            const col = idx % 3;
            const row = Math.floor(idx / 3);
            const cardW = 296;
            const cardH = 210;
            const x = 58 + col * (cardW + 22);
            const y = 96 + row * (cardH + 22);
            const isSelected = pm.plan.id === activePlan.plan.id;

            return (
              <g
                key={pm.plan.id}
                role="button"
                tabIndex={0}
                className="cursor-pointer outline-none"
                aria-label={`${pm.plan.ownerName} (${pm.exam.code}, readiness ${Math.round(pm.readinessPct)}%)`}
                onClick={() => onPickPlan(pm.plan.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onPickPlan(pm.plan.id);
                  }
                }}
              >
                <rect
                  x={x}
                  y={y}
                  width={cardW}
                  height={cardH}
                  rx={12}
                  fill={p.velvetWell}
                  stroke={isSelected ? p.brassHighlight : p.brassStroke}
                  strokeWidth={isSelected ? 2.4 : 1.2}
                />
                <text x={x + 16} y={y + 28} fill={p.textPrimary} fontSize={14} fontWeight={600}>
                  {pm.plan.ownerName}
                </text>
                <text x={x + 16} y={y + 46} fill={p.textMuted} fontSize={11.5}>
                  {pm.exam.code} · {pm.daysToExam}d to exam
                </text>
                <text
                  x={x + cardW - 16}
                  y={y + 30}
                  textAnchor="end"
                  fill={pm.verdict === 'go' ? p.okViolet : p.warnAmber}
                  fontSize={13}
                  fontWeight={700}
                >
                  {Math.round(pm.readinessPct)}% · {pm.verdict === 'go' ? 'GO' : 'HOLD'}
                </text>

                {/* 6 mini gemstones representing the candidate's skill areas */}
                {pm.areas.map((a, aIdx) => {
                  const gx = x + 36 + aIdx * 44;
                  const gy = y + 116;
                  const gr = 10 + (a.area.weightPct / 26) * 8;
                  const colStone = !a.isMeasured
                    ? p.stoneFrosted
                    : a.masteryPct >= 80
                      ? p.stoneBrilliant
                      : a.masteryPct >= 50
                        ? p.stoneClear
                        : p.stoneRough;
                  return (
                    <g key={a.area.id}>
                      <polygon
                        points={`${gx},${gy - gr} ${gx + gr * 0.85},${gy} ${gx},${gy + gr} ${gx - gr * 0.85},${gy}`}
                        fill={colStone}
                        fillOpacity={!a.isMeasured ? 0.45 : 0.9}
                        stroke={p.specular}
                        strokeOpacity={0.35}
                        strokeWidth={0.8}
                      />
                      <text x={gx} y={gy + gr + 16} textAnchor="middle" fill={p.textMuted} fontSize={9.5}>
                        {Math.round(a.masteryPct)}%
                      </text>
                    </g>
                  );
                })}

                {pm.voucherExpiringSoon && pm.voucherDaysLeft !== null && (
                  <text x={x + 16} y={y + cardH - 16} fill={p.warnAmber} fontSize={11} fontWeight={600}>
                    Voucher expires in {pm.voucherDaysLeft}d
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-[calc(100%-var(--side-w,0px))] select-none overflow-hidden"
      data-testid="facet-tray-svg"
      data-lens={lens}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={label}
        className="h-full w-full"
        onClick={(e) => {
          if (e.target === e.currentTarget) onPickArea(null);
        }}
      >
        <defs>
          <radialGradient id="ft-vignette" cx="46%" cy="44%" r="68%">
            <stop offset="0%" stopColor={p.trayBgInner} />
            <stop offset="100%" stopColor={p.trayBgOuter} />
          </radialGradient>
          <pattern id="ft-frosted" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke={p.specular} strokeWidth="1.5" strokeOpacity="0.45" />
          </pattern>
        </defs>

        {/* Velvet studio backdrop */}
        <rect x={0} y={0} width={W} height={H} fill="url(#ft-vignette)" />

        {/* Outer brass-rimmed jeweller's sorting tray */}
        <rect
          x={padX}
          y={padY}
          width={trayW}
          height={trayH}
          rx={14}
          fill={p.velvetWell}
          stroke={p.brassStroke}
          strokeWidth={2.5}
        />
        <rect
          x={padX + 6}
          y={padY + 6}
          width={trayW - 12}
          height={trayH - 12}
          rx={10}
          fill="none"
          stroke={p.brassHighlight}
          strokeOpacity={0.35}
          strokeWidth={1}
        />

        {/* Brass-divided skill-area compartments & gemstones */}
        {cells.map((cell) => {
          const { area } = cell;
          const focused = focusAreaId === area.area.id;
          const secondaryMetric =
            lens === 'time'
              ? `${area.totalMinutes} min · ${area.allocatedWeeklyHours.toFixed(2)}h/wk`
              : lens === 'score'
                ? area.latestScorePct !== null
                  ? `Latest ${area.latestScorePct}%${area.reviewOverdueDays > 0 ? ` · ${area.reviewOverdueDays}d late` : ''}`
                  : 'No mock yet'
                : lens === 'readiness'
                  ? area.belowFloor
                    ? `Below 50% floor (${Math.round(area.masteryPct)}%)`
                    : `${Math.round(area.masteryPct)}% · ${area.isMeasured ? 'Measured' : '40% prior'}`
                  : area.isMeasured
                    ? `${Math.round(area.masteryPct)}% mastery · ${area.practiceCount} mocks`
                    : `40% prior (frosted · ${area.practiceCount} mock)`;

          return (
            <g
              key={area.area.id}
              data-testid={`stone-pane-${area.area.id}`}
              data-area-name={area.area.name}
              data-measured={area.isMeasured ? 'true' : 'false'}
              data-frosted={!area.isMeasured ? 'true' : 'false'}
              data-mastery={Math.round(area.masteryPct)}
              data-weight={area.area.weightPct}
              role="button"
              tabIndex={0}
              aria-label={`${area.area.name}, ${area.area.weightPct}% weight, ${Math.round(area.masteryPct)}% mastery${!area.isMeasured ? ', frosted unmeasured prior' : ''}`}
              className="cursor-pointer outline-none"
              onClick={(e) => {
                e.stopPropagation();
                onPickArea(area.area.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onPickArea(area.area.id);
                }
              }}
            >
              {/* Velvet compartment */}
              <rect
                x={cell.x + 3}
                y={cell.y + 3}
                width={cell.w - 6}
                height={cell.h - 6}
                rx={6}
                fill={focused ? p.velvetWellHover : p.velvetWell}
                stroke={focused ? p.brassHighlight : p.brassStroke}
                strokeOpacity={focused ? 0.95 : 0.55}
                strokeWidth={focused ? 2 : 1.1}
              />

              {/* Weight tag (top-left) */}
              <text x={cell.x + 14} y={cell.y + 22} fill={p.brassHighlight} fontSize={11} fontWeight={700}>
                {area.area.weightPct}%
              </text>

              {/* Status indicator (top-right) */}
              <text
                x={cell.x + cell.w - 14}
                y={cell.y + 22}
                textAnchor="end"
                fill={!area.isMeasured ? p.textMuted : area.belowFloor ? p.warnAmber : p.okViolet}
                fontSize={10.5}
                fontWeight={600}
              >
                {!area.isMeasured ? 'FROSTED' : area.belowFloor ? 'BELOW FLOOR' : `${Math.round(area.masteryPct)}%`}
              </text>

              {/* Faceted gemstone */}
              <Gemstone rect={cell} lens={lens} focused={focused} p={p} />

              {/* Domain label & secondary metric at bottom of compartment */}
              <text
                x={cell.x + cell.w / 2}
                y={cell.y + cell.h - 28}
                textAnchor="middle"
                fill={p.textPrimary}
                fontSize={12}
                fontWeight={600}
              >
                {area.area.name.length > 26 ? `${area.area.name.slice(0, 25)}…` : area.area.name}
              </text>
              <text
                x={cell.x + cell.w / 2}
                y={cell.y + cell.h - 13}
                textAnchor="middle"
                fill={p.textMuted}
                fontSize={10.5}
              >
                {secondaryMetric}
              </text>
            </g>
          );
        })}

        {/* Bottom-right brass plaque: Exam countdown & Go/No-Go readiness */}
        <g transform={`translate(${padX}, ${padY + trayH + 18})`}>
          <text x={trayW - 4} y={18} textAnchor="end" fill={activePlan.verdict === 'go' ? p.okViolet : p.warnAmber} fontSize={12.5} fontWeight={700}>
            Readiness {Math.round(activePlan.readinessPct)}% (Go ≥ {activePlan.goTargetPct}%) · {activePlan.daysToExam}d to exam
          </text>
        </g>
      </svg>
    </div>
  );
}
