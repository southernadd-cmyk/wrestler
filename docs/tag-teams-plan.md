# The Office — tag teams: proposed major update

29 November 2026 · Working plan · Development branch: `tagteams`

**The aim:** give the manager a reason to build a partnership, invest in it, protect it and occasionally decide that its members would be better apart. Tag wrestling should deepen the existing game about managing people.

This plan follows a read-only review of the current career, relationships, memory, rival managers, booking office, titles, match engine and BETA-VISION interfaces. Source snapshot: `a60e3b37e3b4f1ee509c0b21a90d0141e506d631` on `main`. The code references at the end distinguish existing foundations from proposed work. This is a dependency and design review, not a playtest or a completed compatibility audit.

## Requirements already set

- A manager can form a team from any two distinct wrestlers in their own stable, provided neither already belongs to a tag team.
- Teams have chemistry, trust and relationships that can develop or deteriorate, including consequential breakups.
- Promotions have tag divisions and championships.
- Rival stables form and manage teams when it makes sense.
- New careers include established starting teams.

Everything below is a recommended design unless identified as an existing game rule. Numerical tuning and the final starting pairings remain to be tested and authored.

## Recommended scope and defaults

| Decision | Recommended first release |
| --- | --- |
| Team size | Exactly two fixed members; one current team per wrestler |
| Formation | Any eligible pair in the same stable; poor relationships produce advice and consequences, without adding a chemistry threshold |
| Stable size | Retain the current five contracts initially: two teams plus one singles specialist is a meaningful choice |
| Singles careers | Team members can also wrestle singles, subject to the same availability and booking limits |
| Divisions | One open tag division at each of the four promotions, allowing every permitted pairing to compete |
| Championships | Four new tag championships, alongside the existing eight singles championships |
| Starting field | Author roughly six established teams across several rival stables, with distinct strengths, vulnerabilities and ambitions |
| Team changes | Changing either member ends that partnership; a new pair starts a new team |
| Temporary absence | Pause a team while a member recovers; both remain members and cannot join another team |
| Management | Team identity, preparation, negotiation and relationship decisions; wrestlers continue to perform the match themselves |
| Match format | Standard two-versus-two tags with legal members, apron partners and referee rules |
| Further formats | Tornado tags, trios, multi-team bouts, inter-stable partnerships and rotating championship holders are later expansions |

Open tag divisions are the cleanest fit for “any two wrestlers”. Formation and competition eligibility must remain separate from the existing men's and women's singles division lookup. The additional belts need their own names and artwork. The precise starting champions and team identities should be chosen with the roster pass.

## The weekly management loop

1. Choose two unteamed stable members and see Dennis's assessment of their likely strengths and tensions.
2. Form and name the team. Its members retain their individual personalities, contracts, ambitions and development.
3. Choose whether to spend scarce training time on teamwork, individual development or recovery.
4. Seek and negotiate tag bookings with promoters. A booking reserves both members, with clear terms and pay.
5. Agree a four-person match layout, perform the match and handle the relevant ringside situations.
6. Receive one result and settlement, with individual condition changes and an honest explanation of what worked.
7. Respond to emerging career opportunities, grievances and title prospects. A settled team needs little administration.

The manager still negotiates with bookers. Promoters choose their cards, champions and booked finishes. Having a tag team does not turn the player into a promotion owner.

## Team identity, membership and history

Each team needs a persistent identity, independent of its name. Store its two member IDs, owning stable, formation week, status, identity choices, relationship state, match record and history references. Renaming preserves all records.

Membership validation must be shared by player actions, AI decisions, imports and migrations:

- The two members are different people and belong to the same stable.
- Neither belongs to another current team. A paused team still occupies membership.
- Injury affects availability for matches, rather than the ability to form a partnership.
- Every booking snapshots its exact four participants. Subsequent team changes cannot silently rewrite an agreed contract.
- Releasing, transferring or retiring a member reconciles the team, its bookings and its championships together.

A split archives the team; it does not delete its achievements or grievances. The same pair can reunite under the old identity, with a new partnership spell and its history intact. Reunion is not a way to reset bad trust or harvest formation benefits. Replacing a member creates a separate team with separate rankings and title claims.

