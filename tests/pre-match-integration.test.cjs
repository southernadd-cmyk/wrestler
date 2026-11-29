'use strict';
// End-to-end contract: backstage choice -> signed sheet -> real match graph -> report.
// Run: node tests/pre-match-integration.test.cjs
const assert=require('node:assert/strict'),vm=require('node:vm');
const {script}=require('./_source.cjs');
const cut=script.indexOf('/* THE OFFICE — interface v3');
assert.ok(cut>0,'browser bundle present');
const root={addEventListener(){}};
vm.runInNewContext(script.slice(0,cut),{window:root,Date,Math,JSON,console});
const {OfficeData:D,OfficeMatch:E,OfficeRoom:Room,OfficeSheets:Sheets}=root;
const G=E.GRAPH;
const plans=['technical','brawl','story','spots','safe'],durations=[8,12,18];
const worker=D.TALENT.find(w=>w.style==='Spectacle'),opponent=D.FOES[0],promoter=D.PROMOS[0];
assert.ok(worker&&opponent&&promoter);

function signed(plan,minutes,finish='win_clean',id='prematch-'+plan+'-'+minutes){
 const c={id,wid:worker.id,rid:opponent.id,pid:promoter.id,slot:'main',
  finish,minutes,eventAbs:25,feudHeat:12};
 const st=Room.begin(c,worker,opponent,promoter);
 // Isolate the signed running order: randomly drawn room incidents can change
 // minutes, safety limits or the booked focus and are tested separately.
 st.queue=[];
 Room.act(st,'plan_'+plan);
 for(let i=0;st.stage!=='done'&&i<20;i++){
  const view=Room.view(st);
  const choice=st.stage==='board'?'board_ok':view.options[0]?.id;
  assert.ok(choice,'backstage conversation should always offer a choice');
  Room.act(st,choice);
 }
 assert.equal(st.stage,'done');
 assert.equal(st.sheet.game,plan);
 assert.equal(st.sheet.minutes,minutes);
 assert.equal(st.sheet.finish,finish);
 assert.ok(st.sheet.signed);
 return {c,sheet:st.sheet};
}
function create(data,seed=12001){
 return E.create({w:{...worker,fatigue:5,flags:{}},f:opponent,p:promoter,
  slot:'main',minutes:data.sheet.minutes,finish:data.c.finish,feudHeat:12,
  plan:{game:data.sheet.game,leash:data.sheet.leash||'script',talk:data.sheet.talk||'calm'},
  preparation:{},flags:{},seed,promo:data.promo,sheet:JSON.parse(JSON.stringify(data.sheet))});
}
function play(m){
 for(let i=0;i<9000&&!m.done;i++){
  if(m.decision&&!m.queue.length)E.resolve(m,m.decision.options[0].id);
  E.next(m);
 }
 assert.ok(m.done,'a signed, simulated match must finish');
 return m;
}

