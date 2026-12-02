'use strict';
const assert=require('node:assert/strict'),{engine}=require('./_world.cjs');
const {root}=engine(41),G=root.OfficeGame,B=root.OfficeBonds,P=root.OfficeBackstagePolitics;
G.fresh();const s=G.S,a={id:'rex',short:'Titan',age:42,ego:25,pro:92,loyal:90,fatigue:15},b={id:'silas',short:'Rush',age:23,ego:90,pro:30,loyal:25,fatigue:15};
const before=JSON.stringify(s),rng=s.seed,calm=P.disposition(s,a,b.id),hot=P.disposition(s,b,a.id);
assert.ok(calm.scores.mediation>hot.scores.mediation);
assert.ok(calm.scores.mentorship>hot.scores.mentorship);
assert.ok(calm.scores.solidarity>hot.scores.solidarity);
assert.ok(hot.scores.opportunism>calm.scores.opportunism);
assert.ok(hot.scores.confrontation>calm.scores.confrontation);
assert.equal(JSON.stringify(s),before);
const quiet=P.disposition(s,{id:'unknown'},b.id);assert.equal(quiet.scores.mediation,null);
const fixture={careerSeed:123,ambitions:{w:{rex:{kind:'mentor',sat:90}}}};
const neutral=P.disposition(fixture,a,b.id);
assert.ok(neutral.scores.mentorship>calm.scores.mentorship);
fixture.ambitions.w.rex={kind:'push',sat:10};
P.migrate(fixture);
fixture.backstagePolitics.relations[P.key(a.id,b.id)]={resentment:90,jealousy:90,trust:25,evidence:['real']};
const upset=P.disposition(fixture,a,b.id);
assert.ok(upset.scores.advocacy>neutral.scores.advocacy);
assert.ok(upset.scores.confrontation>neutral.scores.confrontation);
assert.ok(upset.scores.mediation<neutral.scores.mediation);
for(const row of [calm,hot,neutral,upset])for(const v of Object.values(row.scores))assert.ok(v===null||(Number.isFinite(v)&&v>=0&&v<=100));
const styles=new Set(),frozen=JSON.stringify(fixture);
for(let at=1;at<=64;at++){const x=P.complaint(fixture,a,b,at),y=P.complaint(fixture,a,b,at);assert.equal(JSON.stringify(x),JSON.stringify(y));assert.ok(x.text.includes(b.short));styles.add(x.style);}
assert.ok(styles.size>=2,'contextual tendencies are not rigid character classes');
assert.equal(JSON.stringify(fixture),frozen);assert.equal(s.seed,rng);
assert.equal(P.disposition(s,null,b.id),null);
// Existing grievance path: a complaint is still one ordinary bond decision,
// with identical choices and consequence policy.
G.fresh();G.S.cash=99999;
assert.equal(G.sign('lyra')??null,null);
const peer=G.S.free.find(w=>w.id!=='lyra'&&(w.ego||0)<65);assert.ok(peer);assert.equal(G.sign(peer.id)??null,null);
G.S.inbox=[];B.shift('lyra',peer.id,-60,'test','A real disagreement','bp2:grudge');G.S.bonds.lastScene=-99;
// Capture at publication, before outer weekly wrappers can change ambition
// satisfaction, loyalty or fatigue. The delivered dialogue is a historical
// snapshot, not a live query on the final state of the new week.
const publish=G.msg,observed=[];
G.msg=function(message){
 if(message.dtype==='bond_grudge'){
  const [from,to]=message.args;
  const expected=P.complaint(G.S,G.W(from),G.W(to),G.abs());
  observed.push({actual:message.body[0],expected:expected?.text});
 }
 return publish.apply(this,arguments);
};
try{G.endWeek();}finally{G.msg=publish;}
const m=G.S.inbox.find(x=>x.dtype==='bond_grudge');assert.ok(m);
assert.equal(observed.length,1,'one grievance published');
assert.ok(observed[0].expected,'political dialogue was eligible at publication');
assert.equal(observed[0].actual,observed[0].expected,'dialogue uses the state at publication');
assert.equal(m.body[0],observed[0].actual,'published dialogue persists unchanged');assert.equal(m.options.map(x=>x.id).join(','),'sit,bonus,leave');
console.log('PASS BP2: contextual dispositions, personality differences, evidence, independent deterministic selection, existing grievance integration');
