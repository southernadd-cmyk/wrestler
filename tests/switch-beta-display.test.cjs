'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const commands=[],listeners={},frame={contentWindow:{postMessage:(d,origin)=>commands.push({d,origin})},setAttribute(){},remove(){}};
const host={dataset:{},replaceChildren(){},hidden:false};
const window={addEventListener:(k,fn)=>listeners[k]=fn};
vm.runInNewContext(read('switch/beta-display.js'),{window,document:{createElement:()=>frame},location:{origin:'https://example.test'},setTimeout:()=>1,clearTimeout(){},console});
const v=window.OfficeSwitchBeta.create(host,()=>assert.fail('unexpected failure'));
const m={o:{},r:{getState:()=>7},graph:{events:[]}},run={},contract={id:'match'},career={};
v.prepare(run,m,null,contract,career);
const message=type=>listeners.message({source:frame.contentWindow,origin:'https://example.test',data:{type}});
v.setQuality('low');message('beta-ready');assert.equal(commands[0].d.action,'switch-init');assert.equal(commands[0].d.quality,'low');
message('switch-display-ready');
v.setQuality('standard');assert.equal(commands.at(-1).d.action,'switch-quality');assert.equal(commands.at(-1).d.quality,'standard');
v.setQuality('invalid');assert.equal(commands.at(-1).d.quality,'standard');
m.graph.events.push({id:'clothesline',seq:1});
const line={who:'pbp',text:'Clothesline!'};
v.record(m,null,line);v.show();const ticket=v.speak(line);assert.ok(ticket.started&&ticket.finished);
assert.equal(commands.at(-1).d.action,'switch-line');
assert.equal(commands.at(-1).d.events[0].id,'clothesline');
listeners.message({source:frame.contentWindow,origin:'https://example.test',data:{type:'switch-display-done',requestId:commands.at(-1).d.requestId}});
v.pause();assert.equal(commands.at(-1).d.action,'switch-pause');
assert.equal(frame.tabIndex,-1);
assert.match(read('assets/js/lab-live.js'),/if\(!buffer.length\)\{if\(switchDisplay\)return 0/);
console.log('PASS read-only Switch BETA-VISION transport and renderer refill guard');

// Actual screen orchestration, speech sequencing and visual transport.
// Controlled DOM and renderer adapters; Chromium covers the actual canvas.
async function screenSync(tts){
 const app=read('switch/app.js');
 const extract=(from,to)=>{const a=app.indexOf(from),b=app.indexOf(to,a);assert.ok(a>=0&&b>a);return app.slice(a,b);};
 const screen=extract('function screen(','// Visual information is supplementary');
 const narrate=extract('function narrateMatch(', '\ninput=keyboardNavigation?');
 const picture=extract(' try{picture.hidden=!(motionPicture()'," $('portrait').hidden=");
 const sent=[],handlers={},frame={contentWindow:{postMessage:d=>sent.push(d)},setAttribute(){},remove(){}};
 const host={dataset:{},replaceChildren(){},hidden:false};
 const nodes=new Map(),$=id=>id==='broadcastPicture'?host:(nodes.has(id)?nodes.get(id):(nodes.set(id,{textContent:'',replaceChildren(){}}),nodes.get(id)));
 const document={createElement:tag=>tag==='iframe'?frame:{dataset:{},append(){}}};
 const window={addEventListener:(k,fn)=>handlers[k]=fn};
 const context={window,document,location:{origin:'https://example.test'},setTimeout:()=>1,clearTimeout(){},console};
 vm.runInNewContext(read('switch/beta-display.js')+'\n'+read('switch/booth-speech.js'),context);
 let spoken=0;
 const V={getSettings:()=>({ttsEnabled:tts,rate:1,pitch:1}),getEnglishVoices:()=>[],getCurrentVoice:()=>null,
  speak(){spoken++;return {started:Promise.resolve(true),finished:Promise.resolve({reason:'end',started:true}),cancel(){}};}};
 const betaDisplay=window.OfficeSwitchBeta.create(host,()=>assert.fail('unexpected failure'));
 const boothSpeech=window.OfficeBoothSpeech.create(V);
 const m={o:{},r:{getState:()=>7},graph:{events:[]}},run={M:m,cid:'match'},career={card:[{id:'match'}]};
 betaDisplay.prepare(run,m,null,career.card[0],career);
 const receive=(type,extra={})=>handlers.message({source:frame.contentWindow,origin:context.location.origin,data:{type,...extra}});
 receive('beta-ready');receive('switch-display-ready');
 const line={who:'pbp',text:'Clothesline!'};betaDisplay.record(m,null,line);
 const scanStates=[];
 vm.runInNewContext([
  "let narrationLock=null,tagPromoLoadToken=0,refreshSettings=null,screenNotice='',items=[],broadcastPicture=true,pictureFailed=false;const motionPicture=()=>broadcastPicture;",
  "const keyboardNavigation=false,broadcastHeld=new Set(),s=()=>career,tagEngine=()=>null,drawPicture=()=>{},showNotice=()=>{},statusSpeech=()=>'',summary=()=>'',noticeText=()=>'',saveSpeech=()=>[],restoreNavigation=()=>null,stopNarration=()=>{},choose=()=>{},input={cancel(){}},a=(id,label,run)=>({id,label,run}),M={isParkingEnabled:()=>false,getSettings:()=>({autoScan:true})},scan={open(){},setItems(){},setSuspended(v){scanStates.push(v)},getState:()=>({parked:false,id:null}),announceCurrent(){}};",
  "function renderPresentation(title,body,portrait,scene,kicker){const picture=$('broadcastPicture');"+picture+"}",
  narrate,screen,
  "screen('At ringside','Clothesline!',[{id:'pause',label:'Pause / help',run(){}}],{scene:{picture:true},speechParts:[line]});"
 ].join('\n'),{...context,V,betaDisplay,boothSpeech,$,active:run,career,line,scanStates});
 for(let i=0;i<12;i++)await Promise.resolve();
 const command=sent.find(c=>c.action==='switch-line');
 assert.ok(command,'visual line sent with TTS '+tts);
 assert.ok(!sent.some(c=>c.action==='switch-pause'),'no premature visual pause with TTS '+tts);
 assert.equal(spoken,tts?1:0);
 if(tts)assert.equal(scanStates.at(-1),true,'speech keeps scan suspended until visual acknowledgement');
 else assert.deepEqual(scanStates,[],'disabled speech never suspends scan');
 receive('switch-display-done',{requestId:command.requestId});
 for(let i=0;i<12;i++)await Promise.resolve();
 if(tts)assert.equal(scanStates.at(-1),false,'scan resumes after visual and speech complete');
 assert.ok(!sent.some(c=>c.action==='switch-pause'),'successful line does not interrupt renderer');
}
(async()=>{await screenSync(false);await screenSync(true);console.log('PASS Switch screen synchronisation with speech off and on');})().catch(e=>{console.error(e);process.exitCode=1;});
