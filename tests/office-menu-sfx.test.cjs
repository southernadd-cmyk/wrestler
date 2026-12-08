'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'..','assets','js','office-menu-sfx.js'),'utf8');
function setup({stored,unsupported=false,storageFails=false,namespace,blocked=false,suspended=false,failGraph=false}={}){
 const log=[],listeners={},timers=[],tv={hidden:true},store=new Map(),toggle={hidden:true,disabled:false,textContent:'',setAttribute(k,v){this[k]=v;},closest(){return null;}};
 const key=namespace==='tagteams'?'office-tagteams-menu-clicks':'office-menu-clicks';
 if(stored!==undefined)store.set(key,stored);
 const param=()=>({value:1,setValueAtTime(v,t){assert.ok(v>0&&Number.isFinite(t));},exponentialRampToValueAtTime(v,t){assert.ok(v>0&&Number.isFinite(t));}});
 const node=extra=>Object.assign({connect(){},disconnect(){},start(t){log.push(['start',t]);},stop(t){log.push(['stop',t]);}},extra);
 class Audio{
  constructor(){log.push(['context']);this.currentTime=5;this.sampleRate=8000;this.state=suspended?'suspended':'running';this.destination={};}
  resume(){log.push(['resume']);if(blocked)return Promise.reject(Error('blocked'));this.state='running';return Promise.resolve();}
  createGain(){if(failGraph)throw Error('audio graph unavailable');return node({gain:param()});}
  createOscillator(){return node({frequency:param()});}
  createBufferSource(){return node({});}
  createBiquadFilter(){return node({frequency:param(),Q:param()});}
  createBuffer(ch,n){const d=new Float32Array(n);return {getChannelData:()=>d};}
 }
 const doc={hidden:false,readyState:'complete',getElementById:id=>id==='tv'?tv:null,querySelectorAll:()=>[toggle],addEventListener(type,fn,capture){listeners[type]=fn;if(type==='click')assert.equal(capture,true);}};
 const window={AudioContext:unsupported?undefined:Audio,OfficePreviewNamespace:namespace,localStorage:{getItem(k){if(storageFails)throw Error('storage');return store.get(k);},setItem(k,v){if(storageFails)throw Error('storage');store.set(k,v);}},setTimeout(fn){timers.push(fn);}};
 let now=1000;
 vm.runInNewContext(src,{window,document:doc,Date:{now:()=>now},Math:Object.assign(Object.create(Math),{random(){throw Error('shared RNG called');}}),Promise});
 function target({nav=false,disabled=false,excluded=false,outside=false,isToggle=false}={}){
  const el={disabled,closest(s){if(s.includes('[data-menu-sfx-toggle]')&&s.startsWith('#tv'))return excluded?this:null;if(s==='#app,#title,#modal')return outside?null:this;if(s.startsWith('#nav'))return nav?this:null;return null;},matches(){return nav;}};
  return {closest(s){if(s==='[data-menu-sfx-toggle]')return isToggle?toggle:null;if(s.startsWith('#tv'))return excluded?el:null;return el;}};
 }
 function press(opts={},props={}){now+=100;const e={isTrusted:true,defaultPrevented:false,target:target(opts),...props};listeners.click(e);return e;}
 async function flush(){await Promise.resolve();await Promise.resolve();while(timers.length)timers.shift()();}
 return {window,doc,tv,log,store,toggle,key,press,flush,starts:()=>log.filter(x=>x[0]==='start')};
}
(async()=>{
 let t=setup();assert.equal(t.window.OfficeMenuSfx.enabled,true);assert.equal(t.toggle.hidden,false);assert.equal(t.toggle['aria-pressed'],'true');assert.equal(t.log.length,0,'no audio before activation');
 t.press({nav:true});await t.flush();assert.equal(t.starts().length,2,'navigation uses a short tick');
 t.press();await t.flush();assert.equal(t.starts().length,5,'action uses a distinct click');
 assert.ok(t.log.filter(x=>x[0]==='stop').every(x=>x[1]-5<.06),'all voices are short');
 for(const opts of [{disabled:true},{excluded:true},{outside:true}]){t.press(opts);await t.flush();}
 t.press({}, {isTrusted:false});await t.flush();assert.equal(t.starts().length,5,'disabled, excluded, outside and synthetic events silent');
 t.tv.hidden=false;t.press();await t.flush();assert.equal(t.starts().length,5,'match-night silent');
 t.tv.hidden=true;t.press();t.tv.hidden=false;await t.flush();assert.equal(t.starts().length,5,'transition to match night silent');
 t.tv.hidden=true;t.doc.hidden=true;t.press();await t.flush();assert.equal(t.starts().length,5,'hidden page silent');
 t.doc.hidden=false;const e=t.press();e.defaultPrevented=true;await t.flush();assert.equal(t.starts().length,5,'cancelled action silent');
 t.press();t.press({isToggle:true});await t.flush();assert.equal(t.window.OfficeMenuSfx.enabled,false);assert.equal(t.store.get(t.key),'off');assert.equal(t.starts().length,5,'mute cancels pending sound');
 t.press();await t.flush();assert.equal(t.starts().length,5);
 t.press({isToggle:true});await t.flush();assert.equal(t.store.get(t.key),'on');assert.equal(t.starts().length,5,'toggle itself silent');
 t.press();await t.flush();assert.equal(t.starts().length,8);
 t=setup({stored:'off',namespace:'tagteams'});assert.equal(t.key,'office-tagteams-menu-clicks');assert.equal(t.window.OfficeMenuSfx.enabled,false);t.press();await t.flush();assert.equal(t.log.length,0);
 for(const opts of [{unsupported:true},{blocked:true,suspended:true},{failGraph:true}]){t=setup(opts);t.press();await t.flush();assert.equal(t.starts().length,0,'audio failure is harmless');}
 t=setup({storageFails:true});t.press({isToggle:true});assert.equal(t.window.OfficeMenuSfx.enabled,false);t.press({isToggle:true});t.press();await t.flush();assert.equal(t.starts().length,3,'storage failure leaves session toggle usable');
 t=setup({suspended:true});t.press();await t.flush();assert.equal(t.starts().length,3);assert.ok(t.log.some(x=>x[0]==='resume'),'trusted activation unlocks audio');
 for(const [id,count] of [['ticket',17],['sign',7],['book',4],['week',6],['deny',4]]){
  t=setup();t.press();t.window.OfficeMenuSfx.playMoment(id);await t.flush();
  assert.equal(t.starts().length,count,id+' replaces ordinary click with its own sound');
 }
 t=setup();t.press();t.window.OfficeMenuSfx.playMoment('sign');t.press({isToggle:true});await t.flush();assert.equal(t.starts().length,0,'mute cancels pending signing sound');
 t=setup();t.press();t.window.OfficeMenuSfx.playMoment('ticket');t.tv.hidden=false;await t.flush();assert.equal(t.starts().length,0,'career load restoring match suppresses ticket');
 t=setup({unsupported:true});t.window.OfficeMenuSfx.playMoment('book');await t.flush();assert.equal(t.starts().length,0);
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),ui=fs.readFileSync(path.join(__dirname,'..','assets','js','ui.js'),'utf8');
 assert.ok(html.includes('data-menu-sfx-toggle')&&html.indexOf('office-menu-sfx.js')<html.indexOf('assets/js/ui.js'));
 assert.ok(ui.includes('data-menu-sfx-toggle')&&ui.includes('window.OfficeMenuSfx?'));
 console.log('PASS isolated menu click events, mute, match guard, browser audio fallback and UI wiring');
})().catch(e=>{console.error(e);process.exitCode=1;});
