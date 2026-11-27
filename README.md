# Facet Tray

A certification study plan worked backwards from the exam date and published skill weights: it allocates hours to weighted gaps, schedules spaced reviews from practice-test scores, estimates readiness honestly, and says whether to book.

![Screenshot](apps/facet-tray/docs/screenshot.png)


## This repository

```text
apps/facet-tray/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & method

Candidates book a certification exam and study whatever feels comfortable. Heavily weighted skill areas get skipped because they are difficult, practice-test scores are rarely compared against the pass mark, and an exam voucher expires unnoticed.

Facet Tray applies **exponentially weighted mastery** (14-day half-life), a strict **unmeasured prior** (40% until at least 2 practice tests are scored), **largest-remainder 15-minute hour allocation** proportional to weighted gap, **spaced repetition** (1, 3, 7, or 14 days by score band), and a **Go/No-Go gate** requiring readiness ≥ pass mark + 10 percentage points with no skill area below 50%.

## What it looks like

A velvet jeweller's sorting tray with slim brushed-brass dividers seen from above. Each skill area of the exam is one faceted gemstone whose compartment footprint is proportional to its exam weight: completed practice tests polish and illuminate its facets from frosted unpolished ore to brilliant cut, while neglected high-weight domains sit conspicuously dull beside the exam countdown.

- **Lenses (1–5):** Mastery, Time, Score, Readiness, Cohort.
- **View as (V):** Study lead (cohort selector + expiring vouchers) or Candidate (personal tray).
- **Tools:** **Glazier's bench** (build a plan with voucher expiry guard), **Cut list** (exact 15-minute weekly hour allocation), **Kiln** (log study sessions and practice tests with automatic spaced-review scheduling), **Light meter** (printable readiness and Go/No-Go report).
- **Fallbacks:** Pure inline SVG centrepiece works without WebGL; **List** toggle displays the full accessible blueprint table.

## Prerequisites

- Microsoft Fabric Apps workload enabled in your tenant
- A Fabric workspace on an active capacity with Edit permission
- Node.js 20+

## Run locally

```bash
# At the repository root
npm install

# Run in offline demo mode (deterministic seed + persona switcher) on port 5335
npm run dev -w @x10/facet-tray

# Run against a Fabric-backed Rayfin environment
npm run dev:fabric -w @x10/facet-tray
```

## Deploy

```bash
cd apps/facet-tray
npx rayfin up --workspace-id <your-workspace-id>
```

## Seed

```bash
cd apps/facet-tray
npm run seed:fabric -- --admin-email you@org.com
```

To promote another user to Study lead (admin), set `isAdmin: true` on their `Person` record.

## How it works

### Entities

| Entity | Purpose | Row-level security |
| --- | --- | --- |
| `Exam` | Exam code, title, pass mark %, duration | Authenticated read; admin-only writes enforced in `src/domain/plans.ts` |
| `SkillArea` | Published exam domain weights (sum = 100%) | Authenticated read; admin-only writes + sum-to-100 enforced in `src/domain/plans.ts` |
| `StudyPlan` | Candidate target exam date, weekly hours, voucher expiry | Authenticated read (lead cohort view); `claims.sub.eq(item.ownerSub)` on write (`ownerSub` excluded on update) |
| `StudySession` | Logged read/lab/flashcard/practice_test sessions | Authenticated read; `claims.sub.eq(item.ownerSub)` on write (`ownerSub` excluded on update) |

### Rules (`src/domain/config.ts` & `src/domain/rules.ts`)

1. **Weighted mastery:** `weight = 0.5^(ageDays / 14)` over `practice_test` scores; fewer than 2 tests = frosted `40%` prior.
2. **Readiness & Go verdict:** `Σ(weightPct × mastery / 100)`. Go requires `readiness ≥ passMarkPct + 10` and every area `≥ 50%`.
3. **Hour allocation & feasibility:** Need = `weightPct × (1 − mastery)`; largest-remainder rounding to 15 minutes so totals match available hours exactly; required hours = `Σ(weightPct/100) × max(0, target − mastery) × 1.5`.
4. **Spaced review:** `< 60% → 1d`, `60–79% → 3d`, `80–89% → 7d`, `≥ 90% → 14d`.
5. **Voucher guard:** `examOn` after `voucherExpiresOn` is refused with both dates shown; within 30 days triggers a warning.

## Known limits

- Admin-only writes on `Exam`/`SkillArea` and weight sum-to-100 validation are enforced in `src/domain/plans.ts` because Rayfin RLS policies operate per row without cross-row aggregates or custom admin claims.
- Facet Tray supports study planning and is not an official exam vendor readiness guarantee.

## Later

- Import custom exam blueprints via CSV on the Glazier's bench.
- Calendar `.ics` export of spaced-review sessions.

## Gallery

**Title:** 12 Days of Fabric Apps: Day 11.3 – Facet Tray

**Blurb:** Stop studying only the exam topics you already enjoy with Facet Tray on Microsoft Fabric Apps, built for AI at Work. Every certification skill area sits as a gemstone in a brass-divided velvet lapidary tray, sized by its published exam weight and cut from frosted unmeasured ore to brilliant violet facets as practice-test scores climb. Exact fifteen-minute hour allocations target your biggest weighted gaps, spaced reviews schedule automatically, voucher expiries never sneak past, and an honest Go/Hold verdict tells you when to book.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
