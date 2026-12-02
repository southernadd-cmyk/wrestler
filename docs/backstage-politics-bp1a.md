# BP1A — Directional relationship foundation

Production API: `OfficeBackstagePolitics` in relationships.js, alongside the unchanged OfficeBonds API. No gameplay consumers, events, new UI, RNG or automatic save mutations.

| Axis | Range | Neutral |
|---|---|---|
| Personal affinity | -100 to 100 | 0 |
| Professional respect | -100 to 100 | 0 |
| Professional trust | 0 to 100 | 50 |
| Resentment | 0 to 100 | 0 |
| Jealousy | 0 to 100 | 0 |

`read(save, from, to)` returns a detached normalised record; invalid/self pairs return null. `key(from,to)` is ordered. Legacy reads project half the old bounded symmetric score into affinity only; that is a deliberately conservative migration heuristic, not inferred psychological fact. `migrate(save)` explicitly initialises sparse version-1 records or normalises existing records. Only nonzero legacy pairs are seeded; neutral defaults require no allocation. Existing bond data is untouched. Evidence references are deduplicated and bounded to twelve. Unsupported future versions are preserved and return neutral reads. No gameplay rule uses these values yet.

Migration is explicit in BP1A, rather than rewriting old careers on inspection or changing fresh-save shape. BP1B will initialise at event settlement and deduplicate source events; BP1C and BP10 will migrate actual consumers. Ownership/lifecycle pruning and recurrence are later work. This preserves the existing five-star calibration, booking decisions, match contracts and save key.

Run `node tests/backstage-politics-bp1a.test.cjs` for the focused production integration test. The BP0 career audit remains the before-behaviour benchmark and must run before changing gameplay.
