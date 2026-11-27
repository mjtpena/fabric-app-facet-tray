import type { SessionKind } from '../model';

/** Spec rules and constants for Facet Tray (Day 11.3). */
export const MASTERY_HALF_LIFE_DAYS = 14;
export const UNMEASURED_PRIOR = 40; // % mastery prior when fewer than 2 practice tests
export const MIN_PRACTICE_TESTS = 2;
export const GO_MARGIN = 10; // Readiness must be >= passMarkPct + 10
export const AREA_FLOOR = 50; // No area below 50% for a Go verdict
export const HOURS_PER_POINT = 1.5; // Feasibility: 1.5 hours per weighted point needed
export const ALLOCATION_QUANTUM_MIN = 15; // Largest-remainder rounding to 15-minute increments
export const VOUCHER_WARNING_DAYS = 30; // Warn when voucher expires within 30 days

export const SESSION_KIND_LABELS: Record<SessionKind, string> = {
  read: 'Reading',
  lab: 'Hands-on lab',
  flashcards: 'Flashcards',
  practice_test: 'Practice test',
};
