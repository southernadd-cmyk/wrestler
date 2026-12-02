'use strict';
const assert=require('node:assert/strict'),{engine}=require('./_world.cjs');
const {root}=engine(41),G=root.OfficeGame,B=root.OfficeBonds,P=root.OfficeBackstagePolitics;
G.fresh();G.S.cash=99999;assert.equal(G.sign('lyra')??null,null);
const peer=G.S.free.find(w=>w.id!=='lyra'&&(w.ego||0)<65);assert.ok(peer);assert.equal(G.sign(peer.id)??null,null);
const s=G.S,a=G.W('lyra'),b=G.W(peer.id);
for(const w of [a,b])Object.assign(w,{pro:90,loyal:90,training:'rest',injury:0});
a.ego=80;b.ego=20;s.inbox=[];s.bonds.lastScene=-99;
B.shift(a.id,b.id,3,'travel','Shared the drive to the shows.','bp9:drive');
B.shift(a.id,b.id,-60,'test','A disagreement about travel.','bp9:row');
G.endWeek();const m=s.inbox.find(m=>m.dtype==='bond_grudge'&&!m.answer);assert.ok(m);
assert.ok(m.body.some(line=>line.startsWith(b.short+':')),'both parties speak');
assert.ok(m.body.some(line=>line.startsWith('Dennis:')));
assert.ok(m.options.some(o=>o.id==='travel_apart'),'grounded compromise');
const before=JSON.stringify(s.backstagePolitics),lines=P.disputeExchange(s,a,b,m.disputeAt);
assert.deepEqual(lines,P.disputeExchange(s,a,b,m.disputeAt));assert.equal(JSON.stringify(s.backstagePolitics),before);
const cash=s.cash,old=B.score(a.id,b.id);
assert.match(G.answer(m.id,'travel_apart'),/three weeks apart/);assert.equal(s.cash,cash);
assert.equal(B.score(a.id,b.id),old+8);
assert.equal(P.disputes(s)[0].status,'travel truce');assert.equal(P.travelApart(s,a.id,b.id),true);
G.save();assert.ok(G.load());assert.equal(P.travelApart(G.S,a.id,b.id),true);
function travelWeek(){
 const t=G.S;for(const w of [a,b])t.history.unshift({season:t.season,week:t.week,wid:w.id,slot:'main',stars:3});
 G.endWeek();
}
const truceScore=B.score(a.id,b.id);
for(let i=0;i<3;i++){travelWeek();assert.equal(B.score(a.id,b.id),truceScore,'no journey effect while apart');}
assert.equal(P.travelApart(G.S,a.id,b.id),false);
travelWeek();assert.equal(B.score(a.id,b.id),truceScore+3,'normal shared travel resumes');
assert.equal(Object.keys(G.S.backstagePolitics.travelApart).length,0);
console.log('PASS BP9: contextual multi-speaker dialogue, enforceable travel compromise, persistence, expiry and normal travel resumption');
