'use strict';
// Real browser controls, not direct calls to Switch UI functions. Engine setup
// provides a repeatable signed fixture; the test plays it from the UI.
const assert=require('node:assert/strict');
const assertChoiceVisible=require('./switch-choice-visibility.cjs');
const {chromium}=require('playwright');
const url=new URL('switch/',process.env.OFFICE_BROWSER_URL||'http://127.0.0.1:8765/').href;
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:768,height:1024}});
 const errors=[],missing=[],external=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&new URL(r.url()).origin===new URL(url).origin)missing.push(r.status()+' '+r.url());});
 // Fail on third-party network requests, as well as missing local assets.
 await page.route('**/*',route=>{const target=new URL(route.request().url());if(target.origin===new URL(url).origin||target.protocol==='data:')return route.continue();external.push(target.href);return route.abort();});
 await page.addInitScript(()=>{
  if(window!==window.top)return;
  window.switchBetaMessages=[];
  window.addEventListener('message',e=>{
   const frame=document.querySelector('#broadcastPicture iframe');
   if(frame&&e.source===frame.contentWindow&&e.origin===location.origin&&['switch-display-ready','switch-display-done','beta-error'].includes(e.data?.type))window.switchBetaMessages.push(e.data.type);
  });
  if(!localStorage.getItem('narbe-scan-settings'))localStorage.setItem('narbe-scan-settings',JSON.stringify({autoScan:true,scanSpeedIndex:0,inputSensitivityIndex:0,parking:'chosen',spaceBrake:true,waitForSpeech:false}));
  if(!localStorage.getItem('narbe-graphics-settings'))localStorage.setItem('narbe-graphics-settings',JSON.stringify({version:1,quality:'low'}));
  if(!localStorage.getItem('narbe-voice-settings'))localStorage.setItem('narbe-voice-settings',JSON.stringify({ttsEnabled:false}));
 });
 await page.goto(url);const heading=page.locator('#heading'),choice=id=>page.locator('#choices button[data-choice="'+id+'"]');
 const click=async id=>{await choice(id).click({timeout:10000});};
 const title=async value=>{await page.waitForFunction(v=>document.getElementById('heading')?.textContent===v,value);};
 const selected=()=>page.locator('#choices button.scan').getAttribute('data-choice');
 await title('Main menu');
 const fonts=await page.evaluate(async()=>{const specs=['400 20px "Atkinson Hyperlegible Next"','700 20px "Atkinson Hyperlegible Next"','400 20px "Jersey 10"','400 20px "Jersey 15"','400 20px "VT323"'];return Promise.all(specs.map(async spec=>{const faces=await document.fonts.load(spec);return faces.length>0&&faces.every(f=>f.status==='loaded');}));});
 assert.ok(fonts.every(Boolean),'all four local font families loaded, including bold body text');
 for(const size of [{width:1280,height:600},{width:1024,height:550},{width:800,height:600},{width:640,height:360}]){
  await page.setViewportSize(size);
  const fit=await page.evaluate(()=>({height:document.documentElement.scrollHeight,viewport:innerHeight,choices:[...document.querySelectorAll('#choices button')].map(b=>b.getBoundingClientRect().bottom),panels:[...document.querySelectorAll('main > header,.title-art,.brief,.decisions,.switchTicker,#controls')].map(b=>({name:b.id||b.className||b.tagName,top:b.getBoundingClientRect().top,bottom:b.getBoundingClientRect().bottom}))}));
  assert.ok(fit.height<=fit.viewport+1&&fit.choices.every(y=>y<=fit.viewport+1),'main menu must fit short landscape '+JSON.stringify({size,fit}));
 }
 // Reproduce the hub's fixed player, including the return button consuming height.
 const embedded=await browser.newPage({viewport:{width:1725,height:895}});
 try{
  const shell=new URL('hub-viewport-test.html',url).href;
  await embedded.route(shell,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><style>*{box-sizing:border-box}body{margin:0}#player{position:fixed;inset:0;display:flex;flex-direction:column;gap:4px;padding:4px}button{align-self:start;font:24px system-ui;padding:6px 18px}iframe{width:100%;flex:1;min-height:0;border:0}</style><div id="player"><button>Return to games</button><iframe title="Office" src="'+url+'"></iframe></div>'}));
  await embedded.goto(shell);
  const child=embedded.frameLocator('iframe[title=Office]');
  await child.locator('#choices button[data-choice=exit]').waitFor({timeout:30000});
  const inner=embedded.frames().find(f=>f.url()===url);
  assert.ok(inner,'embedded game frame');
  await inner.evaluate(async()=>{await document.fonts.ready});
  for(const size of [{width:1725,height:895},{width:1600,height:1000},{width:1366,height:768},{width:1024,height:600},{width:853,height:480},{width:640,height:360}]){
   await embedded.setViewportSize(size);
   const fit=await inner.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,w:innerWidth,h:innerHeight,columns:getComputedStyle(document.querySelector('#choices')).gridTemplateColumns,panels:[...document.querySelectorAll('main,main > header,.desk,.brief,.sceneHeader,.sceneBody,#story,#saveNotice,.decisions,.decisionHeader,.choiceTable,#parkStatus,#scanPosition,#controls')].map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {name:e.id||e.className||e.tagName,top:r.top,bottom:r.bottom,width:r.width,height:r.height,display:s.display,text:e.matches('#parkStatus,#scanPosition,#controls,#saveNotice')?e.textContent:null}}),buttons:[...document.querySelectorAll('#choices button')].map(b=>({top:b.getBoundingClientRect().top,bottom:b.getBoundingClientRect().bottom,height:b.getBoundingClientRect().height}))}));
   assert.ok(fit.height<=fit.h+1&&fit.width<=fit.w+1&&fit.buttons.every(b=>b.top>=0&&b.bottom<=fit.h+1&&b.height>=64),'embedded title must fit '+JSON.stringify({size,fit}));
   assert.equal(fit.columns.split(' ').length,fit.w>=600&&fit.h<=550&&fit.w>fit.h?3:2,'embedded title uses the responsive choice column count');
  }
 }finally{await embedded.close()}
 await page.setViewportSize({width:768,height:1024});
 assert.equal(await page.locator('#choices button.scan').count(),0);
 await page.keyboard.press('Enter');await choice('new').waitFor();
 await page.waitForFunction(()=>document.querySelector('#choices button.scan')?.dataset.choice==='new');
 // Wait for Settings using only Enter and automatic scanning.
 await page.waitForFunction(()=>document.querySelector('#choices button.scan')?.dataset.choice==='settings',null,{timeout:12000});
 await page.keyboard.press('Enter');await title('Settings');
 assert.equal(await page.locator('#choices button.scan').count(),0,'new menu is parked');
 await click('auto');await title('Use two switches?');
 assert.equal(await page.locator('#choices button').first().getAttribute('data-choice'),'cancel');
 await click('confirm');await title('Settings');
 // Two-switch mode opens fresh screens with a blank and allows selecting by release.
 await click('back');await title('Main menu');
 const stepSelect=async id=>{
  for(let i=0;i<24;i++){
   if(await page.locator('#choices button.scan').count()&&await selected()===id){await assertChoiceVisible(page,id);await page.keyboard.press('Enter');await page.waitForTimeout(100);return;}
   await page.keyboard.press('Space');await page.waitForTimeout(100);
  }
  throw Error('Could not scan to '+id);
 };
 await stepSelect('settings');await title('Settings');
 await page.setViewportSize({width:853,height:426});
 // Real Space presses visit every setting including the off-screen Back.
 const seen=new Set(),expected=await page.locator('#choices button').evaluateAll(bs=>bs.map(b=>b.dataset.choice));
 for(let i=0;i<expected.length*3+4&&seen.size<expected.length;i++){
  await page.keyboard.press('Space');await page.waitForTimeout(100);
  if(await page.locator('#choices button.scan').count()){
   const id=await selected();await assertChoiceVisible(page,id);seen.add(id);
  }
 }
 assert.deepEqual([...seen].sort(),expected.sort(),'all settings reachable by switch at compact height');
 await page.setViewportSize({width:768,height:1024});
 assert.match(await choice('picture').innerText(),/BETA-VISION: On/,'animated presentation is on for a fresh profile');
 await stepSelect('picture');assert.match(await choice('picture').innerText(),/BETA-VISION: Off/);
 await stepSelect('picture');assert.match(await choice('picture').innerText(),/BETA-VISION: On/);
 assert.equal(await page.evaluate(()=>localStorage.getItem('the-office-switch-beta-vision')),'on');
 await stepSelect('appearance');await title('Appearance');
 assert.match(await choice('graphics-quality').innerText(),/Use Hub setting \(Low\)/);
 for(const mode of ['High','Standard','Low','Use Hub setting (Low)']){await stepSelect('graphics-quality');assert.ok((await choice('graphics-quality').innerText()).includes(mode));assert.equal(await selected(),'graphics-quality');}
 await stepSelect('back');await title('Settings');await stepSelect('back');await title('Main menu');
 // A real signed, planned tag bout (setup uses shared APIs, never fabricated result data).
 const cid=await page.evaluate(()=>{
  const G=window.OfficeGame,TB=window.OfficeTagBookings,TT=window.OfficeTagTeams;
  // Pin the career seed only during fixture creation so weekly events are reproducible.
  const now=Date.now;
  try{Date.now=()=>1700000000000;G.fresh();}finally{Date.now=now;}
  G.S.cash=100000;
  if(G.sign('kit')||G.sign('sol'))throw Error('Cannot sign fixture workers');
  const t=TT.create(G.S,'kit','sol','Audit Pair').team;if(!t)throw Error('No team');
  let o;for(let i=0;i<10&&!o;i++){TB.makeOffers(G.S,G.rand,{only:t.id});o=TB.offers(G.S,t.id)[0];}
  if(!o)throw Error('No tag offer');
  const c=TB.book(G.S,o.key).booking;
  while(G.abs()<c.week){for(const m of G.pending())G.answer(m.id,m.options[0].id);G.endWeek();}
  const P=TB.planFor(G.S,c.id),result=TB.plan(G.S,c.id,{layout:'balanced',game:P.base.game,starter:c.aMembers[0],tags:'normal',finisher:null},{insist:true});
  if(!result.plan)throw Error('No plan');TB.promoDone(G.S,c.id,null);TB.start(G.S,c.id);G.save();return c.id;
 });
 await page.reload();await title('Main menu');await stepSelect('continue');
 await page.waitForFunction(()=>document.getElementById('heading').textContent.startsWith('At ringside'));
 assert.equal(await page.locator('.tagCast .competitor').count(),4);
 assert.equal(await page.locator('#broadcastPicture').getAttribute('inert'),'');
 assert.equal(await page.locator('#broadcastPicture').getAttribute('aria-hidden'),'true');
 const ring=page.locator('#broadcastPicture iframe');
 await ring.waitFor({state:'visible',timeout:20000});
 assert.equal(await ring.getAttribute('tabindex'),'-1');
 assert.match(await ring.getAttribute('src'),/switchDisplay=1/);
 await page.waitForFunction(()=>window.switchBetaMessages.includes('switch-display-ready')||window.switchBetaMessages.includes('beta-error'),null,{timeout:25000});
 assert.ok((await page.evaluate(()=>window.switchBetaMessages)).includes('switch-display-ready'),'actual animated ring renderer initialized');
 assert.equal(await page.locator('#broadcastPicture[data-beta-failed=true]').count(),0);
 // The ring previously occupied the reading column ahead of HUD/commentary.
 // At a normal Hub frame both the live status and text must be readable
 // without scrolling past the television; visual text isn't replaced by TTS.
 async function ringsideLayout(size,wide){
  await page.setViewportSize(size);
  await page.evaluate(async()=>{await document.fonts.ready;scrollTo(0,0)});
  const fit=await page.evaluate(()=>{
   const rect=id=>{const r=document.querySelector(id).getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height}};
   return {w:innerWidth,h:innerHeight,scrollWidth:document.documentElement.scrollWidth,
    card:rect('#matchCard'),hud:rect('#sceneRead'),commentary:rect('#story'),picture:rect('#broadcastPicture'),decisions:rect('.decisions'),table:rect('.choiceTable'),scrollHeight:document.documentElement.scrollHeight,
    choices:[...document.querySelectorAll('#choices button')].map(b=>b.getBoundingClientRect().height)};
  });
  assert.ok(fit.scrollWidth<=fit.w+1,'ring has no horizontal overflow '+JSON.stringify(fit));
  assert.ok(fit.choices.every(h=>h>=64),'ringside choices retain minimum height');
  assert.ok(fit.hud.top<fit.picture.top&&fit.commentary.top<fit.picture.bottom,'HUD and commentary must precede the picture or sit beside it '+JSON.stringify(fit));
  if(size.width===853&&size.height===426&&await page.evaluate(()=>document.body.dataset.compactRing==='true')){
   assert.ok(fit.hud.bottom<=fit.h+1&&fit.commentary.bottom<=fit.h+1&&fit.picture.bottom<=fit.h+1&&fit.table.bottom<=fit.h+1&&fit.scrollHeight<=fit.h+1,'compact HUD, latest commentary, ring and choices fit '+JSON.stringify(fit));
   assert.ok(await page.locator('#story .ringCompactHint').isVisible(),'full review is clearly advertised');
  }
  if(wide){
   assert.ok(fit.hud.bottom<=fit.h+1&&fit.commentary.bottom<=fit.h+1,'desktop live HUD and commentary fit '+JSON.stringify(fit));
   assert.ok(fit.commentary.top<fit.picture.top&&fit.commentary.left>=fit.picture.right-1,'commentary has its own reading column beside the ring');
   assert.ok(fit.decisions.bottom<=fit.h+1&&fit.picture.bottom<=fit.h+1,'desktop decisions and footage remain on screen '+JSON.stringify(fit));
  }
 }
 await ringsideLayout({width:1366,height:714},true);
 await ringsideLayout({width:853,height:426},false);
 // Draw a real tag burst in compact mode. The engine's secondary choices
 // are paged, not removed from the scan list without an accessible path.
 await stepSelect('next');await page.waitForFunction(()=>document.querySelector('#heading').textContent.startsWith('At ringside'));
 await ringsideLayout({width:853,height:426},false);
 await choice('ring-options').waitFor();
 const tagState=await page.evaluate(()=>JSON.stringify(window.OfficeGame.S.tagBookings.active.engine));
 await stepSelect('ring-options');await title('More ringside options');
 const tagOptionIds=new Set();
 for(let p=0;p<6;p++){
  const ids=await page.locator('#choices button').evaluateAll(bs=>bs.map(b=>b.dataset.choice));
  const oldSize=tagOptionIds.size;ids.filter(id=>!['more','back','__pause','__repeat_information'].includes(id)).forEach(id=>tagOptionIds.add(id));
  if(!ids.includes('more')||tagOptionIds.size===oldSize)break;
  await stepSelect('more');await title('More ringside options');
 }
 assert.ok(tagOptionIds.has('layout')&&tagOptionIds.has('replay'),'layout and commentary remain available in tag option pages');
 await stepSelect('back');await page.waitForFunction(()=>document.querySelector('#heading').textContent.startsWith('At ringside'));
 assert.equal(await page.evaluate(()=>JSON.stringify(window.OfficeGame.S.tagBookings.active.engine)),tagState,'viewing tag options does not advance match');
 await ringsideLayout({width:1366,height:714},true);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),'long tag burst, cast, ring and controls fit the desktop viewport');
 assert.ok(await page.locator('#story .ringCompactHint').isVisible(),'long desktop commentary names the explicit full review');
 await ringsideLayout({width:390,height:790},false);
 await page.evaluate(()=>document.body.dataset.uiSize='largest');
 await ringsideLayout({width:320,height:568},false);
 await page.evaluate(()=>delete document.body.dataset.uiSize);
 await page.setViewportSize({width:768,height:1024});

 const canvas=page.frameLocator('#broadcastPicture iframe').frameLocator('#frame').locator('canvas#arena:visible');
 await canvas.waitFor({timeout:20000});
 assert.equal(await canvas.getAttribute('width'),'480');assert.equal(await canvas.getAttribute('height'),'272');
 await page.evaluate(()=>window.NarbeGraphics.setHub('high'));
 await page.frameLocator('#broadcastPicture iframe').frameLocator('#frame').locator('canvas#arena[data-graphics-quality=high][width="960"][height="544"]').waitFor();
 await page.evaluate(()=>window.NarbeGraphics.setHub('low'));
 await page.frameLocator('#broadcastPicture iframe').frameLocator('#frame').locator('canvas#arena[data-graphics-quality=low][width="480"][height="272"]').waitFor();
 for(const size of [{width:375,height:667},{width:768,height:1024},{width:1280,height:480}]){
  await page.setViewportSize(size);
  const layout=await page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,heights:[...document.querySelectorAll('#choices button')].map(e=>e.getBoundingClientRect().height)}));
  assert.ok(layout.width<=layout.viewport+1,'horizontal overflow '+JSON.stringify(size));
  assert.ok(layout.heights.every(n=>n>=64),'minimum target height '+JSON.stringify(size));
  await choice('pause').scrollIntoViewIfNeeded();const box=await choice('pause').boundingBox();assert.ok(box&&box.y>=-1&&box.y+box.height<=size.height+1,'Pause in viewport');
 }
 await stepSelect('pause');await title('Pause');await stepSelect('settings');await title('Settings');
 // A first reset selection never deletes the career; another action disarms it.
 await stepSelect('reset');assert.match(await choice('reset').innerText(),/armed/);
 await stepSelect('speed');assert.doesNotMatch(await choice('reset').innerText(),/armed/);
 assert.ok(await page.evaluate(()=>window.OfficeGame.hasSave()));
 await stepSelect('back');await title('Pause');await stepSelect('continue');
 await page.waitForFunction(()=>document.getElementById('heading').textContent.startsWith('At ringside'));
 await page.setViewportSize({width:1280,height:800});
 await stepSelect('line');
 await page.waitForFunction(()=>window.switchBetaMessages.includes('switch-display-done')||window.switchBetaMessages.includes('beta-error'),null,{timeout:30000});
 assert.ok((await page.evaluate(()=>window.switchBetaMessages)).includes('switch-display-done'),'renderer acknowledged a real commentary line');
 assert.ok(!(await page.evaluate(()=>window.switchBetaMessages)).includes('beta-error'),'no renderer error');
 await ringsideLayout({width:1366,height:714},true);
 const saved=await page.evaluate(()=>{const t=window.OfficeGame.S.tagBookings.active.engine;return {cid:t.cid,t:t.M.t,legal:t.legal,pending:t.switchBroadcast.pending.length};});
 assert.equal(saved.cid,cid);
 await page.reload();await title('Main menu');await stepSelect('continue');
 await page.waitForFunction(()=>document.getElementById('heading').textContent.startsWith('At ringside')||document.getElementById('heading').textContent==='The final bell'||!!window.OfficeGame.S.tagBookings.active.engine.M.decision);
 const restored=await page.evaluate(()=>{const t=window.OfficeGame.S.tagBookings.active.engine;return {cid:t.cid,t:t.M.t,legal:t.legal,pending:t.switchBroadcast.pending.length};});
 assert.deepEqual(restored,saved);
 await stepSelect('pause');await title('Pause');await stepSelect('exit');await title('Exit game?');
 assert.equal(await page.locator('#choices button').first().getAttribute('data-choice'),'cancel');
 await stepSelect('confirm');await title('Main menu');assert.ok(await page.evaluate(()=>window.OfficeGame.hasSave()));

 // Reuse the real game engine to prepare a signed singles booking, then
 // resume and advance through the same Switch controls a player uses.
 await page.evaluate(()=>{
  const G=window.OfficeGame,X=window.OfficeMatch,Room=window.OfficeRoom,Sheets=window.OfficeSheets,now=Date.now;
  try{Date.now=()=>1700000001000;G.fresh();}finally{Date.now=now;}
  G.S.cash=100000;
  if(G.sign('kit'))throw Error('Cannot sign singles fixture worker');
  const choose=()=>G.S.offers.filter(o=>!G.isTagOffer(o)&&!o.programme&&o.eventAbs===G.abs()).flatMap(o=>G.offerCandidates(o).map(w=>({o,w}))).find(({o,w})=>!G.bookingConflict(w.id,o.rid,o.eventAbs));
  let picked=choose();for(let i=0;i<8&&!picked;i++){G.makeOffers();picked=choose();}
  if(!picked)throw Error('No singles fixture offer');
  const err=G.book(picked.o.id,picked.w.id);if(err)throw Error(err);
  const c=G.S.card.find(c=>c.wid===picked.w.id&&c.rid===picked.o.rid);
  const w=G.W(c.wid),f=G.F(c.rid),p=G.P(c.pid);
  const st=Room.begin(c,w,f,p,{structure:{id:Sheets.STRUCTURES.catalogue()[0].id,lead:'w'},structurePlanning:true});
  st.queue=[];Room.act(st,'plan_story');Room.act(st,'board_ok');Room.act(st,'review_ok');Room.act(st,'talk_none');
  if(!st.sheet.signed)throw Error('Unsigned singles sheet');
  const M=X.create({w:{...w,fatigue:5,flags:{}},f,p,slot:c.slot,minutes:st.sheet.minutes,finish:c.finish,feudHeat:25,plan:{game:st.sheet.game,leash:'script',talk:'none'},seed:9101,preparation:{},flags:{},sheet:st.sheet,structureExecution:true});
  G.save();window.OfficeProfileStorage.setItem('the-office-switch-match-v1',JSON.stringify({careerSeed:G.S.careerSeed,period:G.abs(),cid:c.id,M:{...M,rState:M.r.getState()}}));
 });
 await page.reload();await title('Main menu');await stepSelect('continue');await title('At ringside');
 assert.equal(await page.locator('#matchCard .competitor').count(),2);
 await ringsideLayout({width:1366,height:714},true);
 await stepSelect('burst');
 await ringsideLayout({width:1366,height:714},true);
 await ringsideLayout({width:853,height:426},false);
 const beforeReview=await page.evaluate(()=>window.OfficeProfileStorage.getItem('the-office-switch-match-v1'));
 const firstReviewLine=(await page.locator('#story .dialogueLine .spokenLine').first().textContent()).split(/(?<=[.!?])\s+/)[0];
 await stepSelect('status');await title('Match review');await stepSelect('read');await title('Ringside review');
 assert.match(await page.locator('#story').innerText(),/Page 1 of /,'review is paged');
 assert.ok((await page.locator('#story').innerText()).includes(firstReviewLine),'the original first commentary line is available');
 await stepSelect('next');await title('Ringside review');await stepSelect('previous');await stepSelect('back');await title('At ringside');
 assert.equal(await page.evaluate(()=>window.OfficeProfileStorage.getItem('the-office-switch-match-v1')),beforeReview,'review never advances the match');
 await ringsideLayout({width:390,height:790},false);
 // Reach every actual choice in the compact viewport using the scanner.
 const ringIds=await page.locator('#choices button').evaluateAll(bs=>bs.map(b=>b.dataset.choice));
 const ringSeen=new Set();
 for(let i=0;i<ringIds.length*3+4&&ringSeen.size<ringIds.length;i++){
  await page.keyboard.press('Space');await page.waitForTimeout(100);
  if(await page.locator('#choices button.scan').count()){
   const id=await selected();await assertChoiceVisible(page,id);ringSeen.add(id);
  }
 }
 assert.deepEqual([...ringSeen].sort(),ringIds.sort(),'all singles controls remain switch reachable');
 // Prepare a genuinely finished engine checkpoint, then let a player open
 // the final-bell screen and settle via the two physical-switch roles.
 await page.evaluate(()=>{
  const G=window.OfficeGame,X=window.OfficeMatch,key='the-office-switch-match-v1',saved=JSON.parse(window.OfficeProfileStorage.getItem(key)),M=X.restore(saved.M);
  for(let i=0;i<9000&&!M.done;i++){if(M.decision&&!M.queue.length)X.resolve(M,M.decision.options[0].id);X.next(M);}
  if(!M.done||!M.final)throw Error('Fixture failed to finish');
  saved.M={...M,rState:M.r.getState()};window.OfficeProfileStorage.setItem(key,JSON.stringify(saved));
 });
 await page.reload();await title('Main menu');await page.setViewportSize({width:1366,height:768});
 await stepSelect('continue');await title('The final bell');
 assert.doesNotMatch(await page.locator('#sceneRead').innerText(),/Calls left/);
 assert.doesNotMatch(await page.locator('#story').innerText(),/Calls left/);
 await page.locator('#broadcastPicture iframe').waitFor({state:'attached'});
 await stepSelect('result');await page.locator('#broadcastPicture iframe').waitFor({state:'detached'});
 assert.ok(!page.frames().some(f=>f.url().includes('ring-animation-lab.html')),'no renderer documents after the settled result');
 // Follow the real post-bell report through switches; the actual settled
 // director rows have IDs but no labels, and no ringside call was used.
 await choice('details').waitFor();await stepSelect('details');await choice('stats').waitFor();
 await stepSelect('stats');await title('Full-time statistics');
 assert.match(await page.locator('#story').innerText(),/No ringside calls used\. 3 unused\./);
 await stepSelect('back');await stepSelect('details');await title('Match consequences');
 const consequencePages=[];
 for(let i=0;i<12;i++){
  consequencePages.push(await page.locator('#story').innerText());
  if(!(await choice('next').count()))break;
  await stepSelect('next');
 }
 const consequenceText=consequencePages.join('\n');
 for(const name of ['Establish an early advantage','Build sustained pressure','Fight back from the disadvantage','Build to an appropriate payoff'])assert.ok(consequenceText.includes(name+': '),'named dramatic objective in actual archived report: '+name);
 assert.doesNotMatch(consequenceText,/Dramatic objective:/);
 await stepSelect('back');
 // Archived, completed singles commentary is read-only. Roomy desktop
 // packs more transcript entries while every original line remains reachable.
 const archived=await page.evaluate(()=>{const G=window.OfficeGame,D=window.OfficeData,h=G.S.history[0];return {state:JSON.stringify(G.S),lines:(h.log||[]).map(x=>(D.BOOTH?.[x.who]?.short?D.BOOTH[x.who].short+': ':'')+x.text)};});
 assert.ok(archived.lines.length>3,'real completed match contains commentary');
 await stepSelect('history');await title('Match commentary');
 const transcript=[];let transcriptPages=0;
 for(let i=0;i<200;i++){
  await page.evaluate(()=>scrollTo(0,0));
  transcript.push(...await page.locator('#story > *').evaluateAll(es=>es.map(e=>e.classList.contains('dialogueLine')?e.querySelector('.speaker').textContent+': '+e.querySelector('.spokenLine').textContent:e.textContent).filter(t=>!/^Page \d+ of \d+\.$/.test(t))));
  assert.ok(await page.evaluate(()=>document.querySelector('#story').getBoundingClientRect().bottom<=innerHeight+1),'desktop commentary remains readable in the frame');
  transcriptPages++;
  if(!(await choice('next').count()))break;
  await stepSelect('next');
 }
 assert.deepEqual(transcript,archived.lines,'all commentary entries, in exact order');
 assert.ok(transcriptPages<Math.ceil(archived.lines.length/3),'fewer pages for a completed match on desktop');
 assert.equal(await page.evaluate(()=>JSON.stringify(window.OfficeGame.S)),archived.state,'review does not change saved career');
 await stepSelect('back');await stepSelect('back');


 assert.deepEqual(errors,[],'no browser exceptions');
 assert.deepEqual(missing,[],'no missing same-origin resources');
 assert.deepEqual(external,[],'no third-party network requests');
 await require('./switch-keyboard-browser.cjs')(browser,url);
 console.log('PASS SW12 Chromium: Enter-only parking and settings, two-switch navigation, pointer confirmation, four-worker layout, reset guard, live BETA-VISION handshake and commentary, reload and confirmed exit.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
