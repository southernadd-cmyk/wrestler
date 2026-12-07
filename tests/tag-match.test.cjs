'use strict';
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
// Tag offers come in the weekly round; a new team gets a first look on forming.
function firstOffer(r,s,id){const B=r.OfficeTagBookings;for(let i=0;i<10;i++){B.makeOffers(s,r.OfficeGame.rand,{only:id});const o=B.offers(s,id)[0];if(o)return o;}return null;}
function reach(G,week){while(G.abs()<week)G.endWeek();}
function boot(seed=43){const {root:r}=engine(seed,null,{features:{tagTeams:true}});r.OfficeGame.fresh();r.OfficeGame.S.cash=100000;return r;}
function fixture(r,seed=901){
 const s=r.OfficeGame.S,[a,b]=s.tagTeams.teams;
 return {cid:'fixture',seed,p:json(s.promoters[0]),slot:'mid',minutes:10,finish:'win_clean',
  teams:[a,b].map(t=>({id:t.id,name:t.name,members:t.members.map((id,i)=>({...r.OfficeTagCircuit.worker(s,id),fatigue:i?5:45}))}))};
}
// The real entrance must retain its signed outcome and its ordered venue cues.
{
 const r=boot(),E=r.OfficeTagMatch;
 for(const [side,kind,ok,story] of [
  ['w','scooter',false,' enters on a mobility scooter. The battery gives out halfway down the aisle.'],
  ['f','scooter',false,' enters on a mobility scooter. The battery gives out halfway down the aisle.'],
  ['w','smoke',true,' emerges through a wall of smoke. It looks tremendous.']
 ]){
  const o=fixture(r),worker=o.teams[side==='w'?0:1].members[0],line=worker.short+story;
  o.sheet={flags:{entranceStunt:{side,ok,line}},entrance:[line]};
  const T=E.create(o);
  assert.equal(T.M.entranceScripts[side].kind,kind);
  const frames=[];for(let i=0;i<10&&!frames.some(f=>f.kind==='entrance');i++)frames.push(E.next(T));
  const lines=frames.find(f=>f.kind==='entrance').lines;
  assert.deepEqual(Array.from(lines.filter(l=>l.tagEntranceSide),l=>l.tagEntranceSide),['f','w']);
  const cue=lines.find(l=>l.tagEntranceSide===side);
  assert.ok(cue.text.includes(line));
  assert.ok(cue.text.includes(o.teams[side==='w'?0:1].members[1].name));
  assert.equal(lines.filter(l=>l.kind==='bell').length,1);
  if(kind==='smoke'){
   assert.equal(cue.lightingCue,'smoke');
   assert.ok(lines.findIndex(l=>l.lightingCue==='normal')>lines.indexOf(cue));
  }
  const restored=E.restore(json(T));
  assert.deepEqual(json(restored.M.entranceScripts),json(T.M.entranceScripts));
 }
 console.log('PASS signed tag entrance stunts, both teams, arena cues and checkpoint restore');
}
function run(r,T,resume=false){
 let n=0;while(!T.done&&n++<1200){
  r.OfficeTagMatch.next(T);
  if(T.M.decision)r.OfficeTagMatch.resolve(T,T.M.decision.options[0].id);
  if(resume&&n%7===0)T=r.OfficeTagMatch.restore(json(T));
 }
 assert.ok(T.done,'bout terminates');return T;
}
{
 const r=boot(),E=r.OfficeTagMatch,o=fixture(r),before=JSON.stringify(o),T=E.create(o);
 assert.equal(JSON.stringify(o),before,'engine owns copies of all four personnel records');
 E.next(T);T.auto={w:false,f:false};
 T.M.story.position='mat';T.M.story.down='w';T.M.story.control='f';
 assert.ok(E.requestTag(T));const old=T.legal.w;E.next(T);
 assert.equal(T.legal.w,old,'a trapped worker cannot tag from the mat');
 T.M.story.position='standing';T.M.story.down=null;T.M.story.control='w';
 T.M.graph.pendingAerial=null;T.M.graph.pendingGrapple=null;T.M.graph.pendingStrike=null;T.M.graph.pendingContact=null;r.OfficeMatch.GRAPH.resetPhysical(T.M);
 const incoming=E.partner(T,'w'),outgoing=E.legal(T,'w');
 outgoing.graph.damage=7;T.M.graph.damage.w=7;outgoing.injury=2;T.M.injury=2;T.M.injuryPart='ribs';T.M.offScript='showboat';
 const approach=E.next(T);assert.equal(approach.kind,'tag_approach');assert.equal(T.legal.w,old,'approach alone is not a legal tag');
 const energy=incoming.stamina,contact=E.next(T);assert.equal(contact.kind,'tag_contact');
 assert.equal(T.legal.w,incoming.worker.id);assert.ok(contact.events[0].refereeSaw);assert.equal(outgoing.location,'apron');
 assert.equal(T.M.offScript,null,'fresh partner does not inherit an off-script behaviour');assert.equal(outgoing.cooperation.offScript,'showboat');
 assert.equal(outgoing.graph.damage,7);assert.equal(outgoing.injury,2);assert.equal(T.M.graph.damage.w,0,'incoming wrestler does not inherit partner damage');
 assert.equal(T.M.graph.events.length,0,'pair-specific move setups end at the tag');assert.ok(T.events.some(e=>e.graph),'complete four-person tape is retained');
 assert.ok(incoming.stamina>=energy,'resting partner recovers breathing');
 assert.equal(new Set(Object.keys(T.people)).size,4);
 console.log('PASS four persistent identities, blocked tags, witnessed corner contact and individual damage/injury');
}
// TP1: an attempted escape is intercepted before contact, with the exact
// same legal participants on either side. A request survives the cutoff.
{
 const r=boot(),E=r.OfficeTagMatch;
 let exercised=false;
 const clear=(T,side)=>{T.M.story.position='standing';T.M.story.down=null;T.M.story.control=side;
  for(const k of ['pendingAerial','pendingGrapple','pendingStrike','pendingContact'])T.M.graph[k]=null;
  r.OfficeMatch.GRAPH.resetPhysical(T.M);};
 for(let seed=1;seed<=48&&!exercised;seed++){
  const T=E.create(fixture(r,seed));E.next(T);T.auto={w:false,f:false};T.M.queue=[];
  const old=T.legal.w,foe=T.legal.f,mate=E.partner(T,'w').worker.id;
  clear(T,'w');Object.assign(T.isolation.w,{active:true,pressure:80,seconds:70,beats:5});
  assert.ok(E.requestTag(T,'w'));assert.equal(E.next(T).kind,'tag_approach');
  const restored=E.restore(json(T)),before=json(T.legal),result=E.next(T),again=E.next(restored);
  assert.deepEqual(json(result),json(again),'cutoff decision survives checkpoint restore');
  if(result.kind!=='tag_cutoff')continue;
  exercised=true;assert.deepEqual(json(T.legal),before);
  const e=result.events[0];assert.equal(e.from,old);assert.equal(e.to,mate);assert.equal(e.by,foe);
  assert.equal(T.approach,null);assert.equal(T.requests.w.from,old);
  assert.equal(T.requests.w.cutoffs,1);assert.equal(T.isolation.w.cutoffs,1);
  assert.equal(E.legal(T,'w').location,'ring');assert.equal(E.partner(T,'w').location,'apron');
  assert.equal(T.M.story.control,'f');assert.ok(T.requests.w.retryAt>T.M.t);
  // Rotate the attacking team while its opponent remains isolated.
  const victimPressure=T.isolation.w.pressure;assert.ok(E.requestTag(T,'f'));clear(T,'f');
  assert.equal(E.next(T).kind,'tag_approach');const change=E.next(T);
  assert.ok(change.events.some(q=>q.id==='tag_contact'&&q.maintainedIsolation===old));
  assert.equal(T.isolation.w.worker,old);assert.equal(T.isolation.w.pressure,victimPressure);
  assert.equal(T.M.story.control,'f');
  // Bound repeated denials: after two interceptions a physically legal
  // approach cannot be intercepted again on this request.
  clear(T,'w');T.requests.w.cutoffs=2;T.requests.w.retryAt=T.M.t;
  assert.equal(E.next(T).kind,'tag_approach');
  const escape=E.next(T),tag=escape.events.find(q=>q.id==='tag_contact');
  assert.ok(tag&&tag.escapedIsolation);assert.equal(T.legal.w,mate);
  assert.equal(T.isolation.w.worker,mate);assert.equal(T.isolation.w.pressure,0);
  assert.equal(T.requests.w,null);
 }
 assert.ok(exercised,'at least one deterministic interception exercised');
 console.log('PASS persistent isolation, intercepted legal route, pressure across rotation, bounded retries and identity-safe escape');
}
// TP2: isolation, not merely a tired outgoing wrestler, earns the hot tag.
// Use the exact legal contact path and explicit fixture preconditions for
// this focused boundary test; the full match sweep below uses real events.
{
 const r=boot(),E=r.OfficeTagMatch;
 function setup(earned,fresh){
  const T=E.create(fixture(r,901));E.next(T);T.auto={w:false,f:false};T.M.queue=[];
  T.M.story.position='standing';T.M.story.down=null;T.M.story.control='w';
  for(const k of ['pendingAerial','pendingGrapple','pendingStrike','pendingContact'])T.M.graph[k]=null;
  r.OfficeMatch.GRAPH.resetPhysical(T.M);
  const p=E.legal(T,'w'),q=E.partner(T,'w');
  p.stint={stamina:90,damage:0};p.stamina=30;T.M.wSt=30;
  q.stamina=fresh?85:20;q.ceiling=q.stamina;
  if(earned)Object.assign(T.isolation.w,{active:true,pressure:75,seconds:70,beats:5,cutoffs:2});
  assert.ok(E.requestTag(T,'w'));T.requests.w.cutoffs=2;
  const approach=E.next(T);assert.equal(approach.kind,'tag_approach');
  assert.equal(approach.events.some(e=>e.id==='tag_hope'),earned);
  const restored=E.restore(json(T)),contact=E.next(T),again=E.next(restored);
  assert.deepEqual(json(contact),json(again),'same hot tag after restore');
  const tag=contact.events.find(e=>e.id==='tag_contact');
  assert.equal(!!tag.hot,earned);
  assert.equal(!!T.comeback,earned&&fresh);
  assert.equal(contact.events.some(e=>e.id==='tag_comeback_start'),earned&&fresh);
  if(T.comeback){
   assert.equal(T.comeback.worker,T.legal.w);assert.equal(T.M.story.control,'w');
   assert.ok(T.comeback.until-T.M.t<=45);assert.equal(T.comeback.hits,0);
  }
  return T;
 }
 setup(false,true);setup(true,false);
 const T=setup(true,true);
 // A real reversal is not forced for this boundary case: mark the existing
 // legal opponent as having regained control before the next graph beat.
 T.M.story.control='f';
 T.M.queue=[];
 const r0=E.next(T);
 assert.equal(T.comeback,null);
 assert.ok(r0.events.some(e=>e.id==='tag_comeback_end'&&e.reason==='counter'&&e.hits===0));
 console.log('PASS earned hot tag, ordinary tired tag, depleted partner and replay-safe comeback start');
}
// The failed full match (seed 3) exposed a second problem: after two
// intercepted attempts, an unheld standing wrestler still needed to win
// control before even trying another tag. Exercise the safe disengagement
// separately, including simultaneous requests and save/restore.
{
 const r=boot(),E=r.OfficeTagMatch,T=E.create(fixture(r,3));
 E.next(T);T.auto={w:false,f:false};T.M.queue=[];
 T.M.story.position='standing';T.M.story.down=null;T.M.story.control='w';
 for(const k of ['pendingAerial','pendingGrapple','pendingStrike','pendingContact'])T.M.graph[k]=null;
 r.OfficeMatch.GRAPH.resetPhysical(T.M);
 const f=T.legal.f,mate=E.partner(T,'f').worker.id;
 assert.ok(E.requestTag(T,'f'));T.requests.f.cutoffs=2;T.requests.f.at=T.M.t-120;
 assert.ok(E.requestTag(T,'w'));
 Object.assign(T.isolation.f,{active:true,pressure:80,seconds:70,beats:5,cutoffs:2});
 const restored=E.restore(json(T)),before=json(T.legal);
 const opening=E.next(T),again=E.next(restored);
 assert.equal(opening.kind,'tag_escape_opening');
 assert.deepEqual(json(opening),json(again));assert.deepEqual(json(T.legal),before);
 assert.equal(opening.events[0].from,f);assert.equal(opening.events[0].to,mate);
 assert.equal(T.M.story.control,'neutral');assert.ok(T.requests.f);assert.ok(T.requests.w);
 const approach=E.next(T);assert.equal(approach.kind,'tag_approach');assert.equal(approach.events[0].side,'f');
 assert.equal(T.legal.f,f,'opening and approach are not a legal tag');
 const contact=E.next(T),tag=contact.events.find(e=>e.id==='tag_contact');
 assert.ok(tag&&tag.side==='f');assert.equal(T.legal.f,mate);
 assert.ok(T.requests.w,'other request remains queued');
 console.log('PASS safe disengagement after repeated cutoffs, oldest request first and separate witnessed contact');
}
// TP3: identity is order-independent and both workers' styles matter.
{
 const r=boot(),E=r.OfficeTagMatch,TT=r.OfficeTagTeams,s=r.OfficeGame.S,t=s.tagTeams.teams[0];
 const members=t.members.map(id=>r.OfficeTagCircuit.worker(s,id));
 const original=JSON.stringify(t);
 const a=E.teamIdentity(members,t.tandems),b=E.teamIdentity(members.slice().reverse(),t.tandems);
 assert.deepEqual(json(a),json(b));assert.equal(JSON.stringify(t),original);assert.equal(a.signature,null);
 assert.notEqual(E.teamIdentity(members.map(w=>({...w,style:'Technical'}))).name,E.teamIdentity(members.map(w=>({...w,style:'Spectacle'}))).name);
 const opt=E.tandemOptions(members)[0],event={id:'double_team',by:t.members.slice(),move:opt.move,moveKey:opt.key,refereeWarned:true};
 t.chemistry=65;
 assert.equal(TT.learnTandems(s,t,'one',[event,event]),null);
 assert.equal(t.tandems.moves[opt.key],1,'one credit per bout');
 assert.equal(TT.learnTandems(s,t,'one',[event]),null);assert.equal(t.tandems.moves[opt.key],1);
 assert.equal(TT.learnTandems(s,t,'fake',[{...event,by:[t.members[0],t.members[0]]}]),null);
 assert.equal(TT.learnTandems(s,t,'two',[event]),null);
 assert.equal(TT.learnTandems(s,t,'three',[event]),opt.move);
 assert.equal(E.teamIdentity(members,t.tandems).signature.key,opt.key);
 assert.equal(t.history.filter(x=>x.kind==='signature').length,1);
 const o=fixture(r,901);o.teams[0].identity=true;o.teams[0].learned=json(t.tandems);
 const T=E.create(o),restored=E.restore(json(T));
 assert.deepEqual(json(T.tactics),json(restored.tactics));
 assert.equal(T.tactics.w.signature.key,opt.key);
 assert.equal(T.style.w,T.tactics.w.rhythm);
 o.tagPlan={tags:'long'};assert.equal(E.create(o).style.w,'long','manager overrides preferred rhythm');
 console.log('PASS stable two-worker identities, learned trademark, deduplication, restore and manager rhythm override');
}
// TP4: all layouts must remain deterministic and respect legal identities.
// Verify phase-specific instructions rather than claiming a guaranteed story.
{
 const r=boot(),E=r.OfficeTagMatch;
 assert.equal(E.cleanLayout('invented'),'balanced');
 for(const id of Object.keys(E.LAYOUTS)){
  const o=fixture(r,36);o.tagPlan={layout:id,tags:'normal'};
  const T=E.create(o);
  assert.equal(T.layout,id);
  const a=run(r,T),b=run(r,E.create(o),true);
  assert.deepEqual(json(a.final),json(b.final),'layout replay: '+id);
  assert.equal(a.final.tagLayout,id==='balanced'?undefined:id);
  assert.ok(Object.values(a.final.legalAtBell).includes(a.final.scorer));
  assert.equal(a.final.winnerSide,'w','layout cannot override booked clean win');
  assert.equal(a.M.tagLayoutIntent,undefined,'temporary graph advice is cleared');
 }
 const T=E.create({...fixture(r,36),tagPlan:{layout:'comeback'}});
 E.next(T);T.M.stage='live';T.M.t=T.M.len*.5;
 assert.equal(E.layoutIntent(T).pressure,'f');assert.equal(E.layoutIntent(T).hold,'w');
 T.M.t=T.M.len*.72;assert.equal(E.layoutIntent(T).escape,'w');
 T.M.t=T.M.len-70;assert.equal(E.layoutIntent(T),null);
 console.log('PASS six tag layouts, seeded replay, phase advice and booked outcome');
}
// TP5: an isolated wrestler and the actual legal partner must earn the
// comeback. A scheduled singles arc and an ordinary tag are not evidence.
{
 const r=boot(),E=r.OfficeTagMatch,T=E.create(fixture(r,3));
 const [a,b]=T.sides.w.members,[x,y]=T.sides.f.members;
 assert.equal(E.performance(T).score,0);
 T.M.graph.history=['control','hope','comeback'];
 assert.equal(r.OfficeMatch._starParts(T.M).some(p=>p[0].startsWith('tag-')),false);
 const before={w:a,f:x},after={w:b,f:x};
 T.events=[
  {seq:1,id:'tag_isolation',side:'w',worker:a,t:80},
  {seq:2,id:'tag_hope',side:'w',worker:a,partner:b,t:100},
  {seq:3,id:'tag_contact',side:'w',from:a,to:b,before,after,refereeSaw:true,hot:true,escapedIsolation:{seconds:50},t:104},
  {seq:4,id:'tag_comeback_start',side:'w',worker:b,against:x,started:104,until:149,t:104},
  {seq:5,id:'clothesline',graph:true,participants:after,preControl:'w',control:'w',t:115},
  {seq:6,id:'tag_comeback_hit',side:'w',worker:b,sourceSeq:5,move:'clothesline',t:115},
  {seq:7,id:'snap_suplex',graph:true,participants:after,preControl:'w',control:'w',t:125,grappleResolution:'blocked'},
  {seq:8,id:'tag_comeback_hit',side:'w',worker:b,sourceSeq:7,move:'snap_suplex',t:125}
 ];
 assert.equal(E.performance(T).sides.w.hotTags,1);
 assert.equal(E.performance(T).sides.w.payoffs,0,'blocked move is not payoff');
 T.events[6].grappleResolution='landed';
 assert.equal(E.performance(T).sides.w.payoffs,1);
 assert.equal(E.performance(T).score,.08);
 T.events[6].participants={w:a,f:x};
 assert.equal(E.performance(T).sides.w.payoffs,0,'wrong performer does not count');
 T.events[6].participants=after;
 T.events.push({seq:9,id:'partner_save',side:'f',saver:y,defender:x,attacker:b,participants:after,t:130});
 assert.equal(E.performance(T).score,.10);
 const report=E.performance(T),state=JSON.stringify(T);
 assert.deepEqual(json(E.performance(T)),json(report));
 assert.equal(JSON.stringify(T),state,'report is read-only');
 console.log('PASS witnessed tag construction, wrong performer and blocked action exclusion, bounded receipt credit');
}
// Layout objectives are independent of the booked winner and star rating.
{
 const r=boot(),E=r.OfficeTagMatch;
 const T=E.create({...fixture(r,3),tagPlan:{layout:'comeback'}});
 const [a,b]=T.sides.w.members,[x]=T.sides.f.members;
 const len=T.M.len,at=p=>Math.round(len*p),before={w:a,f:x},after={w:b,f:x};
 T.M.stage='live';T.M.t=at(.9);
 const opening={seq:1,id:'clothesline',graph:true,preControl:'w',control:'w',victim:'f',physical:{area:'ring'},participants:before,t:at(.2)};
 const isolated={seq:2,id:'tag_isolation',side:'w',worker:a,participants:before,t:at(.5)};
 const hope={seq:3,id:'tag_hope',side:'w',worker:a,partner:b,participants:before,t:at(.7)};
 const tag={seq:4,id:'tag_contact',side:'w',from:a,to:b,before,after,participants:after,refereeSaw:true,hot:true,escapedIsolation:{seconds:50},t:at(.72)};
 T.events=[opening,isolated,hope,tag];
 assert.deepEqual(Array.from(E.layoutObjectives(T,true),q=>q.status),['witnessed','witnessed','witnessed']);
 const stable=JSON.stringify(T),rng=T.M.r.getState();
 E.layoutObjectives(T,true);assert.equal(JSON.stringify(T),stable);assert.equal(T.M.r.getState(),rng);
 opening.strikeResolution='blocked';assert.equal(E.layoutObjectives(T,true)[0].status,'missed');
 delete opening.strikeResolution;opening.participants={w:b,f:x};assert.equal(E.layoutObjectives(T,true)[0].status,'missed');
 opening.participants=before;opening.t=at(.4);assert.equal(E.layoutObjectives(T,true)[0].status,'missed');
 tag.refereeSaw=false;assert.equal(E.layoutObjectives(T,true)[2].status,'missed');
 tag.refereeSaw=true;hope.partner=a;assert.equal(E.layoutObjectives(T,true)[2].status,'missed');
 T.events=[];T.M.t=at(.4);assert.deepEqual(Array.from(E.layoutObjectives(T,true),q=>q.status),['missed','missed','not-reached']);
 assert.deepEqual(Array.from(E.layoutObjectives(T),q=>q.status),['missed','due','pending']);
 assert.equal(E.layoutObjectives(E.create(fixture(r,3))).length,0,'unsigned match has no promised objectives');
 for(const id of Object.keys(E.LAYOUTS)){
  const o={...fixture(r,36),tagPlan:{layout:id}};
  const p=run(r,E.create(o)),q=run(r,E.create(o),true);
  const report=E.report(p).tag.plan.objectives;
  assert.equal(report.length,3);
  assert.deepEqual(Array.from(report,x=>x.label),Array.from(E.OBJECTIVE_LABELS[id]));
  assert.deepEqual(json(report),json(E.report(q).tag.plan.objectives));
  for(const objective of report)for(const ev of objective.evidence)assert.ok(p.events.some(x=>x.seq===ev.seq&&x.id===ev.id));
  assert.equal(p.final.stars,p.M.final.stars);
  assert.equal(p.final.winnerSide,'w');
 }
 console.log('PASS phase-specific tag objectives, actual receipt evidence, blocked/wrong/late actions, no unsigned credit and deterministic report');
}
// TP8: an active objective is advice, not a licence to manufacture evidence.
{
 const r=boot(),E=r.OfficeTagMatch;
 const T=E.create({...fixture(r,3),tagPlan:{layout:'sprint',tags:'normal'}});
 E.next(T);T.M.stage='live';T.M.t=50;T.M.decision=null;T.M.queue.length=0;
 T.M.story.position='standing';T.M.story.down=null;T.M.story.control='neutral';
 r.OfficeMatch.GRAPH.resetPhysical(T.M);
 T.auto={w:true,f:true};
 const p=E.legal(T,'w'),q=E.partner(T,'w');
 p.enteredAt=0;p.stamina=70;q.stamina=95;
 assert.deepEqual(Array.from(E.objectiveAdvice(T).tags),['w','f']);
 assert.ok(E.wantsObjectiveTag(T,'w'),'healthy fresh partner can be requested before ordinary tiredness threshold');
 T.auto.w=false;assert.equal(E.wantsObjectiveTag(T,'w'),false);T.auto.w=true;
 q.injury=1;assert.equal(E.wantsObjectiveTag(T,'w'),false);q.injury=0;
 q.stamina=20;assert.equal(E.wantsObjectiveTag(T,'w'),false);q.stamina=95;
 T.calledSpots=[{slot:0,actor:p.worker.id,move:'st_forearm',delivered:null}];
 assert.equal(E.wantsObjectiveTag(T,'w'),false,'do not replace the currently called performer during their brief opportunity');
 assert.deepEqual(Array.from(E.objectiveAdvice(T).tags),['w','f'],'named move does not silence the layout');
 assert.ok(E.wantsObjectiveTag(T,'f'),'opponents can still pursue their own objective');
 T.M.t=100;assert.ok(E.wantsObjectiveTag(T,'w'),'an undelivered spot does not lock the performer for the entire phase');
 T.M.t=50;delete T.calledSpots;
 T.auto.f=false;
 const old=T.legal.w;
 const frame=E.next(T);
 assert.equal(frame.kind,'tag_approach','objective request still passes ordinary physical approach gate');
 assert.equal(T.legal.w,old,'request alone cannot transfer legal status');
 E.next(T);assert.notEqual(T.legal.w,old,'legal contact completes the requested rotation');
 assert.deepEqual(Array.from(E.objectiveAdvice(T).tags),['f'],'do not chase the same opening tag after it has landed');
 const [x,y]=T.sides.f.members;
 T.events.push({seq:T.serial+1,id:'tag_contact',side:'f',from:x,to:y,before:{f:x},after:{f:y},refereeSaw:true,t:T.M.t});
 assert.equal(E.objectiveAdvice(T),null,'both opening exchanges witnessed; stop extra advice');
 T.M.t=T.M.len-70;assert.equal(E.objectiveAdvice(T),null,'protect the finish');
 const U=E.create(fixture(r,3));U.M.stage='live';U.M.t=50;assert.equal(E.objectiveAdvice(U),null,'unsigned layout stays unchanged');
 const legacy=E.create({...fixture(r,3),tagPlan:{tags:'quick',calledSpots:[]}});legacy.M.stage='live';legacy.M.t=50;assert.equal(E.objectiveAdvice(legacy),null,'spot-only legacy plan keeps its original behaviour');
 for(const layout of ['comeback','isolate','tandem','struggle']){
  const V=E.create({...fixture(r,3),tagPlan:{layout}});
  V.M.stage='live';V.M.t=Math.round(V.M.len*.45);V.M.decision=null;
  const state=JSON.stringify(V),rng=V.M.r.getState(),advice=E.objectiveAdvice(V);
  assert.equal(advice.id,layout);
  assert.equal(JSON.stringify(V),state,'advice is read-only');assert.equal(V.M.r.getState(),rng,'no RNG consumption');
  if(layout==='comeback')assert.equal(advice.hold,'w');
  if(layout==='tandem')assert.equal(advice.tandem,'w');
  if(layout==='struggle')assert.equal(advice.escape,'w');
  if(layout==='isolate')assert.deepEqual(Array.from(advice.attack),['w']);
 }
 console.log('PASS adaptive tag advice, early legal rotation, objective completion, manual control, injury, stamina, named performer and finish guards');
}
// TP6: commentary is grounded in the right partner and actual receipts.
{
 const r=boot(),E=r.OfficeTagMatch,o=fixture(r,3);
 o.teams[0].broadcastContext={matches:7,wins:4,reunited:false};
 const T=E.create(o),[a,b]=T.sides.w.members,[x]=T.sides.f.members;
 const short=id=>T.people[id].worker.short;
 const enter=E.tagColour(T,'entrance',[{tagEntranceSide:'w'}],[]);
 assert.equal(enter.length,1);assert.match(enter[0].text,/7/);assert.match(enter[0].text,/4/);
 const e={seq:1,id:'tag_cutoff',side:'w',from:a,to:b,by:x};
 T.events=[e];const first=E.tagColour(T,'tag_cutoff',[],[e]);
 assert.equal(first.length,1);assert.match(first[0].textureId,/cutoff/);
 const repeat={...e,seq:2};T.events.push(repeat);
 const second=E.tagColour(T,'tag_cutoff',[],[repeat]);
 assert.notEqual(second[0].text,first[0].text);assert.ok(second[0].text.includes(short(a)));
 const contact={seq:3,id:'tag_contact',side:'w',from:a,to:b,hot:true,escapedIsolation:{cutoffs:2}};
 const hot=E.tagColour(T,'tag_contact',[],[contact]);assert.equal(hot[0].textureId,'tag-context-hot-after-cutoff');
 const before=JSON.stringify(T),state=T.M.r.getState();
 assert.deepEqual(json(E.tagColour(T,'tag_contact',[],[contact])),json(hot));
 assert.equal(JSON.stringify(T),before);assert.deepEqual(T.M.r.getState(),state);
 assert.deepEqual(json(E.tagColour(T,'tag_contact',[],[contact])),json(E.tagColour(E.restore(json(T)),'tag_contact',[],[contact])));
 assert.equal(E.tagColour(T,'wrestling',[],[]).length,0);
 console.log('PASS contextual tag commentary, record snapshot, repeated cutoff, hot tag, restore and RNG isolation');
}
let isolated=0,cutoffs=0,hotTags=0,rallies=0,rallyHits=0;
for(const seed of [3,11,36,901,7712,9301]){
 const r=boot(),a=run(r,r.OfficeTagMatch.create(fixture(r,seed))),b=run(r,r.OfficeTagMatch.create(fixture(r,seed)),true);
 assert.deepEqual(json(a.final),json(b.final),'save/resume agrees at seed '+seed);
 assert.equal(a.events.filter(e=>e.id==='tag_contact').length>0,true);
 isolated+=a.events.filter(e=>e.id==='tag_isolation').length;cutoffs+=a.events.filter(e=>e.id==='tag_cutoff').length;
 for(const e of a.events.filter(e=>e.id==='tag_contact'&&e.hot)){
  hotTags++;assert.ok(e.escapedIsolation?.seconds>=30);assert.ok(e.hopes>=1);
  assert.ok(a.events.some(q=>q.id==='tag_hope'&&q.seq<e.seq&&q.worker===e.from&&q.partner===e.to));
 }
 for(const e of a.events.filter(e=>e.id==='tag_comeback_start')){
  rallies++;assert.equal(e.worker,e.participants[e.side]);assert.ok(e.until-e.started<=45);
  const stop=a.events.find(q=>q.id==='tag_comeback_end'&&q.worker===e.worker&&q.started===e.started);
  assert.ok(stop,'every comeback ends');
  const hits=a.events.filter(q=>q.id==='tag_comeback_hit'&&q.worker===e.worker&&q.seq>e.seq&&q.seq<stop.seq);
  assert.equal(hits.length,stop.hits);assert.ok(hits.length<=3);rallyHits+=hits.length;
  for(const h of hits){const source=a.events.find(q=>q.seq===h.sourceSeq);assert.ok(source?.graph);assert.equal(source.id,h.move);assert.equal(source.participants[e.side],e.worker);assert.equal(source.preControl,e.side);}
 }
 for(const e of a.events.filter(e=>e.id==='tag_cutoff')){assert.equal(e.participants[e.side],e.from);assert.equal(e.participants[e.side==='w'?'f':'w'],e.by);assert.notEqual(e.from,e.to);}
 for(const e of a.events.filter(e=>e.graph)){
  assert.equal(new Set(Object.values(e.participants)).size,2);
  assert.ok(a.sides.w.members.includes(e.participants.w));assert.ok(a.sides.f.members.includes(e.participants.f));
 }
 for(const p of Object.values(a.people)){
  assert.equal(Math.round(p.activeSeconds+p.restSeconds),a.M.t);
  assert.ok(p.stamina>=0&&p.stamina<=100);assert.ok(p.activeSeconds>0,'both partners work: '+JSON.stringify({seed,worker:p.worker.id,side:p.side,condition:a.final.condition,requests:a.requests,finish:a.final.finish,tagEvents:a.events.filter(e=>['tag_approach','tag_contact','tag_cutoff','tag_escape_opening','tag_denied','tag_isolation','tag_isolation_break','tag_refused','tag_comeback_start','tag_comeback_end'].includes(e.id)).map(({id,t,side,from,to,worker,reason,hits,pressure})=>({id,t,side,from,to,worker,reason,hits,pressure})),lastGraph:a.events.filter(e=>e.graph).slice(-12).map(({id,t,preControl,control,position,down})=>({id,t,preControl,control,position,down}))}));
 }
 assert.ok(Object.values(a.final.legalAtBell).includes(a.final.scorer),'only a legal wrestler can score');
 assert.equal(a.final.stars,a.M.final.stars);
 assert.deepEqual(json(a.final.starParts),json(a.M.final.starParts));
 assert.deepEqual(json(a.final.performance.parts),json(a.final.starParts.filter(p=>p[0].startsWith('tag-'))));
 assert.ok(a.final.performance.score<=.36&&a.final.performance.score>=-.08);
 for(const side of ['w','f'])assert.equal(a.final.performance.sides[side].tags,a.events.filter(e=>e.id==='tag_contact'&&e.side===side).length);
}
assert.ok(isolated>0,'real match action generates isolation without a prepared state');
console.log('PASS six full bouts: seeded save/resume, legal action provenance, four condition histories and legal finishes; '+isolated+' isolation sequences, '+cutoffs+' cutoffs, '+hotTags+' hot tags, '+rallies+' comebacks, '+rallyHits+' witnessed comeback hits');
{
 const r=boot(),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S;
 assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const t=r.OfficeTagTeams.create(s,'kit','sol','Our Pair').team;firstOffer(r,s,t.id);const before=JSON.stringify(s),offer=B.offers(s,t.id)[0];
 assert.ok(offer);assert.equal(JSON.stringify(s),before,'tag offers are read-only');
 const c=B.book(s,offer.key).booking;
 for(const id of c.aMembers)assert.ok(!G.availableAt(G.W(id),c.week),'reserves both player partners');
 for(const id of c.participants)assert.ok(G.bookingConflict('kit',id,c.week),'singles contract rejects a tag participant');
 assert.ok(r.OfficeTagTeams.split(s,t.id).error,'signed team cannot disappear');
 const circuit=r.OfficeBooking.decide(s,s.territory,c.week);
 assert.ok(![...circuit.bill.flatMap(m=>[m.a.id,m.b.id]),...circuit.tags.flatMap(m=>m.participants)].some(id=>c.participants.includes(id)),'all four reserved from AI singles and tags');
 reach(G,c.week);assert.equal(B.pending(G.S).length,1);
 const unchanged=JSON.stringify(G.S);assert.throws(()=>G.endWeek(),/tag matches/);assert.equal(JSON.stringify(G.S),unchanged,'unfinished tags block charges and time advancement');
 const P=B.planFor(G.S,c.id);
 assert.ok(P.entrances.length===2,'both team members have an authored idea');
 const agreed=B.plan(G.S,c.id,{layout:'tandem',game:P.base.game,starter:c.aMembers[0],entranceIdea:true},{insist:true});
 assert.ok(agreed.plan.entranceIdea);assert.equal(agreed.plan.layout,'tandem');
 let live=B.start(G.S,c.id);
 assert.equal(live.M.o.sheet.flags.entranceStunt.side,'w');
 const signed=live.M.o.sheet.flags.entranceStunt.line;
 assert.ok(signed);
 r.OfficeTagMatch.next(live);G.save();G.load();live=B.start(G.S,c.id);
 assert.equal(live.M.o.sheet.flags.entranceStunt.line,signed,'approved entrance is not rerolled');assert.equal(live.layout,'tandem');
 run(r,live);
 const cash=G.S.cash,stats=Object.fromEntries(c.participants.map(id=>[id,r.OfficeTagCircuit.worker(G.S,id).matches||0]));
 const out=G.atomicSettlement(()=>B.settle(G.S,c.id));assert.equal(G.S.cash,cash+out.result.purse);
 assert.deepEqual(json(out.result.performance),json(live.final.performance));assert.equal(out.result.stars,live.final.stars);
 assert.deepEqual(json(B.results(G.S)[0].performance),json(live.final.performance));
 for(const id of c.participants){assert.equal(r.OfficeTagCircuit.worker(G.S,id).matches,stats[id]+1);assert.ok(out.result.condition[id]);}
 assert.equal(G.trainingWeekPlan(G.W('kit')).worked,true);assert.equal(G.trainingWeekPlan(G.W('sol')).worked,true);
 assert.equal(B.results(G.S).length,1);assert.equal(B.played(G.S),1);assert.equal(G.S.seasonResults.filter(h=>h.format==='tag').length,1,'one team performance in the season rating ledger');
 assert.equal(G.monthStatus().okMatch,out.result.stars>=3,'sponsor recognises tag performances');
 assert.equal(G.S.tagTeams.teams.find(x=>x.id===t.id).record.matches,1);
 const once=JSON.stringify(G.S);G.atomicSettlement(()=>B.settle(G.S,c.id));assert.equal(JSON.stringify(G.S),once,'repeated settlement pays and records once');
 assert.deepEqual(check(r,G.S,'tag career'),[]);G.endWeek();
 console.log('PASS real career booking, four-worker reservations, save/resume, once-only settlement, workload and week progression');
}
{
 const r=boot(13),G=r.OfficeGame,B=r.OfficeTagBookings,s=G.S;G.sign('kit');G.sign('sol');
 const t=r.OfficeTagTeams.create(s,'kit','sol','Pair').team,c=B.book(s,firstOffer(r,s,t.id).key).booking;
 s.roster.find(w=>w.id==='sol').injury=4;G.save();assert.equal(c.status,'cancelled','unavailability cancels future tag date');
 assert.ok(!B.reserved(s,c.week).includes('kit'));
 console.log('PASS future injury cancellation releases all four reservations');
}

