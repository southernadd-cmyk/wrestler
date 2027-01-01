/* Separate switch presentation: actual OfficeGame and OfficeMatch APIs, no desktop UI. */
(function(){
'use strict';
const G=window.OfficeGame,D=window.OfficeData,X=window.OfficeMatch,M=window.NarbeScanManager,V=window.NarbeVoiceManager;
const profileStorage=window.OfficeProfileStorage;
const keyboardNavigation=window.officeKeyboardNavigation===true;
const $=id=>document.getElementById(id),a=(id,label,run,hint='',short=null)=>({id,label,run,hint,short}),money=G.money;
const MATCH_KEY='the-office-switch-match-v1', PLAN_KEY='the-office-switch-planning-v1';
let planning=null,planLoadToken=0,planSaveError='',tagPromoLoadToken=0;
let items=[],input,active=null,identity=null,saveError='',refreshSettings=null,returnFromPause=null;
const s=()=>G.S;
const summary=()=>s()?'Season '+s().season+' · Week '+s().week+' · '+money(s().cash)+' · Reputation '+s().rep:'';
function persistMatch(){
 try{if(active)profileStorage.setItem(MATCH_KEY,JSON.stringify({careerSeed:s().careerSeed,period:G.abs(),cid:active.cid,M:{...active.M,rState:active.M.r.getState()}}));else profileStorage.removeItem(MATCH_KEY);saveError='';return true;}catch(e){saveError='Match progress could not be saved. Keep this page open.';return false;}
}
function restoreMatch(){
 active=null;
 try{const r=JSON.parse(profileStorage.getItem(MATCH_KEY)||'null');if(r&&r.careerSeed===s().careerSeed&&r.period===G.abs()&&s().card.some(c=>c.id===r.cid)&&!G.resultRecorded({id:r.cid}))active={cid:r.cid,M:X.restore(r.M)};}catch(e){saveError='Could not restore the unfinished match. The booked match is still on your card.';}
}
function saveNotice(){return [G.saveStatus().ok===false?'Career could not be saved. Keep this page open.':'',saveError,planSaveError].filter(Boolean).join(' ');}
// Queue each new persistent warning once; explicit status replay always includes it.
let lastSpokenSaveNotice='',screenNotice='';
function noticeText(){return [saveNotice(),screenNotice].filter(Boolean).join(' ');}
function showNotice(text){screenNotice=text;$('saveNotice').textContent=noticeText();}
function saveSpeech(){const warning=saveNotice();if(!warning){lastSpokenSaveNotice='';return [];}if(!V.getSettings().ttsEnabled||warning===lastSpokenSaveNotice)return [];lastSpokenSaveNotice=warning;return [{text:warning}];}
function statusSpeech(){return [summary(),noticeText()].filter(Boolean).join('. ');}
// Keep the currently actionable choice visible in the child viewport, even
// after reflow. Oversized choices start at their label rather than their end.
// Never move the page for a parked scan or when focus is outside the game.
function revealChoice(item,state){
 const el=item?.element;
 if(!el?.isConnected||state.parked||state.suspended)return;
 const rect=el.getBoundingClientRect(),height=document.documentElement.clientHeight;
 if(rect.top>=0&&rect.bottom<=height)return;
 el.scrollIntoView({block:rect.height>height?'start':'nearest',inline:'nearest',behavior:'instant'});
}
function highlight(item,state){
 for(const x of items){x.element.classList.toggle('scan',x.id===item?.id);if(x.id===item?.id)x.element.dataset.braked=String(!!state.braked||!!state.brakePaused);else delete x.element.dataset.braked;}
 if(!narrationLock)$('controls').textContent=M.getSettings().autoScan?'ONE SWITCH · Press your switch to choose · '+M.getScanInterval()/1000+' second scan':'TWO SWITCHES · Next switch moves · Select switch chooses';
 $('scanPosition').textContent=state.suspended?'Scan paused for speech':state.parked?'Scan parked':item?'Choice '+(items.indexOf(item)+1)+' of '+items.length:'Ready to scan';
 revealChoice(item,state);
}
const boothSpeech=window.OfficeBoothSpeech.create(V);
let narrationLock=null,broadcastStopRequested=false;
const broadcastHeld=new Set();
function requestBroadcastPause(){if(typeof betaDisplay!=='undefined')betaDisplay?.pause();broadcastStopRequested=true;$('controls').textContent='Pausing broadcast…';if(narrationLock?.continuous)narrationLock.ticket?.cancel();}
const MODE_KEY='the-office-switch-management-mode';
let managementMode='guided';try{if(profileStorage.getItem(MODE_KEY)==='full')managementMode='full';}catch(_){}
const guided=()=>managementMode==='guided';
const DELEGATION_KEY='the-office-switch-routine-delegation';
const routineDelegation=()=>{try{return profileStorage.getItem(DELEGATION_KEY)==='on';}catch(_){return false;}};
function setRoutineDelegation(value,ret){try{profileStorage.setItem(DELEGATION_KEY,value?'on':'off');}catch(_){showNotice('Routine delegation preference could not be saved.');}ret();}
function delegationSettings(ret){
 screen('Routine backstage delegation','Optional, guided singles meetings only. Dennis can resolve missing music, a missing bell or family in the crowd. These choices affect mood or crowd. Safety, spending, promises and all other decisions remain manual.',[
 a('off','Keep every decision'+(!routineDelegation()?' — selected':''),()=>setRoutineDelegation(false,ret)),
 a('on','Delegate three routine choices'+(routineDelegation()?' — selected':''),()=>setRoutineDelegation(true,ret)),back(ret)]);
}
function routineChoice(v){
 if(v.stage!=='scene')return null;
 const allowed={music:'hum',bell:'shout',family:'wave'};
 const id=Object.hasOwn(allowed,v.situation)?allowed[v.situation]:null;
 return id&&v.options.some(o=>o.id===id)?id:null;
}
const BROADCAST_KEY='the-office-switch-broadcast-length',BROADCAST_MODES=['condensed','highlights','full'];
let broadcastLength='condensed';try{const saved=profileStorage.getItem(BROADCAST_KEY);if(BROADCAST_MODES.includes(saved))broadcastLength=saved;}catch(_){}
const broadcastName=()=>broadcastLength[0].toUpperCase()+broadcastLength.slice(1);
// The broadcast picture (S3): an optional still of the match, off unless chosen. It is
// decoration only: never a choice, never focusable, and everything it shows is spoken.
const PICTURE_KEY='the-office-switch-beta-vision';
let broadcastPicture=true,pictureFailed=false,pictureLine=null;try{broadcastPicture=profileStorage.getItem(PICTURE_KEY)!=='off';}catch(_){}
const graphics=window.NarbeGraphics?.openGame('the-office-switch');
const betaDisplay=window.OfficeSwitchBeta?.create($('broadcastPicture'),()=>showNotice('BETA-VISION unavailable. Commentary continues.'));
if(graphics&&betaDisplay){const apply=()=>betaDisplay.setQuality(graphics.get().quality);graphics.subscribe(apply);graphics.ready.then(apply);apply();}
function toggleBroadcastPicture(){broadcastPicture=!broadcastPicture;pictureFailed=false;betaDisplay?.reset();try{profileStorage.setItem(PICTURE_KEY,broadcastPicture?'on':'off');}catch(_){}}
function cycleBroadcastLength(){
 broadcastLength=BROADCAST_MODES[(BROADCAST_MODES.indexOf(broadcastLength)+1)%BROADCAST_MODES.length];
 try{profileStorage.setItem(BROADCAST_KEY,broadcastLength);}catch(_){}
}
function broadcastCursor(run){return run.broadcastCursor??={};}
// Each call consumes the real engine stream in order. Bounded batches keep
// the UI responsive and never pass a decision or an available guided prompt.
function nextPresented(run,withAdvice=false){
 const m=run.M,cursor=broadcastCursor(run);
 if(typeof betaDisplay!=='undefined'&&motionPicture())betaDisplay?.prepare(run,m,null,s().card.find(x=>x.id===run.cid),s());
 for(let i=0;i<40;i++){
  if(!m.queue.length&&(m.done||m.decision))return null;
  const line=X.next(m);
  if(!line)return null;
  pictureLine={m,line};
  const keep=window.OfficeBoothSpeech.keepLine(broadcastLength,line,m,cursor);
  const boundary=!m.queue.length&&(m.done||m.decision);
  if(keep||boundary||(withAdvice&&contextualAdvice(m,X.canCall))||i===39){if(typeof betaDisplay!=='undefined'&&motionPicture())betaDisplay?.record(m,null,line);return line;}
 }
 return null;
}
// Native mode focuses the existing action buttons instead of driving a second
// scan cursor. Preserve the speech/narration lifecycle without running timers.
const nativeControls='KEYBOARD · Tab / Shift+Tab · Enter / Space selects';
function nativeHighlight(item,state){
 if(!narrationLock)$('controls').textContent=nativeControls;
 $('scanPosition').textContent=state.suspended?'Listening…':item?'Choice '+(items.indexOf(item)+1)+' of '+items.length:'Ready for keyboard input';
 revealChoice(item,state);
}
const scan=keyboardNavigation?window.OfficeKeyboardChoices.create({document,host:$('choices'),getLabel:spokenChoice,speak:t=>boothSpeech.speak(t),onHighlight:nativeHighlight}):M.createChoiceScan({choice:true,holdThreshold:600,statusHost:$('parkStatus'),getId:x=>x.id,getLabel:x=>spokenChoice(x),getElement:x=>x.element,onHighlight:highlight,onSelect:choose,speak:t=>boothSpeech.speak(t)});
window.addEventListener('resize',()=>{
 const state=scan.getState();
 const item=keyboardNavigation?items.find(x=>document.hasFocus()&&x.element===document.activeElement):items.find(x=>x.element.classList.contains('scan'));
 revealChoice(item,state);
});
function stopNarration(){
 if(!narrationLock)return;
 const lock=narrationLock;narrationLock=null;lock.ticket?.cancel();if(typeof betaDisplay!=='undefined')betaDisplay?.pause();scan.setSuspended(false);
}
function narrateMatch(parts,onComplete=null,{skippable=!onComplete}={}){
 // Screen narration and commentary are not scan labels. Hold the scan while
 // they speak; a stationary announcement can always be dismissed on release.
 // Wait for Speech still controls ordinary highlighted choice labels.
 const opening=openingMenu;
 openingMenu=false;
 const lock={ticket:null,continuous:!!onComplete,skippable,held:onComplete?broadcastHeld:new Set()};narrationLock=lock;scan.setSuspended(true);
 $('controls').textContent=keyboardNavigation?(onComplete?'Live broadcast · Focus Pause / help and press Enter or Space.':'Listening · Tab to a choice; Enter or Space selects.'):onComplete?'Live broadcast · Press and release '+(M.getSettings().autoScan?'your switch':'the Select switch')+' to pause.':skippable?'Scan paused for speech. Press and release '+(M.getSettings().autoScan?'your switch':'the Select switch')+' to skip.':'Scan paused for commentary. Choices resume automatically.';
 const finish=result=>{
  if(narrationLock!==lock)return;
  if(result?.reason!=='end'&&typeof betaDisplay!=='undefined')betaDisplay?.pause();
  narrationLock=null;input.cancel();scan.setSuspended(false);
  if(onComplete){onComplete(result);return;}
  if(scan.getState().id!==null)scan.announceCurrent();
  if(result?.reason==='timeout'||result?.reason==='error'||result?.reason==='failed-to-start'||result?.reason==='unavailable'){
   // Some browsers reject automatic speech until the first user action.
   // Leave scanning and the first switch press intact. Explicit repeats still report errors.
   if(result.reason==='unavailable')showNotice(speechUnavailable);
   else if(opening && result.started===false && window.navigator?.userActivation?.hasBeenActive===false)
    showNotice(speechPrompt);
   else showNotice(speechFailure);
  }
 };
 lock.ticket=boothSpeech.sequence(parts,part=>typeof betaDisplay!=='undefined'?betaDisplay?.speak(part):null);
 lock.ticket.finished.then(finish,()=>finish({reason:'error'}));
}
const speechFailure='Speech could not finish. Use Repeat information or replay to retry.';
const speechUnavailable='Speech is unavailable in this browser. You can still use the on-screen choices.';
const speechPrompt='Select Repeat information to hear the introduction.';
let openingMenu=true;
input=keyboardNavigation?{cancel(){}}:window.OfficeChoiceInput.create({scan,manager:M,holdThreshold:600});
// Remember only screen identities and selected IDs, never game state or callbacks.
let navigationTrail=[],currentScreenKey=null,selectionAction=null;
function choose(item){
 if(narrationLock||!item||!items.some(x=>x===item))return;
 const disarmed=resetArm&&item.id!=='reset';if(disarmed)resetArm=false;
 const previous=selectionAction;
 selectionAction={key:currentScreenKey,id:item.id,returning:/^(Back(?:\b|$)|Cancel$|Continue$|Return to (?:guide|office)\b)/i.test(item.label),used:false};
 try{item.run();}catch(e){console.error(e);navigationTrail=[];screen('Office notice','The action could not be completed. Your career remains available.',[a('back','Return to the office',()=>s()?desk():mainMenu())]);}
 finally{selectionAction=previous;}
 if(disarmed&&$('heading').textContent==='Settings'&&item.id==='__repeat_information'&&refreshSettings){stopNarration();refreshSettings();showNotice('Reset progress cancelled.');if(V.getSettings().ttsEnabled)V.speak('Reset progress cancelled.');}
}
function restoreNavigation(key,choices,restoreId,fresh){
 if(!fresh)return restoreId;
 const action=selectionAction&&!selectionAction.used?selectionAction:null;
 if(action)action.used=true;
 if(action?.returning||restoreId!==null){
  // An explicit callback remains authoritative about the destination. Find
  // that destination in the visited trail, not an arbitrary previous screen.
  let i=navigationTrail.length-1;
  while(i>=0&&navigationTrail[i].key!==key)i--;
  if(i>=0){
   if(restoreId===null)restoreId=navigationTrail[i].id;
   navigationTrail.length=i;
  }
 }else if(action&&action.key&&action.key!==key){
  navigationTrail.push({key:action.key,id:action.id});
  if(navigationTrail.length>64)navigationTrail.shift();
 }
 currentScreenKey=key;
 return choices.some(x=>x.id===restoreId)?restoreId:null;
}
// The short-landscape match preview has an explicit switch-operable path
// to every original line and cast detail. A review never advances the match.
function ringsideReviewPage(lines,ret,page=0){
 const i=Math.min(Math.max(page,0),lines.length-1);
 screen('Ringside review',lines[i]+'\nPage '+(i+1)+' of '+lines.length,[
  ...(i+1<lines.length?[a('next','Next page',()=>ringsideReviewPage(lines,ret,i+1))]:[]),
  ...(i>0?[a('previous','Previous page',()=>ringsideReviewPage(lines,ret,i-1))]:[]),back(ret)],{kicker:'MATCH REVIEW'});
}
function ringsideOptionPage(options,ret,page=0){
 const count=2,pages=Math.max(1,Math.ceil(options.length/count)),i=Math.min(Math.max(page,0),pages-1);
 screen('More ringside options','The match is waiting. Choose an instruction or a review. Page '+(i+1)+' of '+pages,[
  ...options.slice(i*count,i*count+count),
  ...(pages>1?[a('more','Next options page',()=>ringsideOptionPage(options,ret,(i+1)%pages))]:[]),
  back(ret)],{kicker:'MATCH OPTIONS'});
}
function screen(title,body,choices,{restoreId=null,fresh=true,portrait=null,announce=true,kicker='DENNIS · YOUR ASSISTANT',speechParts=null,onSpeechComplete=null,scene=null,pauseMenu=false}={}){
 const focusedId=keyboardNavigation&&document.hasFocus()?document.activeElement?.dataset.choice:null;
 // Continuous commentary must not destroy the focused Pause button between
 // lines: its action stays identical and the same element remains mounted.
 const stablePause=keyboardNavigation&&title==='Live broadcast'&&$('heading').textContent===title&&choices.length===1&&choices[0].id==='pause'&&items.length===1&&items[0].id==='pause'?items[0].element:null;
 if(fresh){tagPromoLoadToken++;stopNarration();input.cancel();refreshSettings=null;screenNotice='';}
 // Only the stationary ringside screen is summarized. Decisions, advice,
 // entrances and continuous speech keep their complete visual presentation.
 const reviewStatus=scene?.stage==='ring'&&title.startsWith('At ringside')&&choices.find(x=>x.id==='status');
 if(document.body?.dataset)document.body.dataset.compactRing=String(!!reviewStatus);
 if(reviewStatus){
  const original=choices;
  const here=(id='status')=>screen(title,body,original,{restoreId:id,portrait,announce:false,kicker,speechParts,scene});
  const cast=scene.teams?Object.values(scene.teams).flatMap(t=>[t.name,...t.members.map(p=>p.worker.name+' · '+p.worker.style+' · '+p.role+' · Stamina '+Math.round(p.stamina)+'%.')]):[
   scene.w.name+' · '+scene.w.style+' · Stamina '+Math.round(scene.wSt)+'%.',
   scene.f.name+' · '+scene.f.style+' · Stamina '+Math.round(scene.fSt)+'%.'];
  const lines=[...String(body||'').split('\n').filter(Boolean).flatMap(line=>line.length>160?line.split(/(?<=[.!?])\s+/):[line]),scene.venue,scene.fact,...(scene.read||[]),...cast].filter(Boolean);
  choices=choices.map(x=>x===reviewStatus?{...x,label:'Review commentary / status',run:()=>screen('Match review','The match is waiting. Read the full recent commentary and match details, or hear the original replay.',[
   a('read','Read commentary and match details',()=>ringsideReviewPage(lines,here)),
   a('listen','Replay commentary / status',()=>{here();reviewStatus.run();}),back(here)],{kicker:'MATCH REVIEW'})}:x);
  // A tag bout has more legal interventions than can fit in the compact
  // panel. Keep advance, review and Pause direct; every other original
  // choice retains its label, hint and action in a bounded switch menu.
  const compact=window.matchMedia?.('(min-width:700px) and (max-width:1099px) and (max-height:620px) and (orientation:landscape)')?.matches&&!['large','larger','largest'].includes(document.body?.dataset?.uiSize);
  if(scene.teams&&compact){
   const primary=new Set(['line','next','broadcast','status','pause']);
   const extras=choices.filter(x=>!primary.has(x.id)).map(x=>x.id==='replay'?{...x,run:()=>{here('ring-options');x.run();}}:x);
   if(extras.length){choices=choices.filter(x=>primary.has(x.id));choices.splice(choices.findIndex(x=>x.id==='status'),0,a('ring-options','More ringside options',()=>ringsideOptionPage(extras,()=>here('ring-options'))));}
  }
 }
 // Page identity and row IDs disambiguate identical titles. Portrait and
 // scene competitors distinguish screens belonging to different wrestlers.
 const page=String(body).match(/\bPage (\d+) of (\d+)/i)?.[0]||'';
 const key=JSON.stringify([title,kicker,portrait?.id||null,scene?.w?.id||null,scene?.f?.id||null,page,choices.map(x=>x.id)]);
 const repeat=()=>{if(V.getSettings().ttsEnabled){stopNarration();if(screenNotice===speechPrompt||screenNotice===speechFailure||screenNotice===speechUnavailable)showNotice("");const parked=scan.getState().parked?[{text:'Parked. Press '+(M.getSettings().autoScan?'your switch':'the Select switch')+' to start scanning.'}]:[];const parts=speechParts?.length?speechParts:[{text:title+'. '+body}];const status=statusSpeech();narrateMatch([...parts,...(status?[{text:status}]:[]),...parked]);}else showNotice('Text to speech is off. Enable it in Settings to hear this information.');};
 // Every stationary choice screen has a tap-only route to communication.
 // Resume redraws the captured choices, never re-runs the action that opened them.
 if(!onSpeechComplete&&!pauseMenu&&title!=='Settings'&&!choices.some(x=>x.id==='pause'&&/^Pause(?: \/ (?:help|settings))?$/i.test(x.label))){
  const original=choices;
  choices=[...original,a('__pause','Pause / help',()=>pause(()=>screen(title,body,original,{restoreId:'__pause',portrait,announce:false,kicker,speechParts,scene})))];
 }
 // Repeat reads the displayed snapshot, never re-enters its game action.
 // Keep dedicated match replay/status controls and do not add a live stop.
 if(!onSpeechComplete){
  const existingRepeat=x=>x.id==='repeat'&&['Repeat message','Read page again'].includes(x.label);
  choices=choices.map(x=>existingRepeat(x)?{...x,run:repeat}:x);
  if(V.getSettings().ttsEnabled&&!choices.some(x=>existingRepeat(x)||['Replay commentary','Read match status','Replay commentary / status','Review commentary / status','Repeat match status'].includes(x.label)))choices=[...choices,a('__repeat_information','Repeat information',repeat)];
 }
 restoreId=restoreNavigation(key,choices,restoreId,fresh);
 $('heading').textContent=title;$('kicker').textContent=kicker;$('careerStatus').textContent=summary();$('saveNotice').textContent=noticeText();
 renderPresentation(title,body,portrait,scene,kicker);
 items=choices.map(x=>{const element=stablePause||document.createElement('button');if(!stablePause){element.type='button';element.dataset.choice=x.id;const label=document.createElement('span');label.className='choiceLabel';label.textContent=x.label;element.append(label);if(x.hint){const hint=document.createElement('span');hint.className='choiceHint';hint.textContent=x.hint;element.append(hint);}}const item={...x,element};element.onclick=()=>{if(narrationLock){if(narrationLock.continuous&&item.id==='pause')requestBroadcastPause();if(!narrationLock.skippable)return;stopNarration();}input.cancel();choose(item);};return item;});
 if(!stablePause)$('choices').replaceChildren(...items.map(x=>x.element));
 if(keyboardNavigation){
  $('choices').setAttribute('role','group');$('choices').setAttribute('aria-labelledby','decisionHeading');$('choices').setAttribute('aria-describedby','heading');
  const id=restoreId??(fresh?(stablePause?'pause':null):focusedId);
  scan.open(items,{restoreId:id,move:fresh||id!=null});
 }else if(fresh)scan.open(items,{restoreId,startParked:restoreId===null&&M.isParkingEnabled()});else scan.setItems(items);
 const warnings=saveSpeech();
 if(announce||warnings.length){const parkedHint=scan.getState().parked?' Parked. Press '+(M.getSettings().autoScan?'your switch':'the Select switch')+' to start scanning.':'';if(speechParts?.length&&V.getSettings().ttsEnabled)narrateMatch([...warnings,...speechParts,...(parkedHint&&!onSpeechComplete?[{text:parkedHint.trim()}]:[])],onSpeechComplete);else if(V.getSettings().ttsEnabled)narrateMatch([...warnings,...(announce?[{text:title+'. '+body+parkedHint}]:[])]);else scan.announceCurrent(title+'. '+body+parkedHint);}
}
// Visual information is supplementary; the same text is available to speech.
function node(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
function faceUrl(w){
 return window.OfficePortraits?.portraitCell({key:'wrestler:'+w.id,name:w.name},s())?.fileUrl||'assets/portraits/'+w.id+'.png';
}
let liveCard=null;
function renderPresentation(title,body,portrait,scene,kicker){
 const stage=scene?.stage||(kicker.startsWith('LIVE')?'ring':kicker.startsWith('AFTER')?'after':'office');
 document.body.dataset.stage=stage;
 document.body.dataset.broadcast=String(title==='Live broadcast');
 document.body.dataset.ringfax=String(kicker.startsWith('RINGFAX'));
 document.body.dataset.commentaryReview=String(title==='Match commentary');
 $('modeLabel').textContent=(guided()?'GUIDED':'FULL')+' MANAGEMENT';
 const journey=$('showJourney'),steps=['office','backstage','promo','ring','after'];
 journey.hidden=!s();Array.from(journey.children).forEach((el,i)=>{el.classList.toggle('current',steps[i]===stage);el.classList.toggle('past',steps.indexOf(stage)>i);if(steps[i]===stage)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});
 const card=$('matchCard'),read=$('sceneRead'),story=$('story');read.replaceChildren();story.replaceChildren();
 card.hidden=!(scene?.w&&scene?.f);
 const reuse=stage==='ring'&&!scene?.teams&&!card.hidden&&liveCard?.w===scene.w.id&&liveCard?.f===scene.f.id&&liveCard?.venue===scene.venue&&liveCard?.fact===scene.fact&&liveCard?.wSt===Number.isFinite(scene.wSt)&&liveCard?.fSt===Number.isFinite(scene.fSt);
 const condition=(box,value)=>{if(!Number.isFinite(value))return;value=Math.max(0,Math.min(100,Math.round(value)));box.querySelector('.conditionText').textContent='Stamina '+value+'%';box.querySelector('.conditionFill').style.width=value+'%';};
 if(reuse){condition(card.querySelector('.competitor.home'),scene.wSt);condition(card.querySelector('.competitor.away'),scene.fSt);}
 else{card.replaceChildren();liveCard=null;}
 if(!card.hidden&&!reuse){
  const mast=node('div','matchMast',scene.venue||'MATCH NIGHT');card.append(mast);
  const pair=node('div','matchPair');
  const person=(w,condition,side)=>{
   const box=node('div','competitor '+side),img=node('img','castFace');img.src=faceUrl(w);img.alt='';img.addEventListener('error',()=>{img.hidden=true;},{once:true});
   box.append(img,node('strong','castName',w.name),node('span','castDetail',w.style||'Wrestler'));
   if(condition!==undefined&&Number.isFinite(condition)){
    const value=Math.max(0,Math.min(100,Math.round(condition))),bar=node('div','conditionBar'),fill=node('span','conditionFill');fill.style.width=value+'%';bar.append(fill);box.append(node('span','conditionText','Stamina '+value+'%'),bar);
   }
   return box;
  };
  if(scene.teams){
   const column=(side,cls)=>{const group=node('div','tagCast '+cls);group.append(node('strong','tagTeamName',scene.teams[side].name));for(const p of scene.teams[side].members){const box=person(p.worker,p.stamina,cls);box.append(node('span','castDetail',p.role));group.append(box);}return group;};
   pair.classList.add('tagMatchPair');pair.append(column('w','home'),node('div','versus','VS'),column('f','away'));
  }else pair.append(person(scene.w,scene.wSt,'home'),node('div','versus','VS'),person(scene.f,scene.fSt,'away'));card.append(pair);
  if(scene.fact)card.append(node('div','matchFact',scene.fact));
  if(stage==='ring')liveCard={w:scene.w.id,f:scene.f.id,venue:scene.venue,fact:scene.fact,wSt:Number.isFinite(scene.wSt),fSt:Number.isFinite(scene.fSt)};
 }
 const picture=$('broadcastPicture');
 try{picture.hidden=!(motionPicture()&&scene?.picture);if(typeof betaDisplay!=='undefined'&&betaDisplay){if(picture.hidden)betaDisplay.pause();else{const T=scene.teams?tagEngine():null,m=T?.M||active?.M,c=T?s()?.tagBookings?.fixtures?.find(x=>x.id===s().tagBookings.active?.cid):s()?.card?.find(x=>x.id===active?.cid);if(m&&c){betaDisplay.prepare(T||active,m,T,c,s());betaDisplay.show();if(!V.getSettings().ttsEnabled)betaDisplay.flush();}}}else if(!picture.hidden)drawPicture(picture,scene.picture);}
 catch(e){console.error(e);picture.hidden=true;picture.replaceChildren();if(!pictureFailed){pictureFailed=true;showNotice('Broadcast picture unavailable. Commentary continues.');}}
 $('portrait').hidden=!portrait||!card.hidden;
 if(!$('portrait').hidden){$('face').hidden=false;$('face').src=portrait.id==='dennis'?'assets/portraits/dennis.png':faceUrl(portrait);$('face').alt=portrait.name;}
 read.hidden=!scene?.read?.length;
 if(!read.hidden)for(const x of scene.read)read.append(node('span','sceneMetric',x));
 const lines=String(body||'').split('\n').filter(Boolean);
 const speakers=[scene?.w?.short,scene?.f?.short,...Object.values(scene?.teams||{}).flatMap(t=>t.members.flatMap(p=>[p.worker.name,p.worker.short])),'Dennis','Gloria','Vic','Ravi','Interviewer','Stage','You','Agent'].filter(Boolean);
 for(const line of lines){
  const prefix=line.match(/^([^:]{1,35}):\s+(.+)$/);
  if(prefix&&speakers.some(x=>x.toLowerCase()===prefix[1].toLowerCase())){
   const box=node('div','dialogueLine');box.append(node('span','speaker',prefix[1]),node('p','spokenLine',prefix[2]));story.append(box);
  }else story.append(node('p','storyLine',line));
 }
 if(document.body?.dataset?.compactRing==='true'){
  const first=story.children?.[0];
  // A fresh plain-text call or tag acknowledgement takes priority over old commentary.
  const latest=first?.className==='storyLine'&&!/^\d{2}:\d{2}/.test(first.textContent)?first:Array.from(story.children||[]).filter(el=>el.className==='dialogueLine').at(-1);
  if(latest)latest.className+=' ringLatest';
  story.append(node('p','ringCompactHint',latest?'Full text: Review commentary / status.':'Read commentary and cast details with Review commentary / status.'));
 }
 if(!portrait&&stage==='office'&&/^Dennis:/.test(title)){
  $('portrait').hidden=false;$('face').hidden=false;$('face').src='assets/portraits/dennis.png';$('face').alt='Dennis';
 }
 $('decisionHeading').textContent=stage==='ring'?'Your ringside call':stage==='promo'?'Choose the message':stage==='backstage'?'Make the call':'What do you do?';
}
function matchScene(c,w,f,stage,read=[]){
 const p=G.P(c.pid);return {stage,w,f,venue:p?.name||'MATCH NIGHT',fact:(D.SLOTS[c.slot]?.name||'Match')+' · '+(D.FINISHES[c.finish]?.name||'Booked result'),read};
}
function momentumText(m){return !Number.isFinite(m.mom)?'Momentum not available':m.mom>=25?'Momentum: '+m.w.short:m.mom<=-25?'Momentum: '+m.f.short:'Momentum: even';}
function liveScene(m,c){return {...matchScene(c,m.w,m.f,'ring',[clockText(m,' / '),livePhase(m),m.qN&&X.liveStars?ratingText(X.liveStars(m)):'Not yet rated','Crowd '+Math.round(m.crowd)+' / 100',momentumText(m),ringsideCallsText(m)].filter(Boolean)),wSt:m.wSt,fSt:m.fSt,fact:'LIVE FROM RINGSIDE',picture:broadcastPicture?pictureFrame(m,c):null};}
// One still frame per commentary line, chosen from the line and the match state. Nothing here
// changes the match; the frame only shows what the commentary has just said.
function pictureFrame(m,c,line=pictureLine?.m===m?pictureLine.line:null){
 const name=x=>m[x].short||m[x].name,lead=!Number.isFinite(m.mom)||Math.abs(m.mom)<12?null:m.mom>0?'w':'f';
 const light=['torch','blackout','smoke_alarm'].includes(m.lightingState)?'dark':['dim','smoke'].includes(m.lightingState)?'dim':'';
 const frame=(kind,caption,side=null)=>({kind,caption:caption[0].toUpperCase()+caption.slice(1),side,light:kind==='lights'?'dark':light});
 if(m.done&&!m.queue.length){const win=/^win/.test(c?.finish||'')?'w':/^lose/.test(c?.finish||'')?'f':null;return frame('final',win?'Winner: '+m[win].name:'Full time',win);}
 if(line?.crowdIncident)return frame('sign','The front row');
 if(line?.lightingCue)return frame('lights','The lights');
 if(line?.kind==='bell')return frame('bell','The bell');
 if(line?.kind==='count')return frame('cover','Cover by '+name(lead||'w'),lead||'w');
 if(line&&m.t===0&&line.kind==='play'){const w=line.text.includes(m.w.name),f=line.text.includes(m.f.name);if(w!==f)return frame('entrance','Entrance: '+(w?m.w.name:m.f.name),w?'w':'f');}
 if(line?.kind==='crowd')return frame('crowd','The crowd');
 if(!line||m.t===0)return frame('corners','Before the bell');
 return lead?frame('control',name(lead)+' in control',lead):frame('even','Even contest');
}
// A still television frame, drawn from shapes: no animation, no flashing, and no text except
// a short caption that repeats what the commentary has said.
function drawPicture(host,p){
 const fig=(x,y,cls,pose)=>{
  if(pose==='down')return '<g class="'+cls+'"><rect x="'+(x-13)+'" y="'+(y-7)+'" width="24" height="8" rx="3"/><circle cx="'+(x+15)+'" cy="'+(y-3)+'" r="5"/></g>';
  const arm=pose==='raise'?'<rect x="'+(x+4)+'" y="'+(y-42)+'" width="3" height="18" rx="1"/>':'';
  const lean=pose==='stagger'?' transform="rotate(-14 '+x+' '+y+')"':'';
  return '<g class="'+cls+'"'+lean+'>'+arm+'<rect x="'+(x-5)+'" y="'+(y-22)+'" width="10" height="22" rx="3"/><circle cx="'+x+'" cy="'+(y-27)+'" r="5"/></g>';
 };
 const ref=x=>'<g class="bp-ref"><rect x="'+(x-4)+'" y="70" width="8" height="19" rx="2"/><circle cx="'+x+'" cy="65" r="4"/></g>';
 const side=x=>x==='f'?'bp-away':'bp-home',other=x=>x==='f'?'bp-home':'bp-away';
 let people;
 if(p.tag){
  // Schematic, non-animated frames: two legal wrestlers and two partners.
  // The caption is created from the actual frame receipt, never the booking.
  const home=fig(85,112,'bp-home','stand'),away=fig(235,112,'bp-away','stand');
  if(p.kind==='tagEntrance')people=fig(18,120,'bp-home','stand')+fig(38,120,'bp-home','stand')+fig(280,120,'bp-away','stand')+fig(300,120,'bp-away','stand');
  else if(p.kind==='tagExchange'||p.kind==='tagRefusal'||p.kind==='tagCutoff'){
   const x=p.side==='w'?75:245,dx=p.side==='w'?25:-25;
   people=fig(x,111,side(p.side),'stand')+fig(x+dx,90,side(p.side),'stand')+fig(p.side==='w'?185:135,90,other(p.side),'stand')+fig(p.side==='w'?235:85,112,other(p.side),'stand')+ref(160);
  }else if(p.kind==='tagTandem'||p.kind==='tagSave'||p.kind==='tagInterference'){
   people=fig(130,90,side(p.side),'stand')+fig(150,88,side(p.side),'stand')+fig(185,92,other(p.side),'stagger')+fig(p.side==='w'?235:85,112,other(p.side),'stand')+ref(225);
  }else if(p.kind==='tagFinal')people=p.side?fig(130,90,side(p.side),'raise')+fig(170,90,side(p.side),'raise')+fig(220,92,other(p.side),'down')+fig(p.side==='w'?235:85,112,other(p.side),'stand')+ref(205):fig(130,90,'bp-home','stand')+fig(190,90,'bp-away','stand')+home+away+ref(160);
  else people=fig(130,90,'bp-home','stand')+fig(190,90,'bp-away','stand')+home+away+ref(160);
 }
 else if(p.kind==='entrance')people=fig(30,118,side(p.side),'stand');
 else if(p.kind==='aisle')people=fig(22,120,'bp-away','stand')+fig(42,116,'bp-home','stand');
 else if(p.kind==='corners'||p.kind==='bell')people=fig(85,90,'bp-home','stand')+fig(235,90,'bp-away','stand')+ref(160);
 else if(p.kind==='cover')people=fig(160,92,other(p.side),'down')+'<g class="'+side(p.side)+'"><rect x="146" y="78" width="22" height="8" rx="3"/><circle cx="142" cy="80" r="5"/></g>'+ref(200);
 else if(p.kind==='control')people=fig(140,90,side(p.side),'stand')+fig(180,92,other(p.side),'stagger')+ref(230);
 else if(p.kind==='final')people=(p.side?fig(160,90,side(p.side),'raise')+fig(225,92,other(p.side),'down'):fig(120,90,'bp-home','stand')+fig(200,90,'bp-away','stand'))+ref(185);
 else people=fig(145,90,'bp-home','stand')+fig(175,90,'bp-away','stand')+ref(220);
 const crowd=Array.from({length:21},(_,i)=>'<circle cx="'+(8+i*15.2)+'" cy="'+(16+(i%2)*3)+'" r="6"/>').join('');
 const signAt=p.kind==='sign'?222:120;
 const sign=['sign','crowd'].includes(p.kind)?'<g class="bp-sign"><rect x="'+signAt+'" y="4" width="34" height="16" rx="1"/><rect x="'+(signAt+16)+'" y="20" width="2" height="8"/></g>':'';
 const light=p.light==='dark'?'<rect class="bp-dark" width="320" height="130"/><circle class="bp-torch" cx="62" cy="34" r="5"/><circle class="bp-torch" cx="258" cy="34" r="5"/>':p.light==='dim'?'<rect class="bp-dim" width="320" height="130"/>':'';
 host.innerHTML='<svg viewBox="0 0 320 130" focusable="false" role="presentation" preserveAspectRatio="xMidYMid meet">'+
  '<rect class="bp-arena" width="320" height="130"/><g class="bp-crowd">'+crowd+'</g>'+sign+
  '<polygon class="bp-ramp" points="0,112 60,104 60,124 0,130"/><rect class="bp-mat" x="60" y="40" width="200" height="60"/><rect class="bp-apron" x="56" y="100" width="208" height="14"/>'+
  '<g class="bp-rope"><rect x="60" y="44" width="200" height="2"/><rect x="60" y="54" width="200" height="2"/><rect x="60" y="64" width="200" height="2"/></g>'+
  '<g class="bp-post"><rect x="56" y="34" width="6" height="70"/><rect x="258" y="34" width="6" height="70"/></g>'+people+
  '<g class="bp-rope bp-front"><rect x="60" y="74" width="200" height="2"/><rect x="60" y="86" width="200" height="2"/><rect x="60" y="98" width="200" height="2"/></g>'+light+'</svg>';
 host.append(node('span','bpCaption',p.caption||''));
}
const back=(fn)=>a('back','Back',fn);
function confirm(title,body,yes,fn,cancel){screen(title,body,[a('cancel','Cancel',cancel),a('confirm',yes,fn)]);}
function mainMenu(restoreId=null){
 if(restoreId===null){navigationTrail=[];}
 const has=G.hasSave();
 screen('Main menu',keyboardNavigation?'Manage your stable at your own pace. Tab moves; Enter or Space selects.':'Manage your wrestling stable: sign talent, book and manage matches at your own pace. '+(M.getSettings().autoScan?'Wait for the highlight and press your switch to choose.':'Next switch moves the highlight; Select switch chooses.')+' Change controls in Settings.',[
 ...(has?[a('continue','Continue career',()=>{if(G.load()){restoreMatch();restorePlanning();desk();}else screen('Save unavailable','Your saved career could not be opened.',[back(mainMenu)]);})]:[]),
 a('new','New career',()=>has?confirm('New career?','This replaces only your Switch Edition career. The regular game is unaffected.','Start new career',newIdentity,()=>mainMenu('new')):newIdentity()),
 a('help','How to play',()=>help(()=>mainMenu('help'))),a('settings','Settings',()=>settings(()=>mainMenu('settings'))),a('exit','Exit game',()=>exit(()=>mainMenu('exit')))
 ],{restoreId});
}
function newIdentity(){introduction(()=>{identity=G.suggestIdentity();identityScreen();},()=>mainMenu('new'));}
function difficultyName(state=s()){return state?.switchDifficulty==='relaxed'?'Relaxed':'Standard';}
function startCareer(difficulty){
 active=null;persistMatch();planning=null;planLoadToken++;persistPlanning();G.fresh(identity);window.OfficeRingfax.reset();
 if(difficulty==='relaxed'){s().switchDifficulty='relaxed';G.save();}
 desk('The keys are yours. You have £2,250 and an empty stable. '+difficultyName()+' career. Sign your first wrestler.');
}
function identityScreen(){screen('Meet the new boss',identity.manager+' · '+identity.stable+'. Choose your career challenge, or suggest another identity.',[
 a('start','Start standard career',()=>startCareer('standard'),'The original challenge. Financial failure can end the career.'),
 a('relaxed','Start relaxed career',()=>startCareer('relaxed'),'No bankruptcy. Weekly support restores the bank to at least £750. You can wait a week without a roster. All wrestling and other consequences remain.'),
 a('another','Suggest another identity',()=>{identity=G.suggestIdentity();identityScreen();}),back(()=>mainMenu('new'))]);}
// Short, optional onboarding. No save is created or replaced until Start career.
const INTRO=[
 {title:'You run a wrestling business',body:'You represent a group of wrestlers, called a stable. You are their manager and employer, not the person running the wrestling shows. You hire wrestlers, pay their wages, negotiate their contracts with promoters and decide how to develop their careers.'},
 {title:'Your job is to make stars',body:'You want your wrestlers to become popular, earn better pay and eventually compete for championships. Keep them fit and happy, earn the promoters’ trust and keep your business profitable. Sometimes the best decision is to turn down a match or let a tired wrestler rest.'},
 {title:'The matches are scripted',body:'Promoters usually decide who should win. You negotiate the deal and help the wrestlers plan an entertaining match. You can advise them during the action, but they perform the moves and may ignore you. Even losing can be a success if the crowd loves the match and the agreed ending is delivered.'},
 {title:'Your first week',body:'Dennis, your assistant, will guide you through hiring, booking, backstage planning and match night. Review how your choices affected the wrestlers, the fans and your bank balance. Each week brings new opportunities. Choose Relaxed difficulty to learn without the risk of bankruptcy.'}
];
const BASICS=[
 {id:'business',title:'Your job and the money',body:'You employ and represent wrestlers, rather than owning a wrestling promotion. A promoter runs shows; a booker arranges matches. You choose whom to hire, which offers to accept, what terms to negotiate and how to train your team. A purse is the payment for a match. Pay wages and costs, build reputation and help your wrestlers earn better opportunities.'},
 {id:'finishes',title:'Winning, losing and finishes',body:'A finish is the planned ending. A pin means holding the opponent’s shoulders down for a three count. Submission means giving up. A clean win or loss follows the rules; a dirty win uses cheating. A protected loss makes the loser still look strong. DQ means disqualification for breaking rules. No contest means no winner. An agreed ending can go wrong.'},
 {id:'backstage',title:'Planning and wrestling styles',body:'A layout or structure is the story of the match: how it builds and ends. The dramatic lead shapes that story, not who wins. Technical wrestling uses holds and skill. Brawling uses rough fighting. A spot is a planned memorable move or moment. A spot-fest uses many big moves. A finisher is a wrestler’s signature match-ending move.'},
 {id:'people',title:'Fans, characters and promos',body:'A face is a hero; a heel is a villain. Heat measures how much attention or reaction a wrestler gets, not their goodness. A pop is a big crowd reaction. A promo is a speech or interview in character. A feud or rivalry is a continuing dispute; a programme is a storyline across several matches.'},
 {id:'ringside',title:'During and after the match',body:'Stamina is energy left during a match; fatigue is tiredness that carries into future weeks. Momentum shows who has the advantage. A ringside call is an instruction, not direct control: wrestlers may ignore it. A botch is a mistake. Stars measure performance quality, not just who won. The main event is the headline match. A title or belt is a championship.'}
];
function learningScreen(title,body,choices,restoreId=null){
 screen(title,body,choices,{kicker:'LEARN THE ROPES · THE OFFICE',restoreId,speechParts:V.getSettings().ttsEnabled?[{text:title+'. '+body}]:null});
}
function introduction(start,ret,page=0,revisit=false){
 const i=Math.max(0,Math.min(page,INTRO.length-1)),entry=INTRO[i];
 learningScreen(entry.title,entry.body+'\nIntroduction '+(i+1)+' of '+INTRO.length+'.',[
  a('next',i===INTRO.length-1?(revisit?'Return to guide':'Choose your career'):'Next',i===INTRO.length-1?start:()=>introduction(start,ret,i+1,revisit)),
  ...(i>0?[a('previous','Previous',()=>introduction(start,ret,i-1,revisit))]:[]),
  ...(i<INTRO.length-1?[a('skip','Skip introduction',start)]:[]),back(ret)]);
}
function help(returnTo){
 learningScreen('How to play','You do not need to know wrestling to play. Choose a short guide, or read the introduction again. You can return to the game whenever you are ready.',[
  a('intro','Read the introduction',()=>introduction(()=>help(returnTo),()=>help(returnTo),0,true)),
  a('controls',keyboardNavigation?'Keyboard controls':'Switch controls',()=>controlHelp(()=>help(returnTo))),
  a('basics','Wrestling words and concepts',()=>basicsHelp(()=>help(returnTo))),
  back(returnTo)]);
}
function controlHelp(ret){
 if(keyboardNavigation){learningScreen('Keyboard controls','Tab and Shift+Tab move focus between choices. Enter or Space activates the focused button. Use Repeat information to hear a screen again. During a live broadcast, focus Pause / help and activate it to stop commentary immediately. With speech off, choose the next commentary manually. I Need Help speaks even with ordinary text to speech off. To use switch scanning, return to the Hub and launch without keyboard mode.',[back(ret)]);return;}
 learningScreen('Switch controls',(M.getSettings().autoScan?'One switch: the highlight moves automatically. If scanning is parked, press your switch to start. Press and release your switch to choose. Press and release your switch to stop a spoken screen description without choosing.':'Two switches: Next switch moves the highlight, Select switch chooses on release. If scanning is parked, press the Select switch to start. Press and release either switch to stop a spoken screen description without choosing.')+' Use Repeat information to hear it again. In Guided mode with speech on, matches play automatically. Press and release '+(M.getSettings().autoScan?'your switch':'the Select switch')+' to open Pause immediately. With speech off, use the next commentary choices. Pause / help is available from decision screens. I Need Help speaks even when ordinary text to speech is off.',[back(ret)]);
}
function basicsHelp(ret,page=0,restoreId=null){
 const i=Math.max(0,Math.min(page,Math.ceil(BASICS.length/3)-1)),rows=BASICS.slice(i*3,i*3+3);
 learningScreen('Wrestling basics','Choose the topic you want explained. Nothing in your career changes while you read.',[
  ...rows.map(x=>a(x.id,x.title,()=>learningScreen(x.title,x.body,[back(()=>basicsHelp(ret,i,x.id))]))),
  ...(i===0?[a('next','More topics',()=>basicsHelp(ret,1))]:[a('previous','Previous topics',()=>basicsHelp(ret,0))]),back(ret)],restoreId);
}

function exit(returnTo){confirm('Exit game?',window.parent===window?'Return to the main menu? Your career is kept.':'Return to the Hub? Your career is kept.','Exit game',()=>{mainMenu();if(window.parent!==window){input.cancel({resetGuard:true});V.cancel();window.parent.postMessage({action:'focusBackButton'},'*');}},returnTo);}
function requestHelp(){
 const offlineSpeech=()=>/(?:^|[?&])hubOffline=1(?:&|$)/.test(window.location?.search||'')||window.navigator?.onLine===false;
 const message='I need help, please! I need help, please!',currentItems=items;
 const fallback=()=>V.speak(message,{force:true,completeUtterance:true});
 clearTimeout(helpNoticeTimer);
 let service=offlineSpeech()?null:window.NarbeCommunicationSpeech;
 try{if(!offlineSpeech()&&window.parent!==window&&window.parent.location.origin===window.location.origin)service=window.parent.NarbeCommunicationSpeech||service;}catch(_){}
 let ticket;
 try{ticket=typeof service?.help==='function'?service.help(fallback,message):service?.isEnabled?.()?service.speak(message):fallback();}catch(_){try{ticket=fallback();}catch(_){}}
 if(!ticket?.finished){try{ticket=fallback();}catch(_){}}
 if(!ticket?.finished){showNotice('Help could not be spoken. Select I Need Help to try again.');return;}
 showNotice('Calling for help…');
 scan.holdForSpeech(ticket);
 const notice=result=>{if(items!==currentItems||ticket!==helpTicket)return;clearTimeout(helpNoticeTimer);const reason=result?.reason;const text=reason==='end'||reason==='ended'?'Help message spoken.':reason==='cancelled'?'Help message stopped.':offlineSpeech()?'Offline device speech unavailable. Help message: I need help, please!':'Help could not be confirmed. Select I Need Help to try again.';showNotice(text);};
 helpTicket=ticket;helpNoticeTimer=setTimeout(()=>notice({reason:'timeout'}),12000);Promise.resolve(ticket.finished).then(notice,()=>notice({reason:'error'}));
}
let helpTicket=null,helpNoticeTimer=null;
function pause(returnTo,restoreId=null){returnFromPause=returnTo;screen('Pause','Your game is waiting. No match time passes here. I Need Help calls out even with text to speech off.',[a('continue','Continue',returnTo),a('help','I Need Help',requestHelp),a('settings','Settings',()=>settings(()=>pause(returnTo,'settings'))),a('mode','Management mode',()=>modeScreen(()=>pause(returnTo,'mode'))),a('learn','How to play / wrestling words',()=>help(()=>pause(returnTo,'learn'))),a('menu','Main menu',()=>confirm('Return to main menu?','Your saved career is kept.','Main menu',()=>mainMenu(),()=>pause(returnTo,'menu'))),a('exit','Exit game',()=>exit(()=>pause(returnTo,'exit')))],{restoreId,pauseMenu:true});}
// Visual preferences are presentation-only; never write the Hub's settings.
const APPEARANCE_KEY='the-office-switch-appearance-v1',HUB_APPEARANCE_KEY='narbe-hub-settings';
const visualOptions={
 highlightColor:['default','blue','green','purple','red','yellow','white','cyan','pink'],
 highlightStyle:['outline','full'],
 textColor:['default','green','purple','red','gold','black','white'],
 bgTheme:['default','ocean','forest','sunset','midnight','rose','sky','cream','mint','lavender','peach'],
 uiSize:['default','large','larger','largest']
};
const visualDefaults={highlightColor:'default',highlightStyle:'full',textColor:'default',bgTheme:'default',uiSize:'default'};
function readVisual(key){try{const value=JSON.parse((key===HUB_APPEARANCE_KEY?localStorage.getItem(key):profileStorage.getItem(key))||'{}');return value&&typeof value==='object'?value:{};}catch(_){return {};}}
let localVisual=readVisual(APPEARANCE_KEY),switchHubDisplay=null;
function receiveHubDisplay(e){
 if(window.parent===window||e.source!==window.parent||e.origin!==location.origin||e.data?.type!=='switch-hub-display-settings-changed')return;
 const p=e.data.settings;
 if(!p||typeof p.highContrast!=='boolean'||typeof p.largeText!=='boolean'||typeof p.reducedMotion!=='boolean'||!['yellow','cyan','white','pink'].includes(p.highlight))return;
 const changed=switchHubDisplay?.reducedMotion!==p.reducedMotion;
 switchHubDisplay={highContrast:p.highContrast,largeText:p.largeText,reducedMotion:p.reducedMotion,highlight:p.highlight};
 applyAppearance();
 if(changed&&p.reducedMotion){betaDisplay?.reset();$('broadcastPicture').hidden=true;}
}
function motionPicture(){return broadcastPicture&&!switchHubDisplay?.reducedMotion;}
function visualValue(field){
 const local=localVisual[field],hub=readVisual(HUB_APPEARANCE_KEY)[field];
 if(switchHubDisplay){if(field==='highlightColor')return switchHubDisplay.highlight;if(field==='uiSize'&&switchHubDisplay.largeText)return 'large';if(field==='textColor'&&switchHubDisplay.highContrast)return 'white';if(field==='bgTheme'&&switchHubDisplay.highContrast)return 'midnight';}
 return visualOptions[field].includes(local)?local:visualOptions[field].includes(hub)?hub:visualDefaults[field];
}
function applyAppearance(){for(const key of Object.keys(visualOptions))document.body.dataset[key]=visualValue(key);document.body.dataset.hubContrast=String(!!switchHubDisplay?.highContrast);document.body.dataset.hubMotion=String(!!switchHubDisplay?.reducedMotion);}
function cycleVisual(key){
 const values=['hub',...visualOptions[key]],i=values.indexOf(localVisual[key]||'hub');
 localVisual={...localVisual,[key]:values[(i+1)%values.length]};
 try{profileStorage.setItem(APPEARANCE_KEY,JSON.stringify(localVisual));}catch(_){}
 applyAppearance();
}
function visualLabel(field){
 const value=visualValue(field),name=value==='default'?'Office default':value[0].toUpperCase()+value.slice(1);
 if(switchHubDisplay&&(field==='highlightColor'||field==='uiSize'&&switchHubDisplay.largeText||['textColor','bgTheme'].includes(field)&&switchHubDisplay.highContrast))return 'Hub ('+name+')';
 return visualOptions[field].includes(localVisual[field])?name:'Use Hub / default ('+name+')';
}
function appearance(returnTo,fresh=true){
 const fields=[['highlightColor','Highlight colour'],['highlightStyle','Highlight style'],['textColor','Text colour'],['bgTheme','Background'],['uiSize','Interface size']];
 screen('Appearance','Choose the appearance that is easiest to read. Use Hub / default inherits available settings on this site, or the Office defaults. Local overrides apply only to Switch Edition.',fields.map(([key,label])=>a(key,label+': '+visualLabel(key),()=>{cycleVisual(key);appearance(returnTo,false);})).concat(graphics?[a('graphics-quality',graphics.label(),()=>{graphics.cycle();appearance(returnTo,false);},'Controls ring image detail only. Low uses fewer pixels; match and commentary are unchanged.')]:[],back(returnTo)),{fresh,announce:fresh});
 refreshSettings=()=>appearance(returnTo,false);
}
// Reset progress (§7): the item arms first and erases only on a second, deliberate select. Any
// other choice, or leaving Settings, disarms it. Only the Switch Edition career is erased.
let resetArm=false;
function resetProgress(){
 active=null;persistMatch();planning=null;planLoadToken++;persistPlanning();
 G.wipe();window.OfficeRingfax?.reset?.();
 screen('Progress reset','Your Switch Edition career has been erased. Your settings and the regular game are unchanged. Start a new career from the main menu.',[a('menu','Main menu',()=>mainMenu())]);
}
// Choice descriptions (§9 "keep it short"). In Short mode a scan step speaks the label and a read of
// at most SPOKEN_CAP words, built from the choice's effects; the screen still shows everything and
// "Details and conversation" reads the choices in full. Full mode speaks every word, as before.
const DESC_KEY='the-office-switch-descriptions-v1',SPOKEN_CAP=15;
let descMode=(()=>{try{return profileStorage.getItem(DESC_KEY)==='full'?'full':'short';}catch(_){return 'short';}})();
function toggleDescriptions(){descMode=descMode==='full'?'short':'full';try{profileStorage.setItem(DESC_KEY,descMode);}catch(_){}}
function wordCount(t){return String(t||'').trim().split(/\s+/).filter(Boolean).length;}
function firstSentence(t){const m=String(t).match(/^.*?[.!?](?=\s|$)/);return (m?m[0]:String(t)).trim();}
function joinSpoken(label,rest){return rest?label+(/[.!?]$/.test(label)?' ':'. ')+rest:label;}
function spokenChoice(x,mode=descMode){
 // Recruitment rows keep financial details on the visual row and inspection screen.
 if(x.scanLabel!=null)return x.scanLabel;
 const full=joinSpoken(x.label,x.hint);
 if(mode==='full'||!x.hint||wordCount(full)<=SPOKEN_CAP)return full;
 if(x.short!=null)return joinSpoken(x.label,x.short);
 return joinSpoken(x.label,firstSentence(x.hint));
}
const SHORT_FIXED={'Wins the crowd':'wins crowd','Stokes the rivalry':'stokes rivalry','Builds credibility':'builds credibility','Big swing either way':'big swing','Small gain':'small gain','Safe bet, small reward':'safe bet','Names the finisher':'names finisher','Goes on the match strip':'on the match strip'};
const SHORT_NOUNS=/^(Crowd|Rivalry|Feud heat|Feud|Production|Promoter|Mic|Morale|Heat|Trust|Fatigue|Damage|Stamina|Momentum|Credibility|Tension|Risk|Injury|Rating|Fee|Purse)\b/;
function compactTag(t){
 if(SHORT_FIXED[t])return SHORT_FIXED[t];
 const w=arrowWords(t);
 return SHORT_NOUNS.test(w)||!/[▲▼]/.test(t)?noteCase(w):w;
}
function cap1(t){return t?t[0].toUpperCase()+t.slice(1):t;}
// Risk first, then a category note, up to three effects, any warning and the fit. When the budget is
// tight the fit and the risk are kept before later effects: they are what change the odds.
function shortRead(label,tags){
 tags=(tags||[]).filter(Boolean);
 const risk=tags.find(t=>RISK_WORDS.includes(t)),fitTag=tags.find(t=>/^(Suits|Wrong for) tonight/.test(t));
 const fit=fitTag?(fitTag.startsWith('Suits')?(/▲▲/.test(fitTag)?'Strong fit tonight':'Good fit tonight'):(/▼▼/.test(fitTag)?'Very poor fit tonight':'Poor fit tonight')):null;
 const labelled=t=>/^[A-Z][^:]*: /.test(t)&&!/[▲▼]/.test(t);
 const warns=tags.filter(labelled).map(t=>t.replace(/^[^:]*: /,'').replace(/\.$/,''));
 const rest=tags.filter(t=>t!==risk&&t!==fitTag&&!labelled(t));
 const effects=rest.filter(t=>/[▲▼]/.test(t)||SHORT_FIXED[t]).map(compactTag),notes=rest.filter(t=>!/[▲▼]/.test(t)&&!SHORT_FIXED[t]).map(compactTag);
 const pick={risk:null,fit:null,eff:[],warn:[],note:[]};
 const build=()=>[pick.risk&&pick.risk+'.',pick.note.length&&cap1(pick.note[0])+'.',pick.eff.length&&cap1(pick.eff.join(', '))+'.',pick.warn.length&&cap1(pick.warn[0])+'.',pick.fit&&pick.fit+'.'].filter(Boolean).join(' ');
 const fits=()=>wordCount(label)+wordCount(build())<=SPOKEN_CAP;
 const tryAdd=(apply,undo)=>{apply();if(!fits())undo();};
 if(risk)tryAdd(()=>pick.risk=risk,()=>pick.risk=null);
 if(fit)tryAdd(()=>pick.fit=fit,()=>pick.fit=null);
 for(const [k,list,n] of [['eff',effects,1],['warn',warns,1],['eff',effects,3],['note',notes,1]])
  for(const x of list){if(pick[k].length>=n)break;if(pick[k].includes(x))continue;tryAdd(()=>pick[k].push(x),()=>pick[k].pop());}
 return build();
}
// Details and conversation: the full text of the choices on screen, and the transcript.
function choiceDetails(rows,history,ret,label='Hear these choices in full'){
 const here=()=>choiceDetails(rows,history,ret,label);
 screen('Details and conversation','Hear the choices in full, with everything the screen shows, or review the conversation so far. Nothing is chosen here.',[
  a('full',label,()=>reportPages('Choices in full',rows.map(x=>x.label+(x.hint?'. '+x.hint:'')),here)),
  ...(history?[a('history','Review conversation',history)]:[]),back(ret)]);
}
function settings(returnTo,fresh=true,restoreId=null){
 if(fresh)resetArm=false;
 const armedNow=resetArm;
 if(armedNow&&restoreId==='reset')V.speak('Reset progress is armed. Choose it again to erase your Switch Edition career. Any other choice cancels.');
 screen('Settings',keyboardNavigation?'Keyboard navigation is active for this Hub session. Your switch scanning preferences remain unchanged.':window.NarbePlatform.settings.hasHubParent()?'Access settings are shared with your game hub.':'Access settings are saved in this browser on this site. Settings from a Hub on another site cannot be copied automatically.',[
 a('tts','Text to Speech: '+(V.getSettings().ttsEnabled?'On':'Off'),()=>{V.toggleTTS();settings(returnTo,false);}),
 a('voice','Voice: '+V.getVoiceDisplayName(V.getCurrentVoice()),()=>{V.cycleVoice();settings(returnTo,false);}),
 a('broadcast-length','Broadcast length: '+broadcastName(),()=>{cycleBroadcastLength();settings(returnTo,false);},'Condensed or Highlights shortens the commentary, not the match. Full plays every line.'),
 a('picture','BETA-VISION: '+(broadcastPicture?'On':'Off'),()=>{toggleBroadcastPicture();settings(returnTo,false);},'Animated ring footage follows the actual match commentary. Turn it off for commentary only.'),
 a('appearance','Appearance',()=>appearance(()=>settings(returnTo,true,'appearance'))),
 a('descriptions','Choice descriptions: '+(descMode==='full'?'Full':'Short'),()=>{toggleDescriptions();settings(returnTo,false);},'Short reads each choice’s name and key effects while scanning. Full reads every word. The screen always shows everything.'),
 ...(!keyboardNavigation?[a('auto','Auto Scan: '+(M.getSettings().autoScan?'On — One Switch':'Off — Two Switches'),()=>{if(M.getSettings().autoScan)confirm('Use two switches?','You will need one switch to move the highlight (Next) and another to choose (Select). Cancel if you only use one switch.','Use two switches',()=>{M.setAutoScan(false);settings(returnTo,true,'auto');},()=>settings(returnTo,true,'auto'));else{M.setAutoScan(true);settings(returnTo,false);}}),
 a('speed','Scan Speed: '+M.getScanInterval()/1000+' seconds',()=>{M.cycleScanSpeed();settings(returnTo,false);})]:[]),
 ...(G.hasSave()?[a('reset','Reset progress'+(armedNow?': armed — choose again to erase':''),()=>{if(resetArm){resetArm=false;resetProgress();return;}resetArm=true;settings(returnTo,false,'reset');},armedNow?'This erases your Switch Edition career. Any other choice cancels.':'Choose once to arm, then again to erase your Switch Edition career. Settings and the regular game are kept.')]:[]),
 back(returnTo)],{fresh,announce:fresh,restoreId});
 refreshSettings=()=>settings(returnTo,false);
}
function desk(note='',restoreId=null,full=false){
 if(s()?.switchAfter||s()?.after?.autonomous){afterScreen();return;}
 if(active){matchScreen(note);return;}
 if(TAGS&&s()?.tagBookings?.active){tagMatch(note);return;}
 if(resumeTagAfter())return;
 if(planning&&planning.room&&s().card.some(c=>c.id===planning.cid)){if(planning.onMic)preMatch();else roomScreen();return;}
 const underway=tagPending().find(c=>c.plan||c.promoState);if(underway){tagNight(underway);return;}
 if(s().switchWeekReview?.pending){weeklyReview();return;}
 if(s().over){screen('Career ended','Your career has ended. You can review the final balance or start again.',[a('new','Main menu',()=>mainMenu()),a('pause','Pause',()=>pause(()=>desk()))]);return;}
 if(guided()&&!full){guidedDesk(note);return;}
 const n=G.pending().length,b=G.officeBrief();
 const list=[a('inbox',n?'Inbox — '+n+' decisions waiting':'Inbox',()=>inbox()),a('stable',s().roster.length?'Manage your stable':'Sign your first wrestler',()=>stable()),...(TAGS?[a('tags','Tag teams',()=>tagTeams())]:[]),a('offers','Booking offers — '+(b.today.length+b.deadline.length)+' urgent',()=>offers()),a('week',s().card.length||tagPending().length?'Prepare for match night':'Advance the week',()=>advance()),a('brief','Weekly briefing',()=>weeklyBrief(()=>desk('','brief',true))),a('more','More office options',()=>more()),...(guided()?[a('guide','Back to Guided office',()=>guidedDesk())]:[])];
 screen('Your desk',(note?note+'\n\n':'')+s().identity.stable+'. '+s().roster.length+' wrestlers under contract. '+(s().card.length+tagPending().length)+' '+plural(s().card.length+tagPending().length,'match','matches')+' booked. '+n+' messages need a decision. '+money(b.after)+' projected bank balance after signed purses and costs.',list,{restoreId});
}
// The guide is a presentation of actual career decisions, not an autoplay manager.
function modeScreen(ret){
 screen('Management mode','Guided: Dennis brings you important decisions. Full: choose every task through the office. Both use the same rules, wrestlers and finances.',[
 a('guided','Guided management'+(guided()?' — selected':''),()=>setMode('guided',ret)),
 a('full','Full management'+(!guided()?' — selected':''),()=>setMode('full',ret)),
 ...(s()&&!s().over?[a('difficulty','Career difficulty: '+difficultyName(),()=>difficultyScreen(()=>modeScreen(ret)))]:[]),a('delegation','Routine delegation: '+(routineDelegation()?'On':'Off'),()=>delegationSettings(()=>modeScreen(ret))),back(ret)]);
}
function difficultyScreen(ret){
 const current=difficultyName();
 const choose=mode=>{
  if(difficultyName().toLowerCase()===mode){ret();return;}
  confirm('Change career difficulty?',mode==='relaxed'?'Future weekly settlements restore the bank to at least £750. Match results, wages, injuries and other consequences do not change.':'Financial support stops from the next settlement. Bankruptcy is possible again. Previous support is not reversed.',mode==='relaxed'?'Use relaxed mode':'Use standard mode',()=>{if(mode==='relaxed')s().switchDifficulty='relaxed';else delete s().switchDifficulty;G.save();ret();},()=>difficultyScreen(ret));
 };
 screen('Career difficulty','Current: '+current+'. Standard uses the original financial rules. Relaxed keeps the career going with a minimum £750 balance after weekly settlement. You can wait a week without a roster to recover. Spending is still limited by available cash; no matches, training or contracts are automatically decided.',[
 a('standard','Standard'+(current==='Standard'?' — selected':''),()=>choose('standard')),
 a('relaxed','Relaxed'+(current==='Relaxed'?' — selected':''),()=>choose('relaxed')),back(ret)]);
}
function setMode(mode,ret){
 managementMode=mode;try{profileStorage.setItem(MODE_KEY,mode);}catch(_){}
 ret();
}
function guideState(){
 if(s().switchGuide?.period!==G.abs())s().switchGuide={period:G.abs(),reviewed:[]};
 return s().switchGuide;
}
function guideMark(id){const g=guideState();if(!g.reviewed.includes(id))g.reviewed.push(id);G.save();}
// Dennis ranks genuine opportunities; recommendations never spend money or
// commit a wrestler. Scouting scores use only the available estimated bands.
function guideRecruitOptions(state,initial=false){
 if(initial)return G.signingRecommendations();
 const reserve=750;
 const estimate=(w,k)=>{const b=G.scoutBand(w,k);return (b.lo+b.hi)/2;};
 const entries=state.free.map(w=>({w,f:G.signingForecast(w.id)})).filter(x=>x.f?.affordable);
 const pool=entries.filter(({f})=>f.afterWeek>=Math.max(reserve,f.weeklyCost));
 return pool.map(({w,f})=>({w,f,score:estimate(w,'ring')+estimate(w,'psych')+estimate(w,'safe')-w.fee/10-w.wage/2+(state.roster.length&&!state.roster.some(x=>D.divisionOf(x)===D.divisionOf(w))?12:0)}))
  .sort((a,b)=>b.score-a.score||a.w.fee-b.w.fee||a.w.id.localeCompare(b.w.id));
}
function guideExpansion(state,seen){
 if(!state.roster.length||state.roster.length>=5||seen.has('expansion'))return null;
 // Do not rely on projected purses or future Relaxed support to pay fees.
 const target=state.cash>=4000?5:state.cash>=2500?4:state.cash>=1500?3:2;
 if(state.roster.length>=target)return null;
 return guideRecruitOptions(state)[0]||null;
}
function guideTrainingAdvice(w){
 const existing=G.trainingAdvice(w).filter(x=>x.priority==='urgent');
 if(w.injury||w.program)return existing;
 if(w.training!=='rest'&&w.fatigue>=45){
  return [{priority:'urgent',kind:'focus',value:'rest',title:'Give them a rest',why:w.short+' has '+w.fatigue+' fatigue. Rest this week helps protect future performances; training while tired can make recovery harder.'}];
 }
 if(w.training==='rest'&&w.fatigue<=25){
  if(w.intensity==='hard')return [{priority:'urgent',kind:'intensity',value:'light',title:'Reduce the next training load',why:w.short+' has recovered. Switch to light drills before restarting skill training.'}];
  const focus=w.style==='Spectacle'&&w.safe<65?'safe':w.psych<65?'psych':'ring';
  return [{priority:'urgent',kind:'focus',value:focus,title:'Resume skill training',why:w.short+' has recovered to '+w.fatigue+' fatigue. Resume '+D.TRAINING[focus].name.toLowerCase()+' training to develop their skills.'}];
 }
 return existing;
}
function guideOffer(state,brief,seen,now){
 const urgent=new Set([...brief.today,...brief.deadline].map(x=>x.id));
 const special=new Set(['Regional Showcase','Television Audition','Season Finale','Title match','Title defence']);
 const rows=state.offers.filter(o=>!(TAGS&&TB.isTagOffer(o))&&!seen.has('offer:'+o.id)&&(urgent.has(o.id)||(o.eventAbs>now&&o.eventAbs<=now+2&&(special.has(o.tag)||o.title||o.pid==='union'))));
 const score=({o,w,p,pay})=>pay-w.fatigue*4+(D.STYLE_PLAN[w.style]===p.likes?80:0)+(o.pid==='union'&&!state.goals?.union?150:0)+(o.title?100:0);
 const candidates=rows.flatMap(o=>{
  const p=G.P(o.pid);if(!p)return [];
  return G.offerCandidates(o).map(w=>{
   // Programmes advertise the combined purse; compare a per-match average.
   const n=o.programme?.beats?.length||1,pay=o.programme?OfficeProgrammes.totalPurse(o,w)/n:G.purse(o,w);
   const today=o.eventAbs===now||o.programme?.beats?.some(b=>b.at===now);
   return {o,w,p,pay,today,fit:D.STYLE_PLAN[w.style]===p.likes};
  });
 });
 return candidates.sort((a,b)=>Number(!!b.today)-Number(!!a.today)||score(b)-score(a)||a.o.id.localeCompare(b.o.id)||a.w.id.localeCompare(b.w.id))[0]||null;
}
function guideObjective(state){
 const goals=G.goalList(),goal=id=>goals.find(g=>g.id===id);
 if(state.season===1&&state.week<=4&&!state.monthReview){
  const m=G.monthStatus(),need=[];
  if(!m.okMatch)need.push('a three-star match');
  if(!m.passed){if(!m.cash)need.push('£750 in the bank');if(!m.rep)need.push('reputation 30');if(!m.developed)need.push('two skill points for one wrestler');}
  if(m.passed)return 'The first-month targets are currently met. Keep enough cash for weekly costs.';
  return 'First-month review: a three-star match plus two of cash £750, reputation 30 and two skill points for one wrestler. '+(need.length?'Still to work on: '+need.join(', ')+'.':'');
 }
 if(!goal('union')?.done){
  const p=G.P('union');
  if(p&&state.rep<p.minRep)return 'Next step towards Grand Union: reputation '+state.rep+' of '+p.minRep+' needed to qualify for offers. Good matches build reputation.';
  return 'Next objective: secure a Grand Union booking when an eligible offer appears.';
 }
 if(!goal('four')?.done)return 'Next objective: produce a four-star match. Choose a style that suits the wrestlers and keep them fit.';
 if(!goal('rep')?.done)return 'Next objective: '+goal('rep').text+'.';
 if(!goal('solvent')?.done)return 'Next objective: restore a positive bank balance.';
 return 'Season objectives are currently met. Keep the stable healthy and profitable.';
}
function guidePlan(w,p,options){
 const preferred=D.STYLE_PLAN[w.style],id=(w.fatigue>=78||w.injury)?'safe':preferred||p.likes||'story';
 return options.find(x=>x.id==='plan_'+id)||options.find(x=>x.id==='plan_'+p.likes)||options[0];
}
function guidedDesk(note=''){
 if(s()?.switchAfter||s()?.after?.autonomous||active||s()?.tagBookings?.active||planning?.room){desk(note);return;}
 if(resumeTagAfter())return;
 const underway=tagPending().find(c=>c.plan||c.promoState);if(underway){tagNight(underway);return;}
 const g=guideState(),seen=new Set(g.reviewed),b=G.officeBrief();
 const office=()=>desk('','',true),moreChoice=a('office','Full office / settings',office);
 const pending=G.pending()[0];
 if(pending){
  const body=(Array.isArray(pending.body)?pending.body.join('\n'):pending.body||'');
  pending.read=true;G.save();
  const rows=(pending.options||[]).map(o=>a(o.id,o.label+(o.hint?'. '+o.hint:''),()=>{
   const result=G.answer(pending.id,o.id);
   if(!pending.answer){screen('Response unavailable',String(result),[back(()=>guidedDesk())]);return;}
   guidedDesk('Decision recorded: '+(pending.outcome||'Response recorded.'));
  }));
  screen(pending.subject,(note?note+'\n':'')+pending.from+'. '+body,rows.concat(moreChoice));return;
 }
 if(!s().roster.length){
  const choices=guideRecruitOptions(s(),true).slice(0,3);
  screen('Dennis: build your stable',(note?note+'\n':'')+'We need wrestlers before we can book a show. I have compared estimated skills, signing fees and wages. '+(choices.length?'Each suggested recruit leaves at least two full weeks of running costs without match income. Review one or browse all free agents.':'No recruit currently leaves two weeks of running costs. Browse all free agents to assess tighter options.'),[
   ...choices.map(({w,f,label})=>({...a(w.id,w.name+' — '+w.style+', '+money(w.fee),()=>signProfile(w,()=>guidedDesk()),recruitHint(w,f,label)),scanLabel:w.name+', '+w.style})),a('scout','Browse all free agents',()=>scout(()=>guidedDesk())),...(s().switchDifficulty==='relaxed'?[a('wait','Wait until next week',advance,'No roster required in Relaxed. Weekly support still applies.')]:[]),moreChoice]);return;
 }
 const urgent=s().roster.flatMap(w=>guideTrainingAdvice(w).filter(x=>x.priority==='urgent'&&!seen.has('training:'+w.id+':'+x.title)).map(x=>({w,x})))[0];
 if(urgent){
  const {w,x}=urgent,id='training:'+w.id+':'+x.title,methods={focus:G.setTraining,intensity:G.setIntensity,session:G.setSession};
  const go=()=>{guideMark(id);guidedDesk();};
  const choices=[];
  if(methods[x.kind])choices.push(a('apply','Apply: '+x.title,()=>confirm('Change training?',x.why,'Apply recommendation',()=>{const e=methods[x.kind](w.id,x.value);if(e){screen('Training unavailable',e,[back(()=>guidedDesk())]);return;}guideMark(id);guidedDesk('Training updated for '+w.short+'.');},()=>guidedDesk())));
  choices.push(a('keep','Keep current arrangements',go),a('review','Review wrestler development',()=>{guideMark(id);training(w,()=>guidedDesk());}),moreChoice);
  screen('Dennis: '+x.title,(note?note+'\n':'')+x.why,choices,{portrait:w});return;
 }
 const expansion=guideExpansion(s(),seen);
 if(expansion){
  const {w,f}=expansion,skip=()=>{guideMark('expansion');guidedDesk();};
  screen('Dennis: grow your stable',(note?note+'\n':'')+'A larger team can take more bookings and let tired wrestlers rest. '+w.name+' is a promising recruit for '+money(w.fee)+', with wages of '+money(w.wage)+' a week. Estimated cash after signing and weekly costs: '+money(f.afterWeek)+', before any match income. Keep a reserve for quiet weeks.',[
   a('review','Review '+w.name+' for signing',()=>{guideMark('expansion');signProfile(w,()=>guidedDesk());}),
   a('skip','Keep the current stable this week',skip),moreChoice],{portrait:w});return;
 }
 const recommended=guideOffer(s(),b,seen,G.abs());
 if(recommended){
  const {o,w,p,fit,pay}=recommended,f=G.F(o.rid),id='offer:'+o.id,skip=()=>{guideMark(id);guidedDesk();};
  const candidates=G.offerCandidates(o);
  const reasons=[o.programme?'Average match pay '+money(pay)+'.':'',fit?'Their style suits this promoter.':'',o.pid==='union'&&!s().goals?.union?'This helps meet the Grand Union objective.':'',o.title?'This is a championship opportunity.':'',w.fatigue>=65?'Fatigue is high; consider leaving this offer or choosing another wrestler.':''].filter(Boolean).join(' ');
  screen('Dennis: booking opportunity',(note?note+'\n':'')+p.name+' has an invitation against '+(f?.name||'an opponent')+'. I suggest '+w.name+' based on match pay, condition and promoter fit. '+bookingTerms(o,w)+' '+(recommended.today?'This week.':'Future booking; condition can change.')+' Fatigue '+w.fatigue+'. '+reasons,[
   ...(!o.talk||['start','done'].includes(o.talk.step)?[a('accept','Accept offered terms',()=>signBooking(o,w,()=>guidedDesk()))]:[]),
   a('review','Review / negotiate offer',()=>offerTerms(o,w,()=>guidedDesk())),
   ...(candidates.length>1?[a('other','Choose another wrestler',()=>offer(o,()=>guidedDesk()))]:[]),
   a('skip','Leave offer for now',skip),moreChoice],{portrait:w});return;
 }
 const tagOffered=TAGS?s().offers.find(o=>TB.isTagOffer(o)&&!seen.has('offer:'+o.id)&&TB.offers(s(),o.a).some(x=>x.id===o.id)):null;
 if(tagOffered){const id='offer:'+tagOffered.id;
  screen('Dennis: a tag team offer',(note?note+'\n':'')+tagOfferLabel(tagOffered)+'. '+money(TB.offers(s(),tagOffered.a).find(x=>x.id===tagOffered.id).purse)+' for the team.',[
   a('review','Review the tag offer',()=>{guideMark(id);tagOffer(tagOffered,()=>guidedDesk());}),a('skip','Leave it for now',()=>{guideMark(id);guidedDesk();}),moreChoice]);return;}
 const tagNights=tagPending().length;
 screen(s().card.length||tagNights?'Dennis: ready for match night':'Dennis: the week is ready',(note?note+'\n':'')+(s().card.length+tagNights)+' '+plural(s().card.length+tagNights,'match','matches')+' booked. '+money(b.after)+' projected balance after costs. '+(b.today.length+b.deadline.length?'There are still '+(b.today.length+b.deadline.length)+' unsigned urgent invitations. ':'')+'Existing training plans continue. '+guideObjective(s())+' Nothing is automatically signed or spent.',[
 a('continue',s().card.length||tagNights?'Start match night':'Finish the week',advance),a('stable','Review your stable',()=>stable(()=>guidedDesk())),...(TAGS?[a('tags','Tag teams',()=>tagTeams(()=>guidedDesk()))]:[]),a('ringfax','Read Ringfax',()=>ringfaxHome(()=>guidedDesk())),a('brief','Weekly briefing',()=>weeklyBrief(()=>guidedDesk())),moreChoice]);
}
// Optional current-week briefing, not the after-match settlement review.
function weeklyBrief(ret,restoreId=null){
 const state=s(),pending=G.pending().map(m=>{
  const wageRequest=G.isWageRequest(m);
  return {...m,wageRequest,staleWage:wageRequest&&!!G.wageReviewAvailable(m.args?.[0],{demand:true,request:m}).error};
 });
 const {priorities,promises}=window.OfficeWeeklyBrief.build({state,now:G.abs(),office:G.officeBrief(),budget:G.weeklyBudget(),pending,ambitionKinds:window.OfficeAmbitions?.KINDS});
 const here=(id=null)=>weeklyBrief(ret,id),actions={
  inbox:()=>inbox(()=>here('inbox')),finances:()=>finances(()=>here('finances')),
  stable:()=>stable(()=>here('stable')),bookings:()=>offers(()=>here('bookings')),
  promises:()=>reviewBriefPromises(promises,()=>here('promises')),
  recovery:row=>{const w=G.W(row.wid);if(w)training(w,()=>here('recovery'));else here();},ready:ret,
 };
 screen('Dennis: weekly briefing','Season '+state.season+', week '+state.week+'. Priorities from the actual office. Nothing is decided for you.\n'+priorities.map(row=>row.detail).join('\n'),
  [...priorities.map(row=>a(row.id,row.label,()=>actions[row.id](row))),back(ret)],{restoreId});
}
function reviewBriefPromises(rows,ret){
 paged('Outstanding promises',rows,0,(p,backToList)=>screen(p.person+' — promise',p.what+'. '+p.deadline+'. This is an open obligation, not a new request. It is settled by the game’s existing match and career rules.',[
  a('review',p.kind==='team'?'Review tag team':'Review wrestler',()=>{
   if(p.kind==='team'){const t=window.OfficeTagTeams?.get(s(),p.who);if(t)tagTeam(t,backToList);else backToList();}
   else{const w=G.W(p.who);if(w)profile(w,backToList);else backToList();}
  }),back(backToList)]),ret,p=>p.person+' — '+p.what);
}
function more(){screen('More office options',summary(),[a('finances','Finances and objectives',finances),a('circuit','The circuit',()=>circuit(()=>more())),a('results','Recent results',()=>results()),a('progress','Career progress',()=>careerProgress()),a('ringfax','Ringfax',()=>ringfaxHome(more)),a('mode','Management mode: '+(guided()?'Guided':'Full'),()=>modeScreen(more)),a('pause','Pause / settings',()=>pause(()=>more())),back(()=>desk('','more',true))]);}
// Ringfax is read-only; keep the existing editorial generator and quiz rules.
const RF=window.OfficeRingfax;
const rfKicker='RINGFAX · REGIONAL WRESTLING TELETEXT';
function ringfaxHome(ret){
 screen('Ringfax — page 100','Season '+s().season+', week '+s().week+'. News, opinions and the weekly wrestling quiz. The career waits while you read.',[
  a('news','News and results',()=>ringfaxDirectory('News and results',[101,102,103,104,105,200,201],ret)),
  a('features','Features and fan letters',()=>ringfaxDirectory('Features and fan letters',[300,301,302,500,501,502,503,504],ret)),
  a('archive','Ringfax archive',()=>ringfaxDirectory('Ringfax archive',[506,507,508,509,510,511,512],ret)),
  a('rankings','Championships and rankings',()=>ringfaxRankings(ret)),
  a('quiz','Weekly wrestling quiz',()=>ringfaxQuiz(ret)),a('pause','Pause / settings',()=>pause(()=>ringfaxHome(ret))),back(ret)],{kicker:rfKicker});
}
function ringfaxDirectory(title,numbers,ret,page=0,restoreId=null){
 const pages=RF.build(s()),count=Math.ceil(numbers.length/3),i=Math.max(0,Math.min(page,count-1));
 const rows=numbers.slice(i*3,i*3+3).filter(n=>pages[n]).map(n=>a('rf'+n,pages[n].title,()=>ringfaxArticle(n,()=>ringfaxDirectory(title,numbers,ret,i,'rf'+n))));
 screen(title,'Ringfax index. Page '+(i+1)+' of '+count+'.',[
  ...rows,...(i+1<count?[a('next','More articles',()=>ringfaxDirectory(title,numbers,ret,i+1))]:[]),
  ...(i>0?[a('previous','Previous articles',()=>ringfaxDirectory(title,numbers,ret,i-1))]:[]),back(()=>ringfaxHome(ret))],{kicker:rfKicker,restoreId});
}
function ringfaxParagraphs(rows){
 const lines=[];let text='',colour=null;
 const flush=()=>{if(text)lines.push(text);text='';colour=null;};
 for(const row of rows){
  const value=String(row.text||'').trim();
  if(!value||/^[-=]+$/.test(value)){flush();continue;}
  if(colour!==row.colour)flush();
  text+=(text?' ':'')+value;colour=row.colour;
 }
 flush();return lines;
}
function ringfaxArticle(number,ret,page=0){
 const article=RF.build(s())[number];if(!article){ret();return;}
 // Retain authored subpage boundaries; ordinary articles use the same
 // 17-row partition as Ringfax. Pages never advance while being read.
 const rows=article.lines||[],chunks=article.subpages||Array.from({length:Math.max(1,Math.ceil(rows.length/17))},(_,i)=>rows.slice(i*17,i*17+17));
 const i=Math.max(0,Math.min(page,chunks.length-1)),body=ringfaxParagraphs(chunks[i]).join('\n');
 screen(article.title,body+(chunks.length>1?'\nPage '+(i+1)+' of '+chunks.length+'.':''),[
  ...(i+1<chunks.length?[a('next','Next page',()=>ringfaxArticle(number,ret,i+1))]:[]),
  ...(i>0?[a('previous','Previous page',()=>ringfaxArticle(number,ret,i-1))]:[]),
  a('repeat','Read page again',()=>ringfaxArticle(number,ret,i)),back(ret)],{kicker:rfKicker+' · '+number});
}
function ringfaxRankings(ret,restoreId=null){
 const promos=s().promoters||D.PROMOS;
 screen('Championships and rankings','Choose a promotion. These are the current circuit records, not predictions.',promos.map(p=>a(p.id,p.name,()=>ringfaxDivision(p,ret))).concat(back(()=>ringfaxHome(ret))),{kicker:rfKicker,restoreId});
}
function ringfaxDivision(p,ret,restoreId=null){
 screen(p.name,'Choose a division.',D.DIVISION_ORDER.map(div=>a(div,D.DIVISIONS[div].name+' division',()=>ringfaxLadder(p,div,ret))).concat(window.OfficeTagCircuit?.enabled(p.id)?[a('tags','Open tag division',()=>tagPyramid(p,()=>ringfaxDivision(p,ret,'tags')))]:[],back(()=>ringfaxRankings(ret,p.id))),{kicker:rfKicker,restoreId});
}
function ringfaxRankData(state,pid,div){
 if(div==='tags'){const q=tagPyramidData(state,pid);return {champion:q.champion,lines:q.rows.map(x=>x.label)};}
 const rows=window.OfficeTerritory.promotionRank(pid,div,state.territory,state);
 const holder=state.territory?.titles?.[pid]?.[div]?.holder;
 const name=holder?(rows.find(w=>w.id===holder)?.name||D.findWrestler?.(holder)?.name||holder):'Vacant';
 return {champion:name,lines:rows.map((w,i)=>(i+1)+'. '+w.name+(w.owned?' — your stable':'')+(w.champion?' — champion':''))};
}
function ringfaxLadder(p,div,ret,page=0){
 const rank=ringfaxRankData(s(),p.id,div),count=Math.max(1,Math.ceil(rank.lines.length/5)),i=Math.max(0,Math.min(page,count-1));
 const rows=rank.lines.slice(i*5,i*5+5);
 screen(p.name+' — '+D.DIVISIONS[div].name,'Champion: '+rank.champion+'.\n'+(rows.length?rows.join('\n'):'No rankings recorded.')+'\nPage '+(i+1)+' of '+count+'.',[
  ...(i+1<count?[a('next','Next rankings',()=>ringfaxLadder(p,div,ret,i+1))]:[]),
  ...(i>0?[a('previous','Previous rankings',()=>ringfaxLadder(p,div,ret,i-1))]:[]),back(()=>ringfaxDivision(p,ret,div))],{kicker:rfKicker});
}
function ringfaxQuiz(ret){
 // Use the actual quiz API. Reopening page 777 in the same week does not
 // reset an attempt; the shared module rotates questions on week changes.
 RF.press('go',777,s());
 const info=RF.quizInfo(),q=RF.quizQuestions[info.index],again=()=>ringfaxQuiz(ret);
 const act=(action,value)=>()=>{if(RF.press(action,value,s()))again();};
 let title='Ringfax weekly quiz',body='Twelve wrestling questions. Checkpoints after questions four and eight. No effect on your career.',choices=[];
 if(info.stage==='question'){
  title='Question '+(info.index+1)+' of '+info.total;body=q.q;
  choices=q.a.map((label,i)=>a('quiz-'+i,label,act('quiz-answer',i)));
 }else if(info.stage==='wrong'){
  title='You have been bodyslammed!';body='Correct answer: '+q.a[q.correct]+'. Retry from question '+(info.checkpoint+1)+'.'+(info.reveal?' '+q.fact:'');
  choices=[a('retry','Try again',act('quiz-retry')),a('reveal',info.reveal?'Hide trivia':'Reveal trivia',act('quiz-reveal'))];
 }else if(info.stage==='won'){
  title='You are the Quiz Champion!';body='All '+info.total+' questions answered. Wrong turns: '+info.misses+'. A main-event performance!';
  choices=[a('again','Play again',act('quiz-start')),a('rules','Rules',act('quiz-rules'))];
 }else if(info.stage==='rules'){
  title='Quiz rules';body='Select one answer. An incorrect answer sends you back to the last checkpoint when you retry. Reveal the trivia fact if you like. No timer, no money at stake.';
  choices=[a('start','Start quiz',act('quiz-start')),a('intro','Back to quiz introduction',act('quiz-back'))];
 }else choices=[a('start','Start quiz',act('quiz-start')),a('rules','How to play',act('quiz-rules'))];
 screen(title,body,[...choices,back(()=>ringfaxHome(ret))],{kicker:rfKicker+' · 777'});
}
function budgetSummary(b=G.weeklyBudget()){return 'Bank '+money(b.cash)+'. Weekly bill '+money(b.total)+': wages '+money(b.wages)+', overheads '+money(b.overhead)+', training and coach '+money(b.training)+'. The bank covers '+b.runway+' full '+plural(b.runway,'week')+' of costs with no match income.';}
function finances(ret=more){const here=()=>finances(ret);screen('Finances and objectives',budgetSummary()+'\n'+G.goalList().map(x=>(x.done?'Complete: ':'Open: ')+x.text).join('\n'),[back(ret),a('pause','Pause',()=>pause(here))]);}
function paged(title,rows,page,open,returnTo,describe=x=>x.name,restoreId=null,scanDescribe=null){
 const count=3,pages=Math.max(1,Math.ceil(rows.length/count));page=Math.max(0,Math.min(pages-1,page));
 screen(title,rows.length?rows.length+' entries. Page '+(page+1)+' of '+pages+'.':'Nothing to review.',[
 ...rows.slice(page*count,page*count+count).map(x=>({...a(x.id,describe(x),()=>open(x,()=>paged(title,rows,page,open,returnTo,describe,x.id,scanDescribe))),...(scanDescribe?{scanLabel:scanDescribe(x)}:{})})),
 ...(pages>1?[a('next','Next page',()=>paged(title,rows,(page+1)%pages,open,returnTo,describe,null,scanDescribe))]:[]),
 back(returnTo)],{restoreId});
}
function inbox(ret=()=>desk('','inbox',true)){const rows=[...s().inbox].sort((x,y)=>Number(y.kind==='decision'&&!y.answer)-Number(x.kind==='decision'&&!x.answer));paged('Inbox',rows,0,message,ret,m=>m.subject+(m.kind==='decision'&&!m.answer?' — reply needed':''));}
function message(m,returnTo){m.read=true;G.save();screen(m.subject,m.from+'.\n'+(Array.isArray(m.body)?m.body.join('\n'):m.body||'')+(m.outcome?'\nOutcome: '+m.outcome:''),[...(m.kind==='decision'&&!m.answer?(m.options||[]).map(o=>a(o.id,o.label+(o.hint?'. '+o.hint:''),()=>{const result=G.answer(m.id,o.id);if(!m.answer){screen('Response unavailable',String(result),[back(()=>message(m,returnTo))]);return;}screen('Response recorded',m.outcome||'Decision recorded.',[back(returnTo)]);})):[]),...(Array.isArray(m.sections)&&m.sections.length?[a('sections','Read the report — '+m.sections.length+' sections',()=>reportSections(m,returnTo))]:[]),a('repeat','Repeat message',()=>message(m,returnTo)),back(returnTo)]);}
function reportSections(m,returnTo){paged(m.subject,m.sections.map((x,i)=>({...x,id:'section'+i})),0,(x,ret)=>reportPages(x.title,x.lines||[],ret),()=>message(m,returnTo),x=>x.title+' — '+(x.lines||[]).length+' '+((x.lines||[]).length===1?'item':'items'));}
// People (Switch catch-up S4): the desktop's locker room, wrestler profile and records, read as
// text. Every line comes from existing career state; nothing here changes the career.
const plural=(n,one,many=one+'s')=>n===1?one:many;
function periodText(abs){return Number.isFinite(abs)&&abs>0?'season '+(Math.floor((abs-1)/16)+1)+' week '+((abs-1)%16+1):'an earlier week';}
function personName(id){return window.OfficeTagTeams?.get(s(),id)?.name||(G.W(id)||G.F(id)||D.findWrestler?.(id))?.name||'a former wrestler';}
function promoName(pid){return D.PROMOS.find(p=>p.id===pid)?.name||'another promotion';}
function beltName(pid,div){return div==='tags'?(window.OfficeTagCircuit?.belt?.(pid)?.name||'Tag Team Championship'):(D.belt?.(pid,div)?.name||'Championship');}
function temperamentText(w){
 if(!Number.isFinite(w.ego)||!Number.isFinite(w.pro))return '';
 return (w.ego>=75?'Proud. Resents being told what to do.':w.ego>=60?'Has opinions about how matches should go.':'Takes direction well.')+' '+(w.pro>=85?'Will never break a finish.':w.pro<60?'Unpredictable under pressure.':'Reliable.');
}
// Use the same plain-language definitions as the desktop. The report is
// paged, spoken, and has a Back option; opening it never changes the career.
function attributeHelp(keys,ret,scouting=false){
 const lines=keys.map(key=>{const h=D.ATTRIBUTE_HELP[key];return h.label+': '+h.text;});
 if(scouting)lines.push(D.SCOUT_RATING_HELP);
 reportPages('Wrestler attribute guide',lines,ret);
}
function skillLines(w){
 const start=w.startSkills||{},A=X.GRAPH?.A||{};
 const v=(label,k)=>label+' '+(Number.isFinite(w[k])?w[k]:'not known')+(Number.isFinite(w[k])&&w[k]-(start[k]??w[k])>0?', up '+(w[k]-start[k])+' since signing':'');
 const learned=(w.learned||[]).map(id=>A[id]?.name||id),mic=Object.keys(G.MIC_STYLES||{}).filter(k=>G.micLevel(w,k)>0);
 const signature=(D.PROFILES?.[w.id]?.signature||[]).map(id=>A[id]?.name).filter(Boolean),plan=D.PLANS?.[D.STYLE_PLAN?.[w.style]];
 return ['In the ring: '+[v('ring','ring'),v('psychology','psych'),v('safety','safe')].join('; ')+'.',
  'On the microphone: '+v('microphone','mic')+'; heat '+(Number.isFinite(w.heat)?w.heat:'not known')+'.',
  ...(Number.isFinite(w.fatigue)?['Condition: fatigue '+w.fatigue+', morale '+w.morale+', loyalty '+w.loyal+'.']:[]),
  ...(temperamentText(w)?['Character: ego '+w.ego+', professionalism '+w.pro+'. '+temperamentText(w)]:[]),
  ...(learned.length?['Learned moves: '+learned.join(', ')+'.']:[]),
  ...(mic.length?['Microphone work: '+mic.map(k=>G.MIC_STYLES[k].toLowerCase()+(G.micLevel(w,k)>=2?' (sharp)':'')).join(', ')+'.']:[]),
  'Finisher: '+(w.finisher||'not recorded')+'.'+(plan?' Best game plan: '+plan.name.toLowerCase()+'.':'')+(signature.length?' Signature moves: '+signature.join(', ')+'.':''),
  ...(w.prepHistory?.length?['Last completed training: '+w.prepHistory[0].focus+', plus '+w.prepHistory[0].gains+', '+periodText(w.prepHistory[0].week)+'.']:[])];
}
function recordLines(id){
 const r=G.careerRecord(s(),id),out=[r.matches+' recorded '+plural(r.matches,'match','matches')+': '+r.wins+' '+plural(r.wins,'win')+', '+r.losses+' '+plural(r.losses,'loss','losses')+', '+r.noContests+' no '+plural(r.noContests,'contest')+'. Player and circuit matches since '+periodText(r.fromWeek||1)+'.'];
 if(r.matches)out.push('Average '+ratingText(r.starSum/r.matches)+'. '+r.fourPlus+' rated four stars or better.');
 if(r.prior)out.push('Earlier save counters: '+r.prior.matches+' matches, '+r.prior.wins+' recorded wins. Results before this record began are incomplete.');
 if(r.bestMatch)out.push('Best match: '+ratingText(r.bestMatch.stars)+', '+periodText(r.bestMatch.week)+' at '+promoName(r.bestMatch.pid)+', against '+r.bestMatch.opponents.map(personName).join(' and ')+'.');
 for(const p of D.PROMOS){const x=r.promotions?.[p.id];if(x)out.push(p.name+': '+x.matches+' '+plural(x.matches,'match','matches')+', '+x.wins+' '+plural(x.wins,'win')+', '+x.losses+' '+plural(x.losses,'loss','losses')+', '+x.noContests+' no '+plural(x.noContests,'contest')+'.');}
 return out;
}
function reignLines(id){
 return G.wrestlerReigns(s(),id).map(r=>beltName(r.pid,r.div)+': '+periodText(r.start)+' to '+(r.end===null?'the present':periodText(r.end))+', '+r.weeks+' '+plural(r.weeks,'week')+', '+r.defenceWins+' defence '+plural(r.defenceWins,'win')+', '+r.retentions+' '+plural(r.retentions,'retention')+(r.partial?' (partial record)':'')+'.');
}
function timelineText(e){
 const place=e.pid?' at '+promoName(e.pid):'',belt=e.div?beltName(e.pid,e.div):'championship';
 switch(e.kind){
  case 'ownership':return (e.partial?'Known affiliation: ':e.owner==='retired'?'Status: ':e.owner==='ai'||e.owner==='player'?'Joined ':'Became ')+e.name+'.';
  case 'title-reign':return 'Championship reign began: '+belt+' ('+e.wonBy+').';
  case 'title-ended':return 'Championship reign ended: '+belt+' ('+e.endedBy+').';
  case 'award':return e.label+', season '+e.season+'.';
  case 'hall-of-fame':return 'Inducted into the circuit Hall of Fame: '+(e.reasons||[]).join(', ')+'.';
  case 'academy':return 'Entered the circuit through the academy'+(e.age?' aged '+e.age:'')+'.';
  case 'first-bout':return (e.debut?'In-ring debut':'First recorded bout')+place+'.';
  case 'first-win':return 'First recorded win'+place+'.';
  case 'first-reign':return 'First recorded '+(e.div==='tags'?'tag':'singles')+' reign: '+belt+'.';
  case 'first-title-win':return 'First recorded '+(e.div==='tags'?'tag':'singles')+' title victory: '+belt+'.';
  case 'rating':return 'Reached the '+e.threshold+' star mark'+place+'.';
  case 'previous-best':return 'Previously recorded best: '+e.stars+' stars'+place+'.';
  case 'matches':return e.matches+' recorded matches.';
  case 'return':return 'Returned to the ring after '+e.absence+' weeks without a recorded bout'+place+'.';
  case 'breakthrough':return 'Broke through to Star standing.';
  case 'star-return':return 'Returned to Star standing.';
  case 'stage':return 'Career stage: '+e.stage+'.';
  case 'retired':return 'Retired'+(e.age?' aged '+e.age:'')+'.';
  default:return 'Career milestone.';
 }
}
function timelineLines(id){return G.wrestlerTimeline(s(),id).events.map(e=>periodText(e.week)[0].toUpperCase()+periodText(e.week).slice(1)+': '+timelineText(e));}
function affiliationLines(id){return G.wrestlerTimeline(s(),id).spells.slice().reverse().map(x=>x.name+': '+periodText(x.start)+' to '+(x.end===null?'the present':periodText(x.end))+(x.partial?' (earlier history unknown)':'')+'.');}
function opponentRows(id){return G.wrestlerTimeline(s(),id).rivals.filter(x=>x.matches>=2).map(x=>({id:x.opponent,label:personName(x.opponent)+' — '+x.wins+' '+plural(x.wins,'win')+', '+x.losses+' '+plural(x.losses,'loss','losses')+', '+x.noContests+' no '+plural(x.noContests,'contest')+'. Average '+ratingText(x.average)+'. Last met '+periodText(x.last)+'.'}));}
function meetingRows(id){return s().history.map((h,i)=>({...h,id:h.cid||'h'+i})).filter(h=>h.format==='tag'?(h.members?.w||[]).includes(id)||(h.members?.f||[]).includes(id)||(h.teamIds||[]).includes(id)||h.wid===id||h.rid===id:h.wid===id||h.rid===id).slice(0,8);}
function feudRows(id,ownOnly=false){
 return Object.values(s().feuds||{}).filter(f=>(f.wid===id||(!ownOnly&&f.rid===id))&&(!ownOnly||f.heat>0&&!f.closed)).map(f=>{const other=f.wid===id?f.rid:f.wid;return {id:other,label:personName(other)+' — heat '+Math.round(f.heat||0)+', '+(f.closed?'finished':'ongoing')};});
}
function bondRows(id){return (window.OfficeBonds?.list(id)||[]).slice(0,6).map(r=>({id:r.other,label:r.name+' — '+r.label+(r.betrayed?', betrayed':'')+(r.reason?'. '+r.reason:'')}));}
function memoryLines(id){
 const v=OfficeMemory.view?.(id);
 return ['Trust in your judgement: '+OfficeMemory.trust(id)+' out of 100. Memories persist after matches and conversations.',...((v?.entries||[]).slice(0,5).map(e=>e.text))];
}
function tagTeamText(id){
 const t=window.OfficeTagTeams?.teamOf?.(s(),id);if(!t)return '';
 const partner=t.members.filter(x=>x!==id).map(personName).join(' and '),r=t.record||{};
 return 'Tag team: '+t.name+' with '+partner+(t.status&&t.status!=='active'?' ('+t.status+')':'')+'. '+(r.matches||0)+' tag '+plural(r.matches||0,'match','matches')+(Number.isFinite(r.wins)?', '+r.wins+' '+plural(r.wins,'win')+', '+(r.losses||0)+' '+plural(r.losses||0,'loss','losses'):'')+'.';
}
function ambitionLines(w){
 const a=window.OfficeAmbitions?.view(w.id);if(!a)return [];
 return ['Wants '+a.name.toLowerCase()+'. '+a.mood+'. '+a.counts+' '+a.progress,...(a.words?['In the long run: '+a.words.charAt(0).toLowerCase()+a.words.slice(1)+'.']:[]),...(a.promise?['You promised to deliver by '+periodText(a.promise.by)+'.']:[]),...((a.history||[]).slice(0,3).map(x=>typeof x==='string'?x:x.text||'').filter(Boolean))];
}
function contractText(id){
 const st=s(),stable=OfficeTerritory.stableFor?.(id),retired=st.worldV4?.contracts?.[id]?.owner==='retired';
 return retired?(st.hallOfFame?.inductees?.[id]?'Retired, Hall of Fame':'Retired'):st.roster.some(x=>x.id===id)?'Contracted to '+st.identity.stable:stable?'Contracted to '+stable.name:st.free.some(x=>x.id===id)?'Free agent':'Independent or on another circuit';
}
function titleText(id){const t=OfficeTerritory.titlesOf?.(id)||[];return t.length?'Holds the '+t.map(x=>x.name).join(' and the ')+'.':'';}
function rankingLines(id){
 const div=D.divisionOf(id);
 return (s().promoters||[]).flatMap(p=>{const list=OfficeTerritory.promotionRank(p.id,div,s().territory,s()),n=list.findIndex(x=>x.id===id);return n<0?[]:[p.name+': rank '+(n+1)+' of '+list.length+', '+(D.SLOTS[list[n].slot]?.name||'card')+', '+list[n].score+' points.'];});
}
// Open the right page for anyone named: your own wrestler's profile, or anyone else's record.
function person(id,ret){const team=window.OfficeTagTeams?.get(s(),id);if(team){teamRecord(id,ret);return;}const w=G.W(id);if(w)profile(w,ret);else wrestlerRecord(id,ret);}
// A team ID never becomes an individual wrestler or a management target.
function teamRecord(id,ret){
 const team=window.OfficeTagTeams?.get(s(),id);
 if(!team){screen('Team unavailable','This partnership is no longer on file.',[back(ret)]);return;}
 const here=()=>teamRecord(id,ret),r=team.record||{},members=team.members.map(w=>({id:w,label:personName(w)})),meetings=meetingRows(id);
 const belts=(window.OfficeTagCircuit?.PROMOTIONS||[]).filter(pid=>window.OfficeTagCircuit.title(s(),pid)?.holder===id).map(pid=>beltName(pid,'tags'));
 screen(team.name,(team.owner==='player'?'Your stable.':'Rival partnership. Read only.')+' '+(team.status==='split'?'Partnership ended.':team.status==='paused'?'On hold.':'Active partnership.')+' '+members.map(x=>x.label).join(' and ')+'. '+(r.wins||0)+' wins, '+(r.losses||0)+' losses, '+(r.matches||0)+' matches.'+(belts.length?' Holds '+belts.join(' and ')+'.':''),[
  a('members','Team members',()=>peopleList('Team members',members,here,'No members on file.')),
  a('scout','Scouting dossier',()=>tagScout(id,here)),
  a('matches','Recent team matches — '+meetings.length,()=>paged('Recent team matches',meetings,0,matchReport,here,h=>h.name+' versus '+h.foe+' — '+ratingText(h.stars))),
  back(ret)]);
}
function matchParticipantRows(h){
 if(h.format!=='tag')return [];
 const rows=[];
 for(const [i,side] of ['w','f'].entries()){
  const team=h.teamIds?.[i];
  if(team)rows.push({id:team,label:(i===0?'Your team: ':'Opposing team: ')+(i===0?h.name:h.foe)});
  for(const id of h.members?.[side]||[])if(!rows.some(x=>x.id===id))rows.push({id,label:personName(id)});
 }
 return rows;
}
function peopleList(title,rows,ret,empty){
 if(!rows.length){screen(title,empty,[back(ret)]);return;}
 paged(title,rows,0,(x,r)=>person(x.id,r),ret,x=>x.label);
}
function careerRecord(id,ret){
 const w=G.W(id)||G.F(id)||D.findWrestler?.(id),here=()=>careerRecord(id,ret),lines=recordLines(id);
 const opponents=opponentRows(id),meetings=meetingRows(id),reigns=reignLines(id),timeline=timelineLines(id);
 screen((w?.name||'Wrestler')+' — career record',lines.slice(0,2).join('\n'),[
  a('record','Record by promotion — '+lines.length+' '+plural(lines.length,'line'),()=>reportPages('Career record',lines,here)),
  a('reigns','Championship reigns — '+reigns.length,()=>reportPages('Championship reigns',reigns.length?reigns:['No recorded championship reigns.'],here)),
  a('timeline','Career timeline and stables — '+timeline.length+' '+plural(timeline.length,'event'),()=>reportPages('Career timeline',[...affiliationLines(id).map(l=>'Stable: '+l),...(timeline.length?timeline:['No career milestones recorded yet.'])],here)),
  a('opponents','Repeated opponents — '+opponents.length,()=>peopleList('Repeated opponents',opponents,here,'No opponent met twice yet.')),
  a('matches','Recent matches with your stable — '+meetings.length,()=>meetings.length?paged('Recent matches',meetings,0,matchReport,here,h=>periodText((h.season-1)*16+h.week)+': '+h.name+' v '+h.foe+' — '+ratingText(h.stars)):screen('Recent matches','No meetings with your stable recorded yet.',[back(here)])),
  back(ret)],{portrait:w});
}
// Anyone on the circuit: the desktop's wrestler record, read as text.
function wrestlerRecord(id,ret){
 const w=G.F(id)||s().free.find(x=>x.id===id)||D.findWrestler?.(id);
 if(!w){screen('Record unavailable','No record is on file for this wrestler.',[back(ret)]);return;}
 const here=()=>wrestlerRecord(id,ret),rankings=rankingLines(id),meetings=meetingRows(id),feuds=feudRows(id);
 const ratings=['ring','psych','safe','mic','heat'].map((k,i)=>['Ring','Psychology','Safety','Microphone','Heat'][i]+' '+(Number.isFinite(w[k])?w[k]:'not known')).join(', ');
 screen(w.name,[(w.handle?'“'+w.handle+'”. ':'')+[w.style||'Wrestler',G.statusLabel?.(w)].filter(Boolean).join(', ')+'. '+contractText(id)+'. '+(D.DIVISIONS[D.divisionOf(id)]?.name||'Circuit')+' division.',titleText(id),w.bio||'No biography is on file.',ratings+'. Finisher: '+(w.finisher||'not recorded')+'.'].filter(Boolean).join('\n'),[
  a('attribute-help','What do these attributes mean?',()=>attributeHelp(D.SCOUT_ATTRIBUTES,here)),
  a('record','Career record',()=>careerRecord(id,here)),
  a('rankings','Promotion rankings — '+rankings.length,()=>reportPages('Promotion rankings',rankings.length?rankings:['Not currently ranked on these cards.'],here)),
  a('meetings','Against your stable — '+meetings.length,()=>meetings.length?paged('Against your stable',meetings,0,matchReport,here,h=>periodText((h.season-1)*16+h.week)+': '+h.name+' v '+h.foe+' — '+ratingText(h.stars)):screen('Against your stable','No meetings with your stable recorded yet.',[back(here)])),
  a('rivalries','Rivalries with your stable — '+feuds.length,()=>peopleList('Rivalries',feuds,here,'No rivalry with your stable recorded yet.')),
  back(ret)],{portrait:w});
}
// The locker room: Dennis's assessment of your own stable from recorded events.
function lockerSections(){
 const st=s(),at=G.abs(),b=window.OfficeBackstagePolitics?.lockerBrief(st,at);if(!b)return null;
 const name=id=>st.roster.find(w=>w.id===id)?.short||personName(id),pair=(x,y)=>name(x)+' and '+name(y);
 const status={open:'Unresolved',escalated:'Escalated',reconciled:'Reconciled',mediated:'Mediated',calmed:'Calmed','travel truce':'Separate travel agreed',resolved:'Resolved',eased:'Eased'};
 const left=end=>(end-at)+' '+plural(end-at,'week')+' left';
 return [
  {id:'decisions',title:'Decisions requiring attention',empty:'No outstanding locker-room decisions.',lines:b.messages.map(m=>m.subject+', from '+m.from+'.'),messages:b.messages},
  {id:'disputes',title:'Disputes and recent settlements',empty:'No recent recorded disputes.',lines:b.disputes.map(d=>pair(d.origin,d.against)+': '+(status[d.status]||d.status)+(d.status==='open'?'. Review by '+periodText(d.due):d.closed?', '+periodText(d.closed):'')+'.')},
  {id:'retention',title:'Retention concerns',empty:'No recorded requests to leave or outside-interest warnings.',lines:b.retention.map(r=>name(r.id)+': '+r.status+'. Review before '+periodText(r.end)+'.')},
  {id:'arrangements',title:'Agreed arrangements',empty:'No active arrangements.',lines:b.arrangements.map(r=>r.kind==='mentoring'?name(r.a)+' is mentoring '+name(r.b)+', '+left(r.end)+'.':r.kind==='joint_training'?pair(r.a,r.b)+': joint training'+(r.paused?', paused for injury or a programme':'')+'.':pair(r.a,r.b)+': separate travel, '+left(r.end)+'.')},
  {id:'pairs',title:'Working relationships',empty:'Not enough recorded history to draw useful conclusions.',lines:b.pairs.map(r=>pair(r.a,r.b)+(r.regard?': '+r.regard:'')+'.'+(r.work?' '+r.work:'')+(r.reason?' Recorded: '+r.reason:''))},
  {id:'impressions',title:'Dennis’s impressions',empty:'No established groups or trusted senior voices observed yet.',lines:[...b.circles.map(ids=>ids.map(name).join(', ')+' appear to get on well.'),...b.support.map(r=>name(r.id)+' appears to have the confidence of '+r.peers.map(name).join(', ')+'.')]},
  {id:'reports',title:'Reported rumours',empty:'No recent reports. Private conversations are not automatically known to management.',lines:b.reports.map(m=>m.subject+', '+periodText(m.at)+'.'),messages:b.reports}
 ];
}
function lockerRoom(ret){
 const here=()=>lockerRoom(ret),sections=lockerSections();
 if(!sections||!s().roster.length){screen('Locker room','Nobody under contract. Sign a wrestler to build your locker room.',[back(ret)]);return;}
 const open=(x,r)=>{
  const read=()=>reportPages(x.title,x.lines.length?x.lines:[x.empty],r);
  if(x.messages?.length)screen(x.title,x.lines.join('\n'),[...x.messages.slice(0,3).map(m=>a('m-'+m.id,'Read: '+m.subject,()=>{const msg=s().inbox.find(y=>y.id===m.id);if(msg)message(msg,()=>open(x,r));else read();})),back(r)]);
  else read();
 };
 paged('Locker room',sections,0,open,ret,x=>x.title+' — '+x.lines.length);
}
function relationships(w,ret){
 const here=()=>relationships(w,ret),bonds=bondRows(w.id),feuds=feudRows(w.id,true),memory=memoryLines(w.id),team=tagTeamText(w.id);
 screen('Relationships — '+w.short,[team,'Trust in your judgement: '+OfficeMemory.trust(w.id)+' out of 100.'].filter(Boolean).join('\n'),[
  a('bonds','Locker room — '+bonds.length,()=>peopleList('Locker room — '+w.short,bonds,here,'No strong feelings about anyone yet. Give it a few shows.')),
  a('feuds','Rivalries — '+feuds.length,()=>peopleList('Rivalries — '+w.short,feuds,here,'None yet. Good matches against the same opponent build one.')),
  a('memory','What they remember — '+(memory.length-1),()=>reportPages('What they remember',memory.length>1?memory:[...memory,'No defining moments yet.'],here)),
  a('wants','What they want',()=>reportPages('What they want',ambitionLines(w).length?ambitionLines(w):['No ambition recorded.'],here)),
  back(ret)],{portrait:w});
}
function profileText(w){
 const promise=w.promise?.status==='open'?'Promised a featured match by '+periodText(w.promise.deadline)+'. Break it and loyalty falls.':w.promise?.status==='kept'?'Your last promise was kept.':w.promise?.status==='broken'?'Your last promise was broken.':'';
 return [(w.handle?'“'+w.handle+'”. ':'')+[G.statusLabel?.(w),w.style,(D.DIVISIONS[D.divisionOf(w)]?.name||'')+' division'].filter(Boolean).join(', ')+'.',titleText(w.id),
  'Morale '+w.morale+', loyalty '+w.loyal+', fatigue '+w.fatigue+'. Weekly wage '+money(w.wage)+'. '+(w.injury?'Injured for '+w.injury+' '+plural(w.injury,'week')+'.':w.program?.type==='camp'?'Away at camp.':'Available for work.'),
  ...ambitionLines(w).slice(0,1),promise,w.bio||''].filter(Boolean).join('\n');
}
// The circuit (Switch catch-up S5): the desktop's world screens, read as text. Promotion records,
// booking sheets, rival stables (with approaches), rivalries, awards, the Hall of Fame, all-time
// records and circuit news. Only Make an approach changes the career, and it is confirmed first.
function stars(n){return Number.isFinite(n)&&n>0?ratingText(n):'no rating yet';}
function promoterStanding(p){
 if(p.blacklist>0)return 'Will not book you for '+p.blacklist+' '+plural(p.blacklist,'week')+'.';
 if(s().rep<p.minRep)return 'Needs reputation '+p.minRep+'.';
 if(p.trust<15)return 'Not returning calls.';
 return 'Booking.';
}
function businessText(pid){
 const v=window.OfficeBusiness?.view(pid);if(!v)return '';
 const f=v.finance;
 return 'Business: '+v.tone.toLowerCase()+', '+({up:'rising',down:'falling',flat:'steady'}[v.trend]||'steady')+'. Crowd '+v.crowd+' (usual '+v.base+'), buzz '+v.buzz+', '+money(v.money)+' in the bank.'+(f?' Last show '+(f.net>=0?'made ':'lost ')+money(Math.abs(f.net))+'.':'');
}
function promotionText(p){
 const plan=D.PLANS?.[p.likes]?.name,dates=[...s().card,...s().futureBookings].filter(c=>c.pid===p.id).length,offers=s().offers.filter(o=>o.pid===p.id).length;
 return [p.name+'. '+p.desc+', '+p.venue+'. Booker '+p.voice+'.'+(plan?' Favoured plan: '+plan.toLowerCase()+'.':''),promoterStanding(p),
  'Your trust '+p.trust+'. Reach '+p.reach+'. '+p.matches+' '+plural(p.matches,'match','matches')+' worked. Best rating '+stars(p.best)+'.',
  businessText(p.id),dates+' signed '+plural(dates,'date')+' and '+offers+' '+plural(offers,'offer')+' with this promotion.'].filter(Boolean).join('\n');
}
function dateLines(pid){
 return [...s().card.map(c=>({...c,eventAbs:c.eventAbs??G.abs()})),...s().futureBookings,...(s().tagBookings?.fixtures||[]).filter(c=>c.status==='signed').map(c=>({...c,eventAbs:c.week,format:'tag'}))].filter(c=>c.pid===pid).sort((x,y)=>x.eventAbs-y.eventAbs).map(c=>periodText(c.eventAbs)[0].toUpperCase()+periodText(c.eventAbs).slice(1)+': '+(c.format==='tag'?'Tag: '+c.aName+' v '+c.bName:personName(c.wid)+' v '+personName(c.rid))+', '+money(c.purse)+'.');
}
function championRows(pid){
 return [...D.DIVISION_ORDER,...(window.OfficeTagCircuit?.enabled(pid)?['tags']:[])].map(div=>{const held=div==='tags'?window.OfficeTagCircuit.title(s(),pid):OfficeTerritory.title(pid,div);return {id:held?.holder||'vacant-'+div,holder:held?.holder||null,label:beltName(pid,div)+': '+(held?.holder?personName(held.holder)+', '+(held.defences||0)+' '+plural(held.defences||0,'defence'):'vacant')};});
}
function lineageLines(pid,div){
 const h=G.titleLineage(s(),pid,div);
 return [...(h.partial?['Earlier history is incomplete; old defence counts are not classified as wins.']:[]),...(h.reigns.length?h.reigns.slice().reverse().map(r=>(r.name||personName(r.holder))+': '+periodText(r.start)+' to '+(r.end===null?'the present':periodText(r.end))+', '+r.weeks+' '+plural(r.weeks,'week')+'. '+(r.wonBy==='match'?'Won in a match':r.wonBy==='inaugural award'?'Awarded as the first champion':'Began: '+(r.wonBy||'unknown'))+(r.endedBy?(r.endedBy==='match'?'; lost in a match':'; ended: '+r.endedBy):'')+'. '+r.defenceWins+' defence '+plural(r.defenceWins,'win')+', '+r.retentions+' '+plural(r.retentions,'retention')+(r.priorDefences?' plus '+r.priorDefences+' earlier':'')+'.'):['No champion yet.'])];
}
function allTimeLines(scope={}){
 const r=G.allTimeRecords(s(),scope);
 const holder=h=>(h.members.length>1?h.members.map(personName).join(' and '):h.name)+(h.pid?' ('+beltName(h.pid,h.div)+', '+periodText(h.start)+(h.end===null?', ongoing':' to '+periodText(h.end))+')':h.matches?' ('+h.matches+' matches)':'');
 return ['Match records since '+periodText(r.matchFrom||1)+'; title history since '+periodText(r.titleFrom||1)+'. Retired wrestlers and ties included.',
  ...r.metrics.map(m=>{
   if(!m.holders.length)return m.label+': no qualifying record.';
   const v=m.holders[0].value,mark=m.format==='rating'?ratingText(v):m.format==='weeks'?v+' '+plural(v,'week'):String(v);
   return m.label+': '+mark+'. '+m.holders.slice(0,3).map(holder).join('; ')+(m.holders.length>3?'; and '+(m.holders.length-3)+' more tied':'')+'.';
  })];
}
function awardLines(){
 return G.annualAwards(s()).flatMap(a=>['Season '+a.season+(a.complete?'':' (in progress)')+'.',...Object.entries(G.AWARD_NAMES).map(([kind,label])=>{
  const w=a.winners.find(x=>x.kind===kind);if(!w)return label+': no eligible winner.';
  const e=w.evidence;
  return label+': '+(kind==='match'?e.a.map(personName).join(' and ')+' v '+e.b.map(personName).join(' and ')+', '+ratingText(e.stars)+', '+periodText(e.week)+' at '+promoName(e.pid):w.name+(kind==='improved'?', plus '+e.improvement+' combined skill points over '+e.matches+' matches':', '+e.matches+' matches, '+e.wins+' wins, average '+ratingText(e.average)))+'.';
 })]);
}
function hallLines(){
 const rows=G.hallOfFame(s());
 return [G.HALL_CRITERIA+' Only confirmed results count.',...(rows.length?rows.map(r=>{const e=r.evidence;return r.name+', inducted '+periodText(r.inductedWeek)+(r.retiredWeek?', retired '+periodText(r.retiredWeek):'')+'. '+e.reasons.join(', ')+'. '+e.matches+' matches, average '+ratingText(e.average)+', '+e.titles+' title wins, '+e.defences+' defence wins, '+e.awards+' Wrestler of the Year awards, '+e.starWeeks+' Star weeks.';}):['No qualifying retired wrestlers have been inducted yet. The circuit reviews retirements at the end of each season.'])];
}
function newsLines(){return (s().territory?.reports||[]).slice(0,4).flatMap(r=>r.lines.map(l=>(Number.isFinite(r.week)?periodText(r.week)[0].toUpperCase()+periodText(r.week).slice(1)+': ':'')+l));}
function sheetSections(pid){
 const v=window.OfficeBooking?.view(pid);if(!v)return null;
 const live=v.live.map(x=>x.typeName+', '+(D.DIVISIONS[x.div]?.name||x.div)+' division: '+x.aName+(x.type==='title'?' chasing ':x.type==='rise'?' climbing towards ':' v ')+x.bName+'. Heat '+x.heat+'. '+(x.next?(x.next.kind==='payoff'||x.next.kind==='blowoff'?(x.type==='title'?'Title match':'The last match')+' '+periodText(x.next.at):'Match '+(x.played+1)+' of '+x.total+', '+periodText(x.next.at)):'')+'.'+(x.record.length?' '+x.record.map(r=>r.winner+' beat '+r.loser).join('; ')+'.':''));
 const pv=window.OfficeProgrammes?.view(pid),mine=pv?[...pv.live,...pv.done.slice(0,3)].map(x=>'Your programme: '+x.wName+', '+x.typeName+' v '+x.rName+', '+(x.status||'live')+'. '+(x.status==='live'?(x.beats.find(b=>!b.done&&!b.missed)?'Next '+periodText(x.beats.find(b=>!b.done&&!b.missed).at)+', '+x.beats.filter(b=>b.done).length+' of '+x.beats.length+' played.':'Finishing.'):(x.text||''))):[];
 const lobby=(window.OfficeManagers?.lobbyAt(pid)||[]).map(l=>l.manager+' ('+l.team+') is pushing '+l.name+(l.want?', who wants '+l.want.toLowerCase():'')+'.');
 return {v,blurb:v.blurb,
  card:[...(v.firstLook?['Opening plans: no circuit matches have been played yet.']:[]),...(v.upcoming.length?v.upcoming.map(m=>(D.DIVISIONS[m.div]?.name||m.div)+': '+m.aName+' v '+m.bName+(m.title?', title match':m.storyline?', '+m.storyline.toLowerCase():'')+'.'):['No circuit matches pencilled in for next week.'])],
  board:[...live,...mine].length?[...live,...mine]:['No multi-match storyline is active. The booker still puts together a weekly card.'],
  lobby:lobby.length?lobby:['No manager is working this booker this week.'],
  ended:v.done.length?v.done.map(x=>x.typeName+': '+(x.text||x.status).replace(/\.$/,'')+(x.ended?' ('+periodText(x.ended)+')':'')+'.'):['No storyline has finished here yet.']};
}
function rivalryLines(f){
 const w=personName(f.wid),o=personName(f.rid);
 if(window.OfficeTagTeams?.get(s(),f.wid)&&window.OfficeTagTeams?.get(s(),f.rid)){
  const results=[...new Map([...(s().tagCircuit?.results||[]),...(s().tagBookings?.results||[])].filter(m=>[m.a,m.b].includes(f.wid)&&[m.a,m.b].includes(f.rid)).map(m=>[m.id,m])).values()].sort((a,b)=>b.week-a.week);
  return [w+' v '+o+'. Heat '+Math.round(f.heat)+'. '+(f.closed?'Finished':f.heat>=70&&f.matches>=2?'Ready for the blow-off':'Building')+'.',results.length?'Recorded head to head: '+w+' '+results.filter(m=>m.winner===f.wid).length+', '+o+' '+results.filter(m=>m.winner===f.rid).length+', '+results.filter(m=>!m.winner).length+' no decision.':'No recorded matches yet.',...results.slice(0,3).map(tagCircuitResultLine),f.angle||'The score will be settled in the ring.'];
 }
 const p=window.OfficeRivalry?.profile?.(f.wid,f.rid),ready=f.heat>=70&&f.matches>=2&&!f.closed;
 const out=[w+' v '+o+'. Heat '+Math.round(f.heat)+'. '+(f.closed?'Finished':ready?'Ready for the blow-off':'Building')+'. '+(f.segments||0)+' '+plural(f.segments||0,'promo')+'.'];
 if(p?.meetings){const r=p.record||{},draw=Math.max(0,(r.meetings||0)-(r.w||0)-(r.f||0));out.push('Head to head: '+w+' '+(r.w||0)+', '+o+' '+(r.f||0)+(draw?', '+draw+' no decision':'')+'.');
  const m=p.last;if(m)out.push('Last match: '+(m.outcome==='nc'?'no contest':m.outcome==='dq'?(m.winner==='w'?'opponent disqualified':'your wrestler disqualified'):m.outcome==='double'?'finish broken':m.winner==='w'?w+' won':m.winner==='f'?o+' won':'no decision')+(Number.isFinite(m.abs)&&m.abs>0?', '+periodText(m.abs):'')+'.');
  if(p.stance)out.push('Your wrestler is '+p.stance.w+'; the opponent is '+p.stance.f+'.');
  out.push(...(p.open||[]).filter(x=>x.text).slice(0,2).map(x=>x.text));
 }else out.push('No recorded matches yet.');
 out.push(f.angle||'The score will be settled in the ring.');
 return out;
}
function approachText(v){
 const st=s(),full=st.roster.length>=5;
 const why=full?'Your locker room is full. Release someone first.':v.mood==='Settled'?v.short+' is happy at '+v.team+'. An approach would only annoy '+v.manager+'.':v.cooldown?v.short+' has already heard from you. Try again in '+v.cooldown+' '+plural(v.cooldown,'week')+'.':st.focus<1?'No management meetings left this week.':st.cash<v.fee?'You have '+money(st.cash)+'. Not enough for the fee.':'';
 return {can:!why,why:why||'Uses one of '+st.focus+' meetings left. If '+v.short+' says yes, the fee goes to '+v.team+'. Either way, '+v.manager+' hears about it.'};
}
function circuit(ret){
 const here=()=>circuit(ret),st=s(),stables=window.OfficeApproaches?.stables()||[],feuds=Object.values(st.feuds||{}).filter(f=>f.heat>0||f.closed);
 screen('The circuit','Season '+st.season+', week '+st.week+'. '+st.promoters.length+' promotions and '+stables.length+' rival stables. Records and forecasts from the circuit; reading them changes nothing.',[
  a('promoters','Promoters, records and booking sheets',()=>paged('Promoters',st.promoters,0,(p,r)=>promotionRecord(p,r),here,p=>p.name+' — trust '+p.trust+'. '+promoterStanding(p))),
  a('stables','Rival stables — '+stables.length,()=>paged('Rival stables',stables,0,(t,r)=>rivalStable(t.id,r),here,t=>t.name+' — '+t.manager+', '+t.wrestlers.length+' '+plural(t.wrestlers.length,'wrestler'))),
  a('rivalries','Rivalries — '+feuds.length,()=>rivalries(here)),
  a('honours','Awards, Hall of Fame and records',()=>honours(here)),
  a('news','Circuit news',()=>reportPages('Circuit news',newsLines().length?newsLines():['Other promotions report their results after you advance the week.'],here)),
  back(ret)]);
}
function promotionRecord(p,ret){
 p=s().promoters.find(x=>x.id===p.id)||p;
 const here=()=>promotionRecord(p,ret),dates=dateLines(p.id),divs=[...D.DIVISION_ORDER,...(window.OfficeTagCircuit?.enabled(p.id)||s().titleHistory?.belts?.[p.id+':tags']?['tags']:[])];
 screen(p.name+' — promotion record',promotionText(p),[
  a('dates','Signed dates — '+dates.length,()=>reportPages('Signed dates',dates.length?dates:['No dates signed with this promoter.'],here)),
  a('champions','Current champions',()=>peopleList('Current champions',championRows(p.id).filter(x=>x.holder),here,'Every championship here is vacant.')),
  a('lineages','Championship lineages',()=>paged('Championship lineages',divs.map(div=>({id:div,name:beltName(p.id,div)+' — '+G.titleLineage(s(),p.id,div).reigns.length+' '+plural(G.titleLineage(s(),p.id,div).reigns.length,'reign')})),0,(x,r)=>reportPages(beltName(p.id,x.id),lineageLines(p.id,x.id),r),here)),
  a('records','All-time promotion records',()=>reportPages('All-time records — '+p.name,allTimeLines({pid:p.id}),here)),
  a('sheet','Booking sheet and tag division',()=>promotionBookingMenu(p,here)),
  back(ret)],{portrait:null});
}
function promotionBookingMenu(p,ret){
 if(!window.OfficeTagCircuit?.enabled(p.id)){bookingSheet(p,ret);return;}
 const here=()=>promotionBookingMenu(p,ret);
 screen(p.name,'Choose singles booking information or the open tag division.',[a('singles','Singles booking sheet',()=>bookingSheet(p,here)),a('tags','Tag championships and pyramid',()=>tagPyramid(p,here)),back(ret)]);
}
// A promotion-specific public view. The same standings, championship and
// forecast as the desktop, with no private rival data or invented results.
function tagPyramidData(state,pid){
 const C=window.OfficeTagCircuit,rows=C?.rank(state,pid)||[],held=C?.title(state,pid),name=id=>window.OfficeTagTeams?.get(state,id)?.name||'Team unavailable';
 const champion=held?.holder?name(held.holder):'Vacant';
 return {champion,holder:held?.holder||null,belt:C?.belt(pid)?.name||'Tag Team Championship',defences:held?.defences||0,since:held?.since||null,
  rows:rows.map(t=>({id:t.id,slot:t.slot,label:t.position+'. '+t.name+' — '+(D.SLOTS[t.slot]?.name||t.slot)+', '+Math.round(t.score)+' points, '+t.wins+' wins, '+t.losses+' losses, '+(t.draws||0)+' draws'+(t.champion?', champions':'')+(t.owned?', your stable':'')+(t.status==='paused'?', on hold':!t.ready?', unavailable':'')+'. '+t.members.map(id=>C.worker(state,id)?.name||id).join(' and ')}))};
}
function tagTournamentLines(state,pid){
 const C=window.OfficeTagCircuit,t=state.tagCircuit?.tournaments?.[pid],name=id=>window.OfficeTagTeams?.get(state,id)?.name||'To be decided';
 if(!t||t.status==='pending'&&!t.seeds)return C?.LAUNCH?.has(pid)?['The first champions will be crowned in a four-team tournament when four teams are ready.']:['No launch tournament is recorded.'];
 const out=[t.status==='done'?'Launch tournament completed.':'Launch tournament: '+(t.status==='semis'?'semi-finals':t.status==='final'?'final':'awaiting teams')+(t.week?' in '+periodText(t.week):'')+'.'];
 for(const [i,pair] of (t.semis||[]).entries()){const w=t.winners?.[i],how=t.log?.find(l=>l.round==='semis'&&l.slot===i)?.how;out.push('Semi-final '+(i+1)+': '+pair.map(name).join(' versus ')+(w?'. '+name(w)+' advanced'+(how==='walkover'?' by walkover':''):'')+'.');}
 if(t.final)out.push('Final: '+t.final.map(name).join(' versus ')+(t.champion?'. '+name(t.champion)+' became first champions'+(t.log?.find(l=>l.round==='final')?.how==='walkover'?' by walkover':''):'')+'.');
 return out;
}
function tagCircuitResultLine(m){
 return periodText(m.week)+': '+m.aName+' versus '+m.bName+'. '+(m.winner?(m.winner===m.a?m.aName:m.bName)+' won by '+String(m.finish||'unrecorded finish').replaceAll('_',' '):'No decision')+'. '+ratingText(m.stars)+'.'+(m.titleChanged?' New champions.':m.title?' Championship defence.':'');
}
function tagCardLines(state,pid){
 const week=(state.season-1)*16+state.week,C=window.OfficeTagCircuit,own=(state.tagBookings?.fixtures||[]).filter(c=>c.status==='signed'&&c.pid===pid&&c.week===week),forecast=(C?.forecast(state,week)||[]).filter(c=>c.pid===pid);
 return [...own.map(c=>'Signed: '+c.aName+' versus '+c.bName+', '+c.minutes+' minutes'+(c.title?', title match':'')+'.'),...forecast.filter(c=>!own.some(q=>q.id===c.id)).map(c=>'Forecast: '+c.aName+' versus '+c.bName+', '+c.minutes+' minutes'+(c.title?', title match':'')+'.')];
}
function tagCircuitResults(pid,ret){
 const rows=(s().tagCircuit?.results||[]).filter(m=>m.pid===pid).slice(0,12);
 if(!rows.length){screen('Recent tag results','No recorded tag results yet.',[back(ret)]);return;}
 paged('Recent tag results',rows,0,(m,parent)=>{
  const h=s().history.find(x=>x.cid===m.id);if(h){matchReport(h,parent);return;}
  const here=()=>screen('Circuit tag result',tagCircuitResultLine(m)+' Public result only; no played-match commentary available.',[a('home',m.aName,()=>person(m.a,here)),a('away',m.bName,()=>person(m.b,here)),back(parent)]);here();
 },ret,tagCircuitResultLine);
}
function tagPyramid(p,ret){
 const q=tagPyramidData(s(),p.id),here=()=>tagPyramid(p,ret),rank=()=>peopleList('Tag pyramid — '+p.name,q.rows,here,'No teams ranked yet.');
 screen(p.name+' — open tag division',q.belt+'. Champion: '+q.champion+'. '+(q.holder?q.defences+' defences'+(q.since?', since '+periodText(q.since):'')+'. ':'')+q.rows.length+' ranked teams. Separate from singles standings.',[
  ...(q.holder?[a('champion','Champion team record',()=>person(q.holder,here))]:[]),
  a('rankings','Promotion pyramid and rankings',rank),
  a('results','Recent tag results',()=>tagCircuitResults(p.id,here)),
  a('card','Tag booking sheet',()=>reportPages('Tag card — '+periodText(G.abs()),tagCardLines(s(),p.id).length?tagCardLines(s(),p.id):['No tag bouts scheduled.'],here)),
  a('history','Championship history and tournament',()=>tagChampionshipHistory(p,here)),back(ret)],{kicker:rfKicker});
}
function tagChampionshipHistory(p,ret){
 const here=()=>tagChampionshipHistory(p,ret);
 screen(p.name+' — tag championship history','Confirmed reigns and launch tournament records.',[a('lineage','Championship lineage',()=>reportPages(beltName(p.id,'tags'),lineageLines(p.id,'tags'),here)),a('tournament','Launch tournament',()=>reportPages('Launch tournament',tagTournamentLines(s(),p.id),here)),back(ret)]);
}
function bookingSheet(p,ret){
 const here=()=>bookingSheet(p,ret),x=sheetSections(p.id);
 if(!x){screen('Booking sheet unavailable','This promotion has no booking sheet.',[back(ret)]);return;}
 screen('Booking sheet — '+p.name,[p.voice+', booker at '+p.name+'. '+x.blurb,businessText(p.id),'The card is a forecast, not a signed result. Bookers may change their minds before the bell.'].filter(Boolean).join('\n'),[
  a('card','Next circuit card, '+periodText(x.v.upcomingWeek)+' — '+x.v.upcoming.length,()=>reportPages('Next circuit card',x.card,here)),
  a('board','On the board — '+x.v.live.length,()=>reportPages('On the board',x.board,here)),
  a('lobby','Managers in the booker’s ear',()=>reportPages('Managers in the booker’s ear',x.lobby,here)),
  a('ended','How the last ones ended',()=>reportPages('How the last ones ended',x.ended,here)),
  back(ret)]);
}
function rivalStable(id,ret){
 const team=(window.OfficeApproaches?.stables()||[]).find(t=>t.id===id);
 if(!team){screen('Stable unavailable','This stable is no longer on the circuit.',[back(ret)]);return;}
 const here=()=>rivalStable(id,ret),order={'Wants out':0,Restless:1},tagRows=(window.OfficeTagTeams?.list(s(),id)||[]).map(t=>({id:t.id,label:t.name+' — '+t.members.map(personName).join(' and ')}));
 const rows=team.wrestlers.slice().sort((x,y)=>(order[x.mood]??2)-(order[y.mood]??2)||x.name.localeCompare(y.name));
 const grudge=team.grudge>=2?team.manager+' has not forgotten the last time you came knocking.':team.grudge===1?team.manager+' knows you have been asking around.':'';
 screen(team.name,[team.manager+', '+team.name+'. '+team.blurb,grudge,s().focus+' of 2 management meetings left this week.'].filter(Boolean).join('\n'),[
  a('roster','Wrestlers — '+rows.length,()=>paged(team.name+' wrestlers',rows,0,(w,r)=>rivalWrestler(w.id,r),here,w=>w.name+' — '+w.mood+', '+(w.wants?'wants '+w.wants[0].toLowerCase()+w.wants.slice(1):'wants nothing in particular')+', '+(w.weeksLeft==null?'no end date':w.weeksLeft===0?'contract up now':w.weeksLeft+' '+plural(w.weeksLeft,'week')+' left'))),
  ...(tagRows.length?[a('teams','Tag teams — '+tagRows.length,()=>peopleList('Rival tag teams',tagRows,here,'No partnerships.'))]:[]),
  back(ret)]);
}
function rivalWrestler(id,ret){
 const v=window.OfficeApproaches?.view(id);
 if(!v||v.teamId==null){screen('Wrestler unavailable','They are no longer with a rival stable.',[back(ret)]);return;}
 const here=()=>rivalWrestler(id,ret),act=approachText(v);
 const lines=[(v.handle&&v.handle!==v.name?'“'+v.handle+'”. ':'')+[G.statusLabel?.(v),v.style,v.team].filter(Boolean).join(', ')+'.',
  'Ring '+v.ring+', psychology '+v.psych+', safety '+v.safe+', microphone '+v.mic+', heat '+v.heat+'.',
  ...(v.belts||[]).map(b=>'Current champion: '+b.name+'. '+v.team+' will want more for them.'),
  ...(v.tagTeam?[v.short+' is half of '+v.tagTeam.name+' with '+v.tagTeam.partnerName+'. Signing them breaks the team up'+(v.tagTeam.belts.length?' and vacates the '+v.tagTeam.belts.map(b=>b.name).join(' and '):'')+', and '+v.manager+' will take it personally.']:[]),
  'Wants: '+(v.wants||'nothing in particular')+'. Mood: '+v.mood+', '+String(v.read||'').toLowerCase()+'.',
  'Contract: '+(v.weeksLeft==null?'no end date':v.weeksLeft===0?'up this week':v.weeksLeft+' '+plural(v.weeksLeft,'week')+' left')+'. Wage '+money(v.wage)+' a week. Fee '+money(v.fee)+'.',
  'You could offer: '+v.pitch,act.why];
 screen(v.name,lines.join('\n'),[
  ...(act.can?[a('approach','Make an approach — '+money(v.fee),()=>confirm('Approach '+v.name+'?',act.why,'Make the approach',()=>{const res=OfficeApproaches.approach(id);screen(res.error?'Approach not made':'Approach made',res.error||res.text,[back(()=>rivalStable(v.teamId,ret))]);},here))]:[]),
  a('record','Wrestler record',()=>wrestlerRecord(id,here)),back(ret)],{portrait:v});
}
function rivalries(ret){
 const here=()=>rivalries(ret),feuds=Object.values(s().feuds||{}).filter(f=>f.heat>0||f.closed).sort((x,y)=>y.heat-x.heat).map(f=>({...f,id:f.wid+':'+f.rid}));
 if(!feuds.length){screen('Rivalries','No rivalries yet. Book a match to begin a storyline, then choose a microphone approach before the bell.',[back(ret)]);return;}
 paged('Rivalries',feuds,0,(f,r)=>{const show=()=>screen(personName(f.wid)+' v '+personName(f.rid),rivalryLines(f).join('\n'),[a('yours',personName(f.wid),()=>person(f.wid,show)),a('opponent',personName(f.rid),()=>person(f.rid,show)),back(r)]);show();},ret,f=>personName(f.wid)+' v '+personName(f.rid)+' — heat '+Math.round(f.heat)+(f.closed?', finished':''));
}
function honours(ret){
 const here=()=>honours(ret);
 screen('Awards, Hall of Fame and records','Annual awards, the circuit Hall of Fame and all-time circuit records. Only confirmed results count.',[
  a('awards','Annual awards',()=>reportPages('Annual awards',awardLines().length?awardLines():['The first awards are given at the end of season 1.'],here)),
  a('hall','Hall of Fame — '+G.hallOfFame(s()).length,()=>reportPages('Hall of Fame',hallLines(),here)),
  a('records','All-time circuit records',()=>reportPages('All-time circuit records',allTimeLines(),here)),
  back(ret)]);
}
function stable(returnTo=()=>desk('','stable',true)){const here=()=>stable(returnTo),opts=[...(s().roster.length?[a('roster','Your wrestlers',()=>paged('Your wrestlers',s().roster,0,profile,here)),a('locker','Locker room',()=>lockerRoom(here))]:[]),a('scout','Scout and sign wrestlers',()=>scout(here)),a('coach','Coaching staff',()=>coaches(here)),a('reports','Training reports',()=>trainingReports(here)),back(returnTo)];screen('Your stable',s().roster.length+' of 5 contract places filled.',opts);}
function scout(returnTo=stable,restoreId=null){
 screen('Find talent','Review Dennis’s recommendations or browse all free agents by division.',[
  a('recommended','Dennis’s recommended signings',()=>recommendedScout(returnTo)),
  ...D.DIVISION_ORDER.map(div=>a(div,D.DIVISIONS[div].name+' division',()=>scoutList(div,returnTo))),a('attribute-help','What do these attributes mean?',()=>attributeHelp(D.SCOUT_ATTRIBUTES,()=>scout(returnTo,'attribute-help'),true)),back(returnTo)],{restoreId});
}
// FB05b: the same side-by-side facts, spoken on the existing recruit choice; no new scan stops.
// Ratings are spoken as the player sees them: a range when estimated, one number when known.
function recruitHint(w,f,label){
 const p=G.recruitStrengths(w),say=r=>r.label.replace(' / ',' or ')+' '+(r.exact?r.lo:r.lo+' to '+r.hi);
 return label+'. '+money(w.wage)+' weekly wage. '+f.runway+' weeks covered. Strongest: '+p.strongest.map(say).join(', ')+'. Weakest: '+p.weakest.map(say).join(', ')+'.';
}
function recommendedScout(returnTo=stable,restoreId=null){
 const rows=G.signingRecommendations();
 screen('Dennis’s recommended signings',rows.length?'Each option leaves at least two full weeks of running costs, with no match income. Choose one to review.':'No available wrestler meets this reserve. Browse the full market to assess tighter options.',[
  ...rows.map(({w,f,label})=>({...a(w.id,w.name+' — '+w.style+', '+money(w.fee),()=>signProfile(w,()=>recommendedScout(returnTo,w.id)),recruitHint(w,f,label)),scanLabel:w.name+', '+w.style})),
  back(()=>scout(returnTo,'recommended'))],{restoreId});
}
function scoutList(div,returnTo=stable){const rows=s().free.filter(w=>D.divisionOf(w)===div).sort((x,y)=>x.fee-y.fee);paged('Free agents',rows,0,signProfile,()=>scout(returnTo,div),w=>w.name+' · '+w.style+' · Signing fee '+money(w.fee)+' · Wage '+money(w.wage)+' per week'+(G.signingForecast(w.id)?.affordable?'':' · Cannot sign currently'),null,w=>w.name+', '+w.style+(G.signingForecast(w.id)?.affordable?'':', cannot sign currently'));}
function scoutRating(w,key,label){
 const band=G.scoutBand(w,key);
 if(!band||!Number.isFinite(band.lo)||!Number.isFinite(band.hi))return label+': unavailable.';
 return label+': '+(band.exact?band.lo+' out of 99, known':band.lo+' to '+band.hi+' out of 99, estimated')+'.';
}
function signProfile(w,returnTo){
 w=s().free.find(x=>x.id===w.id);const f=w&&G.signingForecast(w.id);
 if(!f){screen('Signing unavailable','This wrestler is no longer on the free-agent list.',[back(returnTo)]);return;}
 const scouting=G.scoutingDesk(w);
 const ratings=[['ring','Ring skill'],['mic','Microphone skill'],['psych','Match psychology'],['safe','Safety'],['heat','Draw (fan appeal)']].map(([key,label])=>scoutRating(w,key,label)).join(' ');
 const unavailable=s().roster.length>=5?'Your stable is full. Release a wrestler before signing another.':f.afterFee<0?'Insufficient funds for the signing fee.':'';
 const risk={critical:'High risk: less than one week of running costs covered.',tight:'Tight budget: fewer than two weeks of costs covered.',limited:'Limited reserve: fewer than four weeks of costs covered.',buffer:'Four or more weeks of costs covered.'}[f.risk]||'';
 const budget='Signing fee '+money(w.fee)+'. Weekly wage '+money(w.wage)+'. Bank after signing '+money(f.afterFee)+'. Total weekly costs '+money(f.weeklyCost)+'. Estimated balance after one week without income '+money(f.afterWeek)+'. Full weeks covered: '+f.runway+'. '+(unavailable||risk)+' Wages are due even without bookings.';
 const identity=[G.statusLabel?.(w)||w.tier,w.style,D.DIVISIONS?.[D.divisionOf(w)]?.name].filter(Boolean).join('. ');
 screen(w.name,[identity,budget,ratings,scouting.status,w.bio,w.finisher?'Finisher: '+w.finisher+'.':''].filter(Boolean).join('\n'),[
  ...scouting.choices.map(c=>a('scout-'+c.id,c.label,()=>{G.assignScout(w.id,c.id);signProfile(w,returnTo);})),
  a('attribute-help','What do these attributes mean?',()=>attributeHelp(D.SCOUT_ATTRIBUTES,()=>signProfile(w,returnTo),true)),
  ...(f.affordable?[a('sign','Sign for '+money(w.fee),()=>confirm('Sign '+w.name+'?','Pay '+money(w.fee)+' now and '+money(w.wage)+' each week. '+risk+' Estimated balance after one week without income '+money(f.afterWeek)+'.','Confirm signing',()=>{const e=G.sign(w.id);if(e){screen('Signing unavailable',e,[back(returnTo)]);return;}desk(w.name+' has joined your stable.');},()=>signProfile(w,returnTo)))]:[]),back(returnTo)],{portrait:w});
}
function profile(w,returnTo){
 w=G.W(w.id);if(!w){stable();return;}
 const again=()=>profile(w,returnTo);
 screen(w.name,profileText(w),[
 a('skills','Skills and character',()=>reportPages('Skills and character — '+w.short,skillLines(w),again)),
 a('attribute-help','What do these attributes mean?',()=>attributeHelp(D.PROFILE_ATTRIBUTES,again)),
 a('relations','Relationships and memories',()=>relationships(w,again)),
 a('history','Career record',()=>careerRecord(w.id,again)),a('train','Wrestler development',()=>training(w,returnTo)),a('meeting','Private meeting',()=>privateMeeting(w,again)),a('contract','Contract and wages',()=>workerContract(w,again)),back(returnTo)],{portrait:w});
}
 function developmentAction(w,method,value,message,returnTo){
 const error=method(w.id,value);
 screen(error?'Not available':'Development updated',error||message,[back(returnTo)],{portrait:G.W(w.id)});
}
function training(w,returnTo){
 w=G.W(w.id);if(!w){stable();return;}
 const again=()=>training(w,returnTo),forecast=G.trainingForecast(w);
 const outlook=forecast?.kind==='skill'?'Projected gain '+forecast.gain+' '+forecast.stat+' points; '+forecast.progress+' percent towards the next point. Fatigue '+forecast.fatigue+'. Injury chance '+forecast.riskPct.toFixed(1)+' percent.':forecast?.kind==='rest'?'Projected fatigue '+forecast.fatigue+'.':forecast?.kind==='promo'?'Projected heat gain '+forecast.heat+'. Fatigue '+forecast.fatigue+'.':'';
 const session=G.sessionOptions(w).find(o=>o.value===w.session);
 screen('Development — '+w.short,'Current focus: '+(D.TRAINING[w.training]?.name||w.training)+'. '+(G.INTENSITY[w.intensity]?.name||'Light drills')+'. '+money(G.trainingCost(w))+' this week. '+outlook+' Further matches may change the forecast.\n'+(w.program?'Active '+w.program.type+', '+w.program.left+' weeks left. ':'')+'Dennis session: '+(session?.label||'none')+'.',[
 a('weekly','Weekly focus and intensity',()=>weeklyTraining(w,again)),
 a('programme','Development programme',()=>developmentProgramme(w,again)),
 a('session','Sessions with Dennis',()=>dennisSessions(w,again)),
 a('advice','Dennis’s assessment',()=>trainingAssessment(w,again)),
 back(()=>profile(w,returnTo))],{portrait:w});
}
function weeklyTraining(w,ret){
 w=G.W(w.id);if(!w){stable();return;}
 const here=()=>weeklyTraining(w,ret);
 const focus=Object.entries(D.TRAINING).map(([id,t])=>({id,name:t.name,blurb:t.blurb||t.desc||''}));
 screen('Weekly training',w.short+': '+(D.TRAINING[w.training]?.name||w.training)+', '+(G.INTENSITY[w.intensity]?.name||'Light drills')+'. '+money(G.trainingCost(w))+' a week. '+(w.program?'The programme locks these settings.':w.injury?'Recovery takes priority while injured.':'Choose a focus or intensity.'),[
 ...(!w.program&&!w.injury?[a('focus','Choose training focus',()=>paged('Training focus',focus,0,(t,r)=>confirm('Change training?',t.name+'. '+t.blurb,'Set '+t.name,()=>developmentAction(w,G.setTraining,t.id,'Focus set to '+t.name+'.',here),r),here,t=>t.name+(t.id===w.training?' — current':''))),
 a('intensity','Choose intensity',()=>paged('Training intensity',Object.entries(G.INTENSITY).map(([id,t])=>({id,...t})),0,(t,r)=>confirm('Change intensity?',t.hint,'Set '+t.name,()=>developmentAction(w,G.setIntensity,t.id,'Intensity set to '+t.name+'.',here),r),here,t=>t.name+' — '+t.hint+(t.id===w.intensity?' — current':'')))]:[]),back(ret)],{portrait:w});
}
function developmentProgramme(w,ret){
 w=G.W(w.id);if(!w){stable();return;}
 const here=()=>developmentProgramme(w,ret);
 if(w.program){screen('Active programme',w.short+' has '+w.program.left+' of '+w.program.total+' weeks remaining. '+w.program.gains+' points gained. '+money(G.trainingCost(w))+' per week.',[a('cancel','End programme early',()=>confirm('End development programme?','Previous costs are not refunded. Ending a camp early costs 3 morale and adds 5 fatigue.','End programme',()=>developmentAction(w,G.cancelProgram,undefined,'Programme ended.',here),here)),back(ret)],{portrait:w});return;}
 const ready=!w.injury&&!['rest','promo'].includes(w.training);
 const rows=[{id:'block3',label:'Three-week block',cost:G.trainingCost(w),weeks:3},{id:'block6',label:'Six-week block',cost:G.trainingCost(w),weeks:6},{id:'camp',label:'Residential camp',cost:185,weeks:3}];
 screen('Development programme',ready?'Commit the current skill focus. Blocks lock focus and intensity; residential camps make the wrestler unavailable for bookings for three weeks.':'Choose a skill focus and wait until the wrestler is fit before starting a programme.',[
 ...(ready?rows.map(x=>a(x.id,x.label+' — '+money(x.cost)+' per week',()=>confirm('Commit '+x.label.toLowerCase()+'?',x.weeks+' weeks, '+money(x.cost)+' per week. '+(x.id==='camp'?'Cannot take bookings during camp.':'Focus and intensity are locked.'),'Confirm programme',()=>developmentAction(w,G.startProgram,x.id,'Programme committed.',here),here))):[]),back(ret)],{portrait:w});
}
function dennisSessions(w,ret){
 w=G.W(w.id);if(!w){stable();return;}
 const used=s().roster.filter(x=>x.session).length,all=G.sessionOptions(w),current=all.find(x=>x.value===w.session);
 const here=()=>dennisSessions(w,ret);
 const select=kind=>{
  const rows=all.filter(x=>!x.disabled&&(kind==='learn'?x.value.startsWith('learn:'):kind==='mic'?x.value.startsWith('mic:'):x.value==='none'||x.value==='rehearse')).map(x=>({...x,id:x.value}));
  paged('Sessions with Dennis',rows,0,(x,r)=>confirm('Set session?',x.label+'. '+x.hint+(x.why?' Dennis: '+x.why:''),'Confirm session',()=>developmentAction(w,G.setSession,x.value,'Session: '+x.label+'.',here),r),here,x=>x.label+(x.value===w.session?' — current':'')+(x.suggested?' — recommended':'')+'. '+x.hint);
 };
 screen('Sessions with Dennis',used+' of '+G.SESSION_CAP+' weekly sessions assigned. '+w.short+': '+(current?.label||'no session')+'. '+(!w.session&&used>=G.SESSION_CAP?'All sessions are booked. Free one up first.':'Sessions are additional to normal training.'),[
 a('rehearse','Rehearsal or cancel session',()=>select('rehearse')),a('learn','Learn wrestling moves',()=>select('learn')),a('mic','Microphone practice',()=>select('mic')),back(ret)],{portrait:w});
}
function trainingAssessment(w,ret){
 w=G.W(w.id);if(!w){stable();return;}
 const rows=G.trainingAdvice(w),here=()=>trainingAssessment(w,ret);
 const methods={focus:G.setTraining,intensity:G.setIntensity,session:G.setSession};
 screen('Dennis’s assessment',rows.map(x=>x.title+'. '+x.why).join('\n'),rows.filter(x=>methods[x.kind]).map(x=>a(x.kind+':'+x.value,'Apply: '+x.title,()=>confirm('Apply recommendation?',x.why,'Apply',()=>developmentAction(w,methods[x.kind],x.value,'Recommendation applied.',here),here))).concat(back(ret)),{portrait:w});
}
function privateMeeting(w,ret){
 w=G.W(w.id);if(!w){stable();return;}
 const here=()=>privateMeeting(w,ret);
 const rows=[{id:'listen',label:'Listen and reassure',hint:'Morale +5, loyalty +4. No promise.'},{id:'promise',label:'Promise a featured match',hint:'Morale +8 now. Deliver a feature or main event within two weeks, or lose 14 morale and 12 loyalty.',disabled:w.promise?.status==='open'},{id:'bonus',label:'Pay £120 loyalty bonus',hint:'Morale +6, loyalty +9. Costs £120 now.',disabled:s().cash<120}];
 screen('Private meeting — '+w.short,'Morale '+w.morale+'. Loyalty '+w.loyal+'. '+s().focus+' management '+plural(s().focus,'meeting')+' left this week. A private conversation uses one, leaving fewer for promoter negotiations. '+(w.promise?.status==='open'?'A featured-match promise is already open.':''),[
 ...(s().focus>0?rows.filter(x=>!x.disabled).map(x=>a(x.id,x.label+'. '+x.hint,()=>confirm('Private conversation?',x.hint+' Uses one management meeting.',x.label,()=>{const r=G.checkIn(w.id,x.id);screen(r.error?'Meeting unavailable':'Private conversation',r.error||r.text,[back(ret)],{portrait:G.W(w.id)});},here))):[]),back(ret)],{portrait:w});
}
function workerContract(w,ret){
 w=G.W(w.id);if(!w){stable();return;}
 const amb=window.OfficeAmbitions?.view(w.id),raise=window.OfficeAmbitions?.raiseAvailable(w.id),here=()=>workerContract(w,ret);
 screen('Contract — '+w.short,'Weekly wage '+money(w.wage)+'. '+(amb?amb.name+'. '+amb.counts+' '+amb.progress+' '+(amb.words||''):'')+' '+(raise?.error||''),[
 ...(raise&&!raise.error?[a('raise','Increase weekly wage by £40',()=>confirm('Permanent wage increase?',money(w.wage)+' becomes '+money(w.wage+40)+' every week. No one-off payment. Another raise is unavailable for four weeks.','Confirm raise',()=>{const r=OfficeAmbitions.giveRaise(w.id);screen(r.error?'Raise unavailable':'Wage increased',r.error||r.text,[back(here)]);},here))]:[]),
 a('release','Release wrestler',()=>confirm('Release '+w.name+'?','They leave today. No refund. Their bookings are cancelled.','Confirm release',()=>{G.release(w.id);stable();},here)),back(ret)],{portrait:w});
}
function coaches(returnTo=stable){
 const here=()=>coaches(returnTo),c=s().coach&&G.COACHES[s().coach];
 if(c){screen('Coaching staff',c.name+'. '+c.stat+' training boost '+Math.round(c.boost*100)+' percent. '+money(c.wage)+' every week, even if nobody trains that skill.',[a('fire','End coaching contract',()=>confirm('Release coach?','Future wages stop. Hiring fee is not refunded.','End contract',()=>{const e=G.fireCoach();screen('Coaching staff',e||'Contract ended.',[back(here)]);},here)),back(returnTo)]);return;}
 const rows=Object.entries(G.COACHES).map(([id,x])=>({id,...x}));
 paged('Specialist coaches',rows,0,(x,ret)=>screen(x.name,x.stat+' training boost '+Math.round(x.boost*100)+' percent. '+money(x.fee)+' to hire, '+money(x.wage)+' per week. Bank '+money(s().cash)+'.',[
 ...(s().cash>=x.fee?[a('hire','Hire specialist',()=>confirm('Hire '+x.name+'?',money(x.fee)+' now and '+money(x.wage)+' every week.','Confirm hire',()=>{const e=G.hireCoach(x.id);screen('Coaching staff',e||'Specialist hired.',[back(here)]);},ret))]:[]),back(ret)]),returnTo,x=>x.name+' — '+money(x.fee)+' upfront');
}
function trainingReports(returnTo=stable){
 const rows=(s().trainingReviews||[]).slice().reverse().map(r=>({...r,id:String(r.a),name:'Season '+Math.ceil(r.a/16)+', week '+((r.a-1)%16+1)}));
 paged('Completed training reports',rows,0,(r,ret)=>{
  const entries=(r.entries||[]).map(e=>({...e,id:e.id,name:e.name||e.id}));
  const detail=()=>paged('Wrestler training results',entries,0,(e,backTo)=>screen(e.name,['ring','mic','psych','safe'].map(k=>k+' '+((e.delta?.[k]||0)>=0?'+':'')+(e.delta?.[k]||0)).join('. ')+'. Fatigue change '+(e.delta?.fatigue||0)+'. Cost '+money(e.cost||0)+'. '+(e.notes||[]).join(' '),[back(backTo)]),()=>showReport());
  const showReport=()=>screen(r.name,'Training and promo costs '+money(r.trainingCost||0)+'. Coach wages '+money(r.coachCost||0)+'. These are completed results, not forecasts.',[a('detail','Individual wrestler results',detail),back(ret)]);
  showReport();
 },returnTo);
}
function offers(ret=()=>desk('','offers',true)){const rows=s().offers.filter(o=>G.offerCandidates(o).length);paged('Available booking offers',rows,0,offer,ret,o=>TAGS&&TB.isTagOffer(o)?tagOfferLabel(o):G.P(o.pid).name+' · versus '+G.F(o.rid).name);}
function offer(o,returnTo){if(TAGS&&TB.isTagOffer(o)){tagOffer(o,returnTo);return;}const candidates=G.offerCandidates(o);paged(G.P(o.pid).name+' — choose your wrestler',candidates,0,(w,ret)=>offerTerms(o,w,ret),returnTo,w=>w.name+' · '+money(o.programme?OfficeProgrammes.totalPurse(o,w):G.purse(o,w)));}
const FINISH_EXPLANATIONS={win_clean:'Your wrestler is expected to win fairly.',win_dirty:'Your wrestler is expected to win by cheating.',lose_protected:'Your wrestler is expected to lose but still look strong.',lose_clean:'Your wrestler is expected to lose fairly.',win_dq:'Your wrestler is expected to win because the opponent is disqualified.',lose_dq:'Your wrestler is expected to lose by disqualification.'};
// Promo polish (Switch catch-up S6). The desktop shows an option's effects as columns and arrows;
// the Switch reads them as named effects. Arrows become words so speech never says "triangle".
const RISK_WORDS=['Safe','Steady','Risky','Very risky'];
// A note read mid-sentence starts in lower case, unless it starts with a person ("Knox’s style",
// "Mercer objects", "Dennis recommends"), whose name keeps its capital.
function noteCase(t){t=String(t);return /^\S+[’']s\b|^\S+ (objects|recommends)$/.test(t)?t:t.charAt(0).toLowerCase()+t.slice(1);}
function arrowWords(t){
 // A dash in an outcome alternative means zero change, not a fall. Keep
 // all conditional directions (including opposite order and strong effects).
 t=String(t);
 if(/[▲▼]/.test(t))t=t.replace(/(^|\s)–(?= or |$)/g,'$1unchanged');
 return t.replace(/▲▲/g,' well up').replace(/▼▼/g,' well down').replace(/▲/g,' up').replace(/▼/g,' down').replace(/\s+/g,' ').trim();
}
function effectText(tags){
 const groups=[['Risk',t=>RISK_WORDS.includes(t),t=>t.toLowerCase()],
  ['Crowd',t=>/^(Wins the crowd|Big swing either way|Small gain)$|^Crowd [▲▼–]/.test(t),t=>t==='Wins the crowd'?'wins them over':t.startsWith('Crowd ')?arrowWords(t.slice(6)):t.toLowerCase()],
  ['Rivalry',t=>/^Stokes the rivalry$|^(Rivalry|Feud heat) [▲▼–]/.test(t),t=>t==='Stokes the rivalry'?'stokes it':arrowWords(t.replace(/^(Rivalry|Feud heat) /,''))],
  ['Credibility',t=>t==='Builds credibility',()=>'builds it'],
  ['Promise',t=>/Promise|Names the finisher|match strip|booked|Unlikely|Safe bet/.test(t),t=>t[0].toLowerCase()+t.slice(1)],
  ['Fit',t=>/^(Suits|Wrong for) tonight/.test(t),t=>(t.startsWith('Suits')?'suits tonight':'wrong for tonight')+(/▲▲|▼▼/.test(t)?', strongly':'')]];
 let rest=[...(tags||[])].filter(Boolean);const out=[];
 for(const [name,test,word] of groups){const hit=rest.filter(test);rest=rest.filter(t=>!test(t));if(hit.length)out.push(name+': '+hit.map(word).join(', ')+'.');}
 // Anything else with an arrow names what it moves ("Gaz ▼" → "Gaz: down"); the rest are plain notes.
 // A tag that is already a labelled phrase ("Risk: feud too cold") is read as its own sentence.
 const labelled=rest.filter(t=>/^[A-Z][^:]*: /.test(t)&&!/[▲▼]/.test(t));rest=rest.filter(t=>!labelled.includes(t));
 const moved=rest.filter(t=>/[▲▼]/.test(t)),notes=rest.filter(t=>!/[▲▼]/.test(t));
 for(const t of moved){const m=arrowWords(t).match(/^(.*?) ((?:(?:well )?(?:up|down)|unchanged)(?: or (?:(?:well )?(?:up|down)|unchanged))*)$/);out.push(m&&m[1]?m[1]+': '+m[2]+'.':arrowWords(t)+'.');}
 if(notes.length)out.push('Also: '+notes.map(noteCase).join(', ')+'.');
 out.push(...labelled.map(t=>t.replace(/\.$/,'')+'.'));
 return out.join(' ');
}
// The crowd's swings through a promo, as the desktop's crowd trace shows them.
function swingText(n){return (n>0?'+':'−')+Math.abs(n);}
function crowdTrace(log,last=0){
 const rows=(log||[]).filter(e=>e.swing).map(e=>({who:e.speaker||e.who||'Crowd',swing:e.swing}));
 if(!rows.length)return 'No crowd swings yet.';
 const net=rows.reduce((n,e)=>n+e.swing,0),shown=last?rows.slice(-last):rows;
 return 'Crowd swings towards your side'+(last&&rows.length>last?', latest '+shown.length+' of '+rows.length:'')+': '+shown.map(e=>(e.who||'Stage')+' '+swingText(e.swing)).join(', ')+'. '+(net>0?'Net '+net+' your way.':net<0?'Net '+Math.abs(net)+' against you.':'Level overall.');
}
// The vignette's settings (and any long segment step) narrowed by category and ordered by fit.
let segViewFocus=null;
function segmentFilterable(options){const cats=new Set((options||[]).map(o=>o.category).filter(Boolean));return cats.size>=2&&options.length>=8;}
function segmentCategories(options){const cats=[];for(const o of options)if(o.category&&!cats.some(x=>x.id===o.category))cats.push({id:o.category,name:o.categoryName||o.category,count:options.filter(x=>x.category===o.category).length});return cats;}
function segmentList(options,view={}){
 if(!segmentFilterable(options))return options;
 const cat=view.cat&&options.some(o=>o.category===view.cat)?view.cat:'all';
 let list=options.filter(o=>cat==='all'||o.category===cat);
 if(view.sort==='fit')list=list.map((o,i)=>({o,i})).sort((x,y)=>((y.o.score||0)-(x.o.score||0))||(x.i-y.i)).map(x=>x.o);
 return list;
}
// A finish explained for whoever is booked: a tag team is named, never "your wrestler".
function finishExplanation(finish,w){const t=FINISH_EXPLANATIONS[finish]||'';return w?.team?t.replace(/^Your wrestler is/,w.name+' are'):t;}
function bookingTerms(o,w,terms=o){
 const x={...o,...terms};
 return D.SLOTS[x.slot].name+' match. '+D.FINISHES[x.finish].name+'. '+finishExplanation(x.finish,w)+' '+(x.stip?OfficeStips.STIPS[x.stip]?.name+'. ':'')+'Purse (match pay) '+money(o.programme?OfficeProgrammes.totalPurse(o,w):G.purse(x,w))+'.';
}
function offerTerms(o,w,returnTo){
 const live=s().offers.find(x=>x.id===o.id),worker=G.W(w.id);
 if(!live||!worker||!G.offerCandidates(live).some(x=>x.id===worker.id)){screen('Offer unavailable','This invitation can no longer be accepted by this wrestler.',[back(returnTo)]);return;}
 o=live;w=worker;
 const p=G.P(o.pid),f=G.F(o.rid),t=o.talk;
 const body=p.name+' wants '+w.name+' against '+f.name+'. '+(o.programme?o.programme.beats.length+' match programme. ':'')+bookingTerms(o,w)+' '+(o.eventAbs===G.abs()?'This week.':'Future week '+o.eventAbs+'.')+' Reply by week '+o.expiresAbs+'.';
 const choices=[];
 if(!t||t.step==='start'||t.step==='done')choices.push(a('book',t?.step==='done'?'Sign current terms':'Accept offered terms',()=>signBooking(o,w,()=>offerTerms(o,w,returnTo))));
 if(!o.programme&&(t||s().focus>0))choices.push(a('talk',t?.step==='done'?'Review negotiation':t&&t.step!=='start'?'Resume negotiation':'Negotiate with '+p.voice,()=>negotiation(o.id,w.id,0,'main','',returnTo)));
 choices.push(back(returnTo));
 screen('Contract offer',body+(!o.programme?' '+s().focus+' management '+plural(s().focus,'meeting')+' left. Asking for changes uses one meeting; signing as offered does not.':''),choices,{portrait:w});
}
function signBooking(o,w,cancel,revert=false){
 const original=revert?o.talk?.original:null;
 confirm('Sign the booking?', 'Commit '+w.name+' to '+G.P(o.pid).name+'. '+bookingTerms(o,w,original||o),'Sign contract',()=>{
  const current=s().offers.find(x=>x.id===o.id);
  if(!current){screen('Booking unavailable','This invitation is no longer available.',[back(offers)]);return;}
  if(revert){const r=G.talkMove(o.id,w.id,'revert');if(r.error){screen('Booking unavailable',r.error,[back(cancel)]);return;}}
  const e=G.book(o.id,w.id);if(e){screen('Booking unavailable',e,[back(offers)]);return;}
  desk('Booking confirmed for '+w.name+'.');
 },cancel);
}
function leaveNegotiation(oid,wid,returnTo=offers){
 const o=s().offers.find(x=>x.id===oid),w=G.W(wid);
 // Merely opening a discussion never reserves the wrestler or spends a meeting.
 if(o?.talk?.step==='start'){o.talk=null;G.save();}
 if(o&&w)offerTerms(o,w,returnTo);else returnTo();
}
function negotiation(oid,wid,page=0,section='main',extra='',returnTo=offers){
 const r=G.meeting(oid,wid);
 if(r.error){screen('Negotiation unavailable',r.error,[back(returnTo)]);return;}
 const {offer:o,talk:t}=r,w=G.W(wid),p=G.P(o.pid),read=OfficeNegotiationsV2.read(o,w),trades=OfficeNegotiationsV2.tradeOptions(o,w,t);
 const go=(page=0,section='main')=>negotiation(oid,wid,page,section,'',returnTo);
 const reopen=()=>go(page,section),root=()=>go();
 const move=id=>{
  const perform=()=>{
   const x=G.talkMove(oid,wid,id);
   if(x.error){screen('Negotiation',x.error,[back(reopen)]);return;}
   if(x.withdrawn){screen('Invitation withdrawn',x.detail||'The promoter has withdrawn the booking.',[back(returnTo)]);return;}
   root();
  };
  if(id==='reply:walk')confirm('Walk away?', 'This withdraws the invitation. It cannot be undone.','Withdraw from booking',perform,reopen);
  else if(id==='push:hold')confirm('Insist on the full change?', 'Promoter trust will fall by '+read.hardballCost+'. The booking could be withdrawn.','Insist on the full change',perform,reopen);
  else perform();
 };
 const last=t.log?.slice(-2).map(x=>x.who+': '+x.text).join('\n')||'';
 const body=(extra?extra+'\n':'')+last+'\n'+(t.proposal&&t.step!=='done'?'Proposed, not accepted: '+bookingTerms(o,w,t.proposal):'Current unsigned terms: '+bookingTerms(o,w))+'\n'+(t.package?'Exchange: '+t.package.give+' in return for '+t.package.get+'.\n':'')+'Trust '+p.trust+'. '+s().focus+' '+plural(s().focus,'meeting')+' left.'+(t.step==='start'?' '+read.signal:'')+(t.detail?' '+t.detail:'');
 const leave=()=>leaveNegotiation(oid,wid,returnTo);
 if(section==='history'){
  const rows=t.log||[],pages=Math.max(1,Math.ceil(rows.length/3)),i=Math.max(0,Math.min(page,pages-1));
  screen('Negotiation transcript',rows.slice(i*3,i*3+3).map(x=>x.who+': '+x.text).join('\n')+'\nPage '+(i+1)+' of '+pages,[...(pages>1?[a('next','Next page',()=>go((i+1)%pages,'history'))]:[]),back(root)]);return;
 }
 if(section==='details'){
  screen('Promoter and terms',[p.voice,read.name,read.priority,w?.team?String(read.evidence).replace(/this wrestler/g,'this team'):read.evidence,read.warning].filter(Boolean).map(t=>String(t).replace(/\.$/,'')).join('. ')+'.'+'\nOriginal: '+bookingTerms(o,w,t.original)+'\n'+(t.proposal&&t.step!=='done'?'Proposed, not accepted: '+bookingTerms(o,w,t.proposal):'Current unsigned terms: '+bookingTerms(o,w)),[a('history','Read full conversation',()=>go(0,'history')),back(root)]);return;
 }
 if(section==='stips'||section==='trades'){
  const rows=section==='stips'?Object.entries(OfficeStips.STIPS).map(([id,x])=>({id:'ask:stip:'+id,label:x.name,hint:x.hint+(OfficeStips.tasteOf(p,id)>=8?' '+p.voice+' likes this.':OfficeStips.tasteOf(p,id)<=-8?' '+p.voice+' dislikes this.':'')})):trades.map(x=>({id:'trade:'+x.id,label:x.label,hint:x.hint}));
  const pages=Math.max(1,Math.ceil(rows.length/3)),i=Math.max(0,Math.min(page,pages-1));
  screen(section==='stips'?'Match stipulations':'Concrete exchanges','Choose a request. '+(section==='trades'?'A rejected trade costs one promoter trust. ':'')+'Page '+(i+1)+' of '+pages,rows.slice(i*3,i*3+3).map(x=>a(x.id,x.label,()=>move(x.id),x.hint||'')).concat(pages>1?[a('next','Next page',()=>go((i+1)%pages,section))]:[],back(root)));return;
 }
 if(t.step==='done'){
  const changed=t.original.slot!==o.slot||t.original.finish!==o.finish||(t.original.stip||null)!==(o.stip||null)||t.original.fee!==G.purse(o,w);
  screen('Negotiation complete',body,[a('sign',changed?'Sign accepted terms':'Sign original terms',()=>signBooking(o,w,root)),...(changed?[a('original','Sign original terms',()=>signBooking(o,w,root,true))]:[]),a('details','Review terms and transcript',()=>go(0,'details')),a('later','Decide later',leave)]);return;
 }
 const opts=OfficeSwitchNegotiation.options(o,t,read,trades,s().focus);
 const pages=Math.max(1,Math.ceil(opts.length/3)),i=Math.max(0,Math.min(page,pages-1));
 const buttons=opts.slice(i*3,i*3+3).map(x=>a(x.id,x.label,()=>['stips','trades'].includes(x.id)?go(0,x.id):move(x.id),x.hint||'')),shown=buttons.slice();
 if(pages>1)buttons.push(a('next','More responses',()=>go((i+1)%pages)));
 buttons.push(a('review','Review or leave discussion',()=>screen('Review discussion','Nothing is booked until you sign.',[a('full','Hear these responses in full',()=>reportPages('Responses in full',shown.map(x=>x.label+(x.hint?'. '+x.hint:'')),reopen)),a('details','Promoter, terms and transcript',()=>go(0,'details')),...(t.step==='start'?[a('sign','Sign as offered',()=>signBooking(o,w,root))]:t.step!=='done'?[a('original','Keep and sign original terms',()=>confirm('Return to original terms?','Any unaccepted proposal will be discarded. The meeting and trust costs remain.','Keep original terms',()=>{const x=G.talkMove(oid,wid,'reply:original');if(x.error){screen('Negotiation',x.error,[back(root)]);return;}root();},root))]:[]),a('later','Decide later',leave),back(root)])));
 screen('Speaking with '+p.voice,body+(pages>1?' Responses page '+(i+1)+' of '+pages+'.':''),buttons,{kicker:'BOOKING OFFICE · '+p.name.toUpperCase()});
}
function advance(){
 if(s()?.switchAfter||s()?.after?.autonomous||active||s()?.tagBookings?.active||planning?.room){desk();return;}
 if(resumeTagAfter())return;
 if(G.pending().length){screen('Reply before continuing','There are decisions waiting in your inbox.',[a('inbox','Review inbox',inbox),back(()=>desk())]);return;}
 OfficeTerritory.reconcileOrdinaryTitles();
 if(!s().roster.length&&s().week===1&&s().switchDifficulty!=='relaxed'){screen('Build your stable','Sign your first wrestler before continuing.',[a('scout','Find talent',scout),back(()=>desk())]);return;}
 const b=G.officeBrief();
 const nights=s().card.length+tagPending().length;
 // FB05c: one short spoken readiness line for the singles card, before the night can still be cancelled.
 const R=globalThis.OfficeMatchReadiness,ready=R?s().card.map(c=>R.spoken(R.check(G,s(),c,G.abs()))).filter(Boolean):[];
 confirm(nights?'Start match night?':'Advance without a match?',nights+' booked '+plural(nights,'match','matches')+'. '+b.today.length+' bookable offers this week and '+b.deadline.length+' future offers expiring. Projected bank after costs '+money(b.after)+'.'+(ready.length?' Ready check. '+ready.join(' '):''),nights?'Start match night':'Advance week',()=>nights?prepare():endWeek(),()=>desk());
}
function persistPlanning(){
 try{if(planning)profileStorage.setItem(PLAN_KEY,JSON.stringify({careerSeed:s().careerSeed,period:G.abs(),plan:planning}));else profileStorage.removeItem(PLAN_KEY);planSaveError='';return true;}
 catch(e){planSaveError='Backstage progress could not be saved. Keep this page open.';return false;}
}
function restorePlanning(){
 planning=null;planLoadToken++;
 try{const v=JSON.parse(profileStorage.getItem(PLAN_KEY)||'null');
  if(!active&&v&&v.careerSeed===s().careerSeed&&v.period===G.abs()&&s().card.some(c=>c.id===v.plan?.cid)&&v.plan.room?.v===3&&!G.resultRecorded({id:v.plan.cid}))planning=v.plan;
 }catch(e){planSaveError='The saved backstage conversation could not be restored.';}
}
const structureDescriptions={traditional:'Start strong, take the pressure, fight back and reach the finish.',classic_american:'Guided opening, pressure, comeback and payoff.',kings_road:'Technical exchanges, escalation, callback and finish build.',chickenshit_heel:'Avoid, get exposed, use a shortcut, then survive.',dominant_ace:'Take control, absorb a challenge and reassert dominance.'};
function prepare(page=0,manual=false,restoreId=null){
 if(s()?.switchAfter||s()?.after?.autonomous){afterScreen();return;}
 if(resumeTagAfter())return;
 if(active){matchScreen();return;}
 if(s()?.tagBookings?.active){tagMatch();return;}
 if(planning?.room&&s().card.some(c=>c.id===planning.cid)){if(planning.onMic)preMatch();else roomScreen();return;}
 if(TAGS&&tagPending().length){tagNight(tagPending().find(c=>c.plan||c.promoState)||tagPending()[0]);return;}
 const c=s().card.slice().sort((a,b)=>D.SLOTS[a.slot].rank-D.SLOTS[b.slot].rank)[0];
 if(!c){endWeek();return;}
 const w=G.W(c.wid),f=G.F(c.rid),choices=[{id:'traditional',label:'Traditional'},...OfficeSheets.STRUCTURES.catalogue()],pages=Math.ceil(choices.length/3);
 if(guided()&&!manual){screen('Dennis: shape the match',w.name+' versus '+f.name+'. '+D.FINISHES[c.finish].name+'. The layout is the story of the match, not the winner. A traditional layout is a straightforward starting point. You still make the backstage decisions.',[a('recommended','Use traditional layout',()=>beginRoom(c,null)),a('custom','Choose another match structure',()=>prepare(0,true)),a('pause','Pause',()=>pause(()=>prepare()))],{portrait:w,scene:matchScene(c,w,f,'backstage')});return;}
 screen('Shape the match',w.name+' versus '+f.name+'. '+D.FINISHES[c.finish].name+'. Choose how the match unfolds. This never changes the booked winner. Page '+(page+1)+' of '+pages+'.',choices.slice(page*3,page*3+3).map(x=>a(x.id,x.label+'. '+structureDescriptions[x.id],()=>x.id==='traditional'?beginRoom(c,null):chooseLead(c,x.id,page))).concat(pages>1?[a('next','More structures',()=>prepare((page+1)%pages,true))]:[],back(()=>desk())),{portrait:w,scene:matchScene(c,w,f,'backstage'),restoreId});
}
function chooseLead(c,id,page){
 const w=G.W(c.wid),f=G.F(c.rid);
 screen('Choose the dramatic lead','Who should shape the story and rhythm of the match? This is not a choice of winner.',[a('w',w.name,()=>beginRoom(c,{id,lead:'w'})),a('f',f.name,()=>beginRoom(c,{id,lead:'f'})),back(()=>prepare(page,true,id))],{portrait:w});
}
function beginRoom(c,choice){
 const w=G.W(c.wid),f=G.F(c.rid),p=G.P(c.pid),token=++planLoadToken;
 const begin=banks=>{
  if(token!==planLoadToken||active||!s().card.some(x=>x.id===c.id))return;
  const opts={recent:s().roomRecent||[],threads:OfficeRoom.liveThreads(s().roomThreads,c.eventAbs??G.abs()),heat:G.feud(w.id,f.id)?.heat||0,rehearsed:G.rehearsed(w)};
  if(choice)Object.assign(opts,{structure:choice,structurePlanning:true,finishLedPlanning:true,planningCareer:s(),planningInitiative:true,planningProposal:true,planningDialogue:true,planningBargaining:true,planningSequences:true,planningSequencePolicy:3,planningAdaptiveEntries:true,planningContinuationVersion:1,planningSequenceSigning:true,planningBanks:banks});
  try{planning={cid:c.id,choice,room:OfficeRoom.begin(c,w,f,p,opts)};persistPlanning();roomScreen();}
  catch(e){console.error(e);planning=null;screen('Backstage unavailable','Could not prepare the conversation. Choose a structure to retry.',[back(()=>prepare())]);}
 };
 if(!choice){begin([]);return;}
 screen('Backstage','Preparing the wrestlers’ conversation.',[a('cancel','Cancel',()=>{planLoadToken++;prepare();}),a('pause','Pause / help',()=>{planLoadToken++;pause(()=>beginRoom(c,choice));})],{portrait:w});
 Promise.resolve(OfficePlanningDialogue.loadPair(w,f)).catch(()=>[]).then(begin);
}
// The desktop planning board, spoken (Switch catch-up S2). Every fact comes from the
// engine's room view: move metadata, finish preparation, objections and warnings.
function routeNeeds(o,st){
 return {limb_finish:'Focused damage 4 or more'+(o.target?' on '+st.f.short+'’s '+o.target:''),submission_defeat:'Focused damage to our wrestler 4 or more',injury_gives:'Focused damage to our wrestler 3 or more',reversal_finisher:'3 reversals by '+st.w.short,finisher_reversed:'3 reversals by '+st.f.short}[o.route]||o.requirement||'Nothing extra in the ring';
}
function finishHint(o,st){
 return [routeNeeds(o,st),...(o.tags||[]).filter(t=>/objects|Hard to set up|recommends/.test(t)),o.recommended&&o.reason?o.reason:''].filter(Boolean).join(' · ');
}
function moveFacts(card,lead,unit){
 if(card.id?.endsWith('_open'))return '';
 const d=card.comparison,out=[];
 if(card.performer&&card.performer!==lead)out.push('by '+card.performer);
 if(d?.part)out.push(d.part+(d.focus?', focused damage plus '+d.focus:''));else if(d?.focus)out.push('focused damage plus '+d.focus);
 if(d?.effort!=null)out.push('stamina '+(d.effort<0?'plus '+Math.abs(d.effort):d.effort>0?'minus '+d.effort:'no change'));
 if(d?.crowd!=null)out.push('crowd '+(d.crowd<0?'negative':d.crowd===0?'neutral':d.crowd>=4?'high':d.crowd>=2?'medium':'low'));
 if(card.contribution>0)out.push('plus '+card.contribution+' '+(card.contribution===1&&unit==='reversals'?'reversal':unit||'setup'));
 if(card.risk)out.push('high risk');
 if(card.impossible)out.push('will not work');
 out.push(...(card.tags||[]).filter(t=>!/suggestion|risk|not work|finish setup|support the finish|No named move|^Base stamina cost |^Works the |^Wears them down$|^Recovery opportunity$|^Helps finish setup$/i.test(t)).map(t=>t.replace(/^Possible counter: /,'counter: ').replace(/ ▲$/,' likes it').replace(/ ▼$/,' dislikes it')));
 return out.join(' · ');
}
function preparationText(v){
 const m=v.finishPlan?.preparation;if(!m)return '';
 return m.planned+' of '+m.required+' '+m.unit+' planned'+(m.performer?' for '+m.performer:'')+'. '+(m.planned>=m.required?'The called spots could support the finish if performed successfully.':'Choose supporting spots or earn the remainder in the ring.')+(m.unit==='focused damage'?(m.estimated?' Best compatible target'+(m.target?': '+m.target:'')+'. The actual target is decided in the ring.':' Focused target: '+(m.victim?m.victim+'’s ':'')+(m.targetLabel||m.target)+'. Only '+(m.performer||'the required wrestler')+'’s attacks on that target count.'):'');
}
function finishDescription(v){
 const lines=[v.finishPlan?.summary,...(v.board||[]).map(x=>x.name+': '+(x.current||'called in the ring'))].filter(Boolean);
 return lines.length?lines.map(x=>x.replace(/\.$/,'')).join('. ')+'.':'';
}
function finishStatus(v){
 const f=v.finishPlan;if(!f)return '';
 return (f.kind==='warning'?'Needs revision. ':f.kind==='conditional'?'Must be earned in the ring. ':'No additional finish threshold. ')+f.summary;
}
function finishBlocked(v,st){return !!(st.structurePlanning&&v.finishPlan?.blocked);}
function roomMinutes(st,c){return st.sheet?.minutes||Math.max(5,(c?.minutes||st.minutes||12)+(st.fx?.minutes||0));}
function windowText(r,minutes){
 if(!Array.isArray(r.window))return '';
 const a=Math.round(r.window[0]*minutes),b=Math.max(a+1,Math.round(r.window[1]*minutes));
 return 'minutes '+a+' to '+b;
}
function professionalText(st){
 const note=st.structurePlanning?OfficeMemory.professionalSummary?.(st.planningEvidence?.participants?.w?.relationship?.professional):null;
 return note?'Previous working experience: '+note:'';
}
function roomText(v,st){
 const latest=v.log.slice(-3).map(x=>x.who+': '+x.text).join('\n');
 const moods=st.w.short+' is '+v.moods.w.word+'. '+st.f.short+' is '+v.moods.f.word+'.';
 return latest+'\n'+v.ask+'\n'+moods;
}
function roomReview(v,st=null){
 const b=v.structureBrief;
 return [v.finishPlan?.label?'Finish: '+v.finishPlan.label:'',v.finishPlan?.requirement||'',finishStatus(v),preparationText(v),b?b.label+'. '+b.lead+' leads. '+b.approach+'. '+b.focus+'. '+b.advice:'',...(v.review||v.board||[]).map(x=>x.name+': '+(x.current||'Called in the ring')),st?professionalText(st):'',v.story?.verdict||''].filter(Boolean).join('\n');
}
// On a successful new decision, show only the newly spoken lines. History and
// explicit re-entry retain context; this cursor is never persisted to the career.
function guidedLines(log,previousCount,limit){return previousCount!==null&&previousCount>=0&&previousCount<=log.length?log.slice(previousCount):log.slice(-limit);}
function roomScreen(page=0,section='main',extra='',previousCount=null,historyReturn=null){
 if(!planning?.room){prepare();return;}
 const st=planning.room,c=s().card.find(x=>x.id===planning.cid);let v=OfficeRoom.view(st);
 if(!c){planning=null;persistPlanning();desk('The booked match is no longer available.');return;}
 if(guided()&&routineDelegation()&&!planning.fullRoom&&section==='main'){
  const id=routineChoice(v);
  if(id){
   const label=v.options.find(o=>o.id===id).label;
   showRoutineDecision: {
    try{OfficeRoom.act(st,id);}catch(e){console.error(e);planning.fullRoom=true;persistPlanning();break showRoutineDecision;}
    (planning.delegated??=[]).push({situation:v.situation,id,label});
    const saved=persistPlanning();
    screen('Dennis handled a routine choice',label+' '+(saved?'Decision saved.':'Progress could not be saved. Keep this page open.'),[a('continue','Continue meeting',()=>roomScreen()),a('history','Read conversation',()=>roomScreen(0,'history','',null,()=>roomScreen())),a('settings','Routine delegation settings',()=>delegationSettings(()=>roomScreen()))]);return;
   }
   v=OfficeRoom.view(st);
  }
 }
 const scene=matchScene(c,st.w,st.f,'backstage',['Meeting '+v.step+' / '+v.total,st.w.short+': '+v.moods.w.word,st.f.short+': '+v.moods.f.word]);
 const show=(title,body,choices,opts={})=>screen(title,body,choices,{...opts,scene});
 const root=()=>roomScreen(),returnHere=()=>roomScreen(page,section,extra,previousCount,historyReturn),pauseHere=()=>pause(returnHere);
 const act=(id,stay=false)=>{
  const before=v.log.length;
   try{OfficeRoom.act(st,id);persistPlanning();}
  catch(e){console.error(e);show('Backstage decision','Dennis could not agree that choice. Review the plan before trying again.',[back(returnHere)]);return;}
  roomScreen(0,stay&&st.stage==='board'?section:'main','',before);
 };
 const fmt=o=>o.label+(o.selected?' — selected':'');
 const hint=o=>[o.hint,effectText(o.tags||[])].filter(Boolean).join(' ');
 const short=o=>o.tags?.length?shortRead(fmt(o),o.tags):null;
 const pageChoices=(rows,fn,backFn)=>{
  const pages=Math.max(1,Math.ceil(rows.length/3)),i=Math.max(0,Math.min(page,pages-1));
  return rows.slice(i*3,i*3+3).map(o=>a(o.id,fmt(o),()=>fn(o),hint(o),short(o))).concat(pages>1?[a('next','More options — page '+((i+1)%pages+1),()=>roomScreen((i+1)%pages,section))]:[],[back(backFn)]);
 };
 if(section==='history'){
  const pages=Math.max(1,Math.ceil(v.log.length/3)),i=Math.max(0,Math.min(page,pages-1));
  show('Backstage conversation',v.log.slice(i*3,i*3+3).map(x=>x.who+': '+x.text).join('\n')+'\nPage '+(i+1)+' of '+pages,[...(pages>1?[a('next','Next page',()=>roomScreen((i+1)%pages,'history','',null,historyReturn))]:[]),back(historyReturn||root)]);return;
 }
 if(section==='more'){
  show('Backstage options','Your current plan is saved when storage is available. No match time passes here.',[a('history','Read full conversation',()=>roomScreen(0,'history')),a('pause','Pause / settings',pauseHere),back(root)]);return;
 }
 const body=(extra?extra+'\n':'')+(guided()&&!planning.fullRoom?guidedLines(v.log,previousCount,2).map(x=>x.who+': '+x.text).join('\n')+'\n'+v.ask:roomText(v,st));
 const assisted=guided()&&!planning.fullRoom;
 const detailed=()=>{planning.fullRoom=true;persistPlanning();root();};
 if(assisted&&section==='main'&&v.stage==='plan'){
  const candidates=v.options||[],recommended=guidePlan(st.w,st.promoter,candidates);
  const preview=JSON.parse(JSON.stringify(st));
  if(recommended)OfficeRoom.act(preview,recommended.id);
  const proposed=OfficeRoom.view(preview),description=finishDescription(proposed);
  show('Dennis: suggested layout',v.ask+' '+(st.w.fatigue>=78||st.w.injury?'Condition is poor, so protect the wrestler with a safer match if possible. ':'')+(recommended?recommended.label+'. '+recommended.hint:'')+' '+description,[
   ...(recommended?[a('approve','Use '+recommended.label+' and Dennis’s running order',()=>{
    OfficeRoom.act(st,recommended.id);
    if(OfficeRoom.view(st).options.some(x=>x.id==='board_ok'))OfficeRoom.act(st,'board_ok');
    persistPlanning();root();
   })]:[]),a('custom','Plan the details myself',detailed),a('pause','Pause',pauseHere)],{portrait:st.w});return;
 }
 if(assisted&&section==='main'&&v.stage==='review'&&v.options.some(x=>x.id==='review_ok')){
  show('Dennis: final agreement',body+'\n'+roomReview(v,st)+'\nApprove the agreed finish and send them out with a calm reminder to work safely, or adjust it yourself.',[
   a('approve','Approve & go to the microphone',()=>{OfficeRoom.act(st,'review_ok');if(OfficeRoom.view(st).options.some(x=>x.id==='talk_calm'))OfficeRoom.act(st,'talk_calm');if(st.stage==='done'&&st.sheet?.signed){planning.onMic=true;persistPlanning();preMatch();}else{persistPlanning();root();}},'Approve the layout and give a calm safety reminder.'),
   a('custom','Review or change the details',detailed),a('pause','Pause',pauseHere)],{portrait:st.w});return;
 }
 if(v.stage==='done'){
  const sh=st.sheet;
  show('Match layout signed',body+'\n'+(sh?.premise||'')+'\n'+v.agreed.join('. ')+'. '+(OfficeSigning.eligible(c)?'A public contract signing is next.':sh?.skipPromo?'No promo tonight.':'Choose the microphone segment next.'),[a('ring',OfficeSigning.eligible(c)?'To the contract signing':sh?.skipPromo?'Go to ringside':'To the microphone',()=>{planning.onMic=true;persistPlanning();preMatch();}),a('history','Review conversation',()=>roomScreen(0,'history')),a('pause','Pause',pauseHere)],{portrait:st.w});return;
 }
 if(v.stage==='board'){
  if(assisted&&section==='main'&&v.options.some(x=>x.id==='board_ok')){
   if(finishBlocked(v,st)){show('Dennis: the running order needs revision',v.ask+'\n'+roomReview(v,st)+'\nResolve the objectives named in the warning before agreeing.',[a('custom','Change the finish or called spots',detailed),a('pause','Pause',pauseHere)],{portrait:st.w});return;}
   show('Dennis: agree the running order',v.ask+'\n'+roomReview(v,st),[a('agree','Accept the suggested running order',()=>act('board_ok')),a('custom','Change the finish or called spots',detailed),a('pause','Pause',pauseHere)],{portrait:st.w});return;
  }
  if(section==='finish'){
   const routes=(v.finishes||[]).map(o=>({...o,hint:finishHint(o,st),tags:[]}));
   show('Choose the finishing route',body+'\n'+[finishStatus(v),preparationText(v)].filter(Boolean).join('\n'),pageChoices(routes,o=>act(o.id,true),root),{portrait:st.w});return;
  }
  if(section==='falls'){
   const rows=(v.fallChoices||[]).map(o=>({...o,label:o.fallGroup+': '+o.label,tags:[]}));
   show('Sequence of falls','Two out of three falls. The final fall uses the agreed finish.\n'+[...new Set(rows.map(o=>o.fallGroup))].map(g=>g+': '+(v.fallChoices.find(o=>o.fallGroup===g&&o.selected)?.label||'not chosen')).join('\n'),pageChoices(rows,o=>act(o.id,true),root),{portrait:st.w});return;
  }
  if(section==='target'){
   show('Choose the body part','The called moves will work the selected target.',pageChoices(v.targetChoices||[],o=>act(o.id,true),root),{portrait:st.w});return;
  }
  if(section==='objectives'){
   const minutes=roomMinutes(st,c),lead=r=>r.actor==='w'?st.w.short:r.actor==='f'?st.f.short:'Either';
   const rows=v.board.map(r=>({id:r.slot,label:r.name,hint:[lead(r),windowText(r,minutes),r.current||'Called in the ring',r.contribution?'plus '+r.contribution+' '+(v.finishPlan?.preparation?.unit||'setup'):''].filter(Boolean).join(' · ')}));
   show(st.structurePlanning?'Dramatic objectives':'Called spots','Choose an objective to edit. A '+minutes+' minute match.\n'+rows.map(r=>r.label+': '+r.hint).join('\n')+(preparationText(v)?'\n'+preparationText(v):''),pageChoices(rows,o=>roomScreen(0,'objective:'+o.id),root));return;
  }
  if(section.startsWith('objective:')){
   const row=v.board.find(r=>r.slot===section.slice(10));
   if(!row){root();return;}
   const lead=row.actor==='w'?st.w.short:row.actor==='f'?st.f.short:null,unit=v.finishPlan?.preparation?.unit;
   const rows=row.cards.map(o=>({...o,tags:[],hint:moveFacts(o,lead,unit)}));
   const when=windowText(row,roomMinutes(st,c));
   show(row.name,row.ask+'\n'+(when?when[0].toUpperCase()+when.slice(1)+'. ':'')+'Currently: '+(row.current||'Called in the ring')+'.\n'+v.log.slice(-2).map(x=>x.who+': '+x.text).join('\n'),pageChoices(rows,o=>act(o.id,true),()=>roomScreen(0,'objectives')));return;
  }
  const blocked=finishBlocked(v,st);
  show(v.title,body+'\n'+roomReview(v,st)+(blocked?'\nThe running order cannot be agreed yet: resolve the objectives named in the warning.':''),[
   ...(v.finishes?.length?[a('finish','Choose finishing route',()=>roomScreen(0,'finish'))]:[]),
   ...(v.targetChoices?.length?[a('target','Choose the body part',()=>roomScreen(0,'target'))]:[]),
   ...(v.fallChoices?.length?[a('falls','Sequence of falls',()=>roomScreen(0,'falls'))]:[]),
   a('objectives',st.structurePlanning?'Edit dramatic objectives':'Edit called spots',()=>roomScreen(0,'objectives')),
   ...(blocked?[]:[a('agree','Agree finish and running order',()=>act('board_ok'))]),
   a('history','Review conversation',()=>roomScreen(0,'history','',null,returnHere))
  ],{portrait:st.w});return;
 }
 const text=v.stage==='review'?body+'\n'+roomReview(v,st):body;
 const rows=v.options||[],pages=Math.max(1,Math.ceil(rows.length/3)),i=Math.max(0,Math.min(page,pages-1));
 const choices=rows.slice(i*3,i*3+3).map(o=>a(o.id,fmt(o),()=>act(o.id),hint(o),short(o))),shown=choices.slice();
 if(pages>1)choices.push(a('next','More responses — page '+((i+1)%pages+1),()=>roomScreen((i+1)%pages)));
 choices.push(a('details','Details and conversation',()=>choiceDetails(shown,()=>roomScreen(0,'history','',null,returnHere),returnHere)));
 show(v.title,text+(pages>1?'\nPage '+(i+1)+' of '+pages+'.':''),choices,{portrait:st.w});
}
function switchLadder(c){
 try{const div=D.divisionOf(c.rid),r=OfficeTerritory.promotionRank(c.pid,div),holder=OfficeTerritory.title(c.pid,div)?.holder;
 const at=id=>{const i=r.findIndex(x=>x.id===id);return i<0?null:{rank:i+1,slot:r[i].slot,stable:r[i].stable||null};};
 return {size:r.length,w:at(c.wid),f:at(c.rid),champ:holder===c.wid?'w':holder===c.rid?'f':null,champName:G.P(c.pid)?.name+' '+D.DIVISIONS[div].name+' Champion',belt:c.title?D.belt(c.title.pid,c.title.div)?.name:null};
 }catch(e){return null;}
}
// The existing pre-match scene engines remain the authority for choices and effects.
function preMatch(page=0,section='main',previousCount=null,historyReturn=null){
 const P=planning,c=P&&s().card.find(x=>x.id===P.cid);
 if(!c||!P.room?.sheet?.signed){roomScreen();return;}
 const w=G.W(c.wid),f=G.F(c.rid),p=G.P(c.pid),SG=OfficeSegments,MP=OfficeMouthpiece;
 const scene=matchScene(c,w,f,'promo',['Layout signed']);
 const show=(title,body,choices,opts={})=>screen(title,body,choices,{...opts,scene});
 const root=()=>preMatch(),here=()=>preMatch(page,section,previousCount,historyReturn);
 const pauseHere=()=>pause(here);
 const label=x=>x.label;
 const hint=x=>[x.hint,effectText([...(x.tags||[]),...(x.risk?[x.risk]:[])])].filter(Boolean).join(' ');
 const short=x=>x.tags?.length||x.risk?shortRead(label(x),[...(x.tags||[]),...(x.risk?[x.risk]:[])]):null;
 const pick=(title,body,rows,select,backFn=null)=>{
  const pages=Math.max(1,Math.ceil(rows.length/3)),i=Math.max(0,Math.min(page,pages-1));
  const list=rows.slice(i*3,i*3+3).map(x=>a(x.id,label(x),()=>select(x),hint(x),short(x)));
  if(pages>1)list.push(a('next','More choices — page '+((i+1)%pages+1),()=>preMatch((i+1)%pages,section)));
  list.push(a('more',backFn?'Back':'Pause / settings',backFn||pauseHere));
  show(title,body+(pages>1?'\nPage '+(i+1)+' of '+pages+'.':''),list,{portrait:w,kicker:'PRE-MATCH · '+p.name.toUpperCase()});
 };
 const load=(ids,create)=>{
  const token=++planLoadToken;
  show('Preparing the microphone','Loading the wrestlers’ dialogue.',[a('pause','Pause',()=>{planLoadToken++;pause(root);})],{portrait:w});
  Promise.resolve().then(()=>OfficePromoBanks.load(ids.filter(Boolean))).catch(()=>[]).then(banks=>{
   if(token!==planLoadToken||planning!==P||active||!s().card.some(x=>x.id===c.id))return;
   try{create(banks);persistPlanning();root();}
   catch(e){console.error(e);show('Microphone unavailable','The conversation could not be prepared. Retry without advancing the match.',[a('retry','Retry',root),a('pause','Pause',pauseHere)]);}
  });
 };
 const seconds=OfficeRingside.seconds(c,w,f);
 if(P.corner===undefined){
  const available=seconds.filter(x=>!x.refuse);
  if(!available.length){P.corner='none';persistPlanning();}
  else if(section.startsWith('corner:')){
   const person=available.find(x=>x.id===section.slice(7));if(!person){root();return;}
   const jobs=person.jobs.map(id=>({id,label:OfficeRingside.JOBS[id].label,hint:OfficeRingside.JOBS[id].hint,tags:OfficeRingside.JOBS[id].tags}));
   pick(person.short+' — ringside role',person.note||'Choose what they will try to do at ringside.',jobs,x=>{P.corner=person.id+':'+x.id;persistPlanning();root();},root);return;
  }else{
   const rows=[{id:'none',label:'Nobody',hint:w.short+' walks out alone.'},...available.map(x=>({id:x.id,label:x.short,hint:x.note||'Available to accompany '+w.short+'.'}))];
   const refused=seconds.filter(x=>x.refuse).map(x=>x.refuse).join(' ');
   pick('Choose a ringside companion','Dennis: Who goes out with '+w.short+'? '+refused,rows,x=>{if(x.id==='none'){P.corner='none';persistPlanning();root();}else preMatch(0,'corner:'+x.id);});return;
  }
 }
 const arc=OfficeProgrammeArcs.options(c);
 if(arc&&!P.arcChoice){pick(arc.title,(arc.follow||'')+' '+arc.ask+' Programme chapter '+(arc.step+1)+' of '+arc.total+'.',arc.choices,x=>{P.arcChoice=x.id;persistPlanning();root();});return;}
 let kind,st,api;
 if(OfficeSigning.eligible(c)){
  if(!P.signing){P.signing=OfficeSigning.begin(c,w,f,p);persistPlanning();}
  kind='signing';st=P.signing;api=OfficeSigning;
 }else if(P.room.sheet.skipPromo){startMatch(c,P,null);return;}
 else{
  if(!P.segment&&guided()&&!P.fullPromo){
   const presets=[
    {id:'crowd',type:'solo',picks:['crowd','story','walk'],label:'Win over the crowd',hint:'Tell a true story and finish without making a promise.'},
    {id:'rival',type:'solo',picks:['rival','threat','walk'],label:'Stoke the rivalry',hint:'Address the opponent and make a threat. Feud heat may rise.'},
    {id:'tape',type:'vignette',picks:['road','intense','tight'],label:'Run a short recorded promo',hint:'A focused, lower-risk pre-taped segment; less potential impact than a live promo.'}
   ];
   if(w.mic<40)presets.unshift(presets.pop());
   const direct=presets;
   show('Dennis: what is the message?',SG.advice(c,w,f)+' Choose the direction and let '+w.short+' deliver it, or direct each individual line.',[
    ...direct.map(x=>a(x.id,x.label,()=>{P.quickPromo={...x,at:0};P.segment=x.type;persistPlanning();root();},x.hint)),
    a('duel','Face off with '+f.short,()=>{P.segment='duel';persistPlanning();root();},'Trade words with your opponent. You choose the responses.'),
    a('custom','More segments / full control',()=>{P.fullPromo=true;persistPlanning();root();}),a('pause','Pause',pauseHere)],{portrait:w,kicker:'PRE-MATCH · '+p.name.toUpperCase()});return;
  }
  if(!P.segment){
   pick('Choose a microphone segment','A promo is a speech or interview to entertain the fans and build interest in the match. Dennis: '+SG.advice(c,w,f),SG.menu(c,w,f,p),x=>{P.segment=x.id;persistPlanning();root();});return;
  }
  if(P.segment!=='duel'){
   if(!P.seg){
    if(SG.BANKED.has(P.segment)){load([OfficePromoIdentity.bankId(w)||w.id],banks=>{P.seg=SG.begin(P.segment,c,w,f,p,{banks});});return;}
    P.seg=SG.begin(P.segment,c,w,f,p,{banks:[]});persistPlanning();
   }
   kind='segment';st=P.seg;api=SG;
  }else{
   const talkers=!P.promo?MP.candidates(c,w):[];
   if(talkers.length&&!P.mouth){
    const rows=[{id:'none',label:w.short+' speaks for themselves',hint:'Own voice, microphone skill '+w.mic+'.'},...talkers.filter(x=>!x.refuse).map(x=>({id:x.id,label:x.short+' does the talking',hint:'Microphone skill '+x.mic+'. '+(x.note||'')+' '+(x.ego||'')}))];
    pick('Who has the microphone?','A mouthpiece speaks, but '+w.short+' is held to the words.',rows,x=>{P.mouth=x.id;persistPlanning();root();});return;
   }
   const mouth=P.mouth&&P.mouth!=='none'?MP.pick(c,w,P.mouth):null;
   const bid=x=>OfficePromoIdentity.bankId(x)||x.id;
   if(!P.promo){
    load([bid(mouth||w),bid(f)],banks=>{
     const arcIntro=OfficeProgrammeArcs.intro(c,P.arcChoice);
     P.promo=OfficeMic.begin(c,w,f,G.feud(w.id,f.id),P.room.sheet,p,{mouth,mouthProfile:mouth?G.W(mouth.id):null,arc:arcIntro,directed:true,formats:true,dialogue:true,authored:true,banks,composition:true,semantic:true,fuzzy:true,fuzzyEmotion:true,fuzzyPacing:true,fuzzyAudience:true,fuzzyBalance:true});
     const intro=window.OfficeRivalry?.introFor(P.promo.core);
     if(intro&&P.promo.openingQuestion){P.promo.log[0].line=intro;P.promo.openingQuestion={...P.promo.openingQuestion,kind:'record',prompt:intro};}
     else if(intro)P.promo.log[0].line=P.promo.director?.format?P.promo.log[0].line+' '+intro:arcIntro?arcIntro.prompt+' '+intro:intro;
    });return;
   }
   if(P.promo.authoredDialogue&&!Array.isArray(P.promo.authoredDialogue.banks)&&P.promo.stage!=='done'){
    load([bid(P.promo.speaker||w),bid(f)],banks=>{P.promo.authoredDialogue.banks=banks;});return;
   }
   kind='duel';st=P.promo;api=OfficeMic;
  }
 }
 if(kind==='segment'&&P.quickPromo&&st.stage!=='done'){
  const q=P.quickPromo;
  try{
   while(st.stage!=='done'&&q.at<q.picks.length){
    const id=q.picks[q.at];
    if(!api.view(st).options.some(x=>x.id===id)||!api.choose(st,id))throw Error('Preset response unavailable');
    q.at++;persistPlanning();
   }
  }catch(e){console.error(e);P.quickPromo=null;P.fullPromo=true;persistPlanning();root();return;}
 }
 const v=api.view(st),entries=v.log.map(e=>({who:e.speaker||e.who||'Stage',text:e.line||e.text||'',swing:e.swing||0})),done=v.stage==='done';
 const renderEntries=rows=>rows.map(e=>e.who+': '+e.text+(e.swing?' (crowd '+swingText(e.swing)+')':'')).join('\n');
 if(section==='history'){
  const pages=Math.max(1,Math.ceil(entries.length/3)),i=Math.max(0,Math.min(page,pages-1));
  show('Microphone transcript',renderEntries(entries.slice(i*3,i*3+3))+'\nPage '+(i+1)+' of '+pages,[...(pages>1?[a('next','Next page',()=>preMatch((i+1)%pages,'history',null,historyReturn))]:[]),back(historyReturn||root)]);return;
 }
 if(section==='more'){
  show('Microphone options','Your conversation is saved. No match time passes here.',[a('history','Read the full conversation',()=>preMatch(0,'history')),a('pause','Pause / settings',()=>pause(root)),back(root)]);return;
 }
 const result=done?api.result(st):null;
 const mood=kind==='duel'?'Crowd: '+v.meterWord+'. '+crowdTrace(v.log,done?0:4):kind==='signing'?'Tension: '+v.tensionWord+'.':v.meter.label+': '+v.meter.word+'.';
 scene.read=[kind==='duel'?'Crowd: '+v.meterWord+'.':mood,kind==='segment'?'Segment '+Math.min(v.round+1,v.total)+' / '+v.total:kind==='signing'?'Contract signing':'Face to face'];
 const context=[...(v.read||[]),v.cue,v.unresolved,v.conversation?.subject?'Subject: '+v.conversation.subject:null,v.conversation?.latestPoint,v.claim?.thesis?'Your argument: '+v.claim.thesis:null,v.claim?.evidence,...(v.record||[])].filter(Boolean).join('\n');
 const reconciliation=result?OfficeRoom.promoReconciliation(P.room.sheet,result,w,f,c.finish):null;
 const body=renderEntries(guided()&&!P.fullPromo?guidedLines(entries,previousCount,2):entries.slice(-3))+'\n'+mood+'\n'+(done?[result?.reaction,result?.hook,result?.tactic?.stake,reconciliation?'Dennis: '+reconciliation.reason:null].filter(Boolean).join('\n'):[v.help,context].filter(Boolean).join('\n'));
 const title=kind==='signing'?'Contract signing — '+v.name:kind==='duel'?(v.conversation?.formatName||'Promo duel')+' — '+v.name:v.name+' — '+v.heading;
 if(done){const parts=P.quickPromo?[...entries.filter(e=>e.text).map(e=>({text:e.text})),{text:[result?.reaction,result?.hook,reconciliation?'Dennis: '+reconciliation.reason:null].filter(Boolean).join(' ')}]:null;show(title,body,[a('ring','Ring the bell',()=>startMatch(c,P,result)),a('history','Review conversation',()=>preMatch(0,'history')),a('pause','Pause',pauseHere)],{portrait:w,kicker:'PRE-MATCH · '+p.name.toUpperCase(),speechParts:parts});return;}
 const filterable=kind==='segment'&&segmentFilterable(v.options||[]),view=P.segView||{};
 if(section==='view'&&filterable){
  const cats=[{id:'all',name:'All',count:v.options.length},...segmentCategories(v.options)],at=Math.max(0,cats.findIndex(x=>x.id===(view.cat||'all'))),cat=cats[at];
  const set=(x,id)=>{P.segView={...view,...x};persistPlanning();segViewFocus=id;preMatch(0,'view');},focus=segViewFocus;segViewFocus=null;
  show('Narrow the settings','Showing '+cat.name.toLowerCase()+' settings ('+cat.count+'), '+(view.sort==='fit'?'best fit first':'in category order')+'. This only changes the list; every setting does the same thing.',[
   a('cat','Category: '+cat.name+' — '+cat.count,()=>set({cat:cats[(at+1)%cats.length].id},'cat'),'Press to show the next category.'),
   a('sort','Order: '+(view.sort==='fit'?'best fit first':'by category'),()=>set({sort:view.sort==='fit'?'category':'fit'},'sort'),'Best fit puts the settings that suit tonight first.'),
   a('full','Hear the settings in full',()=>reportPages('Settings in full',segmentList(v.options,view).map(x=>label(x)+'. '+hint(x)),()=>preMatch(0,'view'))),
   a('history','Review conversation',()=>preMatch(0,'history',null,()=>preMatch(0,'view'))),
   back(root)],{restoreId:focus});return;
 }
 const rows=filterable?segmentList(v.options,view):v.options||[],pages=Math.max(1,Math.ceil(rows.length/3)),i=Math.max(0,Math.min(page,pages-1));
 const buttons=rows.slice(i*3,i*3+3).map(x=>a(x.id,label(x),()=>{
  try{api.choose(st,x.id);persistPlanning();preMatch(0,'main',entries.length);}
  catch(e){console.error(e);show('Microphone decision','That response could not be completed. Review the conversation and retry.',[back(root)]);}
 },hint(x),short(x)));
 const shown=buttons.slice();
 if(pages>1)buttons.push(a('next','More responses — page '+((i+1)%pages+1),()=>preMatch((i+1)%pages)));
 if(filterable)buttons.push(a('view','Narrow the settings or review',()=>preMatch(0,'view'),'Showing '+(view.cat&&view.cat!=='all'?(segmentCategories(v.options).find(x=>x.id===view.cat)?.name||'all').toLowerCase():'all')+' settings, '+(view.sort==='fit'?'best fit first':'by category')+'.'));
 else buttons.push(a('details','Details and conversation',()=>choiceDetails(shown,()=>preMatch(0,'history',null,here),here)));
 show(title,body+(pages>1?'\nPage '+(i+1)+' of '+pages+'.':''),buttons,{portrait:w,kicker:'PRE-MATCH · '+p.name.toUpperCase()});
}
function startMatch(c,P,promoRes=null){
 const w=G.W(c.wid),f=G.F(c.rid),p=G.P(c.pid),prep={...w.prep},focus=D.TRAINING[w.training]?.stat,st=P.room,sh=st.sheet;
 if(!sh?.signed){roomScreen();return;}
 let structureExecution,matchSheet;
 try{matchSheet=OfficeRingside.attach(OfficeRoom.addVow(sh,promoRes,w,f,c.finish),c,P.corner);structureExecution=OfficeSheets.STRUCTURES.executionChoice(matchSheet,P.choice);}
 catch(e){console.error(e);screen('Layout not ready','The signed structure could not be verified. Review the backstage conversation.',[back(()=>roomScreen())]);return;}
 if(focus&&!w.injury)prep[focus]=(prep[focus]||0)+(w.intensity==='hard'?2:w.intensity==='standard'?1.5:.6);
 const fatigue=w.training==='rest'||w.training==='promo'?0:w.program?.type==='camp'?8:w.intensity==='hard'?15:w.intensity==='standard'?5:0;
 OfficeProgrammeArcs.prepare(c,P.arcChoice,promoRes);G.save();
 const match=X.create({w:{...w,fatigue:G.clamp(w.fatigue+fatigue)},f,p,ladder:switchLadder(c),careerFacts:G.careerCommentary(s(),w.id,f.id,p.id),slot:c.slot,minutes:sh.minutes||c.minutes,finish:c.finish,stip:c.stip||null,feudHeat:Math.max(c.feudHeat||0,G.feud(w.id,f.id)?.heat||0),blowoff:c.blowoff,promo:promoRes,plan:{game:sh.game,leash:sh.leash||(w.psych>=75&&w.ego<75?'free':'script'),talk:sh.talk||'none'},preparation:prep,flags:{...w.flags,...sh.flags},memory:OfficeMemory.context(w.id,f.id),sheet:matchSheet,livePsychologyVersion:structureExecution?1:undefined,sequenceTimingVersion:structureExecution?1:undefined,sequenceDependencyVersion:structureExecution?1:undefined,sequenceHandoverVersion:structureExecution?1:undefined,sequenceRecoveryProjectionVersion:structureExecution?1:undefined,sequenceRecoveryPacingVersion:structureExecution?1:undefined,sequenceAlternativeReadinessVersion:structureExecution?1:undefined,bigSpotArbitrationVersion:3,structureExecution,identity:G.normaliseIdentity(s().identity),seed:Math.floor(Math.random()*2**31)});
 OfficeRivalCorner.attach(match,c);active={cid:c.id,M:match};pictureLine=null;const saved=persistMatch();if(saved){planning=null;persistPlanning();}
 const ring=()=>{if(guided()&&V.getSettings().ttsEnabled)startBroadcast();else matchScreen('The bell is about to ring.');};
 const story=entranceStory(match);if(story.length)entrancesScreen(story,ring);else ring();
}
// The agreed entrance story from the signed sheet (stunts, gear, the wrong music), which the
// desktop shows on BETA-VISION. On the Switch it is read out before the bell.
function entranceStory(m){return (m.o?.sheet?.entrance||[]).filter(t=>typeof t==='string'&&t.trim());}
function entrancesScreen(story,ring){
 const m=active.M,c=s().card.find(x=>x.id===active.cid);
 const scene={...liveScene(m,c),picture:broadcastPicture?{kind:'aisle',caption:'The entrances',side:null,light:''}:null};
 screen('The entrances',story.join('\n'),[a('bell','Go to ringside',ring,'The opening bell and the live broadcast.')],{kicker:'LIVE FROM RINGSIDE · ENTRANCES',portrait:m.w,scene});
}
function contextualAdvice(m,canCall){
 if(m.stage!=='live'||m.done||m.decision||m.queue.length||m.calls<=0||m.t<45)return null;
 const st=m.switchAdvice||{},last=st.lastAt??-Infinity,remaining=m.len-m.t;
 if((st.count||0)>=4||m.t-last<65||remaining<=20)return null;
 const seen=st.seen||{},worker=m.w.short||m.w.name,crowd=Math.round(m.crowd),energy=Math.round(m.wSt);
 const propose=(id,title,body,calls)=>{
  if(seen[id]!==undefined)return null;
  const legal=calls.filter(x=>canCall(m,x)).slice(0,2);
  return legal.length?{id,title,body,calls:legal}:null;
 };
 const candidates=[];
 if(m.offScript)candidates.push(()=>propose('layout','They have gone off the layout',worker+' is '+(m.offScript==='showboat'?'playing to the crowd instead of following the plan.':'calling audibles rather than sticking to the agreement.')+' Do we trust their judgement or pull them back?', ['sheet']));
 if(energy<=35||m.workingHurt)candidates.push(()=>propose('tired','Your wrestler is struggling',worker+' has '+energy+' percent stamina'+(m.workingHurt?' and is working hurt.':'.')+' We can ease the pace'+(remaining>45?' or ask them to bring it home.':'.'),['slow','home']));
 if(crowd<=35||m.crowdPeak-crowd>=12)candidates.push(()=>propose('crowd','The crowd is cooling', 'Crowd reaction is '+crowd+' out of 100'+(m.crowdPeak-crowd>=12?', down from '+Math.round(m.crowdPeak):'')+'. Do we work the audience or change the pace?', ['crowd',...(energy>=50?['pickup']:['slow'])]));
 if(m.mom<=-32&&energy>=40&&remaining>65)candidates.push(()=>propose('pressure',worker+' is under pressure','The opponent has the momentum. Do we ask for a quicker exchange or let the wrestlers find their own comeback?', ['pickup']));
 if(m.mom>=28&&energy>=55&&remaining>65&&!m.bigSpotRequest)candidates.push(()=>propose('opening','There may be an opening for a big moment',worker+' has the momentum and '+energy+' percent stamina. A big move is possible, not guaranteed.', ['big','crowd']));
 if(remaining<=Math.max(75,m.len*.25)&&remaining>45&&energy<55)candidates.push(()=>propose('finish','The finish is approaching',worker+' has '+energy+' percent stamina. Ask them to finish sooner, or protect their energy and let the agreed finish play out.', ['home','slow']));
 for(const candidate of candidates){const q=candidate();if(q)return q;}
 return null;
}
function recordAdvice(m,q){
 const st=m.switchAdvice??={seen:{},count:0};
 st.seen??={};st.seen[q.id]=m.t;st.count=(st.count||0)+1;st.lastAt=m.t;st.pending=q;persistMatch();
}
function adviceScreen(q,note='',commentary=[],replay=false){
 const m=active?.M,c=m&&s().card.find(x=>x.id===active.cid);
 if(!c)return desk();
 if(m.done||m.decision||!guided()||!V.getSettings().ttsEnabled){if(m.switchAdvice)delete m.switchAdvice.pending;persistMatch();matchScreen(note,commentary,true);return;}
 const legal=q.calls.filter(id=>X.canCall(m,id));
 if(!legal.length){delete m.switchAdvice.pending;persistMatch();startBroadcast();return;}
 const resume=id=>{
  if(id&&!X.canCall(m,id)){matchScreen('That instruction is no longer available.');return;}
  delete m.switchAdvice.pending;
  if(id)X.call(m,id);
  persistMatch();startBroadcast();
 };
 const choices=[a('broadcast','Let them wrestle',()=>resume(null),'Keep your remaining calls for later.'),
  ...legal.map(id=>a(id,X.CALLS[id].name,()=>resume(id),X.CALLS[id].hint)),
  a('pause','Pause / settings',()=>pause(()=>adviceScreen(q,note,commentary)))];
 const status='Calls left: '+m.calls+'.';
 const speech=q.title+'. '+q.body+' '+status;
 screen('Dennis: '+q.title,q.body+' '+status+(note?'\n\n'+note:''),choices,{scene:liveScene(m,c),kicker:'LIVE FROM RINGSIDE · DENNIS',speechParts:replay?boothSpeech.parts(commentary,speech):[{text:speech}]});
}
// Live status follows the desktop broadcast panel: the same engine facts, spoken.
const PHASE_NAME={opening_advantage:'Opening advantage',pressure:'Pressure',comeback:'Comeback',payoff:'Payoff',technical_exchange:'Technical exchange',escalation:'Escalation',callback:'Callback',finish_build:'Finish build',evasion:'Evasion',exposure:'Opponent answers',shortcut:'Unfair advantage',escape:'Survival',dominance:'Ace controls',challenge:'Challenger rally',reassertion:'Ace responds'};
function livePhase(m){const st=X.structureReport?.(m),intent=st&&OfficeSheets.DIRECTOR.current(m)?.objective?.intent;return st&&m.stage==='live'?(PHASE_NAME[intent]||'Agreed finish'):X.phaseName?.(m)||'In progress';}
function liveRating(m){return m.qN&&X.liveStars?'Running at '+ratingText(X.liveStars(m)):'Not yet rated';}
function bigSpotText(m){return m.bigSpotRequest?'Big spot queued: the wrestlers are looking for a legal opening. If none arrives, the call is returned.':'';}
function layoutProgress(m){
 const st=X.structureReport?.(m);
 if(st)return 'Agreed structure: '+st.objectives.filter(o=>['achieved','adapted'].includes(o.status)).length+' of '+st.objectives.length+' objectives witnessed';
 if(m.sheet?.signed)return 'Agreed layout: '+m.sheet.nodes.filter(b=>['achieved','adapted'].includes(b.status)).length+' of '+m.sheet.nodes.length+' beats performed';
 return m.leash==='free'?'Called live, no agreed layout':m.offScript?(m.offScript==='showboat'?'Showboating away from the layout':'Calling audibles away from the layout'):'On the agreed layout';
}
function nextObjective(m){
 const st=X.structureReport?.(m),plan=m.sheet?.structurePlan?.objectives;if(!st||!Array.isArray(plan))return '';
 const i=st.objectives.findIndex(o=>o.status==='pending');if(i<0)return 'Every objective has been settled.';
 const o=plan[i],frac=m.t/Math.max(1,m.len),who=o.actor==='w'?m.w.short:m.f.short;
 return (frac>=o.window[0]?'Due now: ':'Next on the plan: ')+o.title+' for '+who+(o.call?', called move '+o.call.label:', called in the ring')+'.';
}
function clockText(m,sep){return X.fmt(m.t)+(Number.isFinite(m.len)?sep+X.fmt(m.len)+(m.t>m.len?' (overrun)':''):'');}
function ringsideCallsText(m,done=m.done){return !done&&(m.stage==='entrance'||m.stage==='live')?'Calls left '+m.calls:'';}
function matchStatus(m){return [ringStatus(m),layoutProgress(m)+'.',nextObjective(m)].filter(Boolean).join(' ');}
function ringStatus(m){return clockText(m,' of ')+' · '+livePhase(m)+'. '+liveRating(m)+'. '+m.w.name+' stamina '+Math.round(m.wSt)+' percent. '+m.f.name+' stamina '+Math.round(m.fSt)+' percent. Crowd '+Math.round(m.crowd)+' out of 100. '+momentumText(m)+'.'+(ringsideCallsText(m)?' '+ringsideCallsText(m)+'.':'')+(m.stage==='live'&&m.bigSpotRequest?' '+bigSpotText(m):'');}
function matchScreen(note='',commentary=[],played=false,readStatus=false){
 const m=active.M,c=s().card.find(x=>x.id===active.cid);
 if(!c){active=null;persistMatch();desk('The match is no longer on the card.');return;}
 const scene=liveScene(m,c);
 const status=ringStatus(m);
 const narration=(tail)=>played?(tail?[{text:tail}]:null):commentary.length?boothSpeech.parts(commentary,tail):null;
 const replay=()=>narrateMatch(boothSpeech.parts(commentary,[m.decision&&!m.queue.length?m.decision.title+'. '+m.decision.body:'',matchStatus(m),statusSpeech()].filter(Boolean).join('. ')));
 const replayOption=commentary.length?[a('replay','Replay commentary',replay)]:[];
 if(m.done&&(!guided()||!V.getSettings().ttsEnabled||!m.queue.length)){screen('The final bell',status+' '+(note||''),[a('result','Review result',settleMatch),...replayOption,a('pause','Pause',()=>pause(()=>matchScreen(note,commentary,true)))],{scene,speechParts:narration('The final bell. '+status)});return;}
 if(m.decision&&!m.queue.length){const d=m.decision;screen(d.title,(note?note+'\n':'')+d.body+'\n'+status,d.options.map(o=>a(o.id,o.label+'. '+o.hint,()=>{X.resolve(m,o.id);persistMatch();if(guided()&&V.getSettings().ttsEnabled)startBroadcast();else burst(1);})).concat(replayOption,a('pause','Pause',()=>pause(()=>matchScreen(note,commentary,true)))),{scene,speechParts:narration(d.title+'. '+d.body+' '+status)});return;}
 if(guided()&&V.getSettings().ttsEnabled&&m.switchAdvice?.pending){adviceScreen(m.switchAdvice.pending,note,commentary);return;}
 if(guided()&&V.getSettings().ttsEnabled){
  screen('At ringside',(note?note+'\n\n':'')+status,[
   a('broadcast','Continue live broadcast — '+broadcastName(),startBroadcast),
   ...(Object.keys(X.CALLS).some(id=>X.canCall(m,id))?[a('calls','Give a ringside instruction',()=>calls(note,commentary))]:[]),
   a('status','Read match status',()=>narrateMatch([{text:matchStatus(m)+' '+statusSpeech()}])),
   ...replayOption,
   a('pause','Pause / settings',()=>pause(()=>matchScreen(note,commentary,true)))],{kicker:'LIVE FROM RINGSIDE',portrait:m.w,scene,speechParts:narration(readStatus?status:played?'Ringside. Continue listening, give an instruction if available, or pause.':''),announce:true});return;
 }
 const single=a('line',broadcastLength==='full'?'Hear next commentary':'Hear next '+(broadcastLength==='highlights'?'highlight':'key moment'),()=>burst(1)),batch=a('burst',broadcastLength==='full'?'Continue — up to five commentary lines':'Continue — up to five '+(broadcastLength==='highlights'?'highlights':'key moments'),()=>burst(5));
 screen('At ringside',(note?note+'\n\n':'')+status+'\n'+layoutProgress(m)+'.',[...(guided()?[batch,single]:[single,batch]),...(Object.keys(X.CALLS).some(id=>X.canCall(m,id))?[a('calls','Give a ringside instruction',()=>calls(note,commentary))]:[]),a('status',commentary.length?'Replay commentary / status':'Repeat match status',()=>commentary.length?replay():narrateMatch([{text:matchStatus(m)+' '+statusSpeech()}])),a('pause','Pause',()=>pause(()=>matchScreen(note,commentary,true)))],{kicker:'LIVE FROM RINGSIDE',portrait:m.w,scene,speechParts:narration(''),announce:!played});
}
// Pull one commentary line at a time. Pause interrupts speech immediately,
// never simulates the next line, and retains a replay window.
function startBroadcast(){
 if(!active)return;
 broadcastStopRequested=false;broadcastHeld.clear();
 const run=active,m=run.M;let recent=[];
 if(m.switchAdvice?.pending){delete m.switchAdvice.pending;persistMatch();}
 const display=lines=>lines.map(l=>(D.BOOTH?.[l.who]?.short?D.BOOTH[l.who].short+': ':'')+l.text).join('\n');
 const finish=()=>{broadcastHeld.clear();const resume=()=>matchScreen(display(recent),recent,true);if(broadcastStopRequested)pause(resume);else resume();};
 const nextLine=()=>{
  if(active!==run)return;
  if(broadcastStopRequested||(!m.queue.length&&(m.done||m.decision))){finish();return;}
  const line=nextPresented(run,true);
  if(!line){persistMatch();finish();return;}
  recent=[...recent,line].slice(-3);persistMatch();
  screen('Live broadcast',display(recent),[a('pause','Pause / help',requestBroadcastPause)],{portrait:m.w,kicker:'LIVE FROM RINGSIDE',scene:liveScene(m,s().card.find(x=>x.id===run.cid)),speechParts:boothSpeech.parts([line]),onSpeechComplete:result=>{
   if(active!==run)return;
   if(broadcastStopRequested){finish();return;}
   if(result?.reason!=='end'){
    finish();
    showNotice('Speech stopped. Replay commentary or continue.');return;
   }
   // A normal, fully delivered final line can go directly to the existing
   // result review. Pause, interrupted speech and mandatory decisions keep
   // their normal ringside screens. No extra engine events are generated.
   if(!m.queue.length&&m.done&&!m.decision){broadcastHeld.clear();try{settleMatch();}catch(e){console.error(e);screen('Match result unavailable','The match result could not be recorded. Return to the office to review or retry.',[back(()=>desk())]);}return;}
   if(!m.queue.length&&(m.done||m.decision)){finish();return;}
   const advice=contextualAdvice(m,X.canCall);
   if(advice){broadcastHeld.clear();recordAdvice(m,advice);adviceScreen(advice,display(recent),recent);return;}
   nextLine();
  }});
 };
 nextLine();
}
function burst(n){const run=active,m=run.M,lines=[];for(let i=0;i<n&&(!m.done||m.queue.length);i++){if(m.decision&&!m.queue.length)break;const l=nextPresented(run);if(!l)break;lines.push(l);}persistMatch();matchScreen(lines.map(l=>(D.BOOTH?.[l.who]?.short?D.BOOTH[l.who].short+': ':'')+l.text).join('\n'),lines);}
function calls(note='',commentary=[],page=0){
 const m=active.M,c=s().card.find(x=>x.id===active.cid),list=Object.entries(X.CALLS).filter(([id])=>X.canCall(m,id));
 const pages=Math.max(1,Math.ceil(list.length/3)),i=Math.min(Math.max(0,page),pages-1);
 const rows=list.slice(i*3,i*3+3).map(([id,v])=>a(id,v.name,()=>{
  if(!X.canCall(m,id)){matchScreen('That instruction is no longer available.',commentary,true);return;}
  X.call(m,id);persistMatch();if(guided()&&V.getSettings().ttsEnabled)startBroadcast();else burst(1);
 },v.hint));
 if(pages>1)rows.push(a('next','More instructions — page '+((i+1)%pages+1),()=>calls(note,commentary,(i+1)%pages)));
 rows.push(back(()=>matchScreen(note,commentary,true)));
 screen('Ringside instructions',ringStatus(m)+' '+(list.length?'Choose an instruction. A wrestler may ignore you.':'No instructions currently available.'),rows,{scene:liveScene(m,c),kicker:'LIVE FROM RINGSIDE'});
}
function reportHubMatch(h){
 if(!h||!Number.isFinite(h.stars))return;
 window.OfficeHubAchievements?.completed(h,s()?.careerSeed??null);
}
function settleMatch(){const m=active.M,c=s().card.find(x=>x.id===active.cid);if(!c||!m.done)return matchScreen();const alreadyRecorded=s().history.some(x=>x.cid===c.id);const fin={...m.final,log:m.log.map(({t,text,kind,big,who,actionId})=>({t,text,kind,big,who,actionId}))};let cons;G.atomicSettlement(()=>{if(s().switchNight?.abs!==G.abs())s().switchNight={abs:G.abs(),before:window.OfficeNightReport?.capture(s())||null,results:[]};cons=G.applyResult(c,fin);cons.push(...OfficeRingside.settle(c,m),...OfficeRivalCorner.settle(c,m));const h=s().history.find(x=>x.cid===c.id),report=OfficeSheets.report(m),structure=X.structureReport(m);if(report){if(h)h.sheet=report;if(structure){if(h){h.structure=JSON.parse(JSON.stringify(structure));if(fin.structureAssessment)h.structureAssessment=JSON.parse(JSON.stringify(fin.structureAssessment));}const n=structure.objectives.filter(o=>['achieved','adapted'].includes(o.status)).length;cons.push({text:'Dramatic structure: '+n+' of '+structure.objectives.length+' objectives witnessed in the ring.',tone:0});}else{cons.push({text:'Match layout: '+report.achieved+' performed, '+report.adapted+' adapted, '+report.missed+' missed.',tone:report.missed>2?-1:1});if(report.achieved>=3&&report.missed===0&&fin.stars>=3.5)OfficeMemory.remember(m.w.id,'chemistry',m.w.short+' remembers how well the agreed match with '+m.f.short+' came together.',m.f.id,3,4,c.id+':chemistry');if(report.missed>=3)OfficeMemory.remember(m.w.id,'sheet_changes',m.w.short+' remembers how far the match departed from the agreed match layout against '+m.f.short+'.',m.f.id,-2,0,c.id+':sheet');}}if(m.o.sheet?.situations)s().roomRecent=[...(s().roomRecent||[]),...m.o.sheet.situations].slice(-6);if(h){h.fullTime=fullTimeReport(m,fin,structure);h.stip=c.stip||null;h.consequences=cons.map(x=>({text:x.text,tone:x.tone??0}));h.notes??=[];for(const effect of h.consequences)if(!h.notes.includes(effect.text))h.notes.push(effect.text);}const contract={id:c.id,wid:c.wid,rid:c.rid,pid:c.pid,slot:c.slot,finish:c.finish,...(c.programme?{programme:{id:c.programme.id,step:c.programme.step}}:{})};s().switchNight.results.push({name:m.w.name,foe:m.f.name,stars:fin.stars,label:ratingText(fin.stars),cid:c.id,wid:c.wid,rid:c.rid,pid:c.pid,season:s().season,week:s().week,actualOutcome:fin.outcome,bookedFinish:c.finish,consequences:cons.map(x=>x.text)});const captured=OfficeAfter.capture(fin,h);const scene=OfficeAfter.prepareAutonomous(contract,captured,c.afterPlan);s().switchAfter={period:G.abs(),c:contract,fin:captured,plan:c.afterPlan??null,scene:scene||null,reviewPending:!!scene,summary:m.w.name+' versus '+m.f.name+'. '+fin.stars+' stars.\n'+cons.map(x=>x.text).join('\n')};G.save();});if(!alreadyRecorded)reportHubMatch(s().history.find(x=>x.cid===c.id));active=null;planning=null;betaDisplay?.reset();if(G.saveStatus().ok!==false){persistMatch();persistPlanning();}afterScreen();}
// Post-bell state is part of the same career commit as the settled match.
let afterLoadToken=0;
function afterRecord(){
 const st=s().after?.autonomous;
 if(!s().switchAfter&&st){s().switchAfter={period:G.abs(),c:st.c,fin:st.fin,plan:null,scene:st,summary:'A compulsory post-match incident remains unresolved.'};G.save();}
 return s().switchAfter;
}
function finishAfter(next){
 const record=afterRecord();
 if(!record)return desk();
 if(s().after?.autonomous||(record.scene&&record.scene.stage!=='done')){afterScreen();return;}
 G.atomicSettlement(()=>{delete s().switchAfter;});
 if(next&&(s().card.length||tagPending().length))prepare();else if(next)endWeek();else desk();
}
function afterScreen(page=0,section='main',historyReturn=null){
 const record=afterRecord();if(!record){desk();return;}
 const root=()=>afterScreen(),here=()=>afterScreen(page,section,historyReturn);
 const nextLabel=s().card.length||tagPending().length?'Prepare next match':'Finish the week';
 if(section==='result'){const h=s().history.find(x=>x.cid===record.c?.id),ret=historyReturn||root;if(h)matchReport(h,ret);else screen('Match result',record.summary,[back(ret)]);return;}
 if(!record.scene||record.reviewPending){
  const h=s().history.find(x=>x.cid===record.c?.id),review=h?matchOverview(h,s()):null;
  const details=h?[a('details','Full match report',()=>matchReport(h,root))]:[];
  const next=a('next',nextLabel,()=>finishAfter(true)),angle=a('angle','Choose a post-match segment',()=>openAfterScene(record));
  const options=record.scene?[a('continue','Continue to post-match incident',()=>{record.reviewPending=false;G.save();root();}),...details]:[...(guided()?[next,angle]:[angle,next]),...details,a('desk','Return to desk',()=>finishAfter(false))];
  screen(review?.title||'Match result',review?.lines.join('\n')||record.summary,options.concat(a('pause','Pause',()=>pause(root))),{kicker:'AFTER THE BELL'});return;
 }
 const st=record.scene,v=OfficeAfter.view(st),w=G.W(st.c.wid)||D.findWrestler(st.c.wid);
 if(!st.dialogue&&['angle','mic'].includes(st.stage)&&!record.dialogueAttempted){openAfterScene(record);return;}
 const log=v.log.map(x=>(x.who?x.who+': ':'')+x.text);
 if(section==='history'){
  const pages=Math.max(1,Math.ceil(log.length/3)),i=Math.max(0,Math.min(page,pages-1));
  screen('Post-match transcript',log.slice(i*3,i*3+3).join('\n')+'\nPage '+(i+1)+' of '+pages,[...(pages>1?[a('next','Next page',()=>afterScreen((i+1)%pages,'history',historyReturn))]:[]),a('result','Review match result',()=>afterScreen(0,'result',here)),back(historyReturn||root)]);return;
 }
 if(section==='more'){screen('Post-match options','No match time passes here.',[a('history','Read full transcript',()=>afterScreen(0,'history')),a('result','Review match result',()=>afterScreen(0,'result')),a('pause','Pause / settings',()=>pause(root)),back(root)]);return;}
 const body=log.slice(-3).join('\n')+'\n'+v.ask+(v.cons.length?'\n'+v.cons.map(x=>x.text).join('\n'):'');
 if(v.stage==='done'){screen('After the bell — complete',body,[a('next',nextLabel,()=>finishAfter(true)),a('desk','Return to desk',()=>finishAfter(false)),a('more','Review result or transcript',()=>afterScreen(0,'more'))],{portrait:w,kicker:'AFTER THE BELL'});return;}
 const rows=v.options||[],pages=Math.max(1,Math.ceil(rows.length/3)),i=Math.max(0,Math.min(page,pages-1));
 const choices=rows.slice(i*3,i*3+3).map(x=>a(x.id,x.label,()=>{
  try{G.atomicSettlement(()=>{
    const current=s().switchAfter?.scene;if(!current||current.cid!==st.cid||current.stage!==v.stage)throw Error('Stale scene');
    const action=v.stage==='angle'?OfficeAfter.choose:v.stage==='follow'?OfficeAfter.continueAngle:OfficeAfter.speak;
    if(!action(current,x.id))throw Error('Choice unavailable');
   });root();}
  catch(e){console.error(e);screen('Post-match decision','The response could not be completed. No partial consequences were saved.',[back(root)]);}
 },[x.hint,x.tags?.length?effectText(x.tags):''].filter(Boolean).join(' '),x.tags?.length?shortRead(x.label,x.tags):null));
 const shown=choices.slice();
 if(pages>1)choices.push(a('next','More responses — page '+((i+1)%pages+1),()=>afterScreen((i+1)%pages)));
 choices.push(a('details','Details and conversation',()=>choiceDetails(shown,()=>afterScreen(0,'history',here),here)));
 screen(v.title,(st.required?'Required response. ':'')+body+(pages>1?'\nPage '+(i+1)+' of '+pages+'.':''),choices,{portrait:w,kicker:'AFTER THE BELL'});
}
function openAfterScene(record){
 const token=++afterLoadToken,c=record.c,w=G.W(c.wid)||D.findWrestler(c.wid),f=G.F(c.rid)||D.findWrestler(c.rid);
 screen('After the bell','Preparing the post-match conversation.',[a('pause','Pause',()=>{afterLoadToken++;pause(()=>afterScreen());})],{portrait:w});
 Promise.resolve().then(()=>OfficePlanningDialogue.loadPair(w,f)).catch(()=>[]).then(banks=>{
  if(token!==afterLoadToken||s()?.switchAfter!==record||record.period!==G.abs())return;
  try{
   G.atomicSettlement(()=>{
    record.scene??=OfficeAfter.begin(c,record.fin,record.plan);
    if(!record.scene)throw Error('Scene unavailable');
    OfficeAfter.attachDialogue(record.scene,banks);record.dialogueAttempted=true;
   });afterScreen();
  }catch(e){console.error(e);screen('Post-match segment unavailable','Retry without advancing the week.',[a('retry','Retry',()=>afterScreen()),a('pause','Pause',()=>pause(()=>afterScreen()))]);}
 });
}

// The full-time report: the desktop statistics, the structure assessment, the debrief on each
// negotiated sequence and every planned move against what was performed. Text only, saved with
// the result, because the live match is gone once it is settled.
function ringsideCallReport(used,ignored,remaining){
 // The engine returns unfulfilled reserved big spots: callsUsed is the
 // spent calls, NOT the original allowance. The live match holds the rest.
 if(!Number.isInteger(used)||used<0||!Number.isInteger(ignored)||ignored<0||ignored>used)return 'Ringside call record unavailable.';
 const result=used?'Ringside calls accepted: '+(used-ignored)+' of '+used+' used.':'No ringside calls used.';
 return result+(Number.isInteger(remaining)&&remaining>=0?' '+remaining+' unused.':'');
}
function currentReportStats(lines){
 // Old saves contain only the accepted/spent counts, so relabel them
 // truthfully without guessing their unused allowance.
 return lines.map(line=>line.replace(/Calls heard: (\d+) of (\d+)\./g,(_,heard,used)=>ringsideCallReport(Number(used),Number(used)-Number(heard))));
}
function fullTimeReport(m,fin,structure){
 const name=id=>X.GRAPH?.A?.[id]?.name||String(id).replace(/_/g,' ');
 const sheet=OfficeSheets.report(m),pct=structure?structure.objectives.filter(o=>['achieved','adapted'].includes(o.status)).length+' of '+structure.objectives.length+' objectives':sheet?(sheet.achieved+sheet.adapted)+' of '+sheet.total+' beats':fin.script==null?'called live':Math.round(fin.script*100)+' percent';
 const stats=['Crowd at the bell: '+Math.round(fin.crowd)+'. Loudest: '+Math.round(fin.crowdPeak??fin.crowd)+'.',
  'Big spots landed: '+(fin.spotHits??0)+' of '+(fin.spots??0)+'. Near falls: '+(fin.nearfalls??0)+'.',
  'Layout followed: '+pct+'. '+ringsideCallReport(Array.isArray(fin.callsUsed)?fin.callsUsed.length:null,fin.ignored,m.calls)];
 const a=structure?fin.structureAssessment:null;
 if(a)stats.push(
  'Plan adherence: '+(a.planAdherence.namedCalls?a.planAdherence.witnessedCalls+' of '+a.planAdherence.namedCalls+' named moves witnessed':'no named moves promised')+'. '+a.planAdherence.adaptedCalls+(a.planAdherence.adaptedCalls===1?' objective':' objectives')+' worked with different moves; '+a.planAdherence.openObjectives+' deliberately left open.',
  'Structural coherence: '+a.structuralCoherence.witnessed+' of '+a.structuralCoherence.total+' witnessed. '+a.structuralCoherence.achieved+' achieved, '+a.structuralCoherence.adapted+' adapted, '+a.structuralCoherence.missed+' missed.',
  'Execution quality: '+ratingText(a.executionQuality.stars)+'. '+a.executionQuality.botches+' mistakes; psychology contribution '+(a.executionQuality.psychologyScore>=0?'plus ':'minus ')+Math.abs(a.executionQuality.psychologyScore).toFixed(2)+' stars. The structure adds no bonus.');
 const plan=[],objectives=structure?m.sheet?.structurePlan?.objectives:null;
 for(const row of structure?.sequences||[]){
  const o=objectives?.find(x=>x.id===row.objective),d=OfficeSheets.DIRECTOR.deliveryDebrief(row);
  const agreed=row.receipt?.planned||o?.sequence?.actions||[],seen=row.receipt?.witnessed||[];
  plan.push('Sequence, '+(o?.title||row.objective)+': '+d.label+'. Agreed: '+(agreed.map(name).join(', then ')||'plan unavailable')+'. Witnessed: '+(seen.length?seen.map(e=>name(e.id)).join(', then '):'no verified landing')+'. '+d.note);
 }
 if(structure)structure.objectives.forEach((o,i)=>{
  const p=objectives?.[i],who=p?.actor==='w'?m.w.short:m.f.short,act=o.evidence?.find(e=>e.at===o.at)||o.evidence?.at(-1);
  plan.push((p?.title||o.id)+', '+who+': '+o.status+'. Called: '+(p?.call?.label||'in the ring')+'. Performed: '+(act?name(act.id):'no qualifying move witnessed')+(o.at!=null?' at '+X.fmt(o.at):'')+'.');
 });
 else if(sheet)for(const b of sheet.beats||[])plan.push(b.title.charAt(0).toUpperCase()+b.title.slice(1)+': '+b.status+'.'+(b.reason?' '+b.reason:''));
 return {stats,plan};
}
// Reports are presentation only. The engine's settled records are the authority.
function ratingText(n){return Number.isFinite(n)?n.toFixed(2).replace(/0+$/,'').replace(/\.$/,'')+' stars':'Rating unavailable';}
function resultText(h){
 const actual=h.outcome||'booked';
 if(actual==='nc')return 'No contest.';
 if(actual==='double')return h.name+' won against the agreed finish.';
 if(actual==='dq')return h.name+' was disqualified; '+h.foe+' won.';
 if(actual!=='booked'||!D.FINISHES[h.finish])return 'Finish not recorded.';
 const winner=D.FINISHES[h.finish].win?h.name:h.foe;
 return winner+' won'+(/_dq$/.test(h.finish)?' by disqualification':'')+'.';
}
function matchTitleChanges(h,state){
 const period=(h.season-1)*16+h.week;
 if(h.format==='tag'){const r=tagReportRecord(h,state);return r?.titleChanged&&r.winner?[(r.winner===r.a?r.aName:r.bName)+' won '+(window.OfficeTagCircuit?.belt?.(h.pid)?.name||'the tag championship')+'.']:[];}
 return (state.territory?.titleLog||[]).filter(x=>x.week===period&&x.how==='match'&&x.pid===h.pid&&h.wid&&h.rid&&((x.from===h.rid&&x.to===h.wid)||(x.from===h.wid&&x.to===h.rid))).map(x=>(x.to===h.wid?h.name:h.foe)+' won '+(D.belt?.(x.pid,x.div)?.name||'the championship')+'.');
}
function tagReportRecord(h,state){
 if(h.format!=='tag')return null;
 const archived=state.tagBookings?.results?.find(x=>x.id===h.cid),publicResult=state.tagCircuit?.results?.find(x=>x.id===h.cid);
 return archived||publicResult||null;
}
function tagResultText(h,state){
 const r=tagReportRecord(h,state),a=r?.analysis;
 if(a)return (a.winner?a.winner+' won. ':'No winner. ')+(a.actual?'Actual finish: '+a.actual+'.':'');
 if(r&&Object.hasOwn(r,'winner'))return (r.winner?(r.winner===r.a?r.aName:r.bName)+' won. ':'No winner. ')+(r.finish?'Actual finish: '+String(r.finish).replaceAll('_',' ')+'.':'');
 // Legacy saves may have only the shared history result.
 return resultText(h);
}
function tagReportSections(h,state){
 const r=tagReportRecord(h,state),a=r?.analysis,tag=a?.tag,fin=a?.fin||{},plan=tag?.plan||{},performance=tag?.performance||r?.performance;
 const stats=[],members=[],work=[],layout=[],rating=[],aftermath=[];
 const human=t=>String(t||'').replaceAll('_',' ').replaceAll(' → ',' then ').replaceAll(' · ','. ');
 const number=(n,label,suffix='')=>Number.isFinite(n)?label+n+suffix:'';
 const signed=n=>n>=0?'plus '+n:'minus '+Math.abs(n);
 const name=id=>Object.values(tag?.sides||{}).flatMap(t=>t.members).find(p=>p.id===id)?.name||personName(id);
 if(a?.duration)stats.push('Duration: '+a.duration+'.');
 if(a?.booked)stats.push('Booked result: '+a.booked+'.');
 if(a?.actual)stats.push('Actual finish: '+human(a.actual)+'.');
 if(tag?.scorer||r?.scorer)stats.push('Fall scored by '+name(tag?.scorer||r.scorer)+'.');
 if(tag?.loser||r?.loser)stats.push('Fall taken by '+name(tag?.loser||r.loser)+'.');
 const crowd=fin.crowd??r?.crowd??h.crowd;
 if(Number.isFinite(crowd))stats.push('Final crowd '+Math.round(crowd)+' out of 100.'+(Number.isFinite(fin.crowdPeak)?' Peak '+Math.round(fin.crowdPeak)+'.':''));
 for(const [key,label] of [['botches','Mistakes: '],['nearfalls','Near falls: ']])if(Number.isFinite(fin[key]))stats.push(label+fin[key]+'.');
 if(Number.isFinite(fin.spots)&&Number.isFinite(fin.spotHits))stats.push('Big spots delivered: '+fin.spotHits+' of '+fin.spots+'.');
 if(Array.isArray(fin.callsUsed)&&Number.isFinite(fin.ignored))stats.push('Calls acknowledged: '+(fin.callsUsed.length-fin.ignored)+' of '+fin.callsUsed.length+'.');
 const stip=tag?.stip||r?.stip;
 if(stip)stats.push('Stipulation: '+(({nodq:'No disqualification',submission:'Submission only',anywhere:'Falls count anywhere',falls:'Two out of three falls'})[stip]||human(stip))+'.');
 const score=tag?.fallScore||r?.fallScore;if(score)stats.push('Final falls: '+score.w+' to '+score.f+'.');
 for(const q of tag?.fallLedger||r?.fallLedger||[])stats.push([q.scorerName||(q.scorer?name(q.scorer):''),'scored on',q.loserName||(q.loser?name(q.loser):'opponent'),human(q.method),Number.isFinite(q.at)?'at '+X.fmt(q.at):'',q.score?'score '+q.score.w+' to '+q.score.f:''].filter(Boolean).join(' ')+'.');
 if(tag?.finishLocation||r?.finishLocation)stats.push('Finish location: '+human(tag?.finishLocation||r.finishLocation)+'.');
 for(const side of ['w','f']){
  const team=tag?.sides?.[side],ids=side==='w'?(r?.aMembers||h.members?.w):(r?.bMembers||h.members?.f);
  const people=team?.members||((ids||[]).map(id=>({id,name:name(id),...r?.condition?.[id]})));
  for(const p of people){
   const facts=[number(p.activeSeconds,'Legal time: ',' seconds'),number(p.restSeconds,'Apron time: ',' seconds'),number(p.stamina,'Final stamina: ',' percent'),number(p.damage,'Damage: '),number(p.workloadMinutes,'Workload: ',' minutes'),Number.isFinite(p.fatigueGain)?'Fatigue change: '+signed(p.fatigueGain)+'; now '+p.fatigue:'',p.injury?'Match injury: '+(p.injuryPart||'reported'):'',p.careerInjury>0?'Career absence: '+p.careerInjury+' weeks':'',p.id===(tag?.scorer||r?.scorer)?'Scored the fall':p.id===(tag?.loser||r?.loser)?'Took the fall':'',...Object.entries(p.careerChanges||{}).filter(([,n])=>Number.isFinite(n)).map(([k,n])=>human(k)+' change: '+signed(n))].filter(Boolean);
   members.push(p.name+' — '+(team?.name||(side==='w'?h.name:h.foe))+'. '+(facts.length?facts.join('. ')+'.':'Individual match evidence unavailable.'));
  }
  const p=performance?.sides?.[side];if(p){
   const fields={tags:'Legal tags',hotTags:'Hot tags',payoffs:'Earned comebacks',rotations:'Pressure-maintaining rotations',cutoffsMade:'Cutoffs made',cutoffsSuffered:'Cutoffs suffered',tandems:'Double-team moves',distinctTandems:'Distinct combinations',saves:'Partner saves',refusals:'Refused tags',interference:'Illegal interference',legalInterference:'Legal interference'};
   work.push(p.name+': '+Object.entries(fields).filter(([k])=>Number.isFinite(p[k])).map(([k,label])=>label+' '+p[k]).join(', ')+'.');
   for(const w of p.workers||[])work.push(w.name+': '+[number(w.seconds,'Legal time ',' seconds'),number(w.tagsIn,'Tags in '),number(w.saves,'Partner saves ')].filter(Boolean).join(', ')+'.');
  }
 }
 if(plan.layout||r?.tagLayout)layout.push('Agreed layout: '+human(plan.layout||r.tagLayout)+'.');
 for(const q of a?.layout?.evidenceRows||[])layout.push(q.label+': '+human(q.status)+'. '+human(q.detail)+'.');
 if(!a?.layout?.evidenceRows?.length){
  for(const q of plan.objectives||r?.layoutObjectives||[])layout.push(q.label+': '+human(q.status)+'. '+human(q.explanation?.text)+'.');
  for(const q of plan.spots||r?.calledSpots||[])layout.push(q.label+': '+(q.delivered?'Delivered':'Not delivered')+'.');
  for(const q of plan.sequences||r?.sequences||[])layout.push(q.label+': '+human(q.status)+'. '+(q.moves||[]).join(', then ')+'. '+human(q.reason)+'.');
 }
 if(plan.finish?.planned)layout.push('Agreed finish method: '+plan.finish.planned+'. Actual: '+(plan.finish.actual||'not recorded')+'. '+(plan.finish.delivered===true?'Delivered.':plan.finish.delivered===false?'Not delivered.':'Delivery unavailable.'));
 if(plan.fall?.planned)layout.push('Agreed fall performer: '+plan.fall.planned+'. '+(plan.fall.delivered===true?'Delivered.':plan.fall.delivered===false?'Not delivered.':'Delivery unavailable.'));
 if(plan.fallPatternLabel)layout.push('Agreed fall pattern: '+plan.fallPatternLabel+'. '+(plan.fallMethodLabels||[]).join(', then ')+'.');
 const stars=fin.stars??r?.stars??h.stars;
 if(Number.isFinite(stars))rating.push('Final rating: '+ratingText(stars)+'.');
 for(const p of fin.starParts||r?.starParts||[])if(Array.isArray(p)&&Number.isFinite(p[2]))rating.push(p[1]+': '+signed(Number(p[2].toFixed(2)))+' stars.');
 if(rating.length===1)rating.push('Detailed rating contributions are unavailable for this result.');
 const after=h.after;
 for(const text of after?.log||[])aftermath.push(text);
 for(const text of after?.effects||[])aftermath.push(text);
 const career=(a?.career?.consequences||[]).map(x=>x.text).filter(Boolean);
 return {stats,members,work,layout,rating,aftermath,career,detailed:!!a};
}
function matchOverview(h,state){
 const ratings=(state.seasonResults||[]).filter(x=>x.season===h.season&&Number.isFinite(x.stars));
 const index=ratings.findIndex(x=>x.cid&&x.cid===h.cid);
 const bestBefore=index>0?Math.max(...ratings.slice(0,index).map(x=>x.stars)):null;
 const seasonBest=index>0&&Number.isFinite(h.stars)&&h.stars>bestBefore;
 const titles=matchTitleChanges(h,state);
 const title=titles.length?'Championship changed hands':h.stars>=4?'Four-star performance!':seasonBest?'New season best!':h.stars>=3?'A solid performance':'Match result';
 const lines=[h.name+' versus '+h.foe+(h.promoter?' at '+h.promoter:'')+'.',ratingText(h.stars)+'. '+(h.format==='tag'?tagResultText(h,state):resultText(h))];
 if(typeof h.contractHonoured==='boolean')lines.push(h.contractHonoured?'The agreed finish was delivered.':'The agreed finish was not delivered.');
 if(Number.isFinite(h.purse))lines.push('Purse received: '+money(h.purse)+'.');
 if(Number.isFinite(h.crowd))lines.push('Final crowd reaction: '+Math.round(h.crowd)+' out of 100.');
 if(seasonBest)lines.push('New best match of the season so far, improving on '+ratingText(bestBefore)+'.');
 lines.push(...titles);
 return {title,lines};
}
function archivedObjectiveLines(structure){
 if(!Array.isArray(structure?.objectives))return [];
 // Archived director rows record the structure/objective IDs, not the
 // signed display titles. The catalogue's titles are independent of lead.
 const def=OfficeSheets.STRUCTURES.catalogue().find(x=>x.id===structure.id);
 const template=def?OfficeSheets.STRUCTURES.create({id:def.id,lead:structure.roles?.lead==='f'?'f':'w'}).objectives:[];
 return structure.objectives.map((x,i)=>{
  const title=x.title||x.label||x.name||template.find(o=>o.id===x.id)?.title||'Dramatic objective '+(i+1)+' (title not recorded)';
  return title+': '+x.status+'.';
 });
}
function matchReport(h,ret){
 const review=matchOverview(h,s()),tag=h.format==='tag'?tagReportSections(h,s()):null,notes=[...new Set([...(h.notes||[]),...(h.consequences||[]).map(x=>typeof x==='string'?x:x.text),...(tag?.career||[])].filter(Boolean))];
 const details=[];
 if(h.sheet&&['achieved','adapted','missed'].every(k=>Number.isFinite(h.sheet[k])))details.push('Agreed layout: '+h.sheet.achieved+' performed, '+h.sheet.adapted+' adapted, '+h.sheet.missed+' missed.');
 details.push(...archivedObjectiveLines(h.structure));
 if(h.bookedFinish&&D.FINISHES[h.bookedFinish])details.push('Booked finish: '+D.FINISHES[h.bookedFinish].name+'.');
 const lines=[...new Set([...details,...notes])];
 // A tag match's commentary is archived once, with its match report.
 const commentary=h.log?.length?h.log:h.format==='tag'?window.OfficeTagBookings?.commentary?.(s(),h.cid)||[]:[];
 const show=()=>screen(review.title,review.lines.join('\n')+(tag&&!tag.detailed?'\nDetailed archived analysis unavailable; showing surviving match evidence.':''),[
  ...(tag?[a('analysis','Match analysis and rating',()=>paged('Tag match report sections',[{id:'stats',name:'Full-time statistics',lines:tag.stats},{id:'members',name:'All four wrestlers',lines:tag.members},{id:'work',name:'Teamwork and performance',lines:tag.work},{id:'layout',name:'Planned against performed',lines:tag.layout},{id:'rating',name:'Rating contributions',lines:tag.rating},{id:'aftermath',name:'After the Bell record',lines:tag.aftermath}].filter(x=>x.lines.length),0,(row,ret)=>reportPages(row.name,row.lines,ret),show,row=>row.name))]:[]),
  ...(h.fullTime?.stats?.length?[a('stats','Full-time statistics',()=>reportPages('Full-time statistics',currentReportStats(h.fullTime.stats),show))]:[]),
  ...(h.fullTime?.plan?.length?[a('plan','Planned against performed',()=>reportPages('Planned against performed',h.fullTime.plan,show))]:[]),
  ...(lines.length?[a('details','What changed after the match',()=>reportPages('Match consequences',lines,show))]:[]),
  ...(commentary.length?[a('history','Review commentary',()=>matchCommentaryPages(commentary.map(x=>(D.BOOTH?.[x.who]?.short?D.BOOTH[x.who].short+': ':'')+x.text),show))]:[]),
  ...(h.format==='tag'?[a('participants','Team and wrestler records',()=>peopleList('Match participants',matchParticipantRows(h),show,'No participant records available.'))]:h.rid&&(G.F(h.rid)||D.findWrestler?.(h.rid)||G.W(h.rid))?[a('opponent','Opponent record: '+(h.foe||personName(h.rid)),()=>person(h.rid,show))]:[]),back(ret)],{kicker:'AFTER THE BELL'});
 show();
}
// Archived commentary often has many short entries. Keep the generic report
// pager at three entries, but pack this transcript more densely on roomy
// displays, with a conservative wrapped-line budget and no omitted entries.
function commentaryGroups(lines,width,height,fontSize,uiSize){
 const roomy=width>=1000&&height>=640&&!['large','larger','largest'].includes(uiSize);
 if(!roomy){const groups=[];for(let i=0;i<lines.length;i+=3)groups.push(lines.slice(i,i+3));return groups.length?groups:[[]];}
 const cap=height>=900?10:8;
 const chars=Math.max(24,Math.floor((Math.min(width,1420)*.46-60)/(fontSize*.57)));
 const budget=Math.max(fontSize*3,height-265);
 const groups=[];let page=[],used=0;
 for(const line of lines){
  const cost=Math.max(1,Math.ceil(String(line).length/chars))*fontSize*1.36+8;
  if(page.length&&(page.length>=cap||used+cost>budget)){groups.push(page);page=[];used=0;}
  page.push(line);used+=cost;
 }
 if(page.length)groups.push(page);return groups.length?groups:[[]];
}
function matchCommentaryPages(lines,ret,page=0,groups=null,restoreId=null){
 if(!groups){const size=parseFloat(getComputedStyle(document.body).fontSize)||20;
  groups=commentaryGroups(lines,innerWidth,innerHeight,size,document.body.dataset.uiSize);}
 const i=Math.max(0,Math.min(page,groups.length-1)),go=(to,id)=>matchCommentaryPages(lines,ret,to,groups,id);
 // Keep the same paging action after selection, not an unrelated choice;
 // at either end return to the deliberate neutral scan stop.
 const keep=restoreId==='next'&&i<groups.length-1||restoreId==='previous'&&i>0?restoreId:null;
 screen('Match commentary',groups[i].join('\n')+(groups.length>1?'\nPage '+(i+1)+' of '+groups.length+'.':''),[
  ...(i+1<groups.length?[a('next','Next page',()=>go(i+1,'next'))]:[]),
  ...(i>0?[a('previous','Previous page',()=>go(i-1,'previous'))]:[]),back(ret)
 ],{restoreId:keep,kicker:'AFTER THE BELL'});
}
function reportPages(title,lines,ret,page=0){
 const pages=Math.max(1,Math.ceil(lines.length/3)),i=Math.max(0,Math.min(page,pages-1));
 screen(title,lines.slice(i*3,i*3+3).join('\n')+(pages>1?'\nPage '+(i+1)+' of '+pages+'.':''),[
  ...(i+1<pages?[a('next','Next page',()=>reportPages(title,lines,ret,i+1))]:[]),
  ...(i>0?[a('previous','Previous page',()=>reportPages(title,lines,ret,i-1))]:[]),back(ret)]);
}
function buildWeekReview(state,period,season,week,preCash,preRep){
 const matches=(state.history||[]).filter(h=>h.season===season&&h.week===week);
 const best=matches.filter(h=>Number.isFinite(h.stars)).reduce((a,b)=>!a||b.stars>a.stars?b:a,null);
 const ledger=(state.books||[]).find(b=>b.a===period),training=(state.trainingReviews||[]).find(r=>r.a===period);
 const summary=[matches.length?matches.length+' match'+(matches.length===1?'':'es')+' completed.':'No matches this week.'];
 if(best)summary.push('Best match: '+best.name+' versus '+best.foe+', '+ratingText(best.stars)+'.');
 if(matches.length&&matches.every(h=>Number.isFinite(h.purse)))summary.push('Match purses received: '+money(matches.reduce((n,h)=>n+h.purse,0))+'.');
 summary.push('Bank balance: '+money(state.cash)+'. Reputation: '+state.rep+'.');
 const detail=[];
 if(ledger)detail.push('Weekly wages: '+money(ledger.wages)+'. Other weekly costs: '+money(ledger.other)+'.');
 if(ledger?.switchSupport>0)detail.push('Relaxed career support: '+money(ledger.switchSupport)+'. This is support, not match earnings.');
 if(Number.isFinite(preCash)&&Number.isFinite(state.cash))detail.push('Bank before weekly settlement: '+money(preCash)+'. After settlement: '+money(state.cash)+'.');
 if(Number.isFinite(preRep)&&Number.isFinite(state.rep)&&preRep!==state.rep)detail.push('Reputation changed from '+preRep+' to '+state.rep+' during weekly settlement.');
 for(const e of training?.entries||[]){
  const gains=['ring','mic','psych','safe'].filter(k=>e.delta?.[k]>0).map(k=>({ring:'ring skill',mic:'microphone',psych:'psychology',safe:'safety'}[k])+' +'+e.delta[k]);
  if(gains.length)detail.push(e.name+' improved: '+gains.join(', ')+'.');
  if(e.injuryBefore>0&&e.injuryAfter===0)detail.push(e.name+' recovered from injury during training settlement.');
  if(e.injuryAfter>e.injuryBefore)detail.push(e.name+' has an injury: '+e.injuryAfter+' weeks remaining after training settlement.');
 }
 const titleLines=[...new Set(matches.flatMap(h=>matchTitleChanges(h,state)))];
 const highlights=[...titleLines];
 if(ledger?.switchSupport>0)highlights.push('Relaxed career support of '+money(ledger.switchSupport)+' kept the bank at £750.');
 if(best?.stars>=4)highlights.push('Four-star performance this week!');
 if(season===1&&week===4&&state.monthReview)highlights.push(state.monthReview.passed?'First-month target achieved. The backer invested £450.':'First-month target not achieved. No investment this time; the campaign continues.');
 const seasonLetter=(state.inbox||[]).find(m=>m.subject==='Season '+season+' review'&&m.season===season);
 if(week===16&&seasonLetter)highlights.push(...(Array.isArray(seasonLetter.body)?seasonLetter.body:[seasonLetter.body]).filter(Boolean));
 const injuries=(state.roster||[]).filter(w=>w.injury>0).map(w=>w.name+' is currently unavailable for '+w.injury+' week'+(w.injury===1?'':'s')+'.');
 detail.push(...injuries);
 const pending=(state.inbox||[]).filter(m=>m.kind==='decision'&&!m.answer).length;
 if(pending)detail.push(pending+' inbox decision'+(pending===1?' needs':'s need')+' a reply.');
 if(state.over)summary.push('The career has ended. Review the final accounts before returning to the main menu.');
 return {period,season,week,summary,highlights,detail,pending:true};
}
function weeklyReview(ret=null){
 const r=s().switchWeekReview;
 if(!r){if(ret)ret();else desk();return;}
 const show=()=>weeklyReview(ret);
 const proceed=()=>{if(r.pending){r.pending=false;G.save();}if(ret)ret();else desk();};
 screen('Week '+r.week+' complete — Season '+r.season,[...r.summary,...r.highlights].join('\n'),[
  a('continue',ret?'Back':s().over?'Review career end':'Continue to the office',proceed),
  ...(r.detail.length?[a('details','Accounts and wrestler development',()=>reportPages('Weekly review details',r.detail,show))]:[]),
  a('results','This week’s match reports',()=>results(show,{season:r.season,week:r.week})),a('pause','Pause',()=>pause(show))]);
}
function careerProgress(){
 const state=s(),goals=G.goalList(),achieved=goals.filter(g=>g.done&&g.id!=='solvent').length;
 const ratings=(state.seasonResults||[]).filter(h=>h.season===state.season&&Number.isFinite(h.stars));
 const best=ratings.length?Math.max(...ratings.map(h=>h.stars)):null;
 const lines=['Season '+state.season+', week '+state.week+'. '+difficultyName(state)+' career. '+state.roster.length+' wrestlers under contract.',ratings.length+' recorded matches this season.'+(best!==null?' Best: '+ratingText(best)+'.':''),achieved+' of '+goals.filter(g=>g.id!=='solvent').length+' performance objectives currently met.',...goals.map(g=>g.id==='solvent'?'Financial objective: '+g.text+'. Current balance '+money(state.cash)+'.':(g.done?'Achieved: ':'Still to achieve: ')+g.text+'.')];
 if(state.monthReview)lines.push(state.monthReview.passed?'First-month investment secured.':'First-month investment was not secured.');
 screen('Career progress',lines.join('\n'),[...(state.switchWeekReview?[a('review','Latest weekly review',()=>weeklyReview(careerProgress))]:[]),a('results','Recent match reports',()=>results(careerProgress)),back(more)]);
}
// Merge the two existing night ledgers by booking ID. History is newest
// first, so reports follow the actual order of settled matches.
function mixedNightReport(state,tagWeek,own){
 const seen=new Map();
 for(const r of [...(tagWeek?.results||[]),...(own?.results||[])])if(r.cid&&!seen.has(r.cid))seen.set(r.cid,r);
 const order=new Map((state.history||[]).map((h,i)=>[h.cid,i]));
 const res=[...seen.values()].sort((a,b)=>(order.get(b.cid)??-1)-(order.get(a.cid)??-1));
 const first=res[0],tagFirst=first&&(first.format==='tag'||tagWeek?.results?.some(r=>r.cid===first.cid));
 return {res,before:(tagFirst?tagWeek?.before||own?.before:own?.before||tagWeek?.before)||null};
}
function endWeek(){
 if(s()?.switchAfter||s()?.after?.autonomous){afterScreen();return;}
 if(resumeTagAfter())return;
 if(s().card.length||active||s()?.tagBookings?.active||G.pending().length||tagPending().length){desk('Finish booked matches and inbox decisions first.');return;}
 if(s().switchWeekReview?.pending){weeklyReview();return;}
 const period=G.abs(),season=s().season,week=s().week,preCash=s().cash,preRep=s().rep;
 const tagWeek=window.OfficeTagBookings?.week?.(s(),period),own=s().switchNight?.abs===period?s().switchNight:null;
 const {res,before}=mixedNightReport(s(),tagWeek,own);
 G.atomicSettlement(()=>{G.endWeek();if(res.length&&window.OfficeNightReport)G.msg(OfficeNightReport.build(before,s(),res.map(r=>({...r,label:r.label||ratingText(r.stars)}))));delete s().switchNight;s().switchWeekReview=buildWeekReview(s(),period,season,week,preCash,preRep);});
 weeklyReview();
}
function results(returnTo=more,filter=null){
 const rows=s().history.filter(h=>!filter||(h.season===filter.season&&h.week===filter.week)).slice(0,20).map((h,i)=>({...h,id:h.cid||String(i)}));
 paged(filter?'This week’s match reports':'Recent results',rows,0,matchReport,returnTo,h=>h.name+' v '+h.foe+' — '+ratingText(h.stars));
}
applyAppearance();
window.addEventListener('message',receiveHubDisplay);
if(window.parent!==window)window.parent.postMessage?.({type:'switch-hub-display-settings-request'},window.location.origin);
window.addEventListener('storage',e=>{if(profileStorage.matches(e.key,APPEARANCE_KEY)||e.key===null)localVisual=readVisual(APPEARANCE_KEY);if(e.key===HUB_APPEARANCE_KEY||profileStorage.matches(e.key,APPEARANCE_KEY)||e.key===null){applyAppearance();if(refreshSettings)refreshSettings();}});
M.subscribe(()=>{if(refreshSettings)refreshSettings();});
V.onSettingsChange(()=>{if(refreshSettings)refreshSettings();});
graphics?.subscribe(()=>{if(refreshSettings)refreshSettings();});
// ---- Tag teams, in builds that run them (Phase G4) ----
// The whole tag flow on switch controls: teams, tag offers, the team meeting, the face-off,
// a spoken match that names every wrestler, the result and the scene after the bell. With
// tag teams off none of these modules load, TAGS is false and nothing here is offered.
const TT=window.OfficeTagTeams,TB=window.OfficeTagBookings,TM=window.OfficeTagMatch,TP=window.OfficeTagPromo,TA=window.OfficeTagAfter,TG=window.OfficeTagGrievances;
const TAGS=!!(TT&&TB&&TM);
function tagPending(){return TAGS&&s()?TB.pending(s()):[];}
const tagShort=id=>G.W(id)?.short||G.F(id)?.short||D.findWrestler?.(id)?.short||id;
const tagName=id=>G.W(id)?.name||G.F(id)?.name||D.findWrestler?.(id)?.name||id;
const RHYTHM_WORDS={quick:'quick tags',normal:'normal tags',long:'long stints'};
function tagOfferLabel(o){return 'Tag: '+o.aName+' versus '+o.bName+' · '+G.P(o.pid).name+' · '+(o.eventAbs===G.abs()?'this week':'in '+(o.eventAbs-G.abs())+' weeks')+(o.tag?' · '+o.tag:'');}
function tagTeams(returnTo=()=>desk('','tags',true)){
 const mine=TT.list(s(),'player'),here=()=>tagTeams(returnTo),free=s().roster.filter(w=>!TT.teamOf(s(),w.id)),past=TT.list(s(),'player',true).filter(t=>t.status==='split');
 screen('Tag teams',mine.length?mine.length+(mine.length===1?' team.':' teams.')+' Choose one to review it.':'No tag teams yet. Pair two of your wrestlers to form one.',[
  ...mine.map(t=>a(t.id,t.name+' — '+t.members.map(tagShort).join(' and ')+(t.grievance?.status==='crisis'?' — crisis':t.status==='paused'?' — on hold':''),()=>tagTeam(t,here))),
  ...(free.length>=2?[a('form','Form a new team',()=>tagForm(here))]:[]),
  ...(past.length?[a('past','Past partnerships — '+past.length,()=>peopleList('Past partnerships',past.map(t=>({id:t.id,label:t.name})),here,'No past partnerships.'))]:[]),back(returnTo)]);
}
function tagForm(ret,first=null,parent=null){
 const free=s().roster.filter(w=>!TT.teamOf(s(),w.id)&&w.id!==first);
 paged(first?'Choose a partner for '+tagShort(first):'Choose the first wrestler',free,0,(w,returnToList)=>{
  if(!first){tagForm(ret,w.id,returnToList);return;}
  tagFormationReview(first,w.id,ret,returnToList);
 },first?(parent||(()=>tagForm(ret))):ret,w=>w.name+' — '+w.style);
}
function tagFormationReview(first,second,ret,returnToList){
 const pair=[G.W(first),G.W(second)];
 if(pair.some(w=>!w||TT.teamOf(s(),w.id))){screen('Partners unavailable','Choose two available, unteamed wrestlers.',[back(ret)]);return;}
 const identity=TM.teamIdentity(pair),past=TT.list(s(),'player',true).find(t=>t.status==='split'&&t.members.includes(first)&&t.members.includes(second));
 const lines=pair.map(w=>w.name+': '+w.style+', ring '+w.ring+', psychology '+w.psych+', safety '+w.safe+', microphone '+w.mic+', fatigue '+w.fatigue+', morale '+w.morale+(w.injury?', injured':'')+(w.program?.type==='camp'?', at camp':'')+'.');
 lines.push('Team identity: '+identity.name+'. Preferred rhythm: '+RHYTHM_WORDS[identity.rhythm]+'. '+identity.focus+'.',past?'Reunion: their previous record is retained.':'Chemistry develops through working together.');
 screen('Compare partners',lines.join('\n'),[
  a('form','Form this partnership',()=>{const r=TT.create(s(),first,second,'');if(r.error){screen('Team not formed',r.error,[back(returnToList)]);return;}TB.makeOffers?.(s(),G.rand,{only:r.team.id});G.save();tagTeam(r.team,ret,'Partnership formed: '+r.team.name+'.');}),
  back(returnToList)]);
}
function tagScout(id,ret){
 const q=TB.scout(s(),id);
 if(!q){screen('Scouting unavailable','No team dossier on file.',[back(ret)]);return;}
 const here=()=>tagScout(id,ret),rateNames={tags:'Legal tags',hotTags:'Hot tags',cutoffsMade:'Cutoffs',isolations:'Isolations endured',tandems:'Double-team moves',saves:'Partner saves',refusals:'Refused tags',interference:'Illegal interference',legalInterference:'Legal interference'};
 const evidence=[...Object.entries(q.rates||{}).filter(([,n])=>Number.isFinite(n)).map(([k,n])=>rateNames[k]+' per detailed bout: '+n+'.'),...(q.marks||[]).map(m=>m.text),...(q.signatures||[]).map(x=>'Witnessed trademark: '+x+'.'),...(q.detailed?Object.values(q.scored||{}).map(x=>x.name+': '+x.scored+' falls scored, '+x.took+' taken.'):[])];
 const availability=TB.teamAvailability(s(),id);
 const form=(q.form||'').split(' ').filter(Boolean).map(x=>({W:'win',L:'loss',D:'draw'}[x]||x)).join(', ');
 screen(q.name+' — scouting','Evidence: '+q.confidence+'. '+q.sample+' recent results; '+q.detailed+' detailed bouts. '+(form?'Latest first: '+form+'. ':'')+(Number.isFinite(q.average)?'Average '+ratingText(q.average)+'. ':'')+'Public results alone do not establish tactics.',[
  a('evidence','Tactical evidence',()=>reportPages('Tactical evidence',evidence.length?evidence:['No detailed tactical pattern has been witnessed.'],here)),
  a('matches','Recent observations — '+q.sample,()=>q.observations.length?paged('Recent observations',q.observations,0,(o,r)=>{const show=()=>screen('Against '+o.opponent,periodText(o.week)+'. '+({W:'Win',L:'Loss',D:'Draw'}[o.result]||o.result)+'. '+(Number.isFinite(o.stars)?ratingText(o.stars)+'. ':'')+(o.detail?'Detailed match evidence.':'Public result only.'),[a('opponent','Opponent team record',()=>person(o.opponentId,show)),back(r)]);show();},here,o=>o.opponent+' — '+({W:'Win',L:'Loss',D:'Draw'}[o.result]||o.result)):reportPages('Recent observations',['No recent results available.'],here)),
  a('availability','Availability this week',()=>reportPages('Availability this week',[availability?.ready?'Both partners available.':'Team unavailable.',...(availability?.members||[]).map(w=>w.name+': '+(w.reasons.join('; ')||'Available')+'.')],here)),
  back(ret)]);
}
function tagPractice(id,ret,note=''){
 const t=TT.get(s(),id);if(!t||t.owner!=='player'||t.status==='split'){ret();return;}
 const p=TT.practiceStatus(s(),t),last=p.last;
 const set=drill=>{const result=TT.setPractice(s(),id,drill);if(!result.error)G.save();tagPractice(id,ret,result.error||(drill==='none'?'Paired session cancelled.':'Scheduled '+TT.DRILLS[drill].name+'.'));};
 const signed=n=>n>0?'increase of '+n:n<0?'decrease of '+Math.abs(n):'no change';
 screen('Team practice with Dennis',[note,'One paired drill uses both weekly Dennis sessions, with no extra fee. Benefits apply after the week, not immediately.',p.chosen?'Scheduled: '+TT.DRILLS[p.chosen].name+'.':'No paired drill scheduled.',...p.members.map(w=>w.name+': fatigue '+w.fatigue+'.'),...p.reasons,last?'Last session: '+last.name+', '+last.status+'. '+(last.reason||'Chemistry: '+signed(last.chemistry)+'. '+Object.entries(last.trust||{}).map(([id,n])=>tagName(id)+' trust: '+signed(n)+'.').join(' ')):''].filter(Boolean).join('\n'),[
  ...(!p.reasons.length?Object.entries(TT.DRILLS).filter(([key])=>key!==p.chosen).map(([key,d])=>a(key,d.name,()=>set(key),d.hint)):[]),
  ...(p.chosen?[a('cancel-drill','Cancel paired session',()=>set('none'))]:[]),back(ret)]);
}
function tagDevelopment(id,ret){
 const t=TT.get(s(),id);if(!t||t.owner!=='player'||t.status==='split'){ret();return;}
 const here=()=>tagDevelopment(id,ret),tactics=TB.profile(s(),id)?.tactics,R=TT.rel(t);
 const history=(t.history||[]).slice().reverse().map(h=>periodText(h.at)+': '+h.text);
 const reasons=(R.reasons||[]).map(r=>periodText(r.at)+': '+r.text);
 screen('Partnership development',t.name+'. '+(tactics?'Team identity: '+tactics.name+'. Preferred rhythm: '+RHYTHM_WORDS[tactics.rhythm]+'. '+(tactics.signature?'Trademark: '+tactics.signature.move+'.':'No trademark established.'):'No team identity recorded.'),[
  a('practice','Team practice with Dennis',()=>tagPractice(id,here)),
  a('chemistry','What changed chemistry and trust',()=>reportPages('Partnership changes',reasons.length?reasons:['No changes recorded yet.'],here)),
  a('history','Partnership history',()=>reportPages('Partnership history',history.length?history:['No events recorded yet.'],here)),
  a('scout','Scouting dossier',()=>tagScout(id,here)),back(ret)]);
}
function tagTeam(t,ret,note=''){
 t=TT.get(s(),t.id);if(!t){ret();return;}if(t.owner!=='player'||t.status==='split'){teamRecord(t.id,ret);return;}
 const R=TT.rel(t),[x,y]=t.members,here=()=>tagTeam(t,ret),g=t.grievance,crisis=g?.status==='crisis',offersNow=TB.offers(s(),t.id);
 const body=(note?note+'\n\n':'')+t.name+': '+tagName(x)+' and '+tagName(y)+'. '+(t.status==='paused'?'On hold. ':'')+t.record.wins+(t.record.wins===1?' win, ':' wins, ')+(t.record.losses||0)+((t.record.losses||0)===1?' loss.':' losses.')+'\n'+
  'Chemistry '+R.chemistry+'. '+tagShort(x)+' trusts '+tagShort(y)+' '+R.trust[x]+'; '+tagShort(y)+' trusts '+tagShort(x)+' '+R.trust[y]+'. Commitment: '+tagShort(x)+' '+R.commitment[x]+', '+tagShort(y)+' '+R.commitment[y]+'.'+
  (crisis?'\nCrisis: '+tagShort(g.member)+' has stopped listening and may refuse tags in the ring.':g&&['open','promised','cooling'].includes(g.status)?'\n'+tagShort(g.member)+' has an open grievance.':'')+
  (R.reasons[0]?'\nLatest: '+R.reasons[0].text:'');
 const act=opt=>{const r=TG.address(s(),t.id,opt);tagTeam(t,ret,r.error||r.text);};
 const pauseOrResume=t.status==='paused'?a('resume','Resume the partnership',()=>{const r=TT.resume(s(),t.id);G.save();tagTeam(t,ret,r.error||'Back together.');})
  :a('hold-team','Put the team on hold',()=>{if(crisis){act('pause');return;}const r=TT.pause(s(),t.id);G.save();tagTeam(t,ret,r.error||'The team is on hold.');});
 screen(t.name,body,[
  ...(crisis?[a('talk','Deal with the crisis: talk it through (one meeting)',()=>act('talk')),a('promise','Deal with the crisis: make a promise',()=>act('promise'))]:[]),
  ...(offersNow.length?[a('offers','Tag offers for this team — '+offersNow.length,()=>paged('Tag offers for '+t.name,offersNow,0,o=>tagOffer(o,here),here,tagOfferLabel))]:[]),
  a('development','Partnership development',()=>tagDevelopment(t.id,here)),
  pauseOrResume,
  a('split','Split the team',()=>confirm('Split '+t.name+'?','Both stay in your stable and the team ends. Signed tag dates must be finished or cancelled first.','Split them',()=>{if(crisis){act('split');return;}const r=TT.split(s(),t.id);G.save();if(r.error){tagTeam(t,ret,r.error);return;}ret();},here)),
  back(ret)],{portrait:G.W(x)});
}
// A tag offer: book it for the team, or negotiate it through the same bargaining screens.
function tagOffer(o,ret){
 const live=TB.offers(s(),o.a).find(x=>x.id===o.id);
 if(!live){screen('Offer gone','That tag offer is no longer available.',[back(ret)]);return;}
 screen('Tag offer · '+G.P(live.pid).name,tagOfferLabel(live)+'.\nBooked finish: '+(D.FINISHES[live.finish]?.name||live.finish)+'. '+finishExplanation(live.finish,{team:true,name:live.aName})+'\n'+money(live.purse)+' for the team.'+(live.tournament?'\nA tournament match: win to go through.':''),[
  a('accept','Accept the tag booking',()=>{const r=TB.book(s(),live.key||live.id);G.save();if(r.error){screen('Not booked',r.error,[back(ret)]);return;}screen('Tag match signed',live.aName+' versus '+live.bName+' is signed. All four wrestlers are reserved for that date.',[back(ret)]);}),
  a('talk','Negotiate the terms',()=>negotiation(live.id,live.a,0,'main','',ret)),
  back(ret)]);
}
// ---- Match night ----
function tagNight(c){
 if(active||s()?.switchAfter||s()?.after?.autonomous){desk();return;}
 if(resumeTagAfter())return;
 c=s().tagBookings?.fixtures.find(x=>x.id===c.id&&x.status==='signed');if(!c){desk();return;}
 if(s().tagBookings.active){tagMatch();return;}
 if(!c.plan){tagMeeting(c);return;}
 if(!c.promo&&TP){tagPromoStart(c);return;}
 tagStart(c);
}
// Dennis recommends a draft from the team's actual condition and identity.
// No hidden opponent instructions, forced fall performer or automatic signature.
function tagRecommended(P){
 const c=P.fixture,workers=P.members||[];
 const condition=w=>(w.injury?1000:0)+(w.fatigue||0);
 const ordered=workers.slice().sort((a,b)=>condition(a)-condition(b)||c.aMembers.indexOf(a.id)-c.aMembers.indexOf(b.id));
 const starter=ordered[0]?.id||c.aMembers[0],strained=workers.some(w=>w.injury||(w.fatigue||0)>=60);
 const rhythm=strained?'quick':P.identity?.rhythm||'normal';
 const speaker=workers.slice().sort((a,b)=>(b.mic||0)-(a.mic||0)||c.aMembers.indexOf(a.id)-c.aMembers.indexOf(b.id))[0]?.id||null;
 const draft={layout:'balanced',game:P.base.game,talk:'calm',starter,tags:P.styles.includes(rhythm)?rhythm:'normal',finisher:null,speaker};
 return {draft,
  reasons:[strained?'One or both partners need recovery. Start the healthier partner and aim for short stints.':'Start '+tagName(starter)+'; use the partnership’s preferred rhythm.', 'Use the open tag layout to leave room for both teams to work naturally.', 'Leave the fall performer open so the legal wrestler can finish the booked result.',speaker?'Let '+tagName(speaker)+' speak; they have the stronger microphone rating.':'Leave microphone responsibility open.','Give a calm safety reminder.']};
}
// Use the same static eligibility and objective descriptions as the regular edition.
function tagFinishRows(P,d){
 return TM.finishOptions(P.fixture.finish,P.members,P.rivals,{finisher:d.finisher||null,opponent:d.finishOpponent||null,stip:P.fixture.stip});
}
function tagDraftEdit(P,d,patch){
 const next={...d,...patch};let note='';
 if(patch.layout&&patch.layout!==d.layout){
  next.objectives=TM.cleanObjectives(next.layout,next.objectives);
  next.objectiveTarget=TM.objectiveTarget(next.layout,next.objectiveTarget,P.fixture.bMembers);
 }
 if(next.finishRoute&&!tagFinishRows(P,next).some(r=>r.id===next.finishRoute)){
  next.finishRoute=null;note='Previous finishing method cleared: it does not fit the chosen pairing. Choose another method or leave it open.';
 }
 return {draft:next,note};
}
function tagObjectiveSpecs(P,d){
 const c=P.fixture;
 return TM.objectiveSpecs(d.layout,c.aMembers,c.bMembers,d.starter,d.objectiveTarget,d.objectives);
}
// Dennis uses the same phase/repertoire eligibility and objective fit as desktop.
// Keep one recommendation per wrestler and the tandem group, rather than
// requiring a switch player to scan the full move catalogue.
function tagSpotAdvice(P,d,i){
 const spec=tagObjectiveSpecs(P,d)[i],graph=X.GRAPH;
 const rows=TM.optionsForSlot(P.calledOptions||[],i).filter(o=>TM.objectiveMoveFit(spec,o,P.members,P.rivals).fits&&!(o.actor&&graph.A[o.move]?.risk&&P.members.some(w=>w.id===o.actor&&(w.injury||(w.fatigue||0)>=60))));
 const preferred=d.layout==='comeback'&&i===2?P.fixture.aMembers.find(m=>m!==d.starter):d.starter;
 const rank=o=>{
  if(!o.actor)return (o.key===P.identity?.signature?.key?10:0)+(o.style===P.identity?.focus?5:0)+(o.effect?.crowd||0)-.5*(o.effect?.cost||0);
  const n=graph.A[o.move],w=P.members.find(w=>w.id===o.actor),cost=graph.costOf(o.move);
  const signature=D.PROFILES?.[o.actor]?.signature?.includes(o.move)||w?.learned?.includes(o.move);
  const control=['chain','ground','submission','corner','neck'].includes(o.family),fast=['strike','running','lucha','chain'].includes(o.family);
  return (signature?4:0)+(n.focus||0)+(n.crowd||0)*(i===2?1.5:.5)-Math.max(0,cost)*.55-(n.risk?5:0)-(o.after>TM.CALL_WINDOWS[i].from?2:0)
   +(d.layout==='isolate'&&control?6:0)+(d.layout==='sprint'&&fast?5:0)+(d.layout==='comeback'&&i===2&&fast?5:0)
   +(o.kind==='reversal'?(d.layout==='struggle'||d.layout==='comeback'&&i===1?5:-6):0)
   -(n.risk&&(w?.fatigue||0)>=40?12:0);
 };
 const pick=actor=>rows.filter(o=>o.actor===actor||!actor&&!o.actor).sort((a,b)=>rank(b)-rank(a)||a.key.localeCompare(b.key))[0];
 const individual=[preferred,...P.fixture.aMembers.filter(m=>m!==preferred)].map(pick).filter(Boolean),tandem=pick(null);
 return tandem?(d.layout==='tandem'?[tandem,...individual]:[...individual,tandem]):individual;
}
function tagSuggestedSpots(P,d){
 const used=new Set();
 return tagObjectiveSpecs(P,d).map((_,i)=>{const o=tagSpotAdvice(P,d,i).find(row=>!used.has(row.key));if(o)used.add(o.key);return o?.key||null;});
}
function tagSpotText(P,d,i,o){
 const fit=TM.objectiveMoveFit(tagObjectiveSpecs(P,d)[i],o,P.members,P.rivals);
 return o.label+'. '+(o.actor?(o.detail||''):'Both partners; needs a legal tag. Stamina cost '+o.effect.cost+' each. Opponent damage '+o.effect.damage+'. Referee warning possible.')+'. '+(fit.fits?'Dennis: ':'Objective warning: ')+fit.reason+'.';
}
function tagSequenceText(q){
 const start=q.start;
 return (q.from?tagName(q.from)+' hands over to '+tagName(q.to)+'. ':'')+q.actions.map(id=>TM.sequenceLabel(q,id)).join(', then ')+'. Against '+tagName(q.opponent)+'. Entry: '+start.position+', '+(start.control==='w'?'our wrestler':'opponent')+' in control'+(start.down?', '+(start.down==='w'?'our wrestler':'opponent')+' down':'')+'. Requires this legal pairing and live setup.';
}
function tagSpotEdit(P,d,i,call,sequence=null){
 const calls=TM.CALL_WINDOWS.map((_,j)=>d.calledSpots?.[j]||null),sequences=TM.CALL_WINDOWS.map((_,j)=>d.sequences?.[j]||null);
 if(call&&!TM.optionsForSlot(P.calledOptions||[],i).some(o=>o.key===call))return d;
 calls[i]=call||null;sequences[i]=null;
 if(call&&sequence&&sequence.call===call){const q=TM.sequenceEvidence(P.members,P.rivals,i,call,sequence);if(q.eligible)sequences[i]=q;}
 return {...d,calledSpots:calls,sequences};
}
function tagCalledSpots(c,d){
 const P=TB.planFor(s(),c.id);if(!P){desk('That tag match is no longer signed.');return;}
 const here=()=>tagCalledSpots(c,d),label=i=>P.calledOptions.find(o=>o.key===d.calledSpots?.[i])?.label||'Leave open';
 screen('Called spots',tagObjectiveSpecs(P,d).map((g,i)=>TM.CALL_WINDOWS[i].label+': '+g.label+'. Called move: '+label(i)+'.'+(d.sequences?.[i]?' Linked sequence: '+tagSequenceText(d.sequences[i]):'')).join('\n')+'\nCalls are intentions, not guaranteed landings.',[
  ...TM.CALL_WINDOWS.map((phase,i)=>a('phase-'+i,phase.label,()=>tagSpotPhase(c,d,i))),
  a('dennis','Review Dennis’s suggested running order',()=>{
   const calls=tagSuggestedSpots(P,d);
   const next={...d,calledSpots:calls,sequences:TM.CALL_WINDOWS.map(()=>null)};
   screen('Dennis: suggested running order',TM.CALL_WINDOWS.map((phase,i)=>phase.label+': '+(calls[i]?tagSpotText(P,d,i,P.calledOptions.find(o=>o.key===calls[i])):'Leave open; call it live.')).join('\n')+'\nUsing this order replaces existing called moves and linked sequences.',[
    a('use','Use this running order',()=>tagCalledSpots(c,next)),back(here)]);
  }),back(()=>tagMeeting(c,d,true))]);
}
function tagSpotPhase(c,d,i){
 const P=TB.planFor(s(),c.id);if(!P){desk('That tag match is no longer signed.');return;}
 const here=()=>tagSpotPhase(c,d,i),spec=tagObjectiveSpecs(P,d)[i],all=TM.optionsForSlot(P.calledOptions||[],i);
 const selected=all.find(o=>o.key===d.calledSpots?.[i]),recs=tagSpotAdvice(P,d,i);
 const choose=(o,ret)=>{const next=tagSpotEdit(P,d,i,o.key);const fit=TM.objectiveMoveFit(spec,o,P.members,P.rivals);
  if(fit.fits){tagSpotPhase(c,next,i);return;}
  screen('Objective warning',tagSpotText(P,d,i,o)+' You can keep this call, but it may not help the objective.',[a('keep','Use this move anyway',()=>tagSpotPhase(c,next,i)),back(ret)]);
 };
 const browse=(title,rows,ret)=>paged(title,rows.map(o=>({...o,id:o.key})),0,choose,ret,o=>tagSpotText(P,d,i,o)+(o.key===selected?.key?' Selected.':''));
 const groups=[...c.aMembers.map(id=>({id,label:tagName(id),rows:all.filter(o=>o.actor===id)})),{id:'tandem',label:'Double-team moves',rows:all.filter(o=>!o.actor)}];
 screen(TM.CALL_WINDOWS[i].label,spec.label+'. '+spec.requires+'. Current call: '+(selected?tagSpotText(P,d,i,selected):'Leave open.')+(d.sequences?.[i]?' '+tagSequenceText(d.sequences[i]):'')+(recs.length?'':' Dennis recommends leaving this phase open: the objective needs a live opportunity.'),[
  ...(recs.length?[a('advice','Dennis’s move recommendations',()=>browse('Dennis recommends',recs,here))]:[]),
  a('browse','Browse moves by performer',()=>paged('Choose performer',groups,0,(group,ret)=>{
   if(group.id==='tandem'){browse(group.label,group.rows,ret);return;}
   const families=[...new Set(group.rows.map(o=>o.kind+' / '+o.family))].map((id,j)=>({id:'family-'+j,label:id,rows:group.rows.filter(o=>o.kind+' / '+o.family===id)}));
   paged(group.label+' move types',families,0,(family,returnTo)=>browse(family.label,family.rows,returnTo),ret,f=>f.label+' — '+f.rows.length+' moves');
  },here,g=>g.label+' — '+g.rows.length+' moves')),
  ...(selected?[a('sequence','Plan a linked sequence',()=>tagSequencePlan(c,d,i)),a('open','Leave this phase open',()=>tagSpotPhase(c,tagSpotEdit(P,d,i,null),i))]:[]),
  back(()=>tagCalledSpots(c,d))]);
}
function tagSequencePlan(c,d,i){
 const P=TB.planFor(s(),c.id);if(!P){desk('That tag match is no longer signed.');return;}
 const call=d.calledSpots?.[i],here=()=>tagSequencePlan(c,d,i);
 const rows=call?TM.sequenceCandidates(P.members,P.rivals,i,call):[];
 const saved=d.sequences?.[i],same=q=>saved&&q.opponent===saved.opponent&&q.from===saved.from&&q.actions.join('|')===saved.actions.join('|')&&JSON.stringify(q.start)===JSON.stringify(saved.start);
 if(saved&&!rows.some(same)&&call){const q=TM.sequenceEvidence(P.members,P.rivals,i,call,saved);if(q.eligible)rows.push(q);}
 const select=q=>tagSpotPhase(c,tagSpotEdit(P,d,i,call,q),i);
 screen('Linked sequence',(saved?'Current: '+tagSequenceText(saved):'No linked sequence selected.')+' '+(rows.length?rows.length+' validated sequences. They still depend on the live legal pairing.':'No validated sequence for this call and phase.'),[
  ...(rows.length?[a('choices','Browse validated sequences',()=>paged('Linked sequences',rows.map((q,j)=>({...q,id:'sequence-'+j})),0,select,here,q=>tagSequenceText(q)+(same(q)?' Selected.':'')))]:[]),
  ...(saved?[a('clear','Remove linked sequence',()=>select(null))]:[]),back(()=>tagSpotPhase(c,d,i))]);
}
function tagStructure(c,d,ret,note=''){
 const P=TB.planFor(s(),c.id);if(!P){ret();return;}
 const here=()=>tagStructure(c,d,ret,note),layout=TM.LAYOUTS[TM.cleanLayout(d.layout)];
 const edit=patch=>{const next=tagDraftEdit(P,d,patch);tagStructure(c,next.draft,ret,next.note);};
 const rows=P.layouts.map(id=>({id,label:TM.LAYOUTS[id].name,hint:TM.LAYOUTS[id].description}));
 screen('Tag match structure',[note,'Layout: '+layout.name+'. '+layout.description,d.objectiveTarget?'Isolation target: '+tagName(d.objectiveTarget)+'.':'',...tagObjectiveSpecs(P,d).map((x,i)=>TM.CALL_WINDOWS[i].label+': '+x.label+'.')].filter(Boolean).join('\n'),[
  a('layout','Choose match layout',()=>paged('Tag layouts',rows,0,row=>edit({layout:row.id}),here,row=>row.label+(row.id===d.layout?' — selected':'')+'. '+row.hint)),
  ...(d.layout==='isolate'?[a('target','Choose isolation target',()=>paged('Isolation target',[{id:'open',label:'Either opponent'},...c.bMembers.map(id=>({id,label:tagName(id)}))],0,row=>edit({objectiveTarget:row.id==='open'?null:row.id}),here,row=>row.label+(row.id===(d.objectiveTarget||'open')?' — selected':'')))]:[]),
  a('objectives','Edit dramatic objectives',()=>tagObjectives(c,d,ret)),
  a('finish','Choose finishing method and opponent',()=>tagFinishPlan(c,d,ret)),
  back(()=>tagMeeting(c,d,true,note))]);
}
function tagObjectives(c,d,ret){
 const P=TB.planFor(s(),c.id);if(!P){ret();return;}
 const specs=tagObjectiveSpecs(P,d),here=()=>tagObjectives(c,d,ret);
 screen('Dramatic objectives',specs.map((g,i)=>TM.CALL_WINDOWS[i].label+' (minutes '+Math.round(TM.CALL_WINDOWS[i].from*c.minutes)+' to '+Math.round(TM.CALL_WINDOWS[i].to*c.minutes)+'): '+g.label+'.').join('\n'),[
  ...specs.map((g,i)=>a('phase-'+i,TM.CALL_WINDOWS[i].label,()=>{
   const rows=g.options.map(o=>{
    const choices=TM.cleanObjectives(d.layout,d.objectives);choices[i]=o.value||null;
    const spec=tagObjectiveSpecs(P,{...d,objectives:choices})[i];
    return {...o,choices,hint:spec.requires+(spec.dependency?' '+spec.dependency:'')};
   });
   screen(TM.CALL_WINDOWS[i].label,'Currently: '+g.label+'. '+g.requires+(g.dependency?' '+g.dependency:'')+(g.target?' Target: '+tagName(g.target)+'.':''),[
    ...rows.map(row=>a(row.id,row.label+(row.id===g.id?' — selected':''),()=>tagObjectives(c,{...d,objectives:row.choices},ret),row.hint)),back(here)]);
  })),back(()=>tagStructure(c,d,ret))]);
}
function tagFinishPlan(c,d,ret,note=''){
 const P=TB.planFor(s(),c.id);if(!P){ret();return;}
 const here=()=>tagFinishPlan(c,d,ret,note),edit=patch=>{const next=tagDraftEdit(P,d,patch);tagFinishPlan(c,next.draft,ret,next.note);};
 const routes=tagFinishRows(P,d),chosen=routes.find(r=>r.id===d.finishRoute);
 const list=(title,ids,selected,apply)=>paged(title,[{id:'open',label:'Leave open'},...ids.map(id=>({id,label:tagName(id)}))],0,row=>apply(row.id==='open'?null:row.id),here,row=>row.label+(row.id===(selected||'open')?' — selected':''));
 screen('Agreed finish',[note,'Booked result: '+(D.FINISHES[c.finish]?.name||c.finish)+'. The result cannot be changed here.',(P.winning?'Our scoring wrestler: ':'Our wrestler taking the fall: ')+(d.finisher?tagName(d.finisher):'Leave open')+'.',(P.winning?'Opposing wrestler taking the fall: ':'Opposing scoring wrestler: ')+(d.finishOpponent?tagName(d.finishOpponent):'Leave open')+'.','Method: '+(chosen?chosen.label+'. '+chosen.condition:'Leave open.')+' The legal pairing and in-ring conditions must still allow it.'].filter(Boolean).join('\n'),[
  a('performer','Choose our fall performer',()=>list('Our fall performer',c.aMembers,d.finisher,id=>edit({finisher:id}))),
  a('opponent','Choose opposing fall performer',()=>list('Opposing fall performer',c.bMembers,d.finishOpponent,id=>edit({finishOpponent:id}))),
  a('method','Choose finishing method',()=>paged('Finishing methods',[{id:'open',label:'Leave open',condition:'Let the wrestlers choose an appropriate ending.'},...routes],0,row=>edit({finishRoute:row.id==='open'?null:row.id}),here,row=>row.label+(row.id===(d.finishRoute||'open')?' — selected':'')+'. '+row.condition+(row.pairs?.length?' Legal pairs: '+row.pairs.map(p=>tagName(p.w)+' versus '+tagName(p.f)).join('; ')+'.':''))),
  ...(c.stip==='falls'?[a('falls','Sequence of falls',()=>tagFallPlan(c,d,ret))]:[]),
  back(()=>tagStructure(c,d,ret,note))]);
}
function tagFallPlan(c,d,ret){
 const falls=OfficeStips.normalizeFallPlan(d.fallPlan),here=()=>tagFallPlan(c,d,ret);
 const select=(title,choices,selected,apply)=>paged(title,Object.entries(choices).map(([id,label])=>({id,label})),0,row=>apply(row.id),here,row=>row.label+(row.id===selected?' — selected':''));
 const update=patch=>tagFallPlan(c,{...d,fallPlan:OfficeStips.normalizeFallPlan({...falls,...patch})},ret);
 const method=i=>select('Fall '+(i+1)+' method',OfficeStips.FALL_METHODS,falls.methods[i],id=>{const methods=falls.methods.slice();methods[i]=id;update({methods});});
 screen('Two out of three falls','The booked winner stays fixed. Order: '+OfficeStips.FALL_PATTERNS[falls.pattern]+'. First fall: '+OfficeStips.FALL_METHODS[falls.methods[0]]+'. '+(falls.pattern==='sweep'?'':'Second fall: '+OfficeStips.FALL_METHODS[falls.methods[1]]+'. ')+'The deciding fall follows the agreed finish.',[
  a('pattern','Choose fall order',()=>select('Fall order',OfficeStips.FALL_PATTERNS,falls.pattern,id=>update({pattern:id}))),
  a('first','First fall method',()=>method(0)),
  ...(falls.pattern==='sweep'?[]:[a('second','Second fall method',()=>method(1))]),
  back(()=>tagFinishPlan(c,d,ret))]);
}
function tagPlanSummary(P,d){
 const c=P.fixture,layout=TM.LAYOUTS[TM.cleanLayout(d.layout)];
 return [c.aName+' versus '+c.bName+'. Booked result: '+(D.FINISHES[c.finish]?.name||c.finish)+'. The promoter fixes the result; you decide how to get there.',
  'Layout: '+layout.name+'. '+layout.description,
  'Approach: '+(D.PLANS[d.game]?.name||d.game)+'.',
  'Starts: '+tagName(d.starter)+'. Rhythm: '+RHYTHM_WORDS[d.tags]+'.',
  (P.winning?'Scores the fall: ':'Takes the fall: ')+(d.finisher?tagName(d.finisher):'Leave open')+'. Microphone: '+(d.speaker?tagName(d.speaker):'Leave open')+'.',
  'Backstage reminder: '+({none:'None',calm:'Work safely and stay calm',fire:'Fire them up'}[d.talk]||'None')+'.',
  'Ringside companion: '+(d.corner?tagName(d.corner):'Nobody')+'. Entrance: '+(d.entranceIdea?'Starter’s idea approved':'Normal')+'. After the bell: '+(d.turn?tagName(d.turn)+' turns on their partner, subject to consent':'Stay together')+'.',
  'Opposing fall performer: '+(d.finishOpponent?tagName(d.finishOpponent):'Leave open')+'. Method: '+(d.finishRoute?(tagFinishRows(P,d).find(r=>r.id===d.finishRoute)?.label||'No longer available'):'Leave open')+'.',
  ...(d.objectiveTarget?['Isolation target: '+tagName(d.objectiveTarget)+'.']:[]),
  ...tagObjectiveSpecs(P,d).map((g,i)=>TM.CALL_WINDOWS[i].label+': '+g.label+'. Called move: '+(P.calledOptions?.find(o=>o.key===d.calledSpots?.[i])?.label||'Leave open')+'.'+(d.sequences?.[i]?' '+tagSequenceText(d.sequences[i]):'')),
  ...(c.stip==='falls'?['Fall order: '+OfficeStips.FALL_PATTERNS[OfficeStips.normalizeFallPlan(d.fallPlan).pattern]+'.']:[])].join('\n');
}
function tagMeeting(c,draft=null,manual=false,note=''){
 const P=TB.planFor(s(),c.id);if(!P){desk('That tag match is no longer signed.');return;}
 c=P.fixture;if(P.current){tagNight(c);return;}
 const rec=tagRecommended(P),d=draft||{...rec.draft,calledSpots:tagSuggestedSpots(P,rec.draft)},here=()=>tagMeeting(c,d,manual),edit=()=>tagMeeting(c,d,true);
 const exit=()=>desk('','',true);
 if(guided()&&!manual){
  screen('Dennis: suggested tag plan',tagPlanSummary(P,d)+'\nDennis: '+rec.reasons.join(' '),[
   a('agree','Review and discuss this plan',()=>tagAgree(c,d)),
   a('custom','Plan the details myself',edit),
   a('scout','Scout the opposing team',()=>tagScout(c.b,here)),back(exit)],{portrait:G.W(d.starter)});return;
 }
 const sections=[
  {id:'starter',label:'Opening wrestler',rows:c.aMembers.map(id=>({id,label:tagName(id),hint:'Fatigue '+(G.W(id)?.fatigue??0)}))},
  {id:'tags',label:'Tag rhythm',rows:P.styles.map(id=>({id,label:RHYTHM_WORDS[id],hint:({quick:'Short stints and regular exchanges.',normal:'Balanced rotations.',long:'Longer legal stints.'})[id]}))},
  {id:'finisher',label:P.winning?'Who scores the fall':'Who takes the fall',rows:[{id:'open',label:'Leave open'},...c.aMembers.map(id=>({id,label:tagName(id)}))]},
  {id:'speaker',label:'Microphone responsibility',rows:[{id:'open',label:'Leave open'},...c.aMembers.map(id=>({id,label:tagName(id),hint:'Microphone '+(G.W(id)?.mic??0)}))]},
  {id:'game',label:'Wrestling approach',rows:P.games.map(id=>({id,label:D.PLANS[id]?.name||id,hint:id===P.base.game?'Dennis recommends this approach for the team.':''}))},
  {id:'talk',label:'Backstage reminder',rows:[{id:'none',label:'No reminder'},{id:'calm',label:'Work safely and stay calm'},{id:'fire',label:'Fire them up'}]},
  {id:'corner',label:'Ringside companion',rows:[{id:'open',label:'Nobody'},...(P.corners||[]).filter(x=>!x.refuse).map(x=>({id:x.id,label:x.name,hint:'Accompanies the team to ringside.'}))]},
  ...((P.entrances||[]).length?[{id:'entranceIdea',label:'Entrance idea',rows:[{id:'no',label:'Normal entrance'},{id:'yes',label:'Approve the starter’s idea',hint:P.entrances.find(x=>x.id===d.starter)?.pitch||'An entrance idea could go wrong.'}]}]:[]),
  ...(TA?[{id:'turn',label:'After the bell',rows:[{id:'open',label:'Stay together'},...c.aMembers.map(id=>({id,label:tagName(id)+' turns on '+tagName(c.aMembers.find(m=>m!==id)),hint:'A team breakup requires consent from both partners.'}))]}]:[])
 ];
 screen('Team meeting',(note?note+'\n':'')+tagPlanSummary(P,d)+'\nNo match time passes while planning.',[
  a('agree','Review and discuss this plan',()=>tagAgree(c,d)),
  a('structure','Layout, objectives and agreed finish',()=>tagStructure(c,d,here)),
  a('spots','Called spots and linked sequences',()=>tagCalledSpots(c,d)),
  a('roles','Edit responsibilities and approach',()=>paged('Team planning choices',sections,0,(section,ret)=>paged(section.label,section.rows,0,row=>{const next=tagDraftEdit(P,d,{[section.id]:section.id==='entranceIdea'?row.id==='yes':row.id==='open'?null:row.id});tagMeeting(c,next.draft,true,next.note);},ret,row=>row.label+(row.id===(section.id==='entranceIdea'?(d.entranceIdea?'yes':'no'):(d[section.id]??'open'))?' — selected':'')+(row.hint?'. '+row.hint:'')),here,x=>x.label)),
  a('scout','Scout the opposing team',()=>tagScout(c.b,here)),back(exit)],{portrait:G.W(d.starter)});
}
// Reuse the real consent engine: a preview never changes trust or morale.
// Each response is an explicit choice; only final signing commits the plan.
function tagAgree(c,d,answers=[],page=0){
 const base={...d,tacticalTalk:true,linkedTalk:true,voiceTalk:true};
 const P=TB.planFor(s(),c.id),m=P&&TB.meetingReview(s(),c.id,base,answers);
 const revise=()=>tagMeeting(c,m?.plan?{...base,...m.plan,calledSpots:m.plan.calledSpots||[],sequences:m.plan.sequences||[],finishRoute:m.plan.finishRoute||null}:d,true);
 if(!m||m.error){screen('Team discussion unavailable',m?.error||'The fixture is no longer signed.',[back(revise)]);return;}
 c=P.fixture;
 const here=()=>tagAgree(c,d,answers,page),o=m.pending[0],lines=m.transcript.map(x=>x.speaker+': '+(x.line||x.objection)+' You: '+x.response+'. '+x.speaker+': '+x.reply);
 const history=a('history','Review discussion',()=>reportPages('Team discussion',lines.length?lines:['No responses yet.'],here));
 if(!o){screen('Dennis: final tag agreement',tagPlanSummary(P,m.plan)+'\nDiscussion complete. Sign only when you are satisfied.',[
  a('sign','Sign negotiated plan',()=>{const r=TB.signMeeting(s(),c.id,base,answers);if(r.error){screen('Plan not signed',r.error,[back(here)]);return;}tagNight(c);}),history,back(revise)]);return;}
 const pages=Math.max(1,Math.ceil(o.options.length/3)),i=Math.max(0,Math.min(page,pages-1));
 const hint=x=>[x.deal?'Ask the other partner to confirm both concessions.':x.id==='confirm'?'Confirm both terms; trust can improve at signing.':x.id==='insist'?'Costs 4 morale and 3 trust if still overruled at signing.':x.id==='decline'?'No morale or trust penalty.':x.id==='drop'?'The refused turn cannot be forced.':'',x.detail||''].filter(Boolean).join(' ');
 screen(o.speaker+' — team discussion',[lines.at(-1),o.line||o.reason,o.line?'Dennis: '+o.reason:'',pages>1?'Page '+(i+1)+' of '+pages+'.':''].filter(Boolean).join('\n'),[
  ...o.options.slice(i*3,i*3+3).map(x=>a(x.id,x.label,()=>tagAgree(c,d,[...answers,{key:o.key,option:x.id}],0),hint(x))),
  ...(pages>1?[a('next','Next page',()=>tagAgree(c,d,answers,(i+1)%pages))]:[]),
  history,back(revise)],{portrait:G.W(o.id)});
}
// The face-off before the bell: the singles duel, both partners in the ring.
function tagPromoHint(o){
 return [o.hint,effectText([...(o.tags||[]),...(o.risk?[o.risk]:[])])].filter(Boolean).join(' ');
}
function tagPromoStart(c,page=0){
 const saved=TB.promoState(s(),c.id);if(saved)return tagPromo(c,saved,0);
 const rows=TP.menu(c),pages=Math.max(1,Math.ceil(rows.length/3)),i=Math.max(0,Math.min(page,pages-1)),here=()=>tagPromoStart(c,i);
 screen('Before the match',c.aName+' versus '+c.bName+'. Choose a segment. Dennis: '+TP.advice(c)+(pages>1?'\nPage '+(i+1)+' of '+pages+'.':''),[
  ...rows.slice(i*3,i*3+3).map(o=>a(o.id,o.label,()=>loadTagPromo(c,o.id),tagPromoHint(o))),
  ...(pages>1?[a('next','More segments',()=>tagPromoStart(c,(i+1)%pages))]:[]),
  a('skip','Skip the promo',()=>confirm('Skip the promo?','Go to the ring without a microphone segment.','Skip and go to the ring',()=>{TB.promoDone(s(),c.id,null);tagNight(c);},here))]);
}
// A bank request owns only its loading screen. Cancel, Pause, another screen,
// or a different career invalidates it before any engine state is written.
function loadTagPromo(c,option){
 const career=s(),retry=()=>loadTagPromo(c,option),cancel=()=>tagPromoStart(c);
 screen('Preparing the microphone','Loading the teams’ dialogue. No match time passes here.',[
  a('cancel','Cancel',cancel),a('pause','Pause / help',()=>pause(retry))]);
 const token=tagPromoLoadToken;
 const current=()=>token===tagPromoLoadToken&&s()===career&&
  career.tagBookings?.fixtures.some(x=>x.id===c.id&&x.status==='signed'&&!x.promo);
 return Promise.resolve().then(()=>window.OfficePromoBanks?.load(TP.bankIds(c,option))||[]).catch(()=>[]).then(banks=>{
  if(!current())return;
  try{
   const [format,answerer]=option.split(':'),st=TP.begin(career,c.id,{banks:banks||[],format,answerer});
   if(!st)throw Error('Tag promo unavailable');
   TB.promoState(career,c.id,st);tagPromo(c,st,0);
  }catch(e){
   console.error(e);
   screen('Microphone unavailable','Retry or choose another segment. The match has not advanced.',[
    a('retry','Retry',retry),a('cancel','Cancel',cancel),a('pause','Pause / help',()=>pause(retry))]);
  }
 });
}
function tagPromoLine(e){
 return (e.speaker||e.who? (e.speaker||e.who)+': ':'')+(e.line||e.text||'')+(e.swing?' (crowd '+swingText(e.swing)+')':'');
}
function tagPromoContext(v,st){
 const facts=v.publicContext||st.team?.publicContext,d=v.partnerDecision,q=st.team?.question?.follow,sign=st.team?.signingReaction;
 const speaker=st.team?.speaker,actual=st.speaker,read=v.read||[];
 return [speaker?(actual&&actual.id!==speaker.id?actual.short+' speaks for '+speaker.short:speaker.name+' represents the team')+'.':'',
  facts?.record?'Team record: '+facts.record:'',facts?.latest,
  v.claim?.thesis?'Your argument: '+v.claim.thesis:'',v.claim?.evidence,
  d?'Partner response: '+(d.backed?'backed the point':'did not back the point')+'. '+(d.pending?'Response needed.':d.resolution==='unresolved'?'Disagreement remains unresolved.':'Response recorded.'):'',
  q?'Interview response: '+q.stance+'. '+(q.pending?'Choose how to respond.':q.resolution||'Answered.'):'',
  sign?'Partner at the table: '+(sign.pending?'Choose how to respond.':sign.answer||'Answered.'):'',
  ...read.map(t=>'Dennis: '+t),...(v.record||[]),v.unresolved?'Unsettled: '+v.unresolved:'',v.cue,
  v.conversation?.subject?'Subject: '+v.conversation.subject:'',v.conversation?.latestPoint].filter(Boolean);
}
function tagPromo(c,st,shown=0,page=0,prefs={}){
 const v=TP.view(st),done=st.stage==='done',entries=v.log||[],fresh=entries.slice(shown),parts=fresh.map(e=>({text:tagPromoLine(e)}));
 const here=()=>tagPromo(c,st,entries.length,page,prefs),context=tagPromoContext(v,st),mood=(v.meterLabel||'The room')+': '+(v.meterWord||'')+'.';
 const history=a('history','Review conversation',()=>reportPages('Microphone transcript',entries.map(tagPromoLine),here));
 const read=a('context','Dennis’s read and promo context',()=>reportPages('Promo context',context.length?context:['No additional context yet.'],here));
 const body=[...entries.slice(-3).map(tagPromoLine),mood,...(entries.some(e=>e.swing)?[crowdTrace(entries,done?0:4)]:[])];
 if(done){
  const res=TP.result(st);
  if(!res){screen('Microphone result unavailable','The segment has not produced a result. Return to the match office to retry.',[back(()=>desk())]);return;}
  const result=[res.reaction,res.hook,res.tactic?.stake,res.reconciliation?.reason?'Dennis: '+res.reconciliation.reason:''].filter(Boolean);
  screen('The segment is over',[...body,...result].join('\n'),[a('ring','To the ring',()=>{TB.promoDone(s(),c.id,res);tagNight(c);}),history,read],{speechParts:[...parts,...result.map(text=>({text}))]});return;
 }
 const rows=segmentList(v.options||[],prefs),pages=Math.max(1,Math.ceil(rows.length/3)),i=Math.max(0,Math.min(page,pages-1));
 const options=rows.slice(i*3,i*3+3).map(o=>a(o.id,o.label,()=>{
  const before=st.log.length;
  if(TP.choose(st,o.id)===false){screen('Response unavailable','The choice was not applied.',[back(here)]);return;}
  TB.promoState(s(),c.id,st);tagPromo(c,st,before,0,prefs);
 },tagPromoHint(o)));
 if(pages>1)options.push(a('next','More responses',()=>tagPromo(c,st,entries.length,(i+1)%pages,prefs)));
 if(segmentFilterable(v.options||[]))options.push(a('filter','Narrow or sort choices',()=>tagPromoFilters(c,st,prefs,here)));
 options.push(history,read,a('skip','Stop and go to the ring',()=>confirm('Leave this segment?','The unfinished promo will be skipped. The booked match has not started.','Skip and go to the ring',()=>{TB.promoDone(s(),c.id,null);tagNight(c);},here)));
 screen(v.name||c.aName,[...body,v.help,context.slice(0,2).join(' '),pages>1?'Page '+(i+1)+' of '+pages+'.':''].filter(Boolean).join('\n'),options,{speechParts:parts.length?[...parts,{text:mood},{text:v.help||'Choose a response.'}]:null});
}
function tagPromoFilters(c,st,prefs,ret){
 const v=TP.view(st),cats=segmentCategories(v.options||[]),update=patch=>tagPromo(c,st,st.log.length,0,{...prefs,...patch});
 screen('Microphone choices','Filter by category or order by suitability. This does not change the segment.',[
  a('category','Choose category',()=>paged('Categories',[{id:'all',name:'All categories'},...cats],0,row=>update({cat:row.id==='all'?null:row.id}),ret,row=>row.name)),
  a('sort',prefs.sort==='fit'?'Order: best fit first. Use default order':'Order: default. Put best fit first',()=>update({sort:prefs.sort==='fit'?'default':'fit'})),back(ret)]);
}
// ---- The match ----
function tagStart(c){try{TB.start(s(),c.id);}catch(e){desk(e.message);return;}G.save();tagMatch('Bell time: '+c.aName+' versus '+c.bName+'.');}
function tagEntranceScreen(T,c){
 const story=entranceStory(T.M),scene=tagLiveScene(T,c);
 scene.picture=broadcastPicture?{tag:true,kind:'tagEntrance',caption:'The teams arrive',side:null}:null;
 const ret=()=>tagEntranceScreen(T,c);
 screen('The entrances',[T.sides.w.name+' versus '+T.sides.f.name+'.',...story].join('\n'),[
  a('bell','Go to ringside',()=>{tagBroadcastState(T).entranceSeen=true;tagSave(T);tagMatch('Bell time.');}),
  a('pause','Pause / help',()=>pause(ret))],{kicker:'LIVE FROM RINGSIDE · ENTRANCES',scene});
}
// The engine as saved; after a reload it is restored through the bookings, which own it.
function tagEngine(){const b=s()?.tagBookings;if(!b?.active)return null;try{if(typeof b.active.engine?.M?.r!=='function')TB.start(s(),b.active.cid);return b.active.engine||null;}catch(e){console.error(e);return null;}}
function tagSave(T){T.M.rState=T.M.r.getState();G.save();}
// Who is in the ring and who is waiting: spoken and shown every time.
function tagStatus(T){
 const v=TM.liveCondition(T),controls=TM.tagControls(T),progress=TM.layoutProgress(T),m=T.M;
 const words=t=>String(t||'').replaceAll(' → ',' to ').replaceAll(' · ','. ');
 const members=team=>team.name+': '+team.members.map(p=>p.name+', '+(p.legal?'legal wrestler':'on apron')+', stamina '+p.stamina+' percent'+(p.injured?', injured'+(p.injuryPart?' '+p.injuryPart:''):'')).join('; ')+'.';
 return [clockText(m,' of ')+'. '+liveRating(m)+'.',members(v.w),members(v.f),'Crowd '+Math.round(m.crowd)+' out of 100.', ...(ringsideCallsText(m,T.done)?[ringsideCallsText(m,T.done)+'.']:[]),words(v.controlText),words(v.pressureText),words(controls.tagStatus),words(progress.label),progress.objectiveDetail,words(v.callFeedback?.text)].filter(Boolean).join(' ');
}
function tagLayoutReview(T,ret){
 const progress=TM.layoutProgress(T);
 reportPages('Agreed tag layout',[progress.label,...progress.evidenceRows.map(r=>r.label+'. '+r.status+'. '+r.detail.replaceAll(' → ',' then ').replaceAll(' · ','. '))],ret);
}
function tagInterventions(T,ret){
 const v=TM.tagControls(T),ready=!tagBroadcastState(T).pending.length&&v.canSetInterventions;
 const here=()=>tagInterventions(T,ret);
 const settings=[
  {id:'auto',label:'Automatic tags',on:v.auto,apply:value=>{if(!TM.tagControls(T).canSetInterventions)return false;T.auto.w=value;return true;},hint:'Let the partners request their own exchanges.'},
  {id:'interference',label:'Ask before apron interference',on:v.askInterference,apply:value=>TM.setInterferenceChoice(T,value),hint:'Choose whether to intervene when a genuine opening occurs.'},
  {id:'rescue',label:'Ask before a partner save',on:v.askRescue,apply:value=>TM.setRescueChoice(T,value),hint:'Choose whether the partner breaks up a cover.'},
  ...(!['nodq','anywhere'].includes(T.M.o.stip)?[{id:'counter',label:'Ask before countering interference',on:v.askCounter,apply:value=>TM.setCounterChoice(T,value),hint:'Choose whether to allow interference or alert the referee.'}]:[])
 ];
 screen('Ringside preferences',settings.map(q=>q.label+': '+(q.on?'On':'Off')).join('\n')+(!ready?'\nSettings are locked until the current decision or action is complete.':''),[
  ...(ready?[a('edit','Change a preference',()=>paged('Ringside preferences',settings,0,row=>{
   if(tagBroadcastState(T).pending.length||!TM.tagControls(T).canSetInterventions||!row.apply(!row.on)){screen('Preference unavailable','Resolve the current action first.',[back(here)]);return;}
   tagSave(T);here();
  },here,row=>row.label+': '+(row.on?'On — turn off':'Off — turn on')+'. '+row.hint))]:[]),back(ret)]);
}
// Advice is read-only and rate limited; it never performs a tag or changes
// a booked outcome. Only the player's explicit selection makes a call.
function tagAdvice(T){
 const m=T.M,st=tagBroadcastState(T),v=TM.tagControls(T);
 if(st.pending.length||m.stage!=='live'||T.done||m.decision||T.intervention||m.t<45||m.len-m.t<=20||((st.adviceCount||0)>=4)||m.t-(st.adviceAt??-Infinity)<65)return null;
 const own=T.people[T.legal.w],mate=TM.partner(T,'w'),goal=TM.objectiveAdvice(T);
 const seen=st.adviceSeen||{};
 const propose=(id,title,body,actions)=>seen[id]!==undefined||!actions.length?null:{id,title,body,actions};
 const candidates=[];
 if(v.canTag&&!mate.injury&&mate.stamina>=35&&(own.injury||own.stamina<=35&&mate.stamina>=own.stamina+15))
  candidates.push(propose('fresh','A fresh partner may help',own.worker.short+' is '+(own.injury?'working hurt':'low on stamina')+'. '+mate.worker.short+' is available for a tag. The exchange still needs a legal opening.',['tag',...(TM.canCall(T,'slow')?['slow']:[])]));
 if(v.canTag&&goal?.tags.includes('w')&&!mate.injury&&mate.stamina>=35&&mate.stamina>=own.stamina-8&&TM.canApproach(T,'w'))
  candidates.push(propose('rotation','The layout calls for a rotation','A legal exchange may help the current objective. It does not guarantee objective credit.',['tag']));
 if(m.offScript&&TM.canCall(T,'sheet'))candidates.push(propose('layout','The team has gone off the layout',own.worker.short+' is calling the match differently. Ask for a witnessed return or trust their judgement.',['sheet']));
 if(m.calls>0&&(own.stamina<=35||own.injury)&&TM.canCall(T,'slow'))candidates.push(propose('pace','Protect their energy',own.worker.short+' is struggling. Slowing the pace may help.',['slow']));
 if(m.crowd<=35||m.crowdPeak-m.crowd>=12)candidates.push(propose('crowd','The crowd is cooling','Crowd reaction is '+Math.round(m.crowd)+' out of 100. Consider working the audience.',['crowd'].filter(id=>TM.canCall(T,id))));
 return candidates.find(Boolean)||null;
}
function tagAdviceScreen(T,q){
 const st=tagBroadcastState(T),v=TM.tagControls(T),ret=()=>tagMatch('',st.recent,true);
 const allowed=id=>id==='tag'?TM.tagControls(T).canTag:TM.canCall(T,id);
 const resume=id=>{
  if(id&&(!allowed(id)||!(id==='tag'?TM.requestTag(T,'w'):TM.call(T,id)))){tagMatch('That instruction is no longer available.',st.recent,true);return;}
  delete st.advicePending;tagSave(T);
  if(id)tagMatch(id==='tag'?'Tag requested — waiting for a legal opening.':'Instruction sent. '+(TM.liveCondition(T).callFeedback?.text||''),st.recent,true);
  else startTagBroadcast();
 };
 screen('Dennis: '+q.title,q.body+' Calls left '+T.M.calls+'.',[
  a('continue','Let them wrestle',()=>resume(null),'No instruction will be issued.'),
  ...q.actions.filter(allowed).map(id=>a(id,id==='tag'?'Call for a tag':X.CALLS[id].name,()=>resume(id),id==='tag'?v.from+' to '+v.to:X.CALLS[id].hint)),
  a('pause','Pause / help',()=>pause(()=>tagAdviceScreen(T,q)))],{kicker:'LIVE FROM RINGSIDE · DENNIS',portrait:T.people[T.legal.w].worker});
}
// A tag engine step produces a frame, not one line. Save the unspoken
// remainder so pausing or reloading cannot discard a multi-line frame.
function tagBroadcastState(T){
 return T.switchBroadcast??={pending:[],recent:[],cursor:{}};
}
function tagBroadcastBoundary(T){return !tagBroadcastState(T).pending.length&&(T.done||!!T.M.decision);}
function tagNextPresented(T){
 const state=tagBroadcastState(T);
 if(typeof betaDisplay!=='undefined'&&motionPicture())betaDisplay?.prepare(T,T.M,T,s().tagBookings.fixtures.find(x=>x.id===s().tagBookings.active.cid),s());
 const present=line=>{if(line&&typeof betaDisplay!=='undefined'&&motionPicture())betaDisplay?.record(T.M,T,line,T.lastFrame);return line;};
 for(let i=0;i<40;i++){
  if(state.pending.length)return present(state.pending.shift());
  if(T.done||T.M.decision)return null;
  const f=TM.next(T);if(!f)return null;
  const lines=f.lines||[],important=(f.events||[]).some(e=>['tag_contact','tag_refused','tag_cutoff','double_team','partner_save','tag_partner_save','tag_apron_interference'].includes(e.id));
  state.pending.push(...lines.filter(l=>important||T.M.decision||T.done||window.OfficeBoothSpeech.keepLine(broadcastLength,l,T.M,state.cursor)));
 }
 return present(state.pending.shift()||null);
}
function tagRememberLine(T,line){
 const state=tagBroadcastState(T);state.recent=[...state.recent,line].slice(-5);
}
function tagDisplay(lines){return lines.map(l=>(D.BOOTH?.[l.who]?.short?D.BOOTH[l.who].short+': ':'')+l.text).join('\n');}
function tagPictureFrame(T){
 const m=T.M,frame=T.lastFrame,e=(frame?.events||[]).find(q=>['double_team','partner_save','illegal_interference','legal_interference'].includes(q.id))||(frame?.events||[]).find(q=>['tag_contact','tag_refused','tag_cutoff'].includes(q.id));
 const name=id=>T.people[id]?.worker.name||'Wrestler',pic=(kind,caption,side=null)=>({tag:true,kind,caption,side});
 if(T.done){const win=T.final?.winnerSide;return pic('tagFinal',win?T.sides[win].name+' win':'Full time — no winner',win||null);}
 if(e&&['w','f'].includes(e.side)){
  if(e.id==='tag_contact'&&e.refereeSaw)return pic('tagExchange','Legal exchange: '+name(e.from)+' to '+name(e.to),e.side);
  if(e.id==='tag_refused')return pic('tagRefusal','Refused tag: '+name(e.from)+' and '+name(e.to),e.side);
  if(e.id==='tag_cutoff')return pic('tagCutoff','Tag cut off: '+name(e.from),e.side);
  if(e.id==='double_team')return pic('tagTandem','Double-team move: '+(e.move||'combination'),e.side);
  if(e.id==='partner_save')return pic('tagSave','Partner save by '+name(e.saver),e.side);
  if(['legal_interference','illegal_interference'].includes(e.id))return pic('tagInterference',(e.id==='legal_interference'?'Legal':'Illegal')+' interference by '+name(e.by),e.side);
 }
 return pic('tagRing',m.stage==='live'?'Legal: '+name(T.legal.w)+' versus '+name(T.legal.f):'Before the bell');
}
function tagLiveScene(T,c){
 const w=T.people[T.legal.w],f=T.people[T.legal.f],v=TM.liveCondition(T),progress=TM.layoutProgress(T);
 const teams=Object.fromEntries(['w','f'].map(side=>[side,{name:T.sides[side].name,members:T.sides[side].members.map(id=>({worker:T.people[id].worker,stamina:T.people[id].stamina,role:(id===T.legal[side]?'Legal wrestler':'On apron')+(T.people[id].injury?' — injured':'')}))}]));
 return {...matchScene(c,w.worker,f.worker,'ring',[clockText(T.M,' / '),liveRating(T.M),'Crowd '+Math.round(T.M.crowd)+' / 100',v.controlText,v.pressureText,progress.label,ringsideCallsText(T.M,T.done)].filter(Boolean)),teams,wSt:w.stamina,fSt:f.stamina,fact:'LIVE FROM RINGSIDE',picture:broadcastPicture?tagPictureFrame(T):null};
}
function tagFrames(T,max){
 const lines=[];
 for(let n=0;n<max&&!tagBroadcastBoundary(T);n++){
  const l=tagNextPresented(T);if(!l)break;tagRememberLine(T,l);lines.push(l);
 }
 tagSave(T);return lines;
}
function tagMatch(note='',commentary=[],played=false,page=0){
 const T=tagEngine();if(!T){if(s()?.tagBookings?.active){screen('Saved tag match unavailable','The unfinished match could not be restored. No match time passes. Retry or return to the main menu.',[a('retry','Retry',()=>tagMatch(note)),a('pause','Pause / help',()=>pause(()=>tagMatch(note)))]);return;}desk(note);return;}
 const c=s().tagBookings.fixtures.find(x=>x.id===s().tagBookings.active.cid),status=tagStatus(T),state=tagBroadcastState(T);
 if(!c){screen('Saved tag fixture unavailable','The match could not be linked to its booking. Your career is kept.',[a('pause','Pause / help',()=>pause(()=>tagMatch(note)))]);return;}
 if(!state.entranceSeen&&!T.done&&T.M.t===0&&!T.lastFrame&&entranceStory(T.M).length){tagEntranceScreen(T,c);return;}
 const recent=commentary.length?commentary:state.recent;
 const replay=()=>narrateMatch(boothSpeech.parts(recent,status));
 const replayOption=recent.length?[a('replay','Replay commentary',replay)]:[];
 const here=()=>tagMatch(note,recent,true,page),speech=played?null:commentary.length?boothSpeech.parts(commentary,[note,status].filter(Boolean).join(' ')):null;
 const shown=[note,tagDisplay(recent),status].filter(Boolean).join('\n\n');
 const opts={kicker:'LIVE FROM RINGSIDE',portrait:T.people[T.legal.w].worker,scene:tagLiveScene(T,c),speechParts:speech};
 const pauseChoice=a('pause','Pause / help',()=>pause(here));
 if(tagBroadcastBoundary(T)&&T.done){screen('The final bell',shown,[a('result','Review the result',()=>tagSettle(c)),...replayOption,pauseChoice],opts);return;}
 if(tagBroadcastBoundary(T)&&T.M.decision){
  const d=T.M.decision,pages=Math.max(1,Math.ceil(d.options.length/3)),i=Math.min(page,pages-1);
  screen(d.title,d.body+'\n'+shown+(pages>1?'\nPage '+(i+1)+' of '+pages+'.':''),[
   ...d.options.slice(i*3,i*3+3).map(o=>a(o.id,o.label,()=>{
    if(!TM.resolve(T,o.id)){tagMatch('That decision is no longer available.',recent,true);return;}
    tagSave(T);if(guided()&&V.getSettings().ttsEnabled)startTagBroadcast();else tagMatch('',tagFrames(T,1));
   },o.hint)),
   ...(pages>1?[a('next','More responses',()=>tagMatch(note,recent,true,(i+1)%pages))]:[]),...replayOption,pauseChoice],opts);return;
 }
 // Pending frame lines are delivered before offering a new engine action.
 const ready=!state.pending.length&&!T.done&&!T.M.decision;
 const controls=TM.tagControls(T),calls=ready?Object.keys(X.CALLS).filter(id=>TM.canCall(T,id)):[];
 const play=guided()&&V.getSettings().ttsEnabled;
 if(ready&&play&&state.advicePending){tagAdviceScreen(T,state.advicePending);return;}
 if(state.advicePending&&(!ready||!play)){delete state.advicePending;tagSave(T);}
 screen('At ringside · '+T.sides.w.name+' versus '+T.sides.f.name,shown,[
  ...(play?[a('broadcast','Continue live broadcast — '+broadcastName(),startTagBroadcast)]:[
   a('line','Read next commentary',()=>tagMatch('',tagFrames(T,1))),
   a('next','Continue — up to five commentary lines',()=>tagMatch('',tagFrames(T,5)))]),
  ...(ready&&controls.canTag?[a('tag','Call for a tag',()=>{if(TM.requestTag(T,'w')){tagSave(T);tagMatch('Tag requested. The legal wrestler must find an opening.');}else tagMatch('No tag can be made just now.');},controls.from+' to '+controls.to)]:[]),
  ...(ready&&controls.canHold?[a('hold','Hold in ring',()=>{if(TM.holdTag(T)){tagSave(T);tagMatch('Queued tag withdrawn. Automatic tags are off.');}else tagMatch('The exchange is already committed.');},'Withdraw the queued tag and switch off automatic tags.')]:[]),
  ...(calls.length?[a('calls','Give a ringside instruction',()=>paged('Ringside instructions',calls.map(id=>({id,name:X.CALLS[id].name,hint:X.CALLS[id].hint})),0,row=>{if(TM.call(T,row.id)){tagSave(T);tagMatch(TM.liveCondition(T).callFeedback?.text.replaceAll(' → ',' to ').replaceAll(' · ','. ')||row.name+'.');}else tagMatch('That instruction is no longer available.');},here,row=>row.name+'. '+row.hint))]:[]),
  ...(ready&&controls.canSetInterventions?[a('preferences','Ringside preferences',()=>tagInterventions(T,here))]:[]),
  a('layout','Review agreed layout',()=>tagLayoutReview(T,here)),
  a('status','Read match status',()=>narrateMatch([{text:status}])),...replayOption,pauseChoice],opts);
}
// One presented line per speech completion. Only the current career and
// engine may continue; an interrupted or failed voice never advances it.
function startTagBroadcast(){
 const T=tagEngine(),career=s();if(!T)return;
 const c=career.tagBookings.fixtures.find(x=>x.id===career.tagBookings.active.cid);if(!c)return;
 broadcastStopRequested=false;broadcastHeld.clear();
 const current=()=>s()===career&&career.tagBookings?.active?.engine===T;
 const finish=()=>{
  broadcastHeld.clear();if(!current())return;
  const resume=()=>tagMatch('',tagBroadcastState(T).recent,true);
  if(broadcastStopRequested)pause(resume);else resume();
 };
 const nextLine=()=>{
  if(!current())return;
  if(broadcastStopRequested||tagBroadcastBoundary(T)){finish();return;}
  const line=tagNextPresented(T);if(!line){tagSave(T);finish();return;}
  tagRememberLine(T,line);tagSave(T);
  screen('Live broadcast',tagDisplay(tagBroadcastState(T).recent),[a('pause','Pause / help',requestBroadcastPause)],{
   kicker:'LIVE FROM RINGSIDE',portrait:T.people[T.legal.w].worker,scene:tagLiveScene(T,c),speechParts:boothSpeech.parts([line]),
   onSpeechComplete:result=>{
    if(!current())return;
    if(broadcastStopRequested){finish();return;}
    if(result?.reason!=='end'){finish();showNotice('Speech stopped. Replay commentary or continue.');return;}
    if(tagBroadcastBoundary(T)){finish();return;}
    const q=tagAdvice(T);
    if(q){const st=tagBroadcastState(T);st.adviceSeen??={};st.adviceSeen[q.id]=T.M.t;st.adviceCount=(st.adviceCount||0)+1;st.adviceAt=T.M.t;st.advicePending=q;tagSave(T);broadcastHeld.clear();tagAdviceScreen(T,q);return;}
    nextLine();
   }
  });
 };
 nextLine();
}
// Completed scenes need an explicit acknowledgement; an unplayed scene
// must be resolved before the next match or week in either management mode.
function pendingTagAfter(){
 if(!TAGS||!TA||!s())return null;
 const marked=s().switchTagAfter;
 const exists=id=>s().tagBookings?.fixtures.some(c=>c.id===id&&c.status==='complete');
 if(marked&&exists(marked.id))return marked.id;
 return TA.waiting(s())[0]?.id||null;
}
function resumeTagAfter(){
 const id=pendingTagAfter();if(!id)return false;
 tagAfter(id);return true;
}
function tagSettle(c){
 let out;try{out=G.atomicSettlement(()=>{
  const result=TB.settle(s(),c.id);if(TA&&!result.already)s().switchTagAfter={id:c.id,review:true};G.save();return result;
 });}catch(e){screen('Result not recorded',e.message+' Your match is saved; try again.',[a('retry','Try again',()=>tagSettle(c)),back(()=>desk())]);return;}
 betaDisplay?.reset();
 if(out.already){desk();return;}
 reportHubMatch(s().history.find(x=>x.cid===c.id));
 if(TA){tagAfterReview(c.id);return;}
 const r=out.result,line=(r.winner?(r.winner===r.a?r.aName:r.bName)+' win by '+r.finish:'No contest')+'. '+ratingText(r.stars)+'. '+money(r.purse)+' for the team.';
 screen('Full time',line+'\n'+(out.consequences||[]).map(x=>x.text).join('\n'),[a('office','Back to the office',()=>desk())]);
}
function tagAfterReview(id){
 const h=s().history.find(x=>x.cid===id),r=s().tagBookings?.results?.find(x=>x.id===id)||s().tagCircuit?.results.find(x=>x.id===id);
 const c=s().tagBookings.fixtures.find(x=>x.id===id);
 if(!r||!c){screen('Match result unavailable','The saved result could not be located.',[back(()=>mainMenu())]);return;}
 const line=(r.winner?(r.winner===r.a?r.aName:r.bName)+' won by '+String(r.finish||'').replaceAll('_',' '):'No contest')+'. '+ratingText(r.stars)+'. '+money(r.purse)+' for the team.';
 const ret=()=>tagAfterReview(id);
 const effects=[...new Set([...(h?.consequences||[]),...(r.analysis?.career?.consequences||[])].map(x=>typeof x==='string'?x:x.text).filter(Boolean))];
 screen('Full time',line+'\n'+effects.join('\n'),[
  a('after','Continue to After the Bell',()=>{s().switchTagAfter={id,review:false};G.save();tagAfter(id);}),
  ...(h?[a('report','Review match report',()=>matchReport(h,ret))]:[])],{kicker:'AFTER THE BELL'});
}
// Speaker attribution comes from the witnessed cue, not the current legal
// wrestler or the first team member. Stage directions remain narration.
function tagAfterSpeech(v,from=0){
 return v.log.slice(from).map((line,i)=>{
  const cue=v.cues.find(q=>q.index===from+i&&q.speaker),name=cue?tagName(cue.speaker):null;
  return {text:name?name+': '+line.replace(/^[^:]+:\s*(?=[“"])/,''):line};
 });
}
function tagAfterComplete(id,next){
 const v=TA.view(s(),id);if(v?.stage!=='done'){tagAfter(id);return;}
 if(s().switchTagAfter?.id===id){delete s().switchTagAfter;G.save();}
 if(next){if(s().card.length||tagPending().length)prepare();else endWeek();}else desk();
}
function tagAfter(id,page=0,from=null,priorEffects=0){
 if(s().switchTagAfter?.id===id&&s().switchTagAfter.review){tagAfterReview(id);return;}
 let v;
 try{
  const st=TA.begin(s(),id);v=st&&TA.view(s(),id);
  if(v&&s().switchTagAfter?.id!==id){s().switchTagAfter={id,review:false};G.save();}
 }catch(e){console.error(e);screen('After the Bell unavailable','The match is saved. Retry the post-match scene.',[a('retry','Retry',()=>tagAfter(id)),a('pause','Pause / help',()=>pause(()=>tagAfter(id)))]);return;}
 if(!v){screen('After the Bell unavailable','No post-match scene could be recovered. Your career is saved.',[back(()=>mainMenu())]);return;}
 const here=()=>tagAfter(id,page,v.log.length,v.cons.length),done=v.stage==='done';
 const effects=v.cons.map(x=>x.text),fresh=from===null?v.log.length>3?v.log.length-3:0:from;
 const parts=[...tagAfterSpeech(v,fresh),...effects.slice(from===null?Math.max(0,effects.length-3):priorEffects).map(text=>({text})),...(v.ask?[{text:v.ask}]:[])];
 const history=a('history','Review scene and conversation',()=>reportPages('After the Bell transcript',tagAfterSpeech(v).map(x=>x.text),here));
 const consequences=a('effects','Review consequences',()=>reportPages('After the Bell consequences',effects.length?effects:['No recorded changes yet.'],here));
 const h=s().history.find(x=>x.cid===id),report=h?[a('report','Review match result',()=>matchReport(h,here))]:[];
 const body=[...v.log.slice(-3),...effects.slice(-3),v.ask].filter(Boolean).join('\n');
 const opts={kicker:'AFTER THE BELL',portrait:v.cast.talker?G.W(v.cast.talker):null,speechParts:parts.length?parts:null};
 if(done){
  screen('After the Bell — complete',body,[a('next',s().card.length||tagPending().length?'Prepare next match':'Finish the week',()=>tagAfterComplete(id,true)),a('office','Back to the office',()=>tagAfterComplete(id,false)),history,consequences,...report],opts);return;
 }
 const rows=v.options||[],pages=Math.max(1,Math.ceil(rows.length/3)),i=Math.min(Math.max(0,page),pages-1);
 const choose=o=>{
  try{
   const current=TA.view(s(),id);
   if(!current||current.stage!==v.stage||current.log.length!==v.log.length||!current.options.some(x=>x.id===o.id)||!TA.choose(s(),id,o.id))throw Error('Choice unavailable');
   tagAfter(id,0,v.log.length,v.cons.length);
  }catch(e){console.error(e);screen('Post-match response unavailable','Retry without repeating the previous action.',[back(()=>tagAfter(id))]);}
 };
 const title=({choose:'The bell has gone',postAngle:'Who gets the microphone?',mic:'On the microphone',follow:'The argument is not over',reply:'Respond to your partner',refusal:'The refused tag'})[v.stage]||v.title;
 screen(title,body+(pages>1?'\nPage '+(i+1)+' of '+pages+'.':''),[
  ...rows.slice(i*3,i*3+3).map(o=>a(o.id,o.label,()=>choose(o),[o.hint,effectText(o.tags||[])].filter(Boolean).join(' '))),
  ...(pages>1?[a('more','More responses',()=>tagAfter(id,(i+1)%pages,v.log.length,v.cons.length))]:[]),
  history,consequences,...report],opts);
}
const duringNarration=(handler)=>e=>{
 const lock=narrationLock,k=e.code==='NumpadEnter'?'Enter':e.code;
 if(lock&&['Space','Enter'].includes(k)){
  e.preventDefault();
  if(e.type==='keydown'&&!e.repeat)lock.held.add(k);
  if(e.type==='keyup'&&lock.held.delete(k)){
   if(lock.continuous&&k==='Enter')requestBroadcastPause();
   else if(lock.skippable){stopNarration();input.cancel();if(scan.getState().id!==null)scan.announceCurrent();}
  }
  return;
 }
 handler(e);
};
const nativePauseHeld=new Set();
function nativeKey(e){
 const k=e.code==='NumpadEnter'?'Enter':e.code;
 if(!['Space','Enter'].includes(k))return;
 if(e.type==='keyup'){
  if(nativePauseHeld.delete(k))e.preventDefault();
  return;
 }
 if(nativePauseHeld.has(k)||(e.repeat&&e.target?.closest?.('#choices button'))){e.preventDefault();return;}
 if(narrationLock?.continuous&&e.target?.closest?.('#choices button[data-choice=pause]')){
  e.preventDefault();nativePauseHeld.add(k);requestBroadcastPause();
 }
}
if(keyboardNavigation){
 document.addEventListener('keydown',nativeKey);document.addEventListener('keyup',nativeKey);
 window.addEventListener('blur',()=>nativePauseHeld.clear());
}else{
 document.addEventListener('keydown',duringNarration(input.down));document.addEventListener('keyup',duringNarration(input.up));
}document.addEventListener('narbe-input-cancelled',()=>{input.cancel();if(narrationLock){narrationLock.held.clear();scan.setSuspended(true);}});window.addEventListener('blur',()=>{broadcastHeld.clear();boothSpeech.cancel();V.cancel();input.cancel({resetGuard:true});});document.addEventListener('visibilitychange',()=>{if(document.hidden){broadcastHeld.clear();boothSpeech.cancel();V.cancel();input.cancel({resetGuard:true});}});window.addEventListener('pagehide',e=>{broadcastHeld.clear();boothSpeech.cancel();input.cancel({resetGuard:true});V.cancel();if(!e.persisted)scan.dispose();});
mainMenu();
})();