Team names, presentation and a compatible double-team finisher provide identity. Start with the members' existing portraits, selectable entrance music and a small authored repertoire of supported team moves. A player should not need to fill in an extensive setup form to get a booking.

## Chemistry, trust and commitment

| Factor | Meaning | What changes it | What it affects |
| --- | --- | --- | --- |
| Chemistry | How well the two work together: timing, positioning, transitions and shared cues | Joint practice, repeated cooperative work, established familiarity and periods out of action | Execution of tags, combinations and saves; ability to recover from mistakes |
| A's trust in B | Whether A expects B to keep agreements and protect their interests | Actual conduct, fulfilled commitments, unfair blame, abandoned help and genuine breaches | Willingness to rely on B, accept plans and remain in the partnership |
| B's trust in A | The reverse relationship, which can differ substantially | The same evidence, from B's perspective | The same decisions, from B's perspective |
| Individual commitment | Whether each member currently wants this partnership to continue | Personal ambitions, opportunities, workload, recognition and the manager's response | Requests for singles opportunities, conflict, voluntary departures or reunions |
| Existing personal bond | How much they like each other outside the performance | Existing relationships and new shared experiences | Dialogue, interpretation of incidents and capacity for reconciliation |

Team momentum and popularity belong in the competitive record; they are not substitutes for these human relationships. Existing wrestler-to-manager trust and promoter trust also remain separate.

Use bounded internal values where useful, but present short assessments, trends and reasons: “Excellent timing. Calder no longer believes Lane will share the spotlight.” Avoid a new dashboard of unexplained percentages. Rival-team scouting reveals an informed assessment rather than their exact private thoughts.

Chemistry must describe partnership work. The existing professional memory of two wrestlers working against each other can inform their familiarity, but is not proof that they already execute tag sequences together. Record cooperative evidence separately.

Important combinations include:

- Excellent chemistry with poor trust: a successful team approaching a dangerous split.
- High trust with weak chemistry: friends willing to put in the work.
- A skilled veteran helping an inexperienced partner: useful without making the rookie's limitations disappear.
- Complementary styles: a technician and a bruiser can succeed without sharing one wrestling style.

Training improves execution, with diminishing returns and a real opportunity cost. It cannot erase a betrayal. Time out of action may cause modest rust, while accumulated familiarity allows a team to recover faster than a completely new pair. Benefits must remain bounded so an established specialist team matters without turning two weak workers into automatic stars.

## Tension, breakups and the manager's influence

Conflict should follow recognisable causes: one member gets all the credit, one repeatedly carries the workload, the manager breaks a promise, a singles push threatens the partnership, an injury is mishandled, or money and billing feel unfair. Existing ego, professionalism, loyalty and ambitions shape the response.

A booked loss is part of the job. It should not automatically reduce partner trust. Repeatedly assigning the same person the fall can become a grievance when context and personality justify it. Missing a save because they were genuinely unable to intervene is different from deliberately refusing.

The usual path is settled partnership → friction → expressed grievance → crisis → repair or separation. Sudden serious misconduct can escalate faster, but a long-established team should not implode because a weekly random roll fired. Store the cause, who is upset and what they asked for. Use event limits so several modules do not independently pile punishment onto the same incident.

The manager can hold a joint meeting, back a member, offer a concrete singles opportunity, negotiate money or billing, rest the team, seek a fresh programme, arrange an amicable split, or push an unhappy partnership to continue. Choices cost something where appropriate, and promises are checked against actual later actions. Reassurance alone has limited effect. Wrestlers retain agency; the manager cannot guarantee that every crisis is repairable.

Possible conclusions include an amicable split, a reluctant final run, refusal to continue, walking out during a match, a backstage confrontation or an on-screen betrayal. A split can lead to singles careers, a feud, a new partnership or an eventual reunion. It should not automatically manufacture a successful feud or force both members out of the stable.

**Booked betrayal and genuine betrayal require separate handling.** An agreed television turn may deliberately end the public team and increase audience interest while leaving the performers on good professional terms. Secretly abandoning a partner or breaking an agreement can damage real trust and promoter confidence. A manager cannot order an unagreed turn as if it were an ordinary consequence-free angle.

