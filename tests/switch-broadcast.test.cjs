'use strict';
// Switch catch-up S3: BETA-VISION on the Switch. The agreed entrance story is read before the
// bell, and an optional still picture of the broadcast sits beside the commentary. The picture
// is off by default, hidden from assistive technology, never focusable or clickable, drawn
// without animation or flashing, and hidden when the screen is too short to keep the choices
// in view. A real bout is played through the engine and every frame is checked.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {script}=require('./_source.cjs');
const cut=script.indexOf('/* THE OFFICE — interface v3');
const root={addEventListener(){}};
vm.runInNewContext(script.slice(0,cut),{window:root,Date,Math,JSON,console});
const {OfficeData:D,OfficeMatch:X}=root;
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8').replace(/\r\n/g,'\n');
const app=read('switch/app.js'),html=read('switch/index.html'),css=read('switch/style.css'),readme=read('switch/README.md');
function lift(name){
 const at=app.search(new RegExp('^function '+name+'\\(','m'));assert.ok(at>=0,'switch/app.js defines '+name);
 let i=app.indexOf('){',at)+1,d=0;for(;i<app.length;i++){if(app[i]==='{')d++;else if(app[i]==='}'&&--d===0)break;}
 return app.slice(at,i+1);
}
const names=['pictureFrame','drawPicture','entranceStory'],sw={};
const host=()=>({innerHTML:'',kids:[],append(x){this.kids.push(x);}});
vm.runInNewContext('let pictureLine=null;\n'+names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n')+'\nout.setLine=v=>{pictureLine=v;};',
 {out:sw,Math,Array,Number,String,node:(tag,cls,text)=>({tag,cls,text})});

// Every frame of a real bout: a known kind, a clean caption, and a picture with nothing to focus.
const KINDS=['corners','entrance','bell','cover','control','even','crowd','sign','lights','final'];
const w=D.TALENT[0],f=D.FOES[0],p=D.PROMOS[0],c={finish:'win_clean'};
const m=X.create({w,f,p,slot:'main',minutes:10,finish:'win_clean',plan:{game:'story',leash:'script',talk:'none'},preparation:{},flags:{},seed:7});
const seen=new Set();let n=0,entrances=0;
for(;n<3000;n++){
 if(m.decision){X.resolve(m,m.decision.options[0].id);continue;}
 const line=X.next(m);if(!line){if(m.done)break;continue;}
 sw.setLine({m,line});const fr=sw.pictureFrame(m,c);
 assert.ok(KINDS.includes(fr.kind),'a known frame: '+fr.kind);seen.add(fr.kind);
 assert.ok(fr.caption&&!/undefined|NaN|null/.test(fr.caption),'a clean caption: '+fr.caption);
 if(fr.kind==='entrance'){entrances++;assert.ok(line.text.includes(m[fr.side].name),'the entrance frame shows who the commentary names');}
 if(line.kind==='bell')assert.equal(fr.kind,m.done&&!m.queue.length?'final':'bell');
 const h=host();sw.drawPicture(h,fr);
 assert.match(h.innerHTML,/^<svg [^>]*focusable="false"/);
 assert.ok(!/<a\b|tabindex|<animate|<set\b|onclick|<text\b|<foreignObject/i.test(h.innerHTML),'nothing to focus, click, read or animate');
 assert.equal(h.kids.length,1);assert.equal(h.kids[0].text,fr.caption,'the caption repeats the frame');
}
assert.ok(m.done,'the bout finishes');
assert.equal(entrances,2,'both entrances are shown');
for(const k of ['entrance','bell','cover'])assert.ok(seen.has(k),'frame seen: '+k+' ('+[...seen]+')');
assert.ok(seen.has('control')||seen.has('even'),'the action is shown');
sw.setLine(null);assert.equal(sw.pictureFrame(m,c).kind,'final','the final bell screen shows the result');assert.equal(sw.pictureFrame(m,c).caption,'Winner: '+m.w.name,'the booked winner raises an arm');
assert.equal(sw.pictureFrame(m,{finish:'lose_clean'}).caption,'Winner: '+m.f.name);
// Lighting cues darken the frame; nothing flashes, the frame changes only with the next line.
assert.equal(sw.pictureFrame({...m,done:false,t:30,lightingState:'torch'},c,{kind:'story',text:'x',lightingCue:'torch'}).light,'dark');
assert.equal(sw.pictureFrame({...m,done:false,t:30,lightingState:'dim'},c,{kind:'play',text:'x'}).light,'dim');
assert.equal(sw.pictureFrame({...m,done:false,t:30},c,{kind:'story',text:'x',crowdIncident:{role:'heckler',beat:'show_sign'}}).kind,'sign');