// TP13C: chemistry and shared practice are independent, bounded, snapshot-based.
{
 const r=boot(),E=r.OfficeTagMatch,o=fixture(r,3);
 assert.equal(E.coordination(E.create(o),'w'),null,'legacy match has no new modifier');
 const make=(chem,matches)=>{const f=json(o);f.teams[0].chemistry=chem;f.teams[0].broadcastContext={matches,wins:0};return E.create(f);};
 const fresh=make(35,0),practised=make(35,16),friendly=make(80,0),established=make(80,16);
 assert.ok(E.coordination(practised,'w').skill>E.coordination(fresh,'w').skill);
 assert.ok(E.coordination(friendly,'w').skill>E.coordination(fresh,'w').skill);
 assert.ok(E.coordination(established,'w').skill>E.coordination(practised,'w').skill);
 assert.equal(E.coordination(make(80,160),'w').skill,E.coordination(established,'w').skill);
 const snapshot=JSON.stringify(established),rng=established.M.r.getState();E.coordination(established,'w');
 assert.equal(JSON.stringify(established),snapshot);assert.equal(established.M.r.getState(),rng);
 assert.deepEqual(json(E.coordination(E.restore(json(established)),'w')),json(E.coordination(established,'w')));
 console.log('PASS bounded chemistry and partnership experience, legacy behaviour, deterministic read-only snapshot');
}


