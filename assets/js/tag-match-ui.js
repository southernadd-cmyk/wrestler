/* First playable tag broadcast. All four actors keep their identity while the
   production rig animates the legal pair from typed graph receipts. */
(function(root){'use strict';
 // Off unless a build opts in (window.OfficeFeatures.tagTeams). Every career hook
 // reaches these modules through optional calls, so an unregistered module is inert.
 if(!root.OfficeFeatures?.tagTeams)return;
 const B=root.OfficeTagBookings,E=root.OfficeTagMatch,G=root.OfficeGame,D=root.OfficeData;
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const period=n=>'S'+(Math.floor((n-1)/16)+1)+' W'+((n-1)%16+1);
 const money=n=>'£'+n;
 const $=id=>document.getElementById(id);
 const corner={w:{ring:[115,186],apron:[96,195],inside:[170,156]},f:{ring:[357,88],apron:[377,82],inside:[302,140]}};
 let session=null;
 function bookingPanel(s,id){
  const fixtures=(s.tagBookings?.fixtures||[]).filter(c=>c.a===id&&c.status==='signed');
  const offers=B.offers(s,id);
  const signed=fixtures.map(c=>'<article class="tt-date"><b>'+esc(c.aName)+' v '+esc(c.bName)+'</b><span>'+esc(D.PROMOS.find(p=>p.id===c.pid)?.name)+' · '+period(c.week)+' · '+c.minutes+' min · '+money(c.purse)+' for the team</span><span>Booked finish: '+(c.winner===c.a?'clean win':'clean defeat')+(c.title?' · Tag title match':'')+'</span><div class="tt-actions">'+(c.week===(s.season-1)*16+s.week?'<button class="btn go" data-go="tagmatch" data-id="'+esc(c.id)+'">'+(s.tagBookings.active?.cid===c.id?'Resume tag match':'Play tag match')+'</button>':'<span>Signed for next week</span>')+(!s.tagBookings.active||s.tagBookings.active.cid!==c.id?'<button class="btn" data-tag-cancel="'+esc(c.id)+'">Withdraw (−6 trust)</button>':'')+'</div></article>').join('');
  return '<section class="tt-dates"><h4>Tag bookings</h4>'+signed+(offers.length?offers.map(o=>'<article class="tt-date"><b>'+esc(D.PROMOS.find(p=>p.id===o.pid).name)+' · '+period(o.week)+'</b><span>v '+esc(o.bName)+' · '+o.minutes+' min · '+money(o.purse)+' for the team</span><span>Booked finish: '+(o.winner===o.a?'clean win':'clean defeat')+(o.title?' · Tag title match':'')+'</span><button class="btn" data-tag-book="'+esc(o.key)+'">Accept tag booking</button></article>').join(''):!fixtures.length?'<p class="tt-read">No tag date available next week. Both partners need to be fit and free; rival teams must be free too.</p>':'')+'</section>';
 }
 function dispose(){
  if(!session)return;
  cancelAnimationFrame(session.raf);clearTimeout(session.timer);session.audio?.run(false);session.audio?.reset();session=null;
 }
 function save(){
  if(!session)return;
  session.T.M.rState=session.T.M.r.getState();
  const ok=G.save();if($('tag-save'))$('tag-save').textContent=ok?'Progress saved':'Save failed — keep this page open and export your career.';
 }
 function mount(id){
  dispose();let T;
  if(G.pending().length&&!G.S.tagBookings?.active){$('view').innerHTML='<div class="screen s-full"><section class="win"><h2>Before match night</h2><p>Reply to the outstanding inbox decisions before starting your tag match.</p><button class="btn go" data-go="inbox">Review inbox</button></section></div>';return;}
  try{T=B.start(G.S,id);}catch(error){$('view').innerHTML='<div class="screen s-full"><section class="win"><h2>Tag booking unavailable</h2><p>'+esc(error.message)+'</p><button class="btn" data-go="tagteams">Back to tag teams</button></section></div>';return;}
  const c=G.S.tagBookings.fixtures.find(c=>c.id===id);
  $('view').innerHTML='<div class="screen s-full tag-broadcast"><section class="win"><h2 class="tbar">'+esc(T.M.p.name)+' · '+esc(c.aName)+' v '+esc(c.bName)+'</h2>'+
   '<div class="tag-desk"><div class="tag-television"><div class="tag-score"><b id="tag-clock">00:00</b><span id="tag-phase">'+(T.M.t?'Saved match':'Ready for the bell')+'</span><b id="tag-crowd">Crowd '+T.M.crowd+'</b></div><canvas id="arena" width="960" height="544" role="img" aria-label="Four wrestlers and a referee; legal partners wrestle while teammates wait on their tag corners"></canvas>'+
   '<div class="tag-callbar"><button class="btn go" id="tag-now">Call for a tag</button><label><input type="checkbox" id="tag-auto" '+(T.auto.w?'checked':'')+'> Let partners call tags</label><span id="tag-request" role="status"></span></div><div class="tag-callbar">'+['slow','pickup','crowd','home'].map(id=>'<button class="btn sm" data-tag-call="'+id+'">'+esc(root.OfficeMatch.CALLS[id].name)+'</button>').join('')+'</div>'+
   '<div class="tag-transport"><button class="btn" id="tag-pause" disabled>Pause</button><label>Speed <select id="tag-speed"><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select></label><button class="btn" id="tag-skip" disabled>Skip entrances</button><button class="btn" id="tag-end" disabled>To the end</button><button class="btn" id="tag-sound" aria-pressed="false">Sound: off</button></div>'+
   '<div class="tag-start" id="tag-start"><p>'+ (T.M.t?'Resume the saved match.':'Standard tag rules. Only the legal pair can score the fall.')+'</p><button class="btn go" data-tag-start="sound">'+(T.M.t?'Resume':'Start')+' with sound</button><button class="btn" data-tag-start="silent">Play silently</button></div><div class="tag-caption" id="tag-caption" aria-live="polite"></div></div>'+
   '<aside class="tag-comms"><div class="tag-roster" id="tag-roster"></div><section id="tag-decision" role="region" aria-live="polite"></section><div id="tag-result" hidden></div><details class="tag-commentary" open><summary>Commentary</summary><ol id="tag-log"></ol></details></aside></div>'+
   '<p class="tt-read tag-note">Playable tag preview: legal tags, apron recovery and four individual condition records. Tandem moves, partner saves, team promos and post-match scenes are still to come. <span id="tag-save" role="status">Progress saved</span><span id="sfxState" role="status"></span></p><button class="btn" data-go="tagteams">Back to tag teams (match saved)</button></section></div>';
  const rig=root.OfficeRingLabRender(false,e=>{throw e;},true);rig.scene(T.M);
  session={id,T,rig,canvas:$('arena'),ctx:$('arena').getContext('2d'),actors:{},displayLegal:{...T.legal},queue:[],clip:null,previous:null,
   started:false,paused:true,speed:1,seek:false,raf:0,timer:0,last:0,elapsed:0,settled:false,audio:root.OfficeRingLabAudio(()=>T.M)};
  for(const [wid,p] of Object.entries(T.people)){
   const look=root.OfficeRingLabShared.wrestlerLook(p.worker,p.side,G.S),xy=wid===T.legal[p.side]?(p.side==='w'?[205,146]:[273,146]):corner[p.side].apron;
   session.actors[wid]={id:wid,side:p.side,look,pose:rig.presentationFrame(...xy,'stand',p.side==='w'?1:-1,0,0,null,look.physique?.stature).r};
   loadPortrait(session,session.actors[wid]);
  }
  $('tag-pause').onclick=()=>{session.paused=!session.paused;session.audio.run(!session.paused);session.last=0;controls();drawOnce();if(!session.paused)wake();save();};
  $('tag-speed').onchange=e=>{session.speed=Number(e.target.value);};
  $('tag-auto').onchange=e=>{T.auto.w=e.target.checked;save();};
  $('tag-now').onclick=()=>{if(E.requestTag(T)){$('tag-request').textContent='Tag requested — looking for a safe opening.';save();}controls();};
  $('tag-skip').onclick=()=>{if(session.clip?.kind==='entrance'){session.elapsed=session.clip.duration;wake();}};
  $('tag-end').onclick=()=>{session.seek=true;session.paused=false;session.audio.run(false);session.last=0;wake();};
  $('tag-sound').onclick=async()=>{const a=session.audio;a.enable(!a.enabled);if(a.enabled)await a.unlock();a.run(!session.paused);$('tag-sound').textContent=a.enabled?'Sound: on':'Sound: off';$('tag-sound').setAttribute('aria-pressed',String(a.enabled));};
  for(const b of document.querySelectorAll('[data-tag-start]'))b.onclick=async()=>{
   const s=session;if(s.started)return;s.started=true;s.paused=false;$('tag-start').hidden=true;
   if(b.dataset.tagStart==='sound'){s.audio.enable(true);await s.audio.unlock();if(session!==s)return;}
   s.audio.prepareThemes(T.M.w,T.M.f);s.audio.run(true);$('tag-sound').textContent=s.audio.enabled?'Sound: on':'Sound: off';$('tag-sound').setAttribute('aria-pressed',String(s.audio.enabled));
   if(T.done)return complete();controls();wake();
  };
  for(const b of document.querySelectorAll('[data-tag-call]'))b.onclick=()=>{E.call(T,b.dataset.tagCall);save();controls();};
  renderLog();controls();drawOnce();
 }
 async function loadPortrait(s,a){
  const path=a.look.portraitPath;if(!path)return;
  try{
   const img=new Image();img.src=path;await img.decode();if(session!==s)return;
   const sample=root.OfficeRingPortraitSample.samplePortrait(img,path);
   // Same order as BETA-VISION live: complexion, then head, then the rear head and
   // hair derived from the displayed portrait.
   if(sample.skin)a.look.skin=sample.skin;
   if(sample.head){a.look.portraitHead=s.rig.makePortraitHead(sample.head);a.look.rearProfile=s.rig.portraitRearProfile?.(sample.head,a.look,sample.hair)??a.look.rearProfile;}
   root.OfficeRingLabShared.applyPortraitCloth(a.look,sample.cloth);
   drawOnce();
  }catch(_){}
 }
 function controls(){
  const s=session;if(!s||!$('tag-roster'))return;const T=s.T;
  $('tag-clock').textContent=root.OfficeMatch.fmt(T.M.t);
  $('tag-crowd').textContent='Crowd '+Math.round(T.M.crowd);
  $('tag-pause').disabled=!s.started||s.settled;$('tag-pause').textContent=s.paused?'Resume':'Pause';
  $('tag-end').disabled=!s.started||s.settled||!!T.M.decision;
  $('tag-skip').disabled=s.clip?.kind!=='entrance';
  $('tag-now').disabled=!s.started||T.done||!!T.M.decision||!!T.requests.w||T.approach?.side==='w';
  if(!T.requests.w&&T.approach?.side!=='w')$('tag-request').textContent='';
  for(const b of document.querySelectorAll('[data-tag-call]'))b.disabled=!s.started||!root.OfficeMatch.canCall(T.M,b.dataset.tagCall)||T.done;
  $('tag-roster').innerHTML=['w','f'].map(side=>'<section><h3>'+esc(T.sides[side].name)+'</h3>'+T.sides[side].members.map(id=>{const p=T.people[id],active=s.displayLegal[side]===id;return '<div class="tag-worker '+(active?'legal':'')+'">'+root.OfficePortraits.avatar({key:'wrestler:'+id,type:'wrestler',name:p.worker.name},null,'portrait')+'<div><b>'+esc(p.worker.short)+'</b><small>'+(active?'Legal':'On apron')+(p.injury?' · Injured':'')+' · Stamina '+Math.round(p.stamina)+'</small><meter min="0" max="100" value="'+p.stamina+'" aria-label="'+esc(p.worker.name)+' stamina"></meter></div></div>';}).join('')+'</section>').join('');
 }
 function renderLog(){
  if(!session)return;const el=$('tag-log');el.innerHTML=session.T.log.slice(-100).map(l=>'<li><time>'+esc(l.t)+'</time> '+esc(l.text)+'</li>').join('');el.scrollTop=el.scrollHeight;
 }
 function decision(){
  const s=session,d=s.T.M.decision;if(!d)return;
  s.paused=true;s.seek=false;s.audio.run(false);controls();
  $('tag-decision').innerHTML='<h3>'+esc(d.title)+'</h3><p>'+esc(d.body)+'</p>'+d.options.map(o=>'<button class="btn tag-option" data-tag-choice="'+esc(o.id)+'"><b>'+esc(o.label)+'</b><small>'+esc(o.hint)+'</small></button>').join('');
  for(const b of document.querySelectorAll('[data-tag-choice]'))b.onclick=()=>{E.resolve(s.T,b.dataset.tagChoice);$('tag-decision').replaceChildren();s.paused=false;s.last=0;s.audio.run(true);save();wake();};
  document.querySelector('[data-tag-choice]')?.focus({preventScroll:true});
 }
 function unitFor(s,e){
  if(e.graph){
   const n=root.OfficeMatch.GRAPH.A[e.id];if(!n)return null;
   const lead=['w','f'].includes(e.preControl)?e.preControl:e.control==='f'?'f':'w';
   const ids={a:e.participants[lead],d:e.participants[lead==='w'?'f':'w']},anim=s.rig.build(s.previous,n,lead);if(!anim)return null;
   const prev={a:s.actors[ids.a].pose,d:s.actors[ids.d].pose,contact:'',strength:0};
   s.rig.handoverStart(anim,prev,false);s.rig.outsideChoreo(anim,e,lead);s.rig.topChoreo(anim,e,lead);
   anim.statures={a:s.actors[ids.a].look.physique?.stature,d:s.actors[ids.d].look.physique?.stature};
   anim.impacts=s.rig.impactCues(anim,n,e);s.previous=n;
   return {kind:'graph',event:e,anim,ids,duration:anim.duration};
  }
  if(e.id==='tag_approach'||e.id==='tag_contact')return {kind:e.id,event:e,duration:e.id==='tag_contact'?1700:1400,from:copyPoses(s)};
  return null;
 }
 function copyPoses(s){return Object.fromEntries(Object.entries(s.actors).map(([id,a])=>[id,JSON.parse(JSON.stringify(a.pose))]));}
 function nextUnit(){
  const s=session;if(!s||s.paused)return false;
  while(s.queue.length){const item=s.queue.shift(),unit=item.kind==='event'?unitFor(s,item.event):item;if(unit){s.clip=unit;s.elapsed=0;controls();return true;}}
  s.displayLegal={...s.T.legal};controls();
  if(s.T.done){complete();return false;}
  if(s.T.M.decision){decision();return false;}
  const f=E.next(s.T);if(!f)return false;save();renderLog();
  const text=f.lines.at(-1)?.text||'';$('tag-caption').textContent=text;
  $('tag-phase').textContent=f.kind==='entrance'?'Team entrances':f.kind==='tag_approach'?'Looking for the tag':f.kind==='tag_contact'?'A legal tag':root.OfficeMatch.phaseName(s.T.M);
  if(f.kind==='entrance')s.queue.push({kind:'entrance',duration:4400,from:copyPoses(s)});
  else for(const event of f.events)s.queue.push({kind:'event',event});
  if(f.kind==='finish')s.queue.push(finishUnit(s));
  if(!s.queue.length)s.queue.push({kind:'hold',duration:Math.max(350,Math.min(1700,f.lines.length*400))});
  return nextUnit();
 }
 function finishUnit(s){
  const r=s.T.final,side=r.winnerSide;if(!side||r.finish!=='pinfall')return {kind:'result',duration:1600};
  const ids={a:r.scorer,d:r.loser},a=s.actors[ids.a].pose,d=s.actors[ids.d].pose;
  const seq=[{t:0,a:{...a},d:{...d},contact:'',stage:'Finish'},...s.rig.pinFrames(a,d,'hold')];
  return {kind:'finish_pin',ids,duration:2600,anim:{seq,desc:{clip:'pin',duration:2600},duration:2600,statures:{a:s.actors[ids.a].look.physique?.stature,d:s.actors[ids.d].look.physique?.stature}}};
 }
 // The same consequence lines a singles result reports, read back from the history
 // entry after a reload so the box never invents or drops one.
 function consequences(settled){
  const lines=settled.consequences||G.S.history.find(h=>h.cid===settled.result?.id)?.notes?.map(text=>({text,tone:0}))||[];
  return lines.length?'<ul class="tag-consequences">'+lines.map(l=>'<li class="'+(l.tone>0?'up':l.tone<0?'down':'')+'">'+esc(l.text)+'</li>').join('')+'</ul>':'';
 }
 function complete(){
  const s=session;if(!s||s.settled)return;
  try{const settled=G.atomicSettlement(()=>B.settle(G.S,s.id));s.settled=true;s.paused=true;s.clip=null;s.audio.bell(true);if(s.T.final.winnerSide)s.audio.victory(s.T.final.winnerSide);
   const r=settled.result;$('tag-result').hidden=false;$('tag-result').innerHTML='<h3>Full time · '+r.stars+' stars</h3><p>'+esc(r.winner?(r.winner===r.a?r.aName:r.bName)+' win by '+r.finish:'No contest')+(r.titleChanged?' · New tag champions':'')+'.</p><p>Team purse paid: <b>'+money(r.purse)+'</b></p>'+consequences(settled)+'<button class="btn go" data-go="tagteams">Return to tag teams</button><button class="btn" data-go="tagpyramid" data-id="'+r.pid+'">View tag pyramid</button>';
   $('tag-save').textContent=G.saveStatus().ok?'Result saved':'Save failed — export your career before closing this page.';
   $('tag-phase').textContent='Full time';$('tag-decision').replaceChildren();root.OfficeUI.refreshChrome();controls();drawOnce();
  }catch(error){s.paused=true;$('tag-decision').innerHTML='<p role="alert">'+esc(error.message)+' The result has not been paid. Return to the tag screen and resume to retry.</p>';controls();}
 }
 function pose(s,id,xy,name='stand',face=null,step=0){const a=s.actors[id];return s.rig.presentationFrame(...xy,name,face??(a.side==='w'?1:-1),step,0,null,a.look.physique?.stature);}
 const blend=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 const xy=r=>[240+r.x,146+r.y];
 function drawOnce(){
  const s=session;if(!s||!s.canvas.isConnected)return;
  const r=s.rig,c=s.clip,t=c?Math.min(1,s.elapsed/c.duration):1,poses={};
  for(const [id,a] of Object.entries(s.actors))poses[id]=r.skeleton(a.pose);
  let resolved=null,pin=null;
  if(c?.anim){const f=r.at(c.anim,r.hitStopTime(c.anim,t));resolved=r.resolveFrame(f,c.anim.desc.clip);poses[c.ids.a]=resolved.a;poses[c.ids.d]=resolved.d;
   if(c.kind==='finish_pin')pin={victim:resolved.d,count:Math.max(1,Math.min(3,Math.floor(t*4))),slap:(t*4)%1};
   else if(c.anim.officiating?.kind==='pin'&&t>.35&&t<.73)pin={victim:resolved.d,count:t>.54?2:1,slap:(t*6)%1};
  }
  if(c?.kind==='entrance'){
   const stage=t<.5?'f':'w',local=t<.5?t*2:(t-.5)*2;
   if(s.entranceSide!==stage){s.entranceSide=stage;s.audio.entrance(stage,2200);}
   for(const side of ['f','w'])for(const [i,id] of s.T.sides[side].members.entries()){
    const end=id===s.T.legal[side]?(side==='w'?[205,146]:[273,146]):corner[side].apron;
    const u=side==='f'?Math.min(1,t*2):Math.max(0,(t-.5)*2),pt=blend([240+i*12,30],end,u);
    poses[id]=pose(s,id,pt,u<1?'run':'stand',side==='w'?1:-1,Math.sin(u*18));
   }
   if(t>=1){s.audio.endEntrance();s.audio.bell(false);}
  }
  if(c?.kind==='tag_approach'||c?.kind==='tag_contact'){
   const e=c.event,home=corner[e.side],out=e.from,inc=e.to,face=e.side==='w'?-1:1,u=t*t*(3-2*t);
   if(c.kind==='tag_approach'){
    poses[out]=pose(s,out,blend(xy(c.from[out]),home.ring,u),t<1?'run':'offer',face,Math.sin(t*14));
    poses[inc]=pose(s,inc,home.apron,'offer',-face);
   }else{
    const contact=t<.58,leaving=Math.max(0,(t-.58)/.42);
    poses[out]=pose(s,out,contact?home.ring:blend(home.ring,home.apron,leaving),contact?'offer':'stand',face);
    poses[inc]=pose(s,inc,contact?home.apron:blend(home.apron,home.inside,leaving),contact?'offer':'run',-face,Math.sin(leaving*12));
    if(contact&&t>.16){
     // Meet both extended hands at the same contact point. No springy
     // distance correction is carried into the incoming wrestler's path.
     const a=poses[out],b=poses[inc],ah=a.arms[1][2],bh=b.arms[1][2],dx=(bh.x-ah.x)/2,dy=(bh.y-ah.y)/2;
     const reach=Math.max(0,Math.min(1,(t-.16)/.12,(.58-t)/.1));
     a.r.x+=dx*reach;a.r.y+=dy*reach;b.r.x-=dx*reach;b.r.y-=dy*reach;poses[out]=r.skeleton(a.r);poses[inc]=r.skeleton(b.r);
    }
   }
  }
  const ctx=s.ctx;ctx.setTransform(2,0,0,2,0,0);r.backdrop(performance.now());
  const list=Object.entries(poses).map(([id,p])=>({id,p})).sort((a,b)=>a.p.ground.y-b.p.ground.y);
  const apron=id=>!s.displayLegal||![s.displayLegal.w,s.displayLegal.f].includes(id);
  for(const {id,p} of list.filter(q=>!apron(q.id))){const a=s.actors[id];r.wrestler(p,a.side,a.look);}
  const ref=pin?r.refereeSignalPose({x:pin.victim.shoulder.x+25,y:pin.victim.ground.y+12,kind:'pin',check:true,count:pin.count,slap:pin.slap}):r.presentationFrame(c?.kind?.startsWith('tag_')?240:254,174,'stand',1);
  r.referee(ref);r.frontRopes();
  for(const {id,p} of list.filter(q=>apron(q.id))){const a=s.actors[id];r.wrestler(p,a.side,a.look);}
  for(const [id,p] of Object.entries(poses))s.actors[id].pose=p.r;
 }
 function wake(){if(session&&!session.raf&&!document.hidden)session.raf=requestAnimationFrame(tick);}
 function tick(now){
  const s=session;if(!s)return;s.raf=0;
  if(document.hidden||s.paused){s.last=0;drawOnce();return;}
  if(s.seek){
   s.clip=null;s.queue=[];const until=performance.now()+12;let n=0;
   while(!s.T.done&&!s.T.M.decision&&performance.now()<until&&n++<35)E.next(s.T);
   save();renderLog();s.displayLegal={...s.T.legal};controls();
   if(s.T.M.decision){decision();drawOnce();return;}
   if(s.T.done){s.seek=false;complete();return;}
   wake();return;
  }
  if(!s.clip&&!nextUnit())return;
  s.elapsed+=Math.min(80,s.last?now-s.last:16)*s.speed;s.last=now;drawOnce();
  if(s.clip&&s.elapsed>=s.clip.duration){s.clip=null;s.last=0;}
  wake();
 }
 function fixtures(s,future=false){
  const now=(s.season-1)*16+s.week,rows=(s.tagBookings?.fixtures||[]).filter(c=>c.status==='signed'&&(future?c.week>now:c.week===now));
  return rows.length?'<section class="tt-dates"><h3>Signed tag matches</h3>'+rows.map(c=>'<article class="tt-date"><b>'+esc(c.aName)+' v '+esc(c.bName)+'</b><span>'+period(c.week)+' · '+esc(D.PROMOS.find(p=>p.id===c.pid).name)+' · '+money(c.purse)+' for the team</span><button class="btn" data-go="tagteams">Review tag booking</button></article>').join('')+'</section>':'';
 }
 function results(s){
  const rows=B.results(s);if(!rows.length)return '';
  return '<section class="tt-tag-results"><h3 class="section-h">Tag results</h3>'+rows.map(r=>'<details class="tt-date"><summary><b>'+esc(r.aName)+' v '+esc(r.bName)+'</b> · '+period(r.week)+' · '+r.stars+' stars</summary><p>'+esc(r.winner?(r.winner===r.a?r.aName:r.bName)+' won by '+r.finish:'No contest')+' · '+esc(D.PROMOS.find(p=>p.id===r.pid).name)+' · Team purse '+money(r.purse)+(r.titleChanged?' · New tag champions':'')+'</p><ul>'+r.participants.map(id=>{const p=r.condition[id],w=root.OfficeTagCircuit.worker(s,id);return '<li>'+esc(w?.name||id)+': '+(p.activeSeconds/60).toFixed(1)+' min legal · Stamina '+p.stamina+' · Fatigue +'+p.fatigueGain+(p.injury?' · Injured':'')+'</li>';}).join('')+'</ul><ol class="tt-tag-report">'+(r.log||[]).map(l=>'<li><b>'+esc(l.t)+'</b> '+esc(l.text)+'</li>').join('')+'</ol></details>').join('')+'</section>';
 }
 root.OfficeTagMatchUI={mount,dispose,bookingPanel,fixtures,results};
 if(typeof document==='undefined')return;
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-tag-book],[data-tag-cancel]');if(!b)return;
  const result=b.dataset.tagBook?B.book(G.S,b.dataset.tagBook):B.cancel(G.S,b.dataset.tagCancel);
  root.OfficeUI.go('tagteams');const out=$('tagteam-feedback');if(out)out.textContent=result.error||(b.dataset.tagBook?'Tag match signed for next week. All four wrestlers are reserved.':'Tag booking cancelled. Promoter trust −6.');
 });
 document.addEventListener('visibilitychange',()=>{if(!session)return;session.last=0;session.audio.run(!document.hidden&&!session.paused);if(document.hidden){cancelAnimationFrame(session.raf);session.raf=0;save();}else{drawOnce();if(!session.paused)wake();}});
 root.addEventListener('pagehide',()=>{if(session){save();session.audio.run(false);}});
})(typeof window!=='undefined'?window:globalThis);
