'use strict';
// Promotional edit of the real game, including the actual planning and promo UI.
// The only authored screens are the labelled age comparison and end card.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const out=path.resolve('match-trailer'),base='http://127.0.0.1:8765/';
fs.mkdirSync(out,{recursive:true});
const W=1280,H=720,viewport={width:W,height:H},clips=[],receipt=[];
const ff=(...args)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});
const duration=f=>Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',f],{encoding:'utf8'}));
const pause=(p,n)=>p.waitForTimeout(n);
let browser;
async function record(name,fn){
 const ctx=await browser.newContext({viewport,deviceScaleFactor:1,recordVideo:{dir:path.join(out,'raw'),size:viewport}});
 const p=await ctx.newPage();p.setDefaultTimeout(20000);
 let ranges,ended,raw=path.join(out,name+'.webm');const video=p.video();
 try{ranges=await fn(p);ended=Date.now();}finally{await ctx.close();if(video)await video.saveAs(raw);}
 const d=duration(raw);
 for(const [label,start,len] of ranges){
  const offset=d-(ended-start)/1000;
  if(offset<-.4||offset+len>d+.4)throw Error('Bad video range '+label+' '+offset+' / '+d);
  const clip=path.join(out,label+'.mp4');
  ff('-ss',String(Math.max(0,offset)),'-i',raw,'-t',String(len),'-an','-vf','fps=30,scale=1280:720,format=yuv420p','-c:v','libx264','-preset','fast','-crf','18',clip);
  const got=duration(clip);if(Math.abs(got-len)>.4)throw Error('Incomplete clip '+label+': '+got);
  clips.push({label,clip});receipt.push({label,source:name,offset,len});
 }
}
async function fresh(p){
 await p.goto(base,{waitUntil:'domcontentloaded'});
 await p.locator('[data-title="new"]').click();
 await p.locator('#modal [data-dlg="identity-save"]').click();
 await p.locator('#app').waitFor({state:'visible'});
}
async function render(p,screen){await p.evaluate(s=>window.OfficeUI.go(s),screen);await p.locator('#view .screen').waitFor();await p.evaluate(()=>document.fonts.ready);await pause(p,500);}
function file(name,html){fs.writeFileSync(path.join(out,name),html);}
const skin=`*{box-sizing:border-box}body{margin:0;background:#11182f;color:#f5e4b4;font-family:Arial,sans-serif;width:1280px;height:720px;overflow:hidden}h1{font-size:52px;line-height:1;margin:0}h2{font-size:30px} .paper{background:#ecdfb7;color:#1b223b;border:5px solid #090f21;box-shadow:9px 9px #080e1d;background-image:radial-gradient(#927a5533 .8px,transparent .8px);background-size:6px 6px}.small{font-size:19px;letter-spacing:4px;font-weight:bold;color:#ebc25d}.url{font-size:25px;font-weight:bold}`;
(async()=>{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 // Actual start-screen logo and the game's three authored age variants.
 const tc=await browser.newContext({viewport,deviceScaleFactor:2});const title=await tc.newPage();
 await title.goto(base);await title.locator('[data-title="new"]').waitFor();await title.evaluate(()=>document.fonts.ready);
 await title.locator('#startHeading').screenshot({path:path.join(out,'logo.png')});
 const ages=await title.evaluate(()=>['young','middle','old'].map(b=>window.OfficePortraits.portraitFrame('rex',b).fileUrl));
 await tc.close();
 // Real full-frame renderer. Editorial commentary is populated by genuine
 // engine messages, never written in advance or used to fake an outcome.
 file('ring.html',`<!doctype html><meta charset="utf-8"><style>${skin} iframe{border:0;width:100%;height:100%;display:block}.caption{position:absolute;bottom:0;left:0;right:0;padding:12px 24px;background:#11182feb;border-top:3px solid #e7be57;font-size:24px;line-height:1.18;font-weight:bold;min-height:80px;pointer-events:none}.caption small{font-size:17px;color:#f4c75c;letter-spacing:2px;display:block;margin-bottom:5px}</style><iframe id="ring" allow="autoplay"></iframe><div class="caption" id="caption"><small id="speaker">BETA-VISION</small><span id="line"></span></div><script>
 const ring=document.querySelector('#ring'),params=new URLSearchParams(location.search);
 window.events=[];window.state=null;window.failure=null;window.done=false;
 const send=(action,extra={})=>ring.contentWindow.postMessage({type:'beta-command',action,...extra},location.origin);
 let started=false,last='',token=null;
 window.addEventListener('message',e=>{
  if(e.source!==ring.contentWindow||e.origin!==location.origin)return;
  const d=e.data;
  if(d?.type==='beta-ready'&&!started){started=true;send('start',{moment:'match',sound:false,crt:true});return;}
  if(d?.type==='beta-error'){window.failure=d.message;return;}
  if(d?.type!=='beta-state')return;
  const s=d.state;window.state=s;const row=s.rows?.at(-1);
  const signature=[s.mode,s.clock,s.action,row?.text,s.choice?.token].join('|');
  if(signature!==last){last=signature;window.events.push({at:Date.now(),mode:s.mode,clock:s.clock,text:row?.text||s.action,kind:row?.kind||'',big:!!row?.big});}
  document.querySelector('#speaker').textContent=(row?.speaker?.name||'BETA-VISION')+'  /  '+s.clock;
  document.querySelector('#line').textContent=row?.text||s.action||'';
  if(s.choice&&s.choice.token!==token){token=s.choice.token;const o=s.choice.options.find(x=>['home','protect','cut','job','stop'].includes(x.id))||s.choice.options[0];if(o)setTimeout(()=>send('choose',{id:o.id,token:s.choice.token}),150);}
  if(s.mode==='debrief'&&s.result){window.done=true;window.result=s.result;}
 });
 const q=new URLSearchParams({view:'match',beta:'1',w:'rex',f:'silas',promotion:'crown',plan:'story',finish:'win_clean',minutes:'5',slot:'mid',seed:'2718',cornerJob:'none',rivalCorner:'none',speed:'1',sfx:'0'});
 for(const [k,v] of params)q.set(k,v);ring.src='../ring-animation-lab.html?'+q;
 window.skip=()=>send('skip');
 </script>`);
 // Actual match, with chronological action and finish; no pause at choices.
 await record('singles',async p=>{
  await p.goto(base+'match-trailer/ring.html');
  await p.waitForFunction(()=>window.state?.active||window.failure,{},{timeout:30000});
  await p.evaluate(()=>window.skip());
  await p.waitForFunction(()=>window.state?.mode==='live'||window.failure,{},{timeout:30000});
  const start=Date.now();await pause(p,7500);
  await p.waitForFunction(()=>window.done||window.failure,{},{timeout:270000});
  const x=await p.evaluate(()=>({events:window.events,result:window.result,error:window.failure}));
  if(x.error||!x.result)throw Error(x.error||'Match did not finish');
  const finish=x.events.find(e=>e.mode==='result');
  if(!finish)throw Error('Missing actual finish');
  const late=finish.at-4800;
  if(late<start+7500)throw Error('Too little match action');
  file('singles-receipt.json',JSON.stringify(x,null,2));
  await pause(p,1200);
  return [['opening-action',start,7],['finish-action',late,5]];
 });
 console.log('Captured real singles action and finish.');
 // Match planning: real match desk and production UI choices.
 await record('planning',async p=>{
  await fresh(p);
  await p.evaluate(()=>{const G=window.OfficeGame;G.fresh();const s=G.S;const err=G.sign('rex');if(err)throw Error(err);s.card.push({id:'trailer-planning',pid:'crown',wid:'rex',rid:'silas',slot:'main',minutes:14,purse:420,finish:'win_clean',eventAbs:G.abs()});G.save();window.OfficeUI.go('desk');});
  await p.locator('#continue').click();await p.locator('#tv .match-desk-sheet').waitFor();
  await p.locator('#tv [data-structure="kings_road"]').waitFor();
  const start=Date.now();await pause(p,1700);
  await p.locator('#tv [data-structure="kings_road"]').click();
  await p.waitForFunction(()=>window.OfficeUI.night.plan.room?.structurePlanning===true);
  await pause(p,1800);
  await p.locator('#tv [data-room="plan_technical"]').click();
  await pause(p,2800);return [['planning',start,6]];
 });
 // Promo duel: use the same valid booked-match fixture as the existing browser
 // journeys, then open and play the genuine production microphone scene.
 await record('promos',async p=>{
  await fresh(p);
  await p.evaluate(()=>{
   const G=window.OfficeGame,s=G.S;s.cash=99999;s.rep=65;const err=G.sign('rex');if(err)throw Error(err);
   const w=G.W('rex'),f=G.F('silas'),pr=G.P('crown');
   const c={id:'trailer-promo',wid:w.id,rid:f.id,pid:pr.id,slot:'mid',minutes:12,purse:420,finish:'win_clean',eventAbs:G.abs()};
   s.card=[c];G.save();const room=window.OfficeRoom.begin(c,w,f,pr,{recent:[],threads:[],heat:0,rehearsed:G.rehearsed(w)});
   for(let i=0;room.stage!=='done'&&i<30;i++){const a=window.OfficeRoom.options(room);if(!a.length)throw Error('No meeting choices');const want={board:'board_ok',review:'review_ok',curtain:'talk_none'}[room.stage];window.OfficeRoom.act(room,(a.find(o=>o.id===want)||a[0]).id);}
   if(room.stage!=='done'||!room.sheet)throw Error('Incomplete promo fixture');room.sheet.skipPromo=false;
   const plan={cid:c.id,room,sheet:room.sheet,confirmed:true,game:room.sheet.game,leash:room.sheet.leash||'script',talk:room.sheet.talk};
   localStorage.setItem('the-office-v23-match',JSON.stringify({queue:[c.id],i:0,speed:'normal',results:[],before:window.OfficeNightReport.capture(s),stage:'meeting',plan,promo:null,mouth:{cid:c.id,id:'none'},past:[]}));
  });
  await p.reload();await p.locator('[data-title="load"]').click();
  await p.locator('#tv [data-tv="promos"]').click();
  const duel=p.locator('#tv [data-segment="duel"]');if(await duel.count())await duel.click();
  const mic=p.locator('#tv [data-mic]:visible');await mic.first().waitFor();
  const start=Date.now();await pause(p,2200);const preferred=p.locator('#tv [data-mic="proof"]:visible');
  await (await preferred.count()?preferred:mic.first()).click();await pause(p,4800);
  return [['promos',start,7]];
 });
 // A genuine animated entrance event selected from the existing lab catalogue.
 await record('entrance-event',async p=>{
  await p.goto(base+'match-trailer/ring.html?stuntPreview=voice-eager&stuntResult=yes&stuntSide=w');
  await p.waitForFunction(()=>window.events.some(e=>/mobility scooter/i.test(e.text))||window.failure,{},{timeout:45000});
  const start=Date.now();await pause(p,6200);return [['entrance-event',start,6]];
 });
 // Genuine production BETA-VISION view, including its real live commentary,
 // layout progress and ringside choices, rather than an invented broadcast UI.
 await record('commentary',async p=>{
  await p.goto(base+'beta-vision-preview.html');const frame=p.frameLocator('#feed').frameLocator('#frame');
  await frame.locator('canvas#arena').waitFor({state:'visible'});
  for(let i=0;i<10;i++){const silent=frame.locator('#betaAudioSilent'),skip=frame.locator('#betaSkipEntrance');if(await silent.isVisible())await silent.click();if(await skip.isVisible())await skip.click();if((await p.locator('#clock').innerText()).trim().match(/^(?!00:00)\d+:\d+$/))break;await pause(p,500);}
  await p.waitForFunction(()=>document.querySelector('#clock')?.textContent?.match(/^(?!00:00)\d+:\d+$/),{},{timeout:30000});
  const start=Date.now();
  for(let i=0;i<15;i++){const choice=p.locator('#liveOptions button:visible:not([disabled])').first();if(await choice.isVisible())await choice.click();await pause(p,500);}
  return [['commentary',start,7]];
 });
 // A real tag team is formed in the career and the actual tag division opened.
 await record('tag-teams',async p=>{
  await fresh(p);await p.evaluate(()=>{const G=window.OfficeGame;G.S.cash=100000;for(const id of ['kit','sol']){const e=G.sign(id);if(e)throw Error(e);}const created=window.OfficeTagTeams.create(G.S,'kit','sol','Kit & Sol');if(!created.team)throw Error('Tag team creation failed');G.save();});
  await render(p,'tagteams');const start=Date.now();await pause(p,2500);await render(p,'tagpyramid');await pause(p,3000);return [['tag-teams',start,5]];
 });
 // Separate real four-person tag simulation; both teams enter and wrestle.
 await record('tag-action',async p=>{
  await p.goto(base+'match-trailer/ring.html?tag=1&w=kit&f=night&wp=sol&seed=43');
  await p.waitForFunction(()=>window.state?.tag&&window.state?.active||window.failure,{},{timeout:40000});
  await p.evaluate(()=>window.skip());await p.waitForFunction(()=>window.state?.mode==='live'&&window.state?.tag||window.failure,{},{timeout:40000});
  const ok=await p.evaluate(()=>!!window.state?.tag&&!window.failure);if(!ok)throw Error('Tag simulation failed');
  const start=Date.now();await pause(p,7200);return [['tag-action',start,7]];
 });
 // Actual teletext UI with live page navigation.
 await record('ringfax',async p=>{
  await fresh(p);await render(p,'ringfax');await p.evaluate(()=>window.OfficeRingfax.fit());
  const start=Date.now();await pause(p,2100);
  const news=p.locator('#rf-screen .rf-index-half[data-rf-value="300"]');if(await news.count())await news.first().click();else await p.locator('#rf-screen .rf-index-half').first().click();
  await pause(p,3400);return [['ringfax',start,5]];
 });
 // The three genuine assets of one identity, intentionally presented as a
 // labelled comparison, not claimed to be a filmed decades-long career.
 file('ages.html',`<!doctype html><meta charset="utf-8"><style>${skin}main{padding:34px 44px}h1{margin:12px 0 24px;color:#f4d477}.ages{display:grid;grid-template-columns:1.618fr 1fr;gap:22px;height:450px}.old{display:grid;grid-template-columns:1.618fr 1fr;gap:14px;align-items:end}.portrait{text-align:center;padding:8px}.portrait img{height:305px;max-width:100%;object-fit:contain;image-rendering:pixelated}.old img{height:215px}.portrait b{display:block;font-size:26px;padding:8px 0}.caption{font-size:25px;margin-top:15px}</style><main><div class="small">LONG-TERM CAREERS / REX TITAN</div><h1>THE YEARS TAKE THEIR TOLL.</h1><div class="ages"><div class="paper portrait"><img src="../${ages[0]}"><b>Young</b></div><div class="old"><div class="paper portrait"><img src="../${ages[1]}"><b>Middle</b></div><div class="paper portrait"><img src="../${ages[2]}"><b>Veteran</b></div></div></div><div class="caption">Three genuine age variants of the same wrestler.</div></main>`);
 await record('aging',async p=>{await p.goto(base+'match-trailer/ages.html');await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));const start=Date.now();await pause(p,4600);return [['aging',start,4]];});
 file('end.html',`<!doctype html><meta charset="utf-8"><style>${skin}.ticket{width:920px;margin:74px auto;padding:34px;text-align:center}.ticket img{max-width:90%;max-height:150px;object-fit:contain}.cta{background:#edba30;color:#151722;padding:18px;font-size:36px;font-weight:900;border:3px solid #141722;margin:20px 0}.tagline{font-size:30px;font-weight:bold;margin:25px 0;border-top:3px solid #19213b;padding-top:20px}</style><main class="paper ticket"><img src="logo.png"><h2>WRESTLING MANAGEMENT</h2><div class="tagline">The matches are scripted. The people aren’t.</div><div class="cta">PLAYTESTERS WANTED · FREE TO PLAY</div><div class="url">southernadd-cmyk.github.io/wrestler/</div></main>`);
 await record('end',async p=>{await p.goto(base+'match-trailer/end.html');await p.evaluate(()=>document.querySelector('img').decode());const start=Date.now();await pause(p,4600);return [['end',start,4]];});
 }finally{await browser.close();}
 // Narrative order: action hook, backstage, spectacle, live broadcast,
 // territory, career longevity, finish, call to action.
 const order=['opening-action','planning','promos','entrance-event','commentary','tag-teams','tag-action','ringfax','aging','finish-action','end'];
 const list=path.join(out,'concat.txt');fs.writeFileSync(list,order.map(label=>{const c=clips.find(x=>x.label===label);if(!c)throw Error('Missing scene '+label);return "file '"+c.clip+"'";}).join('\n')+'\n');
 const final=path.join(out,'the-office-showcase-trailer.mp4');
 ff('-f','concat','-safe','0','-i',list,'-c','copy','-movflags','+faststart',final);
 const length=duration(final);if(Math.abs(length-63)>.6)throw Error('Unexpected edit duration '+length);
 file('capture-receipt.json',JSON.stringify({duration:length,order,clips:receipt,notes:'Actual live engine recordings and production UI, explicit lab entrance event and genuine age assets. Silent capture.'},null,2));
 console.log('Verified '+length+' second complete game showcase.');
})().catch(e=>{console.error(e);process.exitCode=1;});
