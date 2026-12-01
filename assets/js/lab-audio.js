(function(){'use strict';
const $=id=>document.getElementById(id);
// Original synthesised effects, keyed to the signed outcome and the same
// normalised entrance timeline as the actor. No external recording needed.
function entranceSoundPlan(q){
 const ok=q?.ok!==false,k=q?.kind,repeat=(times,id)=>times.map(t=>[t,id]);
 switch(k){
  case 'fire_doors':return [[.23,ok?'car_honk':'alarm']];
  case 'bell_intro':return ok?[[.17,'entrance_bell']]:repeat(Array.from({length:11},(_,i)=>.15+i*.035),'entrance_bell');
  case 'bell':return [[.20,'handbell']];
  case 'handbell':return repeat(ok?[.16,.37,.58,.79]:[.15,.25,.35,.45,.55,.65],'handbell');
  case 'crier':return ok?repeat([.22,.42],'handbell'):[];
  case 'foghorn':return [[.15,ok?'foghorn':'foghorn_fail']];
  case 'whistle':return [[ok?.19:.31,ok?'guard_whistle':'delay_tone']];
  case 'trainees':return ok?[[.54,'whistle'],[.62,'mat_thud']]:[[.51,'whistle'],[.56,'mat_thud'],[.70,'whistle'],[.76,'mat_thud']];
  case 'bugle':return ok?[[.18,'bugle']]:[[.18,'bugle'],[.44,'van_chime']];
  case 'icecream':return repeat(ok?[.12,.38,.65]:[.12,.39,.64],'van_chime');
  case 'phone':return repeat(ok?[.03,.12]:[.04,.22,.40,.58,.76],'phone_ring');
  case 'smoke':return ok?[[.16,'smoke_hiss']]:[[.16,'smoke_hiss'],[.28,'fire_alarm'],[.45,'fire_alarm']];
  case 'clock':return ok?[[.22,'clock_punch']]:[[.22,'clock_jam'],[.38,'clock_jam'],[.48,'clock_punch']];
  case 'clapper':return [[.31,'clack'],...(!ok?[[.45,'cloth_rustle']]:[])];
  case 'flint':return ok?[[.25,'spark']]:repeat([.17,.24,.31,.38,.45],'click');
  case 'static':return [[ok?.28:.56,'static_zap']];
  case 'tellies':return [[.14,'tv_static'],[.35,ok?'tv_static':'signal_tone']];
  case 'scales':return ok?[[.55,'beep']]:[[.53,'error_beep'],[.68,'beep']];
  case 'gavel':return [[.33,ok?'clack':'clatter']];
  case 'boxes':return [[.26,ok?'box_crash':'clatter']];
  case 'banner':return [[.25,ok?'paper_tear':'cloth_rustle']];
  case 'script':return [[.34,ok?'paper_tear':'cloth_rustle']];
  case 'spanner':return ok?repeat([.50,.62,.74,.87],'click'):[[.60,'click'],[.67,'rope_twang']];
  case 'padlock':return [[ok?.82:.73,ok?'click':'clack']];
  case 'stone':return [[.81,ok?'mat_thud':'clatter']];
  case 'bar_cart':return ok?[[.46,'wheel_squeak'],[.69,'mat_thud']]:[[.53,'wheel_squeak'],[.63,'wheel_squeak']];
  case 'scooter':return ok?[[.19,'motor']]:[[.19,'motor'],[.49,'motor_fail']];
  case 'bmx':return ok?[[.23,'wheel_squeak']]:[[.49,'clatter']];
  case 'pallet':return [[.28,'wheel_squeak'],...(!ok?[[.69,'clatter']]:[])];
  case 'pony':return repeat([.25,.46,.66],'hoof');
  case 'skip_rope':return ok?repeat([.19,.31,.43,.55,.67],'rope_swish'):[[.19,'rope_swish'],[.31,'rope_swish'],[.53,'clatter']];
  case 'foam':return ok?[[.28,'foam_fizz']]:[];
  default:return [];
 }
}
const effectLead=new Set(['fire_doors','bell_intro','bell','handbell','foghorn','whistle','bugle','icecream','tellies','phone']);
window.OfficeRingLabAudio=function createSfx(getMatch){
 let ac=null,master=null,enabled=false,running=false;
 let ambient=null,clipError=false,clipBlocked=false,lastMix=null;const reactions=[];
 const entranceClips=new Map();let theme=null,themeSide=null,themeLength=0,themeError=false,themeTimer=null,themeEnded=false,quiet=false,victorySide=null;
 let effectsSide=null,effectsProgress=0,effectsPlayed=new Set(),alarmAt=-Infinity,noiseBuffer=null;
 const effectVoices=new Set(),alarmVoices=new Set();
 function cancelEffects(){for(const v of effectVoices){try{v.stop()}catch(_){}}effectVoices.clear();alarmVoices.clear();}
 function resetEntranceEffects(){cancelEffects();effectsSide=null;effectsProgress=0;effectsPlayed.clear();alarmAt=-Infinity;}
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
  stopTheme();resetEntranceEffects();for(const item of entranceClips.values()){item.audio.pause();item.audio.removeAttribute('src');item.audio.load();}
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
  cancelEffects();effectsSide=side;effectsProgress=0;effectsPlayed.clear();
  quiet=cue==='silence';if(quiet){stopTheme();stopReactions();if(ambient){ambient.pause();ambient.volume=0;}return;}
  if(cue==='normal'&&effectLead.has(M?.entranceScripts?.[side]?.kind)){stopTheme();return;}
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
 function themeTitle(side,cue='normal'){const M=getMatch();if(cue==='silence')return 'No music';if(cue==='normal'&&effectLead.has(M?.entranceScripts?.[side]?.kind)&&!victorySide)return 'Entrance sound effects';return entranceClips.get(cue==='normal'?side:side+':'+cue)?.track.title||(cue==='normal'?window.OfficeRingEntranceMusic?.resolve((side==='w'?M?.w:M?.f)?.id)?.title:window.OfficeRingEntranceIncidents?.LABELS[cue])||'';}
 function endEntrance(){stopTheme();cancelEffects();effectsSide=null;effectsPlayed.clear();quiet=false;sync();}
 // Local excerpts of the existing CC0 recordings by unfa (crowd murmur)
 // and Amada44 (concert applause), plus an original voiced boo effect.
 const crowdPath='assets/audio/crowd/';
 const voices=new Set();
 function prepareClips(){
  if(ambient||!window.Audio)return;
  ambient=new window.Audio(crowdPath+'murmur.mp3');ambient.preload='auto';ambient.loop=true;ambient.volume=0;
  ambient.addEventListener('error',()=>{clipError=true;report()});
  function addReaction(kind,offset,rate){
   const audio=new window.Audio(crowdPath+kind+'.mp3');
   const voice={kind,audio,offset,rate,volume:0,pending:false,failed:false,wanted:false};
   audio.preload='auto';audio.volume=0;audio.playbackRate=rate;
   audio.addEventListener('error',()=>{voice.failed=true;clipError=true;report()});
   audio.addEventListener('timeupdate',()=>{
    if(audio.currentTime>=Math.min(4.6,Number.isFinite(audio.duration)?audio.duration-.03:4.6)){try{audio.currentTime=Math.min(offset,Number.isFinite(audio.duration)?Math.max(0,audio.duration-.15):offset);}catch(_){}}
   });
   audio.addEventListener('ended',()=>{if(voice.wanted&&!voice.failed&&enabled&&running&&!quiet){seekVoice(voice);playVoice(voice);}});
   reactions.push(voice);
  }
  const rates=[1,.94,1.06,.97,1.03,.91];
  [.06,.71,1.39,2.03,.39,1.73].forEach((offset,i)=>addReaction('cheer',offset,rates[i]));
  addReaction('boo',0,1);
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
 function stopReactions(){
  for(const v of reactions){v.wanted=false;v.volume=0;v.audio.volume=0;v.audio.pause();seekVoice(v);}
  lastMix=null;
 }
 function reset(){stopTheme();resetEntranceEffects();quiet=false;stopReactions();if(ambient){ambient.pause();ambient.volume=0;try{ambient.currentTime=0}catch(_){}}}
 function mixCrowd(mix,clock){
  if(!enabled||!running||quiet||!ambient)return;
  const dt=lastMix===null?30:Math.max(0,Math.min(100,clock-lastMix));lastMix=clock;
  ambient.volume=Math.max(0,Math.min(1,ambient.volume+(mix.ambient-ambient.volume)*(1-Math.exp(-dt/130))));
  if(mix.ambient>.001&&ambient.paused&&!clipBlocked)tryPlay(ambient);
  else if(mix.ambient<=.001&&ambient.volume<.001){ambient.volume=0;ambient.pause();}
  for(let i=0;i<reactions.length;i++){
   const v=reactions[i],target=v.kind==='boo'?mix.boo:mix.layers[i]||0;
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
  if(enabled&&running){if(quiet)ambient?.pause();if(theme&&!themeEnded&&theme.audio.paused)playTheme();}else{cancelEffects();if(ambient){ambient.pause();ambient.volume=0;}stopTheme(false);stopReactions();for(const voice of voices){try{voice.stop()}catch(_){} }voices.clear();}
 }
 function report(){if(!enabled){$('sfxState').textContent='Off';return;}const blocked=ac&&ac.state!=='running';$('sfxState').textContent=blocked?'Blocked — retry':themeError?'On · music unavailable':clipError?'On · crowd unavailable':clipBlocked?'On · crowd blocked':'On';$('sfxState').title=blocked||clipBlocked?'Click the SFX switch off and on to enable browser audio':themeError?'Entrance recording failed to play; match continues without it':clipError?'A recorded crowd clip failed to load; bell remains available':'';}
 function enable(v){enabled=!!v;if(enabled){try{if(!setup()){enabled=false;report();return false}clipBlocked=false;prepareClips();Promise.resolve(ac.resume()).then(()=>{sync();report()}).catch(()=>report());}catch(_){enabled=false;report();return false}}sync();report();return enabled;}
 // Called synchronously from a real click inside the audio-owning frame.
 // Resume the bell context and grant playback to the existing recording elements
 // before the first entrance; keep them silent until the match actually starts.
 function unlock(){
  if(!enable(true)||!ac)return Promise.resolve(false);
  const items=[ambient,...reactions.map(v=>v.audio),...Array.from(entranceClips.values(),v=>v.audio)].filter(Boolean);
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
 // Short, gain-enveloped voices. Every source is tracked so mute, pause,
 // hidden tabs and skip can stop all scheduled parts of a phrase.
 function effect(id,speed=1,level=1){
  if(!enabled||!running||!ac||ac.state!=='running'||quiet)return;
  const rate=Math.max(1,Math.min(4,Number(speed)||1)),start=ac.currentTime+.008,volume=.48*Math.max(0,Math.min(1,level));
  function voice(node,amp,delay,duration,filter=null){
   const t=start+delay/rate,d=Math.max(.025,duration/rate),g=ac.createGain();
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,amp*volume),t+Math.min(.012,d*.25));
   g.gain.exponentialRampToValueAtTime(.0001,t+d);
   if(filter){node.connect(filter);filter.connect(g);}else node.connect(g);
   g.connect(master);effectVoices.add(node);if(id==='alarm')alarmVoices.add(node);node.onended=()=>{effectVoices.delete(node);alarmVoices.delete(node);node.disconnect();filter?.disconnect();g.disconnect();};node.start(t);node.stop(t+d+.006);
  }
  function tone(f,d,amp=.22,type='sine',delay=0,end=f){const o=ac.createOscillator(),t=start+delay/rate;o.type=type;o.frequency.setValueAtTime(f,t);if(end!==f)o.frequency.exponentialRampToValueAtTime(end,t+Math.max(.025,d/rate));voice(o,amp,delay,d);}
  function noise(d,amp=.17,f=1200,delay=0,type='bandpass'){
   if(!noiseBuffer){noiseBuffer=ac.createBuffer(1,Math.ceil(ac.sampleRate*2),ac.sampleRate);const data=noiseBuffer.getChannelData(0);let seed=24681357;for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed/2147483648-1;}}
   const source=ac.createBufferSource(),filter=ac.createBiquadFilter();source.buffer=noiseBuffer;filter.type=type;filter.frequency.value=f;filter.Q.value=.85;voice(source,amp,delay,d,filter);
  }
  const metal=(base=610)=>{for(const [ratio,amp,d] of [[1,.30,.5],[1.58,.15,.35],[2.24,.10,.24],[3.08,.045,.16]])tone(base*ratio,d,amp);};
  const notes=(freqs,step,d=.23,type='triangle',amp=.18)=>freqs.forEach((f,i)=>tone(f,d,amp,type,i*step));
  switch(id){
   case 'entrance_bell':metal(510);break;
   case 'handbell':metal(790);break;
   case 'car_honk':tone(392,.34,.23,'triangle');tone(493,.34,.19,'triangle');break;
   case 'alarm':notes([740,988,740,988],.19,.15,'triangle',.21);break;
   case 'fire_alarm':notes([920,920,920],.24,.17,'square',.12);break;
   case 'foghorn':tone(98,1.2,.32,'sawtooth',0,92);tone(147,1.2,.17,'triangle');break;
   case 'foghorn_fail':tone(177,.23,.20,'triangle',0,83);noise(.16,.07,300);break;
   case 'guard_whistle':tone(2400,.40,.16,'sine',0,2140);tone(3100,.35,.045,'sine');break;
   case 'whistle':tone(1900,.19,.19,'sine',0,2350);break;
   case 'delay_tone':notes([440,330],.20,.17);break;
   // Original simple brass flourish and van chime, not a copied tune.
   case 'bugle':notes([392,494,587,494,587,784],.20,.20,'triangle',.24);break;
   case 'van_chime':notes([659,784,698,523,587,659],.19,.25,'sine',.22);break;
   case 'phone_ring':notes([760,910,760,910],.12,.095,'triangle',.19);break;
   case 'clock_punch':tone(190,.10,.26,'triangle',0,95);noise(.08,.16,1000);break;
   case 'clock_jam':tone(155,.22,.22,'square',0,95);noise(.15,.13,650);break;
   case 'beep':tone(1046,.15,.18);break;
   case 'error_beep':notes([440,277],.13,.12,'square',.13);break;
   case 'signal_tone':tone(660,.25,.13);break;
   case 'click':tone(850,.04,.21,'triangle',0,430);noise(.045,.12,2100);break;
   case 'clack':tone(240,.09,.25,'triangle',0,90);noise(.075,.21,1700);break;
   case 'clatter':for(let i=0;i<4;i++){tone(460+i*137,.10,.17,'triangle',i*.065);noise(.09,.10,900+i*400,i*.065);}break;
   case 'spark':noise(.09,.25,4000);tone(2200,.04,.12,'triangle');break;
   case 'static_zap':noise(.15,.22,2700);tone(1200,.16,.15,'sawtooth',0,320);break;
   case 'tv_static':noise(.8,.12,1700,0,'highpass');break;
   case 'smoke_hiss':noise(.62,.15,1800,0,'highpass');break;
   case 'foam_fizz':noise(.42,.13,1300);break;
   case 'cloth_rustle':noise(.24,.12,850);break;
   case 'paper_tear':noise(.17,.21,3200);break;
   case 'box_crash':noise(.32,.25,700);tone(105,.24,.20,'triangle',0,50);break;
   case 'mat_thud':tone(95,.19,.27,'sine',0,45);noise(.11,.14,450);break;
   // Short, restrained canvas and contact sounds, not arcade explosions.
   case 'ring_landing':tone(112,.17,.20,'sine',0,52);noise(.095,.17,520);noise(.12,.055,1700,.018);break;
   case 'ring_strike':noise(.065,.19,1750);tone(170,.065,.075,'triangle',0,92);break;
   case 'rope_twang':tone(195,.38,.23,'triangle',0,115);break;
   case 'rope_swish':noise(.12,.12,2200);break;
   case 'wheel_squeak':tone(870,.19,.12,'triangle',0,580);break;
   case 'motor':tone(92,.6,.15,'sawtooth',0,150);break;
   case 'motor_fail':tone(135,.37,.17,'sawtooth',0,35);noise(.16,.10,500);break;
   case 'hoof':for(let i=0;i<2;i++){tone(130,.10,.21,'triangle',i*.13,70);noise(.06,.10,700,i*.13);}break;
  }
 }
 // Each authored collision is consumed once per clip. Paused/manual/seek
 // frames and late frames consume silently instead of playing a backlog.
 const impactPlayed=new WeakMap();
 function tickImpactEffects(clip,cues,progress,speed=1,playing=true){
  if(!clip||!Number.isFinite(progress))return;
  let seen=impactPlayed.get(clip);if(!seen){seen=new Set();impactPlayed.set(clip,seen);}
  for(const [i,c] of cues.entries()){
   if(!c.broadcast||!Number.isFinite(c.raw)||c.raw>progress||seen.has(i))continue;
   seen.add(i);
   const age=(progress-c.raw)*clip.duration/Math.max(1,speed);
   if(playing&&age<=110)effect(c.broadcast.sound,speed,.55+.4*c.broadcast.strength);
  }
 }
 function tickEntranceEffects({side=null,script=null,progress=0,alarm=false,clock=0,speed=1,playing=true}={}){
  if(side!==effectsSide){effectsSide=side;effectsProgress=0;effectsPlayed.clear();}
  const p=Math.max(0,Math.min(1,Number(progress)||0));
  if(side&&script){
   for(const [i,[at,id]] of entranceSoundPlan(script).entries()){
    if(at>p||effectsPlayed.has(i))continue;
    effectsPlayed.add(i);
    // No backlog when muting, stepping or restoring a skipped entrance.
    if(playing&&p-at<=.12&&p>=effectsProgress){effect(id,speed,id==='van_chime'&&script.ok===false?Math.max(.2,1-p):1);if(id==='alarm')alarmAt=clock;}
   }
  }
  effectsProgress=p;
  if(!alarm){for(const v of alarmVoices){try{v.stop()}catch(_){}}alarmVoices.clear();alarmAt=-Infinity;return;}
  if(playing&&enabled&&running&&!quiet&&clock-alarmAt>=2400){effect('alarm',speed,.43);alarmAt=clock;}
 }
 function bell(final=false,cue='normal'){if(!enabled||!running||!ac)return;const start=ac.currentTime+.012;
  // A shouted signal (or a broken saucepan at the finish) is visual and narrated, not a metal bell.
  if(cue==='shout'||(cue==='broken_pan'&&final))return;
  const pan=cue==='saucepan'||cue==='broken_pan';
  const modes=pan?[[330,.13,.19],[612,.09,.14],[1019,.055,.085],[1518,.04,.055]]:[[510,.12,.7],[845,.11,.52],[1370,.085,.35],[1973,.043,.23],[2850,.027,.14]];
  // Inharmonic metal modes, short strike and natural decay. Start: one
  // strike; finish: three strikes, always at actual engine bell events.
  for(let hit=0;hit<(final?3:1);hit++)for(const [freq,amp,decay] of modes){
   const t=start+hit*.24,o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+decay);o.connect(g);g.connect(master);voices.add(o);o.onended=()=>{voices.delete(o);o.disconnect();g.disconnect()};o.start(t);o.stop(t+decay+.015);
  }
 }
 return{enable,unlock,bell,mixCrowd,reset,prepareThemes,entrance,victory,departed,stopTheme,endEntrance,themeTitle,tickEntranceEffects,tickImpactEffects,run(v){running=!!v;sync()},get enabled(){return enabled},get crowdActive(){return reactions.some(v=>v.volume>.001||v.pending);}};
};
})();
