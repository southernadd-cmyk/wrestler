# BP1B — Relationship event processing

The existing `OfficeBonds.shift` settlement point now shadows reviewed, source-tagged events into BP1A's directed store. It uses the existing durable pair/source deduplication ledger; the twelve recent evidence references per direction are explanatory, not a replay ledger. The first recognised event migrates the previous legacy scores before adding the new effect. No RNG, extra inbox messages, money changes, new workflows or changes to match ratings. The legacy score and all existing consumers remain authoritative.

| Evidence | Directional interpretation |
|---|---|
| Shared travel / tense travel | Both personal affinities change modestly |
| Overlooked for featured billing | Only the overlooked worker becomes jealous and resentful |
| Good/poor match | Both professional respect changes; good work adds trust |
| Earned agreed layout | Mutual professional trust |
| Injury / humiliating loss / protected loss | The affected worker's perspective, not automatic mutual dislike |
| Refused a double-cross | The other worker can gain trust |
| Agreed training / mediation | Mutual affinity and/or reduced resentment |
| Vouching, ringside support, mouthpiece | Beneficiary/speaker perspective where known |
| Actual betrayal or leak | Affected worker loses trust; explicit actor/victim role supplied at reviewed internal sites |
| Tag loyalty, blame, walkout, breakup | Appropriate affected direction or shared strain |

Public feud heat, worked angles, duplicate breakthrough rating evidence, ambiguous generic respect/grudge messages and unknown kinds are intentionally not mapped yet. Scripted attacks must not be mistaken for private hostility. Some external betrayal callers lack explicit role metadata and remain legacy-only until audited. Effects are initial bounded design values, not tuned using a full career benchmark.

The existing BP0 full-career audit is still outstanding before consumer behaviour changes. BP1B only collects shadow data. Run `node tests/backstage-politics-bp1b.test.cjs` and the BP0 audit before BP1C. Future work: explicit evidence provenance and role metadata for remaining producers, shadow comparison against the existing model, then migrate selected consumers without stacking bonuses.
