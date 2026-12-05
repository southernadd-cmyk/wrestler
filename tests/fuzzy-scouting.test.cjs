'use strict';
// Free-agent estimates, legacy knowledge and weekly scouting assignments.
// Run: node tests/fuzzy-scouting.test.cjs
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {script}=require('./_source.cjs');
const cut=script.indexOf('/* THE OFFICE — interface v3');

const root={addEventListener(){}};
const store=new Map();
vm.runInNewContext(script.slice(0,cut),{window:root,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},JSON,console});
const G=root.OfficeGame;

// Band width follows knowledge: 20 at none, 10 at one or two looks, 5 at three or four, exact from five.
const f={ring:73,mic:40,psych:55,safe:61,heat:50,knowledge:0};
assert.deepEqual({...G.scoutBand(f,'ring')},{lo:60,hi:79,exact:false});
f.knowledge=1;assert.deepEqual({...G.scoutBand(f,'ring')},{lo:70,hi:79,exact:false});
f.knowledge=3;assert.deepEqual({...G.scoutBand(f,'ring')},{lo:70,hi:74,exact:false});
f.knowledge=5;assert.deepEqual({...G.scoutBand(f,'ring')},{lo:73,hi:73,exact:true});

// Every band contains the true value, at every knowledge level and edge of the scale.
for(const v of [0,1,19,20,39,40,79,80,98,99])for(const k of [0,1,2,3,4,5]){
 const b=G.scoutBand({ring:v,knowledge:k},'ring');
 assert.ok(b.lo<=v&&v<=b.hi,`band ${b.lo}-${b.hi} must contain ${v} at knowledge ${k}`);
}

// Draw is never fuzzed.
assert.deepEqual({...G.scoutBand(f,'heat')},{lo:50,hi:50,exact:true});

// Browsing is free of side effects. Only a completed assignment reveals its ratings.
G.fresh();G.S.cash=1000000;
const wid=G.S.free[0].id,agent=()=>G.S.free.find(w=>w.id===wid);
G.scoutingDesk(agent());G.scoutingDesk(agent());
assert.equal(G.scoutBand(agent(),'ring').exact,false);
assert.equal(G.assignScout(wid,'tape'),null);
assert.ok(G.assignScout(G.S.free[1].id,'promo'));
G.S=JSON.parse(JSON.stringify(G.S));
assert.equal(G.S.scoutAssignment.wid,wid);
G.endWeek();
assert.deepEqual([...agent().scoutedSkills],['ring','psych']);
assert.equal(G.scoutBand(agent(),'ring').exact,true);
assert.equal(G.scoutBand(agent(),'safe').exact,false);
assert.ok(G.S.inbox.some(m=>m.subject==='Scouting report — '+agent().name&&m.body.some(line=>line.includes('Psychology'))));
assert.ok(G.assignScout(wid,'tape'));
assert.equal(G.assignScout(wid,'drills'),null);
assert.equal(G.assignScout(wid,'cancel'),null);
G.endWeek();
assert.equal(G.scoutBand(agent(),'safe').exact,false);
for(const focus of ['promo','drills']){
 assert.equal(G.assignScout(wid,focus),null);G.endWeek();
}
assert.equal(G.scoutingDesk(agent()).choices.length,0);

// Signing gives the wrestler a hidden ceiling; releasing gives full knowledge back.
G.S.roster.length=0;
const id=G.S.free[0].id;const ring=G.S.free[0].ring;
G.sign(id);
const signed=G.S.roster.find(w=>w.id===id);
assert.ok(signed,'signed');
assert.ok(signed.ceiling>=Math.max(signed.ring,signed.mic,signed.psych),'ceiling sits at or above current stats');
assert.ok(signed.ceiling<=95);
G.release(id);
assert.equal(G.S.free.find(w=>w.id===id).knowledge,5);
assert.equal(ring,G.S.free.find(w=>w.id===id).ring);

// Old saves: free agents without knowledge load as unknown.
{
 G.fresh();
 const raw=JSON.parse(JSON.stringify(G.S));
 for(const w of raw.free)delete w.knowledge;
 G.S=raw;
 assert.ok(G.S.free.every(w=>(w.knowledge||0)===0));
}
console.log('fuzzy scouting tests passed');
