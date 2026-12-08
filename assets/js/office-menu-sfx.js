/* Office menu audio only. No engine, career-save, match audio or shared RNG calls. */
(function(root,doc){
 'use strict';
 const key=root.OfficePreviewNamespace==='tagteams'?'office-tagteams-menu-clicks':'office-menu-clicks';
 let enabled=true,ac=null,master=null,noise=null,last=-Infinity,generation=0;
 try{enabled=root.localStorage.getItem(key)!=='off';}catch(_){}
 const selector='button,a[href],[role="button"],[role="tab"],summary,tr.pick,[data-go],[data-openw],[data-selo],[data-self],[data-replay],[data-tag-report]';
 const excluded='#tv,[data-menu-sfx-toggle],input,select,textarea,option,[contenteditable],[aria-disabled="true"],[inert]';
 const nav='#nav,.nav,.phone-tabs,.phone-sections,.histnav,#tick,[role="tablist"]';
 const voices=new Set();
 function officeActive(){
  const tv=doc.getElementById('tv');
  return !!tv&&tv.hidden&&!doc.hidden;
 }
 function kind(target){
  if(!officeActive()||!target?.closest||target.closest(excluded))return null;
  const el=target.closest(selector);
  if(!el||el.disabled||el.closest(excluded)||!el.closest('#app,#title,#modal'))return null;
  return el.closest(nav)||el.matches('[data-go],tr.pick,[role="tab"],[data-openw],[data-selo],[data-self],[data-tag-report]')?'tick':'click';
 }
 function paint(){
  doc.querySelectorAll('[data-menu-sfx-toggle]').forEach(b=>{
   b.hidden=false;
   b.textContent='Menu clicks: '+(enabled?'on':'off');
   b.setAttribute('aria-pressed',String(enabled));
  });
 }
 function setEnabled(next){
  enabled=!!next;generation++;
  try{root.localStorage.setItem(key,enabled?'on':'off');}catch(_){}
  if(!enabled){for(const v of voices){try{v.stop();}catch(_){}}voices.clear();}
  paint();
 }
 function context(){
  if(ac&&ac.state!=='closed')return ac;
  const Ctx=root.AudioContext||root.webkitAudioContext;
  if(!Ctx)return null;
  const c=new Ctx(),g=c.createGain();
  g.gain.value=.25;g.connect(c.destination);
  ac=c;master=g;noise=null;
  return c;
 }
 function voice(source,parts,t,dur){
  voices.add(source);
  source.onended=()=>{voices.delete(source);for(const p of parts){try{p.disconnect();}catch(_){}}};
  try{source.start(t);source.stop(t+dur+.008);}catch(_){source.onended();}
 }
 function envelope(g,t,peak,dur){
  g.gain.setValueAtTime(.0001,t);
  g.gain.exponentialRampToValueAtTime(peak,t+.001);
  g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 }
 function tone(t,f,end,peak,dur,type){
  const o=ac.createOscillator(),g=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+dur);
  envelope(g,t,peak,dur);o.connect(g);g.connect(master);voice(o,[o,g],t,dur);
 }
 function hiss(t,f,peak,dur){
  if(!noise){
   noise=ac.createBuffer(1,Math.ceil(ac.sampleRate*.06),ac.sampleRate);
   const data=noise.getChannelData(0);let seed=13579;
   for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed/2147483648-1;}
  }
  const s=ac.createBufferSource(),filt=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=noise;filt.type='bandpass';filt.frequency.value=f;filt.Q.value=1.6;
  envelope(g,t,peak,dur);s.connect(filt);filt.connect(g);g.connect(master);
  voice(s,[s,filt,g],t,dur);
 }
 function play(sound){
  if(!enabled||!officeActive()||!ac||ac.state!=='running')return;
  const now=Date.now();if(now-last<45)return;last=now;
  const t=ac.currentTime+.005;
  if(sound==='tick'){hiss(t,2200,.14,.011);tone(t,1150,900,.065,.015,'triangle');}
  else{hiss(t,3400,.15,.013);tone(t,1900,1100,.055,.015,'triangle');tone(t+.004,240,170,.1,.031,'sine');}
 }
 function onClick(e){
  try{
   if(!e.isTrusted||e.defaultPrevented||!officeActive())return;
   const toggle=e.target?.closest?.('[data-menu-sfx-toggle]');
   if(toggle&&!toggle.disabled&&!toggle.closest('[inert],[aria-disabled="true"]')){setEnabled(!enabled);return;}
   if(!enabled)return;
   const sound=kind(e.target);if(!sound)return;
   const c=context();if(!c)return;
   // Resume during the trusted activation; wait until game click handlers finish
   // before playback, so entering or restoring match night stays silent.
   const asked=Date.now(),token=generation;
   const ready=c.state==='running'?Promise.resolve():Promise.resolve(c.resume());
   ready.then(()=>root.setTimeout(()=>{
    try{if(token===generation&&!e.defaultPrevented&&Date.now()-asked<250&&c===ac)play(sound);}catch(_){}
   },0)).catch(()=>{});
  }catch(_){/* Audio failure must never interrupt a game action. */}
 }
 root.OfficeMenuSfx=Object.freeze({get enabled(){return enabled;}});
 doc.addEventListener('click',onClick,true);
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',paint,{once:true});else paint();
})(window,document);