// The manager picks the method before called spots; rerouting must not erase
// their own spots, and older stored meetings can still use the legacy finish step.
{
 const booking={id:'finish-first-screen',wid:worker.id,rid:opponent.id,pid:promoter.id,
  finish:'win_clean',slot:'main',minutes:12,eventAbs:31,feudHeat:20};
 const st=Room.begin(booking,worker,opponent,promoter);
 st.queue=[];
 Room.act(st,'plan_story');
 let view=Room.view(st);
 assert.equal(st.stage,'board','finishing method and spots are planned together');
 assert.ok(st.board.finish?.route,'Dennis pencils in a concrete finish before called spots');
 assert.equal(view.finishes.filter(x=>x.selected).length,1,'one visible finish is selected');
 assert.ok(view.finishes.length>=2,'the manager has a meaningful finish choice');
 assert.equal(view.finishPlan.route,st.board.finish.route);
 assert.ok(view.board.length===4&&view.board.every(row=>row.cards.some(x=>x.selected)));
 const chosen=Room.options(st).find(o=>o.slot==='opening'&&!o.selected);
 assert.ok(chosen,'there is a real opening spot to change');
 Room.act(st,chosen.id);
 const manual=st.board.opening.action;
 assert.equal(st.board.opening.chosen,true,'the manual spot is marked distinct from Dennis’s pencil');
 const finish=Room.options(st).find(o=>o.route&&o.route!==st.board.finish.route);
 assert.ok(finish,'another eligible way to deliver the same booked outcome exists');
 Room.act(st,finish.id);
 assert.equal(st.board.finish.route,finish.route);
 assert.equal(st.board.opening.action,manual,'changing finish preserves the manager’s called spot');
 assert.equal(Room.view(st).finishes.filter(x=>x.selected).length,1);
 assert.equal(Room.view(st).finishPlan.route,finish.route);
 Room.act(st,'board_ok');
 assert.equal(st.stage,'review','a complete modern sheet reviews the finish after incidents without asking to choose it twice');
 Room.act(st,'review_ok');
 assert.equal(st.stage,'curtain');
 Room.act(st,Room.options(st)[0].id);
 assert.equal(st.sheet.finishRoute,finish.route,'the selected method survives into the signed sheet');
 assert.equal(st.sheet.nodes.at(-1).route,finish.route);
 assert.equal(st.sheet.nodes.find(n=>n.id==='opening')?.actions[0],manual);

 const old=Room.begin({...booking,id:'old-saved-board'},worker,opponent,promoter);
 old.queue=[];Room.act(old,'plan_story');
 delete old.board.finish; // a saved game from before finish-first planning
 Room.act(old,'board_ok');
 assert.equal(old.stage,'finish','old saved board uses the existing separate finish step');
 Room.act(old,Room.options(old)[0].id);
 assert.equal(old.stage,'review','legacy finish selection also reaches the final review');
 Room.act(old,'review_ok');
 assert.equal(old.stage,'curtain');
 Room.act(old,Room.options(old)[0].id);
 assert.ok(old.sheet.finishRoute,'old saved plans still sign a real route');

 const focus=Room.begin({...booking,id:'focus-guide'},worker,opponent,promoter);
 Room.act(focus,'plan_technical');focus.board.finish={route:'limb_finish',by:'agent',label:'Work the limb all night, then finish'};
 const guide=Room.view(focus).finishPlan;
 assert.match(guide.requirement,/focused damage on the opponent worth at least four/i);
 assert.match(guide.summary,/in-ring|called spot/i,
  'the planning readout does not promise artificial focused damage');
 assert.equal(guide.kind,'conditional');
}

// All five plans, short/mid/long clocks, cooperative/unhappy workers, matched seeds.
// The physical engine must remain authoritative even when the sheet differs.
let bouts=0;
const paths=new Set();
for(const plan of plans)for(const minutes of durations)for(const consent of [42,90])
 for(const seed of [32011,33019]){
  const data=signed(plan,minutes,'win_clean','grid-'+plan+'-'+minutes);
  data.sheet.workerConsent=data.sheet.opponentConsent=consent;
  const m=play(create(data,seed));
  const rep=Sheets.report(m);
  assert.equal(m.planId,plan);
  assert.equal(m.len>=minutes*60||m.shortened,true,'match clock may shorten only on intervention');
  assert.equal(rep.total,rep.achieved+rep.adapted+rep.missed);
  assert.equal(m.graph.outcome.id,data.c.finish,'booked result remains authoritative');
  assert.equal(rep.room.performed,m.finishRoute,'performed route is exposed to the sheet');
  assert.ok(!m.sheet.ledger.some(e=>e.action==='special_spot'),
   'a generic scripted attempt must not masquerade as a move');
  paths.add(m.graph.events.map(e=>e.id).join(','));
  bouts++;
 }
assert.ok(paths.size>5,'real action paths respond to backstage match plans');

