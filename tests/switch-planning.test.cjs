'use strict';
// Switch catch-up S2: the backstage planning board, spoken. Real rooms from the engine are read
// with the Switch's own helpers, lifted from switch/app.js: each move card says what the move does
// and who performs it, each finishing route says what it needs and why Dennis recommends it, the
// finish preparation is counted, timing windows are given in minutes, the sequence of falls can
// be chosen, and an agreement the engine would refuse is never offered.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {script}=require('./_source.cjs');
const cut=script.indexOf('/* THE OFFICE — interface v3');
const root={addEventListener(){}};
vm.runInNewContext(script.slice(0,cut),{window:root,Date,Math,JSON,console});
const {OfficeData:D,OfficeRoom:Room,OfficeMemory}=root;
const app=fs.readFileSync(path.join(__dirname,'../switch/app.js'),'utf8').replace(/\r\n/g,'\n');
function lift(name){
 const at=app.search(new RegExp('^function '+name+'\\(','m'));assert.ok(at>=0,'switch/app.js defines '+name);
 let i=app.indexOf('){',at)+1,d=0;for(;i<app.length;i++){if(app[i]==='{')d++;else if(app[i]==='}'&&--d===0)break;}
 return app.slice(at,i+1);
}
const names=['routeNeeds','finishHint','moveFacts','preparationText','finishDescription','finishStatus','finishBlocked','roomMinutes','windowText','professionalText','roomReview'];
const sw={};
vm.runInNewContext(names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n'),{OfficeMemory,out:sw,Math,Array,Number,String});
const clean=t=>assert.ok(!/undefined|NaN|null|\[object|▲|▼/.test(t),'reads cleanly: '+t);

const w=D.TALENT.find(x=>x.style==='Technical'),f=D.FOES[0],p=D.PROMOS[0];
const room=(stip,structure)=>{
 const c={id:'s2-'+(stip||'singles'),wid:w.id,rid:f.id,pid:p.id,slot:'main',finish:'win_clean',minutes:15,eventAbs:100,purse:400,...(stip?{stip}:{})};
 const st=Room.begin(c,w,f,p,structure?{structure,structurePlanning:true,finishLedPlanning:true}:{});
 st.queue=[];Room.act(st,'plan_story');assert.equal(st.stage,'board');return {c,st,v:Room.view(st)};
};

// A structured room: move cards, finishing routes, preparation and timing windows.
{
 const {c,st,v}=room(null,{id:'classic_american',lead:'w'});
 const recommended=v.finishes.find(o=>o.recommended);
 assert.ok(recommended,'Dennis recommends a finish');
 const hint=sw.finishHint(recommended,st);clean(hint);
 assert.ok(hint.includes(recommended.reason),'the recommendation gives its reason: '+hint);
 assert.ok(hint.includes(st.w.short)||/Nothing extra|Focused damage/.test(hint),'what the route needs in the ring: '+hint);
 const prep=sw.preparationText(v);clean(prep);
 assert.match(prep,/^\d+ of \d+ \w[\w ]* planned/,'the preparation count: '+prep);
 assert.equal(sw.finishDescription({finishPlan:{summary:'Earn it in the ring.'},board:[{name:'Opening',current:'Called in the ring.'}]}),'Earn it in the ring. Opening: Called in the ring.');
 assert.doesNotMatch(sw.finishDescription(v),/\.\./);
 const status=sw.finishStatus(v);clean(status);assert.match(status,/^(Needs revision|Must be earned in the ring|No additional finish threshold)\. /);
 const minutes=sw.roomMinutes(st,c);assert.equal(minutes,st.sheet?.minutes||15);
 for(const r of v.board){const t=sw.windowText(r,minutes);assert.match(t,/^minutes \d+ to \d+$/,'every objective has a timing window');}
 let facts=0;
 for(const r of v.board)for(const card of r.cards){
  const lead=r.actor==='w'?st.w.short:r.actor==='f'?st.f.short:null,t=sw.moveFacts(card,lead,v.finishPlan?.preparation?.unit);clean(t);
  if(card.id.endsWith('_open')){assert.equal(t,'','the open card needs no hint');continue;}
  if(card.comparison?.crowd!=null)assert.match(t,/crowd (negative|neutral|low|medium|high)/);
  if(card.comparison?.effort!=null)assert.match(t,/stamina (plus|minus|no change)/);
  if(card.comparison?.part)assert.ok(t.includes(card.comparison.part),'the body part');
  if(card.performer&&card.performer!==lead)assert.ok(t.includes('by '+card.performer),'who performs it');
  if(card.risk)assert.match(t,/high risk/);if(card.impossible)assert.match(t,/will not work/);
  if(card.contribution>0)assert.match(t,/plus \d+ /);
  facts++;
 }
 assert.ok(facts>=8,'named move cards are described ('+facts+')');
 assert.equal(sw.finishBlocked(v,st),false,'a clean board can be agreed');
 // A move the wrestler cannot legally perform blocks the agreement, as the engine does.
 const blockedView={...v,finishPlan:{...v.finishPlan,blocked:1,kind:'warning',summary:'Warning: build sustained pressure contains an impossible or prohibited spot.'}};
 assert.equal(sw.finishBlocked(blockedView,st),true,'a blocked finish is detected');
 assert.match(sw.finishStatus(blockedView),/^Needs revision\. .*Warning/);
 const review=sw.roomReview(v,st);clean(review);assert.ok(review.includes(prep),'the review repeats the preparation');
}
// The impossible card and the arrow tags read as words.
{
 const t=sw.moveFacts({id:'x',performer:'Doyle',comparison:{effort:-2,crowd:-1,part:'Leg / knee',focus:2},risk:true,impossible:true,contribution:1,tags:['Doyle ▲','Stark ▼','Possible counter: a rope break','Dennis’s suggestion']},'Stark','reversals');
 assert.equal(t,'by Doyle · Leg / knee, focused damage plus 2 · stamina plus 2 · crowd negative · plus 1 reversal · high risk · will not work · Doyle likes it · Stark dislikes it · counter: a rope break');
}
// Two out of three falls: the sequence can be planned.
{
 const {v}=room('falls',null);
 assert.ok(v.fallChoices?.length>=5,'fall choices exist for a falls match');
 assert.deepEqual([...new Set(v.fallChoices.map(o=>o.fallGroup))].slice(0,2),['Sequence','First fall']);
}
// Wiring: the screens use the helpers and never offer a refused agreement.
const screenSrc=lift('roomScreen');
assert.match(screenSrc,/section==='falls'/,'the falls screen');
assert.match(screenSrc,/a\('falls','Sequence of falls'/,'reachable from the board');
assert.match(screenSrc,/\.\.\.\(blocked\?\[\]:\[a\('agree'/,'agree is withheld while blocked');
assert.match(screenSrc,/if\(finishBlocked\(v,st\)\)\{show\('Dennis: the running order needs revision'/,'the guided board warns instead of offering a refused agreement');
assert.match(screenSrc,/hint:moveFacts\(o,lead,unit\)/,'move cards are read out');
assert.match(screenSrc,/hint:finishHint\(o,st\)/,'finishing routes are read out');
// The pages stay three choices long: no planning screen builds more than three choices before navigation.
assert.match(screenSrc,/rows\.slice\(i\*3,i\*3\+3\)/);
console.log('PASS Switch planning: move cards, finish preparation and reasons, timing windows, falls and blocked agreements');

 // SW04A: guided defaults respond to the actual team, not roster order or hidden
 // opposition instructions. Review and response menus never sign implicitly.
 {
  const c={id:'tag1',a:'tt-1',b:'tt-2',aName:'Our Pair',bName:'Opponents',aMembers:['a','b'],finish:'win_clean'};
  const workers=[{id:'a',name:'A',fatigue:75,mic:40},{id:'b',name:'B',fatigue:15,mic:80}];
  const P={fixture:c,members:workers,base:{game:'story',leash:'free'},identity:{rhythm:'long'},styles:['quick','normal','long'],games:['story'],winning:true,rival:{starter:'SECRET'}};
  const state={},signed=[],reviews=[];let view,night=0,edits=0,manual=false;
  const D={FINISHES:{win_clean:{name:'Clean win'}},PLANS:{story:{name:'Tell a story'}}};
  const TM={LAYOUTS:{balanced:{name:'Open tag match',description:'Natural exchanges.'}},cleanLayout:()=> 'balanced',objectiveSpecs:()=>[],CALL_WINDOWS:[]};
  const pending={id:'a',key:'fall:a',speaker:'A',line:'I object.',reason:'Consent required.',options:Array.from({length:5},(_,i)=>({id:'opt-'+i,label:'Response '+i}))};
  const TB={planFor:()=>P,meetingReview:(s,id,base,answers)=>{reviews.push({base,answers});return {plan:base,pending:answers.length?[]:[pending],transcript:[],agreements:[]};},signMeeting:(s,id,base,answers)=>{signed.push({base,answers});return {plan:base};}};
  const ctx={out:{},s:()=>state,TB,TM,D,TA:null,G:{W:id=>workers.find(w=>w.id===id)},tagName:id=>workers.find(w=>w.id===id)?.name||id,guided:()=>!manual,desk:()=>{},tagScout:()=>{},tagNight:()=>night++,reportPages:()=>{},paged:()=>edits++,a:(id,label,run,hint)=>({id,label,run,hint}),back:run=>({id:'back',run}),screen:(title,body,options)=>{view={title,body,options};}};
  const names=['tagRecommended','tagFinishRows','tagDraftEdit','tagObjectiveSpecs','tagSuggestedSpots','tagPlanSummary','tagMeeting','tagAgree'];
  vm.runInNewContext(app.match(/^const RHYTHM_WORDS=.*$/m)[0]+'\n'+names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n'),ctx);
  const api=ctx.out,press=id=>view.options.find(o=>o.id===id).run();
  const rec=api.tagRecommended(P);assert.equal(rec.draft.starter,'b');assert.equal(rec.draft.tags,'quick');assert.equal(rec.draft.speaker,'b');assert.equal(rec.draft.finisher,null);assert.equal(rec.draft.leash,undefined);assert.match(rec.reasons.join(' '),/need recovery/);
  workers[0].fatigue=5;assert.equal(api.tagRecommended(P).draft.starter,'a');assert.equal(api.tagRecommended(P).draft.tags,'long');workers[0].fatigue=75;
  api.tagMeeting(c);assert.match(view.title,/Dennis/);assert.doesNotMatch(view.body,/SECRET/);assert.equal(reviews.length,0);assert.equal(signed.length,0);
  press('custom');assert.equal(view.title,'Team meeting');press('roles');assert.equal(edits,1);assert.equal(signed.length,0);
  api.tagMeeting(c);press('agree');assert.match(view.body,/Consent required/);assert.deepEqual(Array.from(view.options,o=>o.id),['opt-0','opt-1','opt-2','next','history','back']);assert.equal(signed.length,0);
  press('next');assert.deepEqual(Array.from(view.options,o=>o.id),['opt-3','opt-4','next','history','back']);press('opt-4');
  assert.match(view.title,/final tag agreement/);assert.equal(signed.length,0);assert.equal(night,0);
  press('sign');assert.equal(signed.length,1);assert.equal(night,1);assert.equal(signed[0].answers[0].option,'opt-4');assert.equal(signed[0].base.voiceTalk,true);assert.equal(signed[0].base.linkedTalk,true);assert.equal(signed[0].base.tacticalTalk,true);
  console.log('PASS SW04A condition-aware recommendation, manual controls, consent pagination and explicit signing');
 }

 // SW04B: use the actual tag engine, not a separate copy of its rule tables.
 {
  const {root:r}=require('./_world.cjs').engine(43,null,{features:{tagTeams:true}});r.OfficeGame.fresh();
  const s=r.OfficeGame.S,TM=r.OfficeTagMatch,T=r.OfficeTagTeams,C=r.OfficeTagCircuit;
  const teams=s.tagTeams.teams.filter(t=>t.status==='active');assert.ok(teams.length>=2);
  const [a,b]=teams,fixture={id:'test',aName:a.name,bName:b.name,aMembers:a.members,bMembers:b.members,finish:'win_clean',minutes:12};
  const P={fixture,members:a.members.map(id=>C.worker(s,id)),rivals:b.members.map(id=>C.worker(s,id)),winning:true};
  const ctx={out:{},TM,tagName:id=>C.worker(s,id)?.name||id};
  const names=['tagFinishRows','tagDraftEdit','tagObjectiveSpecs'];
  vm.runInNewContext(names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n'),ctx);
  const api=ctx.out,base={layout:'isolate',starter:a.members[0],objectiveTarget:b.members[0],finisher:null,finishOpponent:null};
  for(const layout of Object.keys(TM.LAYOUTS)){
   const d={...base,layout},specs=api.tagObjectiveSpecs(P,d);assert.equal(specs.length,3);
   for(const [i,spec] of specs.entries()){
    assert.equal(spec.options.length,2);assert.ok(spec.requires);assert.ok(spec.label);clean(spec.requires);
    const choices=TM.cleanObjectives(layout,null);choices[i]=spec.options[1].value;
    const changed=api.tagObjectiveSpecs(P,{...d,objectives:choices})[i];assert.equal(changed.id,spec.options[1].id);assert.equal(changed.alternate,true);
   }
  }
  const alt=api.tagObjectiveSpecs(P,base)[0].options[1].value;
  const reset=api.tagDraftEdit(P,{...base,objectives:[alt,null,null]},{layout:'balanced'}).draft;
  assert.equal(reset.objectiveTarget,null);assert.deepEqual(Array.from(reset.objectives),[null,null,null]);
  let count=0;
  for(const finisher of a.members)for(const opponent of b.members){
   const d={...base,finisher,finishOpponent:opponent},options=api.tagFinishRows(P,d);
   for(const option of options){assert.ok(option.condition);assert.ok(option.pairs.every(p=>p.w===finisher&&p.f===opponent));count++;}
  }
  assert.ok(count>0,'eligible finish pairings');
  const incompatible=api.tagDraftEdit(P,{...base,finishRoute:'invalid-route'},{finisher:a.members[1]});
  assert.equal(incompatible.draft.finishRoute,null);assert.match(incompatible.note,/cleared/);
  assert.equal(fixture.finish,'win_clean','booked result unchanged');
  assert.match(lift('tagMeeting'),/a\('structure','Layout, objectives and agreed finish'/);
  assert.match(lift('tagFinishPlan'),/tagFinishRows\(P,d\)/);
  assert.match(lift('tagFallPlan'),/OfficeStips\.normalizeFallPlan/);
  console.log('PASS SW04B real tag layouts, alternate objectives, target reset and legal finishing pairings');
 }

 // SW04C: actual repertoire, phase fitting, sequence validation and signed fixture.
 {
  const {root:r}=require('./_world.cjs').engine(43,null,{features:{tagTeams:true}}),G=r.OfficeGame,TB=r.OfficeTagBookings,TM=r.OfficeTagMatch;
  G.fresh();G.S.cash=100000;
  assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
  const t=r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team;
  let offer;for(let i=0;i<10&&!offer;i++){TB.makeOffers(G.S,G.rand,{only:t.id});offer=TB.offers(G.S,t.id)[0];}
  assert.ok(offer);const c=TB.book(G.S,offer.key).booking;while(G.abs()<c.week)G.endWeek();
  const P=TB.planFor(G.S,c.id),ctx={out:{},TM,X:r.OfficeMatch,D:r.OfficeData,tagName:id=>r.OfficeTagCircuit.worker(G.S,id)?.name||id};
  const names=['tagObjectiveSpecs','tagSpotAdvice','tagSuggestedSpots','tagSpotText','tagSequenceText','tagSpotEdit'];
  vm.runInNewContext(names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n'),ctx);
  const api=ctx.out,base={layout:'balanced',game:P.base.game,starter:c.aMembers[0],tags:'normal',finisher:null,speaker:null};
  let total=0;
  for(const layout of Object.keys(TM.LAYOUTS)){
   const d={...base,layout},specs=api.tagObjectiveSpecs(P,d),calls=api.tagSuggestedSpots(P,d);
   assert.equal(calls.length,3);assert.equal(new Set(calls.filter(Boolean)).size,calls.filter(Boolean).length);
   for(let i=0;i<3;i++){
    const recs=api.tagSpotAdvice(P,d,i);assert.ok(recs.length<=3);
    for(const o of recs){assert.ok(TM.optionsForSlot(P.calledOptions,i).some(q=>q.key===o.key));assert.ok(TM.objectiveMoveFit(specs[i],o,P.members,P.rivals).fits);clean(api.tagSpotText(P,d,i,o));total++;}
    if(calls[i])assert.ok(recs.some(o=>o.key===calls[i]));
   }
  }
  assert.ok(total>0);
  const tired={...P,members:P.members.map(w=>({...w,fatigue:75}))};
  for(const layout of Object.keys(TM.LAYOUTS))for(let i=0;i<3;i++)assert.ok(api.tagSpotAdvice(tired,{...base,layout},i).every(o=>!o.actor||!r.OfficeMatch.GRAPH.A[o.move]?.risk),'Dennis does not recommend high-risk solo moves for exhausted wrestlers');
  let chosen=null;
  for(const o of TM.optionsForSlot(P.calledOptions,2).filter(o=>o.actor)){
   const q=TM.sequenceCandidates(P.members,P.rivals,2,o.key)[0];if(q){chosen=q;break;}
  }
  assert.ok(chosen,'real validated linked sequence');
  let d=api.tagSpotEdit(P,base,2,chosen.call,chosen);
  assert.equal(d.calledSpots[2],chosen.call);assert.ok(d.sequences[2]?.eligible);clean(api.tagSequenceText(d.sequences[2]));
  const invalid=api.tagSpotEdit(P,base,2,chosen.call,{...chosen,opponent:c.aMembers[0]});
  assert.equal(invalid.sequences[2],null);
  const cleared=api.tagSpotEdit(P,d,2,null);assert.equal(cleared.calledSpots[2],null);assert.equal(cleared.sequences[2],null);assert.equal(d.calledSpots[2],chosen.call);
  const preview=TB.meetingReview(G.S,c.id,d,[]);assert.ok(!preview.error);assert.ok(preview.plan.sequences[2]?.eligible);assert.equal(c.plan,undefined);
  let answers=[],m=preview;
  while(m.pending.length&&answers.length<12){const o=m.pending[0],option=o.options.find(x=>x.id==='accept'||x.id==='open'||x.id==='drop'||x.id==='decline')||o.options.find(x=>x.id==='insist');assert.ok(option);answers.push({key:o.key,option:option.id});m=TB.meetingReview(G.S,c.id,d,answers);assert.ok(!m.error);}
  assert.equal(m.pending.length,0);
  const signed=TB.signMeeting(G.S,c.id,d,answers);assert.ok(!signed.error);assert.equal(signed.plan.calledSpots[2],chosen.call);assert.ok(signed.plan.sequences[2]?.eligible);
  assert.match(lift('tagMeeting'),/a\('spots','Called spots and linked sequences'/);
  assert.match(lift('tagSpotPhase'),/TM\.objectiveMoveFit/);assert.match(lift('tagSequencePlan'),/TM\.sequenceCandidates/);
  console.log('PASS SW04C real repertoire recommendations, sequence validation, clearing and signing');
 }

// The delegation allowlist must match real current engine choices, not labels.
{
 const ctx={};vm.runInNewContext(lift('routineChoice')+'\nthis.pick=routineChoice;',ctx);
 for(const [situation,id] of [['music','hum'],['bell','shout'],['family','wave']]){
  const {st}=room(null,null);st.stage='scene';st.queue=[situation];st.at=0;
  const v=Room.view(st);assert.equal(ctx.pick(v),id,situation+' real engine option');
  Room.act(st,id);assert.ok(st.decided.some(d=>d.id===id&&d.situation===situation));
  assert.equal(ctx.pick({...v,stage:'review'}),null);
  assert.equal(ctx.pick({...v,options:[]}),null);
  assert.equal(ctx.pick({...v,situation:'injury'}),null);
 }
 assert.match(screenSrc,/guided\(\)&&routineDelegation\(\)&&!planning\.fullRoom/);
 console.log('PASS routine delegation allowlist and actual room actions');
}
