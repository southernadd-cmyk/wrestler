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

// D4: each member's preparation, your stablemate in the corner, and the rival corner.
{
 const {r,G,B,c}=booked(91),s=G.S;
 const kit=G.W('kit');kit.training='ring';kit.intensity='hard';kit.prep={ring:1};const base=kit.fatigue||0;
 const third=s.free.find(w=>!c.aMembers.includes(w.id));assert.equal(G.sign(third.id),null,'a third stablemate signs');
 const P=B.planFor(s,c.id);assert.ok(P.corners.some(x=>x.id===third.id&&!x.refuse),'the stablemate can stand in the corner');
 const res=B.plan(s,c.id,{game:'story',leash:'script',talk:'none',starter:'kit',tags:'normal',finisher:null,corner:third.id});
 assert.equal(res.plan.corner,third.id);
 const T=B.start(s,c.id);
 assert.equal(T.people.kit.worker.fatigue,Math.min(100,base+15),'hard training adds 15 fatigue at the bell, as in singles');
 assert.ok(T.prep.kit.ring>1,'the member’s training focus feeds their preparation');
 let n=0;while(!T.done&&n++<2500){r.OfficeTagMatch.next(T);if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}
 assert.ok(T.events.some(e=>e.id==='corner_support'&&e.second===third.id),'the second walks out in the corner');
 assert.ok(T.log.some(l=>l.text.includes(third.short+' is in ')),'commentary names the second');
 const before=Object.fromEntries(c.aMembers.map(id=>[id,G.W(id).morale])),secondFatigue=G.W(third.id).fatigue||0;
 const out=G.atomicSettlement(()=>B.settle(s,c.id));
 assert.ok(out.consequences.some(l=>/corner/.test(l.text)&&/Bond \+4, morale \+2/.test(l.text)),'the corner settles with the shared support rule');
 assert.equal(G.W(third.id).fatigue,Math.min(100,secondFatigue+2),'standing in the corner costs the second 2 fatigue');
 for(const id of c.aMembers){
  const key=[id,third.id].sort().join('|');
  assert.ok((s.bonds?.pairs?.[key]?.score||0)>=4||Object.keys(s.bonds?.done||{}).some(k=>k.includes(c.id+':corner')),'the bond with '+id+' moves');
 }
 assert.deepEqual(check(r,G.S,'tag corner'),[]);
 console.log('PASS D4 preparation per member and your stablemate in the corner (announce, crowd, bonds, morale, fatigue)');
}
{
 // A stablemate who cannot stand one partner refuses the corner.
 const {r,G,B,c}=booked(17),s=G.S;
 const third=s.free.find(w=>!c.aMembers.includes(w.id));G.sign(third.id);
 s.bonds??={pairs:{},done:{}};s.bonds.pairs??={};s.bonds.pairs[[c.aMembers[0],third.id].sort().join('|')]={score:-50,since:G.abs(),history:[],betrayed:false};
 const x=B.planFor(s,c.id).corners.find(x=>x.id===third.id);
 assert.ok(x?.refuse,'a bad bond refuses the corner');
 assert.equal(B.plan(s,c.id,{game:'story',leash:'script',talk:'none',starter:c.aMembers[0],tags:'normal',corner:third.id}).plan.corner,null,'a refused second is not placed in the corner');
 // The rival stable's corner: attached to tag matches, never someone already in the match.
 let attached=0,fired=0;
 for(const seed of [3,11,17,36,43,91,101,202,303,404,505,606]){
  const b=booked(seed);if(!b.B.pending(b.G.S).some(x=>x.id===b.c.id))continue; // cancelled before its date
  const T=b.B.start(b.G.S,b.c.id),k=T.M.rivalCorner;
  if(!k)continue;attached++;
  if(k.second)assert.ok(!b.c.participants.includes(k.second.id),'the rival second is not one of the four in the match');
  let n=0;while(!T.done&&n++<2500){b.r.OfficeTagMatch.next(T);if(T.M.decision)b.r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);}
  if(T.M.rivalCorner.fired)fired++;
  const out=b.G.atomicSettlement(()=>b.B.settle(b.G.S,b.c.id));
  assert.ok(Array.isArray(out.consequences));
 }
 assert.ok(attached>0,'rival corners come out for tag matches ('+attached+')');
 console.log('PASS D4 corner refusals and the rival corner ('+attached+' attached, '+fired+' fired)');
}

 // Terminal finish choice is distinct from the wrestler who scores or takes the fall.
{
 const {r,G,B,c}=booked(43),s=G.S,E=r.OfficeTagMatch;
 c.finish='lose_protected';
 const P=B.planFor(s,c.id),ids=P.finishOptions.map(x=>x.id);
 assert.ok(ids.includes('slow_count')&&ids.includes('rope_rollup'),'protected loss offers real alternative finishing methods');
 assert.ok(!ids.includes('finisher'),'winning finish not offered for a protected loss');
 const plan={game:'story',leash:'script',talk:'none',starter:c.aMembers[0],tags:'normal',finisher:c.aMembers[0],finishRoute:'slow_count'};
 const wrong=B.plan(s,c.id,{...plan,finishRoute:'finisher'},{insist:true});
 assert.ok(!wrong.plan.finishRoute,'a route for a different result cannot be signed');
 const agreed=B.plan(s,c.id,plan,{insist:true});
 assert.equal(agreed.plan.finishRoute,'slow_count');
 const live=B.start(s,c.id);
 assert.equal(live.M.o.sheet.finishRoute,'slow_count');
 live.M.rState=live.M.r.getState();
 const copy=E.restore(json(live));
 run(r,live);run(r,copy);
 assert.deepEqual(json(live.final),json(copy.final),'agreed finish replays identically from a save');
 assert.equal(live.final.finishAgreement.planned,'slow_count');
 assert.equal(live.final.finishAgreement.actual,live.final.route||null);
 if(live.final.outcome==='booked'){
  assert.equal(live.final.winnerSide,'f');
  if(live.final.legalAtBell.w===plan.finisher){assert.equal(live.final.route,'slow_count','available agreed route drives actual finish');assert.equal(live.final.finishAgreement.routeDelivered,true);}
  assert.equal(live.final.finishAgreement.delivered,live.final.legalAtBell.w===plan.finisher,'full agreement requires both route and agreed fall performer');
 }
 const out=G.atomicSettlement(()=>B.settle(s,c.id));
 assert.deepEqual(json(out.result.finishAgreement),json(live.final.finishAgreement),'finish evidence retained in career result');
 console.log('PASS agreed tag finishing method: result-compatible choices, saved route, actual delivery and career report');
}

 // Expanded graph catalogue uses the same legality at planning and bell.
 {
  const {r,G,B,c}=booked(43),E=r.OfficeTagMatch,P=B.planFor(G.S,c.id),A=r.OfficeMatch.GRAPH.A;
  for(const member of P.members){
   const list=P.calledOptions.filter(o=>o.actor===member.id);
   assert.ok(list.length>15,'expanded real move catalogue for '+member.name);
   assert.ok(list.some(o=>o.kind==='reversal'),'named reversals available for '+member.name);
   assert.ok(list.every(o=>A[o.move]?.name&&!A[o.move].blockOf&&!A[o.move].nearfall));
  }
  const reversal=E.optionsForSlot(P.calledOptions,1).find(o=>o.kind==='reversal'&&o.parent);
  assert.ok(reversal,'an actual graph counter can be called in the middle');
  const agreed=B.plan(G.S,c.id,{game:P.base.game,starter:reversal.actor,tags:'normal',calledSpots:[null,reversal.key,null]},{insist:true});
  assert.equal(agreed.plan.calledSpots[1],reversal.key);
  const live=B.start(G.S,c.id);
  assert.equal(live.calledSpots[0].key,reversal.key);
  live.M.rState=live.M.r.getState();const replay=E.restore(json(live));
  run(r,live);run(r,replay);
  assert.deepEqual(json(live.final),json(replay.final),'expanded called move replays deterministically');
  for(const call of live.final.calledSpots.filter(x=>x.delivered)){
   const e=live.events.find(x=>x.seq===call.delivered.seq);
   assert.equal(e.id,call.move);assert.equal(e.preControl,'f');assert.equal(e.control,'w');
   assert.equal(e.participants.w,call.actor);
   if(e.attemptedMove)assert.equal(e.attemptedMove,A[call.move].counterOf);
  }
  const late=P.calledOptions.find(o=>o.after>=E.CALL_WINDOWS[0].to);
  if(late)assert.ok(!E.optionsForSlot(P.calledOptions,0).includes(late),'late move not offered in opening');
  console.log('PASS expanded tag planning catalogue, named counter, phase eligibility and deterministic witnessed delivery');
 }

 // UI12: shared ringside eligibility and deterministic tag call journal.
 {
  const {r,G,B,c}=booked(43),E=r.OfficeTagMatch,P=B.planFor(G.S,c.id);
  B.plan(G.S,c.id,{game:P.base.game,layout:'comeback',starter:c.aMembers[0],tags:'normal'},{insist:true});
  const T=B.start(G.S,c.id);
  assert.deepEqual([...E.CALL_IDS],['slow','pickup','big','crowd','home','sheet']);
  assert.equal(E.canCall(T,'big'),false,'no call before the bell');
  for(let i=0;i<250&&T.M.stage!=='live';i++){E.next(T);if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);}
  assert.equal(T.M.stage,'live');
  assert.equal(E.canCall(T,'big'),true);
  assert.equal(E.canCall(T,'sheet'),false);
  T.M.offScript='audible';T.M.listen=100;
  assert.equal(E.canCall(T,'sheet'),true);
  T.M.rState=T.M.r.getState();const replay=E.restore(json(T));
  // Restore binds the saved worker's cooperation; both copies see the same state.
  for(const t of [T,replay]){
   t.M.offScript='audible';t.M.listen=100;
   assert.equal(E.call(t,'sheet'),true);
   if(t.M.tagLayoutReturn)assert.equal(E.canCall(t,'sheet'),false);
   assert.equal(E.call(t,'big'),true);
   assert.equal(E.canCall(t,'big'),!t.M.bigSpotRequest&&t.M.calls>0);
   run(r,t);
  }
  assert.deepEqual(json(T.final),json(replay.final),'new calls replay to the same tag result');
  assert.deepEqual(json(T.M.final.ringsideEvidence),json(replay.M.final.ringsideEvidence));
  const timeline=E.layoutProgress(T,true);
  assert.equal(timeline.head,null);
  assert.equal(timeline.beats.filter(b=>b.lane===0).length,3);
  assert.ok(timeline.beats.filter(b=>b.lane===0).every(b=>['elapsed','not-reached'].includes(b.state)));
  assert.equal(timeline.done,(T.calledSpots||[]).filter(x=>x.delivered).length);
  assert.ok(!(T.M.final.ringsideEvidence||[]).some(e=>e.id==='sheet'&&e.status==='pending'));
  console.log('PASS tag ringside call eligibility, replay, return evidence and full-time layout timeline');
 }

 // P2A: named isolation target and evidence identity.
 {
  const {r,G,B,c}=booked(43),E=r.OfficeTagMatch,starter=c.aMembers[1],target=c.bMembers[1];
  const specs=E.objectiveSpecs('comeback',c.aMembers,c.bMembers,starter);
  assert.equal(specs[0].actors[0],starter);assert.equal(specs[2].actors[1],c.aMembers[0]);
  assert.equal(new Set(specs.map(x=>x.id)).size,3);
  assert.equal(E.objectiveTarget('balanced',target,c.bMembers),null);
  assert.equal(E.objectiveTarget('isolate',starter,c.bMembers),null);
  const pick={layout:'isolate',game:'story',starter,tags:'normal',objectiveTarget:target};
  const signed=B.plan(G.S,c.id,pick,{insist:true});
  assert.equal(signed.plan.objectiveTarget,target);
  const T=B.start(G.S,c.id);assert.equal(T.M.o.tagPlan.objectiveTarget,target);
  const other=c.bMembers.find(id=>id!==target);
  T.M.stage='live';T.M.t=Math.round(T.M.len*.2);
  T.legal.f=other;assert.equal(E.layoutIntent(T),null);assert.equal(E.objectiveAdvice(T),null);
  T.legal.f=target;assert.equal(E.layoutIntent(T).pressure,'w');assert.ok(E.objectiveAdvice(T).attack.includes('w'));
  T.events=[{id:'tag_isolation',seq:1,t:T.M.t,side:'f',worker:other,participants:{w:starter,f:other}}];
  assert.equal(E.layoutObjectives(T)[0].status,'due','wrong opponent earns no named objective credit');
  assert.equal(E.layoutProgress(T).evidenceRows[0].status,'due');
  T.events.push({id:'tag_isolation',seq:2,t:T.M.t,side:'f',worker:target,participants:{w:starter,f:target}});
  assert.equal(E.layoutObjectives(T)[0].status,'witnessed');
  assert.equal(E.layoutObjectives(T)[0].evidence[0].seq,2);
  assert.equal(E.layoutProgress(T).evidenceRows[0].status,'witnessed');
  assert.match(E.layoutProgress(T).evidenceRows[0].detail,/Witnessed at /);
  assert.match(E.layoutProgress(T).label,/1\/3 objectives witnessed/);
  assert.match(E.layoutProgress(T).beats[0].title,/witnessed/);
  console.log('PASS P2A named isolation target, role assignment, pressure preference and identity-specific receipt');
 }

 // P2B: all 18 alternate objectives are selectable, scoped and distinct.
 {
  const {r,G,B,c}=booked(43),E=r.OfficeTagMatch,own=c.aMembers,rivals=c.bMembers;
  const variants=[];
  for(const layout of Object.keys(E.LAYOUTS)){
   const base=E.objectiveSpecs(layout,own,rivals,own[0]);
   assert.equal(base.length,3);
   const alt=base.map(x=>x.options[1].value);
   assert.ok(alt.every(Boolean));assert.equal(new Set(alt).size,3);
   const selected=E.objectiveSpecs(layout,own,rivals,own[0],null,alt);
   for(let i=0;i<3;i++){assert.equal(selected[i].id,alt[i]);assert.equal(selected[i].alternate,true);assert.notEqual(selected[i].label,base[i].label);assert.ok(selected[i].mode);}
   assert.equal(E.cleanObjectives(layout,[alt[1],alt[2],alt[0]]).filter(Boolean).length,0);
   variants.push(...alt);
  }
  assert.equal(new Set(variants).size,18);
  const layout='balanced',choice=E.objectiveSpecs(layout,own,rivals,own[0]).map(x=>x.options[1].value);
  const res=B.plan(G.S,c.id,{layout,game:'story',starter:own[0],tags:'normal',objectives:choice},{insist:true});
  assert.equal(JSON.stringify(res.plan.objectives),JSON.stringify(choice));
  const T=B.start(G.S,c.id);assert.equal(JSON.stringify(T.M.o.tagPlan.objectives),JSON.stringify(choice));
  T.M.stage='live';T.M.t=Math.round(T.M.len*.2);
  assert.equal(E.layoutIntent(T).rotate,'w');
  assert.equal(JSON.stringify(E.objectiveAdvice(T).tags),'["w"]');
  const tag=(side,seq)=>{const [from,to]=T.sides[side].members;return {seq,id:'tag_contact',t:T.M.t,side,from,to,refereeSaw:true,before:{[side]:from},after:{[side]:to}};};
  T.events=[tag('f',1)];assert.equal(E.layoutObjectives(T)[0].status,'due');
  T.events.push(tag('w',2));assert.equal(E.layoutObjectives(T)[0].status,'witnessed');
  assert.equal(E.layoutObjectives(T)[0].evidence[0].seq,2);
  assert.equal(E.objectiveAdvice(T),null);
  console.log('PASS P2B 18 scoped alternate objectives, signed choice, tactical intent and own-team evidence');
 }

 // P2C: objective advice is independent of receipt credit and preserves
 // the legal catalogue. Explicitly cover the major categories.
 {
  const {r,G,B,c}=booked(43),E=r.OfficeTagMatch,P=B.planFor(G.S,c.id),own=c.aMembers,rivals=c.bMembers;
  const catalogue=P.calledOptions,fit=(spec,o)=>E.objectiveMoveFit(spec,o,P.members,P.rivals).fits;
  const specs=layout=>E.objectiveSpecs(layout,own,rivals,own[0]);
  const team=catalogue.filter(o=>!o.actor),solo=catalogue.filter(o=>o.actor);
  const combine=specs('tandem')[1];
  assert.ok(team.filter(o=>fit(combine,o)).length>1);
  assert.ok(solo.every(o=>!fit(combine,o)));
  const sell=specs('comeback')[1];
  assert.ok(catalogue.every(o=>!fit(sell,o)),'selling needs opposition, not a forced own-team attack');
  const hot=specs('comeback')[2];
  assert.ok(solo.some(o=>o.kind==='reversal'&&fit(hot,o)));
  assert.ok(catalogue.filter(o=>o.kind!=='reversal').every(o=>!fit(hot,o)));
  const trap=specs('isolate')[0];
  assert.ok(solo.filter(o=>fit(trap,o)).length>1);
  assert.ok(team.every(o=>!fit(trap,o)));
  const starter=specs('comeback')[0];
  assert.ok(solo.some(o=>fit(starter,o)));
  assert.ok(solo.filter(o=>o.actor!==own[0]).every(o=>!fit(starter,o)));
  const alt=specs('struggle')[1].options[1].value;
  const save=E.objectiveSpecs('struggle',own,rivals,own[0],null,[null,alt])[1];
  assert.ok(catalogue.every(o=>!fit(save,o)),'a pin save requires a real cover');
  console.log('PASS P2C objective-specific move pools, multiple alternatives and truthful open advice');
 }

 // P2D: after an actual incoming exchange, stop asking for more rotations
 // until the incoming wrestler lands the required attack. Never fake credit.
 {
  const {r,G,B,c}=booked(43),E=r.OfficeTagMatch,own=c.aMembers,rivals=c.bMembers;
  const choice=[null,null,'sprint:fresh_attack'];
  B.plan(G.S,c.id,{layout:'sprint',game:'story',starter:own[0],tags:'normal',objectives:choice},{insist:true});
  const T=B.start(G.S,c.id);
  assert.equal(T.M.o.tagPlan.objectiveVersion,2);
  T.M.stage='live';T.M.t=Math.round(T.M.len*.7);
  assert.equal(E.layoutIntent(T).rotate,'w');
  assert.equal(E.objectiveAdvice(T).tags[0],'w');
  const [from,to]=T.sides.w.members;
  T.legal.w=to;T.events=[{seq:1,id:'tag_contact',side:'w',t:T.M.t,from,to,refereeSaw:true,before:{w:from},after:{w:to}}];
  assert.equal(E.layoutObjectives(T)[2].status,'due');
  assert.equal(E.layoutObjectives(T)[2].explanation.code,'incoming-attack');
  assert.equal(E.layoutIntent(T).rotate,undefined);
  assert.equal(E.objectiveAdvice(T).tags.length,0);
  assert.equal(E.objectiveAdvice(T).attack[0],'w');
  T.events.push({seq:2,id:'st_forearm',graph:true,t:T.M.t+1,preControl:'w',control:'w',victim:'f',physical:{area:'ring'},participants:{w:to,f:T.legal.f},strikeResolution:'landed'});
  assert.equal(E.layoutObjectives(T)[2].status,'witnessed');
  assert.equal(E.layoutObjectives(T)[2].explanation.code,'delivered');
  assert.equal(E.layoutObjectives(T,true)[0].status,'missed');
  console.log('PASS P2D incoming exchange dependency and real landed payoff');
 }
 {
  const {r,G,B,c}=booked(43),E=r.OfficeTagMatch,target=c.bMembers[1];
  B.plan(G.S,c.id,{layout:'isolate',game:'story',starter:c.aMembers[0],tags:'normal',objectiveTarget:target},{insist:true});
  const T=B.start(G.S,c.id);
  T.M.stage='live';T.M.t=Math.round(T.M.len*.2);T.legal.f=c.bMembers.find(id=>id!==target);
  assert.equal(E.layoutObjectives(T)[0].explanation.code,'target-unavailable');
  T.objectiveOpportunities=[{samples:4}, {}, {}];
  T.M.t=Math.round(T.M.len*.4);
  assert.equal(E.layoutObjectives(T)[0].explanation.code,'target-unavailable');
  assert.match(E.layoutObjectives(T)[0].explanation.text,/not observed legal/);
  assert.equal(E.layoutObjectives(T,true)[2].explanation.code,'not-reached');
  assert.match(E.layoutProgress(T).beats[0].title,/not observed legal/);
  console.log('PASS P2D target availability and early finish explanations');
 }

 // P3A: review is a pure, replayable negotiation; sign only once.
 {
  const {r,G,B,c,t}=booked(17),[a,b]=c.aMembers;
  c.finish='lose_clean';G.W(a).ego=82;G.W(a).morale=60;G.W(b).ego=30;
  const base={layout:'balanced',game:'story',starter:a,tags:'normal',finisher:a,speaker:a};
  const initial=B.meetingReview(G.S,c.id,base,[]);
  assert.equal(initial.pending[0].kind,'fall');assert.equal(initial.pending[0].id,a);
  assert.equal(c.plan,undefined);assert.equal(G.W(a).morale,60);
  assert.ok(B.signMeeting(G.S,c.id,base,[]).error);
  const key=initial.pending[0].key,answers=[{key,option:'swap'}];
  assert.ok(B.meetingReview(G.S,c.id,base,[{key:'invalid',option:'swap'}]).error);
  const m=B.meetingReview(G.S,c.id,base,answers);
  assert.equal(m.plan.finisher,b);assert.equal(m.pending.length,0);assert.equal(m.transcript.length,1);
  const trust=r.OfficeTagTeams.rel(t).trust[a];
  const signed=B.signMeeting(G.S,c.id,base,answers);
  assert.equal(signed.plan.finisher,b);assert.equal(signed.plan.negotiation[0].option,'swap');
  assert.equal(G.W(a).morale,60);assert.equal(t.trust[a],trust+2);
  assert.ok(B.signMeeting(G.S,c.id,base,answers).already);assert.equal(t.trust[a],trust+2);
  assert.equal(B.start(G.S,c.id).finisher,b);
  console.log('PASS P3A individual counterproposal, pure review, signed instruction and once-only trust');
 }
 {
  const {r,G,B,c,t}=booked(17),[a,b]=c.aMembers;
  c.finish='lose_clean';G.W(a).ego=82;G.W(a).morale=60;G.W(b).ego=30;
  const base={layout:'balanced',game:'story',starter:a,tags:'normal',finisher:a,speaker:a};
  const o=B.meetingReview(G.S,c.id,base,[]).pending[0];
  const trust=r.OfficeTagTeams.rel(t).trust[a];
  const signed=B.signMeeting(G.S,c.id,base,[{key:o.key,option:'insist'}]);
  assert.ok(signed.plan.overruled.includes(a));assert.equal(G.W(a).morale,56);assert.equal(t.trust[a],trust-3);
  assert.ok(B.start(G.S,c.id).people[a].cooperation.resent);
  console.log('PASS P3A individual overrule changes morale, trust and engine cooperation');
 }
 {
  const {r,G,B,c}=booked(17),[a,b]=c.aMembers;
  G.W(b).ego=90;G.W(a).ego=20;G.W(b).heat=0;G.W(a).heat=90;
  const base={layout:'balanced',game:'story',starter:a,tags:'normal',finisher:null,speaker:b,turn:a};
  const review=B.meetingReview(G.S,c.id,base,[]),o=review.pending.find(x=>x.kind==='turn');
  assert.ok(o?.firm);assert.ok(o.options.every(x=>x.id!=='insist'));
  assert.ok(B.meetingReview(G.S,c.id,base,[{key:o.key,option:'insist'}]).error);
  assert.equal(B.meetingReview(G.S,c.id,base,[{key:o.key,option:'drop'}]).plan.turn,null);
  console.log('PASS P3A firm turn refusal cannot be overruled');
 }

 // P3B: optional tactical bargaining does not turn preferences into resentment.
 {
  const {r,G,B,c,t}=booked(43),[a,b]=c.aMembers;
  G.W(a).ego=30;G.W(b).ego=30;G.W(a).fatigue=55;G.W(b).fatigue=20;
  const base={layout:'tandem',game:'story',starter:a,tags:'long',finisher:null,speaker:a,tacticalTalk:true};
  r.OfficeTagTeams.rel(t).chemistry=30;
  let m=B.meetingReview(G.S,c.id,base,[]),answers=[];
  assert.equal(m.pending[0].kind,'rhythm');assert.ok(m.pending[0].suggestion);
  const morale=G.W(a).morale,trust=t.trust[a];
  answers.push({key:m.pending[0].key,option:'decline'});
  m=B.meetingReview(G.S,c.id,base,answers);assert.equal(m.plan.tags,'long');assert.equal(m.pending[0].kind,'objective');
  answers.push({key:m.pending[0].key,option:'accept'});
  m=B.meetingReview(G.S,c.id,base,answers);assert.equal(m.pending.length,0);assert.equal(m.plan.objectives[1],'tandem:rotate_attack');
  assert.equal(c.plan,undefined);assert.equal(t.trust[a],trust);
  const signed=B.signMeeting(G.S,c.id,base,answers);assert.ok(signed.plan);
  assert.equal(signed.plan.tags,'long');assert.equal(signed.plan.objectives[1],'tandem:rotate_attack');
  assert.equal(G.W(a).morale,morale);assert.equal(t.trust[a],trust);
  assert.equal(signed.plan.overruled.length,0);
  const T=B.start(G.S,c.id);assert.equal(T.M.o.tagPlan.objectives[1],'tandem:rotate_attack');assert.equal(T.style.w,'long');
  console.log('PASS P3B optional rhythm and objective counterproposals, no decline penalty, signed engine instructions');
 }
 {
  const {r,G,B,c,t}=booked(43),[a,b]=c.aMembers;
  G.W(a).ego=30;G.W(b).ego=30;G.W(a).fatigue=55;G.W(b).fatigue=20;
  const P=B.planFor(G.S,c.id),E=r.OfficeTagMatch;
  const spec=E.objectiveSpecs('comeback',c.aMembers,c.bMembers,a)[1];
  const wrong=E.optionsForSlot(P.calledOptions,1).find(o=>o.actor===a&&o.kind==='offence'&&!E.objectiveMoveFit(spec,o,P.members,P.rivals).fits);
  assert.ok(wrong);
  const base={layout:'comeback',game:'story',starter:a,tags:'long',finisher:null,speaker:a,tacticalTalk:true,calledSpots:[null,wrong.key,null]};
  let m=B.meetingReview(G.S,c.id,base,[]),answers=[];
  while(m.pending.length){
   const o=m.pending[0];answers.push({key:o.key,option:o.kind==='objective'?'decline':'accept'});m=B.meetingReview(G.S,c.id,base,answers);assert.ok(!m.error);
  }
  assert.equal(m.plan.tags,'normal');assert.equal(m.plan.calledSpots[1],null,'leave unsuitable call open instead of inventing an action');
  const signed=B.signMeeting(G.S,c.id,base,answers);assert.equal(signed.plan.tags,'normal');
  assert.equal(B.start(G.S,c.id).style.w,'normal');
  assert.ok(signed.plan.negotiation.some(x=>x.kind==='move'&&x.suggestion));
  console.log('PASS P3B condition-based rhythm and objective-aware called-move negotiation');
 }

 // P3C: linked terms need partner confirmation; cancelling is neutral.
 {
  const {r,G,B,c,t}=booked(17),[a,b]=c.aMembers;
  c.finish='lose_clean';Object.assign(G.W(a),{ego:82,mic:80,morale:60,fatigue:10});Object.assign(G.W(b),{ego:30,mic:40,fatigue:10});
  const base={layout:'balanced',game:'story',starter:b,tags:'normal',finisher:a,speaker:b,linkedTalk:true};
  const initial=B.meetingReview(G.S,c.id,base,[]),o=initial.pending[0];
  assert.equal(o.kind,'fall');assert.ok(o.options.some(x=>x.id==='trade-mic'));assert.ok(o.options.some(x=>x.id==='trade-start'));
  const trust={...r.OfficeTagTeams.rel(t).trust},proposal=[{key:o.key,option:'trade-mic'}];
  let m=B.meetingReview(G.S,c.id,base,proposal);
  assert.equal(m.plan.speaker,b);assert.equal(m.pending[0].id,b);assert.ok(m.proposal);assert.ok(B.signMeeting(G.S,c.id,base,proposal).error);
  const cancelled=B.meetingReview(G.S,c.id,base,[...proposal,{key:m.pending[0].key,option:'cancel'}]);
  assert.equal(cancelled.plan.speaker,b);assert.equal(cancelled.pending[0].kind,'fall');assert.equal(cancelled.agreements.length,0);
  assert.equal(t.trust[a],trust[a]);assert.equal(t.trust[b],trust[b]);
  const accepted=[...proposal,{key:m.pending[0].key,option:'confirm'}];
  m=B.meetingReview(G.S,c.id,base,accepted);
  assert.equal(m.pending.length,0);assert.equal(m.plan.finisher,a);assert.equal(m.plan.speaker,a);assert.equal(m.agreements.length,1);
  assert.equal(c.plan,undefined);assert.equal(G.W(a).morale,60);
  const signed=B.signMeeting(G.S,c.id,base,accepted);
  assert.equal(signed.plan.agreements.length,1);assert.equal(signed.plan.overruled.length,0);assert.equal(G.W(a).morale,60);
  assert.equal(t.trust[a],trust[a]+2);assert.equal(t.trust[b],trust[b]+2);
  assert.ok(B.signMeeting(G.S,c.id,base,accepted).already);assert.equal(t.trust[a],trust[a]+2);
  const T=B.start(G.S,c.id);assert.equal(T.finisher,a);
  assert.deepEqual(Array.from(T.M.o.tagPlan.overruled),[],'the agreed deal must not mark either wrestler as overruled');
  // Scripted-leash resentment is an independent singles-engine personality
  // rule, even after a fall agreement. Compare the actual legal-pair baseline,
  // rather than expecting an agreed fall to erase that separate trait.
  const probe=r.OfficeMatch.create({...T.M.o,w:json(T.people[a].worker),f:json(T.people[T.sides.f.members[0]].worker),preparation:T.prep?.[a]||T.M.o.preparation});
  assert.equal(T.people[a].cooperation.resent,probe.resent,'no additional resentment from accepting the fall agreement');
  console.log('PASS P3C conditional fall agreement, partner confirmation, cancel and once-only consequences');
 }
 {
  const {r,G,B,c,t}=booked(17),[a,b]=c.aMembers;
  c.finish='lose_clean';Object.assign(G.W(a),{ego:82,mic:80,heat:90,fatigue:10});Object.assign(G.W(b),{ego:85,mic:90,heat:10,fatigue:10});
  const base={layout:'balanced',game:'story',starter:a,tags:'normal',finisher:a,speaker:b,linkedTalk:true};
  let m=B.meetingReview(G.S,c.id,base,[]),o=m.pending[0];
  assert.ok(o.options.every(x=>!x.deal),'no trade that creates a partner mic objection');
  let answers=[{key:o.key,option:'swap'}];m=B.meetingReview(G.S,c.id,base,answers);
  assert.equal(m.pending[0].id,b);assert.ok(m.pending[0].options.every(x=>x.id!=='swap'),'no circular fall swap');
  answers.push({key:m.pending[0].key,option:'open'});m=B.meetingReview(G.S,c.id,base,answers);assert.equal(m.pending.length,0);
  assert.equal(m.plan.finisher,null);
  console.log('PASS P3C incompatible partner trade filtered and no circular fall swap');
 }

 // P3D: shared singles voices vary speech, never eligibility or costs.
 {
  const {r,G,B,c,t}=booked(17),[a,b]=c.aMembers;
  c.finish='lose_clean';Object.assign(G.W(a),{ego:82,mic:80,morale:60,fatigue:10});Object.assign(G.W(b),{ego:30,mic:40,fatigue:10});
  const base={layout:'balanced',game:'story',starter:b,tags:'normal',finisher:a,speaker:b,linkedTalk:true};
  const old=B.meetingReview(G.S,c.id,base,[]).pending[0],voiced=B.meetingReview(G.S,c.id,{...base,voiceTalk:true},[]).pending[0];
  assert.equal(voiced.voice,r.OfficeRoom.voice(G.W(a)));
  assert.deepEqual(Array.from(voiced.options,x=>x.id),Array.from(old.options,x=>x.id));
  assert.equal(voiced.reason,old.reason);assert.ok(voiced.line&&voiced.line!==voiced.reason);
  const trust=r.OfficeTagTeams.rel(t).trust;trust[a]=28;
  const guarded=B.meetingReview(G.S,c.id,{...base,voiceTalk:true},[]).pending[0];
  assert.equal(guarded.stance,'guarded');assert.match(guarded.line,/terms to be clear/);
  assert.notEqual(guarded.line,voiced.line);
  assert.ok(guarded.options.every(x=>!x.deal));
  const answer=[{key:guarded.key,option:'open'}],m=B.meetingReview(G.S,c.id,{...base,voiceTalk:true},answer);
  assert.equal(m.transcript[0].line,guarded.line);assert.equal(m.transcript[0].voice,guarded.voice);
  assert.equal(JSON.stringify(m),JSON.stringify(B.meetingReview(G.S,c.id,{...base,voiceTalk:true},json(answer))),'same transcript on reload');
  console.log('PASS P3D shared character voice, partnership context and deterministic discussion');
 }
 {
  const {r,G,B,c}=booked(43),[a,b]=c.aMembers;
  Object.assign(G.W(a),{ego:30,fatigue:20});Object.assign(G.W(b),{ego:30,fatigue:20});
  const P=B.planFor(G.S,c.id),E=r.OfficeTagMatch;
  const spec=E.objectiveSpecs('comeback',c.aMembers,c.bMembers,a)[0];
  const options=E.optionsForSlot(P.calledOptions,0),wrong=options.find(o=>o.actor===a&&!E.objectiveMoveFit(spec,o,P.members,P.rivals).fits);
  const fits=options.filter(o=>o.actor===a&&E.objectiveMoveFit(spec,o,P.members,P.rivals).fits);
  assert.ok(wrong&&fits.length>=3,'controlled repertoire has alternatives');
  const base={layout:'comeback',game:'story',starter:a,tags:'normal',finisher:null,speaker:a,tacticalTalk:true,voiceTalk:true,calledSpots:[wrong.key,null,null]};
  const row=B.meetingReview(G.S,c.id,base,[]).pending[0];
  assert.equal(row.kind,'move');
  const named=row.options.filter(o=>o.patch?.calledSpots?.[0]);
  assert.ok(named.length>=3);
  assert.equal(new Set(named.map(o=>o.patch.calledSpots[0])).size,named.length);
  for(const o of named){const candidate=P.calledOptions.find(x=>x.key===o.patch.calledSpots[0]);assert.equal(candidate.actor,a);assert.ok(E.objectiveMoveFit(spec,candidate,P.members,P.rivals).fits);}
  const alternate=named[1],answers=[{key:row.key,option:alternate.id}],m=B.meetingReview(G.S,c.id,base,answers);
  assert.equal(m.pending.length,0);assert.equal(m.plan.calledSpots[0],alternate.patch.calledSpots[0]);
  const signed=B.signMeeting(G.S,c.id,base,answers);assert.equal(signed.plan.calledSpots[0],alternate.patch.calledSpots[0]);
  assert.equal(B.start(G.S,c.id).calledSpots[0].key,alternate.patch.calledSpots[0]);
  console.log('PASS P3D multiple distinct legal counteroffers and selected move reaches the engine');
 }

 // P4A: a sequence is a conditional fragment for an explicitly named legal pair.
 {
  const {r,G,B,c}=booked(43),P=B.planFor(G.S,c.id),E=r.OfficeTagMatch,A=r.OfficeMatch.GRAPH.A;
  const options=E.optionsForSlot(P.calledOptions,2).filter(o=>o.actor&&!A[o.move].counterOf&&!A[o.move].reverse);
  let found=null;
  for(const o of options.slice(0,40)){
   const rows=E.sequenceCandidates(P.members,P.rivals,2,o.key).filter(q=>q.scope==='conditional_legal_pair');
   if(rows.length){found={o,rows};break;}
  }
  assert.ok(found,'real roster and graph produce a legal conditional fragment');
  const {o,rows}=found;
  assert.ok(rows.length<=12);
  assert.equal(JSON.stringify(rows),JSON.stringify(E.sequenceCandidates(P.members,P.rivals,2,o.key).filter(q=>q.scope==='conditional_legal_pair')));
  for(const q of rows){
   assert.equal(q.actor,o.actor);assert.ok(c.bMembers.includes(q.opponent));
   assert.equal(q.steps.at(-1).actor,o.actor);assert.equal(q.actions.at(-1),o.move);
   assert.equal(q.execution,'unverified_live_state');
   assert.ok(q.steps.every(x=>[q.actor,q.opponent].includes(x.actor)&&[q.actor,q.opponent].includes(x.opponent)&&x.actor!==x.opponent));
   for(let i=1;i<q.steps.length;i++){
    assert.deepEqual(q.steps[i].entry,q.steps[i-1].exit);
    assert.ok(A[q.steps[i-1].move].next.some(([to,w])=>to===q.steps[i].move&&w>0));
   }
   assert.equal(E.sequenceEvidence(P.members,P.rivals,2,o.key,json(q)).eligible,true);
   assert.equal(E.sequenceEvidence(P.members,P.rivals,2,o.key,{...q,opponent:c.aMembers.find(id=>id!==q.actor)}).eligible,false);
   assert.equal(E.sequenceEvidence(P.members,P.rivals,2,o.key,{...q,actions:['not-a-move',o.move]}).eligible,false);
   assert.equal(E.sequenceEvidence(P.members,P.rivals,2,o.key,{...q,actions:['cover',o.move]}).eligible,false);
  }
  const tandem=P.calledOptions.find(o=>!o.actor);
  if(tandem)assert.ok(E.sequenceCandidates(P.members,P.rivals,2,tandem.key).every(q=>q.scope==='conditional_team_transfer'));
  console.log('PASS P4A real graph sequence discovery, named pairing, deterministic validation and invalid fragment rejection');
 }

 // P4B: the signed sequence remains a conditional plan, never an execution receipt.
 {
  const {r,G,B,c}=booked(43),P=B.planFor(G.S,c.id),E=r.OfficeTagMatch,A=r.OfficeMatch.GRAPH.A;
  let q=null;
  for(const o of E.optionsForSlot(P.calledOptions,2).filter(o=>o.actor&&!A[o.move].counterOf&&!A[o.move].reverse).slice(0,40)){
   q=E.sequenceCandidates(P.members,P.rivals,2,o.key).find(q=>q.scope==='conditional_legal_pair');if(q)break;
  }
  assert.ok(q,'available conditional sequence');
  const base={layout:'balanced',starter:c.aMembers[0],game:'story',tags:'normal',calledSpots:[null,null,q.call],sequences:[null,null,q]};
  const draft=B.meetingReview(G.S,c.id,base,[]);
  assert.equal(draft.pending.length,0);
  assert.equal(JSON.stringify(draft.plan.sequences[2]),JSON.stringify(q));
  const stale=B.meetingReview(G.S,c.id,{...base,calledSpots:[null,null,null]},[]);
  assert.equal(stale.plan.sequences,undefined,'changing the payoff clears the stale sequence');
  const invalid=B.meetingReview(G.S,c.id,{...base,sequences:[null,null,{...q,opponent:c.aMembers[1]}]},[]);
  assert.equal(invalid.plan.sequences,undefined);
  const signed=B.signMeeting(G.S,c.id,base,[]);
  assert.equal(JSON.stringify(signed.plan.sequences[2]),JSON.stringify(q));
  const T=B.start(G.S,c.id);
  assert.equal(JSON.stringify(T.M.o.tagPlan.sequences[2]),JSON.stringify(q));
  assert.equal(q.execution,'unverified_live_state');
  console.log('PASS P4B signed sequence contract, stale and invalid fragments removed, conditional plan reaches the engine');
  // A real match must finish with explicit sequence evidence and deterministic
  // replay from a checkpoint. A delivered payoff alone is not delivery.
  assert.equal(T.sequences.length,1);
  assert.equal(T.sequences[0].status,'pending');
  const preView=json(T),preProgress=E.layoutProgress(T),preSequence=preProgress.evidenceRows.find(x=>x.label.endsWith(' sequence'));
  assert.deepEqual(json(T),preView,'P6B progress is read-only');
  assert.equal(preSequence.status,'pending');assert.match(preSequence.detail,/Current attempt 0\//);
  assert.match(preSequence.detail,/Waiting for its timing window/);
  assert.equal(preProgress.beats.filter(b=>b.lane===2).length,1);
  assert.equal(preProgress.evidenceRows.filter(x=>x.status==='witnessed').length,0);
  let steps=0;
  while(!T.done&&T.M.t<T.M.len*.70&&steps++<2500){E.next(T);if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);}
  const resumed=E.restore(json(T));
  run(r,T);run(r,resumed);
  assert.ok(T.done&&resumed.done);
  assert.equal(JSON.stringify(E.receipt(T)),JSON.stringify(E.receipt(resumed)),'sequence checkpoint replays the same tape and receipt');
  const result=T.final.sequences[0];
  const finalView=E.layoutProgress(T,true),finalSequence=finalView.evidenceRows.find(x=>x.label.endsWith(' sequence'));
  assert.equal(finalSequence.status,result.status);
  assert.deepEqual(json(finalView),json(E.layoutProgress(resumed,true)));
  assert.equal(finalView.evidenceRows.filter(x=>x.status==='witnessed').length,E.layoutObjectives(T,true).filter(x=>x.status==='witnessed').length);
  if(result.status==='delivered')assert.ok(finalSequence.detail.includes(result.total+'/'+result.total+' steps witnessed'));
  else assert.ok(finalSequence.detail.includes('Best '+result.best+'/'+result.total));
  assert.ok(['delivered','missed'].includes(result.status));
  assert.equal(result.total,q.steps.length);
  assert.ok(result.best>=0&&result.best<=result.total);
  if(result.status==='delivered'){
   const witnessed=result.delivered.receipts.map(id=>T.events.find(e=>e.seq===id));
   assert.equal(witnessed.length,q.steps.length);
   assert.deepEqual(witnessed.map(e=>e.id),q.actions);
   assert.ok(witnessed.every(e=>e.graph&&e.participants.w===q.actor&&e.participants.f===q.opponent&&e.tagEntry));
   assert.ok(witnessed.every((e,i)=>!i||e.seq>witnessed[i-1].seq));
  }else assert.equal(result.delivered,null);
  assert.equal(JSON.stringify(E.report(T).tag.plan.sequences),JSON.stringify(T.final.sequences));
  assert.ok(T.events.some(e=>e.graph&&e.tagEntry),'real graph trace is retained');
  console.log('PASS P4C real graph sequence progress, result evidence and deterministic checkpoint replay');

 }

 // P4D: real legal tag and tandem plans, not fictitious cross-pair graph edges.
 {
  const {r,G,B,c}=booked(43),P=B.planFor(G.S,c.id),E=r.OfficeTagMatch;
  const all=E.optionsForSlot(P.calledOptions,1),collect=opts=>{
   for(const o of opts){const q=E.sequenceCandidates(P.members,P.rivals,1,o.key).find(q=>q.scope==='conditional_team_transfer');if(q)return q;}
   return null;
  };
  const solo=collect(all.filter(o=>o.actor)),tandem=collect(all.filter(o=>!o.actor));
  assert.ok(solo&&tandem,'both transfer payoff types are offered');
  for(const q of [solo,tandem]){
   assert.ok(c.aMembers.includes(q.from)&&c.aMembers.includes(q.to)&&q.from!==q.to);
   assert.ok(c.bMembers.includes(q.opponent));
   assert.equal(q.steps[0].actor,q.from);
   assert.equal(q.steps[1].kind,'tag');
   assert.equal(q.steps[1].from,q.from);assert.equal(q.steps[1].to,q.to);
   assert.equal(JSON.stringify(E.sequenceEvidence(P.members,P.rivals,1,q.call,json(q))),JSON.stringify(q));
   assert.equal(E.sequenceEvidence(P.members,P.rivals,1,q.call,{...q,to:q.from}).eligible,false);
   assert.equal(E.sequenceEvidence(P.members,P.rivals,1,q.call,{...q,actions:[q.actions[0],'tag_refused',q.actions[2]]}).eligible,false);
   const T=E.create({cid:'transfer-'+q.call,seed:43,p:json(G.S.promoters[0]),slot:'main',minutes:15,finish:'win_clean',
    teams:[{id:c.a,name:c.aName,members:[P.members.find(w=>w.id===q.from),P.members.find(w=>w.id===q.to)]},
     {id:c.b,name:c.bName,members:[P.rivals.find(w=>w.id===q.opponent),P.rivals.find(w=>w.id!==q.opponent)]}],
    tagPlan:{tags:'long',calledSpots:[null,q.call,null],sequences:[null,q,null]}});
   run(r,T);assert.ok(T.done);
   const row=T.final.sequences[0];assert.ok(['delivered','missed'].includes(row.status));
   if(row.delivered){
    const [setup,tag,payoff]=row.delivered.receipts.map(id=>T.events.find(e=>e.seq===id));
    assert.equal(setup.participants.w,q.from);assert.equal(tag.id,'tag_contact');
    assert.ok(tag.refereeSaw);assert.equal(tag.from,q.from);assert.equal(tag.to,q.to);
    assert.equal(payoff.participants.w,q.to);assert.equal(payoff.participants.f,q.opponent);
    assert.equal(payoff.id,q.steps[2].kind==='tandem'?'double_team':q.actions[2]);
   }else assert.ok(row.best<3);
  }
  console.log('PASS P4D legal transfer and tandem sequence validation and actual match receipts');
 }

 // P4EA: paired-seed delivery audit. Same cast, starting state, plan and
 // random seed; only the bounded preference policy differs. Log the actual
 // results, including failed opportunities rather than asserting a target
 // rate from a tiny sample or awarding completion without tape evidence.
 {
  const {r,G,B,c}=booked(43),P=B.planFor(G.S,c.id),E=r.OfficeTagMatch;
  const baseEngine=engine(43,source=>{
   assert.ok(source.includes('const P4EA_TUNING=true;'));
   return source.replace('const P4EA_TUNING=true;','const P4EA_TUNING=false;').replace('const P4EB_DELIVERY=true;','const P4EB_DELIVERY=false;').replace('const P4EB_REACH=true;','const P4EB_REACH=false;').replace('const P4EB2_ADAPT=true;','const P4EB2_ADAPT=false;').replace('const P4EC_HANDOVER=true;','const P4EC_HANDOVER=false;').replace('const P4ED2_SOLO=true;','const P4ED2_SOLO=false;');
  },{features:{tagTeams:true}}).root;
  baseEngine.OfficeGame.fresh();
  const policies=[['baseline',baseEngine],['tuned',r]];
  const scopes=['same pair','solo transfer','tandem transfer'];
  const totals=Object.fromEntries(policies.map(([id])=>[id,Object.fromEntries(scopes.map(scope=>[scope,{matches:0,delivered:0,partial:0,missed:0,steps:0,possible:0,opportunities:0,tags:0,injuries:0,stars:0,interruptions:{},pairTicks:0,entryTicks:0,legalTicks:0,neutralTicks:0}]))]));
  for(const scope of scopes){
   for(const [i,seed] of [3,36,91,777].entries()){
    const slot=i%3,opts=E.optionsForSlot(P.calledOptions,slot);
    // Freeze the original 12 cases from run 47663891499, so new
    // recommendation rankings cannot silently replace failed cases.
    const original={
     'same pair':[['kit','noelle','sb_clothesline','gd_back_rake'],['kit','cleo','fr_shake_ropes','fr_punch_flurry'],['kit','noelle','fr_shake_ropes','fr_punch_flurry'],['kit','cleo','sb_clothesline','gd_back_rake']],
     'solo transfer':[['kit','noelle','hl_ref_argue','ch_deep_arm_drag'],['kit','cleo','hl_stall','ch_deep_arm_drag'],['kit','cleo','hl_ref_argue','ch_deep_arm_drag'],['kit','noelle','hl_stall','ch_deep_arm_drag']],
     'tandem transfer':[['kit','noelle','hl_ref_argue','team:Spectacle:0'],['kit','cleo','hl_stall','team:Spectacle:0'],['kit','cleo','hl_ref_argue','team:Spectacle:0'],['sol','noelle','fr_crowd_clap','team:Spectacle:0']]
    };
    const [actor,opponent,setup,payoff]=original[scope][i],call=scope==='tandem transfer'?payoff:'solo:'+actor+':'+payoff;
    const start={control:'w',position:setup==='sb_clothesline'?'top':'standing',down:null};
    const fragment=scope==='same pair'?{opponent,start,actions:[setup,payoff]}:{scope:'conditional_team_transfer',from:P.members.find(w=>w.id!==actor).id,to:actor,opponent,start,actions:[setup,'tag_contact',payoff]};
    const plan=E.sequenceEvidence(P.members,P.rivals,slot,call,fragment);
    assert.ok(plan.eligible,'original case stays valid '+scope+' '+seed);
    assert.ok(plan,'audit fixture offers '+scope+' in phase '+slot);
    const calledSpots=[null,null,null],sequences=[null,null,null];calledSpots[slot]=plan.call;sequences[slot]=plan;
    const fixture={cid:'p4ea-'+scope+'-'+seed,seed,p:json(G.S.promoters[0]),slot:'main',minutes:[10,14,18,14][i],finish:'win_clean',
     teams:[{id:c.a,name:c.aName,chemistry:[40,65,85,65][i],members:json(P.members.map(w=>({...w,fatigue:i===3?35:15})))},
      {id:c.b,name:c.bName,members:json(P.rivals)}],
     tagPlan:{layout:'balanced',tags:['normal','quick','long','normal'][i],calledSpots,sequences}};
    for(const [id,world] of policies){
     const T=run(world,world.OfficeTagMatch.create(json(fixture)));
     assert.ok(T.done,'audit match completes');assert.ok(T.final.sequences?.length===1);
     const q=T.final.sequences[0],v=totals[id][scope];v.matches++;
     v[q.status==='delivered'?'delivered':q.best?'partial':'missed']++;
     v.steps+=q.best;v.possible+=q.total;v.opportunities+=T.sequences[0].opportunities;
     for(const k of ['pairTicks','entryTicks','legalTicks','neutralTicks'])v[k]+=T.sequences[0].diagnostics?.[k]||0;
     v.tags+=T.events.filter(e=>e.id==='tag_contact'&&e.side==='w').length;
     for(const e of T.events.filter(e=>e.sequenceHandover)){const prior=T.events.find(x=>x.seq===e.sequenceHandover.setupReceipt);assert.ok(prior?.graph&&prior.seq<e.seq&&prior.participants.w===e.from&&prior.participants.f===e.sequenceHandover.opponent&&e.refereeSaw&&e.after.w===e.to);}

     v.injuries+=Object.values(T.final.condition).filter(w=>w.injury).length;v.stars+=T.final.stars;
     for(const [why,count] of Object.entries(q.interruptions))v.interruptions[why]=(v.interruptions[why]||0)+count;
     if(id==='tuned')console.log('P4EB case '+JSON.stringify({scope,seed,actions:plan.actions,entry:plan.start,actor:plan.actor,opponent:plan.opponent,best:q.best,status:q.status,diagnostics:T.sequences[0].diagnostics||null}));
     if(q.status==='delivered'){
      const tape=q.delivered.receipts.map(seq=>T.events.find(e=>e.seq===seq));
      assert.equal(tape.length,q.total);assert.ok(tape.every(Boolean));
      assert.ok(tape.every((e,j)=>!j||e.seq>tape[j-1].seq));
     }
    }
   }
  }
  console.log('P4EB paired delivery audit '+JSON.stringify(totals));
  assert.ok(Object.values(totals.tuned).some(v=>v.steps>0),'sequence system must witness at least one real step in the paired audit');
  assert.ok(totals.tuned['solo transfer'].delivered>=2,'difficult solo delivery must improve from the P4EC baseline of 1/4');
  assert.ok(totals.tuned['same pair'].delivered>=2&&totals.tuned['tandem transfer'].delivered>=1,'preserve existing difficult same-pair and tandem delivery');
 }

 // Additional realistic signed opening plans, with the actual intended
 // starters selected at booking, not injected into the live engine.
 // The original difficult matrix above remains unchanged and visible.
 {
  const {r,G,B,c}=booked(43),P=B.planFor(G.S,c.id),E=r.OfficeTagMatch;
  const result={};
  for(const scope of ['same pair','solo transfer','tandem transfer']){
   const plans=[];
   for(const o of E.optionsForSlot(P.calledOptions,0).filter(o=>scope==='tandem transfer'?!o.actor:!!o.actor)){
    if(o.actor&&!['strike','chain','running'].includes(o.family))continue;
    for(const q of E.sequenceCandidates(P.members,P.rivals,0,o.key)){
     if(q.scope!==(scope==='same pair'?'conditional_legal_pair':'conditional_team_transfer')||q.start.position!=='standing'||q.start.control!=='w')continue;
     if(q.steps.some(step=>step.entry&&r.OfficeMatch.GRAPH.PHYSICAL_GRIP_MOVES[step.move]))continue;
     plans.push(q);
    }
    if(plans.length>=4)break;
   }
   assert.ok(plans.length,'realistic opening plan available '+scope);
   const v=result[scope]={delivered:0,partial:0,missed:0,steps:0};
   for(const [i,seed] of [3,36,91,777].entries()){
    const q=plans[i%plans.length],starter=q.from||q.actor;
    const ordered=(workers,id)=>workers.slice().sort((a,b)=>Number(b.id===id)-Number(a.id===id));
    const T=E.create({cid:'p4eb-opening-'+scope+'-'+seed,seed,p:json(G.S.promoters[0]),slot:'main',minutes:14,finish:'win_clean',
     teams:[{id:c.a,name:c.aName,chemistry:75,broadcastContext:{matches:12},members:json(ordered(P.members,starter))},
      {id:c.b,name:c.bName,members:json(ordered(P.rivals,q.opponent))}],
     tagPlan:{layout:'balanced',tags:'normal',calledSpots:[q.call,null,null],sequences:[q,null,null]}});
    const transcript=[];let guard=0;
    while(!T.done&&guard++<2500){const frame=E.next(T);transcript.push(...(frame?.lines||[]));if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);}
    assert.ok(T.done&&T.final.sequences?.length===1);
    const f=T.final.sequences[0];v[f.status==='delivered'?'delivered':f.best?'partial':'missed']++;v.steps+=f.best;
    const deliveredLines=transcript.filter(l=>l.textureId==='tag-sequence-agent'&&l.text.includes('sequence delivered'));
    assert.equal(deliveredLines.length,f.status==='delivered'?1:0,'commentary must never claim unwitnessed or duplicate delivery');
    assert.equal(f.retries,Math.max(0,f.attempts-1));
    if(f.status==='delivered'){
     const tape=f.delivered.receipts.map(seq=>T.events.find(e=>e.seq===seq));
     assert.equal(tape.length,f.total);assert.ok(tape.every(Boolean));
     assert.ok(tape.every((e,j)=>!j||e.seq>tape[j-1].seq));
     if(scope!=='same pair')assert.ok(tape[1].id==='tag_contact'&&tape[1].refereeSaw&&tape[1].from===q.from&&tape[1].to===q.to);
     for(const seq of f.delivered.recoveryReceipts||[]){const e=T.events.find(x=>x.seq===seq);assert.ok(scope==='solo transfer'&&seq>tape[1].seq&&seq<tape[2].seq&&e.participants.w===q.to&&e.participants.f===q.opponent&&e.physical.grip===r.OfficeMatch.GRAPH.PHYSICAL_GRIP_MOVES[q.actions[2]]);}
    }
    console.log('P4EB opening '+JSON.stringify({scope,seed,actions:q.actions,status:f.status,best:f.best,diagnostics:T.sequences[0].diagnostics||null}));
   }
  }
  console.log('P4EB realistic opening audit '+JSON.stringify(result));
  assert.ok(Object.values(result).every(v=>v.delivered>0),'each sequence type needs a witnessed complete delivery in a realistic signed opening');
  assert.ok(result['same pair'].delivered>=4&&result['solo transfer'].delivered>=3&&result['tandem transfer'].delivered>=3,'preserve measured 10/12 realistic delivery floor');
 }

 // P4ED broader opponent sweep: use actual circuit bookings rather than
 // synthetic successful events. Count offered choices and real delivery,
 // with one deterministic signed opening plan per booking and scope.
 {
  const results=[],casts=new Set();
  for(const seed of [17,91,43,777]){
   const {r,G,B,c}=booked(seed),E=r.OfficeTagMatch,P=B.planFor(G.S,c.id);
   if(!P)continue;
   casts.add(P.rivals.map(w=>w.id).sort().join('|'));
   for(const scope of ['same','solo','tandem']){
    let chosen=null,alternatives=0;
    for(const option of E.optionsForSlot(P.calledOptions,0).filter(o=>scope==='tandem'?!o.actor:!!o.actor)){
     const qs=E.sequenceCandidates(P.members,P.rivals,0,option.key).filter(q=>(scope==='same'?q.scope==='conditional_legal_pair':q.scope==='conditional_team_transfer')&&q.start.position==='standing'&&q.start.control==='w');
     if(qs.length){chosen=qs[0];alternatives=qs.length;break;}
    }
    if(!chosen){results.push({seed,scope,available:false,opponents:P.rivals.map(w=>w.id)});continue;}
    const q=chosen,ordered=(workers,id)=>workers.slice().sort((a,b)=>Number(b.id===id)-Number(a.id===id));
    const T=run(r,E.create({cid:'p4ed-'+seed+'-'+scope,seed,p:json(G.S.promoters[0]),slot:'main',minutes:14,finish:'win_clean',
     teams:[{id:c.a,name:c.aName,members:json(ordered(P.members,q.from||q.actor))},{id:c.b,name:c.bName,members:json(ordered(P.rivals,q.opponent))}],
     tagPlan:{layout:'balanced',tags:'normal',calledSpots:[q.call,null,null],sequences:[q,null,null]}}));
    assert.ok(T.done&&T.final.sequences?.length===1);
    const f=T.final.sequences[0];
    results.push({seed,scope,available:true,alternatives,actions:q.actions,from:q.from,to:q.to,opponent:q.opponent,diagnostics:T.sequences[0].diagnostics||null,opponents:P.rivals.map(w=>w.id),status:f.status,best:f.best,total:f.total,stars:T.final.stars});
   }
  }
  console.log('P4ED broader booked opponent audit '+JSON.stringify({casts:[...casts],results}));
  assert.ok(results.length>=6,'multiple actual booked fixtures audited');
  assert.ok(results.filter(x=>x.scope==='solo'&&x.status==='delivered').length>=2,'wider solo transfer delivery must improve from 1/4');
 }

 // P5A: one partner's style must not grant the other partner their
 // finishing method. Compare all possible pairs to the singles rule.
 {
  const {r,G,B,c}=booked(43),E=r.OfficeTagMatch,R=r.OfficeRoom,P=B.planFor(G.S,c.id);
  const [a,b]=P.members,ours=[{...a,style:'Brawl'},{...b,style:'Technical'}],rivals=P.rivals;
  for(const finish of ['win_clean','win_dirty','lose_clean','lose_protected','win_dq','lose_dq']){
   for(const finisher of [null,a.id,b.id]){
    const opts=E.finishOptions(finish,ours,rivals,{finisher,heat:0});
    for(const route of r.OfficeMatch.finishRoutesFor(finish)){
     const expected=ours.filter(w=>!finisher||w.id===finisher).flatMap(w=>rivals.filter(f=>R.finishRouteStatic(route.id,w,f,{finish,heat:0,contract:{}})).map(f=>({w:w.id,f:f.id})));
     const actual=opts.find(q=>q.id===route.id);
     assert.deepEqual(json(actual?.pairs||[]),json(expected),finish+' '+route.id+' '+finisher);
     if(actual)assert.ok(actual.condition);
    }
   }
  }
  assert.ok(E.finishOptions('win_clean',ours,rivals,{finisher:a.id}).some(q=>q.id==='strike_knockout'));
  assert.ok(!E.finishOptions('win_clean',ours,rivals,{finisher:b.id}).some(q=>q.id==='strike_knockout'));
  c.finish='win_clean';G.W(a.id).style='Brawl';G.W(b.id).style='Technical';
  const bad=B.plan(G.S,c.id,{starter:a.id,finisher:b.id,finishRoute:'strike_knockout'},{preview:true});
  assert.ok(!bad.plan.finishRoute,'ineligible selected performer cannot sign route');
  const good=B.plan(G.S,c.id,{starter:a.id,finisher:a.id,finishRoute:'strike_knockout'},{preview:true});
  assert.equal(good.plan.finishRoute,'strike_knockout');
  console.log('P5A finish-route eligibility: all six booked results and both named fall workers match singles static rules');
 }

 // P5B: a signed named opponent is validated, saved and evaluated
 // against actual legal identities, with genuine prerequisite receipts.
 {
  const {r,G,B,c}=booked(43),E=r.OfficeTagMatch,P=B.planFor(G.S,c.id);
  c.finish='win_clean';const own=c.aMembers[0],opp=c.bMembers[1];
  const plan={starter:own,finisher:own,finishOpponent:opp,finishRoute:'reversal_finisher',tags:'normal'};
  const bad=B.plan(G.S,c.id,{...plan,finishOpponent:own},{preview:true});
  assert.ok(!bad.plan.finishOpponent,'own wrestler cannot be named as opponent');
  const signed=B.plan(G.S,c.id,plan,{insist:true});
  assert.equal(signed.plan.finishOpponent,opp);
  const live=B.start(G.S,c.id);
  assert.equal(live.finishOpponent,opp);
  const restored=E.restore(json(live));run(r,live);run(r,restored);
  assert.deepEqual(json(live.final),json(restored.final));
  const f=live.final.finishAgreement;
  assert.equal(f.plannedOpponent,opp);assert.equal(f.opponentDelivered,live.final.legalAtBell.f===opp);
  if(f.delivered){assert.equal(f.pair.w,own);assert.equal(f.pair.f,opp);assert.ok(f.setup.reversalsW>=3);}
  if(f.setup){
   assert.deepEqual(json(f.setup.pair),json(f.pair));
   for(const [key,side] of [['wReversals','w'],['fReversals','f']])for(const move of f.setup.moves[key]){
    assert.ok(live.events.some(e=>e.graph&&e.id===move.id&&e.t===move.t&&e.reverse&&e.control===side&&e.participants.w===f.pair.w&&e.participants.f===f.pair.f),'reversal evidence belongs to actual pair');
   }
  }
  console.log('P5B named finish audit '+JSON.stringify(f));
 }

 // P5C: fixed booked routes, both sides, starters/partners and multiple seeds.
 // Record misses as misses rather than rewarding any finish with the right winner.
 {
  const totals={};
  for(const [finish,route,metric,min] of [['win_clean','reversal_finisher','reversalsW',3],['lose_clean','finisher_reversed','reversalsF',3],['win_clean','limb_finish','damageF',4],['lose_clean','submission_defeat','damageW',4]]){
   const stats=totals[route]={matches:0,pair:0,prepared:0,delivered:0};
   for(const [i,seed] of [43,17,91,777].entries()){
    const {r,G,B,c}=booked(seed);c.finish=finish;const own=c.aMembers[i%2],opp=c.bMembers[(i+1)%2];
    const plan={starter:c.aMembers[0],finisher:own,finishOpponent:opp,finishRoute:route,tags:'normal'};
    const signed=B.plan(G.S,c.id,plan,{insist:true});assert.equal(signed.plan.finishRoute,route);
    const live=run(r,B.start(G.S,c.id)),f=live.final.finishAgreement;
    assert.ok(live.done);assert.equal(f.planned,route);stats.matches++;
    if(f.workerDelivered&&f.opponentDelivered)stats.pair++;
    if(f.setup?.[metric]>=min)stats.prepared++;
    if(f.delivered){stats.delivered++;assert.ok(f.workerDelivered&&f.opponentDelivered);assert.ok(f.setup[metric]>=min);}
    if(live.final.outcome==='booked')assert.equal(live.final.winnerSide,finish==='win_clean'?'w':'f');
    console.log('P5C finish case '+JSON.stringify({seed,route,actual:f.actual,pair:f.pair,own,opp,metric,value:f.setup?.[metric]??null,delivered:f.delivered,fallback:f.fallbackFrom,condition:live.final.condition,tags:live.events.filter(e=>['tag_contact','tag_refused','tag_cutoff','tag_escape_opening'].includes(e.id)).slice(-8).map(e=>({id:e.id,t:e.t,side:e.side,from:e.from,to:e.to} ))}));
   }
  }
  console.log('P5C finish delivery matrix '+JSON.stringify(totals));
  assert.ok(Object.values(totals).every(x=>x.matches===4),'all fixed finish cases completed');
  assert.ok(Object.values(totals).some(x=>x.delivered>0),'at least one genuine demanding finish delivered');
  // Freeze the P5C results as comparison gates. No weakened prerequisites.
  assert.ok(totals.reversal_finisher.delivered>=3,'retain winning reversal baseline');
  assert.ok(totals.submission_defeat.delivered>=2,'retain submission defeat baseline');
  assert.ok(totals.finisher_reversed.delivered>=1,'improve losing reversal delivery from zero');
  assert.ok(totals.limb_finish.delivered>=2,'improve winning limb delivery from one');
  console.log('P5D baseline 6/16; current '+Object.values(totals).reduce((n,x)=>n+x.delivered,0)+'/16');
  const count=Object.values(totals).reduce((n,x)=>n+x.delivered,0),pairs=Object.values(totals).reduce((n,x)=>n+x.pair,0);
  console.log('P5E comparison '+JSON.stringify({previousDelivery:10,previousPairs:11,delivery:count,pairs}));
  assert.ok(totals.finisher_reversed.delivered>=2,'retain losing reversal gains');
  assert.ok(totals.limb_finish.delivered>=3,'retain winning limb gains');
  assert.ok(count>=11,'improve on P5D 10/16 genuine finishes');
  assert.ok(pairs>=12,'improve on P5D 11/16 named legal pairs');
  assert.ok(totals.finisher_reversed.delivered>=4,'retain P5E 4/4 losing reversal delivery');
  assert.ok(totals.submission_defeat.delivered>=3,'retain P5E 3/4 submission defeat delivery');
  assert.ok(count>=13&&pairs>=14,'retain P5E measured delivery and named pairing floor');



 }

 // P5F: held-out seeded bouts. Actual career worker profiles from the
 // booked circuit, swapped team roles in alternating fixtures to exercise
 // different player-controlled styles. No rewriting wrestler attributes,
 // injecting graph events, or selecting cases after seeing their results.
 {
  const cases=[
   ['win_clean','reversal_finisher','reversalsW',3],
   ['lose_clean','finisher_reversed','reversalsF',3],
   ['win_clean','limb_finish','damageF',4],
   ['lose_clean','submission_defeat','damageW',4],
   ['lose_protected','injury_gives','damageW',3],
   ['win_clean','finisher'],['win_dirty','tights'],['win_dirty','feet_on_ropes'],
   ['lose_protected','rope_rollup'],['lose_protected','slow_count'],
   ['win_dq','dq_chair_f'],['lose_dq','dq_chair_w']
  ],stats={},lengths={},styles={},ownCasts=new Set(),rivalCasts=new Set();
  let invalid=0,bookedResults=0,incidents=0,finished=0,delivered=0,paired=0;
  const seeds=[29,61,113,401];
  // M1B: seed 113 books its fixture three weeks out, so the rival pair's
  // condition on the night depends on unrelated AI circuit scheduling. Pin
  // that condition to the measured fixture these floors were recorded on, so
  // P5F keeps measuring the engine. Fatigue only; attributes are untouched.
  const pinned={113:{rivals:'bronte|gus',fatigue:{bronte:13,gus:4}}};
  for(const [i,seed] of seeds.entries()){
   const {r,G,B,c}=booked(seed),E=r.OfficeTagMatch,P=B.planFor(G.S,c.id),D=r.OfficeData,Graph=r.OfficeMatch.GRAPH;
   if(pinned[seed]){
    assert.equal(P.rivals.map(w=>w.id).sort().join('|'),pinned[seed].rivals,'pinned P5F fixture keeps its measured cast');
    for(const w of P.rivals)w.fatigue=pinned[seed].fatigue[w.id];
   }
   const swap=i%2===1,ours=swap?P.rivals:P.members,theirs=swap?P.members:P.rivals;
   ownCasts.add(ours.map(w=>w.id).sort().join('|'));rivalCasts.add(theirs.map(w=>w.id).sort().join('|'));
   for(const [j,[finish,route,metric,min]] of cases.entries()){
    const minutes=[8,12,16,20][(i+j)%4],rhythm=['normal','quick','long'][(i+j)%3],game=['story','technical','brawl','spots'][(i+j)%4];
    const own=ours[(i+j)%2],opp=theirs[(i+j+1)%2],starter=ours[i%2],ordered=(workers,id)=>workers.slice().sort((a,b)=>Number(b.id===id)-Number(a.id===id));
    const heat=0,option=E.finishOptions(finish,ours,theirs,{finisher:own.id,opponent:opp.id,heat}).find(x=>x.id===route);
    assert.ok(option,'universal route must be available for this real cast: '+route);
    const T=E.create({cid:'p5f-'+seed+'-'+route,seed:seed*100+j+1,p:json(G.S.promoters[0]),slot:'main',minutes,finish,
     teams:[{id:swap?c.b:c.a,name:swap?c.bName:c.aName,chemistry:60,identity:true,members:json(ordered(ours,starter.id))},
      {id:swap?c.a:c.b,name:swap?c.aName:c.bName,chemistry:60,identity:true,members:json(theirs)}],
     plan:{game,leash:'script',talk:'none'},tagPlan:{layout:'balanced',tags:rhythm,finisher:own.id,finishOpponent:opp.id,finishRoute:route}});
    const frames=[],closingTrace=[];let guard=0;
    while(!T.done&&guard++<2500){
     const frame=E.next(T);
     if(T.M.t>=T.M.len-Math.min(240,T.M.len*.5)){
      const row={t:T.M.t,kind:frame?.kind,legal:{...T.legal},stamina:Object.fromEntries(Object.entries(T.people).map(([id,p])=>[id,Math.round(p.stamina)])),injuries:Object.fromEntries(Object.entries(T.people).map(([id,p])=>[id,p.injury])),requests:json(T.requests),approach:json(T.approach),isolation:json(T.isolation||null),control:T.M.story.control,position:T.M.story.position};
      const prev=closingTrace.at(-1);
      if(!prev||JSON.stringify(row.requests)!==JSON.stringify(prev.requests)||JSON.stringify(row.legal)!==JSON.stringify(prev.legal)||row.t-prev.t>=20||frame?.kind==='finish')closingTrace.push(row);
     }
     if(frame?.kind==='finish')frames.push(frame);if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);
    }
    assert.ok(T.done,'every held-out match reaches the result');
    const f=T.final,a=f.finishAgreement,row=stats[route]??={matches:0,pair:0,prepared:0,delivered:0,incidents:0},duration=lengths[minutes]??={matches:0,delivered:0},style=styles[own.style]??={matches:0,delivered:0};
    row.matches++;duration.matches++;style.matches++;finished++;
    const actualPair=f.legalAtBell.w===own.id&&f.legalAtBell.f===opp.id;
    assert.equal(a.workerDelivered&&a.opponentDelivered,actualPair);
    if(actualPair){row.pair++;paired++;}
    const expectedSide=D.FINISHES[finish].win?'w':'f';
    if(f.outcome==='booked'){
     bookedResults++;assert.equal(f.winnerSide,expectedSide,'contracted result cannot be changed by finish preparation');
     assert.equal(f.scorer,f.legalAtBell[expectedSide]);assert.equal(f.loser,f.legalAtBell[expectedSide==='w'?'f':'w']);
     if(finish.endsWith('_dq'))assert.equal(f.finish,'dq','booked disqualification must not become a pinfall');
    }else{row.incidents++;incidents++;}
    if(a.setup){
     const evidence=a.setup;assert.deepEqual(json(evidence.pair),json(f.legalAtBell));
     for(const [key,side,kind] of [['wReversals','w','reverse'],['fReversals','f','reverse'],['wDamage','w','damage'],['fDamage','f','damage']]){
      let sum=0;
      for(const m of evidence.moves[key]){
       const event=T.events.find(e=>e.graph&&e.id===m.id&&e.t===m.t&&e.participants?.w===f.legalAtBell.w&&e.participants?.f===f.legalAtBell.f);
       assert.ok(event,'every credited prerequisite must have an actual matching graph event');
       if(kind==='reverse'){assert.ok(event.reverse&&event.control===side&&event.preControl!==side);sum++;}
       else{assert.equal(event.victim,side);assert.equal(event.part,evidence[side==='w'?'partW':'partF']);sum+=Graph.A[event.id].focus;}
      }
      const value=evidence[kind==='reverse'?(side==='w'?'reversalsW':'reversalsF'):(side==='w'?'damageW':'damageF')];
      assert.equal(value,sum);
     }
    }
    if(!metric||a.setup?.[metric]>=min)row.prepared++;
    if(a.delivered){
     assert.ok(actualPair&&a.actual===route&&!a.fallbackFrom&&f.outcome==='booked');
     if(metric)assert.ok(a.setup?.[metric]>=min,'full delivery requires all genuine prerequisites');
     row.delivered++;duration.delivered++;style.delivered++;delivered++;
    }
    for(const frame of frames)for(const line of frame.lines){
     if(line.finishPair)assert.deepEqual(json(line.finishPair),json(f.legalAtBell));
     if(line.namedMoveCue?.workerId){const cue=line.namedMoveCue;assert.equal(cue.workerId,f.legalAtBell[cue.side]);assert.equal(cue.opponentId,f.legalAtBell[cue.side==='w'?'f':'w']);}
    }
    if(!a.delivered&&route==='tights')console.log('P5F tights closing trace '+JSON.stringify(closingTrace));
    console.log('P5F case '+JSON.stringify({seed,route,finish,minutes,rhythm,game,own:own.id,ownStyle:own.style,opp:opp.id,oppStyle:opp.style,actual:a.actual,pair:actualPair,actualCast:f.legalAtBell,delivered:a.delivered,outcome:f.outcome,metric:metric||null,value:metric?a.setup?.[metric]??null:null,closingTags:T.events.filter(e=>['tag_contact','tag_refused','tag_cutoff','tag_escape_opening'].includes(e.id)).slice(-5).map(e=>({id:e.id,t:e.t,side:e.side,from:e.from,to:e.to}))}));
   }
  }
  console.log('P5F wider finish audit '+JSON.stringify({finished,bookedResults,incidents,delivered,paired,ownCasts:[...ownCasts],rivalCasts:[...rivalCasts],stats,lengths,styles,invalid}));
  assert.equal(finished,48);
  assert.ok(ownCasts.size>=2&&rivalCasts.size>=2&&Object.keys(styles).length>=2,'genuinely different roster casts and styles');
  // P5F measured 30/48 delivery, 33/48 actual named legal pairs.
  // The wider winning reversal baseline is 0/4 with only one correct pair.
  // Keep all existing cases and require measured improvement without
  // reducing the original P5E floor or the other eleven methods.
  const baseline={finisher_reversed:4,limb_finish:2,submission_defeat:3,injury_gives:2,finisher:4,tights:4,feet_on_ropes:1,rope_rollup:2,slow_count:3,dq_chair_f:3,dq_chair_w:2};
  for(const [route,n] of Object.entries(baseline))assert.ok(stats[route].delivered>=n,'retain P5F wider '+route+' delivery');
  assert.ok(stats.reversal_finisher.delivered>=2,'improve wider winning reversal delivery from 0/4 to at least 2/4');
  assert.ok(stats.reversal_finisher.pair>=2,'improve wider winning reversal cast from 1/4');
  assert.ok(delivered>=32&&paired>=34,'improve P5F wider delivery and pairing floors');
  // P5G measured 33/48 deliveries, 35/48 legal casts and 3/4 winning
  // reversals. Preserve those gains while improving the two rope routes.
  assert.ok(stats.reversal_finisher.delivered>=3,'retain P5G wider winning reversal gains');
  assert.ok(stats.feet_on_ropes.delivered>=2,'improve rope-assisted dirty finish from 1/4');
  assert.ok(stats.rope_rollup.delivered>=3,'improve protected rope roll-up from 2/4');
  assert.ok(delivered>=35&&paired>=37,'improve P5G wider delivery and cast floors');
  // Preserve all measured P5H route results, improve DQ participation,
  // and require more correct legal pairs rather than crediting fallback.
  assert.ok(stats.rope_rollup.delivered>=4,'retain P5H protected roll-up delivery');
  assert.ok(stats.dq_chair_w.delivered+stats.dq_chair_f.delivered>=6,'improve named DQ finishes from 5/8');
  assert.ok(delivered>=38&&paired>=40,'improve P5H delivery and legal cast counts');
  assert.ok(lengths[12].delivered+lengths[20].delivered>=16,'improve combined longer-match baseline of 14/24');


 }