// A negotiated finish is not permission to narrate an unearned top-rope finish.
// This force-finishes a physically exhausted flyer without changing the booking.
{
 const data=signed('spots',12);
 data.sheet.finishRoute='top_rope';
 const m=create(data,9917);
 m.stage='finish';m.t=Math.floor(m.len*.97);m.wSt=2;m.fSt=82;
 play(m);
 assert.equal(m.graph.outcome.id,'win_clean');
 assert.notEqual(m.finishRoute,'top_rope');
 assert.equal(m.finishRouteFallbackFrom,'top_rope');
 assert.equal(m.sheet.performedFinishRoute,m.finishRoute);
 const b=m.sheet.nodes.find(b=>b.id==='finish');
 assert.equal(b.status,'adapted');
 assert.match(b.why,/agreed.*finish/i);
}

// The road agent's explicit forbidden actions are hard legality rules.
// This does not make a promoter's optional note into an absolute rule.
{
 const data=signed('brawl',12);
 data.sheet.limits={ban:[],banIds:[]};
 const m=create(data,16042);
 m.stage='live';m.t=Math.floor(m.len*.7);m.wSt=m.fSt=100;
 m.story.position='standing';m.story.control='w';m.story.down=null;
 const move=Object.keys(G.A).find(id=>{
  const n=G.A[id];return n.family&&!n.counterOf&&!n.blockOf&&G.isValid(m,id);
 });
 assert.ok(move,'an ordinary eligible action exists');
 m.o.sheet.limits.banIds=[move];
 assert.equal(G.isValid(m,move),false,'the exact banned move cannot be chosen');
 m.o.sheet.limits.banIds=[];
 m.o.sheet.limits.ban=[G.A[move].family];
 assert.equal(G.isValid(m,move),false,'a banned offensive family cannot be chosen');
}

// One attempted high spot yields exactly one named landing, or no credited
// landing on a botch. It never creates a second generic sheet ledger event.
for(const {risk,expected} of [{risk:0,expected:'landed'},{risk:100,expected:'botched'}]){
 const data=signed('spots',12,'win_clean','spot-'+expected);
 const payoff=data.sheet.nodes.find(n=>n.id==='payoff');
 assert.ok(payoff,'big-spot beat exists');
 payoff.actions=['special_spot'];payoff.backup=[];payoff.owner='w';
 payoff.window=[.6,.99];payoff.impossible=false;
 for(const b of data.sheet.nodes)if(b.id!=='payoff'&&b.id!=='finish')b.status='achieved';
 const m=create(data,risk?9012:9001);
 m.stage='live';m.t=Math.ceil(m.len*.82);m.wSt=m.fSt=100;
 m.story.position='standing';m.story.control='w';m.story.down=null;
 m.listen=1000;m.riskMul=risk;
 assert.equal(E.call(m,'big'),true);
 const attempt=m.graph.scriptedSpotAttempts?.at(-1);
 assert.ok(attempt,'a named scripted move was attempted');
 assert.equal(attempt.outcome,expected);
 assert.ok(!m.sheet.ledger.some(e=>e.action==='special_spot'));
 const actual=m.sheet.nodes.find(n=>n.id==='payoff');
 if(expected==='landed'){
  const events=m.graph.events.filter(e=>e.scriptedSpot);
  assert.equal(events.length,1);
  assert.equal(actual.status,'achieved');
  assert.equal(actual.actual,attempt.id);
  assert.equal(m.sheet.ledger.filter(e=>e.action===attempt.id).length,1,
   'one named landing must produce one canonical sheet event');
 }else{
  assert.equal(actual.status,'pending','a botch cannot fulfil an agreed highlight');
  assert.equal(m.graph.events.filter(e=>e.scriptedSpot).length,0);
 }
}
console.log('PASS pre-match integration: '+bouts+' matched generated-sheet bouts across five plans, three durations, two consent tiers and two seeds; legal finishes, real scripted spot evidence, hard restrictions and causal reports');


