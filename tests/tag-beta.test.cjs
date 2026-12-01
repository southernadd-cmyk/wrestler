'use strict';
// Phase E3b: a career tag match on BETA-VISION. The broadcast frame plays the match from
// the career's saved checkpoint and records every step; the career replays the record on
// its own copy, across a save and reload, and settles only when the replay reaches the
// broadcast's exact final state. A record that was changed in any way is refused.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
function booked(seed){
 const {root:r}=engine(seed,null,{features:{tagTeams:true}});const G=r.OfficeGame,B=r.OfficeTagBookings;G.fresh();G.S.cash=100000;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team;
 let o=null;for(let i=0;i<10&&!o;i++){B.makeOffers(G.S,G.rand,{only:t.id});o=B.offers(G.S,t.id)[0];}
 const c=B.book(G.S,o.key).booking;while(G.abs()<c.week)G.endWeek();
 if(!B.pending(G.S).some(x=>x.id===c.id))return null;
 B.plan(G.S,c.id,{game:'story',leash:'script',talk:'none',tags:'normal',starter:c.aMembers[0]});B.promoDone(G.S,c.id,null);
 return {r,G,B,c,T:B.start(G.S,c.id)};
}
const checkpoint=T=>{T.M.rState=T.M.r.getState();return json(T);};
// The broadcast frame: its own engine, restored from the career's checkpoint.
function broadcast(seed,base,career){
 // The frame is given the career, as BETA-VISION's production carries it.
 const {root:f}=engine(seed+1000,null,{features:{tagTeams:true}});f.OfficeGame.S=json(career);
 const TE=f.OfficeTagMatch,T=TE.restore(json(base)),journal=[];
 let n=0,tags=0,calls=0,decisions=0,auto=0;
 while(!T.done&&n++<3000){
  // The viewer's own moves, at moments the TV allows them.
  if(T.M.stage==='live'&&!T.M.decision){
   if(n%9===0&&TE.requestTag(T,'w')){journal.push(['t']);tags++;}
   if(n===4||n===11){T.auto.w=!T.auto.w;journal.push(['a',T.auto.w?1:0]);auto++;}
   const id=['slow','pickup','crowd','home'][n%4];if(n%7===0&&f.OfficeMatch.canCall(T.M,id)){journal.push(['c',id]);TE.call(T,id);calls++;}
  }
  if(T.M.decision){const d=T.M.decision.options[n%T.M.decision.options.length].id;journal.push(['d',d]);TE.resolve(T,d);decisions++;continue;}
  journal.push(['n']);TE.next(T);
 }
 assert.ok(T.done,'the broadcast reaches full time');
 return {journal,receipt:TE.receipt(T),counts:{tags,calls,decisions,auto}};
}
function replay(r,T,ops){for(const op of ops)r.OfficeTagMatch.replay(T,op);return T;}

let played=0,totals={tags:0,calls:0,decisions:0,auto:0};
for(const seed of [43,17,91,11,36,101]){
 const b=booked(seed);if(!b)continue;const {r,G,B,c}=b,E=r.OfficeTagMatch;
 const base=checkpoint(b.T),bc=broadcast(seed,base,G.S);
 for(const k of Object.keys(totals))totals[k]+=bc.counts[k];
 // Replay in two halves, with a save and reload between, as progress arrives.
 const half=Math.floor(bc.journal.length/2);
 replay(r,b.T,bc.journal.slice(0,half));b.T.M.rState=b.T.M.r.getState();G.save();G.load();
 const T=B.start(G.S,c.id);replay(r,T,bc.journal.slice(half));
 assert.equal(E.checkReceipt(T,bc.receipt),null,'the replay reaches the broadcast result at seed '+seed);
 // A record that cannot be the broadcast's is refused: an unknown step, a call the match
 // would not accept, a record cut short, or a result that was changed afterwards.
 // (A record that reaches the very same final state is the same match, and is accepted.)
 const refused=(ops,rc=bc.receipt)=>{const copy=E.restore(json(base));try{replay(r,copy,ops);return E.checkReceipt(copy,rc);}catch(error){return error.message;}};
 assert.ok(refused([...bc.journal.slice(0,5),['x']]),'an unknown step is refused');
 assert.ok(refused([['n'],['n'],['c','not-a-call']]),'a call the match would not accept is refused');
 assert.ok(refused(bc.journal.slice(0,Math.floor(bc.journal.length*.7))),'a record cut short is refused');
 assert.ok(refused(bc.journal,{...bc.receipt,final:{...bc.receipt.final,stars:bc.receipt.final.stars+1}}),'a changed result is refused');
 assert.ok(refused(bc.journal,{...bc.receipt,rng:[1,2,3]}),'a result from another random stream is refused');
 const decided=bc.journal.findIndex(op=>op[0]==='d');
 if(decided>=0)assert.ok(refused(bc.journal.map((op,i)=>i===decided?['d','not-an-option']:op)),'a decision the match did not offer is refused');
 assert.ok(E.checkReceipt(T,{...bc.receipt,version:2}),'a singles receipt is refused');
 // The verified result settles once through the usual pipeline.
 const out=G.atomicSettlement(()=>B.settle(G.S,c.id));
 assert.ok(out.result&&G.S.history.some(h=>h.cid===c.id),'the verified result settles');
 assert.deepEqual(check(r,G.S,'tag beta '+seed),[]);played++;
}
assert.ok(played>=4,'tag broadcasts verified ('+played+')');
assert.ok(totals.tags>0&&totals.calls>0&&totals.auto>0,'the record carried every kind of step '+JSON.stringify(totals));
console.log('PASS career tag broadcasts: '+played+' replayed across a reload and verified, '+JSON.stringify(totals)+'; changed records refused');