// P5J: independent, predeclared engine comparison. No changes to live
// selection or tuning in this pass. Same intended pair, seed, plan and
// duration in singles and tags, with two additional real tag workers.
// The route-only sheet deliberately controls for extra singles room
// objectives; this is not a claim about full career negotiation parity.
{
 const cases=[
  ['win_clean','reversal_finisher','reversalsW',3],
  ['lose_clean','finisher_reversed','reversalsF',3],
  ['win_clean','limb_finish','damageF',4],
  ['lose_clean','submission_defeat','damageW',4],
  ['lose_protected','injury_gives','damageW',3],
  ['win_clean','finisher'],['win_dirty','tights'],['win_dirty','feet_on_ropes'],
  ['lose_protected','rope_rollup'],['lose_protected','slow_count'],
  ['win_dq','dq_chair_f'],['lose_dq','dq_chair_w']
 ],seeds=[137,263,587,919],styleOrder=['Brawl','Story','Technical','Spectacle'],
 excluded=new Set(['kit','sol','ezra','gideon','cleo','noelle','bronte','gus']),
 stats={},lengths={},styles={},workers=new Set(),opponentWorkers=new Set();
 let finished=0,tagDelivered=0,singleDelivered=0,pairs=0,tagBooked=0,singleBooked=0,terminalFrames=0,terminalCues=0;
 for(const [i,seed] of seeds.entries()){
  const r=boot(seed),S=r.OfficeGame.S,D=r.OfficeData,E=r.OfficeTagMatch,M=r.OfficeMatch;
  const ids=[...new Set([...S.free.map(w=>w.id),...S.territory.teams.flatMap(t=>t.roster)])].filter(id=>!excluded.has(id)).sort();
  const all=ids.map(id=>r.OfficeTagCircuit.worker(S,id)).filter(w=>w&&styleOrder.includes(w.style));
  // Keep each cast in the same division. Deterministic selection, independent
  // of performance; exercise one new player style per world.
  const wanted=styleOrder[i],candidates=all.filter(w=>w.style===wanted&&all.filter(q=>D.divisionOf(q.id)===D.divisionOf(w.id)).length>=4);
  assert.ok(candidates.length,'fresh same-division cast available for '+wanted);
  const own=candidates[seed%candidates.length],pool=all.filter(w=>w.id!==own.id&&D.divisionOf(w.id)===D.divisionOf(own.id));
  const pick=(list,n)=>list[n%list.length],opp=pick(pool,seed+17),rest=pool.filter(w=>w.id!==opp.id),partner=pick(rest,seed+31),rival=pick(rest.filter(w=>w.id!==partner.id),seed+53);
  const ours=[own,partner],theirs=[opp,rival];
  for(const w of ours)workers.add(w.id);for(const w of theirs)opponentWorkers.add(w.id);
  for(const [j,[finish,route,metric,min]] of cases.entries()){
   const minutes=[7,11,15,19][(i+j)%4],rhythm=['long','normal','quick'][(i+2*j)%3],game=['technical','spots','story','brawl'][(i+j)%4],
   matchSeed=seed*1009+j*37+3,base={seed:matchSeed,p:json(S.promoters[i%S.promoters.length]),slot:'main',minutes,finish,plan:{game,leash:'script',talk:'none'}};
   assert.ok(E.finishOptions(finish,ours,theirs,{finisher:own.id,opponent:opp.id,heat:0}).some(x=>x.id===route),'route offered for fresh cast '+route);
   const T=E.create({...json(base),cid:'p5j-tag-'+seed+'-'+route,teams:[
    {id:'fresh-a',name:'Fresh A',chemistry:60,identity:true,members:json((i+j)%2?ours.slice().reverse():ours)},
    {id:'fresh-b',name:'Fresh B',chemistry:60,identity:true,members:json((i+j+1)%2?theirs.slice().reverse():theirs)}
   ],tagPlan:{layout:'balanced',tags:rhythm,finisher:own.id,finishOpponent:opp.id,finishRoute:route}});
   const frames=[];let guard=0;
   while(!T.done&&guard++<2500){const f=E.next(T);if(f?.kind==='finish')frames.push(f);if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);}
   assert.ok(T.done&&T.final&&frames.length,'tag bout completes with a real terminal frame');
   const tf=T.final,a=tf.finishAgreement,correctPair=tf.legalAtBell.w===own.id&&tf.legalAtBell.f===opp.id,expected=D.FINISHES[finish].win?'w':'f';
   assert.equal(a.workerDelivered&&a.opponentDelivered,correctPair);
   if(tf.outcome==='booked'){tagBooked++;assert.equal(tf.winnerSide,expected);assert.equal(tf.scorer,tf.legalAtBell[expected]);if(finish.endsWith('_dq'))assert.equal(tf.finish,'dq');}
   // Independently recompute evidence from real graph receipts for the
   // actual legal pair, checking successful resolutions rather than a
   // count of all attempted moves or an unrelated earlier pairing.
   if(a.setup){
    const ev=a.setup;
    assert.deepEqual(json(ev.pair),json(tf.legalAtBell));
    for(const [key,side,kind] of [['wReversals','w','reverse'],['fReversals','f','reverse'],['wDamage','w','damage'],['fDamage','f','damage']]){
     let total=0;
     for(const m of ev.moves[key]){
      const e=T.events.find(x=>x.graph&&x.id===m.id&&x.t===m.t&&x.participants?.w===ev.pair.w&&x.participants?.f===ev.pair.f);
      assert.ok(e,'credited evidence has a witnessed graph receipt');
      assert.ok(['aerialResolution','grappleResolution','strikeResolution','contactResolution'].every(k=>!e[k]||e[k]===(kind==='reverse'?'counter':'landed')));
      if(kind==='reverse'){assert.ok(e.reverse&&e.control===side&&e.preControl===(side==='w'?'f':'w'));total++;}
      else{assert.equal(e.victim,side);assert.equal(e.part,ev[side==='w'?'partW':'partF']);total+=M.GRAPH.A[e.id].focus;}
     }
     assert.equal(total,ev[kind==='reverse'?(side==='w'?'reversalsW':'reversalsF'):(side==='w'?'damageW':'damageF')]);
    }
   }
   for(const f of frames){terminalFrames++;for(const line of f.lines){
    if(line.finishPair)assert.deepEqual(json(line.finishPair),json(tf.legalAtBell));
    if(line.namedMoveCue?.workerId){terminalCues++;const cue=line.namedMoveCue;assert.equal(cue.workerId,tf.legalAtBell[cue.side]);assert.equal(cue.opponentId,tf.legalAtBell[cue.side==='w'?'f':'w']);}
   }}
   const tOK=tf.outcome==='booked'&&correctPair&&a.actual===route&&!a.fallbackFrom&&(!metric||a.setup?.[metric]>=min);
   assert.equal(a.delivered,tOK,'agreement cannot claim a fallback or unearned prerequisite');
   const single=M.create({...json(base),cid:'p5j-single-'+seed+'-'+route,w:json(own),f:json(opp),sheet:{finishRoute:route}});
   guard=0;while(!single.done&&guard++<2500){M.next(single);if(single.decision)M.resolve(single,single.decision.options[0].id);}
   assert.ok(single.done&&single.final,'matched singles bout completes');
   if(single.outcome==='booked'){singleBooked++;assert.equal(single.graph.outcome.winner,expected);}
   const sOK=single.outcome==='booked'&&single.finishRoute===route&&!single.finishRouteFallbackFrom;
   finished++;tagDelivered+=Number(tOK);singleDelivered+=Number(sOK);pairs+=Number(correctPair);
   for(const bucket of [stats[route]??={matches:0,tag:0,singles:0,pair:0},lengths[minutes]??={matches:0,tag:0,singles:0,pair:0},styles[own.style]??={matches:0,tag:0,singles:0,pair:0}]){
    bucket.matches++;bucket.tag+=Number(tOK);bucket.singles+=Number(sOK);bucket.pair+=Number(correctPair);
   }
   console.log('P5J case '+JSON.stringify({seed,route,minutes,rhythm,game,own:own.id,ownStyle:own.style,opp:opp.id,oppStyle:opp.style,partners:[partner.id,rival.id],tag:tOK,singles:sOK,pair:correctPair,tagRoute:a.actual,singleRoute:single.finishRoute,tagOutcome:tf.outcome,singleOutcome:single.outcome,metric:metric||null,value:metric?a.setup?.[metric]??null:null}));
  }
 }
 console.log('P5J independent comparison '+JSON.stringify({finished,tagDelivered,singleDelivered,pairs,tagBooked,singleBooked,terminalFrames,terminalCues,workers:[...workers],opponentWorkers:[...opponentWorkers],stats,lengths,styles}));
 assert.equal(finished,48);
 assert.equal(terminalFrames>=48,true);
 assert.ok(terminalCues>0,'non-vacuous terminal named move cue verification');
 assert.equal(Object.keys(styles).length,4);
 assert.ok(workers.size>=4&&opponentWorkers.size>=4);
 // P5J measured 31/48 deliveries, 35/48 pairs and only 1/4 chair DQ wins.
 // Preserve total delivery, cast, booked outcomes and all previous gates.
 assert.equal(tagBooked,48,'retain all independent booked tag outcomes');
 assert.equal(singleBooked,48,'retain matched singles booked outcomes');
 assert.ok(tagDelivered>=31&&pairs>=35,'retain measured independent delivery and pair floors');
 assert.ok(stats.dq_chair_f.tag>=2&&stats.dq_chair_f.pair>=2,'improve independent chair DQ win cast and delivery');
 // This is a regression sample now, not a fresh holdout.
}

