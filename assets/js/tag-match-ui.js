/* First playable tag broadcast. All four actors keep their identity while the
   production rig animates the legal pair from typed graph receipts. */
(function(root){'use strict';
 // Off unless a build opts in (window.OfficeFeatures.tagTeams). Every career hook
 // reaches these modules through optional calls, so an unregistered module is inert.
 if(!root.OfficeFeatures?.tagTeams)return;
 const C=root.OfficeTagCircuit,B=root.OfficeTagBookings,E=root.OfficeTagMatch,G=root.OfficeGame,D=root.OfficeData;
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const period=n=>'S'+(Math.floor((n-1)/16)+1)+' W'+((n-1)%16+1);
 const money=n=>'£'+n;
 const $=id=>document.getElementById(id);
 const corner={w:{ring:[118,186],apron:[99,195],inside:[170,156]},f:{ring:[344,88],apron:[364,82],inside:[302,140]}};
 let session=null;
 function bookingPanel(s,id){
  const fixtures=(s.tagBookings?.fixtures||[]).filter(c=>c.a===id&&c.status==='signed');
  const offers=B.offers(s,id);
  const now=(s.season-1)*16+s.week;
  const terms=x=>'Booked finish: '+esc(D.FINISHES[x.finish]?.name||x.finish)+(x.title?' · Tag title match':'')+(x.tag&&!x.title?' · '+esc(x.tag):'');
  const after=(root.OfficeTagAfter?.waiting(s)||[]).filter(c=>c.a===id).map(c=>'<article class="tt-date"><b>'+esc(c.aName)+' v '+esc(c.bName)+'</b><span>The match is over. The crowd is still watching.</span><div class="tt-actions"><button class="btn go" data-go="tagmatch" data-id="'+esc(c.id)+'">After the bell</button></div></article>').join('');
  const signed=after+fixtures.map(c=>'<article class="tt-date"><b>'+esc(c.aName)+' v '+esc(c.bName)+'</b><span>'+esc(D.PROMOS.find(p=>p.id===c.pid)?.name)+' · '+period(c.week)+' · '+esc(D.SLOTS[c.slot]?.name||c.slot)+' · '+c.minutes+' min · '+money(c.purse)+' for the team</span><span>'+terms(c)+'</span><div class="tt-actions">'+(c.week===now?'<button class="btn go" data-go="tagmatch" data-id="'+esc(c.id)+'">'+(s.tagBookings.active?.cid===c.id?'Resume tag match':'Play tag match')+'</button>':'<span>Signed for '+esc(period(c.week))+'</span>')+(!s.tagBookings.active||s.tagBookings.active.cid!==c.id?'<button class="btn" data-tag-cancel="'+esc(c.id)+'">Withdraw (−6 trust)</button>':'')+'</div></article>').join('');
  return '<section class="tt-dates"><h4>Tag bookings</h4>'+signed+(offers.length?offers.map(o=>'<article class="tt-date"><b>'+esc(D.PROMOS.find(p=>p.id===o.pid).name)+' · '+period(o.week)+'</b><span>v '+esc(o.bName)+' · '+esc(D.SLOTS[o.slot]?.name||o.slot)+' · '+o.minutes+' min · '+money(o.purse)+' for the team</span><span>'+terms(o)+'</span><span class="tt-read">'+(o.expiresAbs<=now?'Reply this week.':'Reply by '+esc(period(o.expiresAbs))+'.')+'</span><button class="btn" data-tag-book="'+esc(o.key)+'">Accept tag booking</button></article>').join(''):!fixtures.length?'<p class="tt-read">No tag offers at the moment. Promoters make offers in the weekly round; both partners need to be fit and free on the date.</p>':'')+'</section>';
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
 // The team meeting before the bell, shown until a plan is agreed.
 const RHYTHM_TEXT={quick:['Quick tags','Tag often to keep both fresh. Fewer long stories in the ring.'],
  normal:['Normal','Tag when tired or after a fair stint.'],long:['Long stints','Leave one partner in longer to build sympathy. Tiring.']};
 const TALK_TEXT={none:['Say nothing','Let them work their own match.'],calm:['Keep them calm','Steadier, less likely to lose their heads.'],
  fire:['Fire them up','More aggression, and a referee who may lose patience.']};
 function renderPlan(id,draft=null,against=[]){
  const P=B.planFor(G.S,id);if(!P){$('view').innerHTML='<div class="screen s-full"><section class="win"><h2>Tag booking unavailable</h2><button class="btn" data-go="tagteams">Back to tag teams</button></section></div>';return;}
  const c=P.fixture,d=draft||{game:P.base.game,leash:P.base.leash,talk:'none',starter:c.aMembers[0],tags:'normal',finisher:null};
  const radio=(name,value,label,hint,on,disabled=false)=>'<label class="tt-choice"><input type="radio" name="'+name+'" value="'+esc(value)+'"'+(on?' checked':'')+(disabled?' disabled':'')+'><b>'+esc(label)+'</b><span>'+esc(hint)+'</span></label>';
  const who=m=>esc(G.W(m)?.name||m);
  $('view').innerHTML='<div class="screen s-full"><section class="win"><h2 class="tbar">Team meeting · '+esc(c.aName)+' v '+esc(c.bName)+'</h2>'+
   '<p class="tt-read">'+esc(D.PROMOS.find(p=>p.id===c.pid)?.name)+' · '+period(c.week)+' · booked finish: <b>'+esc(D.FINISHES[c.finish]?.name||c.finish)+'</b>. The promoter decided the result; you decide how the team gets there.</p>'+
   '<form id="tt-plan" class="tt-plan">'+
   '<fieldset><legend>Game plan</legend>'+P.games.map(g=>radio('game',g,D.PLANS[g]?.name||g,g===P.base.game?'Suits this team':'',d.game===g)).join('')+'</fieldset>'+
   '<fieldset><legend>Leash</legend>'+radio('leash','script','Stick to the plan','They follow your calls.',d.leash!=='free')+
    radio('leash','free','Free to improvise',P.freeLeash?'Both have earned your trust.':'Only for trusted veterans: both need psychology 75 and ego under 75.',d.leash==='free',!P.freeLeash)+'</fieldset>'+
   '<fieldset><legend>Before they go out</legend>'+Object.entries(TALK_TEXT).map(([k,[l,h]])=>radio('talk',k,l,h,d.talk===k)).join('')+'</fieldset>'+
   '<fieldset><legend>Who starts</legend>'+c.aMembers.map(m=>radio('starter',m,G.W(m)?.name||m,'',d.starter===m)).join('')+'</fieldset>'+
   '<fieldset><legend>Tag rhythm</legend>'+Object.entries(RHYTHM_TEXT).map(([k,[l,h]])=>radio('tags',k,l,h,d.tags===k)).join('')+'</fieldset>'+
   '<fieldset><legend>'+(P.winning?'Who scores the winning fall':'Who takes the fall')+'</legend>'+radio('finisher','','No preference','Whoever is legal at the end.',!d.finisher)+
    c.aMembers.map(m=>radio('finisher',m,G.W(m)?.name||m,'',d.finisher===m)).join('')+'</fieldset>'+
   '<fieldset><legend>Who talks</legend>'+c.aMembers.map(m=>radio('speaker',m,G.W(m)?.name||m,'Microphone '+(G.W(m)?.mic??'–'),(d.speaker||root.OfficeTagPromo?.speakers(c).ours)===m)).join('')+'</fieldset>'+
   (root.OfficeTagAfter?'<fieldset><legend>After the bell</legend>'+radio('turn','','Stay a team','No turn is booked.',!d.turn)+
    c.aMembers.map(m=>{const v=c.aMembers.find(x=>x!==m);return radio('turn',m,(G.W(m)?.short||m)+' turns on '+(G.W(v)?.short||v),'A booked break-up: the team splits after the match. Both must agree.',d.turn===m);}).join('')+'</fieldset>':'')+
   '<fieldset><legend>In the corner</legend>'+radio('corner','','Nobody','The team walks out alone.',!d.corner)+
    P.corners.map(x=>radio('corner',x.id,x.name,x.refuse||(x.heat>=70?'Popular: the crowd will notice.':'Cheers them on. Nothing illegal.'),d.corner===x.id,!!x.refuse)).join('')+'</fieldset>'+
   (against.length?'<div class="tt-objections" role="alert"><h3>Objections</h3><ul>'+against.map(x=>'<li>'+esc(x.reason)+'</li>').join('')+'</ul><p class="dim">Insisting costs each of them 4 morale, and they work the match resentful.'+(against.some(x=>x.firm)?' A refused turn cannot be insisted on: insisting drops it.':'')+'</p>'+
    '<button type="button" class="btn" data-tt-plan="insist">Insist</button> <button type="button" class="btn" data-tt-plan="change">Change the plan</button></div>':'')+
   '<div class="row" style="margin-top:10px"><button type="submit" class="btn go">Agree the plan</button> <button type="button" class="btn" data-go="tagteams">Back</button></div></form></section></div>';
  const read=()=>{const f=new FormData($('tt-plan'));return {game:f.get('game'),leash:f.get('leash'),talk:f.get('talk'),starter:f.get('starter'),tags:f.get('tags'),finisher:f.get('finisher')||null,corner:f.get('corner')||null,speaker:f.get('speaker')||null,turn:f.get('turn')||null};};
  const agree=insist=>{const r=B.plan(G.S,id,read(),{insist});if(r.error){toast(r.error);return;}if(r.objections)return renderPlan(id,r.plan,r.objections);mount(id);};
  $('tt-plan').onsubmit=e=>{e.preventDefault();agree(false);};
  for(const b of document.querySelectorAll('[data-tt-plan]'))b.onclick=()=>b.dataset.ttPlan==='insist'?agree(true):renderPlan(id,read(),[]);
 }
 // The team promo: the singles duel between the spokespeople, all four in the ring.
 function renderPromo(id,banks){
  const TP=root.OfficeTagPromo,c=G.S.tagBookings?.fixtures.find(c=>c.id===id);if(!TP||!c)return mount(id);
  let st=B.promoState(G.S,id);
  if(!st){
   if(banks===undefined){
    $('view').innerHTML='<div class="screen s-full"><section class="win"><h2 class="tbar">Face-off · '+esc(c.aName)+' v '+esc(c.bName)+'</h2><p role="status">Preparing the microphone…</p></section></div>';
    Promise.resolve(root.OfficePromoBanks?.load(TP.bankIds(c))||[]).catch(()=>[]).then(b=>{if(G.S.tagBookings?.fixtures.find(x=>x.id===id)===c)renderPromo(id,b||[]);});return;
   }
   st=TP.begin(G.S,id,{banks});B.promoState(G.S,id,st);
  }
  const v=TP.view(st),done=st.stage==='done';
  const line=e=>'<li class="tt-line tt-'+esc(e.side||'')+'"><b>'+esc(e.speaker||'')+'</b> '+esc(e.line)+'</li>';
  $('view').innerHTML='<div class="screen s-full"><section class="win"><h2 class="tbar">Face-off · '+esc(c.aName)+' v '+esc(c.bName)+'</h2>'+
   '<p class="tt-read">All four in the ring. '+esc(st.team.speaker.name)+' talks for '+esc(c.aName)+'; '+esc(st.team.theirSpeaker.name)+' for '+esc(c.bName)+'. Partners may chip in.</p>'+
   '<p><b>'+esc(v.name||'')+'</b> · The room: '+esc(v.meterWord||'')+'</p><ol class="tt-transcript">'+st.log.map(line).join('')+'</ol>'+
   (done?'<p class="tt-read">'+esc(st.result?.reaction||'')+'</p><button class="btn go" id="tt-promo-done">To the ring</button>'
    :'<div class="tt-choices">'+v.options.map(o=>'<button class="btn choice" data-tt-say="'+esc(o.id)+'"><b>'+esc(o.label)+'</b>'+(o.hint?'<span>'+esc(o.hint)+'</span>':'')+'</button>').join('')+'</div><button class="btn" id="tt-promo-skip">Skip the promo</button>')+
   '</section></div>';
  for(const b of document.querySelectorAll('[data-tt-say]'))b.onclick=()=>{TP.choose(st,b.dataset.ttSay);B.promoState(G.S,id,st);renderPromo(id);};
  if($('tt-promo-done'))$('tt-promo-done').onclick=()=>{B.promoDone(G.S,id,TP.result(st));mount(id);};
  if($('tt-promo-skip'))$('tt-promo-skip').onclick=()=>{B.promoDone(G.S,id,null);mount(id);};
 }
 // After the bell: one call for your team, or a turn that has already decided it.
 function renderAfter(id,host=null){
  const TA=root.OfficeTagAfter,c=G.S.tagBookings?.fixtures.find(c=>c.id===id);if(!TA||!c)return;
  const st=TA.begin(G.S,id),v=st&&TA.view(G.S,id);if(!v)return;
  const html='<h3>'+esc(v.title)+'</h3><ol class="tt-transcript">'+v.log.map(l=>'<li>'+esc(l)+'</li>').join('')+'</ol>'+
   (v.stage==='choose'?'<p class="tt-read"><b>'+esc(v.ask)+'</b></p><div class="tt-choices">'+v.options.map(o=>'<button class="btn choice" data-tt-after="'+esc(o.id)+'"><b>'+esc(o.label)+'</b><span>'+esc(o.hint)+'</span><small>'+esc(o.tags.join(' · '))+'</small></button>').join('')+'</div>':
    (v.cons.length?'<ul class="tag-consequences">'+v.cons.map(l=>'<li class="'+(l.tone>0?'up':l.tone<0?'down':'')+'">'+esc(l.text)+'</li>').join('')+'</ul>':'')+'<button class="btn go" data-go="tagteams">Return to tag teams</button>');
  const el=host||$('view');
  el.innerHTML=host?html:'<div class="screen s-full"><section class="win tt-after"><h2 class="tbar">After the bell · '+esc(c.aName)+' v '+esc(c.bName)+'</h2>'+html+'</section></div>';
  for(const b of el.querySelectorAll('[data-tt-after]'))b.onclick=()=>{if(TA.choose(G.S,id,b.dataset.ttAfter)){root.OfficeUI?.refreshChrome?.();renderAfter(id,host);}};
  el.querySelector('[data-tt-after]')?.focus({preventScroll:true});
 }
 const toast=m=>{const t=document.querySelector('#toast');if(t){t.textContent=m;t.hidden=false;}};
 function mount(id){
  dispose();let T;
  // No match is built until the team has agreed a plan.
  const fixture=G.S.tagBookings?.fixtures.find(c=>c.id===id);
  if(fixture?.status==='complete'&&root.OfficeTagAfter){renderAfter(id);return;}
  if(fixture&&!fixture.plan&&G.S.tagBookings?.active?.cid!==id&&!(G.pending().length)){renderPlan(id);return;}
  if(fixture&&fixture.plan&&!fixture.promo&&G.S.tagBookings?.active?.cid!==id&&!(G.pending().length)&&root.OfficeTagPromo){renderPromo(id);return;}
  if(G.pending().length&&!G.S.tagBookings?.active){$('view').innerHTML='<div class="screen s-full"><section class="win"><h2>Before match night</h2><p>Reply to the outstanding inbox decisions before starting your tag match.</p><button class="btn go" data-go="inbox">Review inbox</button></section></div>';return;}
  try{T=B.start(G.S,id);}catch(error){$('view').innerHTML='<div class="screen s-full"><section class="win"><h2>Tag booking unavailable</h2><p>'+esc(error.message)+'</p><button class="btn" data-go="tagteams">Back to tag teams</button></section></div>';return;}
  const c=G.S.tagBookings.fixtures.find(c=>c.id===id);
  $('view').innerHTML='<div class="screen s-full tag-broadcast"><section class="win"><h2 class="tbar">'+esc(T.M.p.name)+' · '+esc(c.aName)+' v '+esc(c.bName)+'</h2>'+
   '<div class="tag-desk"><div class="tag-television"><div class="tag-score"><b id="tag-clock">00:00</b><span id="tag-phase">'+(T.M.t?'Saved match':'Ready for the bell')+'</span><b id="tag-crowd">Crowd '+T.M.crowd+'</b></div><canvas id="arena" width="960" height="544" role="img" aria-label="Four wrestlers and a referee; legal partners wrestle while teammates wait on their tag corners"></canvas>'+
   '<div class="tag-callbar"><button class="btn go" id="tag-now">Call for a tag</button><label><input type="checkbox" id="tag-auto" '+(T.auto.w?'checked':'')+'> Let partners call tags</label><span id="tag-request" role="status"></span></div><div class="tag-callbar">'+['slow','pickup','crowd','home'].map(id=>'<button class="btn sm" data-tag-call="'+id+'">'+esc(root.OfficeMatch.CALLS[id].name)+'</button>').join('')+'</div>'+
   '<div class="tag-transport"><button class="btn" id="tag-pause" disabled>Pause</button><label>Speed <select id="tag-speed"><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select></label><button class="btn" id="tag-skip" disabled>Skip entrances</button><button class="btn" id="tag-end" disabled>To the end</button><button class="btn" id="tag-sound" aria-pressed="false">Sound: off</button></div>'+
   '<div class="tag-start" id="tag-start"><p>'+ (T.M.t?'Resume the saved match.':'Standard tag rules. Only the legal pair can score the fall.')+'</p><button class="btn go" data-tag-start="sound">'+(T.M.t?'Resume':'Start')+' with sound</button><button class="btn" data-tag-start="silent">Play silently</button></div><div class="tag-caption" id="tag-caption" aria-live="polite"></div></div>'+
   '<aside class="tag-comms"><div class="tag-roster" id="tag-roster"></div><section id="tag-decision" role="region" aria-live="polite"></section><div id="tag-result" hidden></div><details class="tag-commentary" open><summary>Commentary</summary><div class="tag-views" role="group" aria-label="Commentary history"><button class="btn sm" data-tag-view="all" aria-pressed="true">All lines</button><button class="btn sm" data-tag-view="key" aria-pressed="false">Key moments</button></div><ol id="tag-log"></ol></details></aside></div>'+
   '<p class="tt-read tag-note">Playable tag preview: legal tags, apron recovery, partner saves, hot-tag double-teams, apron cheap shots and four individual condition records. Four-person post-match scenes are still to come. <span id="tag-save" role="status">Progress saved</span><span id="sfxState" role="status"></span></p><button class="btn" data-go="tagteams">Back to tag teams (match saved)</button></section></div>';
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
  for(const b of document.querySelectorAll('[data-tag-view]'))b.onclick=()=>{session.view=b.dataset.tagView;renderLog();};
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
 // The singles commentary archive: each line in its commentator's voice, and a
 // Key moments view that keeps only the big calls.
 const KEY=l=>l.big||['crowd','bad','alert','rating','you','result'].includes(l.kind);
 function renderLog(){
  if(!session)return;const el=$('tag-log'),key=session.view==='key';
  const lines=session.T.log.slice(-100).filter(l=>!key||KEY(l));
  el.innerHTML=lines.map(l=>{const b=l.who&&D.BOOTH?.[l.who];return '<li class="'+esc(l.kind||'')+(l.big?' big':'')+(b?' v-'+esc(l.who):'')+'"><time>'+esc(l.t)+'</time> '+(b?'<b class="spk" title="'+esc(b.name)+', '+esc(b.role.toLowerCase())+'">'+esc(b.short)+'</b> ':'')+esc(l.text)+'</li>';}).join('')||
   (key?'<li class="tag-empty">No key moments yet.</li>':'');
  for(const b of document.querySelectorAll('[data-tag-view]'))b.setAttribute('aria-pressed',String(b.dataset.tagView===(session.view||'all')));
  el.scrollTop=el.scrollHeight;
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
   let prev={a:s.actors[ids.a].pose,d:s.actors[ids.d].pose,contact:'',strength:0};
   const held=s.held;
   if(held&&held.ids.a===ids.a&&held.ids.d===ids.d)prev={...held.frame,a:prev.a,d:prev.d};
   else if(held&&held.ids.a===ids.d&&held.ids.d===ids.a)prev={...held.frame,a:prev.a,d:prev.d,owner:held.frame.owner==='d'?'a':'d'};
   s.held=null;
   s.rig.handoverStart(anim,prev,false);s.rig.outsideChoreo(anim,e,lead);s.rig.topChoreo(anim,e,lead);
   s.rig.stageRingExchange(anim,e.seq||0);
   const a=s.actors[ids.a].look,d=s.actors[ids.d].look;
   anim.statures={a:a.physique?.stature,d:d.physique?.stature};
   anim.bodyMasses={a:a.physique?.kg,d:d.physique?.kg};
   anim.motions={a:a.motion,d:d.motion};
   const width=l=>l.physique?(l.physique.shoulder+l.physique.hip)/2:undefined;
   anim.bodyWidths={a:width(a),d:width(d)};
   const condition=id=>{const p=s.T.people[id];return {stamina:p.stamina,damage:p.graph?.damage,hurt:!!p.injury,part:p.injuryPart};};
   anim.condition={a:condition(ids.a),d:condition(ids.d)};
   anim.impacts=s.rig.impactCues(anim,n,e);s.previous=n;
   return {kind:'graph',event:e,anim,ids,duration:anim.duration};
  }
  if(e.id==='tag_approach'||e.id==='tag_contact'){
   s.previous=null;s.held=null;
   return {kind:e.id,event:e,duration:e.id==='tag_contact'?1900:1400,from:copyPoses(s)};
  }
  return null;
 }
 function copyPoses(s){return Object.fromEntries(Object.entries(s.actors).map(([id,a])=>[id,JSON.parse(JSON.stringify(a.pose))]));}
 function nextUnit(){
  const s=session;if(!s||s.paused)return false;
  while(s.queue.length){const item=s.queue.shift(),unit=item.kind==='event'?unitFor(s,item.event):item.kind==='finish_pending'?finishUnit(s):item;if(unit){s.clip=unit;s.elapsed=0;controls();return true;}}
  s.displayLegal={...s.T.legal};controls();
  if(s.T.done){complete();return false;}
  if(s.T.M.decision){decision();return false;}
  const f=E.next(s.T);if(!f)return false;save();renderLog();
  const text=f.lines.at(-1)?.text||'';$('tag-caption').textContent=text;
  $('tag-phase').textContent=f.kind==='entrance'?'Team entrances':f.kind==='tag_approach'?'Looking for the tag':f.kind==='tag_contact'?'A legal tag':root.OfficeMatch.phaseName(s.T.M);
  if(f.kind==='entrance')s.queue.push({kind:'entrance',duration:4400,from:copyPoses(s)});
  else for(const event of f.events)s.queue.push({kind:'event',event});
  if(f.kind==='finish')s.queue.push({kind:'finish_pending'});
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
 function planNote(settled){
  const f=session?.T?.final;if(!f?.finisherPlanned)return '';
  const name=G.W(f.finisherPlanned)?.short||f.finisherPlanned,won=f.winnerSide==='w';
  return '<p class="tt-read">'+(f.finisherDelivered?'As agreed, '+esc(name)+(won?' scored the winning fall.':' took the fall.'):'The plan was for '+esc(name)+(won?' to score the fall':' to take the fall')+', but the finish came another way.')+'</p>';
 }
 function consequences(settled){
  const lines=settled.consequences||G.S.history.find(h=>h.cid===settled.result?.id)?.notes?.map(text=>({text,tone:0}))||[];
  return lines.length?'<ul class="tag-consequences">'+lines.map(l=>'<li class="'+(l.tone>0?'up':l.tone<0?'down':'')+'">'+esc(l.text)+'</li>').join('')+'</ul>':'';
 }
 function complete(){
  const s=session;if(!s||s.settled)return;
  try{const settled=G.atomicSettlement(()=>B.settle(G.S,s.id));s.settled=true;s.paused=true;s.clip=null;s.audio.bell(true);if(s.T.final.winnerSide)s.audio.victory(s.T.final.winnerSide);
   const r=settled.result;$('tag-result').hidden=false;$('tag-result').innerHTML='<h3>Full time · '+r.stars+' stars</h3><p>'+esc(r.winner?(r.winner===r.a?r.aName:r.bName)+' win by '+r.finish:'No contest')+(r.titleChanged?' · New tag champions':'')+'.</p><p>Team purse paid: <b>'+money(r.purse)+'</b></p>'+planNote(settled)+consequences(settled)+(root.OfficeTagAfter?'<button class="btn go" id="tag-after">After the bell</button>':'')+'<button class="btn'+(root.OfficeTagAfter?'':' go')+'" data-go="tagteams">Return to tag teams</button><button class="btn" data-go="tagpyramid" data-id="'+r.pid+'">View tag pyramid</button>';
   if($('tag-after'))$('tag-after').onclick=()=>renderAfter(s.id,$('tag-result'));
   $('tag-save').textContent=G.saveStatus().ok?'Result saved':'Save failed — export your career before closing this page.';
   $('tag-phase').textContent='Full time';$('tag-decision').replaceChildren();root.OfficeUI.refreshChrome();controls();drawOnce();
  }catch(error){s.paused=true;$('tag-decision').innerHTML='<p role="alert">'+esc(error.message)+' The result has not been paid. Return to the tag screen and resume to retry.</p>';controls();}
 }
 function pose(s,id,xy,name='stand',face=null,step=0,gait=null){const a=s.actors[id];return s.rig.presentationFrame(...xy,name,face??(a.side==='w'?1:-1),step,0,gait?{...gait,motion:a.look.motion,kg:a.look.physique?.kg}:null,a.look.physique?.stature);}
 const blend=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 const xy=r=>[240+r.x,146+r.y];
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 function travelPose(s,id,from,to,t,face,name='run'){
  const u=smooth(t),distance=Math.hypot(to[0]-from[0],to[1]-from[1]);
  const motion=s.actors[id].look.motion,stride=root.OfficeRingLabShared.motionStride(name==='run',motion);
  const weight=smooth(Math.min(1,distance*u/5,distance*(1-u)/5));
  return pose(s,id,blend(from,to,u),name,face,0,{phase:distance*u/stride*Math.PI*2,weight,depthRatio:distance?Math.abs(to[1]-from[1])/distance:0,direction:(to[0]-from[0])*face<0?-1:1});
 }
 function blendPose(s,id,from,to,t){return s.rig.bridgePose(from.r,to.r,smooth(t));}
 function drawOnce(){
  const s=session;if(!s||!s.canvas.isConnected)return;
  const r=s.rig,c=s.clip,t=c?Math.min(1,s.elapsed/c.duration):1,poses={};
  for(const [id,a] of Object.entries(s.actors))poses[id]=r.skeleton(a.pose);
  let resolved=null,pin=null,environment=null;
  if(c?.anim){const f=r.at(c.anim,r.hitStopTime(c.anim,t));resolved=r.resolveFrame(f,c.anim.desc.clip);poses[c.ids.a]=resolved.a;poses[c.ids.d]=resolved.d;
   environment=r.environmentFrame(c.anim,f,resolved,r.hitStopTime(c.anim,t));
   if(t>=1&&c.kind==='graph')s.held={ids:{...c.ids},frame:f};
   if(c.kind==='finish_pin')pin={victim:resolved.d,count:Math.max(1,Math.min(3,Math.floor(t*4))),slap:(t*4)%1};
   else if(c.anim.officiating?.kind==='pin'&&t>.35&&t<.73)pin={victim:resolved.d,count:t>.54?2:1,slap:(t*6)%1};
  }
  if(c?.kind==='entrance'){
   const stage=t<.5?'f':'w';
   if(s.entranceSide!==stage){s.entranceSide=stage;s.audio.entrance(stage,2200);}
   for(const side of ['f','w'])for(const [i,id] of s.T.sides[side].members.entries()){
    const end=id===s.T.legal[side]?(side==='w'?[205,146]:[273,146]):corner[side].apron;
    const u=side==='f'?Math.min(1,t*2):Math.max(0,(t-.5)*2);
    poses[id]=u<1?travelPose(s,id,[240+i*12,30],end,u,side==='w'?1:-1):pose(s,id,end,'stand');
   }
   if(t>=1){s.audio.endEntrance();s.audio.bell(false);}
  }
  if(c?.kind==='tag_approach'||c?.kind==='tag_contact'){
   const e=c.event,home=corner[e.side],out=e.from,inc=e.to,face=e.side==='w'?-1:1;
   if(c.kind==='tag_approach'){
    const moving=travelPose(s,out,xy(c.from[out]),home.ring,t,face);
    poses[out]=t>.76?blendPose(s,out,moving,pose(s,out,xy(moving.r),'offer',face),(t-.76)/.24):moving;
    poses[inc]=blendPose(s,inc,r.skeleton(c.from[inc]),pose(s,inc,home.apron,'offer',-face),t);
   }else{
    // One registered legal tag; hands meet at the shared reachable
    // point, not by shifting bodies through the rope. Change the
    // displayed legal identity at the contact beat, not after exit.
    const meet=.27,release=.55,enter=smooth((t-release)/(1-release));
    const fromOut=r.skeleton(c.from[out]),fromIn=r.skeleton(c.from[inc]);
    const readyOut=pose(s,out,home.ring,'offer',face),readyIn=pose(s,inc,home.apron,'offer',-face);
    if(t<=release){
     const p=smooth(t/meet);
     const outReady=pose(s,out,blend(xy(c.from[out]),home.ring,p),'offer',face);
     const inReady=pose(s,inc,blend(xy(c.from[inc]),home.apron,p),'offer',-face);
     poses[out]=blendPose(s,out,fromOut,outReady,p);poses[inc]=blendPose(s,inc,fromIn,inReady,p);
     const contact=smooth((t-.12)/.15)*smooth((release-t)/.13);
     if(contact>0)r.presentationHandContact(poses[out],poses[inc],contact);
    }else{
     // Stagger the rope crossings in depth: incoming wrestler enters
     // as the outgoing wrestler ducks through to the apron.
     const outU=smooth(enter/.74),inU=smooth((enter-.22)/.78);
     const outMid=[home.ring[0]+(home.apron[0]-home.ring[0])*.5,home.ring[1]+(home.apron[1]-home.ring[1])*.5+7];
     const inMid=[home.apron[0]+(home.inside[0]-home.apron[0])*.42,home.apron[1]+(home.inside[1]-home.apron[1])*.42-7];
     const route=(a,b,c,u)=>u<.5?blend(a,b,u*2):blend(b,c,(u-.5)*2);
     const op=route(home.ring,outMid,home.apron,outU),ip=route(home.apron,inMid,home.inside,inU);
     const movingOut=pose(s,out,op,outU>.9?'stand':'guard',face);
     const movingIn=travelPose(s,inc,home.apron,home.inside,inU,-face);
     movingIn.r.x=ip[0]-240;movingIn.r.y=ip[1]-146;
     const duck=(sk,k)=>{sk.r.angles[0]+=27*k;sk.r.angles[5]-=23*k;sk.r.angles[6]+=40*k;sk.r.angles[7]+=23*k;sk.r.angles[8]-=40*k;return r.skeleton(sk.r);};
     poses[out]=duck(movingOut,Math.sin(Math.PI*outU));poses[inc]=duck(movingIn,Math.sin(Math.PI*inU));
     if(enter<.16){const fade=enter/.16;poses[out]=blendPose(s,out,readyOut,poses[out],fade);poses[inc]=blendPose(s,inc,readyIn,poses[inc],fade);}
     if(t>=1){poses[out]=pose(s,out,home.apron,'stand',-face);poses[inc]=pose(s,inc,home.inside,'guard',-face);}
    }
    if(t>=meet&&s.displayLegal[e.side]!==inc){s.displayLegal={...s.displayLegal,[e.side]:inc};controls();}
   }
  }
  const ctx=s.ctx;ctx.setTransform(2,0,0,2,0,0);r.backdrop(performance.now(),null,root.OfficeRingLabShared.softenEnvironment(environment));
  const list=Object.entries(poses).map(([id,p])=>({id,p})).sort((a,b)=>a.p.ground.y-b.p.ground.y);
  const apron=id=>{const zone=r.arenaZone(poses[id].r);return zone!=='ring';};
  for(const {id,p} of list.filter(q=>!apron(q.id))){const a=s.actors[id];r.wrestler(p,a.side,a.look);}
  const tagging=c?.kind==='tag_approach'||c?.kind==='tag_contact',refHome=tagging?corner[c.event.side].inside:null;
  const ref=pin?r.refereeSignalPose({x:pin.victim.shoulder.x+25,y:pin.victim.ground.y+12,kind:'pin',check:true,count:pin.count,slap:pin.slap}):r.presentationFrame(refHome?refHome[0]+(c.event.side==='w'?32:-32):254,refHome?refHome[1]+12:174,'stand',tagging&&c.event.side==='w'?-1:1);
  r.referee(ref);r.frontRopes();
  for(const {id,p} of list.filter(q=>apron(q.id))){const a=s.actors[id];r.wrestler(p,a.side,a.look);}
  for(const [id,p] of Object.entries(poses))s.actors[id].pose=p.r;
 }
 function wake(){if(session&&!session.raf&&!document.hidden)session.raf=requestAnimationFrame(tick);}
 function tick(now){
  const s=session;if(!s)return;s.raf=0;
  if(document.hidden||s.paused){s.last=0;drawOnce();return;}
  if(s.seek){
   s.clip=null;s.queue=[];s.held=null;s.previous=null;const until=performance.now()+12;let n=0;
   while(!s.T.done&&!s.T.M.decision&&performance.now()<until&&n++<35)E.next(s.T);
   save();renderLog();s.displayLegal={...s.T.legal};controls();
   $('tag-caption').textContent=s.T.log.at(-1)?.text||'';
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
 // A tag offer in the shared Offers screen: the same row, phone card and detail
 // panel as a singles offer, naming the two teams instead of two wrestlers.
 const promoName=pid=>D.PROMOS.find(p=>p.id===pid)?.name||pid;
 const names=(s,ids)=>ids.map(id=>esc(C.worker(s,id)?.name||id)).join(' &amp; ');
 const fee=(s,o)=>money(G.purse(o,null));
 const when=(o,now)=>o.eventAbs===now?'This week':o.expiresAbs>now?'Reply by '+period(o.expiresAbs):'';
 function offerRow(s,o,selected,bookable){
  const now=G.abs(),p=G.P(o.pid);
  return '<tr class="pick'+(bookable?'':' unbookable')+'" data-selo="'+esc(o.id)+'" data-selected="'+selected+'"><td><button class="row-pick" data-selo="'+esc(o.id)+'" aria-pressed="'+selected+'" aria-label="Review '+esc(p.name)+' tag offer">'+period(o.eventAbs)+'<br><span class="dim">'+when(o,now)+'</span></button></td>'+
   '<td class="wrap"><b>'+esc(p.name)+'</b> <span class="tag">Tag</span>'+(o.tag?' <span class="tag hot">'+esc(o.tag)+'</span>':'')+'</td>'+
   '<td class="wrap offer-match"><b>'+esc(o.aName)+'</b>'+(bookable?'':'<br><span class="dim">Both partners must be free on the date.</span>')+'<br><span class="vs-line">v '+esc(o.bName)+'</span></td>'+
   '<td>'+esc(D.SLOTS[o.slot]?.name||o.slot)+'<br>'+esc(D.FINISHES[o.finish]?.name||o.finish)+'</td><td class="n">'+(bookable?fee(s,o):'<span class="dim">–</span>')+'</td></tr>';
 }
 function offerCard(s,o,bookable){
  const now=G.abs();
  return '<article class="phone-card'+(bookable?'':' unbookable')+'"><span class="phone-card-line"><b>'+esc(promoName(o.pid))+' · Tag</b><span>'+(o.eventAbs===now?'This week':period(o.eventAbs))+'</span></span>'+
   '<span>'+esc(o.aName)+' v '+esc(o.bName)+' · '+esc(D.SLOTS[o.slot]?.name||o.slot)+'</span><span class="phone-card-line"><small>'+esc(D.FINISHES[o.finish]?.name||o.finish)+'</small><b>'+(bookable?fee(s,o):'Unavailable')+'</b></span>'+
   '<div class="record-actions"><button class="btn sm" data-selo="'+esc(o.id)+'">Review offer</button></div></article>';
 }
 function offerDetail(s,o,face,bookable){
  const now=G.abs(),p=G.P(o.pid),b=C.belt(o.pid);
  const side=(ids,name)=>'<div class="side"><div class="row" style="gap:6px;flex-wrap:nowrap">'+ids.map(id=>{const w=C.worker(s,id);return w?face('wrestler',w.id,w.name,'portrait'):'';}).join('')+'</div><b>'+esc(name)+'</b><span class="dim">'+names(s,ids)+'</span></div>';
  return '<div class="row" style="flex-wrap:nowrap;gap:12px">'+face('booker',p.id,p.voice,'portrait')+'<div><div style="font:30px/.9 var(--jersey);color:var(--blood)">'+esc(p.name)+'</div><div class="dim">'+esc(p.desc)+', '+esc(p.venue)+'. Booker '+esc(p.voice)+'. Tag team offer.</div></div></div>'+
   '<div class="well matchup" style="margin-top:10px">'+side(o.aMembers,o.aName)+'<div class="vs">v</div>'+side(o.bMembers,o.bName)+'</div>'+
   (o.title&&b?'<div class="title-line"><span class="belt-badge"><img class="belt-img" src="'+esc(b.img)+'" alt="" loading="lazy"><span>'+esc(b.name)+'</span></span><small>'+(o.tag==='Title defence'?'Your team defends the belts.':'A shot at the champions.')+' The promoter has already decided the result.</small></div>':'')+
   '<dl class="kv"><dt>Show</dt><dd>'+period(o.eventAbs)+'</dd><dt>Slot</dt><dd>'+esc(D.SLOTS[o.slot]?.name||o.slot)+', '+o.minutes+' minutes</dd><dt>Finish</dt><dd>'+esc(D.FINISHES[o.finish]?.name||o.finish)+'</dd><dt>Reply by</dt><dd>'+(o.expiresAbs<=now?'This week':period(o.expiresAbs))+'</dd></dl>'+
   (bookable?'<div class="row" style="margin-top:8px"><button class="btn" data-talkopen="'+esc(o.id)+'" '+((!o.talk||o.talk.step==='start')&&s.focus<1?'disabled':'')+'>'+(o.talk?.step==='done'?'Review the discussion':o.talk&&o.talk.step!=='start'?'Resume the discussion':'Speak with '+esc(p.voice))+'</button><span class="dim" style="font-size:13px">'+(o.talk?.step==='done'?esc(o.talk.detail||''):'Negotiate the team fee, a protected finish or a better slot. Uses one meeting.')+'</span></div>':'')+
   (bookable?'<div class="row" style="justify-content:space-between;margin-top:10px"><span class="purse">'+fee(s,o)+' <small class="dim">for the team</small></span><button class="btn go" style="min-height:44px;min-width:170px" data-book="'+esc(o.id)+'">Sign for '+esc(o.aName)+'</button></div>'
    :'<p class="bad" style="margin-top:10px">'+esc(o.aName)+' cannot take this date: both partners and both opponents must be free.</p>');
 }
 root.OfficeTagMatchUI={mount,dispose,bookingPanel,offerRow,offerCard,offerDetail,fixtures,results};
 if(typeof document==='undefined')return;
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-tag-book],[data-tag-cancel]');if(!b)return;
  const result=b.dataset.tagBook?B.book(G.S,b.dataset.tagBook):B.cancel(G.S,b.dataset.tagCancel);
  root.OfficeUI.go('tagteams');const out=$('tagteam-feedback');if(out)out.textContent=result.error||(b.dataset.tagBook?'Tag match signed for '+period(result.booking.week)+'. All four wrestlers are reserved.':'Tag booking cancelled. Promoter trust −6.');
 });
 document.addEventListener('visibilitychange',()=>{if(!session)return;session.last=0;session.audio.run(!document.hidden&&!session.paused);if(document.hidden){cancelAnimationFrame(session.raf);session.raf=0;save();}else{drawOnce();if(!session.paused)wake();}});
 root.addEventListener('pagehide',()=>{if(session){save();session.audio.run(false);}});
})(typeof window!=='undefined'?window:globalThis);
