/* Office menu audio only. No engine, career-save, match audio or shared RNG calls. */
(function(root,doc){
 'use strict';
 const key=root.OfficePreviewNamespace==='tagteams'?'office-tagteams-menu-clicks':'office-menu-clicks';
 let enabled=true,ac=null,master=null,noise=null,last=-Infinity,generation=0,momentSerial=0;
 const moments=new Set(['ticket','sign','book','week','deny']);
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
   b.textContent='Office sounds: '+(enabled?'on':'off');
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
 function voice(source,parts,t,dur,offset){
  voices.add(source);
  source.onended=()=>{voices.delete(source);for(const p of parts){try{p.disconnect();}catch(_){}}};
  try{if(offset===undefined)source.start(t);else source.start(t,offset);source.stop(t+dur+.008);}catch(_){source.onended();}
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
 function hiss(t,f,peak,dur,{end=f,q=1.6,type='bandpass',offset=0}={}){
  if(!noise){
   noise=ac.createBuffer(1,Math.ceil(ac.sampleRate),ac.sampleRate);
   const data=noise.getChannelData(0);let seed=13579;
   for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed/2147483648-1;}
  }
  const s=ac.createBufferSource(),filt=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=noise;filt.type=type;filt.frequency.setValueAtTime(f,t);if(end!==f)filt.frequency.exponentialRampToValueAtTime(end,t+dur);filt.Q.value=q;
  envelope(g,t,peak,dur);s.connect(filt);filt.connect(g);g.connect(master);
  voice(s,[s,filt,g],t,dur,offset);
 }
 function stamp(t,w=1){
  tone(t,430,210,.10*w,.035,'triangle');hiss(t,2200,.08*w,.025,{q:1.4});
  tone(t+.018,150,52,.55*w,.16,'sine');hiss(t+.018,520,.28*w,.07,{type:'lowpass',q:.7,offset:.31});
 }
 function knock(t,w){tone(t,200,118,w,.075,'triangle');hiss(t,720,w*.55,.045,{offset:.57});}
 function moment(sound,t){
  if(sound==='book'){stamp(t,.72);return;}
  if(sound==='sign'){
   [[0,.10,1700,3100],[.12,.085,3000,1800],[.235,.11,1900,3400]].forEach(([at,dur,f,end],i)=>hiss(t+at,f,.13,dur,{end,q:3.2,offset:.23+i*.17}));
   stamp(t+.42);return;
  }
  if(sound==='ticket'){
   hiss(t,1500,.12,.2,{end:2400,q:.6,offset:.71});
   for(let i=0;i<15;i++)hiss(t+i*.013,2100+(i%5)*380,.2+.6*Math.sin(Math.PI*(i+1)/16),.016,{q:1.1,offset:i*.047});
   tone(t+.205,1250,620,.16,.03,'triangle');return;
  }
  if(sound==='week'){
   [[0,.12,2600,1500],[.04,.09,3200,1900],[.085,.06,2400,1300]].forEach(([at,peak,f,end],i)=>hiss(t+at,f,peak,.07,{end,q:.8,offset:.11+i*.2}));
   for(const [r,p,d] of [[1,.16,1.05],[2.41,.0512,.42],[3.93,.0208,.22]])tone(t+.2,1760*r,1760*r,p,d,'sine');
   return;
  }
  if(sound==='deny'){knock(t,.38);knock(t+.12,.3);}
 }
 function playMoment(sound){
  try{
   if(!moments.has(sound)||!enabled||!officeActive())return;
   momentSerial++;
   const c=context();if(!c)return;
   const token=generation,serial=momentSerial,asked=Date.now();
   const ready=c.state==='running'?Promise.resolve():Promise.resolve(c.resume());
   ready.then(()=>root.setTimeout(()=>{
    try{
     if(token!==generation||serial!==momentSerial||!enabled||!officeActive()||c!==ac||c.state!=='running'||Date.now()-asked>=250)return;
     for(const v of voices){try{v.stop();}catch(_){}}voices.clear();
     moment(sound,c.currentTime+.005);
    }catch(_){}
   },0)).catch(()=>{});
  }catch(_){}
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
   const asked=Date.now(),token=generation,serial=momentSerial;
   const ready=c.state==='running'?Promise.resolve():Promise.resolve(c.resume());
   ready.then(()=>root.setTimeout(()=>{
    try{if(token===generation&&serial===momentSerial&&!e.defaultPrevented&&Date.now()-asked<250&&c===ac)play(sound);}catch(_){}
   },0)).catch(()=>{});
  }catch(_){/* Audio failure must never interrupt a game action. */}
 }
 root.OfficeMenuSfx=Object.freeze({playMoment,get enabled(){return enabled;}});
 doc.addEventListener('click',onClick,true);
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',paint,{once:true});else paint();
})(window,document);