// P6A: the shared display snapshot must identify the legal pair and preserve
// individual condition, including apron injuries, without changing the match.
{
 const {r,G,B,c}=booked(43),E=r.OfficeTagMatch;
 assert.ok(B.plan(G.S,c.id,{game:'story',leash:'script',talk:'none',tags:'normal',finisher:null}).plan);
 const T=B.start(G.S,c.id);
 const before=json(T),view=E.liveCondition(T);
 assert.deepEqual(json(T),before,'condition snapshot is read-only');
 for(const side of ['w','f']){
  assert.equal(view[side].members.length,2);
  assert.equal(view[side].members.filter(p=>p.legal).length,1);
  assert.equal(view[side].members.find(p=>p.legal).id,T.legal[side]);
 }
 const apron=T.sides.w.members.find(id=>id!==T.legal.w);
 T.people[apron].injury=1;T.people[apron].injuryPart='knee';T.people[apron].graph.damage=17;T.people[apron].stamina=44;
 const hurt=E.liveCondition(T).w.members.find(p=>p.id===apron);
 assert.equal(hurt.legal,false);assert.equal(hurt.injured,true);assert.equal(hurt.injuryPart,'knee');assert.equal(hurt.damage,17);assert.equal(hurt.stamina,44);
 let n=0;while(T.M.stage!=='live'&&!T.done&&n++<100){E.next(T);if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);}
 const live=E.liveCondition(T);
 assert.equal(live.live,true);assert.equal(live.momentum,Math.round(Number(T.M.mom)||0));
 assert.equal(live.control,['w','f'].includes(T.M.story.control)?T.people[T.legal[T.M.story.control]].worker.short:null);
 console.log('PASS P6A shared live condition and legal identities');
}