For example: a team repeatedly delivers excellent matches, but one member receives the interviews and a singles title opportunity. Their partner asks for a fairer arrangement. The manager promises to address it, then keeps accepting the same terms. Chemistry remains excellent while commitment and trust deteriorate. A final confrontation now has a cause the player can trace back through their decisions. A different response could have kept the team together.

## Starting teams and a living tag scene

Author an initial field against the actual six rival stables and current roster allocations. A provisional target of six teams gives the circuit a recognisable tag scene without pairing everyone. Teams can work across promotions where contracts permit; they cannot work two matches in the same protected booking period merely because the divisions differ.

The starting field should include a respected established pair, experienced technicians, hard-hitting earners, a spectacular but inconsistent team, a veteran-and-prospect partnership and a successful pair with unequal ambitions. These are writing targets, not final assignments or new wrestlers. Select members from the existing roster, preserve their voices and explain their partnership in a short biography. Some rival managers should prefer singles wrestling.

Stagger tag bookings and title programmes across the four promotions. Six available teams can fill at most three tag bouts in a week before singles commitments are considered; four divisions cannot all assume an independent weekly opponent pool. Add tag bouts within the existing show and worker budgets, with card capacity measured consistently across formats.

For a new career, authored history can establish chemistry and reputation. Do not invent detailed simulated results or fake title defences to justify those values. Starting champions need a coherent distribution of strength, alignment and promotion access.

For an existing career, use current ownership and availability. Never move player wrestlers or override an established hostile relationship to restore a default pairing. Introduce eligible teams at the current date; start new championship histories with a launch tournament, inaugural title match or explicitly recorded award. If the field is too small, allow a delayed launch and ordinary tag bookings first.

AI managers need reasons to form teams: two suitable unteamed members, plausible demand from bookers, available dates, affordable commitments and a fit with the manager's strategy. They should train, retain, pause, repair and split partnerships using the same rules as the player. They need review intervals and cooldowns to avoid constantly renaming and rebuilding teams.

The world must replenish the scene as members retire, move or pursue singles careers. AI formation should respond to a shrinking division while respecting personalities and contracts. A thin field can reduce a promotion's tag schedule or postpone its title plans; it must not produce impossible opponents or instant replacement superteams.

## Divisions, rankings and championships

Rank teams within each promotion using their actual tag work, opponent quality, audience response and booker preferences. Team results do not automatically become singles ranking wins. Individual profiles can show tag appearances and contributions separately.

Bookings and opportunities should reflect momentum, reliability, crowd response, title programmes and promotion identity. Dockside, Pulse Underground, North Crown and Grand Union should retain their existing differences in taste and business pressure. A recognised team can have different standing at each promotion. Avoid booking the same pairing every week just because it is at the top of the table.

Each tag championship has one team holder and two named champions, a reign start, defences and lineage. Store the member IDs for that reign so history survives a split or rename. A team can hold belts at multiple promotions if contracts and availability allow it.

Short injury: retain the titles within a clearly stated defence grace period. Prolonged inability to defend: the promoter grants an extension or vacates the belts through an explained decision. Permanent split or retirement: vacate and record the reason. No substitute partner silently inherits half a championship. A complete pair moving to another stable can retain its identity and titles where the promoter's eligibility rules still permit it; moving one member requires explicit team reconciliation.

Title changes follow the actual result and the applicable rules. DQ, count-out and no-contest normally retain the titles. Neither an unplanned double-cross nor an invalid cover should award championships just because a winner was announced. Keep booked finish, actual result and championship consequence as separate facts.

## Bookings, money and preparation

Every offer needs a clear match format, both team identities, all four wrestlers, promotion, date, billing, duration, booked winning side, intended finisher/fall recipient where relevant, finish method and any title stakes. The offer should explain what happens if the winning wrestler or fall recipient changes during a legitimate adaptation.

