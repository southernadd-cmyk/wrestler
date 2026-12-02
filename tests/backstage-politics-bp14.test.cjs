'use strict';
// BP14 baseline: four fixed careers, four seasons, through production
// weekly settlement. No quotas for rare scenes and no timing assertions.
const assert=require('node:assert/strict');
const {run}=require('../tools/backstage-politics-career-audit.cjs');
const rows=[13,27,41,91].map(seed=>run(seed,64));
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