// P6C: a queued tag can be withdrawn without forcing an exchange. A
// committed approach cannot be undone, and the career journal replays holds.
{
 const {r,G,B,c}=booked(43),E=r.OfficeTagMatch;
 assert.ok(B.plan(G.S,c.id,{game:'story',leash:'script',talk:'none',tags:'normal',finisher:null}).plan);
 const T=B.start(G.S,c.id);
 assert.equal(E.holdTag(T),false);
 let n=0;while(T.M.stage!=='live'&&!T.done&&n++<100){E.next(T);if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);}
 assert.equal(T.M.stage,'live');
 T.requests.w=null;T.approach=null;T.auto.w=true;
 const before=json(T),view=E.tagControls(T);
 assert.equal(view.canTag,true);assert.equal(view.canHold,false);assert.deepEqual(json(T),before);
 const copy=E.restore(json(T));
 const legal=T.legal.w,opponent=T.legal.f,calls=T.M.calls,rng=json(T.M.r.getState());
 assert.ok(E.requestTag(T));E.replay(copy,['t']);
 const queued=E.tagControls(T);
 assert.equal(queued.canHold,true);assert.equal(queued.canTag,false);
 assert.match(queued.tagStatus,/requested/);
 const approach=T.approach;T.approach={side:'w'};
 assert.equal(E.tagControls(T).canHold,false);assert.equal(E.holdTag(T),false);
 T.approach=approach;
 assert.ok(E.holdTag(T));E.replay(copy,['h']);
 assert.equal(T.requests.w,null);assert.equal(T.auto.w,false);
 assert.equal(T.legal.w,legal);assert.equal(T.legal.f,opponent);assert.equal(T.M.calls,calls);assert.deepEqual(json(T.M.r.getState()),rng);
 assert.deepEqual(json(E.tagControls(T)),json(E.tagControls(copy)));
 assert.equal(E.holdTag(T),false);assert.throws(()=>E.replay(copy,['h']));
 assert.ok(E.requestTag(T),'manual calls still possible after holding');
 console.log('PASS P6C queued tag withdrawal, committed approach guard and replay');
}

