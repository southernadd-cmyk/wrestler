# Historical agreed finishing method audit — 21 November 2026

> Archived from [PR #171](https://github.com/southernadd-cmyk/wrestler/pull/171). Findings and recommendations describe the historical engine, not current behavior. Original diagnostic code remains on the PR branch.

## Diagnostic only — no gameplay balance changes

**Run:** [Simulation tests, PR smoke #44905263554](https://github.com/southernadd-cmyk/wrestler/actions/runs/44905263554) — PASS. The extra diagnostic runs inside the existing `agents-room.test.cjs` suite; no new workflow or game file edits.

### Empirical result
Deterministic synthetic cohorts (not live-player telemetry): 540 backstage-offered finish selections across all five plans, 8/12/18-minute bouts and six booked results; 576 controlled equal-exposure route fixtures with statically eligible pairings.

- Backstage-offered: **146/540 audibles (27.0%)**, all 540 honoured the booked outcome.
- Controlled: **175/576 audibles (30.4%)**, all 576 honoured the booked outcome.

| Agreed method | Backstage-offered audibles | Main condition |
| --- | ---: | --- |
| Outlast the opponent / get outlasted | 33/34 (97.1%) | 15-point stamina gap (32), loser not exhausted (21), often both |
| Exhausted cover | 21/35 (60.0%) | Worker not exhausted at bell |
| Work limb then finish | 20/28 (71.4%) | Opponent focused damage below four |
| Opponent shoves referee | 18/32 (56.3%) | Feud heat below 25 |
| Opponent low blow seen | 12/28 (42.9%) | Opponent not Brawl/Story — missing backstage static eligibility check |
| Worker shoves referee | 12/26 (46.2%) | Worker ego below 65 |
| Referee bump | 8/22 (36.4%) | Feud heat below 40 |
| Opponent reverses finisher | 6/13 (46.2%) | Fewer than 3 reversals by opponent |
| Our reversal finisher | 4/13 (30.8%) | Fewer than 3 reversals by worker |
| Top-rope finish | 2/4 (50.0%) | Worker exhausted; very small sample |
| Submission defeat | 3/28 (10.7%) | Focused damage below four |
| Default/always-legal routes | 0 | No conditional prerequisite |

The top three methods by failed count account for **74/146 (50.7%)** audibles. Plan variation (Technical 21.3%, Brawl 26.9%, Story 30.6%, Spots 29.6%, Safe 26.9%) is much smaller than route variation. Eight-minute matches: 33.3% vs 18-minute: 22.2%.

Controlled checks reinforce the root cause: Outlasted 42/48 (87.5% fail), limb work 20/24 (83.3% fail), while opponent low blow succeeds 24/24 with statically eligible opponents.

### Source-level diagnosis
1. `assets/js/agents-room.js` offers methods based on a limited static filter and displays the conditions, but does not enforce all prerequisites already knowable at booking (opponent style for a witnessed low blow, feud heat for referee bumps/shoves, worker ego for shove).
2. `assets/js/sheets.js` boosts agreed **move** commitments but does not use `sheet.finishRoute` to guide the build towards stamina-gap or focused-damage finish prerequisites.
3. `assets/js/match-engine.js` quite properly preserves the contracted result and audibles when `route.when` fails. Lowering that legality gate would paper over unmet physical evidence.

**Recommendation:** keep all gameplay balance unchanged; fix static eligibility at backstage selection as a separate targeted integration fix, then audit whether signed finish-specific match preparation should be improved without guaranteeing every dynamic route. Keep the diagnostic draft unmerged pending review.

### Caveat
These are deterministic test fixtures, not a measured rate in real career saves. The controlled cohort forces equal exposure to methods and must not be interpreted as the normal distribution of player choices.
