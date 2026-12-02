# BP0 — Backstage politics: baseline and architecture

Status: design and diagnostic tooling only. No production rules or save format changes. Base: `36652d6731881534d5962a1edf73eb63d5b9fd18`. Target milestone v0.9; BP1–BP14 are proposed scopes, not shipped features.

## Current mechanics and ownership

| Existing owner | Responsibility | BP boundary |
|---|---|---|
| relationships.js / OfficeBonds | Symmetric pair score, six recent reasons, travel, jealousy, four bond decisions, grudges, leaks, training pairs, match and tag consequences | Extend relationship storage and adapters; do not duplicate existing weekly consequences |
| memory.js / OfficeMemory | Personal trust, dated memories, opponent context, professional match evidence | Keep memory and manager trust authoritative; BP references source IDs |
| ambitions.js / OfficeAmbitions | Personal goals, satisfaction, promises, requests, departures | Reuse ambitions and promise settlement; no second competing promise engine |
| career.js / OfficeGame | Roster, contracts, finances, booking, inbox, settlement, weekly calendar and saves | Existing ownership, wage, booking and outcome rules remain authoritative |
| living-world.js, rival-managers.js, approaches.js | AI contracts, recruitment, aging and transfers | Extend through existing transfer and lifecycle interfaces |
| agents-room.js, planning-fuzzy.js, psychology-fuzzy.js | Negotiations, character behaviour and Dennis's match room | Consume professional trust evidence, not raw friendship |
| after-bell.js, ringside.js, mouthpiece.js, tag modules | Angles, seconds, partnerships and partner grievances | One real event, one settlement per dimension; do not duplicate tags or attacks |

The player stable currently has a five-contract cap in the world-soak checker. Groups should be small and fluid, not an elaborate faction tree designed for dozens of employees. Check actual roster constraints before expanding scope. Personal friendship and professional trust are not interchangeable. The existing bond wrapper grants positive negotiation effects to allies and negative mood/greater heat to rivals; BP must gradually replace those inputs, not stack new effects on top.

## Measured BP0 baseline

Run `node tools/backstage-politics-baseline.cjs` against the pinned base or BP0. The production relationship module is exercised with controlled roster, weekly history and inbox stubs, not the full career engine. The diagnostic ran in an isolated JS execution environment using the production source. It does not model real booking frequency or financial survival.

| Fixture | Observed |
|---|---|
| Two wrestlers work together for 16 weeks | Symmetric score +48, no bond decision |
| High-ego A stays home while B headlines for 16 weeks, no response | Both directional readings -100; one grudge decision; B receives +15 fatigue |
| Professional mediation of score -40, then fresh grievance -60 | Score improves to -10, then falls to -70; only one grudge decision total |
| A has simultaneous -50 grievances against B and C | Only one grievance record for A, against B |

Findings: asymmetric resentment cannot be represented; repeated exposure saturates a shared scalar; resolved grudge entries block future scenes for the same holder; concurrent grievances compete for one holder-keyed record. These are diagnostics, not behaviour to preserve. Travel, booking and jealousy are controlled inputs here.

Full-career runner: `node tools/backstage-politics-career-audit.cjs 48 13,27,41,91`. Reuses the existing world soak, captures decision types and responses, stable pair-week exposure and extremes, peak stored bonds and pending decisions, existing integrity failures. Sampled match results and the soak's injected cash make this a social-system stress diagnostic rather than an economy or live-match benchmark. The observations include the extra reload week. This runner was syntax-checked but **not executed end-to-end** because loading all production modules exceeded the connector tool-call limit. Record actual results before BP1 changes behaviour. Do not invent full-career baseline numbers.

## Proposed architecture

