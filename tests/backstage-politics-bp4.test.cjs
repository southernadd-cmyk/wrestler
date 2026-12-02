'use strict';
const assert=require('node:assert/strict'),{engine}=require('./_world.cjs');
const {root}=engine(41),G=root.OfficeGame,B=root.OfficeBonds,P=root.OfficeBackstagePolitics;
const a='rex',b='lyra',c='silas';
const fixture={roster:[{id:a,short:'Titan',ego:90,pro:30,heat:99,loyal:30,age:30},{id:b,short:'Knox',ego:65,pro:55,loyal:60,age:23},{id:c,short:'Rush',ego:25,pro:90,loyal:90,age:40,fatigue:10}]};
P.migrate(fixture);
function link(s,from,to,overrides={}){
 s.backstagePolitics.relations[P.key(from,to)]={trust:75,respect:25,affinity:0,resentment:0,jealousy:0,evidence:['first','second'],...overrides};
}
assert.equal(P.mediator(fixture,a,b),null,'fame and professionalism alone do not confer influence');
link(fixture,a,c);assert.equal(P.mediator(fixture,a,b),null,'one side is not enough');
link(fixture,b,c,{respect:0,affinity:70});assert.equal(P.mediator(fixture,a,b),null,'friendship alone is insufficient');
link(fixture,b,c);assert.equal(P.mediator(fixture,a,b).id,c);
assert.equal(P.influence(fixture,c).supporters.length,2);
const frozen=JSON.stringify(fixture);P.influence(fixture,c);P.mediator(fixture,a,b);assert.equal(JSON.stringify(fixture),frozen);
fixture.roster[2].fatigue=85;assert.equal(P.mediator(fixture,a,b),null);fixture.roster[2].fatigue=10;
fixture.roster.pop();assert.equal(P.mediator(fixture,a,b),null);
assert.equal(P.influence(fixture,c),null);
function career(){
 G.fresh();G.S.cash=99999;assert.equal(G.sign('lyra')??null,null);
 const peer=G.S.free.find(w=>w.id!=='lyra'&&(w.ego||0)<65);assert.ok(peer);assert.equal(G.sign(peer.id)??null,null);
 const third=G.S.free.find(w=>w.id!==peer.id&&w.id!=='lyra');assert.ok(third);assert.equal(G.sign(third.id)??null,null);
 Object.assign(G.W(third.id),{pro:90,ego:25,loyal:90,fatigue:10});
 const s=G.S;s.inbox=[];P.migrate(s);link(s,'lyra',third.id);link(s,peer.id,third.id);
 link(s,'lyra',peer.id,{resentment:20});link(s,peer.id,'lyra',{resentment:20});
 B.shift('lyra',peer.id,-60,'test','A real disagreement','bp4:grudge');s.bonds.lastScene=-99;
 G.endWeek();
 const m=s.inbox.find(x=>x.dtype==='bond_grudge');assert.ok(m);
 const option=m.options.find(o=>o.id==='mediate:'+third.id);assert.ok(option,'eligible mediator appears in existing decision');
 return {s,m,third,peer,option};
}
{
 const {s,m,third,peer,option}=career(),cash=s.cash,before=B.score('lyra',peer.id),resent=P.read(s,'lyra',peer.id).resentment;
 const out=G.answer(m.id,option.id);assert.match(out,/No money changed hands/);assert.equal(s.cash,cash);
 assert.equal(B.score('lyra',peer.id),Math.min(100,before+24));assert.equal(P.read(s,'lyra',peer.id).resentment,Math.max(0,resent-8));
 assert.equal(s.bonds.grudges[B.pairKey(...m.args)].resolved,true);
 const after=JSON.stringify(s.backstagePolitics);G.answer(m.id,option.id);assert.equal(JSON.stringify(s.backstagePolitics),after);
 G.save();assert.ok(G.load());assert.equal(JSON.stringify(G.S.backstagePolitics),after);
}
{
 const {s,m,third,option}=career(),cash=s.cash;
 G.release(third.id);const before=B.score(...m.args);
 assert.match(G.answer(m.id,option.id),/no longer in a position/);
 assert.equal(m.answer,null);assert.equal(B.score(...m.args),before);assert.equal(s.cash,cash);
 assert.ok(G.answer(m.id,'leave'));assert.equal(m.answer,'leave');
}
console.log('PASS BP4: earned influence, bilateral eligibility, free mediation, replay, save/load and stale choice revalidation');

// Keep this comparison in the focused BP4 suite so its measured results are
// visible in existing PR CI, without another workflow. The audit is observational.
const rows=require('../tools/backstage-politics-influence-audit.cjs').compare();
for(const row of rows){
 console.log('BP4 career comparison '+JSON.stringify(row));
 assert.deepEqual(row.candidate.problems,row.baseline.problems,'new career integrity problems: seed '+row.baseline.seed);
 assert.deepEqual(row.candidate.systemErrors,row.baseline.systemErrors,'new system errors: seed '+row.baseline.seed);
}
