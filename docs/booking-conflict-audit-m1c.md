# M1C — Booking conflict audit

Follow-up to the 7 December 2026 singles and tag teams audit (M1A #1121,
M1B #1122). It measures whether any wrestler works two incompatible fixtures
on the same show date, across every format, in real careers.

## What is checked

`tests/_world.cjs` `bookingLedger()` records every appearance on every show
date, keyed by match:

- AI singles (`territory.lastResults.matches`)
- AI tags (`lastResults.tagMatches`, all four workers)
- your singles and tag results (`history`; tags count all four participants,
  not just the pair legal at the bell)
- signed reservations: singles card and future bookings, programme dates,
  title and tournament fixtures, signed tag fixtures and tag programme chapters

A reservation and the result it becomes share the same key, so one match is
one appearance. The ledger is checked:

1. after the circuit settles,
2. after match night, so your results are compared with the AI circuit for the
   same week (the previous mixed-career check never did this: it ran before
   match night and straight after `endWeek`),
3. after save/reload.

It reports:

- **conflict**: one wrestler, two different matches, same date
- **overwritten**: a signed reservation dropped while your side could still
  work, while the rival named in it works elsewhere that date
- **changed**: a signed date or cast silently changed
- **duplicate settlement**: a result recorded twice

`tests/booking-conflict-audit.test.cjs` first proves the detector catches each
of those when they are injected deliberately. It then plays three 64-week
careers with real engines, offers, settlements and weekly save/reload. Every
week it compares the circuit forecast (made from a copy) with the settled
results. The ledger is also wired into `tests/world-soak.test.cjs` (4 singles
careers × 48 weeks) and `tests/tag-mixed-career.test.cjs` (2 mixed careers
× 48 weeks).

## Before and after

Same test, same seeds, 64 weeks per career. "Before" is `d6d21262` (main
before M1A); "after" is main after M1B (`8c272495`). A conflict is one
wrestler-week that clashes.

| Career | Before: conflicts | After: conflicts | Before: player matches | After: player matches |
|---|---:|---:|---:|---:|
| Singles only (tags enabled), seed 17, 3 wrestlers | **49** | **0** | 152 singles | 156 singles |
| Tag only, seed 43, 1 team | **65** | **0** | 50 tags, 9 singles | 51 tags, 10 singles |
| Two tag teams, seed 91 | **111** | **0** | 98 tags, 12 singles | 106 tags, 11 singles |

All three careers, after M1B:

- **Overwritten reservations:** 0 after (also 0 before).
- **Moved signed dates:** 0.
- **Duplicate settlements:** 0.
- **Forecast against settled circuit:** 0 differences in 180 checked weeks. The
  12 season-break weeks are skipped (retirements, intakes and contracts change
  the world), using the same rule as `world-soak`. Before the rule was added,
  the strict comparison found one difference on CI (Node 22) in a season-break
  week.
- **Runtime note:** seeded careers diverge between Node 22 (CI: 167 singles
  matches) and Node 26 (local: 156). Both runs have zero conflicts. This is
  for the SOAK phase: a seed is only reproducible on one Node version.
- **Launch tournaments:** crowned at North Crown and Grand Union in every career.
- **Belts:** singles titles held at every promotion.
- **Outcome:** all careers still active.

Before M1A, 49 of 152 player singles matches (32%) had an opponent who also
worked the AI circuit that night. The original audit's 47% was measured with
a different method; both are now 0.

### Booking opportunities and work

| Career | Weeks with an offer (before → after) | Unit-weeks worked (before → after) |
|---|---|---|
| Singles only | 178 → 178 of 192 | 152 → 156 |
| Tag only | 50 → 52 of 64 | 59 → 61 |
| Two tag teams | 103 → 109 of 128 | 110 → 117 |

Removing double bookings did not cost the player work; every career worked
slightly more.

### AI circuit activity (64 weeks)

| Career | AI singles (before → after) | AI tags (before → after) |
|---|---|---|
| Singles only | 916 → 915 | 129 → 126 |
| Tag only | 918 → 906 (−1%) | 129 → 121 (−6%) |
| Two tag teams | 923 → 891 (−3%) | 130 → **75 (−42%)** |

## Outstanding risk

With **two player tag teams**, AI tag activity falls by 42%. M1B holds up to
two rival teams per free player team when the AI schedule would otherwise
leave that team without two opponents. Two player teams can hold four of the
small pool of rival teams, which crowds out the AI's two weekly tag bouts.
Single-team and singles careers are barely affected.

This is a balance question, not a booking conflict. It is recorded here for
the BAL/SOAK phases rather than changed in M1C. For example, player teams
could share one spare opponent instead of each holding two.

## Reproduce

```
node tests/booking-conflict-audit.test.cjs            # strict, 64 weeks
M1C_REPORT=1 node tests/booking-conflict-audit.test.cjs  # measure without stopping
M1C_WEEKS=16 node tests/booking-conflict-audit.test.cjs  # quick run
```

To measure an older commit, copy `tests/_world.cjs` and
`tests/booking-conflict-audit.test.cjs` into a worktree of that commit and run
with `M1C_REPORT=1`.