Accepting must check and reserve all four participants together, including future dates and programme claims. Cancellation, illness, retirement and stale title offers must release or reissue the correct reservations. Check singles and tag conflicts through one shared availability rule. The tag partner cannot also be a ringside companion, a second booking or their own opponent.

Keep two individual wrestler contracts and wages. Show the total team purse and both members' allocation clearly, without introducing a third automatic team wage. The manager receives one team-booking settlement; only that agreed amount is credited. Tag fees need to cover two working wrestlers plausibly, while avoiding a universal earnings advantage over singles careers.

Negotiate protection for a particular member, shared billing and appropriate opportunities while leaving the booked winner with the booker. Future promises and programmes must reference the real team and both members. Recruiting an established pair can be a combined negotiation, but must still require two free contract slots and both actual contract costs.

In the agents' room, use a concise team plan with each participant's acceptance recorded. Choose the starter, likely isolation/comeback pattern, opportunities to tag, supported combinations and agreed finish. Do not make the player repeat the complete singles planning conversation four times. Partner objections should concern actual risk, workload, trust and ambition.

## The four-person match engine

This is the largest technical dependency. The current match state has two workers (`w` and `f`), two stamina values and a two-person physical graph. Tag matches need four persistent workers and per-worker condition, with one legal member of each side.

The reusable two-person move graph can handle the legal pair's ordinary exchanges, but the match must retain individual physical state as people enter and leave. A tag cannot transfer an injury, restore full stamina or make a grounded worker instantly appear on the apron. Recovery on the apron is partial and bounded; it does not undo accumulated damage.

The first complete tag simulation needs:

- Legal members, tag corners, apron positions and physically valid entry/exit transitions.
- Reachable tags, attempts to cut off the corner, denied tags and clear referee recognition.
- Isolation, hope, hot tags, controlled changes of pace and believable partner recovery.
- Pin and submission saves with reaction time, distance, availability and referee consequences.
- A limited legal overlap for double-team work, referee counts and illegal interference.
- A small complete repertoire of supported three-person moves and four-person closing sequences.
- All four participants' stamina, injury, fatigue, selling, compliance and remembered conduct.
- Explicit finish participants and a valid terminal route for the booked or actual result.
- Team results with accurate individual credit and exactly-once career consequences.

An illegal partner cannot ordinarily win by pinning somebody. A planned tag finisher requires the right people and physical setup. A crowd demanding a hot tag is an opportunity, not permission to teleport or invent a completed sequence. Preserve the current distinction between a requested move and an action the engine actually performed.

Training and trust should affect decisions and execution through evidence and bounded preferences. A chemistry value cannot bypass physical legality. Shared match duration and the existing pace controls still apply; tag matches do not need to be twice as long or demand twice as many decisions.

## BETA-VISION, commentary and match decisions

Show four distinct wrestlers with their correct portraits, bodies, attire and condition. Partners wait on the appropriate apron; the legal pair wrestles. Make the legal members clear in the surrounding broadcast UI without relying on floating name tags. Managers, companions and the referee remain separate actors.

Animate recognised tags, entry and exit, reaching for a partner, corner denial, saves, double-team sequences and walkouts. Team entrances and exits, winning music and championship presentation must cover both members. Camera framing and draw order need to handle three or four active wrestlers without obscuring the important contact.

Use structured event data with participant IDs, roles and physical outcomes for both animation and commentary. Avoid inferring a tag or a betrayal by searching the text of a commentary line. The report, replay/checkpoint and broadcast should all describe the same event.

Keep the existing ringside call budget and a compact action area. A contextual tag call can appear when relevant; it remains a request, with an explanation when there is no safe opening. Team-specific incidents include protecting a hurt partner, refusing a tag, breaking down over an agreed fall and responding to a walkout. A currently inactive wrestler still has a part in these situations.

Commentary must identify who tagged whom, who is legal, who attempted a save and why it failed. The final report shows team result, finish participants, both members' contribution and condition, chemistry evidence and any genuine grievance. Complete after-bell scenes before career progression, with the current saving and recovery guarantees.

## Team promos and after-the-bell development

