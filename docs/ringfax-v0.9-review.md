# Ringfax v0.9 — integration review

## Scope

RF2–RF11 introduced an editorial desk, eight persistent readers, public-event reactions, continuing correspondence, explicit unverified backstage leaks, six columnists, regional and rival-stable reporting, singles predictions and fan polls, dated archives and contextual Fastext controls. RF12 corrects archive overflow, removes private agency plans and unconfirmed offers from Grapevine, and voids predictions for removed bookings at week settlement.

## Verification

`node tests/ringfax-phase1.test.cjs` now includes a fixed-seed 48-week career using the existing world simulation driver. It checks weekly archive uniqueness and bounds, cumulative prediction scores, expired polls, page widths, subpage limits, read-only rendering and season-end JSON round trips. The driver also checks core career invariants and performs its ordinary save hydration and extra week. [Final integration CI](https://github.com/southernadd-cmyk/wrestler/actions/runs/46884378344) passed: 49 weekly settlements, 159 player matches, 132 scored predictions per reader, three season-end JSON round trips, 32-edition archive cap. Targeted regression duration: 11 seconds. The browser job was skipped. The simulated bouts use sampled results rather than interactive play.

## Release gate

- [x] Targeted simulation and Ringfax regression checks green.
- [ ] Check real desktop and phone layout, archive navigation and Switch Edition with a human playthrough; those checks are not yet verified in this review.
- [x] Update the newsletter masthead, Main Event and back-issues links to v0.9.

## Known boundaries

Archives retain selected articles for 32 editions, not a permanent archive of every page. Predictions cover confirmed player singles bookings, not all circuit or tag fixtures. Columnists have fixed editorial preferences. Backstage stories require explicit public leaks; private agency strategies are not publishable evidence. The tag-team release is separate.