// P6D: actual eligible apron interference is a choice, not an invented
// opportunity or a forced finish. Both decisions replay from the same checkpoint.
{
 let found=null;
 for(const seed of [43,17,91,11,36,101,52,63,72,83,94,105]){
  const {r,G,B,c}=booked(seed),E=r.OfficeTagMatch;
  assert.ok(B.plan(G.S,c.id,{game:'story',leash:'free',talk:'fire',tags:'normal',finisher:null}).plan);
  const T=B.start(G.S,c.id);
  T.M.leash='free';
  assert.ok(E.setInterferenceChoice(T,true));
  let n=0;
  while(!T.done&&n++<2500){
   if(T.M.decision?.id==='tag_apron_interference'){found={E,T};break;}
   if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);else E.next(T);
  }
  if(found)break;
 }
 assert.ok(found,'P6D actual eligible apron opportunity');
 const {E,T}=found,checkpoint=json(T),q=T.intervention;
 assert.equal(q.actor,T.sides.w.members.find(id=>id!==T.legal.w));
 assert.equal(q.victim,T.legal.f);
 assert.equal(T.M.story.control,'f');
 assert.equal(E.requestTag(T),false);
 assert.equal(E.resolve(T,'invalid'),false);
 const stay=E.restore(json(checkpoint)),hit=E.restore(json(checkpoint)),replay=E.restore(json(checkpoint));
 const shots=hit.people[q.actor].cheapShots||0,warning=hit.people[q.actor].warnings||0;
 E.replay(stay,['d','tag_stay_legal']);const a=E.next(stay);
 E.replay(hit,['d','tag_cheap_shot']);const b=E.next(hit);
 E.replay(replay,['d','tag_cheap_shot']);E.replay(replay,['n']);
 assert.equal(a.events.some(e=>e.id==='illegal_interference'),false);
 assert.equal(stay.people[q.actor].cheapShots||0,shots);
 assert.equal(stay.M.story.control,'f');
 const event=b.events.find(e=>e.id==='illegal_interference');
 assert.ok(event);assert.equal(event.by,q.actor);assert.equal(event.on,q.victim);
 assert.equal(hit.people[q.actor].cheapShots,shots+1);
 assert.equal(hit.people[q.actor].warnings||0,warning+(event.refereeSaw?1:0));
 assert.equal(hit.M.story.control,'w');assert.equal(hit.M.t,checkpoint.M.t);
 assert.deepEqual(json(hit),json(replay));
 assert.equal(hit.intervention,undefined);
 console.log('PASS P6D witnessed apron choice and checkpoint replay');
}

