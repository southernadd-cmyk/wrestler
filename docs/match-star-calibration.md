# Match star calibration

Fixed-seed A/B at base `3f84e6ed218717f4ed70dac2edc3c9932e6192bb`, using the existing Graph Lab harness and the current 80-wrestler roster. These are controlled engine simulations, not interactive career playthroughs.

| Sample | Bouts per version | Old mean | New mean | Old 4+ | New 4+ | Old 5 | New 5 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Dock, original benchmark | 500 | 3.321 | 2.970 | 97 | 36 | 1 | 0 |
| All four promotions | 500 | 3.304 | 2.971 | 93 | 31 | 2 | 0 |
| Elite, heated, prepared main events | 200 | 4.629 | 4.567 | 199 | 196 | 50 | 43 |

The original brawl anomaly was partly a sampling artefact: Dock favours brawls. The promotion preference now adds 2.5 quality points instead of 6 for any plan. Style fit and preparation remain. The revised work scale, smaller sustained/peak crowd bonus, bounded near-fall credit and stronger mistake penalty keep ordinary matches near three stars. Duration and double count-out no longer earn automatic bonuses. Existing earned construction, spectacle and layout credit remain. No RNG draws or finish routes are added.

Run `node tests/match-star-calibration.test.cjs` for the balanced and elite checks. The elite cohort deliberately stacks preparation, heat and talent, so its five-star rate is not a forecast for ordinary career play. Signed interactive layouts and career progression warrant separate playtesting.
