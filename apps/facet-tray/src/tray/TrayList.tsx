import { Badge, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import type { PlanMetrics } from '../domain/rules';

export interface TrayListProps {
  plan: PlanMetrics;
  focusAreaId: string | null;
  onSelect(areaId: string): void;
}

export function TrayList({ plan, focusAreaId, onSelect }: TrayListProps) {
  return (
    <div className="space-y-3" data-testid="tray-list-table">
      <TableWrap label="Skill-area blueprint and study allocation">
        <Table stickyHeader>
          <thead>
            <tr>
              <Th>Skill area</Th>
              <Th numeric>Weight</Th>
              <Th numeric>Mocks</Th>
              <Th numeric>Mastery</Th>
              <Th numeric>Logged</Th>
              <Th numeric>Weekly cut</Th>
              <Th>Next review</Th>
              <Th>State</Th>
            </tr>
          </thead>
          <tbody>
            {plan.areas.map((a) => {
              const tone = !a.isMeasured ? 'warn' : a.belowFloor ? 'bad' : a.masteryPct >= 80 ? 'ok' : 'info';
              return (
                <Tr
                  key={a.area.id}
                  selected={focusAreaId === a.area.id}
                  onClick={() => onSelect(a.area.id)}
                  data-testid={`area-row-${a.area.id}`}
                >
                  <Td className="font-medium text-fg">{a.area.name}</Td>
                  <Td numeric>{a.area.weightPct}%</Td>
                  <Td numeric>{a.practiceCount}</Td>
                  <Td numeric>{Math.round(a.masteryPct)}%</Td>
                  <Td numeric>{a.totalMinutes} min</Td>
                  <Td numeric>{a.allocatedWeeklyHours.toFixed(2)} h</Td>
                  <Td className="font-mono text-xs">
                    {a.nextReviewOn ?? '—'}
                    {a.reviewOverdueDays > 0 && (
                      <span className="ml-1 font-sans text-warn-text">({a.reviewOverdueDays}d late)</span>
                    )}
                  </Td>
                  <Td>
                    <Badge tone={tone}>
                      {!a.isMeasured ? 'Frosted (40% prior)' : a.belowFloor ? 'Below 50%' : 'Measured'}
                    </Badge>
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </TableWrap>
    </div>
  );
}
