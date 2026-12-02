# Tag teams: full integration plan

29 November 2026 · Planning document · Branch `tagteams` · Companion to [tag-teams-plan.md](tag-teams-plan.md)

**Goal:** a test version of the game, separate from the live site, with a tag division that is a first-class part of the game. Every system a singles match uses also applies to tag matches. Tag results feed every system singles results feed. Singles events (feuds, titles, injuries, broken promises, ambitions) affect existing teams.

The [design doc](tag-teams-plan.md) says *what* tag teams should feel like. This document says *how to wire them into everything*. It is based on a read-only audit of the `tagteams` branch at `72d059e2`, after main's finish-planning (#757) and lighting (VL1/VL2) work was merged.

## Where things stand

### The test site already exists

| | Live | Test |
| --- | --- | --- |
| Host | GitHub Pages | Render |
| Built from | `main`, repository root | `tagteams`, via `scripts/build-tagteams-preview.cjs` |
| Saves | `the-office-v22` and related keys | `the-office-tagteams-v22` and related keys, on a different origin |
| Robots | indexed | `noindex`, `robots.txt` disallow |

The two cannot share or overwrite careers. This separation should stay exactly as it is until release. Nothing in this plan needs a new host.

### The tag path is a side door

A singles match flows through one long pipeline. A tag match leaves that pipeline at the booking and rejoins it only at the calendar and fatigue.

```
Singles:  makeOffers → negotiate → programme/stip → agents room + sheet → promo → signing
          → ringside/rival corner attach → OfficeMatch (one w, one f) → BETA-VISION (lab-live)
          → G.applyResult (13 result stages) → ringside/corner settle → after-bell → night report

Tag:      tag-bookings.offers → book → tag-match (wraps OfficeMatch, swaps legal pair)
          → tag-match-ui (own painter) → tag-bookings.settle (own settlement) → result box
```

The audit counted roughly **35 systems**. Tag matches fully use about **6** (calendar conflicts, fatigue, career record, promotion business, training counts, lighting). They partly use about **12**. They bypass the rest, including all of:

- **Pre-bell:** negotiation, programmes, stipulations, finish catalogue, agents room and sheets, promos, signing, ringside companions, rival corner, preparation and training effects.
- **In-ring:** structure and live psychology, DQ and interference, the planned MF finish routes, BETA-VISION camera and impact effects, crowd audio, outcome interpretation.
- **After the bell:** memory, relationships, rivalry, ambitions and promises, feuds, after-bell scenes, night report, Ringfax, inbox mail, wrestler profiles.
- **Switch Edition:** the tag booking and play flow.

**Reverse direction:** team `chemistry` and `trust` are created as `null` (`tag-teams.js:74`) and never read or written. No singles event changes a team, except a member leaving the stable.

### Why it can't be patched system by system

Five structural problems sit underneath most of the gaps. Fix these and most systems come across with modest work. Leave them and every system needs its own tag adapter, and future singles features will skip tags by default.

1. **Contracts and results have one wrestler per side.** Every module keys on `c.wid` / `c.rid` (memory, relationships, rivalry, ringside, rival corner, agents room, signing, promos, territory, ambitions). Tag fixtures use `a`, `b`, `aMembers`, `bMembers` instead, so those modules would crash or return nothing.
2. **Tag settlement runs outside `G.applyResult`.** `tag-bookings.settle` reimplements purse, reputation, heat, trust and injury with simpler rules, and never calls the 13 result stages.
3. **"Already applied" checks look for the match in `S.history`.** Seven stages work this way (relationships, story, stipulations, mouthpiece, agents room, after-bell, negotiation-career). Tag results live in `tagBookings.results`, so those stages either skip tag results or would apply them twice. Several stages also assume `S.history[0]` is the match just played.
4. **The engine understands two people.** `tag-match.js` swaps the legal pair in and out of `M.w` / `M.f`. Each swap wipes `graph.events` and story state, which corrupts the star rating (`constructionOf`, `spectacularExecutionOf`) and the finish context (`finishContext`). Opponent injuries are stored as a yes/no flag. Cooperation is tracked only on the player side. Saves, double-teams and illegal partners can't be represented.
5. **The tag broadcast is a separate painter.** It doesn't use the lab-live camera, impact effects, fatigue poses, stipulation objects, corners or finish cues, so new BETA-VISION work never reaches it.

## Approach: one pipeline, any number of participants

Make every stage of the singles pipeline accept a contract with **sides that have members**. A singles match is then just the case where each side has one member. Don't build a parallel tag version of each system.

Rules for every change:

