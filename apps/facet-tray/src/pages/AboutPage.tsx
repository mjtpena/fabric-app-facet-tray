import { AppShell } from '@x10/shared/runtime';
import { Callout, PageHeader, Section, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import {
  ALLOCATION_QUANTUM_MIN,
  AREA_FLOOR,
  GO_MARGIN,
  HOURS_PER_POINT,
  MASTERY_HALF_LIFE_DAYS,
  MIN_PRACTICE_TESTS,
  UNMEASURED_PRIOR,
  VOUCHER_WARNING_DAYS,
} from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <div className="max-w-3xl space-y-6 py-6">
        <PageHeader
          title="About Facet Tray"
          subtitle="Certification study planning worked backwards from the exam date and published skill weights."
        />

        <Section title="How it works">
          <p className="text-sm text-muted leading-relaxed">
            Each skill area in your certification blueprint sits as a gemstone in a brass-divided velvet lapidary tray.
            Compartment size reflects published exam weight; practice-test mastery cuts and illuminates the facets from
            frosted unmeasured ore to brilliant cut. Build a plan on the Glazier's bench, follow your weekly Cut list,
            score mocks in the Kiln, and check your Go/No-Go verdict in the Light meter.
          </p>
        </Section>

        <Section title="Rules and thresholds">
          <TableWrap label="Facet Tray calculation rules">
            <Table density="compact">
              <thead>
                <tr>
                  <Th>Rule</Th>
                  <Th>Formula / threshold</Th>
                </tr>
              </thead>
              <tbody>
                <Tr>
                  <Td className="font-medium text-fg">Weighted mastery</Td>
                  <Td className="font-mono text-xs">
                    Exponential decay half-life {MASTERY_HALF_LIFE_DAYS}d (weight = 0.5^(age/14)); fewer than {MIN_PRACTICE_TESTS} mocks = frosted {UNMEASURED_PRIOR}% prior
                  </Td>
                </Tr>
                <Tr>
                  <Td className="font-medium text-fg">Readiness &amp; Go verdict</Td>
                  <Td className="font-mono text-xs">
                    Σ(weight × mastery / 100); Go requires readiness ≥ passMark + {GO_MARGIN}% and no area below {AREA_FLOOR}%
                  </Td>
                </Tr>
                <Tr>
                  <Td className="font-medium text-fg">Hour allocation &amp; feasibility</Td>
                  <Td className="font-mono text-xs">
                    Proportional to weight × (1 − mastery), largest-remainder rounded to {ALLOCATION_QUANTUM_MIN} min; required = Σ(w/100) × max(0, target − mastery) × {HOURS_PER_POINT}h
                  </Td>
                </Tr>
                <Tr>
                  <Td className="font-medium text-fg">Spaced review</Td>
                  <Td className="font-mono text-xs">
                    &lt; 60% → 1d · 60–79% → 3d · 80–89% → 7d · ≥ 90% → 14d
                  </Td>
                </Tr>
                <Tr>
                  <Td className="font-medium text-fg">Voucher expiry</Td>
                  <Td className="font-mono text-xs">
                    examOn after voucherExpiresOn is blocked; warning within {VOUCHER_WARNING_DAYS} days of expiry
                  </Td>
                </Tr>
              </tbody>
            </Table>
          </TableWrap>
        </Section>

        <Callout tone="neutral" title="Process support notice">
          Facet Tray supports personal and cohort exam preparation using published skill-area weights and spaced
          repetition; it is not an official exam vendor readiness guarantee or accreditation service.
        </Callout>
      </div>
    </AppShell>
  );
}
