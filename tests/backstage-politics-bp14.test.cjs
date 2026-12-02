'use strict';
// BP14B comparison against recorded BP14A baseline: four fixed careers, four seasons, through production
// weekly settlement. No quotas for rare scenes and no timing assertions.
const assert=require('node:assert/strict');
const {run}=require('../tools/backstage-politics-career-audit.cjs');
const rows=[13,27,41,91].map(seed=>run(seed,64));
console.log('BP14A REFERENCE '+JSON.stringify({weeks:256,matches:872,decisions:{bond_score:36,bond_friends:36,bond_vouch:10,bond_grudge:1},rumourReports:1,mentorWeeks:0,professionalPairWeeks:0,aiCases:57,peakPoliticsBytes:221142}));
console.log('BP14B REFERENCE '+JSON.stringify({weeks:256,matches:841,decisions:{bond_score:40,bond_friends:15,bond_vouch:11},rumourReports:0,mentorWeeks:0,professionalPairWeeks:1416,aiCases:85}));
for(const r of rows){
 console.log('BP14 CAREER '+JSON.stringify(r));
 assert.deepEqual(r.problems,[],'career integrity seed '+r.seed);
 assert.deepEqual(r.systemErrors,[],'system errors seed '+r.seed);
 assert.deepEqual(r.politicalIssues,[],'political integrity seed '+r.seed);
 assert.ok(r.weeks>=48,'at least three seasons completed seed '+r.seed);
 assert.ok(r.predicted>=r.weeks*.75,'preview parity checked most weeks seed '+r.seed);
}
const total=key=>rows.reduce((n,r)=>n+(r[key]||0),0);
const decisions={},outcomes={};
for(const r of rows){for(const [k,v] of Object.entries(r.decisions))if(k.startsWith('bond_'))decisions[k]=(decisions[k]||0)+v;for(const [k,v] of Object.entries(r.disputeOutcomes))outcomes[k]=(outcomes[k]||0)+v;}
console.log('BP14 TOTAL '+JSON.stringify({careers:rows.length,weeks:total('weeks'),matches:total('matches'),predicted:total('predicted'),decisions,outcomes,mediatorOffered:total('mediatorOffered'),travelOffered:total('travelOffered'),rumourReports:total('rumourReports'),mentorWeeks:total('mentorWeeks'),circleWeeks:total('circleWeeks'),retentionWeeks:total('retentionWeeks'),aiCases:total('aiCases'),pairWeeks:total('pairWeeks'),alliedPairWeeks:total('alliedPairWeeks'),rivalPairWeeks:total('rivalPairWeeks'),evidencedPairWeeks:total('evidencedPairWeeks'),professionalPairWeeks:total('professionalPairWeeks'),cautionPairWeeks:total('cautionPairWeeks'),peakPoliticsBytes:Math.max(...rows.map(r=>r.peakPoliticsBytes)),peakSaveBytes:Math.max(...rows.map(r=>r.peakSaveBytes)),peakPoliticalPending:Math.max(...rows.map(r=>r.politicalPendingPeak)),maxWeekMs:Math.max(...rows.map(r=>r.maxWeekMs))}));
