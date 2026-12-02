'use strict';
const assert=require('node:assert/strict'),{engine}=require('./_world.cjs');
const {root}=engine(41),G=root.OfficeGame,B=root.OfficeBonds,P=root.OfficeBackstagePolitics;
function setup(){
 G.fresh();G.S.cash=99999;assert.equal(G.sign('lyra')??null,null);
 const peer=G.S.free.find(w=>w.id!=='lyra'&&(w.ego||0)<65);assert.ok(peer);assert.equal(G.sign(peer.id)??null,null);
 const third=G.S.free.find(w=>w.id!==peer.id&&w.id!=='lyra');assert.ok(third);assert.equal(G.sign(third.id)??null,null);
 const s=G.S,a=G.W('lyra'),b=G.W(peer.id),c=G.W(third.id);
 for(const w of [a,b,c])Object.assign(w,{pro:90,loyal:90,training:'rest',injury:0});
 a.ego=80;b.ego=20;c.ego=25;s.inbox=[];s.bonds.lastScene=-99;
 return {s,a,b,c};
}
const open=s=>s.inbox.filter(m=>m.dtype==='bond_grudge'&&!m.answer);
{
 const {s,a,b,c}=setup();B.shift(a.id,b.id,-65,'test','First row','bp8:1');B.shift(a.id,c.id,-55,'test','Second row','bp8:2');
 G.endWeek();assert.equal(open(s).length,1);const m=open(s)[0];assert.equal(m.args[1],b.id);
 G.endWeek();G.endWeek();assert.equal(open(s).length,2,'two simultaneous pair disputes');
 assert.equal(P.disputes(s).filter(d=>d.status==='open').length,2);
 assert.match(G.answer(m.id,'sit'),/shook hands/);
 assert.equal(P.disputes(s).find(d=>d.against===b.id).status,'reconciled');
 assert.equal(P.disputes(s).find(d=>d.against===c.id).status,'open');
 G.answer(open(s)[0].id,'sit');assert.equal(open(s).length,0);
 for(let i=0;i<5;i++)G.endWeek();assert.equal(open(s).length,0,'old negative bond alone cannot reopen');
 B.shift(a.id,b.id,-20,'test','Fresh disagreement','bp8:new');G.endWeek();assert.equal(open(s).length,1);
 assert.equal(open(s)[0].args[1],b.id);assert.notEqual(open(s)[0].disputeAt,m.disputeAt);
 const score=B.score(a.id,b.id);G.answer(m.id,'sit');assert.equal(B.score(a.id,b.id),score,'old answer cannot affect new episode');
 G.save();assert.ok(G.load());assert.equal(P.disputes(G.S).filter(d=>d.status==='open').length,1);
}
{
 const {s,a,b}=setup();B.shift(a.id,b.id,-60,'test','A row','bp8:expire');G.endWeek();const m=open(s)[0];
 for(let i=0;i<3;i++)G.endWeek();assert.equal(m.answer,'expired');assert.equal(P.disputes(s)[0].status,'escalated');
 const old=B.score(a.id,b.id);G.answer(m.id,'bonus');assert.equal(B.score(a.id,b.id),old);
 assert.equal(s.bonds.leaks[b.id]?.by,a.id);
}
{
 const {s,a,b}=setup();B.shift(a.id,b.id,-60,'test','A row','bp8:depart');G.endWeek();const m=open(s)[0];G.release(b.id);
 const cash=s.cash;assert.match(G.answer(m.id,'bonus'),/no longer active/);assert.equal(s.cash,cash);assert.equal(P.disputes(s)[0].status,'departed');
}
{
 const {s,a,b}=setup();B.shift(a.id,b.id,-60,'test','An old row','bp8:legacy');
 s.bonds.grudges[a.id]={against:b.id,due:G.abs()+2,resolved:true};
 G.endWeek();assert.equal(open(s).length,0);assert.equal(P.disputes(s)[0].status,'legacy resolved');
 assert.ok(s.bonds.grudges[B.pairKey(a.id,b.id)]);
}
console.log('PASS BP8: concurrent pair disputes, recurrence only after fresh harm, independent resolution, expiry, legacy migration and departure');
