'use strict';
const assert=require('node:assert/strict'),{engine}=require('./_world.cjs');
const {root}=engine(41),G=root.OfficeGame,B=root.OfficeBonds,P=root.OfficeBackstagePolitics;
function setup(){
 G.fresh();G.S.cash=99999;assert.equal(G.sign('lyra')??null,null);
 const peer=G.S.free.find(w=>w.id!=='lyra'&&(w.ego||0)<65);assert.ok(peer);assert.equal(G.sign(peer.id)??null,null);
 const s=G.S,a=G.W('lyra'),b=G.W(peer.id);
 Object.assign(a,{pro:90,loyal:40,morale:35,heat:30,ego:80,training:'rest'});
 Object.assign(b,{pro:90,loyal:90,morale:65,ego:20,training:'rest'});
 s.inbox=[];B.shift(a.id,b.id,-65,'test','Real dispute','bp11:row');s.bonds.lastScene=-99;
 // Existing escalation receipt, not an invented bid or an active dispute.
 const at=G.abs();s.bonds.grudges[B.pairKey(a.id,b.id)]={origin:a.id,against:b.id,opened:at-3,due:at,resolved:true,closed:at,outcome:'escalated',harm:65,cause:'test'};
 G.endWeek();assert.equal(s.inbox.filter(m=>m.dtype==='bond_retention').length,0);
 G.endWeek();const m=s.inbox.find(m=>m.dtype==='bond_retention'&&!m.answer);assert.ok(m,'sustained low morale and loyalty after escalation');
 return {s,a,b,m};
}
{
 const {s,a,b,m}=setup();const cash=s.cash,loyal=a.loyal,score=B.score(a.id,b.id);
 assert.match(G.answer(m.id,'hear'),/agrees to stay/);assert.equal(s.cash,cash);assert.equal(a.loyal,loyal+4);assert.equal(B.score(a.id,b.id),score+20);
 assert.equal(P.retentionInterest(s,a.id),false);G.answer(m.id,'hear');assert.equal(a.loyal,loyal+4);
}
{
 const {s,a,m}=setup();const loyal=a.loyal;assert.match(G.answer(m.id,'refuse'),/open to rival offers/);assert.equal(a.loyal,loyal-6);
 assert.equal(P.retentionInterest(s,a.id),true);G.save();assert.ok(G.load());assert.equal(P.retentionInterest(G.S,a.id),true);
 for(let i=0;i<5;i++)G.endWeek();assert.equal(P.retentionInterest(G.S,a.id),false);
}
{
 const {s,a,m}=setup();const cash=s.cash;assert.match(G.answer(m.id,'release'),/free agent/);
 assert.equal(s.roster.some(w=>w.id===a.id),false);assert.equal(s.free.filter(w=>w.id===a.id).length,1);assert.equal(s.cash,cash);
 G.answer(m.id,'release');assert.equal(s.free.filter(w=>w.id===a.id).length,1);
}
console.log('PASS BP11: sustained escalation, real reconciliation, rival interest, release and replay safety');