// The entrance story: the signed sheet's entrance lines, in order, blanks left out.
assert.equal(JSON.stringify(sw.entranceStory({o:{sheet:{entrance:['Vale walks out in total silence.',' ',null,'Doyle comes out in a tracksuit.']}}})),JSON.stringify(['Vale walks out in total silence.','Doyle comes out in a tracksuit.']));
assert.equal(JSON.stringify(sw.entranceStory({o:{}})),JSON.stringify([]));
assert.match(read('assets/js/agents-room.js'),/entrance:st\.entrance\.slice\(\)/,'the signed sheet carries the entrance story');
const start=lift('startMatch');
assert.match(start,/const story=entranceStory\(match\);if\(story\.length\)entrancesScreen\(story,ring\);else ring\(\);/,'entrances are read before the bell');
assert.match(lift('entrancesScreen'),/a\('bell','Go to ringside',ring/,'the entrances screen waits for a choice');

// Off by default; a setting among the game's own options; never a choice or a focus stop.
assert.match(app,/let broadcastPicture=true,.*profileStorage\.getItem\(PICTURE_KEY\)!=='off'/,'BETA-VISION is on unless turned off');
assert.match(lift('settings'),/a\('picture','BETA-VISION: '\+\(broadcastPicture\?'On':'Off'\)/);
assert.match(html,/<div id="broadcastPicture" aria-hidden="true" inert hidden><\/div>/,'hidden from assistive technology and inert');
assert.ok(!/broadcastPicture[^;]*\ba\(/.test(lift('renderPresentation')),'the picture never adds a choice');
const rules=css.match(/#broadcastPicture[^{]*\{[^}]*\}/g).join('\n');
assert.match(rules,/pointer-events:none/);assert.ok(!/animation|transition/.test(rules),'no CSS flashing or transitions');
assert.match(css,/#broadcastPicture iframe\{[^}]*aspect-ratio:30 \/ 17/,'large responsive ring view');
assert.match(lift('renderPresentation'),/showNotice\('Broadcast picture unavailable\. Commentary continues\.'\)/,'a failure hides the picture and says so');
assert.match(readme,/### Broadcast picture and entrances \(S3\)/);
console.log('PASS Switch broadcast: '+n+' engine lines framed ('+[...seen].join(', ')+'), entrance story before the bell, BETA-VISION on by default and never focusable');

 // SW06A: a frame can have several lines, including the line that opens
 // a mandatory decision. The presentation must consume that frame before
 // offering the decision and must not generate another on a pause.
 {
  const T={M:{t:0,decision:null},done:false,legal:{w:'a'},people:{a:{worker:{name:'A'}}}};
  const frames=[{lines:[{text:'First'},{text:'Second'},{text:'Third'}],events:[{id:'tag_contact'}]},{lines:[{text:'Decision line'}],decision:true},{lines:[{text:'Final line'},{text:'Final bell'}],done:true}];
  let at=0,saves=0,view,paused=0,replayed=0,notes=[],career={tagBookings:{active:{cid:'tag',engine:T},fixtures:[{id:'tag'}]}};
  const ctx={out:{},TM:{next:t=>{const f=frames[at++];if(f.decision)t.M.decision={id:'decision'};if(f.done)t.done=true;return f;}},window:{OfficeBoothSpeech:{keepLine:()=>false}},broadcastLength:'condensed',broadcastStopRequested:false,broadcastHeld:new Set(),tagEngine:()=>T,s:()=>career,tagSave:()=>saves++,tagLiveScene:()=>({}),tagAdvice:()=>null,D:{BOOTH:{}},boothSpeech:{parts:lines=>lines},a:(id,label,run)=>({id,label,run}),requestBroadcastPause:()=>{ctx.broadcastStopRequested=true;},screen:(title,body,choices,opts)=>{view={title,body,choices,opts};},pause:fn=>{paused++;ctx.resume=fn;},tagMatch:()=>replayed++,showNotice:t=>notes.push(t)};
  const names=['tagBroadcastState','tagBroadcastBoundary','tagNextPresented','tagRememberLine','tagDisplay','startTagBroadcast'];
  vm.runInNewContext(names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n'),ctx);
  const api=ctx.out,complete=reason=>view.opts.onSpeechComplete({reason});
  api.startTagBroadcast();assert.equal(at,1);assert.equal(saves,1);assert.deepEqual(Array.from(T.switchBroadcast.pending,x=>x.text),['Second','Third']);
  view.choices[0].run();complete('cancelled');assert.equal(paused,1);assert.equal(at,1);assert.equal(saves,1);
  ctx.resume();assert.equal(replayed,1);api.startTagBroadcast();assert.equal(at,1);assert.equal(view.opts.speechParts[0].text,'Second');
  complete('end');assert.equal(at,1);assert.equal(view.opts.speechParts[0].text,'Third');
  complete('end');assert.equal(at,2);assert.equal(view.opts.speechParts[0].text,'Decision line');
  complete('end');assert.equal(at,2);assert.ok(api.tagBroadcastBoundary(T));assert.equal(replayed,2);
  T.M.decision=null;api.startTagBroadcast();assert.equal(at,3);assert.equal(view.opts.speechParts[0].text,'Final line');
  complete('error');assert.equal(at,3);assert.equal(notes.length,1);assert.equal(T.switchBroadcast.pending[0].text,'Final bell');
  api.startTagBroadcast();assert.equal(at,3);assert.equal(view.opts.speechParts[0].text,'Final bell');
  complete('end');assert.ok(api.tagBroadcastBoundary(T));assert.equal(at,3);
  const snapshot=JSON.parse(JSON.stringify(T.switchBroadcast));assert.equal(snapshot.pending.length,0);assert.equal(snapshot.recent.at(-1).text,'Final bell');
  assert.match(lift('tagMatch'),/tagBroadcastBoundary\(T\)&&T\.M\.decision/);assert.match(lift('startTagBroadcast'),/tagRememberLine\(T,line\);tagSave\(T\)/);
  console.log('PASS SW06A saved multi-line frames, pause, decision, speech failure and final bell boundaries');
 }

 // SW06B: actual match controls, not a separate implementation of legality.
 {
  const {root:r}=require('./_world.cjs').engine(43,null,{features:{tagTeams:true}}),G=r.OfficeGame,TB=r.OfficeTagBookings,TM=r.OfficeTagMatch,X=r.OfficeMatch;
  G.fresh();G.S.cash=100000;assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
  const t=r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team;
  let offer;for(let i=0;i<10&&!offer;i++){TB.makeOffers(G.S,G.rand,{only:t.id});offer=TB.offers(G.S,t.id)[0];}
  assert.ok(offer);const c=TB.book(G.S,offer.key).booking;while(G.abs()<c.week)G.endWeek();
  const P=TB.planFor(G.S,c.id),plan=TB.plan(G.S,c.id,{layout:'balanced',game:P.base.game,starter:c.aMembers[0],tags:'normal',finisher:null},{insist:true});assert.ok(plan.plan);
  const T=TB.start(G.S,c.id);let view,saves=0,rows;
  const ctx={out:{},TM,X,clockText:(m,sep)=>X.fmt(m.t)+sep+X.fmt(m.len),liveRating:()=> 'Not yet rated',tagSave:()=>saves++,screen:(title,body,options)=>{view={title,body,options};},a:(id,label,run,hint)=>({id,label,run,hint}),back:run=>({id:'back',run}),paged:(title,items,page,choose)=>{rows={items,choose};},reportPages:()=>{}};
  const names=['tagBroadcastState','ringsideCallsText','tagStatus','tagInterventions','tagAdvice'];
  vm.runInNewContext(names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n'),ctx);
  const api=ctx.out,press=id=>view.options.find(o=>o.id===id).run();
  assert.ok(!TM.tagControls(T).canTag,'no request before the bell');
  api.tagInterventions(T,()=>{});press('edit');rows.choose(rows.items.find(o=>o.id==='rescue'));assert.equal(T.askRescue,true);assert.equal(saves,1);
  press('edit');rows.choose(rows.items.find(o=>o.id==='interference'));assert.equal(T.askInterference,true);
  T.M.decision={id:'test',options:[]};api.tagInterventions(T,()=>{});assert.ok(!view.options.some(o=>o.id==='edit'));assert.equal(api.tagAdvice(T),null);T.M.decision=null;
  api.tagBroadcastState(T).pending.push({text:'Pending'});api.tagInterventions(T,()=>{});assert.ok(!view.options.some(o=>o.id==='edit'));api.tagBroadcastState(T).pending=[];
  let n=0;while(T.M.stage!=='live'&&!T.done&&n++<100){if(T.M.decision)TM.resolve(T,T.M.decision.options[0].id);else TM.next(T);}
  assert.ok(!T.done&&T.M.stage==='live');assert.ok(TM.tagControls(T).canTag);assert.ok(TM.requestTag(T,'w'));assert.ok(TM.tagControls(T).canHold);assert.ok(!TM.tagControls(T).canTag);assert.ok(TM.holdTag(T));assert.equal(T.auto.w,false);assert.equal(T.requests.w,null);
  const status=api.tagStatus(T);for(const id of [...c.aMembers,...c.bMembers])assert.ok(status.includes(T.people[id].worker.name));assert.match(status,/objectives witnessed/);assert.ok(!/undefined|NaN/.test(status));
  T.M.t=60;T.people[T.legal.w].stamina=25;TM.partner(T,'w').stamina=90;T.M.decision=null;
  const q=api.tagAdvice(T);assert.equal(q?.id,'fresh');assert.ok(q.actions.includes('tag'));assert.equal(T.requests.w,null,'advice does not act on its own');
  api.tagBroadcastState(T).adviceCount=4;assert.equal(api.tagAdvice(T),null);
  assert.match(lift('tagMatch'),/controls\.canHold/);assert.match(lift('tagMatch'),/controls\.canSetInterventions/);
  console.log('PASS SW06B real tag control guards, intervention settings, layout status and bounded advice');
 }

 // SW10: tag frames use witnessed receipts and actual winners, with four
 // figures and no extra focus stops; all decisions remain in the scan menu.
 {
  const {root:r}=require('./_world.cjs').engine(43,null,{features:{tagTeams:true}}),G=r.OfficeGame,TB=r.OfficeTagBookings,TM=r.OfficeTagMatch;
  G.fresh();G.S.cash=100000;assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
  const t=r.OfficeTagTeams.create(G.S,'kit','sol','Our Pair').team;
  let offer;for(let i=0;i<10&&!offer;i++){TB.makeOffers(G.S,G.rand,{only:t.id});offer=TB.offers(G.S,t.id)[0];}
  assert.ok(offer);const c=TB.book(G.S,offer.key).booking;while(G.abs()<c.week)G.endWeek();
  const P=TB.planFor(G.S,c.id);assert.ok(TB.plan(G.S,c.id,{layout:'balanced',game:P.base.game,starter:c.aMembers[0],tags:'normal',finisher:null},{insist:true}).plan);TB.promoDone(G.S,c.id,null);
  const T=TB.start(G.S,c.id),ctx={out:{},TM,broadcastPicture:true,matchScene:(c,w,f,stage,read)=>({w,f,stage,read}),clockText:m=>String(m.t),liveRating:()=> 'Rating',Math,Number};
  const names=['tagPictureFrame','ringsideCallsText','tagLiveScene'];
  vm.runInNewContext(names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n'),ctx);
  let n=0,exchange=0;
  while(!T.done&&n++<2500){
   TM.next(T);if(T.M.decision)TM.resolve(T,T.M.decision.options[0].id);
   const before=JSON.stringify(T),scene=ctx.out.tagLiveScene(T,c),frame=scene.picture;
   assert.equal(JSON.stringify(T),before,'presentation does not mutate simulation');
   for(const side of ['w','f']){
    assert.equal(scene.teams[side].members.length,2);
    assert.equal(scene.teams[side].members.find(x=>x.role.startsWith('Legal')).worker.id,T.legal[side]);
   }
   assert.ok(frame.tag&&frame.caption&&!/undefined|NaN/.test(frame.caption));
   if(frame.kind==='tagExchange'){exchange++;assert.ok(T.lastFrame.events.some(e=>e.id==='tag_contact'&&e.refereeSaw));}
   const h=host();sw.drawPicture(h,frame);assert.match(h.innerHTML,/focusable="false"/);assert.ok(!/<a\b|tabindex|<animate|onclick/i.test(h.innerHTML));assert.equal(h.kids[0].text,frame.caption);
  }
  assert.ok(T.done);assert.ok(!ctx.out.tagLiveScene(T,c).read.some(x=>x.includes('Calls left')),'no calls counter after final bell');assert.equal(ctx.out.tagPictureFrame(T).kind,'tagFinal');assert.equal(ctx.out.tagPictureFrame(T).caption,T.final.winnerSide?T.sides[T.final.winnerSide].name+' win':'Full time — no winner');
  ctx.broadcastPicture=false;assert.equal(ctx.out.tagLiveScene(T,c).picture,null);
  assert.match(lift('tagEntranceScreen'),/entranceSeen=true/);assert.match(lift('tagMatch'),/tagEntranceScreen\(T,c\)/);
  console.log('PASS SW10 four-worker still frames, '+exchange+' witnessed exchanges, actual winner and opt-in visual setting');
 }