// P12C: genuine earned opportunities, both branches of each ringside decision,
// checkpoint/replay parity and no fabricated saves or automatic-tag override.
{
 const r=boot(),E=r.OfficeTagMatch,found=new Set(),kinds={
  tag_partner_rescue:['tag_trust_kickout','tag_partner_save'],
  tag_apron_interference:['tag_stay_legal','tag_cheap_shot'],
  tag_counter_interference:['tag_allow_interference','tag_alert_referee']
 };
 for(let seed=1;seed<=80&&found.size<3;seed++){
  const o=fixture(r,seed);o.minutes=16;o.finish='win_dirty';o.plan={game:'story',leash:'free',talk:'fire'};
  const T=E.create(o);T.rivalDirty=true;
  assert.ok(E.setRescueChoice(T,true)&&E.setInterferenceChoice(T,true)&&E.setCounterChoice(T,true));
  for(let n=0;!T.done&&n<2500;n++){
   if(!T.M.decision){E.next(T);continue;}
   const id=T.M.decision.id,opts=kinds[id];
   if(opts&&!found.has(id)){
    const saved=json(T),a=E.restore(json(saved)),b=E.restore(json(saved));
    assert.deepEqual(json(a.M.decision.options.map(x=>x.id)),opts);
    assert.equal(E.tagControls(a).canSetInterventions,false);
    assert.throws(()=>E.replay(a,['a',0]),/automatic tag setting/);
    assert.equal(E.setRescueChoice(a,false),false);
    assert.equal(E.resolve(a,'not-an-option'),false);
    const actor=T.intervention.actor,at=T.events.length;
    assert.ok(E.resolve(a,opts[0]));assert.ok(E.resolve(b,opts[1]));
    assert.equal(E.resolve(b,opts[1]),false,'cannot resolve twice');
    const replay=E.restore(json(b));E.next(a);E.next(b);E.replay(replay,['n']);
    assert.deepEqual(json(replay.events),json(b.events),'accepted branch survives save/reload');
    assert.deepEqual(json(replay.people),json(b.people));
    const ae=a.events.slice(at),be=b.events.slice(at);
    if(id==='tag_partner_rescue'){
     assert.ok(!ae.some(e=>e.id==='partner_save'&&e.saver===actor));
     assert.ok(be.some(e=>e.id==='partner_save'&&e.saver===actor));
     assert.equal(b.people[actor].saves,(a.people[actor].saves||0)+1);
     assert.equal(b.people[actor].stamina,a.people[actor].stamina-3);
    }else if(id==='tag_apron_interference'){
     assert.ok(!ae.some(e=>e.id==='illegal_interference'&&e.by===actor));
     assert.ok(be.some(e=>e.id==='illegal_interference'&&e.by===actor));
     assert.equal(b.people[actor].cheapShots,(a.people[actor].cheapShots||0)+1);
    }else{
     assert.ok(ae.some(e=>e.id==='illegal_interference'&&e.by===actor));
     assert.ok(be.some(e=>['illegal_interference','tag_interference_prevented'].includes(e.id)&&e.by===actor));
    }
    found.add(id);
   }
   assert.ok(E.resolve(T,opts?opts[1]:T.M.decision.options[0].id));
  }
  assert.ok(T.done,'real intervention bout completed');
 }
 assert.equal(found.size,3,'all three genuine decision types exercised: '+[...found]);
 console.log('P12C GENUINE INTERVENTIONS '+JSON.stringify([...found]));
}