// Signed finish integration: static viability is checked at selection time;
// once signed, a finish can favour relevant LEGAL setup, but not invent it.
{
 const mk=(w,f,finish,heat=0)=>Room.begin({
  id:'finish-eligibility-'+w.id+'-'+f.id+'-'+finish+'-'+heat,
  wid:w.id,rid:f.id,pid:promoter.id,finish,slot:'main',minutes:12,
  eventAbs:1,feudHeat:heat
 },w,f,promoter);
 const candidate=D.FOES.find(f=>!['Brawl','Story'].includes(f.style));
 const calm=D.TALENT.find(w=>w.ego<65);
 const scrupulous=D.TALENT.find(w=>w.pro>=78);
 assert.ok(candidate&&calm&&scrupulous,'static eligibility fixture wrestlers exist');
 const pitched=st=>Room.pitches(st,'finish').map(c=>c.route);
 assert.ok(!pitched(mk(worker,opponent,'win_dirty',0)).includes('referee_bump'),
  'referee bump cannot be agreed without the required existing feud heat');
 assert.ok(!pitched(mk(worker,candidate,'win_dq',50)).includes('dq_low_blow_f'),
  'opponent cannot pitch an illegal low-blow disqualification for their style');
 assert.ok(!pitched(mk(worker,opponent,'win_dq',0)).includes('dq_ref_shove_f'),
  'opponent cannot pitch a referee shove without sufficient feud heat');
 assert.ok(!pitched(mk(calm,opponent,'lose_dq',50)).includes('dq_ref_shove_w'),
  'non-defiant worker cannot pitch referee-shove disqualification');
 const incident=mk(scrupulous,opponent,'win_dirty',0);
 incident.queue=['scruples'];Room.act(incident,'plan_story');Room.act(incident,'board_ok');
 assert.equal(incident.stage,'scene');
 Room.act(incident,'accident');
 assert.equal(incident.lockRoute,'feet_on_ropes',
  'forced backstage finish must have a legal no-heat alternative');
 // A real focused legal action is more likely before the requisite damage is earned.
 const data=signed('technical',12);
 const sample=create(data,12097);
 const focus=Object.values(G.A).find(n=>n.focus>0&&!n.reverse&&
  (!n.part||n.part===G.PART_OF[sample.graph.targets.f]));
 assert.ok(focus,'at least one limb-focused attack is in the real graph');
 sample.stage='live';sample.t=sample.len*.55;sample.story.control='w';
 sample.o.sheet.finishRoute='finisher';
 const neutral=Room.bias(sample,focus.id);
 sample.o.sheet.finishRoute='limb_finish';
 assert.ok(Room.bias(sample,focus.id)>neutral,
  'the signed limb finish favours actual focused offence, not narrative-only damage');
 sample.graph.damage.f=4;
 assert.equal(Room.bias(sample,focus.id),neutral,
  'preparation assistance stops when enough real damage has landed');
 const reverse=Object.values(G.A).find(n=>n.reverse);
 assert.ok(reverse,'a real reversal exists');
 sample.graph.events=[];sample.story.control='f';sample.o.sheet.finishRoute='reversal_finisher';
 const before=Room.bias(sample,reverse.id);
 sample.graph.events=[1,2,3].map(i=>({id:'counter_'+i,reverse:true,preControl:'f'}));
 assert.ok(before>Room.bias(sample,reverse.id),
  'a planned reversal finish prefers genuine counters only while unearned');
 sample.o.sheet.finishRoute='finisher';
 const unchanged=Room.bias(sample,reverse.id);
 sample.o.sheet.finishRoute='reversal_finisher';sample.story.control='w';
 assert.equal(Room.bias(sample,reverse.id),unchanged,
  'the finish plan never boosts reversals by the wrong performer');
}