Promos need composable dialogue for any two team members, rather than a bespoke script for each possible pairing. Both retain their personal voices. A spokesperson can lead, while their partner supports, interrupts, contradicts or rescues the exchange. Team-versus-team confrontations require four distinct participants, controlled turn-taking and shared promises with clearly identified responsibility.

After-bell scenes need joint celebration, crediting a partner, arguments over workload or the finish, abandonment, protecting a partner from an attack, manager intervention, amicable separation and betrayal. An agreed television turn and a genuine broken agreement must produce different backstage consequences. Team scenes should not require repeating the singles scene separately for each wrestler.

All these scenes must use witnessed events. A partner deliberately refusing a save differs from being physically prevented from making it. The graph records what happened; animation and commentary show it; the post-bell scene addresses it; the resulting memory informs later trust, ambitions and bookings. Three- and four-person after-bell actions need authored choreography too.

TT6A–TT6D are required release workstreams. TT2 establishes their shared event and participant contract early, so graph, animation, dialogue and consequences stay consistent.

## Current branch status

Team formation, names, pauses, splits and reunions persist with history. Six rival stables form their own starting partnerships and review new pairings over time as roster capacity, availability and existing memberships permit.

Dockside and Pulse Underground now run open tag divisions with separate pyramids, champions, reign histories and weekly off-screen circuit bookings. Tag bouts reserve all four participants, share the singles scheduling constraints and record individual fatigue/injury, team results and promotion business effects. Clean pin/submission finishes can transfer a tag title; DQ/count-out/no-contest retain it. Ownership departures vacate invalid titles. Other promotions remain singles-only for now.

Tag belt artwork has been generated in all four promotions' established styles; Dockside and Pulse use theirs immediately, while North Crown and Grand Union's designs are reserved for later divisions. Player teams can accept next-week Dockside/Pulse contracts and play them through a four-person broadcast. A tag requires an available standing corner approach followed by witnessed contact; all four workers retain individual stamina, damage, injury and workload. Typed action receipts identify the legal pair, and the two apron partners retain their appearances. The save contains the seeded match checkpoint. Result settlement pays the team once and updates both partnerships, all four workers, standings and eligible titles. Tags reserve all four participants against singles and AI cards. This first playable slice does not yet include tandem offence, partner saves, full tag-specific structure/chemistry progression, promos or after-bell scenes. It is not a completed TT2/TT3 or public-release milestone.

All development remains on `tagteams`, published to its separate preview address and save namespace. Existing preview careers receive the world update on load, without moving player wrestlers or replacing their partnerships.

## Other systems that must participate

| System | Required tag behaviour |
| --- | --- |
| Roster and profiles | Form/name/pause/split teams; show membership, partner, history and availability |
| Training | Joint practice uses real time and condition for both members; individual development remains possible |
| Ambitions and promises | Team success, unequal recognition and singles opportunities interact coherently |
| Promos and after-bell scenes | Both members have voices; agreed turns and genuine conflict leave different consequences |
| Rivalries and programmes | Team-level feuds and title chases coexist with individual history |
| Rival management and transfers | Partnerships influence signings and retention without overriding ownership or capacity |
| Rankings and titles | Team records and reigns are separate from singles records |
| Business and finances | Account for one tag bout and its real costs, quality and audience effect |
| Ringfax and news | Tag champions, contenders, pair profiles, results, new formations and splits |
| Records and saves | Four participants, team IDs, reign member snapshots and recoverable match state |
| Onboarding | Explain tags, partner management and the manager's role briefly |
| Mobile | Four-person broadcast and compact decisions remain usable without extra match-night scrolling |
| Switch Edition | Form, book, prepare, play and settle tags through the shared rules, with concise speech and manageable scans |

Switch Edition should receive shared-engine support deliberately. Its speech must identify actual wrestlers and read title/results text naturally. Keep its separate save keys and accessible presentation. A shorter commentary option should not remove the player's important partnership decisions.

## Data boundaries and compatibility

Current names create two traps: `territory.teams` means rival **stables**, and an offer's `tag` is a booking **label**, such as “Title match”. Neither is a ready-made tag-team model. Introduce an explicit tag-team collection and a match-format field instead of overloading those names.