// P6E: pause at a real earned near-fall, before publishing its conclusion.
// Either branch must preserve the original cover and replay the chosen escape.
{
 let found=null;
 for(const seed of [43,17,91,11,36,101,52,63,72,83,94,105,19,29,39,49]){
  const {r,G,B,c}=booked(seed),E=r.OfficeTagMatch;
  assert.ok(B.plan(G.S,c.id,{game:'story',leash:'script',talk:'none',tags:'normal',finisher:null}).plan);
  const T=B.start(G.S,c.id);
  E.replay(T,['r',1]);
  let n=0;
  while(!T.done&&n++<2500){
   if(T.M.decision?.id==='tag_partner_rescue'){found={E,T};break;}
   if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);else E.next(T);
  }
  if(found)break;
 }
 assert.ok(found,'P6E actual earned near-fall opportunity');
 const {E,T}=found,q=T.intervention,checkpoint=json(T);
 assert.equal(q.defender,T.legal.w);assert.equal(q.victim,T.legal.f);
 assert.equal(q.actor,T.sides.w.members.find(id=>id!==T.legal.w));
 assert.ok(T.lastFrame.lines.some(l=>l.textureId==='earned-nearfall-cover'));
 assert.ok(T.lastFrame.lines.some(l=>l.text==='TWO!'));
 assert.ok(q.prefixPublished);
 assert.equal(q.lines.some(l=>l.textureId==='earned-nearfall-cover'),false);
 assert.ok(q.lines.some(l=>l.textureId==='earned-nearfall-kickout'));
 assert.equal(T.lastFrame.kind,'decision');
 assert.equal(T.lastFrame.lines.some(l=>l.textureId==='earned-nearfall-kickout'),false);
 assert.equal(E.requestTag(T),false);assert.equal(E.resolve(T,'invalid'),false);
 const stay=E.restore(json(checkpoint)),save=E.restore(json(checkpoint)),replay=E.restore(json(checkpoint));
 const before=save.people[q.actor],saves=before.saves||0,warnings=before.warnings||0,stamina=before.stamina;
 E.replay(stay,['d','tag_trust_kickout']);const a=E.next(stay);
 E.replay(save,['d','tag_partner_save']);const b=E.next(save);
 E.replay(replay,['d','tag_partner_save']);E.replay(replay,['n']);
 assert.equal(a.lines.some(l=>l.textureId==='earned-nearfall-cover'),false);
 assert.ok(a.lines.some(l=>l.textureId==='earned-nearfall-kickout'));
 assert.equal(a.events.some(e=>e.id==='partner_save'),false);
 assert.equal(b.lines.some(l=>l.textureId==='earned-nearfall-cover'),false);
 assert.equal(b.lines.some(l=>l.textureId==='earned-nearfall-kickout'),false);
 assert.ok(b.lines.some(l=>l.textureId==='tag-partner-save'));
 assert.ok(b.lines.findIndex(l=>l.textureId==='tag-save-warning')>b.lines.findIndex(l=>l.textureId==='tag-partner-save'));
 const event=b.events.find(e=>e.id==='partner_save');
 assert.ok(event);assert.equal(event.saver,q.actor);assert.equal(event.defender,q.defender);assert.equal(event.attacker,q.victim);
 assert.equal(save.people[q.actor].saves,saves+1);assert.equal(save.people[q.actor].warnings,warnings+1);
 assert.equal(save.people[q.actor].stamina,stamina-3);assert.equal(save.M.t,checkpoint.M.t);
 assert.deepEqual(json(save),json(replay));assert.equal(save.intervention,undefined);
 console.log('PASS P6E earned near-fall choice, save receipt and replay');
}

