(function(){'use strict';
const $=id=>document.getElementById(id);
window.OfficeRingLabAudio=function createSfx(getMatch){
 let ac=null,master=null,enabled=false,running=false;
 let ambient=null,clipError=false,clipBlocked=false,lastMix=null;const applause=[];
 const entranceClips=new Map();let theme=null,themeSide=null,themeLength=0,themeError=false,themeTimer=null,themeEnded=false,quiet=false,victorySide=null;
 function stopTheme(clear=true){
  if(themeTimer!==null){clearTimeout(themeTimer);themeTimer=null;}
  if(theme){theme.audio.pause();if(clear){theme.audio.loop=false;try{theme.audio.currentTime=theme.track.offset}catch(_){}theme=null;themeSide=null;themeEnded=false;}}if(clear)victorySide=null;
 }
 function addTheme(key,track){
  if(!track||entranceClips.has(key)||!window.Audio)return;
  const audio=new window.Audio();audio.preload='auto';audio.volume=.36;
  const item={audio,track};entranceClips.set(key,item);
  audio.addEventListener('error',()=>{if(entranceClips.get(key)===item){themeError=true;report()}});
  audio.addEventListener('timeupdate',()=>{if(theme!==item||themeEnded||victorySide)return;const elapsed=audio.currentTime-track.offset;
   audio.volume=.36*Math.max(0,Math.min(1,(themeLength-elapsed)/.65));
   if(elapsed>=themeLength){themeEnded=true;stopTheme(false)}});
  audio.src=track.url;audio.load();
 }
 function prepareThemes(w,f,cues={}){
  stopTheme();for(const item of entranceClips.values()){item.audio.pause();item.audio.removeAttribute('src');item.audio.load();}
  entranceClips.clear();themeError=false;
  if(!enabled||!window.Audio)return;
  for(const [side,p] of [['w',w],['f',f]]){
   addTheme(side,window.OfficeRingEntranceMusic?.resolve(p.id));
   if(cues[side]&&cues[side]!=='normal'&&cues[side]!=='silence')
    addTheme(side+':'+cues[side],window.OfficeRingEntranceIncidents?.track(cues[side],w,f));
  }
 }
 function playTheme(){
  if(!enabled||!running||!theme||themeEnded)return;
  const item=theme,a=item.audio;
  try{Promise.resolve(a.play()).then(()=>{
    if(theme!==item||!running||!enabled||themeEnded){a.pause();return}
    if(themeError){themeError=false;report();}
    if(themeTimer!==null)clearTimeout(themeTimer);
    if(victorySide)return;
    themeTimer=setTimeout(()=>{if(theme===item){themeEnded=true;stopTheme(false)}},Math.max(0,themeLength-(a.currentTime-item.track.offset))*1000+150);
   }).catch(()=>{if(theme===item&&enabled&&running){themeError=true;report()}})}catch(_){themeError=true;report()}
 }
 function entrance(side,duration,cue='normal'){
  const M=getMatch();
  quiet=cue==='silence';if(quiet){stopTheme();stopApplause();if(ambient){ambient.pause();ambient.volume=0;}return;}
  if(!enabled||!running)return;
  const key=cue==='normal'?side:side+':'+cue;
  if(themeSide===key)return;
  if(!entranceClips.has(key)&&M){const p=side==='w'?M.w:M.f;addTheme(key,cue==='normal'?window.OfficeRingEntranceMusic?.resolve(p.id):window.OfficeRingEntranceIncidents?.track(cue,M.w,M.f));}
  stopTheme();const item=entranceClips.get(key);if(!item)return;
  theme=item;themeSide=key;themeLength=Math.min(12,Math.max(.5,duration/1000),item.track.duration-item.track.offset);themeEnded=false;
  try{item.audio.currentTime=item.track.offset}catch(_){}
  item.audio.volume=.36;playTheme();
 }
 function victory(side){
  const M=getMatch();
  stopTheme();quiet=false;
  if(side!=='w'&&side!=='f')return;
  if(!entranceClips.has(side)&&M)addTheme(side,window.OfficeRingEntranceMusic?.resolve(M[side].id));
  const item=entranceClips.get(side);if(!item)return;
  theme=item;themeSide=side;victorySide=side;themeLength=12;themeEnded=false;
  item.audio.loop=true;item.audio.volume=.36;try{item.audio.currentTime=item.track.offset}catch(_){}
  playTheme();
 }
 function departed(side){if(victorySide===side)stopTheme();}
 function themeTitle(side,cue='normal'){const M=getMatch();if(cue==='silence')return 'No music';return entranceClips.get(cue==='normal'?side:side+':'+cue)?.track.title||(cue==='normal'?window.OfficeRingEntranceMusic?.resolve((side==='w'?M?.w:M?.f)?.id)?.title:window.OfficeRingEntranceIncidents?.LABELS[cue])||'';}
 function endEntrance(){stopTheme();quiet=false;sync();}
 // Real recordings, both released under CC0 by their authors.
 // Source pages: Wikimedia Commons "211146 unfa another-crowd.flac"
 // and "Sound Effects - Applause after a concert.ogg" (Amada44).
 // For this lab only, use source-hosted media rather than synthesised noise.
 const sources={
  ambient:'https://upload.wikimedia.org/wikipedia/commons/5/5f/211146_unfa_another-crowd.flac',
  cheer:'https://upload.wikimedia.org/wikipedia/commons/3/32/Sound_Effects_-_Applause_after_a_concert.ogg'
 };
 const voices=new Set();
 function prepareClips(){
  if(ambient||!window.Audio)return;
  ambient=new window.Audio(sources.ambient);ambient.preload='auto';ambient.loop=true;ambient.volume=0;
  ambient.addEventListener('error',()=>{clipError=true;report()});
  // Reuse the existing CC0 recording. Stagger its short excerpt and
  // playback rate so the layers do not simply double the same sound.
  for(let i=0;i<6;i++){
   const audio=new window.Audio(sources.cheer),offset=[.06,.71,1.39,2.03,.39,1.73][i],rate=[1,.94,1.06,.97,1.03,.91][i];
   const voice={audio,offset,rate,volume:0,pending:false,failed:false,wanted:false};
   audio.preload='auto';audio.volume=0;audio.playbackRate=rate;
   audio.addEventListener('error',()=>{voice.failed=true;clipError=true;report()});
   audio.addEventListener('timeupdate',()=>{
    if(audio.currentTime>=Math.min(4.6,Number.isFinite(audio.duration)?audio.duration-.03:4.6)){try{audio.currentTime=Math.min(offset,Number.isFinite(audio.duration)?Math.max(0,audio.duration-.15):offset);}catch(_){}}
   });
   audio.addEventListener('ended',()=>{if(voice.wanted&&!voice.failed&&enabled&&running&&!quiet){seekVoice(voice);playVoice(voice);}});
   applause.push(voice);
  }
 }
 function tryPlay(a){
  if(!a)return;try{Promise.resolve(a.play()).catch(()=>{if(enabled&&running){clipBlocked=true;report()}})}catch(_){clipBlocked=true;report()}
 }
 function seekVoice(v){try{v.audio.currentTime=Number.isFinite(v.audio.duration)?Math.min(v.offset,Math.max(0,v.audio.duration-.15)):v.offset}catch(_){}}
 function playVoice(v){
  if(v.pending||v.failed||!v.audio.paused||clipBlocked)return;
  v.pending=true;
  try{Promise.resolve(v.audio.play()).then(()=>{v.pending=false;if(!v.wanted||!enabled||!running||quiet)v.audio.pause()}).catch(()=>{v.pending=false;if(enabled&&running&&v.wanted&&!quiet){clipBlocked=true;report()}})}catch(_){v.pending=false;clipBlocked=true;report()}
 }
 function stopApplause(){
  for(const v of applause){v.wanted=false;v.volume=0;v.audio.volume=0;v.audio.pause();seekVoice(v);}
  lastMix=null;
 }
 function reset(){stopTheme();quiet=false;stopApplause();if(ambient){ambient.pause();ambient.volume=0;try{ambient.currentTime=0}catch(_){}}}
 function mixCrowd(mix,clock){
  if(!enabled||!running||quiet||!ambient)return;
  const dt=lastMix===null?30:Math.max(0,Math.min(100,clock-lastMix));lastMix=clock;
  ambient.volume=Math.max(0,Math.min(1,ambient.volume+(mix.ambient-ambient.volume)*(1-Math.exp(-dt/130))));
  if(mix.ambient>.001&&ambient.paused&&!clipBlocked)tryPlay(ambient);
  else if(mix.ambient<=.001&&ambient.volume<.001){ambient.volume=0;ambient.pause();}
  for(let i=0;i<applause.length;i++){
   const v=applause[i],target=mix.layers[i]||0;
   const k=1-Math.exp(-dt/(target>v.volume?35:115));
   v.volume+=(target-v.volume)*k;
   v.audio.volume=Math.max(0,Math.min(1,v.volume));
   if(target>.001){v.wanted=true;if(v.audio.paused&&!v.pending&&!v.failed&&!clipBlocked){seekVoice(v);playVoice(v);}}
   else if(v.volume<.001){v.wanted=false;v.volume=0;v.audio.volume=0;v.audio.pause();}
  }
 }
 function setup(){
  if(ac)return true;const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return false;
  ac=new Audio();ac.onstatechange=()=>report();master=ac.createGain();master.gain.value=0;master.connect(ac.destination);return true;
 }
 function sync(){
  if(!ac)return;const t=ac.currentTime;master.gain.cancelScheduledValues(t);master.gain.setTargetAtTime(enabled&&running?.85:0,t,.025);
  if(enabled&&running){if(quiet)ambient?.pause();if(theme&&!themeEnded&&theme.audio.paused)playTheme();}else{if(ambient){ambient.pause();ambient.volume=0;}stopTheme(false);stopApplause();for(const voice of voices){try{voice.stop()}catch(_){} }voices.clear();}
 }
 function report(){if(!enabled){$('sfxState').textContent='Off';return;}const blocked=ac&&ac.state!=='running';$('sfxState').textContent=blocked?'Blocked — retry':themeError?'On · music unavailable':clipError?'On · crowd unavailable':clipBlocked?'On · crowd blocked':'On';$('sfxState').title=blocked||clipBlocked?'Click the SFX switch off and on to enable browser audio':themeError?'Entrance recording failed to play; match continues without it':clipError?'A recorded crowd clip failed to load; bell remains available':'';}
 function enable(v){enabled=!!v;if(enabled){try{if(!setup()){enabled=false;report();return false}clipBlocked=false;prepareClips();Promise.resolve(ac.resume()).then(()=>{sync();report()}).catch(()=>report());}catch(_){enabled=false;report();return false}}sync();report();return enabled;}
 // Called synchronously from a real click inside the audio-owning frame.
 // Resume the bell context and grant playback to the existing recording elements
 // before the first entrance; keep them silent until the match actually starts.
 function unlock(){
  if(!enable(true)||!ac)return Promise.resolve(false);
  const items=[ambient,...applause.map(v=>v.audio),...Array.from(entranceClips.values(),v=>v.audio)].filter(Boolean);
  const saved=items.map(audio=>({audio,volume:audio.volume,time:audio.currentTime}));
  let denied=false,finished=false,timer;
  const resume=Promise.resolve(ac.resume()).catch(()=>{denied=true;});
  const starts=saved.map(({audio})=>{audio.volume=0;try{return Promise.resolve(audio.play()).catch(e=>{if(e?.name==='NotAllowedError')denied=true;});}catch(e){if(e?.name==='NotAllowedError')denied=true;return Promise.resolve();}});
  return new Promise(resolve=>{
   const finish=()=>{if(finished)return;finished=true;clearTimeout(timer);for(const {audio,volume,time} of saved){audio.pause();audio.volume=volume;try{audio.currentTime=time}catch(_){}}
    const ready=ac.state==='running'&&!denied;clipBlocked=!ready;report();resolve(ready);
   };
   timer=setTimeout(finish,1800);Promise.allSettled([resume,...starts]).then(finish);
  });
 }
 function bell(final=false){if(!enabled||!running||!ac)return;const start=ac.currentTime+.012;
  // Inharmonic metal modes, short strike and natural decay. Start: one
  // strike; finish: three strikes, always at actual engine bell events.
  for(let hit=0;hit<(final?3:1);hit++)for(const [freq,amp,decay] of [[510,.12,.7],[845,.11,.52],[1370,.085,.35],[1973,.043,.23],[2850,.027,.14]]){
   const t=start+hit*.24,o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+decay);o.connect(g);g.connect(master);voices.add(o);o.onended=()=>{voices.delete(o);o.disconnect();g.disconnect()};o.start(t);o.stop(t+decay+.015);
  }
 }
 return{enable,unlock,bell,mixCrowd,reset,prepareThemes,entrance,victory,departed,stopTheme,endEntrance,themeTitle,run(v){running=!!v;sync()},get enabled(){return enabled},get crowdActive(){return !!(ambient&&ambient.volume>.001||applause.some(v=>v.volume>.001||v.pending));}};
};
})();