Separate the team record, the per-promotion tag standing, the championship reign and the booked participant snapshot. The same team can appear in several promotions; its global membership must not be duplicated for each ranking table.

The match contract and result need side/team IDs, all worker IDs, booked versus actual finish, finish participants, per-worker effects and witnessed team events. Extend settlement so money, injuries, records, title changes and memories occur once per match. Audit every existing result stage that assumes one player worker and one opponent; adding a second payout call is not a safe solution.

Migration must be versioned and repeatable. Preserve singles history, current champions, finances, ownership and both editions' separate save boundaries. Do not create historical tag matches from old singles meetings. An in-progress singles match must finish through its compatible path after an update. New in-progress tag checkpoints must preserve all four participants, legal members, pending decisions and the simulation's random state.

## Delivery plan

Keep implementation in reviewable changes, with each stage building on stable contracts. Internal foundations can merge before the public feature is enabled. Version numbering can be chosen once the release scope is confirmed.

| Stage | Deliverable | Completion evidence |
| --- | --- | --- |
| TT1 — model and membership | Versioned team records, formation/name/pause/split operations, history and shared validation | Duplicate membership is impossible; renames preserve records; old saves load; ownership changes reconcile |
| TT2 — playable match prototype | Four-worker simulation, legal tags, basic saves and finish rules, connected to a temporary broadcast preview | One complete tag bout visibly runs with four correct wrestlers; legal members, stamina, finish and checkpoint agree |
| TT3 — bookings and settlement | Four-worker offers, date reservations, team preparation, one financial/result pipeline | Two members can accept, play and settle a real career booking; singles conflicts and repeat settlement are rejected |
| TT4 — world and championships | Authored starting teams, AI formation, promotion standings, tag belts and programmes | New and existing careers develop a viable division; title changes/vacancies follow real eligibility and results |
| TT5 — relationships and splits | Chemistry progression, directional trust, ambitions, grievances, repair and separation | A seeded storyline can be traced from choices to crisis and consequence; agreed turns do not falsely destroy backstage trust |
| TT6A — graph expansion | Authored tag attempts, isolation, hot tags, saves, team moves, counters, mistakes and alternative exits | Witnessed events identify all participants and preserve legal and physical state |
| TT6B — animation | Apron behaviour, tags, entries/exits, multi-person contact, saves, team entrances and celebrations | Animation follows the actual graph events with correct identities, contact and selling |
| TT6C — team promos | Partner-aware and four-person dialogue, interruptions, shared promises, individual voices and team circumstances | Any permitted pairing has coherent dialogue; public performance and private trust remain distinct |
| TT6D — after the bell | Team celebrations, blame, protection, walkouts, reconciliation and agreed or unagreed turns | Scenes address actual match events, animate the relevant people and persist the right consequences |
| TT7 — complete interfaces | Stable/profile screens, negotiation, promos, Ringfax, onboarding, mobile and Switch Edition | A normal career and a Switch career complete the tag-management loop with understandable feedback |
| TT8 — balance and release | Multi-season simulation, migration/recovery review and focused manual playtesting | The tag scene survives churn; established teams matter; singles remain worthwhile; no blocked progression or duplicated money |

TT2 deliberately puts a real four-person prototype early in the schedule. It will expose the hardest engine and animation assumptions before large amounts of UI, dialogue and AI content are built around them. TT4 and TT5 rely on the contracts from TT1–TT3; public release needs the whole loop, including relationship consequences and presentation.

## Focused validation and release criteria

Use existing test infrastructure and a small set of meaningful scenario checks. There is no need for a separate workflow per stage or tests that merely search source text for new labels.