BP1: use optional `S.backstagePolitics` with a versioned, sparse directed relation store, indexed by stable wrestler IDs. Each A→B record has signed affinity and professional respect, professional trust, resentment and envy, bounded values and evidence IDs. Use neutral defaults for missing data. Existing symmetric bonds remain readable and authoritative for old consumers until each is migrated. Derive initial affinity conservatively from old bond history; do not infer hidden trust or envy from a single scalar. Preserve old bond histories, pending inbox choices, training pairs and leaks; migrate idempotently, including imported careers. No old-save version/key change without a demonstrated need.

A source event has an immutable ID, week, involved people, category and factual evidence; one central adapter maps it into directional effects. Dedupe by event/person/dimension. Distinguish event facts from wrestler interpretations and player-visible reports. Never consume the main career RNG for observations, UI or previews; seeded political choices use an independent stream or stable hashes. Keep records sparse, capped and archived when actors leave or retire; retain relevant history and IDs without retaining active disputes for unavailable actors.

Later phases: derive dispositions from existing personality and history; groups/influence/mentorship from real relations; fairness from actual opportunities and comparable peers; rumours with provenance, confidence and audience; disputes keyed by specific actor/target/cause and lifecycle, not actor alone; existing inbox routes for meaningful choices, with cooldowns, expiry and revalidation. A single political event must not generate duplicate memory, morale, financial or match consequences. Retirement, release, transfer and save/load must be explicit cases. No forced departure or booking override that violates current ownership and contract rules.

Player sees concise, evidence-led descriptions and Dennis's reports, not hidden numerical axes or a perfect graph. No compulsory weekly busywork. Keep positive relationships and quiet weeks meaningful. Preserve public kayfabe versus private reality; never expose private reports in Ringfax as public fact.

## PR sequence

| Phase | Scope and acceptance |
|---|---|
| BP1A | Optional directed store, range validation, read-only queries, neutral defaults and legacy migration; no gameplay change |
| BP1B | Event adapter and source dedupe; replay/roundtrip tests; shadow compare old versus new |
| BP1C | First relationship consumers migrate with explicit parity checks; retain old readers until migration verified |
| BP2 | Contextual dispositions, independent seeded behaviour, character variation |
| BP3 | Fluid groups based on observed relationships; no forced membership |
| BP4 | Informal influence; choices can succeed without buying loyalty |
| BP5 | Mentorship with consent, finite training benefit, release/retirement handling |
| BP6 | Perceived fairness from wages, bookings, ability, promises and context; mitigate jealousy saturation |
| BP7 | Provenance-aware gossip, credibility, limited disclosure; no fabricated settled facts |
| BP8 | Repeatable multi-party disputes, mediation and escalation; fix holder-keyed grudge limitation |
| BP9 | Contextual backstage dialogue; factual claims and enforceable commitments |
| BP10 | Integrate professional trust and cooperation in singles/tag planning; no automatic star awards or forced finishes |
| BP11 | Ultimatums and existing departure/transfer settlement; no double contract changes |
| BP12 | AI stables and cross-stable ties; bounded simulation and preview parity |
| BP13 | Compact Locker Room view, mobile and Switch accessibility, uncertainty represented |
| BP14 | Multi-season tests, playtest, save size/performance, incident pacing and balancing |

Each phase stays independently reviewable; split by A/B/C when necessary. Reuse existing tests and targeted CI, no extra workflow. Existing tag preview, main and Switch behaviour must remain isolated as appropriate. BP0 is diagnostic only.

## Benchmarks and gates

Measure fixed seeds and controlled cases across stable sizes 1–5 and varied personalities. Use same policies/seeds across revisions. Track distinct relationship directions, positive/negative/neutral pair-week ratios, source duplicates, saturation, dispute recurrence and resolution, incident rate, unresolved mandatory choices, departures, save bytes and weekly runtime. Sample real match simulations separately to ensure BP doesn't undo star calibration or create runaway match bonuses. Check save roundtrips, old saves, ownership, event replay, tag integration, seeded determinism and preview parity. Future thresholds should be grounded in measured outcomes, not imposed as forced quotas. No new test suite that locks current defects. Require relevant green CI and manual verification before releasing player-facing changes.