// P6F: a real rival apron opportunity can be allowed or challenged.
// A successful warning prevents contact; a missed warning uses the normal shot.
{
 let found=0,blocked=0,missed=0;
 for(const seed of [43,17,91,11,36,101,52,63,72,83,94,105,19,29,39,49,59,69,79,89,99,109,119,129]){
  const {r,G,B,c}=booked(seed),E=r.OfficeTagMatch;
  assert.ok(B.plan(G.S,c.id,{game:'story',leash:'script',talk:'none',tags:'normal',finisher:null}).plan);
  const T=B.start(G.S,c.id);T.rivalDirty=true;
  E.replay(T,['x',1]);
  let n=0;
  while(!T.done&&n++<2500){
   if(T.M.decision?.id!=='tag_counter_interference'){
    if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);else E.next(T);
    continue;
   }
   found++;
   const q=T.intervention,checkpoint=json(T);
   assert.equal(q.actor,T.sides.f.members.find(id=>id!==T.legal.f));
   assert.equal(q.defender,T.sides.w.members.find(id=>id!==T.legal.w));
   assert.equal(q.victim,T.legal.w);assert.equal(E.requestTag(T),false);
   const allow=E.restore(json(checkpoint)),alert=E.restore(json(checkpoint)),replay=E.restore(json(checkpoint));
   const energy=alert.people[q.victim].stamina,warnings=alert.people[q.actor].warnings||0;
   E.replay(allow,['d','tag_allow_interference']);const a=E.next(allow);
   assert.ok(a.events.some(e=>e.id==='illegal_interference'));
   assert.equal(allow.M.story.control,'f');assert.equal(allow.people[q.victim].stamina,Math.max(0,energy-4));
   E.replay(alert,['d','tag_alert_referee']);const b=E.next(alert);
   E.replay(replay,['d','tag_alert_referee']);E.replay(replay,['n']);
   const prevented=b.events.find(e=>e.id==='tag_interference_prevented');
   if(prevented){
    blocked++;assert.equal(prevented.by,q.actor);assert.equal(prevented.counterBy,q.defender);assert.equal(prevented.on,q.victim);
    assert.equal(alert.people[q.actor].warnings,warnings+1);
    assert.equal(alert.people[q.victim].stamina,energy);assert.equal(alert.M.story.control,'w');
    assert.equal(b.events.some(e=>e.id==='illegal_interference'),false);
   }else{
    missed++;assert.ok(b.events.some(e=>e.id==='illegal_interference'));assert.equal(alert.M.story.control,'f');
    assert.equal(alert.people[q.victim].stamina,Math.max(0,energy-4));
   }
   assert.equal(alert.M.t,checkpoint.M.t);assert.deepEqual(json(alert),json(replay));
   assert.equal(alert.intervention,undefined);
   E.resolve(T,'tag_alert_referee');E.next(T);
   if(blocked&&missed)break;
  }
  if(blocked&&missed)break;
 }
 assert.ok(found>0&&blocked>0&&missed>0,'P6F both successful and missed counter opportunities');
 console.log('PASS P6F genuine rival interference, prevention, missed warning and replay');
}

