'use strict';
// Switch catch-up S1: the Switch match night says what the desktop panel shows. A real structured
// bout is played through the engine and the Switch's own status and full-time report functions
// read it: the clock against the match length, the phase, the live rating, a queued big spot,
// progress on the agreed structure, and at full time the statistics, the structure assessment,
// the sequence debrief and every called move against what was performed.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {script}=require('./_source.cjs');
const cut=script.indexOf('/* THE OFFICE — interface v3');
const root={addEventListener(){}};
vm.runInNewContext(script.slice(0,cut),{window:root,Date,Math,JSON,console});
const {OfficeData:D,OfficeMatch:E,OfficeSheets:S,OfficeRoom:Room}=root;
const app=fs.readFileSync(path.join(__dirname,'../switch/app.js'),'utf8').replace(/\r\n/g,'\n');

// The Switch functions under test, lifted from app.js as written.
function lift(name){
 const at=app.search(new RegExp('^(function '+name+'\\(|const '+name+'=)','m'));
 assert.ok(at>=0,'switch/app.js defines '+name);
 let i=app.indexOf('{',at),depth=0;
 for(;i<app.length;i++){if(app[i]==='{')depth++;else if(app[i]==='}'&&--depth===0)break;}
 return app.slice(at,i+1)+(app.startsWith('const',at)?';':'');
}
const names=['PHASE_NAME','livePhase','liveRating','bigSpotText','layoutProgress','nextObjective','clockText','ringsideCallsText','matchStatus','ringStatus','momentumText','ratingText','ringsideCallReport','currentReportStats','fullTimeReport','archivedObjectiveLines'];
const sw={};
vm.runInNewContext(names.map(lift).join('\n')+'\n'+names.filter(n=>n!=='PHASE_NAME').map(n=>'out.'+n+'='+n+';').join('\n'),{X:E,OfficeSheets:S,out:sw,Math,Number,String,Array});

const clone=v=>JSON.parse(JSON.stringify(v));
const w=D.TALENT.find(x=>x.style==='Spectacle'),f=D.FOES[0],p=D.PROMOS[0];
const structure=S.STRUCTURES.catalogue()[0].id;
const c={id:'s1-switch',wid:w.id,rid:f.id,pid:p.id,slot:'main',finish:'win_clean',minutes:12,eventAbs:100,purse:400};
const st=Room.begin(c,w,f,p,{structure:{id:structure,lead:'w'},structurePlanning:true});
st.queue=[];Room.act(st,'plan_story');Room.act(st,'board_ok');Room.act(st,'review_ok');Room.act(st,'talk_none');
assert.equal(st.stage,'done');
const M=E.create({w:{...w,fatigue:5,flags:{}},f,p,slot:'main',minutes:st.sheet.minutes,finish:c.finish,feudHeat:25,
 plan:{game:st.sheet.game,leash:'script',talk:'none'},seed:9101,preparation:{},flags:{},sheet:clone(st.sheet),structureExecution:true});
const take=()=>{if(M.decision&&!M.queue.length)E.resolve(M,M.decision.options[0].id);return E.next(M);};

// Live: part-way through the bout.
for(let n=0;n<9000&&!M.done&&M.t<M.len*.4;n++)take();
assert.ok(!M.done&&M.stage==='live','the bout is live');
const live=sw.ringStatus(M);
assert.ok(live.startsWith(E.fmt(M.t)+' of '+E.fmt(M.len)),'the clock is read against the match length: '+live);
assert.ok(live.includes(sw.livePhase(M)),'the phase is read');
assert.ok(sw.livePhase(M)!=='In progress','a structured bout names its dramatic phase: '+sw.livePhase(M));
assert.ok(M.qN>0&&live.includes('Running at '),'the live rating is read once the bout has been rated: '+live);
assert.ok(!live.includes('Big spot queued'),'no big spot is announced before one is called');
M.bigSpotRequest={expires:M.t+90};
assert.ok(sw.ringStatus(M).includes('Big spot queued: the wrestlers are looking for a legal opening'),'a queued big spot is spoken');
delete M.bigSpotRequest;
const full=sw.matchStatus(M);
assert.match(full,/Agreed structure: \d+ of \d+ objectives witnessed\./,'the read-out gives progress on the agreed structure');
assert.match(full,/(Due now|Next on the plan): .+ for .+(called move|called in the ring)/,'and the next objective: '+full);