- **Singles must not change.** Every phase runs the existing singles suites. Where a singles seed's output changes, that is a bug unless it was intended and explained.
- **Compatibility aliases, not big-bang rewrites.** Keep `c.wid` / `c.rid` as "this side's featured wrestler" so untouched modules keep working while each is converted.
- **Exactly once.** Every consequence (money, injury, memory, bond change, title change) happens once per match, under the existing `atomicSettlement`.
- **Hidden on main until finished.** Merge each finished phase into main behind a tag-teams switch that is off on the live site and on in the test build. This keeps `tagteams` from drifting and stops merges like today's from getting harder every week.

## Progress

| Step | State |
| --- | --- |
| Version 1 | Tag teams switched on in the live game: `assets/js/features.js` sets the flag on the desktop and Switch pages. Saves from before version 1 receive the tag world at their next week (`tests/tag-live-switch.test.cjs`). The Render preview keeps its own save namespace. |
| Feature switch | Done. Tag modules register only when `window.OfficeFeatures.tagTeams` is set; only the Render build sets it. `tools/compare-careers.cjs` shows three seeded long careers byte-identical to main with the switch off. |
| Phase A: shared contract and history | Done for player tag bookings. `isTag`, `participantsOf` and `sideMembers` in `career.js`; tag contracts carry `format`, `sides` and featured `wid`/`rid`; tag results enter `S.history`, `S.seasonResults` and `S.resultIds` once, with `format`, `teamIds`, `members` and `participants`. Readers that used to add the tag ledger on top now skip results already in history. |
| Phase B: one settlement pipeline | Core done. `tag-bookings.settle` calls `G.applyResult`, so tags use the singles purse, bonus, reputation, trust and blacklist, heat, morale, fatigue, injury-decision and niggle rules per member, a team-pair feud, and all 13 result stages. Territory keeps tags off the singles ladder; ambitions log all four people; relationships also move the partners' bond. `tests/tag-parity.test.cjs` proves each effect fires once and survives reload. |
| Phase B: rest of the readers | Done. A tag week has the same night report as a singles night (from either the show or an empty-week advance, measured from before the tag match). Tag title changes send the same inbox mail and report line as singles. Ringfax circuit news gains a tag page (new champions, tag match of the week). Rival managers' bookers credit agencies for good tag bouts. Memory runs for each member of your team from their own view of the match. AI tag bouts use the singles circuit injury estimate, `settleCircuitCondition` records and stable reputation. |
| Deliberately not extended | The detailed person-to-person rivalry ledger stays with the two wrestlers who met at the bell: it stores witnessed evidence (counters, move families, finish route) that the engine only records for that pair, and the game never invents evidence. Team-level rivalry is the team-pair feud. The four-person after-bell scene is Phase E content. |
| Phase C (wrapper first) | C1: the star rating's construction and high-risk grades read every pairing's events (archived per segment on a tag; no sequence links across a tag; damage from all four). C2: a new legal opponent gets their own story target. C3: tags use the shared `G.defaultPlan` (style from the starter, free leash only if both partners qualify). C4: tag offers book clean/dirty wins and protected/clean losses; results are read through `OfficeOutcome.interpret`, so a booked DQ never moves the belts. C5: partner saves replace the kick-out on big earned near-falls; hot tags with the advantage can bring a double-team; apron cheap shots happen only with a dirty plan (your team) or ego 60+ (rivals), are warned by the referee when seen, never decide the result, and count as dirty evidence in settlement. All team moments roll from the bout seed, so the engine's sequence and save/resume are unchanged. `tests/tag-engine.test.cjs` covers each step. The native four-person engine remains a later option. |

## The phases

Each phase ends playable on the test site, with its own checks. Phases A and B are the foundation and must come first. C, D and E can overlap once B is done.

### Phase A: shared contract and history shape (foundation)

- **Format field.** Add `c.format: 'singles' | 'tag'` and `c.sides = { w: { teamId, members: [...] }, f: { teamId, members: [...] } }` to every contract. Singles contracts get one member per side and no team.
- **Featured aliases.** Keep `c.wid` / `c.rid` as each side's featured member. For tags that's the starter in the plan, or the fall-taker once the result is known.
- **Shared helpers in `career.js`:** `participants(c)`, `sideOf(c, id)`, `partnerOf(c, id)`, `isTag(c)`, `teamPairKey(a, b)`.
- **One history shape.** Every result, singles or tag, goes into `S.history` / `S.seasonResults` with `format`, `participants`, `teamIds`, `fallBy` and `fallOn`. The singles fields stay. Tag results move out of `tagBookings.results` (migrate existing preview saves once).
- **Exactly-once by id.** Replace each stage's "is this `cid` in `S.history`" check with the existing `S.resultIds` / `resultRecorded` guard. Remove every `S.history[0]` assumption by passing the result explicitly.
- **Team-pair keys.** Add team-pair keys alongside person-pair keys for feuds and rivalries.

