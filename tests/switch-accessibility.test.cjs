'use strict';
// The Switch Edition against Benny's Hub ACCESSIBILITY.md: the parts that can be read from the
// source. Settings in the canonical §7 order and wording, the Pause menu with I Need Help, the
// confirmed exit back to the Hub, Cancel first in every confirmation, Space and Enter as the only
// keys, choices acting on release, 64 px targets, and the vendored scan bundle current with the
// upstream changes it depends on (menus open parked). Behaviour is covered by the other switch-*
// tests; the README's accessibility record says what still needs a person and a switch.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8').replace(/\r\n/g,'\n');
const app=read('switch/app.js'),input=read('switch/choice-input.js'),css=read('switch/style.css'),vendor=read('switch/vendor/narbe-choice-voice.js'),readme=read('switch/README.md');
const fn=name=>{const at=app.search(new RegExp('^function '+name+'\\(','m'));assert.ok(at>=0,name);let i=app.indexOf('){',at)+1,d=0;for(;i<app.length;i++){if(app[i]==='{')d++;else if(app[i]==='}'&&--d===0)break;}return app.slice(at,i+1);};
const ids=src=>[...src.matchAll(/\ba\('([a-z_-]+)','/g)].map(m=>m[1]);

// The versioned native capability is only an opt-in for the Switch Game Hub.
// The original Benny's Hub/standalone switch path and per-profile saves stay.
const manifest=JSON.parse(read('switch/hub.config.json'));
assert.equal(manifest.keyboardNavigation,1);
assert.equal(manifest.hubs.switch,true);
assert.equal(manifest.hubs.benny,false);
assert.equal(manifest.standalone,true);
assert.equal(manifest.profileSaves,1);

// §7 Settings: Text to Speech, Voice, the game's own options, Auto Scan, Scan Speed, Back.
const settings=fn('settings');
assert.deepEqual(ids(settings),['tts','voice','broadcast-length','picture','appearance','descriptions','auto','speed','reset'],'settings follow the canonical order');
// Reset Progress is two-step: the first choice only arms it; a redraw for anything else disarms it.
assert.match(fn('choose'),/resetArm&&item\.id!=='reset';if\(disarmed\)resetArm=false/,'every other selected action disarms Reset progress');
assert.match(settings,/if\(resetArm\)\{resetArm=false;resetProgress\(\);return;\}resetArm=true;settings\(returnTo,false,'reset'\)/,'the first choice arms, the second erases using live state');
assert.match(settings,/G\.hasSave\(\)\?\[a\('reset'/,'Reset progress only appears when there is a career to erase');
assert.match(fn('resetProgress'),/G\.wipe\(\)/);
assert.match(settings,/back\(returnTo\)\]/,'Back is last');
assert.match(settings,/'Text to Speech: '/);assert.match(settings,/'Scan Speed: '/);
assert.match(settings,/'Auto Scan: '\+\(M\.getSettings\(\)\.autoScan\?'On — One Switch':'Off — Two Switches'\)/,'Auto Scan is labelled by what it means');
assert.match(settings,/confirm\('Use two switches\?'/,'leaving one-switch mode is confirmed');
assert.ok(!/parking|loopsBeforePark|spaceBrake|waitForSpeech/i.test(settings),'the Hub-only scan preferences are not duplicated');
assert.match(fn('mainMenu'),/settings\(\(\)=>mainMenu/,'Settings from the main menu');
// §7 Pause, with I Need Help said twice and forced through speech that is switched off.
const pause=fn('pause');
assert.deepEqual(ids(pause),['continue','help','settings','mode','learn','menu','exit'],'the pause menu');
const help=fn('requestHelp');
assert.match(help,/'I need help, please! I need help, please!'/);assert.match(help,/force:true/);assert.match(help,/NarbeCommunicationSpeech/);assert.match(help,/holdForSpeech/);assert.match(help,/12000/);
// §6 and §7: confirmed exit, back to the Hub, and Cancel first wherever a confirmation is asked.
assert.match(fn('exit'),/confirm\('Exit game\?'[\s\S]*postMessage\(\{action:'focusBackButton'\},'\*'\)/,'exit confirms, then returns to the Hub');
assert.match(fn('confirm'),/\[a\('cancel','Cancel',cancel\),a\('confirm',yes,fn\)\]/,'Cancel comes first');
assert.match(fn('mainMenu'),/has\?confirm\('New career\?'/,'replacing a career is confirmed');
// Every stationary screen offers Pause / help.
assert.match(fn('screen'),/a\('__pause','Pause \/ help'/);
// §2 and §4: two keys, acting on release; the shared guard is the only debounce.
assert.match(input,/\["Space","Enter"\]/);assert.match(input,/NumpadEnter/);
const keys=[...(input+app).matchAll(/\b(?:code|key)\s*===?\s*["']([A-Za-z]+)["']/g)].map(m=>m[1]);
assert.ok(keys.every(k=>['Space','Enter','NumpadEnter'].includes(k)),'no third key: '+keys);
assert.ok(!/["'](?:Escape|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Tab)["']/.test(input+app),'no third key named anywhere');
assert.match(input,/function up\(e\)[\s\S]*scan\.select\(\)/,'selection happens on release');
assert.ok(!/function down\(e\)[^}]*scan\.select\(\)/.test(input),'never on press');
assert.match(app,/'narbe-input-cancelled'/,'cancelled input clears held keys');
// §9 targets and highlight.
assert.match(css,/#choices button\{[^}]*min-height:64px/,'choices are at least 64 px');
assert.match(css,/#choices button\.scan\[data-braked=true\]\{outline-style:dotted\}/,'a braked scan is shown by a dotted outline');
// §4 menus open parked; §5 the vendored bundle carries the upstream change.
assert.match(fn('screen'),/scan\.open\(items,\{restoreId,startParked:restoreId===null&&M\.isParkingEnabled\(\)\}\)/,'new screens open parked');
assert.match(fn('screen'),/Parked\. Press '.*your switch.*the Select switch.*to start scanning\./);
assert.match(fn('mainMenu'),/Wait for the highlight and press your switch to choose/);
assert.match(fn('controlHelp'),/Next switch moves the highlight, Select switch chooses on release/);
assert.match(vendor,/createChoiceScan\(options\) \{ return opensParked\(api, options\); \}/,'scan-manager is current with upstream');
assert.match(vendor,/function sayable\(text\)/,'platform is current with upstream');
assert.match(vendor,/upstream: platform\.js[\s\S]*upstream: scan-status-badge\.js[\s\S]*upstream: choice-scan\.js[\s\S]*upstream: scan-manager\.js[\s\S]*upstream: voice-manager\.js/);
assert.match(vendor,/MIT License/,'attribution kept');
// The record exists and is honest about what is untested.
assert.match(readme,/## Accessibility record/);assert.match(readme,/\*\*Physical switch compatibility:\*\* the developer connected physical accessibility switches and confirmed the game works with them/);
assert.match(readme,/developer-reported hardware functional check, not an independently observed device-specific test matrix/);
console.log('PASS Switch accessibility contract: settings, pause, help, exit, keys, targets and the vendored scan bundle');


 // SW01: a gameplay "pause" is not the emergency menu.
 assert.match(fn('tagTeam'),/a\('hold-team','Put the team on hold'/);
 const pausePredicate=fn('screen').match(/choices\.some\((x=>x\.id==='pause'&&\/[^\n]+?\/i\.test\(x\.label\))\)/);
 assert.ok(pausePredicate,'only the actual Pause action suppresses the fallback');
 const vm=require('node:vm'),isPause=vm.runInNewContext(pausePredicate[1]);
 assert.equal(isPause({id:'pause',label:'Put the team on hold'}),false);
 assert.equal(isPause({id:'pause',label:'Pause / help'}),true);
 assert.equal(isPause({id:'pause',label:'Pause / settings'}),true);
 assert.equal(isPause({id:'pause',label:'Pause'}),true);
 assert.match(fn('screen'),/if\(fresh\)\{tagPromoLoadToken\+\+;/,'fresh navigation invalidates pending tag dialogue');
 
 // Exercise the actual asynchronous loading function with controlled bank completion.
 async function checkTagPromoNavigation(){
  const c={id:'tag1',status:'signed'},career={tagBookings:{fixtures:[c]}};
  const loads=[],writes=[],begins=[],shown=[];
  let currentCareer=career,menu,resume,throwBegin=false;
  const sandbox={console:{error(){}},s:()=>currentCareer,a:(id,label,run)=>({id,label,run}),
   screen:(title,body,choices)=>{sandbox.tagPromoLoadToken++;menu={title,choices};},
   pause:ret=>{sandbox.tagPromoLoadToken++;resume=ret;menu={title:'Pause',choices:[]};},
   tagPromoStart:()=>{sandbox.tagPromoLoadToken++;menu={title:'Before the match',choices:[]};},
   tagPromo:(fixture,st)=>shown.push(st),
   TP:{bankIds:(fixture,id)=>[id],begin:(state,id,o)=>{begins.push(o);if(throwBegin)throw Error('test');return {format:o.format};}},
   TB:{promoState:(state,id,st)=>writes.push(st)},
   window:{OfficePromoBanks:{load:ids=>new Promise(resolve=>loads.push({ids,resolve}))}},
   tagPromoLoadToken:0};
  const load=vm.runInNewContext(fn('loadTagPromo')+'\nloadTagPromo',sandbox);
  const press=id=>menu.choices.find(x=>x.id===id).run();
  const first=load(c,'faceoff:one');await Promise.resolve();
  press('cancel');loads[0].resolve([]);await first;
  assert.equal(menu.title,'Before the match');assert.equal(writes.length,0);assert.equal(begins.length,0);
  const second=load(c,'faceoff:two');await Promise.resolve();
  press('pause');loads[1].resolve([]);await second;
  assert.equal(menu.title,'Pause');assert.equal(writes.length,0);
  const third=resume();await Promise.resolve();loads[2].resolve(['dialogue']);await third;
  assert.equal(writes.length,1);assert.equal(shown.length,1);assert.equal(begins[0].answerer,'two');
  const stale=load(c,'faceoff:one');await Promise.resolve();
  const latest=load(c,'solo:two');await Promise.resolve();
  loads[3].resolve([]);await stale;assert.equal(writes.length,1);
  loads[4].resolve([]);await latest;assert.equal(writes.length,2);assert.equal(shown[1].format,'solo');
  const changed=load(c,'solo:one');await Promise.resolve();
  currentCareer={tagBookings:{fixtures:[{...c}]}};
  loads[5].resolve([]);await changed;assert.equal(writes.length,2);
  currentCareer=career;throwBegin=true;
  const failed=load(c,'solo:one');await Promise.resolve();loads[6].resolve([]);await failed;
  assert.equal(menu.title,'Microphone unavailable');assert.equal(writes.length,2);
  throwBegin=false;const retried=press('retry');await Promise.resolve();loads[7].resolve([]);await retried;
  assert.equal(writes.length,3);
  console.log('PASS SW01 tag promo cancellation, pause/resume, stale requests, career changes and retry');
 }
 checkTagPromoNavigation().catch(e=>{console.error(e);process.exitCode=1;});


// SWA02: the required upstream iOS first-gesture unlock is present before app code.
// Real module, controlled speech engine: verifies the unlock runs only once.
{
 const html=read('switch/index.html'),unlock=read('switch/vendor/ios-audio-fix.js');
 assert.ok(html.indexOf('src="switch/vendor/ios-audio-fix.js"')>=0);
 assert.ok(html.indexOf('src="switch/vendor/ios-audio-fix.js"')<html.indexOf('src="switch/app.js"'));
 assert.match(unlock,/MIT License/);
 const events=new Map(),spoken=[];
 function Utterance(text){this.text=text;}
 const window={speechSynthesis:{speaking:false,speak:u=>spoken.push(u)}};
 const document={addEventListener:(type,fn)=>events.set(type,fn),removeEventListener:(type,fn)=>{if(events.get(type)===fn)events.delete(type);}};
 const context={window,document,SpeechSynthesisUtterance:Utterance};
 require('node:vm').runInNewContext(unlock,context);
 assert.ok(events.has('keydown')&&events.has('touchstart')&&events.has('click'));
 events.get('keydown')();
 assert.equal(spoken.length,1);assert.equal(spoken[0].volume,0);
 assert.equal(events.size,0);
 require('node:vm').runInNewContext(unlock,context);
 assert.equal(events.size,0,'module is idempotent');
 console.log('PASS SWA02 mobile first-interaction speech unlock');
}


// SWA02: actual Help routing, with a simulated same-origin speaker and local fallback.
async function checkHelpRouting(){
 for(const mode of ['hub-speaker','hub-voice','external','standalone','speaker-error']){
  const calls=[],notices=[],holds=[],ticket={finished:Promise.resolve({reason:mode==='speaker-error'?'error':'end'})};
  const V={speak:(message,options)=>{calls.push({type:'local',message,options});return ticket;}};
  const window={location:{origin:'https://game.example'}};
  const service={help:(fallback,message)=>{calls.push({type:'hub',message});return mode==='hub-voice'?fallback():ticket;}};
  if(mode==='standalone')window.parent=window;
  else if(mode==='external')window.parent=Object.defineProperty({},'location',{get(){throw Error('cross origin');}});
  else window.parent={location:window.location,NarbeCommunicationSpeech:service};
  const context={window,V,items:[],scan:{holdForSpeech:t=>holds.push(t)},showNotice:n=>notices.push(n),setTimeout:()=>1,clearTimeout(){}};
  require('node:vm').runInNewContext(fn('requestHelp')+'\nlet helpTicket=null,helpNoticeTimer=null;requestHelp();',context);
  // Promise.resolve in the VM assimilates a host-realm ticket asynchronously.
  // Wait for the microtask checkpoint rather than assuming one Promise turn.
  await new Promise(setImmediate);
  assert.deepEqual(calls.map(c=>c.type),mode==='hub-voice'?['hub','local']:['hub-speaker','speaker-error'].includes(mode)?['hub']:['local']);
  assert.ok(calls.every(c=>c.message==='I need help, please! I need help, please!'));
  for(const c of calls.filter(c=>c.type==='local'))assert.equal(c.options.force,true);
  assert.equal(holds[0],ticket);
  assert.match(notices.at(-1),mode==='speaker-error'?/could not be confirmed/:/message spoken/);
 }
 console.log('PASS SWA02 Help transport, forced local fallback and failure reporting');
}
checkHelpRouting().catch(e=>{console.error(e);process.exitCode=1;});

// HUB-A02b: exercise actual receiver and resolver in isolation.
{
 const vm=require('node:vm'),parent={},body={dataset:{}},picture={hidden:false};let resets=0;
 const ctx={window:{parent},location:{origin:'https://southernadd-cmyk.github.io'},document:{body},localStorage:{getItem:()=>null},profileStorage:{getItem:()=>null},betaDisplay:{reset:()=>resets++},$:()=>picture,broadcastPicture:true};
 const block=app.slice(app.indexOf("const APPEARANCE_KEY="),app.indexOf("function cycleVisual("));
 vm.runInNewContext(block+';this.receive=receiveHubDisplay;this.apply=applyAppearance;this.motion=motionPicture;',ctx);
 const settings={highContrast:true,largeText:true,reducedMotion:true,highlight:'pink'},message={source:parent,origin:ctx.location.origin,data:{type:'switch-hub-display-settings-changed',settings}};
 ctx.apply();assert.equal(body.dataset.highlightColor,'default');ctx.receive({...message,source:{}});assert.equal(body.dataset.highlightColor,'default');ctx.receive({...message,origin:'https://invalid.example'});assert.equal(body.dataset.highlightColor,'default');ctx.receive({...message,data:{...message.data,settings:{...settings,highlight:'invalid'}}});assert.equal(body.dataset.highlightColor,'default');
 ctx.receive(message);assert.equal(body.dataset.highlightColor,'pink');assert.equal(body.dataset.uiSize,'large');assert.equal(body.dataset.textColor,'white');assert.equal(ctx.motion(),false);assert.equal(resets,1);assert.equal(picture.hidden,true);
 ctx.receive({...message,data:{...message.data,settings:{highContrast:false,largeText:false,reducedMotion:false,highlight:'cyan'}}});assert.equal(body.dataset.highlightColor,'cyan');assert.equal(body.dataset.uiSize,'default');assert.equal(body.dataset.textColor,'default');assert.equal(ctx.motion(),true);
 console.log('PASS Switch Hub display preference receiver');
}