- **Membership and churn:** form any permitted pair; reject duplicate membership; pause/reunite; release, poach or retire one member; preserve historic names and reigns.
- **Booking integrity:** reserve all four people; detect singles/tag/future-programme conflicts; reconcile stale teams, cancellations, absences and title changes.
- **Match integrity:** fatigue persists through tags; non-legal covers do not win; saves and combinations require real openings; actual finish participants match the report.
- **Consequences:** one purse; all four condition records updated correctly; correct team standings and title lineage; one incident produces one set of memories.
- **Relationship stories:** two highly compatible professionals can remain together; friends can improve; unequal ambitions can lead to a warned, consequential split; a booked betrayal remains professionally agreed.
- **Recovery:** reload during a tag, decision, finishing sequence and post-bell scene; resume without rerolling incidents, replacing workers or repeating settlement.
- **World balance:** run several seeded multi-season careers with AI formation, injury, transfers and retirement. Check opponent variety, viable divisions, booking frequency, title vacancies, finances and the continuing value of singles careers.
- **Interface checks:** manually complete the tag loop on desktop/mobile and through the Switch Edition's speech and scanning controls. Retain an ordinary singles-career smoke check.

Tune from evidence rather than a promise that tags are automatically balanced. Key measures are team survival and turnover, title defence frequency, repeat pairings, unfillable offers, earnings per occupied contract slot, chemistry growth, crisis frequency and the player effort needed per show. Healthy long-term partnerships must remain possible; dramatic breakups should be memorable events.

## Source references inspected

The links below point to the reviewed snapshot. They are evidence for existing integration points, not claims that the proposed features have shipped.

- [Current game rules, stable capacity, promotion role and edition overview](https://github.com/southernadd-cmyk/wrestler/blob/a60e3b37e3b4f1ee509c0b21a90d0141e506d631/readme.md)
- [Architecture: existing divisions, titles and relationships](https://github.com/southernadd-cmyk/wrestler/blob/a60e3b37e3b4f1ee509c0b21a90d0141e506d631/docs/architecture.md#L96)
- [Relationships: pair bonds, recorded causes and existing backstage escalation](https://github.com/southernadd-cmyk/wrestler/blob/a60e3b37e3b4f1ee509c0b21a90d0141e506d631/assets/js/relationships.js)
- [Memory: manager trust and separately recorded professional pair evidence](https://github.com/southernadd-cmyk/wrestler/blob/a60e3b37e3b4f1ee509c0b21a90d0141e506d631/assets/js/memory.js)
- [Territory: stable collection, individual rankings and title holders](https://github.com/southernadd-cmyk/wrestler/blob/a60e3b37e3b4f1ee509c0b21a90d0141e506d631/assets/js/territory.js)
- [Career: two-person booking contracts and result settlement](https://github.com/southernadd-cmyk/wrestler/blob/a60e3b37e3b4f1ee509c0b21a90d0141e506d631/assets/js/career.js#L721)
- [Booking office: booker-owned storylines, claims and cards](https://github.com/southernadd-cmyk/wrestler/blob/a60e3b37e3b4f1ee509c0b21a90d0141e506d631/assets/js/booking-office.js)
- [Rival managers: strategies, lobbying, signings and poaching](https://github.com/southernadd-cmyk/wrestler/blob/a60e3b37e3b4f1ee509c0b21a90d0141e506d631/assets/js/rival-managers.js)
- [Living world: contract ownership and stable reconciliation](https://github.com/southernadd-cmyk/wrestler/blob/a60e3b37e3b4f1ee509c0b21a90d0141e506d631/assets/js/living-world.js)
- [Match creation: current two-worker state and stamina](https://github.com/southernadd-cmyk/wrestler/blob/a60e3b37e3b4f1ee509c0b21a90d0141e506d631/assets/js/match-engine.js#L363)
- [Outcome interpretation: actual result and title-change permission](https://github.com/southernadd-cmyk/wrestler/blob/a60e3b37e3b4f1ee509c0b21a90d0141e506d631/assets/js/outcome.js)
- [BETA-VISION live actors and corner participants](https://github.com/southernadd-cmyk/wrestler/blob/a60e3b37e3b4f1ee509c0b21a90d0141e506d631/assets/js/lab-live.js)
- [BETA-VISION rendering and results](https://github.com/southernadd-cmyk/wrestler/tree/a60e3b37e3b4f1ee509c0b21a90d0141e506d631/assets/js)
- [Switch Edition: shared rules, separate saves and accessible flows](https://github.com/southernadd-cmyk/wrestler/blob/a60e3b37e3b4f1ee509c0b21a90d0141e506d631/switch/README.md)