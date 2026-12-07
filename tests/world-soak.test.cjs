'use strict';
// The whole world at once: careers played for three seasons with every system switched on (ambitions,
// the bookers' storylines, rival managers, the promotions' business, programmes, approaches, bids,
// releases), checked after every week. Seeded, so each run plays the same careers.
// For a wider hunt across many careers: node tools/world-sweep.cjs 1 100 48
const assert=require('node:assert/strict');
const {play}=require('./_world.cjs');
const SEEDS=[3,10,24,41];
const totals={};
for(const seed of SEEDS){
 const {problems,stats}=play(seed,48);
 assert.deepEqual(problems,[],`seed ${seed}:\n  `+problems.join('\n  '));
 assert.ok(stats.weeks>=40,`seed ${seed} plays most of three seasons (${stats.weeks} weeks)`);
 // Season transitions are deliberately excluded by the forecast harness:
 // intake and retirements can change the available population. Apply the
 // unchanged 75% target to comparable non-transition weeks, just as the
 // economy audit already does. Availability cancellations still count
 // against that target; a skipped week is never a successful prediction.
 const eligible=stats.weeks-stats.breaks;
 console.log('WORLD PREDICTION COVERAGE '+JSON.stringify({seed,weeks:stats.weeks,eligible,checked:stats.predicted,seasonTransitions:stats.breaks,reservationChanges:stats.predictionReservationChanges,postBookingChanges:stats.predictionPostBookingChanges,unavailable:stats.predictionUnavailable}));
 assert.equal(stats.predictionUnavailable,0,'every week has committed booking evidence');
 assert.equal(stats.predicted+stats.skipped,stats.weeks,'weekly forecast accounting');
 assert.equal(stats.predicted+stats.predictionReservationChanges,eligible,'all non-transition weeks are accounted for');
 assert.ok(stats.predicted>=eligible*.75,`seed ${seed}: the prediction is checked most non-transition weeks (${stats.predicted} of ${eligible})`);
 for(const [k,v] of Object.entries(stats))totals[k]=(totals[k]||0)+v;
}
// The systems actually got exercised, so a clean run means something.
assert.ok(totals.programmes>=4,'programmes were signed: '+totals.programmes);
assert.ok(totals.arcs>=4,'programme chapters were actually played: '+totals.arcs);
assert.ok(totals.approaches>=2,'approaches were made: '+totals.approaches);
assert.ok(totals.bids>=2,'managers bid for your wrestlers: '+totals.bids);
assert.ok(totals.titleChanges>=10,'belts changed hands: '+totals.titleChanges);
assert.ok(totals.released>=4,'wrestlers were released: '+totals.released);
assert.ok(totals.afters>=40&&totals.callouts>=3,'after the bell ran: '+totals.afters+' segments, '+totals.callouts+' callouts landed');
assert.ok(totals.corners>=40,'seconds went to ringside: '+totals.corners);
assert.ok(totals.mouths>=10,'mouthpieces did the talking: '+totals.mouths);
assert.ok(totals.signings>=10,'contract signings were held: '+totals.signings);
assert.ok(totals.stipAsks>=10&&totals.stips>=2,'stipulations were asked for: '+totals.stipAsks+', '+totals.stips+' given');
console.log(`PASS world soak: ${SEEDS.length} careers × 48 weeks, every system on, checked weekly (${totals.weeks} weeks, ${totals.matches} of your matches, ${totals.programmes} programmes, ${totals.arcs} programme chapters, ${totals.approaches} approaches, ${totals.bids} bids, ${totals.titleChanges} title changes, ${totals.raids} raids, ${totals.afters} post-match segments, ${totals.callouts} callouts, ${totals.corners} at ringside, ${totals.stips}/${totals.stipAsks} stipulations granted, ${totals.signings} contract signings, ${totals.mouths} promos by a mouthpiece; circuit prediction checked ${totals.predicted} times)`);
