'use strict';
// Phase D3: the team meeting before the bell agrees the engine plan (game plan,
// leash, talk) and the tag decisions (starter, tag rhythm, finisher), with consent.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
function boot(seed=43){const {root:r}=engine(seed,null,{features:{tagTeams:true}});r.OfficeGame.fresh();r.OfficeGame.S.cash=100000;return r;}
function booked(seed){
 const r=boot(seed),G=r.OfficeGame,B=r.OfficeTagBookings;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team;
 let o=null;for(let i=0;i<10&&!o;i++){B.makeOffers(G.S,G.rand,{only:t.id});o=B.offers(G.S,t.id)[0];}
 const c=B.book(G.S,o.key).booking;while(G.abs()<c.week)G.endWeek();
 return {r,G,B,t,c};
}
function run(r,T){let n=0;while(!T.done&&n++<2500){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}return T;}

// The agreed plan reaches the engine.
{
 const {r,G,B,c}=booked(43),P=B.planFor(G.S,c.id);
 assert.ok(P&&P.games.includes(P.base.game),'the meeting offers the game plans with the team’s default');
 const starter=c.aMembers[1];
 const res=B.plan(G.S,c.id,{game:'brawl',leash:'free',talk:'fire',starter,tags:'quick',finisher:null});
 assert.ok(res.plan,'a plan with no objections is agreed');
 assert.equal(res.plan.leash,P.freeLeash?'free':'script','a free leash is only granted when both partners have earned it');
 const T=B.start(G.S,c.id);
 assert.equal(T.M.planId,'brawl');assert.equal(T.M.talk,'fire');assert.equal(T.legal.w,starter,'the chosen partner starts');
 assert.equal(T.style.w,'quick','the tag rhythm is the team’s');
 console.log('PASS the agreed plan reaches the engine: game plan, leash rule, talk, starter, tag rhythm');
}

// Consent: a big ego will not take the fall without being overruled.
{
 const {r,G,B,c}=booked(17);
 c.finish='lose_clean';const proud=c.aMembers[0];G.W(proud).ego=82;G.W(proud).morale=60;
 const first=B.plan(G.S,c.id,{game:'story',leash:'script',talk:'none',starter:c.aMembers[0],tags:'normal',finisher:proud});
 assert.ok(first.objections?.some(x=>x.id===proud&&x.kind==='fall'),'the big ego objects to taking the fall');
 assert.equal(c.plan,undefined,'nothing is agreed while there is an objection');
 const other=c.aMembers[1],swap=B.plan(G.S,c.id,{game:'story',leash:'script',talk:'none',starter:c.aMembers[0],tags:'normal',finisher:other});
 assert.ok(swap.plan||swap.objections?.every(x=>x.id!==proud),'asking the partner instead removes that objection');
 delete c.plan;
 const forced=B.plan(G.S,c.id,{game:'story',leash:'script',talk:'none',starter:c.aMembers[0],tags:'normal',finisher:proud},{insist:true});
 assert.ok(forced.plan?.overruled.includes(proud),'insisting records who was overruled');
 assert.equal(G.W(proud).morale,56,'overruling costs 4 morale');
 const T=B.start(G.S,c.id);
 assert.equal(T.people[proud].cooperation.resent,true,'the overruled wrestler works the match resentful');
 console.log('PASS consent: objection to the fall, swapping the finisher, insisting costs morale and cooperation');
}

// Tag rhythm and the agreed finisher change what happens in the ring.
{
 const fixture=(r,seed,tagPlan)=>{
  const s=r.OfficeGame.S,[a,b]=s.tagTeams.teams;
  return {cid:'plan-'+seed,seed,p:json(s.promoters[0]),slot:'main',minutes:14,finish:'win_clean',tagPlan,
   teams:[a,b].map(t=>({id:t.id,name:t.name,members:t.members.map(id=>({...r.OfficeTagCircuit.worker(s,id),fatigue:20}))}))};
 };
 const seeds=[3,11,36,901,7712,9301,4242,5150,17,91,1234,777];
 let quick=0,long=0,planned=0,delivered=0,baseline=0,scored=0;
 for(const seed of seeds){
  const r=boot();
  const q=run(r,r.OfficeTagMatch.create(fixture(r,seed,{tags:'quick'}))),l=run(r,r.OfficeTagMatch.create(fixture(r,seed,{tags:'long'})));
  quick+=q.events.filter(e=>e.id==='tag_contact'&&e.side==='w').length;long+=l.events.filter(e=>e.id==='tag_contact'&&e.side==='w').length;
  const s=r.OfficeGame.S,want=s.tagTeams.teams[0].members[0];
  const f=run(r,r.OfficeTagMatch.create(fixture(r,seed,{finisher:want})));
  if(f.final.winnerSide==='w'){planned++;if(f.final.finisherDelivered)delivered++;assert.equal(f.final.finisherPlanned,want);}
  const b=run(r,r.OfficeTagMatch.create(fixture(r,seed,null)));
  if(b.final.winnerSide==='w'){scored++;if(b.final.scorer===want)baseline++;}
 }
 assert.ok(quick>long,'quick tags bring more tags than long stints ('+quick+' v '+long+')');
 assert.ok(planned>0&&delivered/planned>baseline/Math.max(1,scored),'the agreed finisher is at the finish more often than by chance ('+delivered+'/'+planned+' v '+baseline+'/'+scored+')');
 console.log('PASS tag rhythm ('+quick+' quick v '+long+' long tags) and agreed finisher ('+delivered+'/'+planned+' delivered v '+baseline+'/'+scored+' unplanned)');
}