// The finish-first board survives a genuine backstage incident. Afterward the
// user can revise called spots without replaying scenes or stacking mood effects.
{
 const c={id:'post-scene-review',wid:worker.id,rid:opponent.id,pid:promoter.id,
  slot:'main',finish:'win_clean',minutes:12,eventAbs:39,feudHeat:5};
 const st=Room.begin(c,worker,opponent,promoter);
 st.queue=['time_cut'];
 Room.act(st,'plan_story');
 assert.equal(st.stage,'board');
 const first=Room.view(st);
 assert.ok(first.finishes.length>=1&&first.finishes.some(f=>f.selected),
  'finish-first planner starts with a selected, viable route');
 assert.ok(first.finishPlan?.route,'the finish readout is visible alongside called spots');
 const available=first.finishes.find(x=>!x.selected);
 if(available){
  Room.act(st,available.id);
  assert.equal(Room.view(st).finishPlan.route,available.route,
   'changing the finish immediately updates the setup assessment');
 }
 Room.act(st,'board_ok');
 assert.equal(st.stage,'scene');
 Room.act(st,'cut');
 assert.equal(st.stage,'review','backstage incidents lead to a final review');
 const view=Room.view(st);
 assert.equal(view.review.length,4);
 assert.ok(view.finishPlan?.label&&view.options[0].id==='review_ok');
 assert.equal(st.fx.minutes,-3);
 const oldCount=st.decided.filter(x=>x.stage==='scene').length;
 const oldMoods={...st.mood},oldBoard={...st.boardMood};
 const oldQueue=st.queue.join(',');
 const saved=JSON.parse(JSON.stringify(st));
 Room.act(st,'review_edit');
 assert.equal(st.stage,'board');
 const swap=Room.options(st).find(x=>x.slot==='opening'&&!x.selected);
 assert.ok(swap,'a different real called spot can be chosen');
 Room.act(st,swap.id);
 Room.act(st,'board_ok');
 assert.equal(st.stage,'review','revisions return to review, not to the incident deck');
 assert.equal(st.fx.minutes,-3,'the backstage time cut is not applied again');
 assert.equal(st.queue.join(','),oldQueue);
 assert.equal(st.decided.filter(x=>x.stage==='scene').length,oldCount);
 assert.equal(st.mood.w,oldMoods.w-oldBoard.w+st.boardMood.w,
  'review replaces, not repeats, the agreed running-order mood effect (worker)');
 assert.equal(st.mood.f,oldMoods.f-oldBoard.f+st.boardMood.f,
  'review replaces, not repeats, the agreed running-order mood effect (opponent)');
 assert.equal(st.board.opening.label,swap.label,'the new called spot is actually selected');
 const second=JSON.parse(JSON.stringify(saved));
 for(const state of [st,second]){
  if(state.stage==='review'&&state===second){
   Room.act(state,'review_edit');Room.act(state,swap.id);Room.act(state,'board_ok');
  }
  Room.act(state,'review_ok');
  assert.equal(state.stage,'curtain');
  Room.act(state,'talk_none');
  assert.equal(state.stage,'done');
  assert.equal(state.sheet.minutes,9);
  assert.equal(state.sheet.finishRoute,st.board.finish.route);
  assert.ok(state.sheet.finishPreparation?.label);
 }
 assert.equal(JSON.stringify(second.sheet),JSON.stringify(st.sheet),
  'saved final review resumes to the same signed sheet');
}

// A negotiated finish can be locked after the initial pencil layout. Revising
// called spots may not silently replace that locked agreement.
{
 const pro=D.TALENT.find(w=>w.pro>=78);
 assert.ok(pro);
 const c={id:'locked-review',wid:pro.id,rid:opponent.id,pid:promoter.id,
  slot:'main',finish:'win_dirty',minutes:12,eventAbs:19,feudHeat:0};
 const st=Room.begin(c,pro,opponent,promoter);
 st.queue=['scruples'];
 Room.act(st,'plan_story');Room.act(st,'board_ok');
 assert.equal(st.stage,'scene');
 Room.act(st,'accident');
 assert.equal(st.stage,'review');
 assert.equal(st.lockRoute,'feet_on_ropes');
 assert.equal(Room.view(st).finishPlan.route,'feet_on_ropes');
 Room.act(st,'review_edit');
 assert.equal(Room.options(st).filter(o=>o.route).length,0,
  'a backstage-locked finishing method cannot be replaced through revision');
 Room.act(st,'board_ok');Room.act(st,'review_ok');
 Room.act(st,'talk_none');
 assert.equal(st.sheet.finishRoute,'feet_on_ropes');
}