// Full time: the report saved with the result.
for(let n=0;n<9000&&!M.done;n++)take();
assert.ok(M.done&&M.final,'the bout finishes');
assert.match(live,/Calls left \d+/,'live instructions retain their count');
assert.doesNotMatch(sw.ringStatus(M),/Calls left/,'final status and speech do not offer spent/unused calls');
assert.equal(sw.ringsideCallsText({...M,stage:'finish',done:false}), '','no live instruction budget during the finish');
assert.equal(sw.clockText({t:516,len:480},' / '),'08:36 / 08:00 (overrun)','real elapsed clock not clamped or concealed');
assert.equal(sw.clockText({t:60,len:480},' / '),'01:00 / 08:00');
const report=sw.fullTimeReport(M,{...M.final},E.structureReport(M));
const stats=report.stats.join('\n'),plan=report.plan.join('\n');
assert.match(stats,/Crowd at the bell: \d+\. Loudest: \d+\./);
assert.match(stats,/Big spots landed: \d+ of \d+\. Near falls: \d+\./);
assert.match(stats,/Layout followed: \d+ of \d+ objectives\. No ringside calls used\. 3 unused\./);
assert.match(stats,/Plan adherence: /);assert.match(stats,/Structural coherence: \d+ of \d+ witnessed/);assert.match(stats,/Execution quality: /);
assert.equal(sw.ringsideCallReport(2,1,1),'Ringside calls accepted: 1 of 2 used. 1 unused.');
assert.equal(sw.ringsideCallReport(0,0,3),'No ringside calls used. 3 unused.');
assert.equal(sw.ringsideCallReport(2,0,undefined),'Ringside calls accepted: 2 of 2 used.');
assert.equal(sw.currentReportStats(['Layout followed: 2 of 4 objectives. Calls heard: 0 of 0.'])[0],'Layout followed: 2 of 4 objectives. No ringside calls used.');
assert.equal(sw.currentReportStats(['Calls heard: 1 of 2.'])[0],'Ringside calls accepted: 1 of 2 used.');
const objectives=E.structureReport(M).objectives;
const archived=JSON.parse(JSON.stringify(E.structureReport(M))),archivedLines=Array.from(sw.archivedObjectiveLines(archived)),signed=M.sheet.structurePlan.objectives;
assert.equal(archivedLines.length,4);
assert.deepEqual(archivedLines,Array.from(archived.objectives,x=>signed.find(o=>o.id===x.id).title+': '+x.status+'.'),'real archived director rows resolve matching signed template names');
assert.equal(new Set(archivedLines).size,4);
assert.deepEqual(Array.from(sw.archivedObjectiveLines({id:'unknown',objectives:[{id:'x',status:'missed'},{id:'z',status:'missed'}]})),['Dramatic objective 1 (title not recorded): missed.','Dramatic objective 2 (title not recorded): missed.']);
assert.deepEqual(Array.from(sw.archivedObjectiveLines({id:'unknown',objectives:[{title:'Saved objective',status:'adapted'}]})),['Saved objective: adapted.']);
assert.match(lift('matchReport'),/details.push\(\.\.\.archivedObjectiveLines\(h.structure\)\)/);
assert.match(lift('matchReport'),/currentReportStats\(h.fullTime.stats\)/);
assert.equal(report.plan.filter(x=>/Called: .*Performed: /.test(x)).length,objectives.length,'every objective is reported called against performed');
assert.ok(!/undefined|NaN|\[object/.test(stats+plan),'the report reads cleanly');
if(E.structureReport(M).sequences?.length)assert.match(plan,/Sequence, .+: .+\. Agreed: .+\. Witnessed: /,'each negotiated sequence is debriefed');
assert.equal(JSON.stringify(JSON.parse(JSON.stringify(report))),JSON.stringify(report),'the report is plain data that saves with the result');

// Night report and inbox sections are wired in the Switch.
assert.match(lift('endWeek'),/OfficeNightReport\.build\(before,s\(\),res/,'the end of the week files the night report');
assert.match(lift('settleMatch'),/switchNight=\{abs:G\.abs\(\),before:window\.OfficeNightReport\?\.capture\(s\(\)\)/,'the before-state is taken ahead of the first result');
assert.match(lift('message'),/m\.sections/,'inbox messages offer their report sections');
console.log('PASS Switch match night: status "'+live.slice(0,60)+'…", '+report.stats.length+' statistics lines, '+report.plan.length+' planned-against-performed lines');

 // SW07: real settled tag result through the shared aftermath, with a saved
 // acknowledgement and explicit optional microphone choice.
 {
  const {root:r}=require('./_world.cjs').engine(43,null,{features:{tagTeams:true}}),G=r.OfficeGame,TB=r.OfficeTagBookings,TM=r.OfficeTagMatch,TA=r.OfficeTagAfter;
  G.fresh();G.S.cash=100000;assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
  const t=r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team;
  let offer;for(let i=0;i<10&&!offer;i++){TB.makeOffers(G.S,G.rand,{only:t.id});offer=TB.offers(G.S,t.id)[0];}
  assert.ok(offer);const c=TB.book(G.S,offer.key).booking;while(G.abs()<c.week)G.endWeek();
  c.finish='win_clean';c.winner=c.a;
  const P=TB.planFor(G.S,c.id);assert.ok(TB.plan(G.S,c.id,{layout:'balanced',game:P.base.game,starter:c.aMembers[0],tags:'normal',finisher:null},{insist:true}).plan);
  TB.promoDone(G.S,c.id,null);
  const T=TB.start(G.S,c.id);let n=0;while(!T.done&&n++<2500){TM.next(T);if(T.M.decision)TM.resolve(T,T.M.decision.options[0].id);}assert.ok(T.done);
  let view,deskCalls=0,weekCalls=0,prepareCalls=0,rendererResets=0;
  const ctx={out:{},TAGS:true,TA,TB,G,betaDisplay:{reset:()=>rendererResets++},s:()=>G.S,tagPending:()=>TB.pending(G.S),tagName:id=>G.W(id)?.name||G.F(id)?.name||id,ratingText:sw.ratingText,money:n=>'£'+n,effectText:tags=>tags.join(' '),reportPages:()=>{},matchReport:()=>{},mainMenu:()=>{},desk:()=>deskCalls++,prepare:()=>prepareCalls++,endWeek:()=>weekCalls++,pause:()=>{},console,a:(id,label,run,hint)=>({id,label,run,hint}),back:run=>({id:'back',run}),screen:(title,body,options,opts)=>{view={title,body,options,opts};}};
  const sent=[];ctx.window={OfficeHubAchievements:{completed:(h,seed)=>sent.push({h,seed})}};
  const names=['reportHubMatch','pendingTagAfter','resumeTagAfter','tagSettle','tagAfterReview','tagAfterSpeech','tagAfterComplete','tagAfter'];
  // Functions with default object/array arguments require the opening brace
  // after their parameter list, not one inside the signature.
  vm.runInNewContext(names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n'),ctx);
  const api=ctx.out,press=id=>view.options.find(o=>o.id===id).run();
  api.tagSettle(c);assert.equal(rendererResets,1,'settlement discards the decorative renderer');assert.equal(sent.length,1);assert.equal(sent[0].h.cid,c.id);assert.equal(view.title,'Full time');assert.equal(api.pendingTagAfter(),c.id);assert.ok(G.S.switchTagAfter.review);assert.ok(!view.options.some(o=>o.id==='office'));
  G.load();assert.ok(api.resumeTagAfter());assert.equal(view.title,'Full time');press('after');assert.equal(G.S.switchTagAfter.review,false);
  const initial=TA.view(G.S,c.id);assert.equal(initial.stage,'choose');assert.ok(initial.options.some(o=>o.id==='credit'));
  // Find the angle through the actual paged screen, without calling the engine directly.
  function findChoice(id){for(let i=0;i<20;i++){if(view.options.some(o=>o.id===id))return;assert.ok(view.options.some(o=>o.id==='more'));press('more');}throw Error('choice not found: '+id);}
  findChoice('credit');press('credit');assert.equal(TA.view(G.S,c.id).stage,'postAngle');assert.equal(view.title,'Who gets the microphone?');assert.ok(view.options.some(o=>o.id==='endAngle'));
  G.load();assert.ok(api.resumeTagAfter());assert.equal(view.title,'Who gets the microphone?');
  const v=TA.view(G.S,c.id),talk=v.options.find(o=>o.id.startsWith('talk:'));assert.ok(talk);findChoice(talk.id);press(talk.id);assert.equal(TA.view(G.S,c.id).stage,'mic');
  assert.equal(api.pendingTagAfter(),c.id);assert.equal(deskCalls+weekCalls+prepareCalls,0);
  // The explicit exit after an ordinary completed scene must not replay it.
  for(let i=0;i<12&&TA.view(G.S,c.id).stage!=='done';i++){
   const v=TA.view(G.S,c.id),o=v.options.find(x=>['micEnd','endAngle','partner_private','none'].includes(x.id))||v.options[0];assert.ok(o);findChoice(o.id);press(o.id);
  }
  assert.equal(TA.view(G.S,c.id).stage,'done');assert.equal(api.pendingTagAfter(),c.id);G.load();assert.ok(api.resumeTagAfter());assert.equal(view.title,'After the Bell — complete');press('office');assert.equal(deskCalls,1);assert.equal(api.pendingTagAfter(),null);
  const speech=api.tagAfterSpeech({log:['Kit: “A line.”','The team leaves.'],cues:[{index:0,speaker:'kit'}]});assert.equal(speech[0].text,G.W('kit').name+': “A line.”');assert.equal(speech[1].text,'The team leaves.');
  for(const name of ['desk','guidedDesk','advance','prepare','endWeek'])assert.match(app.slice(app.indexOf('function '+name+'('),app.indexOf('function '+name+'(')+1700),/resumeTagAfter\(\)/);
  console.log('PASS SW07 tag result recovery, angle-to-mic handoff, terminal acknowledgement and spoken cue attribution');
 }

 // SW08: real settled archive, read without changing the career or duplicating its tape.
 {
  const {root:r}=require('./_world.cjs').engine(43,null,{features:{tagTeams:true}}),G=r.OfficeGame,TB=r.OfficeTagBookings,TM=r.OfficeTagMatch;
  G.fresh();G.S.cash=100000;assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
  const t=r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team;
  let offer;for(let i=0;i<10&&!offer;i++){TB.makeOffers(G.S,G.rand,{only:t.id});offer=TB.offers(G.S,t.id)[0];}
  assert.ok(offer);const c=TB.book(G.S,offer.key).booking;while(G.abs()<c.week)G.endWeek();
  const P=TB.planFor(G.S,c.id);assert.ok(TB.plan(G.S,c.id,{layout:'balanced',game:P.base.game,starter:c.aMembers[0],tags:'normal',finisher:null},{insist:true}).plan);
  TB.promoDone(G.S,c.id,null);
  const T=TB.start(G.S,c.id);let n=0;while(!T.done&&n++<2500){TM.next(T);if(T.M.decision)TM.resolve(T,T.M.decision.options[0].id);}assert.ok(T.done);
  G.atomicSettlement(()=>TB.settle(G.S,c.id));G.load();
  const h=G.S.history.find(x=>x.cid===c.id),archive=TB.results(G.S).find(x=>x.id===c.id),before=JSON.stringify(G.S);
  const ctx={out:{},X:r.OfficeMatch,D:r.OfficeData,personName:id=>G.W(id)?.name||G.F(id)?.name||id,ratingText:sw.ratingText,resultText:()=> 'Legacy result.'};
  const names=['tagReportRecord','tagResultText','tagReportSections'];
  vm.runInNewContext(names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n'),ctx);
  const api=ctx.out,sections=api.tagReportSections(h,G.S);
  assert.equal(sections.detailed,true);assert.equal(sections.members.length,4);
  for(const side of ['w','f'])for(const p of archive.analysis.tag.sides[side].members)assert.ok(sections.members.some(line=>line.includes(p.name)&&line.includes('Legal time: '+p.activeSeconds+' seconds')));
  assert.equal(sections.rating[0],'Final rating: '+sw.ratingText(archive.analysis.fin.stars)+'.');
  assert.equal(sections.rating.length,1+archive.analysis.fin.starParts.length);
  assert.ok(sections.work.length>=6);assert.ok(sections.layout.length>=3);
  assert.ok(sections.stats.some(line=>line.includes('Actual finish: ')));
  assert.ok(!/undefined|NaN|\[object Object\]/.test(JSON.stringify(sections)));
  assert.ok(api.tagResultText(h,G.S).includes(archive.analysis.winner||'No winner'));
  assert.equal(JSON.stringify(G.S),before,'report does not mutate career');
  const old={...h,cid:'old-tag'},legacy=api.tagReportSections(old,{});
  assert.equal(legacy.detailed,false);assert.equal(legacy.members.length,4);assert.match(legacy.members[0],/unavailable/);
  assert.match(legacy.rating.join(' '),/unavailable/);assert.equal(api.tagResultText(old,{}),'Legacy result.');
  assert.match(app,/Tag match report sections/);
  console.log('PASS SW08 archived tag analysis, four-wrestler reports, exact ratings, legacy evidence and read-only access');
 }

 // SW11: a mixed card must resume the outstanding stage instead of
 // opening another fixture or charging a second week.
 {
  let state={card:[{id:'single'}],tagBookings:{active:null},switchWeekReview:null},pending=[{id:'tag-a'},{id:'tag-b',plan:{signed:true}}],route=[],after=false;
  const ctx={out:{},s:()=>state,active:null,planning:null,TAGS:true,tagPending:()=>pending,resumeTagAfter:()=>{if(after)route.push('tag-after');return after;},
   matchScreen:()=>route.push('single-live'),tagMatch:()=>route.push('tag-live'),afterScreen:()=>route.push('single-after'),roomScreen:()=>route.push('single-room'),preMatch:()=>route.push('single-promo'),tagNight:c=>route.push(c.id),weeklyReview:()=>route.push('week-review'),desk:()=>route.push('desk'),G:{pending:()=>[]},afterRecord:()=>state.switchAfter};
  const names=['prepare','endWeek','finishAfter','mixedNightReport'];
  vm.runInNewContext(names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n'),ctx);
  const api=ctx.out,expect=(fn,label)=>{route=[];fn();assert.deepEqual(route,[label]);};
  state.switchAfter={};expect(api.prepare,'single-after');delete state.switchAfter;
  after=true;expect(api.prepare,'tag-after');after=false;
  ctx.active={cid:'single'};expect(api.prepare,'single-live');ctx.active=null;
  state.tagBookings.active={cid:'tag-b'};expect(api.prepare,'tag-live');expect(api.endWeek,'desk');state.tagBookings.active=null;
  ctx.planning={cid:'single',room:{},onMic:true};expect(api.prepare,'single-promo');ctx.planning.onMic=false;expect(api.prepare,'single-room');ctx.planning=null;
  expect(api.prepare,'tag-b');
  state.card=[];pending=[];state.switchWeekReview={pending:true};expect(api.endWeek,'week-review');
  const singles={cid:'single',stars:3},tag={cid:'tag',format:'tag',stars:4},one={before:{cash:100},results:[singles]},two={before:{cash:200},results:[tag]};
  for(const [history,first,cash] of [[[tag,singles],'single',100],[[singles,tag],'tag',200]]){
   const result=api.mixedNightReport({history},two,one);assert.equal(result.res[0].cid,first);assert.equal(result.before.cash,cash);assert.equal(result.res.length,2);
  }
  assert.equal(api.mixedNightReport({history:[tag,singles]},two,{...one,results:[singles,tag]}).res.length,2);
  console.log('PASS SW11 mixed card routing, unfinished match and weekly review guards, chronological deduplicated night ledger');
 }
 // A real tag engine must survive reload between queued commentary lines.
 {
  const {root:r}=require('./_world.cjs').engine(43,null,{features:{tagTeams:true}}),G=r.OfficeGame,TB=r.OfficeTagBookings,TM=r.OfficeTagMatch;
  G.fresh();G.S.cash=100000;assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
  const team=r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team;
  let offer;for(let i=0;i<10&&!offer;i++){TB.makeOffers(G.S,G.rand,{only:team.id});offer=TB.offers(G.S,team.id)[0];}
  assert.ok(offer);const c=TB.book(G.S,offer.key).booking;while(G.abs()<c.week)G.endWeek();
  const P=TB.planFor(G.S,c.id);assert.ok(TB.plan(G.S,c.id,{layout:'balanced',game:P.base.game,starter:c.aMembers[0],tags:'normal',finisher:null},{insist:true}).plan);TB.promoDone(G.S,c.id,null);
  let T=TB.start(G.S,c.id);for(let i=0;i<8&&!T.done;i++){TM.next(T);if(T.M.decision)TM.resolve(T,T.M.decision.options[0].id);}
  const lines=T.lastFrame.lines.slice();T.switchBroadcast={pending:lines.slice(),recent:[],cursor:{},entranceSeen:true};
  T.M.rState=T.M.r.getState();G.save();const before=JSON.stringify({clock:T.M.t,legal:T.legal,people:T.people,broadcast:T.switchBroadcast,rng:T.M.rState});
  G.load();T=TB.start(G.S,c.id);
  assert.equal(JSON.stringify({clock:T.M.t,legal:T.legal,people:T.people,broadcast:T.switchBroadcast,rng:T.M.rState}),before,'reload preserves exact live state and pending speech');
  let n=0;while(!T.done&&n++<2500){TM.next(T);if(T.M.decision)TM.resolve(T,T.M.decision.options[0].id);}assert.ok(T.done);
  G.atomicSettlement(()=>TB.settle(G.S,c.id));const settled=JSON.stringify({cash:G.S.cash,history:G.S.history,roster:G.S.roster});G.load();assert.ok(TB.settle(G.S,c.id).already);assert.equal(JSON.stringify({cash:G.S.cash,history:G.S.history,roster:G.S.roster}),settled,'repeated settlement cannot pay twice');
  console.log('PASS SW11 live tag reload, pending speech and idempotent result settlement');
 }


// SWA06: real career settlement across both editions, and the empty-roster
// recovery route. A failed business objective is not a terminal career failure.
{
 const {engine}=require('./_world.cjs');
 const make=(edition,relaxed)=>{const {root:r}=engine(63,src=>edition==='switch'?"window.OfficeCareerEdition='switch';\n"+src:src,{features:{tagTeams:true}});const G=r.OfficeGame;G.fresh();if(relaxed)G.S.switchDifficulty='relaxed';return G;};
 const relaxed=make('switch',true);
 const first=relaxed.S.free.slice().sort((a,b)=>a.fee-b.fee)[0];assert.ok(first);
 assert.equal(relaxed.sign(first.id),null);relaxed.release(first.id);
 assert.equal(relaxed.S.roster.length,0);
 relaxed.S.cash=-10000;
 const before=relaxed.abs();
 relaxed.atomicSettlement(()=>relaxed.endWeek());
 assert.equal(relaxed.abs(),before+1);
 assert.equal(relaxed.S.over,null,'Relaxed avoids bankruptcy');
 assert.ok(relaxed.S.cash>=750);
 assert.ok(relaxed.S.books.at(-1).switchSupport>10000,'support is separately recorded');
 assert.ok(relaxed.S.inbox.some(m=>m.body?.some?.(line=>String(line).includes('Relaxed career support'))));
 relaxed.save();relaxed.load();assert.equal(relaxed.S.switchDifficulty,'relaxed');assert.equal(relaxed.S.over,null);
 for(let i=0;i<5;i++){relaxed.S.cash=-10000;relaxed.atomicSettlement(()=>relaxed.endWeek());assert.equal(relaxed.S.over,null);assert.ok(relaxed.S.cash>=750);}
 const recruit=relaxed.S.free.find(w=>relaxed.signingForecast(w.id)?.affordable);
 assert.ok(recruit,'a solvent empty stable can recruit again');
 assert.equal(relaxed.sign(recruit.id),null);assert.equal(relaxed.S.roster.length,1);
 delete relaxed.S.switchDifficulty;relaxed.S.cash=-10000;relaxed.atomicSettlement(()=>relaxed.endWeek());
 assert.equal(relaxed.S.over?.reason,'bankrupt','returning to Standard restores risk');
 for(const [edition,flag] of [['switch',false],['desktop',true]]){
  const G=make(edition,flag);G.S.cash=-10000;G.atomicSettlement(()=>G.endWeek());
  assert.equal(G.S.over?.reason,'bankrupt');assert.ok(!G.S.books.at(-1).switchSupport,'no safety net in Standard or desktop');
 }
 console.log('PASS SWA06 real relaxed settlement, release/recruit recovery, persistence, Standard and desktop isolation');
}
{
 const state={roster:[],week:1,card:[],switchDifficulty:'relaxed',switchGuide:{reviewed:[]}},routes=[];
 const ctx={s:()=>state,active:null,planning:null,resumeTagAfter:()=>false,G:{pending:()=>[],officeBrief:()=>({today:[],deadline:[],after:-60})},
  OfficeTerritory:{reconcileOrdinaryTitles(){}},tagPending:()=>[],guideState:()=>state.switchGuide,guideRecruitOptions:()=>[],
  a:(id,label,run)=>({id,label,run}),screen:(title,body,choices)=>routes.push({title,choices}),
  confirm:(title,body,label,run)=>routes.push({title,body,run}),endWeek:()=>routes.push({title:'settled'}),desk(){},scout(){},back:()=>({id:'back'}),afterScreen(){},money:n=>'£'+n};
 const api=vm.runInNewContext(app.match(/^const plural=.*;$/m)[0]+'\n'+lift('advance')+'\n'+lift('guidedDesk')+'\n({advance,guidedDesk})',ctx);
 api.guidedDesk();assert.equal(routes.at(-1).title,'Dennis: build your stable');
 routes.at(-1).choices.find(x=>x.id==='wait').run();assert.equal(routes.at(-1).title,'Advance without a match?');assert.match(routes.at(-1).body,/^0 booked matches\./);
 routes.at(-1).run();assert.equal(routes.at(-1).title,'settled');
 state.card=[{id:'one'}];api.advance();assert.match(routes.at(-1).body,/^1 booked match\./);state.card.push({id:'two'});api.advance();assert.match(routes.at(-1).body,/^2 booked matches\./);state.card=[];
 delete state.switchDifficulty;
 api.guidedDesk();assert.ok(!routes.at(-1).choices.some(x=>x.id==='wait'));
 api.advance();assert.equal(routes.at(-1).title,'Build your stable','Standard first-week rule unchanged');
 console.log('PASS SWA06 guided and full-office empty roster recovery navigation');
}