**Done when:** a tag result is recorded in `S.history` exactly once, all singles suites pass unchanged, and an old preview save migrates and reloads with an identical result (the long-career audit's save/load check).

### Phase B: one settlement pipeline

- **One entry point.** Route tag settlement through `G.applyResult`. Delete the separate purse, reputation, heat, trust and injury code in `tag-bookings.settle` and use the shared rules: purse multipliers and 4-star bonus, promoter-reach reputation, ego-aware heat and morale, the trust and blacklist routine, the injury decision inbox, repeat-injury extension and niggle flare.
- **Participant-aware stages.** Convert each of the 13 result stages to loop over participants, one at a time:
  - **territory:** tag titles and ladder, plus feeding the singles card ladder if chosen (see decisions below).
  - **story:** promo heat.
  - **memory:** partner-with-partner memories as well as opponent memories.
  - **relationships:** partner bonds as well as opponent bonds.
  - **rivalry:** a team-pair ledger alongside the person-pair ledger.
  - **ambitions:** count tag work, add tag-title ambitions.
  - **programmes and programme arcs, disqualify, stipulations, mouthpiece, negotiation-career, agents room.**
- **Outcome interpretation.** Run `OfficeOutcome.interpret` and `promiseVerdict` on tag results instead of the regex mapping in `tag-match.js`.
- **Readers of results.** The night report, inbox mail (titles, injuries), Ringfax, rival managers and living-world development all read `tagMatches` as well as `matches`.
- **Pacing.** Put tag matches into the show-night queue, so a tag match is a card slot on match night rather than a separate screen.

**Done when:** a seeded tag match changes money, reputation, heat, morale, trust, injuries, memory, bonds, rivalry, ambitions and titles through the same functions as singles. A test asserts that each result stage fired exactly once for each participant it should affect. A reload mid-settlement neither repeats nor loses anything.

### Phase C: the match engine understands four people

- **Native apron partners.** Move the tag wrapper's job into `OfficeMatch`: `M.sides`, `M.legal`, and per-person stamina, injury severity and cooperation for all four. Stop swapping objects in and out of `M.w` / `M.f`.
- **Keep the graph's memory across tags.** Tag every graph event with the people involved, and never wipe `graph.events`. Star rating, finish context and commentary then see the whole match.
- **Plans and finishes.** Accept a sheet, structure and finish route for tags, so the director, live psychology and the MF `plannedOnly` finishes all work. Add tag finish routes: hot-tag finisher, double-team finisher, distraction roll-up, DQ, count-out.
- **Fixed plan removed.** Drop the hard-coded `script` leash and `none` talk, so leash, talk and DQ work as in singles.
- **New moves.** Saves (reaction time, distance, referee consequences), double-teams that need the right setup, illegal-partner interference, cutting off the corner, and refused tags. This is TT6A in the design doc.
- **Stipulations with tags.** Decide what falls, no-DQ and other stipulations mean when tags are legal.

**Done when:** in a seeded set of tag bouts, the star rating counts the whole match, every finish comes from a legal route with the right people, saves and double-teams happen only when the physical setup allows, and a singles seed produces identical output to today.

### Phase D: everything before the bell

- **Offers.** Generate tag offers inside `makeOffers` with the same kinds (feud rematch and blow-off, title, showcase), expiry and future dates. Remove the "next week only, two promotions" limit.
- **Negotiation.** Team-level talk: purse split, protection for one member, billing. Negotiation memory per member.
- **Programmes and booking office.** A tag programme type and arc chapters that cast teams. Booker storylines that use teams.
- **Agents room and sheet.** One team plan rather than four singles conversations: starter, isolation and comeback pattern, tag windows, finish, who takes the fall. Each member's consent is recorded.
- **Promos.** Two speakers with their own voices, a spokesperson, partner support or contradiction, and team-versus-team confrontations. This is the largest content job (TT6C).
- **Signing, ringside and rival corner.** A 2-vs-2 signing for title matches. A manager or third stablemate at ringside. The opposing stable's corner.
- **Preparation and training.** Per-member preparation and training fatigue fed into the match, plus joint team practice.
- **Approaches.** Warn when poaching a wrestler would break up a team.

**Done when:** a tag booking goes through the same screens as a singles booking, in a team version that is not four times as long.

### Phase E: presentation

- **One broadcast.** Teach lab-live to handle four actors and retire the separate tag painter, so camera, impact effects, fatigue poses, stipulation objects, corners, finish cues and future BETA-VISION work cover tags automatically.
- **Tag animations.** Apron behaviour, tag contact, entering and leaving the ring, saves, double-team contact, team entrances and celebrations (TT6B).
- **Sound and commentary.** Crowd audio mixing. Commentary that names who tagged whom, who is legal and who tried a save, using the existing archive and key-moments view.
- **After-bell.** Four-person scenes: joint celebration, crediting or blaming a partner, protecting a partner, walk-outs, agreed versus genuine betrayal (TT6D).

### Phase F: singles events affect teams (relationships and splits)

- **Write the team fields.** Chemistry, each member's trust in the other, and each member's commitment, all changed by real evidence. This is TT5 in the design doc.
- **Singles feeds back:**
  - a singles push or title shot for one member
  - a singles feud between partners
  - an injury from a singles match
  - a broken promise to one member
  - an ambition for singles gold
  - relationship damage from any source
- **Grievances and the manager's options.** Grievances with stored causes, the manager's responses, and splits, reunions and feuds that come out of them.

**Done when:** a seeded career shows a traceable chain, from a singles decision to a change in team trust to a crisis and its consequence.

### Phase G: the whole world

- **All four divisions.** Tag divisions at North Crown and Grand Union, with launch tournaments for their belts.
- **AI managers.** They negotiate, plan and settle tag matches through the same functions as the player.
- **Ringfax and profiles.** Tag champions, results, formations and splits in Ringfax. Tag history on wrestler profiles.
- **Switch Edition.** The full tag flow, with speech that names every wrestler.
- **Mobile.** Usable four-person match night on a phone.
- **Balance.** Multi-season balance: team survival, opponent variety, title vacancies, earnings per contract slot, and whether singles careers stay worthwhile.
  - G5 audit: `node tools/tag-balance-audit.cjs [seasons] [seeds]`. Fixed: the ladder now ranks results (a win earns what a loss costs, upsets earn more) instead of match volume; ordinary offers skip your last two opponents; settlement no longer fails when the second partner starts. Tag pay raised from 70% to 85% of each member's singles fee at the same slot: at 70% a tag pair earned roughly half per contract slot of a singles worker.

## Keeping it tested without slow test runs

- **Parity test.** Add `tests/tag-parity.test.cjs`. It runs one seeded singles match and one seeded tag match, records which systems each touched, and fails when a system touches singles but not tag (unless marked as intentionally singles-only). This is the "every system" guarantee as a check, and it catches future singles features that forget tags.
- **Quick lane for syncing with main.** When merging main into `tagteams`, run only the tag suites, `ring-animation`, `save-integrity` and `structure` (about a minute), and let CI on the push do the rest.
- **Known-broken list on main.** The full suite currently has about 9 failures on clean main (planning, creative-loop, inbox-variety, match-quality-p0, phase4-observability). Fix them, or list them, so a red full run means something.
- **Flaky test.** `approaches` failed once when run in parallel and then passed. Find out why before relying on it.

## Decisions needed from you

1. **Merge to main behind a switch, or keep everything on `tagteams` until release?** Recommended: a switch. Every week on a side branch makes merges like today's harder, and the tag wrapper's dependence on engine internals breaks silently.
2. **Do tag results count toward singles rankings and the card ladder?** Options: no; partly (for example, a tag win counts as half a singles result); or a separate tag ranking only. Recommended: separate rankings, but tag work still raises individual heat and reputation.
3. **Engine approach for Phase C:** make `OfficeMatch` natively four-person (recommended; more work up front), or keep the wrapper and fix its leaks (quicker, but stays fragile).
4. **Scope of the first test-site milestone.** Recommended: Phases A and B, which put tags into the same settlement as singles. That delivers most of the "affects everything" goal before any new content is written.

## Rough size

| Phase | Size | Main risk |
| --- | --- | --- |
| A: contract and history | Medium | Save migration; hidden `S.history[0]` assumptions |
| B: one settlement | Large | Thirteen stages, each with its own exactly-once logic |
| C: four-person engine | Very large | Star-rating and finish behaviour for singles must not shift |
| D: pre-bell | Large | Promo content volume |
| E: presentation | Large | lab-live is big and changes often on main |
| F: relationships | Medium | Tuning, so splits are believable rather than random |
| G: world, Switch, balance | Large | Long simulations; Switch speech |