// A signed Outlasted finish is honestly explained at each match length.
// The guide communicates feasibility; it does not lower the bell-time gates.
{
 const make=minutes=>{
  const st=Room.begin({id:'outlasting-guide-'+minutes,wid:worker.id,rid:opponent.id,pid:promoter.id,
   slot:'main',finish:'win_clean',minutes,eventAbs:minutes,feudHeat:30},
   worker,opponent,promoter);
  Room.act(st,'plan_story');
  st.board.finish={route:'outlasted',label:'Outlast them',by:'agent',owner:'either'};
  return Room.view(st).finishPlan;
 };
 const short=make(8),medium=make(12),long=make(18);
 assert.ok(short&&medium&&long,'an Outlasted route has an explicit feasibility guide');
 assert.match(short.summary,/very unlikely|short match/i);
 assert.match(medium.summary,/risky/i);
 assert.match(long.summary,/both wrestlers/i);
 for(const note of [short,medium,long]){
  assert.match(note.requirement,/loser needs stamina below 30/i);
  assert.match(note.summary,/guarantee|must|required|often/i);
 }
}

// Signed lighting cues are emitted by the production engine.
{
 const baseline=signed('story',8,'win_clean','lighting-baseline');
 for(const [power,expected] of [['on',['dim','normal','dim','normal']],['torches',['torch','normal']],['short',[]]]){
  const data=JSON.parse(JSON.stringify(baseline));data.sheet.flags={...data.sheet.flags,arenaPower:power};
  if(power==='short')data.sheet.minutes=6;
  const m=play(create(data,12171));
  assert.deepEqual(Array.from(m.log.filter(l=>l.lightingCue),l=>l.lightingCue),expected);
  if(power==='short')assert.ok(m.log.some(l=>l.text.includes('shortened the layout')));
 }
 const data=JSON.parse(JSON.stringify(baseline));data.sheet.entrance=[worker.short+' emerges through a wall of smoke. It looks tremendous.'];
 const m=play(create(data,12171));
 assert.deepEqual(Array.from(m.log.filter(l=>l.lightingCue),l=>l.lightingCue),['smoke','normal']);
}

// Equipment and referee cues originate in signed room outcomes, before the bell.
{
 const data=signed('story',8,'win_clean','equipment-baseline');
 const base=JSON.parse(JSON.stringify(data));
 data.sheet.flags={...data.sheet.flags,softCorner:'collapse',topRope:'failed',ringBell:'broken_pan',ringRef:'confused'};
 const m=play(create(data,12171)),normal=play(create(base,12171));
 assert.deepEqual(Array.from(m.log.filter(l=>l.ringCue),l=>l.ringCue.kind+':'+l.ringCue.state),['corner:collapse','corner:fixed','rope:failed','ref:confused']);
 assert.ok(m.log.findIndex(l=>l.ringCue?.state==='fixed')<m.log.findIndex(l=>l.kind==='bell'));
 assert.ok(m.log.filter(l=>l.kind==='bell').every(l=>l.bellCue==='broken_pan'));
 assert.match(m.log.find(l=>l.kind==='bell').text,/handle comes off/);
 assert.equal(m.final.outcome,normal.final.outcome);
 assert.equal(m.final.finishRoute,normal.final.finishRoute);
 assert.deepEqual(m.graph.events,normal.graph.events);
}

