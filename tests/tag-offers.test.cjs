'use strict';
// Phase D1: tag offers are made in the same weekly round as singles offers, with the
// same kinds of choice, dates, expiry and fee rule.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
function boot(seed){const {root:r}=engine(seed,null,{features:{tagTeams:true}});r.OfficeGame.fresh();r.OfficeGame.S.cash=100000;return r;}
function team(r){const G=r.OfficeGame;assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);return r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team;}
function run(r,T){let n=0;while(!T.done&&n++<2500){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}return T;}

// The weekly round, dates, expiry and fees.
{
 const dates=new Set();let seen=0;
 for(const seed of [3,11,17,36,43,91]){
  const r=boot(seed),G=r.OfficeGame,B=r.OfficeTagBookings,C=r.OfficeTagCircuit,t=team(r);
  for(let week=0;week<4;week++){
   G.endWeek();const now=G.abs(),offers=B.offers(G.S,t.id);
   const before=JSON.stringify(G.S);B.offers(G.S,t.id);assert.equal(JSON.stringify(G.S),before,'listing offers is read-only');
   for(const o of offers){
    seen++;dates.add(o.eventAbs-now);
    assert.ok(o.eventAbs>=now&&o.eventAbs<=now+3,'a date this week or up to three weeks out');
    assert.ok(o.eventAbs===now?o.expiresAbs===now:[now,now+1].includes(o.expiresAbs),'expires like a singles offer: today’s today, others within a week');
    assert.equal(o.a,t.id);assert.equal(o.participants.length,4);
    assert.ok(C.PROMOTIONS.includes(o.pid),'from a promotion with a tag division');
    assert.equal(!!r.OfficeData.FINISHES[o.finish].win,o.winner===o.a,'the finish agrees with the booked winner');
    const fee=Math.round(o.aMembers.reduce((n,id)=>n+G.purse({pid:o.pid,slot:o.slot,finish:o.finish,boost:o.boost},C.worker(G.S,id))*.7,0)/10)*10;
    assert.equal(o.purse,fee,'the team fee is 70% of each member’s singles fee');
   }
   // Unbooked offers never outlive their reply date.
   const kept=json(offers);G.endWeek();
   for(const o of kept)if(o.expiresAbs<G.abs())assert.ok(!B.offers(G.S,t.id).some(x=>x.id===o.id),'an expired offer is withdrawn');
  }
 }
 assert.ok(seen>=12,'the weekly round makes tag offers ('+seen+')');
 assert.ok(dates.has(0)&&[...dates].some(d=>d>=2),'offers for this week and for future dates ('+[...dates].sort()+')');
 console.log('PASS weekly tag offers: '+seen+' offers, this-week and future dates, singles expiry, shared fee rule, read-only listing');
}

// A future-dated booking reserves all four people on that date and is played then.
{
 let played=0;
 for(const seed of [3,11,17,36,43,91,101,202]){
  const r=boot(seed),G=r.OfficeGame,B=r.OfficeTagBookings,t=team(r);
  let o=null;for(let i=0;i<8&&!o;i++){G.endWeek();o=B.offers(G.S,t.id).find(x=>x.eventAbs>G.abs());}
  if(!o)continue;
  const c=B.book(G.S,o.key).booking;assert.ok(c,'the future offer books');
  assert.equal(c.week,o.eventAbs);assert.ok(!B.offers(G.S).some(x=>x.id===o.id),'a booked offer leaves the list');
  for(const id of c.aMembers)assert.ok(!G.availableAt(G.W(id),c.week),'both partners reserved on the date');
  assert.ok(G.availableAt(G.W('kit'),G.abs())||G.S.card.length||B.pending(G.S).length,'free this week if nothing else is booked');
  while(G.abs()<c.week)G.endWeek();
  if(B.pending(G.S).length!==1)continue;
  const live=run(r,B.start(G.S,c.id));G.atomicSettlement(()=>B.settle(G.S,c.id));
  assert.equal(G.S.history.filter(h=>h.cid===c.id).length,1);played++;
  assert.deepEqual(check(r,G.S,'future tag booking'),[]);
 }
 assert.ok(played>0,'a future-dated tag booking is played on its date');
 console.log('PASS future-dated tag bookings reserve all four on the date and settle when played ('+played+')');
}

// Team feuds bring rematches and blow-offs; a champion team is offered defences.
{
 const r=boot(43),G=r.OfficeGame,B=r.OfficeTagBookings,C=r.OfficeTagCircuit,s=G.S,t=team(r);
 G.endWeek();
 const pid=C.PROMOTIONS[0],rival=C.rank(s,pid).find(x=>!x.owned&&!x.champion);
 s.feuds[t.id+':'+rival.id]={wid:t.id,rid:rival.id,format:'tag',heat:60,matches:1,closed:false,since:G.abs()};
 let rematch=null;for(let i=0;i<12&&!rematch;i++){s.tagBookings.offers=[];B.makeOffers(s,G.rand);rematch=B.offers(s,t.id).find(o=>o.tag==='Rematch');}
 assert.ok(rematch&&rematch.b===rival.id,'a hot team feud brings a rematch against that team');
 s.feuds[t.id+':'+rival.id].heat=75;s.feuds[t.id+':'+rival.id].matches=2;s.tagBookings.offers=[];B.makeOffers(s,G.rand);
 const blowoff=B.offers(s,t.id).find(o=>o.tag==='Blow-off');
 assert.ok(blowoff&&blowoff.slot==='main'&&blowoff.blowoff,'a red-hot team feud brings a main-event blow-off');
 // Hand our team the belts: the promoter now offers title defences.
 const p=s.tagCircuit.promotions[pid];p.title={holder:t.id,since:G.abs(),defences:0,lastDefended:G.abs()};
 s.tagBookings.offers=[];B.makeOffers(s,G.rand);
 const defence=B.offers(s,t.id).find(o=>o.tag==='Title defence');
 assert.ok(defence&&defence.title&&defence.slot==='main'&&defence.pid===pid,'champions are offered title defences');
 console.log('PASS team feuds bring rematches and blow-offs; champions get title-defence offers');
}
