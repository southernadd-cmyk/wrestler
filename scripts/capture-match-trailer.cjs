'use strict';
// Capture the production BETA-VISION renderer, with normal match engine decisions.
// The framing page is capture-only; no changes to the engine or shipped UI.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const out=path.resolve('match-trailer'),base='http://127.0.0.1:8765/';
fs.mkdirSync(out,{recursive:true});
const W=1280,H=720;
const ff=(...args)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});
const duration=f=>Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',f],{encoding:'utf8'}));
const capturePage=`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#080e1e;overflow:hidden}iframe{border:0;width:100vw;height:100vh;display:block}</style><iframe id="ring" allow="autoplay" src="../ring-animation-lab.html?view=match&beta=1&w=rex&f=silas&promotion=crown&plan=story&finish=win_clean&minutes=5&slot=mid&seed=2718&cornerJob=support&rivalCorner=auto&speed=1&sfx=0"></iframe><script>
const ring=document.querySelector('#ring');window.events=[];window.captureDone=false;window.failure=null;
const send=(action,extra={})=>ring.contentWindow.postMessage({type:'beta-command',action,...extra},location.origin);
let last='',token=null,started=false;
window.addEventListener('message',e=>{
 if(e.source!==ring.contentWindow||e.origin!==location.origin)return;
 const d=e.data;
 if(d?.type==='beta-ready'&&!started){started=true;send('start',{moment:'match',sound:false,crt:true,speed:1});return;}
 if(d?.type==='beta-error'){window.failure=d.message;return;}
 if(d?.type!=='beta-state')return;
 const s=d.state, row=s.rows?.at(-1), signature=[s.mode,s.clock,s.action,row?.text,s.choice?.token].join('|');
 if(signature!==last){last=signature;window.events.push({at:Date.now(),mode:s.mode,clock:s.clock,action:s.action,text:row?.text||'',kind:row?.kind||'',big:!!row?.big,choice:s.choice?.title||null});}
 if(s.choice&&s.choice.token!==token){token=s.choice.token;const o=s.choice.options.find(x=>['home','protect','cut','job','stop'].includes(x.id))||s.choice.options[0];if(o)setTimeout(()=>send('choose',{id:o.id,token:s.choice.token}),150);}
 if(s.mode==='debrief'&&s.result){window.captureDone=true;window.finalResult=s.result;}
});
</script>`;
fs.writeFileSync(path.join(out,'capture.html'),capturePage);
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 let events=[],result,closedAt;
 const raw=path.join(out,'full-match.webm');
 try{
  // Use genuine logo from the start screen, not retyped branding.
  const tc=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:2});
  const title=await tc.newPage();await title.goto(base);await title.locator('[data-title="new"]').waitFor();await title.locator('#startHeading').waitFor();
  await title.evaluate(()=>document.fonts.ready);
  await title.locator('#startHeading').screenshot({path:path.join(out,'logo.png')});await tc.close();
  // Canvas fills a normal 720p capture. Record at normal playback speed.
  const ctx=await browser.newContext({viewport:{width:W,height:H},recordVideo:{dir:path.join(out,'raw'),size:{width:W,height:H}},deviceScaleFactor:1});
  const page=await ctx.newPage();await page.goto(base+'match-trailer/capture.html');
  await page.waitForFunction(()=>window.captureDone||window.failure,{},{timeout:300000});
  const state=await page.evaluate(()=>({events:window.events,result:window.finalResult,error:window.failure}));
  if(state.error)throw Error(state.error);
  events=state.events;result=state.result;
  await page.waitForTimeout(1600);
  const video=page.video();closedAt=Date.now();await ctx.close();await video.saveAs(raw);
  if(!result||!events.some(e=>e.mode==='live'))throw Error('No completed real match');
  // Real title-screen logo and ticket-like closing card; no fake UI or reviews.
  const html=`<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;width:1280px;height:720px;background:repeating-linear-gradient(0deg,#101633 0,#101633 31px,#141c3c 32px);display:grid;place-items:center;font:bold 28px Arial,sans-serif;color:#151722}.ticket{width:900px;background:#f1e5c1;padding:36px 48px;text-align:center;border:5px solid #13172c;box-shadow:12px 12px #080d21;position:relative;background-image:radial-gradient(#9a875b55 0.8px,transparent 0.8px);background-size:6px 6px}.ticket img{width:76%;max-height:170px;object-fit:contain}.sub{letter-spacing:7px;font-size:24px;margin:10px 0 24px}.line{border-top:3px solid #161822;padding:20px 0;font-size:30px}.cta{background:#f2c138;border:3px solid #121520;box-shadow:4px 4px #121520;padding:18px;font-size:36px;color:#191a20}.url{font: bold 24px Arial,sans-serif;margin:20px 0 0}</style><div class="ticket"><img src="logo.png"><div class="sub">WRESTLING MANAGEMENT</div><div class="line">The matches are scripted. The people aren’t.</div><div class="cta">PLAYTESTERS WANTED · FREE TO PLAY</div><div class="url">southernadd-cmyk.github.io/wrestler/</div></div>`;
  fs.writeFileSync(path.join(out,'end.html'),html);
  const p=await browser.newPage({viewport:{width:W,height:H}});await p.goto(base+'match-trailer/end.html');await p.evaluate(()=>document.querySelector('img').decode());await p.screenshot({path:path.join(out,'end.png')});await p.close();
 }finally{await browser.close();}
 const seconds=duration(raw),time=e=>Math.max(0,seconds-(closedAt-e.at)/1000);
 const live=events.filter(e=>e.mode==='live'&&!e.choice),finish=events.find(e=>e.mode==='result')||events.find(e=>e.mode==='debrief');
 if(live.length<8||!finish)throw Error('Incomplete match action timeline');
 const first=time(live[0]),last=time(finish),span=last-first;
 if(span<27)throw Error('Insufficient moving match footage: '+span);
 // Choose chronologically spaced real events with big-move priority.
 // Keep 6-second stretches, not stills. Retain an actual finish sequence.
 const ranges=[];let prev=first-7;
 for(const fraction of [0,.24,.48,.72]){
  const target=first+fraction*(span-7);
  const options=live.filter(e=>time(e)>=prev+6.5&&time(e)<=last-7&&Math.abs(time(e)-target)<Math.max(8,span*.13));
  options.sort((a,b)=>((b.big?5:0)+( /pin|slam|suplex|kick|throw|powerbomb|lariat|spear|driver|drop|reversal/i.test(b.text)?3:0)-Math.abs(time(b)-target)*.3)-((a.big?5:0)+(/pin|slam|suplex|kick|throw|powerbomb|lariat|spear|driver|drop|reversal/i.test(a.text)?3:0)-Math.abs(time(a)-target)*.3));
  const t=Math.min(last-7,Math.max(first,prev+6.1,(options.length?time(options[0])-1:target)));
  ranges.push([t,6]);prev=t;
 }
 ranges.push([Math.max(first,last-5.2),6]);
 if(ranges.some(([t,n],i)=>t+n>seconds||i&&t<ranges[i-1][0]+ranges[i-1][1]-.1))throw Error('Overlapping or out-of-bounds edits '+JSON.stringify(ranges));
 const clips=[];
 for(const [i,[start,n]] of ranges.entries()){
  const clip=path.join(out,'action-'+i+'.mp4');
  ff('-ss',String(start),'-i',raw,'-t',String(n),'-an','-vf','fps=30,scale=1280:720:flags=lanczos,format=yuv420p','-c:v','libx264','-preset','fast','-crf','18',clip);clips.push(clip);
 }
 const end=path.join(out,'end.mp4');
 ff('-loop','1','-framerate','30','-i',path.join(out,'end.png'),'-t','4','-an','-vf','format=yuv420p','-c:v','libx264','-preset','fast','-crf','18',end);clips.push(end);
 const list=path.join(out,'concat.txt');fs.writeFileSync(list,clips.map(p=>"file '"+p+"'").join('\n')+'\n');
 const final=path.join(out,'the-office-match-trailer.mp4');ff('-f','concat','-safe','0','-i',list,'-c','copy','-movflags','+faststart',final);
 const length=duration(final);if(Math.abs(length-34)>.5)throw Error('Unexpected edit length '+length);
 fs.writeFileSync(path.join(out,'capture-receipt.json'),JSON.stringify({duration:length,sourceDuration:seconds,ranges,events,result,method:'Actual seeded match, normal playback speed. Silent browser capture; no simulated screenshots.'},null,2));
 console.log('Verified '+length+' second trailer; actual match played to result, '+events.length+' engine updates.');
})().catch(e=>{console.error(e);process.exitCode=1;});
