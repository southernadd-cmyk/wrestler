'use strict';
// L8: a pre-v4, pre-tag-team save upgraded through the real import/load path.
// world-v4.test.cjs covers direct activation (the fix in #1120); this covers the
// path a player's old save takes, and that no existing career is reset.
const assert=require('node:assert/strict');
const {engine}=require('./_world.cjs');

const {root:r}=engine(17,null,{features:{tagTeams:true}});
const G=r.OfficeGame,D=r.OfficeData;
const json=x=>JSON.stringify(x);

// A played career: a signed wrestler with progress, results and a career status.
G.fresh();assert.equal(G.sign('mara'),null);
for(let i=0;i<3;i++)G.endWeek();
const w=G.S.roster[0];w.ring=81;
assert.ok(w.careerStatus?.v===1&&w.careerStage,'the played wrestler is already classified');
const kept={status:json({stage:w.careerStage,standing:w.standing,status:w.careerStatus}),history:json(G.S.history),cash:G.S.cash,cards:json(G.S.territory.cards.dock)};

// Rebuild it as a v21 save from before the living world and before tag teams.
const legacy=JSON.parse(json(G.S));
legacy.v=21;delete legacy.worldV4;
const tagKeys=Object.keys(legacy).filter(k=>/^tag/i.test(k));
assert.ok(tagKeys.length>=2,'the current save has tag state to remove');
for(const k of tagKeys)delete legacy[k];
legacy.territory.teams=legacy.territory.teams.slice(0,3);
legacy.territory.teams.forEach(t=>{t.roster=t.roster.filter(id=>D.TALENT.some(x=>x.id===id)||D.FOES.some(x=>x.id===id))});
legacy.free=legacy.free.filter(x=>D.TALENT.some(y=>y.id===x.id));

assert.equal(G.importCareer(legacy),true,'the legacy save imports');
const S=G.S;
assert.equal(S.v,22);assert.equal(S.worldV4?.version,4,'the living world is active');
assert.equal(S.free.length,19,'11 legacy market workers plus 8 new free agents');

// Every identity is classified in the first upgraded save, not on a later load.
for(const [id,c] of Object.entries(S.worldV4.contracts)){
 if(c.owner==='retired')continue;
 const x=G.W(id)||G.personnel(S,id);
 assert.ok(x?.careerStage&&x.standing&&x.careerStatus?.v===1,'classified on first upgrade: '+id);
}
for(const x of S.free)assert.ok(x.careerStage&&x.careerStatus?.v===1,'free agent has a career stage: '+x.id);
assert.ok(S.tagTeams&&S.tagCircuit,'tag state is rebuilt for a pre-tag save');

// Nothing the player earned is reset.
const w2=S.roster[0];
assert.equal(w2.ring,81,'player progress kept');
assert.equal(json({stage:w2.careerStage,standing:w2.standing,status:w2.careerStatus}),kept.status,'existing career status kept');
assert.equal(json(S.history),kept.history,'match history kept');
assert.equal(S.cash,kept.cash,'bank balance kept');
// Activation seeds the new entrants on the ladder; every existing entry is untouched.
for(const [id,row] of Object.entries(JSON.parse(kept.cards)))assert.equal(json(S.territory.cards.dock[id]),json(row),'card ladder entry kept: '+id);

// Repeated migration and save/load are no-ops.
const first=json(S);
assert.equal(G.importCareer(JSON.parse(first)),true);
assert.equal(json(G.S),first,'importing the upgraded save again changes nothing');
assert.notEqual(G.save(),false);const saved=json(G.S);
assert.ok(G.load());assert.equal(json(G.S),saved,'save then load is identical');
console.log('PASS L8: pre-v4, pre-tag save upgrades through import with every stage set, nothing reset, idempotent re-import and save/load');