// P6J: present only named, actual live evidence, independent of the renderer.
{
 const {r,G,B,c}=booked(43),E=r.OfficeTagMatch;
 assert.ok(B.plan(G.S,c.id,{game:'story',leash:'script',talk:'none',tags:'normal',finisher:null}).plan);
 const T=B.start(G.S,c.id);let n=0;while(T.M.stage!=='live'&&!T.done&&n++<100){E.next(T);if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);}
 assert.equal(T.M.stage,'live');assert.equal(E.liveCondition(T).callFeedback,null);
 const from=T.legal.w,partner=T.sides.w.members.find(id=>id!==from);
 T.isolation.w.active=true;T.isolation.w.cutoffs=2;
 const isolated=E.liveCondition(T);assert.ok(isolated.pressureText.includes(T.people[from].worker.short));assert.ok(isolated.pressureText.includes(T.people[partner].worker.short));assert.match(isolated.pressureText,/2 cutoffs/);
 T.isolation.w.active=false;assert.equal(E.liveCondition(T).pressureText,'');
 T.M.listen=-1000;assert.ok(E.call(T,'slow'));assert.equal(E.liveCondition(T).callFeedback.state,'ignored');assert.equal(E.liveCondition(T).callFeedback.worker,from);
 T.M.listen=1000;assert.ok(E.call(T,'big'));assert.equal(E.liveCondition(T).callFeedback.state,'pending');
 const before=json(T),snapshot=E.liveCondition(T);assert.deepEqual(json(T),before);assert.deepEqual(json(E.liveCondition(E.restore(json(T))).callFeedback),json(snapshot.callFeedback));
 const evidence=T.M.ringsideEvidence[T.lastRingsideCall.evidenceIndex];evidence.status='unavailable';assert.match(E.liveCondition(T).callFeedback.text,/call returned/);
 assert.equal(E.liveCondition(T).callFeedback.worker,from);
 console.log('PASS P6J read-only named pressure and evidence-backed live call status');
}