// Audience choices are staged at the intended moment and never change the
// graph tape or booked winner. Old saves do not reroll Nan's gamble.
{
 const baseline=signed('story',8,'win_clean','audience-baseline'),normal=play(create(baseline,12171));
 for(const [family,beat] of [['wave','family_wave'],['focus','show_sign'],['nan_tap','nan_tap'],['nan_heckle','nan_heckle']]){
  const data=JSON.parse(JSON.stringify(baseline));data.sheet.flags={...data.sheet.flags,crowdFamily:family,crowdFilming:'stop',crowdHeckler:'ignore'};
  const m=play(create(data,12171)),bell=m.log.findIndex(l=>l.kind==='bell');
  const find=(role,b)=>m.log.findIndex(l=>l.crowdIncident?.role===role&&l.crowdIncident?.beat===b);
  assert.ok(find('nan',beat)>=0&&find('nan',beat)<bell);
  assert.ok(find('filmer','phone_off')<bell&&find('filmer','phone_second')>bell);
  assert.ok(find('heckler','heckle_only')>bell);
  assert.deepEqual(m.graph.events,normal.graph.events);
  assert.equal(m.final.finishRoute,normal.final.finishRoute);
 }
}

// Gear presentation is match-local; a reported knock is not a new career injury.
{
 const baseline=signed('story',8,'win_clean','gear-baseline');
 const data=JSON.parse(JSON.stringify(baseline));data.sheet.flags={...data.sheet.flags,gearChoice:'tracksuit',gearContrast:'tape',knockChoice:'strap',knockPart:'left knee'};
 const m=create(data,12171);
 assert.equal(m.gearPlan.gear,'tracksuit');
 assert.equal(m.gearPlan.contrast,'tape');
 assert.equal(m.gearPlan.part,'left knee');
 assert.equal(m.injury,0);
 const complete=play(m);
 assert.ok(complete.log.some(l=>l.text.includes('strapped up tonight')));
 const safe=JSON.parse(JSON.stringify(baseline));safe.sheet.flags={...safe.sheet.flags,knockChoice:'around',knockPart:'shoulder'};
 const cautious=play(create(safe,12171));
 assert.ok(cautious.log.some(l=>l.text.includes('agreed to work around it')));
 assert.notEqual(cautious.final.finishRoute,'top_rope');
 const selling=JSON.parse(JSON.stringify(baseline));selling.sheet.flags={...selling.sheet.flags,knockChoice:'sell',knockPart:'left knee'};
 const planned=create(selling,12171);
 assert.equal(planned.graph.targets.w,'left knee');
}

// Entrance objects follow the already-resolved story and do not modify match RNG.
{
 const baseline=signed('story',8,'win_clean','entrance-props-baseline'),normal=play(create(baseline,12171));
 for(const [side,kind,ok,persist,line] of [
  ['w','dog',true,true,worker.short+' walks out with a huge, calm dog called Hammer, who sits at ringside and stares at the opponent all match without blinking.'],
  ['w','dog',false,false,worker.short+' walks out with Hammer the dog. Hammer finds the raffle table.'],
  ['f','clay_belt',false,false,opponent.short+' is walked out by the pottery class. The clay belt snaps in half on the ring steps.'],
  ['w','badger',false,true,worker.short+' comes out as the leisure centre badger and tries to whip the head off. It is stuck.'],
  ['w','timer',true,true,worker.short+' sets a big sand timer on the apron.']
 ]){
  const data=JSON.parse(JSON.stringify(baseline));data.sheet.flags={...data.sheet.flags,entranceStunt:{side,ok,line}};data.sheet.entrance=[line];
  const m=play(create(data,12171));
  assert.equal(m.entranceProps[side].kind,kind);
  assert.equal(m.entranceProps[side].ok,ok);
  assert.equal(m.entranceProps[side].persist,persist);
  assert.deepEqual(m.graph.events,normal.graph.events);
  assert.equal(m.final.finishRoute,normal.final.finishRoute);
 }
 const legacy=JSON.parse(JSON.stringify(baseline));legacy.sheet.entrance=[worker.short+' walks out holding a length of chain and does nothing with it.'];
 assert.equal(create(legacy).entranceProps.w.kind,'chain');
}

