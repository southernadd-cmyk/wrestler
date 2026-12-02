# BP2 — Contextual personality and political behaviour

Adds a politics-specific model on the existing OfficePsychology fuzzy inference kernel, in relationships.js. Eight overlapping tendencies: leadership, mediation, mentorship, solidarity, advocacy, opportunism, confrontation and discretion. There is no fixed personality class, new persistent character stat, or random assignment.

Inputs are the worker's current ego, professionalism, loyalty, fatigue, age proxy for experience, current ambition/satisfaction if recorded, and evidenced directed relationship trust, affinity, jealousy and resentment toward the particular target. Missing evidence remains unknown, rather than assuming that a legacy scalar or a wrestler's public gimmick proves private motives. Values and rule activations are available for diagnostics only. Age is only a provisional proxy for experience, not a claim about years in the industry.

The existing stablemate grievance decision now selects its opening privately/directly/constructively/assertively using a career-seeded independent weighted selector. Its options, triggering conditions, money and outcomes remain exactly the same. This makes existing dialogue more character-sensitive without changing incident rates. No fabricated incident, extra demand, added RNG draw or private score display. BP3–BP9 can consume the derived tendencies for groups, influence, mentorship and disputes, subject to real eligibility and full-career calibration.

Initial fuzzy weights and thresholds are design choices, not statistically fitted estimates. Dispositions are not behavioural probabilities. The full-career baseline and consequential behaviour tuning remain outstanding; this phase changes the way an eligible complaint is expressed, not its numerical consequences. No CI workflow additions.

Run `node tests/backstage-politics-bp2.test.cjs` for focused integration, including contrasting characters, changing ambition and grievance context, unknown facts, repeatability, pure reads and the existing inbox decision.