// Scripted entrance outcomes are staged on the correct side, without new RNG.
{
 const baseline=signed('story',8,'win_clean','scripted-entrance-baseline'),normal=play(create(baseline,12171));
 for(const [side,kind,ok,line] of [
  ['w','rope_descent',true,worker.short+' slides down the PE climbing rope from the balcony and lands in a perfect roll at ringside.'],
  ['f','abseil',false,opponent.short+' gets halfway down the climbing wall and the rope locks.'],
  ['w','encore',false,worker.short+' enters, bows grandly and exits to await an encore. Nobody calls for one.'],
  ['f','diagonal',true,opponent.short+' cuts across the hall at exactly forty-one degrees.'],
  ['w','scooter',false,worker.short+' enters on a mobility scooter. The battery gives out halfway down the aisle.'],
  ['w','stars',true,worker.short+' walks out under a ceiling of colander stars.']
 ]){
  const data=JSON.parse(JSON.stringify(baseline));data.sheet.flags={...data.sheet.flags,entranceStunt:{side,ok,line}};data.sheet.entrance=[line];
  const m=play(create(data,12171));
  assert.equal(m.entranceScripts[side].kind,kind);
  assert.equal(m.entranceScripts[side].ok,ok);
  const cue=m.log.find(l=>l.text.includes(line));
  assert.ok(cue&&cue.text.startsWith(side==='w'?'Here comes '+worker.name+'.':opponent.name+' comes out first.'));
  assert.equal(m.log.filter(l=>l.text.includes(line)).length,1);
  assert.deepEqual(m.graph.events,normal.graph.events);
  assert.equal(m.final.finishRoute,normal.final.finishRoute);
 }
}

// Promo consequences use the recorded attack and actual finish evidence.
{
 const data=signed('story',8,'win_clean','promo-contract-baseline');
 data.promo={format:'ambush',opponentHurt:10,ambush:{attack:'hold',selfHurt:true},hook:'Backstage confrontation.'};
 const m=play(create(data,12171));
 assert.equal(m.promoContract.f,'arm');
 assert.equal(m.promoContract.w,'wrist');
 assert.ok(m.log.some(l=>l.promoCue?.kind==='ambush_sell'&&l.promoCue.side==='f'));
 const mind=JSON.parse(JSON.stringify(data));mind.promo={format:'ambush',ambush:{attack:'stare'},hook:'A warning backstage.'};
 const calm=play(create(mind,12171));
 assert.equal(calm.promoContract.f,null);
 assert.ok(calm.log.some(l=>l.promoCue?.kind==='wary'));
 for(const type of ['win','clean','nocheat','counter','finisher']){
  const vow=JSON.parse(JSON.stringify(data));vow.promo={hook:'A promise to the crowd.',promise:{type}};
  const match=play(create(vow,12171)),verdict=match.log.find(l=>l.promoCue?.kind==='promise_verdict');
  assert.ok(verdict);
  assert.equal(verdict.promoCue.kept,root.OfficeOutcome.promiseVerdict({finish:vow.c.finish},match.final,type));
 }
}

// Legacy choices record permission, not the result of the old seeded rehearsal.
{
 const data=signed('story',8,'win_dirty','legacy-local-lad');
 data.sheet.flags={};data.sheet.decided=[{situation:'local_lad',id:'finish'},{situation:'lad_move',id:'yes'}];
 const m=play(create(data,12171));
 if(m.outcome==='booked')assert.equal(m.crowdIncidents.find(q=>q.role==='local_lad').actual,'point');
 const checkpoint=JSON.parse(JSON.stringify(create(data,12171)));delete checkpoint.promoContract;delete checkpoint.gearPlan;delete checkpoint.ringPlan;delete checkpoint.entranceProps;delete checkpoint.entranceScripts;delete checkpoint.lightingPlan;
 const restored=E.restore(checkpoint);assert.ok(restored.promoContract&&restored.gearPlan&&restored.ringPlan&&restored.entranceProps&&restored.entranceScripts&&restored.lightingPlan);
}
