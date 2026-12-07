'use strict';
// Opt-in Chromium career audit: real game, real booking, UI decisions, BETA-VISION
// settlement and a later interview. No synthetic match events or result injection.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs/promises'),path=require('node:path');
const auditDir=process.env.OFFICE_TAG_VISUAL_DIR;
async function visual(page,label){
 if(!auditDir)return;
 const size=page.viewportSize();
 if(![320,390,1024,1440].includes(size.width))return;
 await fs.mkdir(auditDir,{recursive:true});
 const file=path.join(auditDir,label+'-'+size.width+'x'+size.height+'.png');
 await page.screenshot({path:file,timeout:15000,animations:'disabled'});
 console.log('VISUAL '+file);
}
async function paired(page,label){
 if(!auditDir)return;
 const size=page.viewportSize();
 for(const next of [{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(next);await visual(page,label);
 }
 await page.setViewportSize(size);
}
const BASE_URL=process.env.OFFICE_BROWSER_URL||'http://127.0.0.1:8765/';
async function advanceTo(page,week){
 await page.evaluate(week=>{
  const G=window.OfficeGame;
  const answer=()=>{for(let i=0;i<30&&G.pending().length;i++){const m=G.pending()[0],o=m.options.find(o=>/talk|keep|stay|together/i.test(o.id+' '+o.label))||m.options.at(-1);G.answer(m.id,o.id);}};
  for(let i=0;i<8&&G.abs()<week;i++){answer();G.endWeek();}
  answer();if(G.abs()!==week||G.pending().length)throw Error('Could not reach booking week '+week+'; now '+G.abs());
  G.save();window.OfficeUI.go('tagteams');
 },week);
}
const responsiveSizes=[{width:320,height:568},{width:390,height:844},{width:768,height:1024},{width:820,height:1180},{width:1024,height:768}];
async function reachable(locator,size,label){
 await locator.scrollIntoViewIfNeeded();
 const b=await locator.boundingBox();
 assert.ok(b&&b.width>0&&b.height>0&&b.x>=-1&&b.x+b.width<=size.width+1&&b.y>=-1&&b.y+b.height<=size.height+1,label+' '+size.width+'x'+size.height+' '+JSON.stringify(b));
}
async function assertMatchNight(page,label){
 const surface=await page.evaluate(()=>{const tv=document.getElementById('tv'),b=tv.getBoundingClientRect(),hit=document.elementFromPoint(5,5);return {count:document.querySelectorAll('#tv').length,inert:document.getElementById('app').inert,hidden:tv.hidden,covered:hit===tv||tv.contains(hit),width:b.width,height:b.height,w:innerWidth,h:innerHeight,locked:document.body.style.overflow==='hidden'};});
 assert.equal(surface.count,1,label+': exactly one shared match-night surface');
 assert.ok(surface.inert&&!surface.hidden&&surface.covered&&surface.locked,label+': office controls unavailable '+JSON.stringify(surface));
 assert.ok(surface.width>=surface.w-2&&surface.height>=surface.h-2,label+': match night fills viewport');
}
// Playwright's scrollIntoView can scroll overflow:hidden ancestors even when
// a real player cannot. Use actual wheel input and hit testing instead.
async function scrollMeeting(page,label){
 const stage=page.locator('#tv.tag-night-planning>.tag-planning-desk');
 await stage.evaluate(e=>e.scrollTop=0);
 const initial=await stage.evaluate(e=>({h:e.clientHeight,total:e.scrollHeight,overflow:getComputedStyle(e).overflowY,bodyOverflow:getComputedStyle(e.querySelector('.tag-plan-body')).overflowY}));
 assert.equal(initial.overflow,'auto',label+' stage accepts scrolling');
 assert.equal(initial.bodyOverflow,'visible',label+' body never clips options');
 const box=await stage.boundingBox();
 await page.mouse.move(box.x+box.width*.75,box.y+box.height*.65);
 if(initial.total>initial.h+2){
  await page.mouse.wheel(0,initial.total+500);
  await page.waitForFunction(()=>{const e=document.querySelector('#tv.tag-night-planning>.tag-planning-desk');return e&&e.scrollTop>0&&e.scrollHeight-e.clientHeight-e.scrollTop<=3;});
 }
 const end=await stage.locator('.tag-plan-actions .btn:visible').last().evaluate(e=>{
  const b=e.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
  return b.y>=0&&b.bottom<=innerHeight+1&&(e===hit||e.contains(hit));
 });
 assert.ok(end,label+' bottom navigation visible and clickable after real scrolling');
}
// Matched geometry/capture audit, not aesthetic sign-off.
const plannerComparison=[];
async function plannerGeometry(page,kind,stage){
 const saved=page.viewportSize();
 for(const size of [{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:768,height:1024},{width:1024,height:768},{width:1440,height:900}]){
  await page.setViewportSize(size);
  const data=await page.evaluate(({kind,stage})=>{
   const tv=document.querySelector('#tv'),screen=tv.querySelector('.s-meeting'),desk=screen.querySelector('.match-desk'),sheet=desk.querySelector('.match-desk-sheet'),room=desk.querySelector('.match-desk-room');
   screen.scrollTop=0;
   const visible=e=>!!(e.getClientRects().length)&&getComputedStyle(e).visibility!=='hidden';
   const controls=[...room.querySelectorAll('button,select,input:not([type=hidden])')].filter(visible);
   const clips=controls.filter(e=>{const b=e.getBoundingClientRect();return b.left<-1||b.right>innerWidth+1;}).map(e=>e.getAttribute('aria-label')||e.textContent.trim().slice(0,60)||e.name);
   const b=room.getBoundingClientRect(),s=sheet.getBoundingClientRect();
   return {kind,stage,width:innerWidth,height:innerHeight,roomWidth:Math.round(b.width),sheetWidth:Math.round(s.width),screenHeight:screen.clientHeight,scrollHeight:screen.scrollHeight,controls:controls.length,clipped:clips,horizontalOverflow:Math.max(0,screen.scrollWidth-screen.clientWidth),locked:tv.textContent.includes('locked')};
  },{kind,stage});
  assert.ok(data.controls>0,kind+' '+stage+' has visible controls');
  // Log both formats even when the existing singles surface clips. The
  // tag changes must not introduce clipping; singles findings remain open.
  if(kind==='tag'){assert.equal(data.clipped.length,0,kind+' '+stage+' '+size.width+' clipped controls '+JSON.stringify(data.clipped));assert.ok(data.horizontalOverflow<=2,kind+' '+stage+' horizontal overflow '+JSON.stringify(data));}
  assert.ok(data.locked,kind+' '+stage+' locked booked result');
  plannerComparison.push(data);
  await visual(page,'p2e-'+kind+'-'+stage);
 }
 await page.setViewportSize(saved);
}
async function signLayout(page,layout=null){
 await page.locator('#tt-plan').waitFor();
 if(layout)await page.locator('input[name="layout"][value="'+layout+'"]').check();
 for(let i=0;i<4;i++)await page.locator('.tag-plan-actions button').filter({hasText:/^(Next:|Review the match)/}).click();
 await page.getByRole('button',{name:'Sign this layout',exact:true}).click();
 // Resolve the actual named objections individually. Do not force firm
 // consent; the signed result is still locked to the fixture.
 for(let i=0;i<12;i++){
  const answers=page.locator('[data-tag-meeting-answer]');
  if(!await answers.count())break;
  const preferred=answers.filter({hasText:/Leave the fall performer open|Give .* microphone|Let .* start|Keep the team together|Keep my original instruction/});
  await (await preferred.count()?preferred.first():answers.first()).click();
 }
 const signed=page.locator('[data-tag-meeting-sign]');if(await signed.isVisible())await signed.click();
 await page.locator('[data-segment-tag]').first().waitFor();
}
async function finishPromo(page){
 for(let i=0;i<10;i++){
  if(await page.locator('#tt-promo-done').isVisible())return;
  await page.locator('[data-tt-say]').first().click();
 }
 throw Error('Promo did not reach final choice');
}
async function run(){
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  window.addEventListener('message',e=>{
   if(e.origin!==location.origin)return;
   const d=e.data;
   if(d?.type==='beta-state'&&d.state){const s=d.state;if(s.after?.visual){try{const v=JSON.parse(s.after.visual);if(v.id){const a=window.__tagAuditVisuals??=[];if(!a.some(q=>JSON.stringify(q)===JSON.stringify(v)))a.push(v);}}catch{}}if(s.result?.fin)window.__tagAuditReport=s.result;window.__tagAuditState={mode:s.mode,active:s.active,paused:s.paused,waiting:s.waiting,audioPending:s.audioPending,clock:s.clock,choice:s.choice?.id,journal:s.journal?.length};}
   if(['beta-error','beta-career-failure','beta-career-settled'].includes(d?.type))console.log('TAG MESSAGE '+JSON.stringify({type:d.type,message:d.message,saved:d.saved}));
  });
 });
 page.on('console',m=>{if(m.text().startsWith('TAG MESSAGE'))console.log(m.text());});
 page.setDefaultTimeout(45000);
 try{
  // Direct animation review is a separate isolated lab, not a career result.
  const review=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  review.on('pageerror',e=>errors.push(e.message));
  try{
   await review.goto(new URL('ring-animation-lab.html?view=match&tag=1&tagReview=tag&sfx=0',BASE_URL).href,{waitUntil:'domcontentloaded'});
   const lab=review.frameLocator('#frame');
   await lab.locator('#tagReview').waitFor();
   assert.equal(await lab.locator('#tagReview option').count(),20);
   // TP16: exercise every real production dispatcher beat, mirrored.
   // Expected swaps, warnings and step counts are independent of the
   // review implementation, so an omitted or extra beat fails the audit.
   const cases=[['tag',true,3,false],['hot',true,3,false],['refused',false,3,false],
    ['cutoff',false,3,false],['escape',true,4,false],['save',false,4,true],
    ['cheap-unseen',false,2,false],['cheap-seen',false,3,true],['counter-prevented',false,3,true],['counter-missed',false,4,false],['handover',true,4,false],
    ...Array.from({length:8},(_,i)=>['tandem-'+i,true,6,false])];
   let scenarios=0,steps=0,warnings=0,swaps=0;
   const initialErrors=errors.length;
   for(const [id,swap,beats,warn] of cases)for(const side of ['w','f']){
    const label=id+' '+side,foe=side==='w'?'f':'w';
    await lab.locator('#tagReview').selectOption(id);await lab.locator('#tagReviewSide').selectOption(side);
    await lab.locator('#start').click();
    try{await lab.locator('#phase').filter({hasText:'Tag animation review'}).waitFor();}
    catch(err){throw Error(label+' failed to start: '+JSON.stringify({phase:await lab.locator('#phase').textContent(),error:await lab.locator('#error').textContent(),pageErrors:errors.slice(initialErrors)})+'; '+err.message);}
    const actorFrame=review.frames().find(f=>f.url().includes('frame=1'));
    assert.ok(actorFrame,label+' has the actual animation frame');
    const inspect=()=>actorFrame.evaluate(()=>window.OfficeRingLabInspect());
    const before=await inspect(),keys=['w','f','wApron','fApron'];
    const identities=keys.map(k=>before[k]?.workerId);
    assert.ok(identities.every(Boolean)&&new Set(identities).size===4,label+' starts with four distinct workers');
    let sawWarning=false,sawAlert=false,sawImpact=false;
    for(let i=0;i<beats;i++){
     await lab.locator('#step').click();
     const phase=(await lab.locator('#phase').textContent()).trim(),state=await inspect();
     assert.notEqual(phase,'Review complete',label+' did not finish early');
     if(phase==='Referee warns the partner')sawWarning=true;
     if(phase==='Apron partner alerts the referee')sawAlert=true;
     if(/Unseen apron interference|Apron interference witnessed/.test(phase))sawImpact=true;
     assert.ok(keys.every(k=>state[k]?.workerId&&[state[k].x,state[k].y,...state[k].to].every(Number.isFinite)),label+' finite actor positions at beat '+i);
     assert.deepEqual(keys.map(k=>state[k].workerId).sort(),identities.slice().sort(),label+' never duplicates or loses a worker');
     assert.equal(await lab.locator('#error').isVisible(),false,label+' no renderer error at beat '+i);
     steps++;
    }
    await lab.locator('#step').click();
    assert.equal((await lab.locator('#phase').textContent()).trim(),'Review complete',label+' expected beat count');
    const after=await inspect();
    assert.equal(after[side].workerId,swap?before[side+'Apron'].workerId:before[side].workerId,label+' legal worker');
    assert.equal(after[side+'Apron'].workerId,swap?before[side].workerId:before[side+'Apron'].workerId,label+' apron worker');
    assert.equal(after[foe].workerId,before[foe].workerId,label+' opposing legal worker unchanged');
    assert.equal(after[foe+'Apron'].workerId,before[foe+'Apron'].workerId,label+' opposing apron unchanged');
    assert.equal(sawWarning,warn,label+' warning matches the actual scenario');
    if(id.startsWith('counter-')){assert.ok(sawAlert,label+' actual alert gesture');assert.equal(sawImpact,id==='counter-missed',label+' impact only when the referee misses the alert');}
    assert.equal(await lab.locator('#error').isVisible(),false,label+' no renderer error');
    assert.equal(errors.length,initialErrors,label+' no uncaught page errors');
    scenarios++;if(swap)swaps++;if(sawWarning)warnings++;
   }
   console.log('TP16 TAG REVIEW AUDIT '+JSON.stringify({scenarios,steps,swaps,warnings,identityChecks:'passed',pageErrors:errors.length-initialErrors}));
  }finally{await review.close();}
  await page.goto(BASE_URL,{waitUntil:'domcontentloaded'});
  await page.locator('[data-title="new"]').click();
  // Seed the career at creation, not just its mutable weekly RNG. The circuit
  // uses careerSeed, which otherwise depends on wall-clock time.
  await page.evaluate(()=>{window.__auditDateNow=Date.now;Date.now=()=>36;});
  try{await page.locator('#modal [data-dlg="identity-save"]').click();}
  finally{await page.evaluate(()=>{Date.now=window.__auditDateNow;delete window.__auditDateNow;});}
  await page.locator('#app').waitFor({state:'visible'});
  // Training is a normal live-game screen, including with no signed wrestlers.
  await page.evaluate(()=>window.OfficeUI.go('training'));
  await page.locator('[data-trainpane="development"]').waitFor({state:'visible'});
  await page.locator('[data-trainpane="coaches"]').click();
  await page.locator('[data-trainpane="reports"]').click();
  await page.locator('[data-trainpane="development"]').click();
  assert.deepEqual(errors,[],'fresh career Training must render and switch panes');
  const initial=await page.evaluate(()=>{
   const G=window.OfficeGame,B=window.OfficeTagBookings,s=G.S;
   s.cash=100000; if(s.careerSeed!==43)throw Error('Unexpected career seed '+s.careerSeed);s.seed=43;
   for(const id of ['kit','sol']){const err=G.sign(id);if(err)throw Error(err);}
   const t=window.OfficeTagTeams.create(s,'kit','sol','Browser Audit Pair').team;
   if(!t)throw Error('No team created');
   for(let i=0;i<10&&!B.offers(s,t.id).length;i++)B.makeOffers(s,G.rand,{only:t.id});
   const o=B.offers(s,t.id).find(o=>!o.title&&window.OfficeTagCircuit.title(s,o.pid)?.holder&&window.OfficeTagCircuit.title(s,o.pid).holder!==o.b);if(!o)throw Error('No non-title offer in a division with an established champion');
   G.save();window.OfficeUI.go('tagteams');return {team:t.id,key:o.key};
  });
  await page.evaluate(()=>window.OfficeUI.go('training'));
  await page.locator('[data-trainpane="teams"]').click();
  await page.locator('[data-team-practice]').first().waitFor({state:'visible'});
  await page.locator('[data-trainpane="development"]').click();
  assert.deepEqual(errors,[],'tag team Training must render without browser errors');
  await page.evaluate(()=>window.OfficeUI.go('tagteams'));
  assert.equal(await page.locator('.s-tagteams [data-team-inspector]').count(),1,'only the selected team has a management panel');
  assert.ok(await page.locator('.s-tagteams .tt-team-list').isVisible(),'desktop team table');
  assert.ok(await page.locator('.s-tagteams [data-team-inspector]').getByText('Team identity',{exact:true}).isVisible(),'actual tactical identity in inspector');
  const deskContext=await browser.newContext({storageState:await page.context().storageState(),viewport:{width:1440,height:900}});
  try{
   const desk=await deskContext.newPage();await desk.goto(BASE_URL,{waitUntil:'domcontentloaded'});
   await desk.locator('[data-title="load"]').click();await desk.locator('#app').waitFor({state:'visible'});
   const other=await desk.evaluate(()=>{
    const G=window.OfficeGame,s=G.S,T=window.OfficeTagTeams;
    const ids=[];
    for(const w of window.OfficeData.TALENT){if(s.roster.some(x=>x.id===w.id))continue;if(!G.sign(w.id))ids.push(w.id);if(ids.length===2)break;}
    if(ids.length!==2)throw Error('Could not sign two other wrestlers');
    G.save();window.OfficeUI.go('tagteams');return ids;
   });
   const form=desk.locator('[data-tt-form="create"]');
   await desk.locator('.tt-formation summary').click();
   assert.equal(await form.locator('[data-tt-pick]').count(),2,'only unteamed wrestlers offered');
   assert.ok(await form.locator('[type="submit"]').isDisabled());
   await form.locator('[data-tt-pick="'+other[0]+'"]').click();
   assert.ok(await form.locator('[type="submit"]').isDisabled());
   await desk.setViewportSize({width:390,height:844});
   await form.locator('[data-tt-pick="'+other[1]+'"]').click();
   assert.ok(await form.locator('.tt-compare-grid').isVisible());
   assert.ok(await form.getByText('Team identity',{exact:true}).isVisible());
   assert.equal(await form.locator('[aria-pressed="true"]').count(),2);
   await form.locator('[data-tt-clear]').click();
   assert.ok(await form.locator('[type="submit"]').isDisabled());
   await form.locator('[data-tt-pick="'+other[0]+'"]').click();
   await form.locator('[data-tt-pick="'+other[1]+'"]').click();
   await form.locator('input[name="teamName"]').fill('Second audit pair');
   await form.locator('[type="submit"]').click();
   const created=await desk.evaluate(ids=>window.OfficeTagTeams.list(window.OfficeGame.S).find(t=>ids.every(id=>t.members.includes(id)))?.id,other);
   assert.ok(created,'pair created through actual UI');
   await desk.setViewportSize({width:1440,height:900});
   const row=team=>desk.locator('.tt-team-list [data-id="'+team+'"]');
   assert.equal(await desk.locator('.tt-team-list tbody tr').count(),2);
   await row(created).click();assert.equal(await desk.locator('[data-team-inspector]').getAttribute('data-team-inspector'),created);
   await row(initial.team).click();assert.equal(await desk.locator('[data-team-inspector]').getAttribute('data-team-inspector'),initial.team);
   await desk.setViewportSize({width:390,height:844});
   await desk.locator('.phone-inspector [data-go="tagteams"]').click();
   await desk.locator('.phone-card[data-id="'+created+'"]').click();
   assert.ok(await desk.locator('.phone-inspector').isVisible());assert.ok(!(await desk.locator('.phone-master').isVisible()));
   const inspector=desk.locator('[data-team-inspector="'+created+'"]');
   await inspector.locator('input[name="teamName"]').fill('Renamed audit pair');
   await inspector.locator('[data-tt-form="rename"] button').click();
   assert.ok(await inspector.getByRole('heading',{name:'Renamed audit pair'}).isVisible());
   await inspector.locator('[data-tt-action="pause"]').click();await inspector.locator('[data-tt-action="resume"]').waitFor();
   await inspector.locator('[data-tt-action="resume"]').click();await inspector.locator('[data-tt-action="pause"]').waitFor();
   await inspector.locator('[data-tt-action="split"]').click();
   await desk.locator('#modal [data-tt-action="confirm-split"]').click();
   await desk.locator('.phone-master').waitFor();
   assert.equal(await desk.locator('.phone-card[data-go="tagteams"]').count(),1,'split team removed from current list');
   assert.ok(await desk.locator('.tt-past summary').isVisible(),'old partnership retained');
  }finally{await deskContext.close();}
  console.log('PASS tag management desk: real partner selection, comparison and formation, mobile inspector/back, rename, pause/resume and confirmed split');
  await page.evaluate(key=>window.OfficeUI.go('offers',key),initial.key);
  const tagOfferPanel=page.locator('.s-offers .phone-inspector');
  assert.ok(await tagOfferPanel.getByText('Availability on the show date',{exact:true}).isVisible());
  assert.equal(await tagOfferPanel.locator('.tt-offer-availability .record-link').count(),4);
  assert.ok(await tagOfferPanel.getByRole('heading',{name:'Booking suitability'}).isVisible());
  assert.equal(await tagOfferPanel.locator('.tt-offer-fit [data-fit-worker]').count(),4);
  const opposition=tagOfferPanel.locator('[data-tag-scout]');assert.equal(await opposition.count(),1);assert.match(await opposition.innerText(),/Opposition comparison/);assert.match(await opposition.innerText(),/detailed bouts only/i);
  assert.ok(await tagOfferPanel.locator('.tt-offer-fit [data-fit-kind="style"]').count()>0);

  assert.ok(await tagOfferPanel.getByText('Your team style',{exact:true}).isVisible());
  const beforeTalk=await page.evaluate(()=>window.OfficeGame.S.focus);
  await tagOfferPanel.locator('[data-talkopen]').click();
  const negotiation=page.locator('#modal.negotiation-dialog');
  await negotiation.waitFor();
  assert.ok(await negotiation.getByRole('region',{name:'Team commitments'}).count());
  assert.ok(await negotiation.getByText('Team appearance fee',{exact:true}).count());
  assert.ok(await negotiation.getByText('Match length',{exact:true}).count());
  const availableRules=await page.evaluate(()=>{const G=window.OfficeGame,o=G.S.offers.find(o=>o.id===document.querySelector('#modal').dataset.talkoid);return window.OfficeStips.available(o);});
  assert.deepEqual(await negotiation.locator('[data-talkaction^="ask:stip:"]').evaluateAll(nodes=>nodes.map(n=>n.dataset.talkaction.split(':').at(-1))),availableRules);
  await negotiation.locator('[data-dlg="close"]').click();
  assert.equal(await page.evaluate(()=>window.OfficeGame.S.focus),beforeTalk,'reviewing a tag negotiation costs no meeting');

  const rivalId=await page.evaluate(key=>window.OfficeGame.S.offers.find(o=>o.id===key).b,initial.key);
  assert.equal(await tagOfferPanel.locator('[data-team-availability]').count(),2);
  assert.equal(await tagOfferPanel.locator('[data-team-availability="'+rivalId+'"]').innerText(),'Both partners available');
  await tagOfferPanel.locator('.tt-team-link[data-id="'+rivalId+'"]').click();
  const rivalInspector=page.locator('[data-rival-team-inspector="'+rivalId+'"]');
  await rivalInspector.waitFor();
  assert.equal(await rivalInspector.locator('.tt-partners .record-link').count(),2);
  assert.equal(await rivalInspector.locator('[data-tt-action], [data-tt-form]').count(),0,'rivals cannot be managed');
  const expectedReady=await page.evaluate(id=>window.OfficeTagBookings.teamAvailability(window.OfficeGame.S,id).ready,rivalId);
  assert.equal(await rivalInspector.locator('[data-rival-ready]').innerText(),expectedReady?'Both partners available':'Team unavailable');
  await page.setViewportSize({width:390,height:844});
  assert.ok(await rivalInspector.isVisible(),'rival inspector reachable on phone');
  await page.setViewportSize({width:1440,height:900});
  await page.evaluate(()=>window.OfficeUI.go('tagpyramid','dock'));
  assert.equal(await page.locator('[aria-label="Tag promotion"] button').count(),await page.evaluate(()=>window.OfficeData.PROMOS.length));
  assert.ok(await page.locator('.tiers .record-link').count()>0);
  const rivalRank=page.locator('.tiers .tt-team-link').filter({hasNot:page.locator('.mine')}).first();
  await rivalRank.waitFor();
  const week=await page.evaluate(()=>window.OfficeGame.abs());
  assert.equal(await page.locator('.tt-booking-sheet h3').innerText(),'Tag card · S'+(Math.floor((week-1)/16)+1)+' W'+(((week-1)%16)+1));
  await rivalRank.click();
  assert.ok(await page.locator('.tt-inspector').isVisible(),'pyramid links to the team inspector');
  await page.evaluate(()=>window.OfficeUI.go('tagteams'));
  await page.locator('[data-tag-book="'+initial.key+'"]').click();
  const c=await page.evaluate(team=>window.OfficeGame.S.tagBookings.fixtures.find(c=>c.a===team&&c.status==='signed'),initial.team);
  assert.ok(c,'booking accepted through UI');
  await page.evaluate(()=>window.OfficeUI.go('fixtures'));
  const bookingRow=page.locator('.phone-table tr[data-fixture-id="'+c.id+'"]');
  assert.equal(await bookingRow.count(),1,'signed tag booking appears exactly once in the shared fixture tables');
  assert.equal(await bookingRow.getAttribute('data-format'),'tag');
  assert.match(await bookingRow.innerText(),/Tag team/);
  assert.equal(await bookingRow.locator('.record-link').count(),5,'all four wrestlers and promoter linked');
  const fixtureContext=await browser.newContext({storageState:await page.context().storageState(),viewport:{width:390,height:844}});
  try{
   const phone=await fixtureContext.newPage();await phone.goto(BASE_URL,{waitUntil:'domcontentloaded'});
   await phone.locator('[data-title="load"]').click();await phone.locator('#app').waitFor({state:'visible'});
   await phone.evaluate(()=>window.OfficeUI.go('fixtures'));
   const card=phone.locator('.phone-card[data-fixture-id="'+c.id+'"]');
   assert.ok(await card.isVisible(),'tag fixture phone card');
   assert.ok(await card.getByRole('button',{name:'Withdraw',exact:true}).isVisible());
   const trust=await phone.evaluate(pid=>window.OfficeGame.P(pid).trust,c.pid);
   await card.getByRole('button',{name:'Withdraw',exact:true}).click();
   assert.equal(await card.count(),0,'cancelled fixture removed from shared screen');
   const outcome=await phone.evaluate(({id,pid})=>({status:window.OfficeGame.S.tagBookings.fixtures.find(x=>x.id===id).status,trust:window.OfficeGame.P(pid).trust}),{id:c.id,pid:c.pid});
   assert.equal(outcome.status,'cancelled');assert.equal(outcome.trust,Math.max(0,trust-6));
   assert.ok(await phone.locator('.s-fixtures-unified').isVisible(),'cancellation stays on fixtures');
  }finally{await fixtureContext.close();}
  await advanceTo(page,c.week);
  await page.evaluate(()=>window.OfficeUI.go('fixtures'));
  assert.ok(await bookingRow.getByRole('button',{name:'Play tag match',exact:true}).isVisible(),'current booking opens match directly');
  console.log('PASS unified fixtures: one signed tag row, contextual links, mobile cancellation and direct match access');
  // Fixture preconditions only: a contender with two previous matches, one
  // ordinary booked win, and enough time for an earned near fall. The current
  // result, save, scorer and challenge must all come from the real engine.
  await page.evaluate(id=>{
   const G=window.OfficeGame,s=G.S,C=window.OfficeTagCircuit,B=window.OfficeTagBookings;
   const c=s.tagBookings.fixtures.find(c=>c.id===id),t=window.OfficeTagTeams.get(s,c.a);
   const p=s.tagCircuit.promotions[c.pid],held=C.title(s,c.pid);
   if(!held||held.holder===c.b||held.holder===c.a)throw Error('Fixture must precede a challenge to another team holding the belts');
   t.record={...t.record,matches:2,wins:2};
   p.standings[t.id]={...p.standings[t.id],score:96,matches:2,wins:2,losses:0,draws:0};
   c.finish='win_clean';c.winner=c.a;c.minutes=15;
   // Isolate this booking's follow-up from unrelated generated offers.
   s.offers=s.offers.filter(o=>!B.isTagOffer(o)||o.a!==c.a);
   G.save();
  },c.id);
  await page.locator('#continue').click();
  const startConfirm=page.locator('#modal [data-dlg="confirm-start-night"]');
  if(await startConfirm.isVisible())await startConfirm.click();
  await page.locator('#tv #tt-plan').waitFor();
  assert.equal(await page.locator('#tv .strip .r').innerText(),'Match 1 of 1');
  await assertMatchNight(page,'Start match night opens shared TV for tag planning');
  assert.ok(await page.locator('.tag-plan-facts').getByText('Partnership',{exact:true}).isVisible());
  await plannerGeometry(page,'tag','approach');
  const touchContext=await browser.newContext({storageState:await page.context().storageState(),viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  try{
   const phone=await touchContext.newPage();
   await phone.goto(BASE_URL,{waitUntil:'domcontentloaded'});
   await phone.locator('[data-title="load"]').click();
   await phone.locator('#tt-plan').waitFor();
   const briefing=phone.locator('.tag-plan-briefing');
   assert.equal(await briefing.getAttribute('open'),null,'secondary briefing collapsed by default');
   await briefing.locator(':scope > summary').tap();
   assert.notEqual(await briefing.getAttribute('open'),null,'touch opens booking briefing');
   await briefing.getByText('Opposition scouting',{exact:true}).tap();
   assert.ok(await briefing.locator('[data-tag-scout]').isVisible(),'scouting remains reachable by touch');
   await briefing.locator(':scope > summary').tap();
   await phone.locator('.tag-planning-desk .desk-rail button').nth(2).tap();
   const heading=phone.locator('#tag-plan-stage-2 > h3');
   assert.ok(await heading.evaluate(e=>e===document.activeElement&&e.getBoundingClientRect().top>=0&&e.getBoundingClientRect().bottom<=innerHeight),'chosen stage heading focused and onscreen');
   await phone.setViewportSize({width:844,height:390});
   await reachable(phone.locator('[data-tag-spot-toggle="1"]'),{width:844,height:390},'landscape called spot');
   await phone.locator('[data-tag-spot-toggle="1"]').tap();
   assert.equal(await phone.locator('[data-tag-spot-toggle="1"]').getAttribute('aria-expanded'),'true');
   await phone.locator('[data-tag-spot-toggle="1"]').tap();
  }finally{await touchContext.close();}
  console.log('PASS P11D real touch briefing and stage navigation, landscape move picker');
  assert.equal(await page.locator('[data-tag-objective-brief] select').count(),3);
  assert.equal(await page.locator('[data-tag-objective-detail]').count(),3);
  assert.equal(await page.locator('.tag-planning-desk .sheet-body .desk-objectives li').count(),3,'one combined running order, not two duplicated lists');
  for(const [i,stage] of [[1,'teamwork'],[2,'finish-spots'],[3,'backstage'],[4,'review']]){
   await page.locator('.tag-planning-desk .desk-rail button').nth(i).click();
   await plannerGeometry(page,'tag',stage);
  }
  await page.locator('[data-tag-revise-objectives]').click();
  assert.match(await page.locator('.tag-planning-desk .desk-rail [aria-current="step"]').innerText(),/Approach/);
  await page.locator('[data-tag-objective="0"]').focus();
  await page.keyboard.press('ArrowDown');
  assert.ok(await page.locator('[data-tag-objective="0"]').inputValue(),'keyboard selects alternate objective without losing focus');
  assert.equal(await page.locator('[data-tag-objective="0"]').evaluate(e=>document.activeElement===e),true);
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.locator('[data-tag-objective="0"]').inputValue(),'');
  console.log('PASS P2E compact objective rows, one match sheet, keyboard choice and direct revision');
  for(const size of responsiveSizes){
   await page.setViewportSize(size);
   await reachable(page.locator('.tag-planning-desk .desk-rail button').last(),size,'planning rail');
   if(size.width<=360){
    const cols=await page.locator('.tag-planning-desk .desk-rail').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length);
    assert.equal(cols,3,'small-phone stage rail has three usable columns');
   }
   await visual(page,'tag-planning-approach');
   await scrollMeeting(page,'Approach '+size.width+'x'+size.height);
  }
  for(const size of [{width:1440,height:900},{width:1024,height:768},{width:390,height:844}]){
   await page.setViewportSize(size);
   for(const step of [1,2,3,4]){
    await page.locator('.tag-planning-desk .desk-rail button').nth(step).click();
    await scrollMeeting(page,'Planning step '+step+' '+size.width+'x'+size.height);
    if(step===2||step===4)await visual(page,'tag-planning-step-'+step+'-bottom');
   }
   await page.locator('.tag-planning-desk .desk-rail button').nth(2).click();
   await page.locator('[data-tag-spot-toggle="1"]').click();
   await scrollMeeting(page,'Expanded move catalogue '+size.width+'x'+size.height);
   await page.locator('[data-tag-spot-toggle="1"]').click();
  }
  await page.setViewportSize({width:1440,height:900});
  await page.locator('.tag-planning-desk .desk-rail button').nth(2).click();
  await page.locator('[data-tag-spot-toggle="1"]').click();
  assert.equal(await page.locator('#tt-plan input[name="leash"]').count(),0,'no redundant leash selector');
  const dennis=page.locator('[data-tag-dennis="1"] [data-dennis-choice]');
  assert.equal(await dennis.count(),3,'Dennis recommends both partners and a combination');
  assert.ok(await page.locator('[data-tag-dennis-hint="1"]').isVisible());
  const suggestion=await dennis.first().getAttribute('data-value');
  const initialProposals=await page.locator('#tt-plan input[name^="spot"]').evaluateAll(es=>es.map(e=>e.value));
  assert.ok(initialProposals.every(Boolean),'fresh team meeting proposes all three available spots');
  assert.equal(new Set(initialProposals).size,3,'proposed calls are distinct');
  assert.match(await page.locator('[data-tag-proposal="1"]').innerText(),/proposes/);
  await dennis.first().click();
  assert.equal(await page.locator('input[name="spot1"]').inputValue(),suggestion);
  await page.locator('[data-tag-spot-toggle="1"]').click();
  await page.locator('[data-tag-spot="1"][data-value=""]').click();
  assert.equal(await page.locator('input[name="spot1"]').inputValue(),'','manager can leave it open');
  assert.match(await page.locator('[data-tag-proposal="1"]').innerText(),/Manager/);
  await page.locator('.tag-planning-desk .desk-rail button').first().click();
  await page.locator('input[name="layout"][value="isolate"]').check();
   const objectiveTarget=page.locator('input[name="objectiveTarget"]').nth(2);
   await objectiveTarget.check();
   const targetId=await objectiveTarget.inputValue();
   assert.ok(targetId,'named opposing wrestler can be selected');
   assert.match(await page.locator('[data-tag-objective-brief]').innerText(),/Target:/);
   assert.match(await page.locator('[data-tag-objective-brief]').innerText(),/sustained ring control/);
   const objectives=page.locator('[data-tag-objective]');
   assert.equal(await objectives.count(),3);
   for(let i=0;i<3;i++)assert.equal(await objectives.nth(i).locator('option').count(),2,'each phase offers a different objective');
   await objectives.nth(1).selectOption({index:1});
   const selectedObjective=await objectives.nth(1).inputValue();
   assert.match(await page.locator('[data-tag-objective-brief]').innerText(),/Rotate without releasing/);
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('[data-title="load"]').click();
   await page.locator('#tt-plan').waitFor();
   assert.equal(await page.locator('input[name="objectiveTarget"]:checked').inputValue(),targetId,'named objective target survives unsigned reload');
   assert.equal(await page.locator('[data-tag-objective]').nth(1).inputValue(),selectedObjective,'selected tactical objective survives reload');
   await page.locator('input[name="layout"][value="tandem"]').check();
   assert.equal(await page.locator('input[name="objectiveTarget"]').first().isVisible(),false,'target choice only belongs to isolation');
   assert.equal(await page.locator('[data-tag-objective]').nth(1).inputValue(),'','different layout resets incompatible objective');
   // The selected alternate must change an untouched proposed move and Dennis's advice.
   await page.locator('[data-tag-objective]').nth(2).selectOption({index:1});
   await page.locator('.tag-planning-desk .desk-rail button').nth(2).click();
   await page.locator('[data-tag-spot-toggle="2"]').click();
   const teamAdvice=page.locator('[data-tag-dennis="2"] [data-dennis-choice]');
   assert.ok(await teamAdvice.count()>0,'Dennis recommends a feasible tandem');
   assert.ok((await teamAdvice.evaluateAll(es=>es.map(e=>e.dataset.value))).every(k=>k.startsWith('team:')));
   await page.locator('[data-tag-spot-filter="2"][data-group="2"]').click();
   await page.locator('[data-tag-spot-fit="2"]').check();
   const fitRows=page.locator('[data-tag-spot-group="2"]:visible [data-tag-spot]:visible');
   assert.ok(await fitRows.count()>1,'multiple fitting tandem alternatives');
   assert.ok((await fitRows.evaluateAll(es=>es.map(e=>e.dataset.objectiveFit))).every(x=>x==='yes'));
   await page.locator('[data-tag-spot-toggle="2"]').click();
   console.log('PASS P2C objective-aware advice and multiple filtered alternatives');
   console.log('PASS P2B alternate phase objective and draft restore');
   console.log('PASS P2A tactical objectives, named target and draft restore');
  await page.locator('.tag-planning-desk .desk-rail button').nth(2).click();
  assert.equal(await page.locator('input[name="spot1"]').inputValue(),'','changing layout preserves explicit Leave open');
  assert.ok(await page.locator('input[name="spot2"]').inputValue(),'untouched closing spot remains proposed');
  await page.locator('[data-tag-spot-toggle="1"]').click();
  await page.locator('[data-tag-spot-kind="1"]').selectOption('reversal');
  const reversalRows=page.locator('[data-tag-spot-group="1"]:visible [data-tag-spot]:visible');
  assert.ok(await reversalRows.count()>1,'multiple legal named counter choices');
  assert.ok((await reversalRows.evaluateAll(es=>es.map(e=>e.dataset.kind))).every(k=>k==='reversal'));
  await page.locator('[data-tag-spot-search="1"]').fill('no-such-move-123');
  assert.equal(await reversalRows.count(),0);
  await page.locator('[data-tag-spot-search="1"]').fill('');
  await page.locator('[data-tag-spot-kind="1"]').selectOption('all');
  await page.locator('[data-tag-spot-toggle="1"]').click();
  console.log('PASS tag called-spot finder: multiple counters, tactical search and phase-specific choices');
  const finishChoices=page.locator('input[name="finishRoute"]');
  assert.ok(await finishChoices.count()>2,'the planner offers alternative real finish moves');
  await page.locator('input[name="finishRoute"][value="finisher"]').check();
  assert.match(await page.locator('[data-tag-finish-move]').innerText(),/finisher/i);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-title="load"]').click();
  await page.locator('#tt-plan').waitFor();
  await assertMatchNight(page,'Continue Game reopens full-screen tag planning');
  assert.match(await page.locator('.tag-planning-desk .desk-rail [aria-current="step"]').innerText(),/Finish & spots/);
  assert.ok(await page.locator('input[name="finishRoute"][value="finisher"]').isChecked(),'unsigned finishing move retained on Continue');
  assert.equal(await page.locator('input[name="spot1"]').inputValue(),'','explicit open spot retained on Continue');
  assert.match(await page.locator('[data-tag-proposal="1"]').innerText(),/Manager/);
  console.log('PASS Continue restores the unsigned tag planning stage, selected finish and explicit open spot');
  // Choose an actual graph-derived fragment through the existing spot picker.
  const sequenceCall=await page.evaluate(id=>{
   const G=window.OfficeGame,E=window.OfficeTagMatch,P=window.OfficeTagBookings.planFor(G.S,id);
   for(const o of E.optionsForSlot(P.calledOptions,1).filter(o=>o.actor&&o.kind==='offence')){
    if(E.sequenceCandidates(P.members,P.rivals,1,o.key).length)return {key:o.key,group:P.fixture.aMembers.indexOf(o.actor)};
   }
   throw Error('No legal sequence available in the middle phase');
  },c.id);
  await page.locator('[data-tag-spot-toggle="1"]').click();
  await page.locator('[data-tag-spot-filter="1"][data-group="'+sequenceCall.group+'"]').click();
  await page.locator('[data-tag-spot-group="1"]:visible [data-tag-spot][data-value="'+sequenceCall.key+'"]').click();
  const seqSelect=page.locator('[data-tag-sequence="1"]');
  assert.ok(await seqSelect.isVisible());
  assert.ok(await seqSelect.locator('option').count()>1);
  await seqSelect.selectOption({index:1});
  const sequenceText=await seqSelect.locator('option:checked').innerText();
  const detail=page.locator('#tag-sequence-detail-1');
  assert.ok(await seqSelect.locator('optgroup').count()>0,'sequence alternatives have named types');
  assert.ok(await detail.locator('ol li').count()>=2,'selected sequence shows ordered individual steps');
  assert.match(await detail.innerText(),/Against .*Base move stamina cost/);
  assert.match(await detail.innerText(),/Legal pairing and position/);
  const sequenceDetail=await detail.innerText();
  await plannerGeometry(page,'tag','linked sequence');
  await page.setViewportSize({width:390,height:844});
  await plannerGeometry(page,'tag','linked sequence mobile');
  await page.setViewportSize({width:1280,height:800});

  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-title="load"]').click();
  await page.locator('#tt-plan').waitFor();
  assert.equal(await seqSelect.locator('option:checked').innerText(),sequenceText);
  assert.equal(await detail.innerText(),sequenceDetail,'selected entry and performer detail restored');
  assert.match(await page.locator('.sheet-body').innerText(),/Sequence \(planned\)/);
  await page.locator('[data-tag-spot-toggle="1"]').click();
  await page.locator('[data-tag-spot="1"][data-value=""]').click();
  assert.equal(await seqSelect.isVisible(),false);
  assert.equal(await page.locator('input[name="spot1"]').inputValue(),'');
  console.log('PASS P4B select real linked fragment, restore draft and clear on changed call');

  // A controlled career fixture guarantees a genuine microphone objection,
  // without injecting match events or bypassing the normal signing flow.
  const meetingCast=await page.evaluate(id=>{
   const G=window.OfficeGame,c=G.S.tagBookings.fixtures.find(c=>c.id===id),[a,b]=c.aMembers;
   G.W(a).ego=80;G.W(a).mic=90;G.W(a).heat=20;G.W(b).ego=30;G.W(b).mic=30;G.W(b).heat=80;G.W(b).fatigue=48;
   const team=window.OfficeTagTeams.get(G.S,c.a);window.OfficeTagTeams.rel(team);team.trust[a]=60;team.trust[b]=60;G.save();return {a,b};
  },c.id);
  await page.locator('.tag-planning-desk .desk-rail button').nth(3).click();
  await page.locator('input[name="speaker"][value="'+meetingCast.b+'"]').check();
  await page.locator('.tag-planning-desk .desk-rail button').nth(1).click();
  await page.locator('input[name="tags"][value="long"]').check();
  await page.locator('input[name="starter"][value="'+meetingCast.a+'"]').check();
  await page.locator('.tag-planning-desk .desk-rail button').first().click();
  await page.locator('input[name="layout"][value="comeback"]').check();
  for(let i=0;i<4;i++)await page.locator('.tag-plan-actions button').filter({hasText:/^(Next:|Review the match)/}).click();
  await page.getByRole('button',{name:'Sign this layout',exact:true}).click();
  await page.locator('[data-tag-meeting-answer="trade-share"]').waitFor();
  assert.ok(await page.locator('[data-tag-meeting-line]').innerText());
  assert.match(await page.locator('.tag-meeting-evidence').innerText(),/microphone|talking/i);
  await plannerGeometry(page,'tag','negotiation');
  await page.setViewportSize({width:390,height:844});
  await reachable(page.locator('[data-tag-meeting-answer="trade-share"]'),{width:390,height:844},'linked microphone choice');
  await page.locator('[data-tag-meeting-answer="trade-share"]').focus();
  await page.keyboard.press('Enter');
  await page.locator('[data-tag-meeting-answer="confirm"]').waitFor();
  assert.ok(await page.locator('[data-tag-meeting-answer]').first().evaluate(e=>e===document.activeElement),'keyboard negotiation advances focus to the next response');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-title="load"]').click();
  await page.locator('[data-tag-meeting-answer="confirm"]').waitFor();
  assert.match(await page.locator('.tag-meeting-negotiation').innerText(),/Proposed package \(not agreed yet\)/);
  await page.locator('[data-tag-meeting-answer="confirm"]').click();
  assert.match(await page.locator('.tag-meeting-negotiation').innerText(),/Agreed compromises/);
  await page.locator('[data-tag-meeting-answer="accept"]').filter({hasText:'Use normal tag rhythm'}).waitFor();
  await page.locator('[data-tag-meeting-answer="accept"]').filter({hasText:'Use normal tag rhythm'}).click();
  for(let i=0;i<6;i++){
   const decline=page.locator('[data-tag-meeting-answer="decline"]');if(!await decline.count())break;
   await decline.click();
  }
  await page.locator('[data-tag-meeting-sign]').waitFor();
  assert.equal(await page.evaluate(id=>!!window.OfficeGame.S.tagBookings.fixtures.find(c=>c.id===id).plan,c.id),false,'no plan signed during negotiation');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-title="load"]').click();
  await page.locator('[data-tag-meeting-sign]').waitFor();
  assert.match(await page.locator('.tag-meeting-transcript').innerText(),/microphone/i);
  assert.ok(await page.locator('.tag-meeting-transcript li p').count()>2);
  console.log('PASS P3D voiced discussion, Dennis evidence and transcript restore');
  await page.locator('[data-tag-meeting-sign]').click();
  await page.locator('[data-segment-tag]').first().waitFor();
  assert.equal(await page.evaluate(id=>window.OfficeGame.S.tagBookings.fixtures.find(c=>c.id===id).plan.speaker,c.id),meetingCast.a);
  assert.equal(await page.evaluate(id=>window.OfficeGame.S.tagBookings.fixtures.find(c=>c.id===id).plan.starter,c.id),meetingCast.b);
  assert.equal(await page.evaluate(id=>window.OfficeGame.S.tagBookings.fixtures.find(c=>c.id===id).plan.agreements.length,c.id),1);
  console.log('PASS P3C linked role trade, partner confirmation reload and signed concessions');
  assert.equal(await page.evaluate(id=>window.OfficeGame.S.tagBookings.fixtures.find(c=>c.id===id).plan.tags,c.id),'normal','accepted tactical rhythm persisted');
  console.log('PASS P3B optional tactical bargaining, accepted condition-based rhythm and reload');
  await page.setViewportSize({width:1440,height:900});
  console.log('PASS P3A named counterproposal, mobile access, unsigned discussion reload and negotiated signing');
  assert.equal(await page.evaluate(id=>window.OfficeGame.S.tagBookings.fixtures.find(c=>c.id===id).plan.finishRoute,c.id),'finisher','actual finishing method signed');
  assert.equal(await page.evaluate(id=>window.OfficeGame.S.tagBookings.fixtures.find(c=>c.id===id).plan.layout,c.id),'comeback','signed tag-specific layout');
  const menu=page.locator('#tv.tag-promo-tv .desk-table');
  await menu.waitFor();
  await assertMatchNight(page,'Promo remains in the shared match-night surface');
  assert.ok(await menu.locator('button[data-segment-tag]').count()>=9,'all available tag formats use the shared singles decision table');
  assert.equal(await page.locator('.tag-promo-matchup .tag-promo-person').count(),4,'all four wrestlers shown');
  assert.match(await page.locator('#tag-promo-advice').innerText(),/Dennis:/);
  assert.match(await menu.innerText(),/Trust risk/);
  const alternate=await page.evaluate(id=>{const c=OfficeGame.S.tagBookings.fixtures.find(x=>x.id===id);return c.aMembers.find(x=>x!==c.plan.speaker);},c.id);
  for(const format of ['solo','vignette','grilling'])assert.equal(await menu.locator('[data-segment-tag="'+format+':'+alternate+'"]').count(),1);
  // Use an isolated real career save to exercise the shared vignette category controls.
  const filterContext=await browser.newContext({viewport:{width:390,height:844},storageState:await page.context().storageState()});
  try{
   const filterPage=await filterContext.newPage();await filterPage.goto(BASE_URL);await filterPage.locator('[data-title="load"]').click();
   await filterPage.locator('[data-segment-tag="vignette:'+alternate+'"]').click();
   const filters=filterPage.locator('[data-tt-segcat]');
   for(let step=0;step<4&&!(await filters.count());step++){
    const choice=filterPage.locator('[data-tt-say]').first();await choice.waitFor();if(await filters.count())break;await choice.click();
   }
   assert.ok(await filters.count()>2,'vignette offers actual shared category filters');
   const all=filterPage.locator('[data-tt-say]'),total=await all.count();
   const category=await filters.nth(1).getAttribute('data-tt-segcat');await filters.nth(1).click();
   assert.ok(await all.count()>0&&await all.count()<total,'category filters real choices');
   await filterPage.locator('[data-tt-segsort="fit"]').click();
   assert.equal(await filterPage.locator('[data-tt-segsort="fit"]').getAttribute('aria-pressed'),'true');
   await filterPage.reload({waitUntil:'domcontentloaded'});await filterPage.locator('[data-title="load"]').click();
   await filterPage.locator('[data-tt-segsort="fit"]').waitFor();
   assert.equal(await filterPage.locator('[data-tt-segsort="fit"]').getAttribute('aria-pressed'),'true');
   assert.equal(await filterPage.locator('[data-tt-segcat="'+category+'"]').getAttribute('aria-pressed'),'true');
   assert.equal(await filterPage.evaluate(id=>OfficeGame.S.tagBookings.fixtures.find(x=>x.id===id).promoState.team.speaker.id,c.id),alternate);
   console.log('PASS P7B alternate vignette speaker and shared category/fit filters across mobile reload');
  }finally{await filterContext.close();}

  // P7G: run individual grilling and conditional signing through the real
  // match-night UI in separate saves; never alter the title-match journey.
  for(const format of ['grilling:'+alternate,'signing']){
   const ctx=await browser.newContext({viewport:{width:390,height:844},storageState:await page.context().storageState()});
   try{
    const probe=await ctx.newPage();await probe.goto(BASE_URL);await probe.locator('[data-title="load"]').click();
    await probe.locator('[data-segment-tag]').first().waitFor();
    if(format==='signing'){
     // This fixture is not necessarily a title match or blow-off. Keep the
     // real career untouched; explicitly configure an eligible isolated
     // signing scenario and reopen the saved promo menu.
     const eligible=await probe.evaluate(id=>{const G=OfficeGame,c=G.S.tagBookings.fixtures.find(x=>x.id===id);const eligible=!!c.title||c.tag==='Blow-off';if(!eligible){c.tag='Blow-off';G.save();}return eligible;},c.id);
     if(!eligible){
      assert.equal(await probe.locator('[data-segment-tag="signing"]').count(),0,'ordinary fixture does not offer a signing');
      await probe.reload({waitUntil:'domcontentloaded'});await probe.locator('[data-title="load"]').click();
     }
    }
    await probe.locator('[data-segment-tag="'+format+'"]').click();
    const choices=probe.locator('[data-tt-say]');
    await choices.first().waitFor();
    for(const size of responsiveSizes){
     await probe.setViewportSize(size);await reachable(choices.last(),size,format+' last choice');
    }
    await probe.setViewportSize({width:390,height:844});
    await paired(probe,'p7g-'+format.split(':')[0]+'-opening');
    if(format.startsWith('grilling')){
     const state=await probe.evaluate(id=>OfficeTagBookings.promoState(OfficeGame.S,id),c.id);
     assert.equal(state.team.speaker.id,alternate);assert.equal(state.questions[0],'team-context');
     assert.ok((await probe.locator('#tagPromoTalk').innerText()).includes(state.teamGrill.question));
     const choice=probe.locator('[data-tt-say="straight"]');await choice.focus();await probe.keyboard.press('Enter');
     assert.ok(await choices.first().evaluate(e=>document.activeElement===e),'keyboard focus follows next grilling decision');
     assert.ok((await probe.locator('#tagPromoTalk').innerText()).includes(state.teamGrill.answer));
    }else{
     await probe.locator('[data-tt-say="sign"]').click();await probe.locator('[data-tt-say="face"]').click();
     await probe.locator('[data-tt-say="signing-calm"]').waitFor();
     await probe.reload({waitUntil:'domcontentloaded'});await probe.locator('[data-title="load"]').click();
     await probe.locator('[data-tt-say="signing-calm"]').waitFor();
     await paired(probe,'p7g-signing-partner');
     await probe.locator('[data-tt-say="signing-calm"]').click();
     assert.match(await probe.locator('#tag-promo-signing-response').innerText(),/Kept back/);
     assert.ok(await probe.locator('[data-tt-say="shake"]').isVisible());
    }
    await finishPromo(probe);
    await reachable(probe.locator('#tt-promo-done'),{width:390,height:844},format+' completion');
    console.log('PASS P7G '+format+' responsive choices, transcript and completion');
   }finally{await ctx.close();}
  }

  for(const size of [...responsiveSizes,{width:1440,height:900}]){
   const {width}=size;await page.setViewportSize(size);
   const last=menu.locator('button[data-segment-tag]').last();
   await last.scrollIntoViewIfNeeded();
   const bounds=await last.boundingBox();
   assert.ok(bounds&&bounds.x>=-1&&bounds.x+bounds.width<=width+1,'last format remains reachable at width '+width);
   assert.ok(await page.locator('#tt-skip').isVisible(),'skip remains visible');
  }
  await page.setViewportSize({width:1440,height:900});
  const pickerGeometry=await menu.evaluate(e=>{const b=e.getBoundingClientRect(),body=e.closest('.wbody').getBoundingClientRect(),h=e.closest('.wbody').querySelector('.tag-promo-matchup').getBoundingClientRect();return {coverage:b.width/body.width,afterHeader:b.top>=h.bottom-1};});
  assert.ok(pickerGeometry.coverage>.9&&pickerGeometry.afterHeader,'tag promo picker fills the desk below its cast: '+JSON.stringify(pickerGeometry));
  await paired(page,'tag-promo-format');
  await page.locator('[data-segment-tag="faceoff"]').click();
  await page.locator('#tv.tag-promo-tv .desk-transcript').waitFor();
  await page.locator('#tv.tag-promo-tv .crowd-broadcast').waitFor();
  await page.locator('#tv.tag-promo-tv .desk-table [data-tt-say]').first().waitFor();
  console.log('PASS tag promo desk: shared singles format table, four-person header, mobile reachability, transcript, crowd and response table');
  for(const size of responsiveSizes){
   await page.setViewportSize(size);
   await reachable(page.locator('[data-tt-say]').last(),size,'promo answer');
  }
  await page.setViewportSize({width:1440,height:900});
  const promoGeometry=await page.locator('#tv.tag-promo-tv .wbody').evaluate(e=>{
   const rect=sel=>{const b=e.querySelector(sel).getBoundingClientRect();return {top:b.top,bottom:b.bottom,left:b.left,right:b.right,height:b.height};};
   return {header:rect('.tag-promo-matchup'),crowd:rect('.crowd-broadcast'),conversation:rect('.promo-conversation'),choices:rect('.decide2')};
  });
  assert.ok(promoGeometry.header.height>30&&promoGeometry.header.bottom<=promoGeometry.crowd.top+1,'cast and crowd occupy separate visible rows');
  assert.ok(promoGeometry.crowd.bottom<=Math.min(promoGeometry.conversation.top,promoGeometry.choices.top)+1&&promoGeometry.conversation.right<=promoGeometry.choices.left+1,'live promo splits below the crowd, not over the header');
  await paired(page,'tag-promo-response');
  await page.locator('[data-tt-say]').first().click();
  await page.locator('[data-tt-say="partner-handoff"]').waitFor();
  await page.locator('[data-tt-say="partner-handoff"]').click();
  await page.locator('[data-tt-say="partner-ack"]').waitFor();
  const pendingPartner=await page.evaluate(id=>OfficeGame.S.tagBookings.fixtures.find(x=>x.id===id).promoState.team.partnerDecision,c.id);
  assert.ok(pendingPartner.pending);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-title="load"]').click();
  await page.locator('[data-tt-say="partner-ack"]').waitFor();
  assert.deepEqual(await page.evaluate(id=>OfficeGame.S.tagBookings.fixtures.find(x=>x.id===id).promoState.team.partnerDecision,c.id),pendingPartner);
  await page.locator('[data-tt-say="partner-ack"]').click();
  assert.equal(await page.locator('[data-tt-say="partner-handoff"]').count(),0);
  assert.match(await page.locator('#tag-promo-partner-decision').innerText(),/acknowledged/);
  console.log('PASS P7D pending live partner decision resumes and returns to the existing duel');
  await finishPromo(page);
  // Search deterministic starting seeds using the actual booked-match engine.
  // Retain its *untouched* starting checkpoint, not the simulated outcome.
  // The sandbox must independently replay it and the career must verify it.
  const expected=await page.evaluate(id=>{
   const G=window.OfficeGame,s=G.S,B=window.OfficeTagBookings,E=window.OfficeTagMatch,TP=window.OfficeTagPromo;
   const c=s.tagBookings.fixtures.find(c=>c.id===id);
   B.promoDone(s,id,TP.result(B.promoState(s,id)));
   const base=c.seed>>>0;
   for(let i=0;i<180;i++){
    c.seed=(base+Math.imul(i,2654435761))>>>0;s.tagBookings.active=null;
    const start=B.start(s,id);start.M.rState=start.M.r.getState();
    const probe=E.restore(JSON.parse(JSON.stringify(start)));
    let steps=0;
    while(!probe.done&&steps++<2500){
     const frame=E.next(probe);
     if(frame?.kind==='decision'&&!frame.lines.length&&probe.M.decision)E.resolve(probe,probe.M.decision.options[0].id);
    }
    const result=probe.final;
    if(result?.winner!==c.a||result.finish!=='pinfall')continue;
    const save=probe.events.find(e=>e.id==='partner_save'&&e.side==='w'&&e.saver!==result.scorer&&e.defender===result.scorer);
    if(!save||probe.events.some(e=>e.id==='tag_refused'&&e.side==='w'))continue;
    // A deterministic successful crowd response is a fixture prerequisite,
    // just as the witnessed save is. Never alter the actual settled result.
    let hash=2166136261;for(const ch of c.id+'|'+c.seed+'|p8f|'+save.saver+'|micTitle'){hash^=ch.charCodeAt(0);hash=Math.imul(hash,16777619);}
    if(((hash>>>0)%10007)/10007>=.32)continue;
    G.save();return {seed:c.seed,scorer:result.scorer,saver:save.saver,champion:window.OfficeTagCircuit.title(s,c.pid).holder,attempt:i+1};
   }
   s.tagBookings.active=null;c.seed=base;G.save();throw Error('No earned pin-save followed by the saved wrestler’s winning pin in 180 genuine engine runs');
  },c.id);
  console.log('TITLE SCENARIO '+JSON.stringify(expected));
  // P6I: save genuine pending interventions in isolated career copies. The
  // live career used for the title test below is never advanced or altered.
  const decisionStorage=await page.context().storageState();
  for(const [kind,decisionId,choiceId] of [
   ['cheap','tag_apron_interference','tag_cheap_shot'],
   ['rescue','tag_partner_rescue','tag_partner_save'],
   ['counter','tag_counter_interference','tag_alert_referee']
  ]){
   const context=await browser.newContext({storageState:decisionStorage,viewport:{width:1440,height:900},reducedMotion:'reduce'});
   try{
    const trial=await context.newPage();
    // Prevent the initial renderer from sending stale progress while preparing the isolated checkpoint.
    const betaRoute='**/beta-vision-preview.html?**';await trial.route(betaRoute,route=>route.abort());
    await trial.goto(BASE_URL,{waitUntil:'domcontentloaded'});
    await trial.locator('[data-title="load"]').click();
    await trial.locator('.tag-beta-frame').waitFor({state:'visible'});
    // Discard this presentation before preparing the next actual engine checkpoint.
    // Only the isolated test save is modified.
    const expected=await trial.evaluate(({id,kind,decisionId,choiceId})=>{
     const G=window.OfficeGame,E=window.OfficeTagMatch,B=window.OfficeTagBookings,s=G.S;
     const c=s.tagBookings.fixtures.find(x=>x.id===id),base=c.seed>>>0;
     const snapshot=T=>{T.M.rState=T.M.r.getState();return JSON.parse(JSON.stringify(T));};
     const summarize=T=>({id:T.M.decision?.id||null,t:T.M.t,legal:{...T.legal},auto:{...T.auto},rng:T.M.r.getState()>>>0,log:T.log.length,events:T.events.length,intervention:JSON.parse(JSON.stringify(T.intervention||null))});
     for(let i=0;i<40;i++){
      c.seed=(base+Math.imul(i,2654435761))>>>0;s.tagBookings.active=null;
      if(kind==='cheap')c.plan.leash='free';
      const T=B.start(s,id);
      if(kind==='cheap')E.setInterferenceChoice(T,true);
      if(kind==='rescue')E.setRescueChoice(T,true);
      if(kind==='counter'){T.rivalDirty=true;E.setCounterChoice(T,true);}
      let n=0;
      while(!T.done&&n++<2500){
       if(T.M.decision?.id===decisionId){
        const before=summarize(T),options=T.M.decision.options.map(o=>({id:o.id,label:o.label}));
        const probe=E.restore(snapshot(T));E.replay(probe,['d',choiceId]);const chosen=summarize(probe);
        E.replay(probe,['n']);const after=summarize(probe);
        s.tagBookings.resume={cid:id,week:G.abs(),stage:'live',display:'beta'};
        G.save();return {before,chosen,after,options,cash:s.cash,history:s.history.length};
       }
       if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);else E.next(T);
      }
     }
     throw Error('No genuine '+decisionId+' opportunity found in isolated engine runs');
    },{id:c.id,kind,decisionId,choiceId});
    await trial.unroute(betaRoute);
    const state=()=>trial.evaluate(()=>{
     const s=window.OfficeGame.S,T=s.tagBookings.active.engine;
     return {match:{id:T.M.decision?.id||null,t:T.M.t,legal:{...T.legal},auto:{...T.auto},rng:T.M.r.getState()>>>0,log:T.log.length,events:T.events.length,intervention:JSON.parse(JSON.stringify(T.intervention||null))},cash:s.cash,history:s.history.length};
    });
    const openPending=async()=>{
     await trial.reload({waitUntil:'domcontentloaded'});
     await trial.locator('[data-title="load"]').click();
     const shell=trial.frameLocator('.tag-beta-frame'),ring=shell.frameLocator('#feed').frameLocator('#frame');
     await shell.locator('#feed').waitFor();
     const silent=ring.locator('#betaAudioSilent');
     // A pending match may still need the normal sound consent.
     await ring.locator('#betaAudioSilent:visible, #decision:not([hidden])').first().waitFor({state:'attached'});
     if(await silent.isVisible())await silent.click();
     await shell.locator('#liveOptions button').first().waitFor();
     return shell;
    };
    const shell=await openPending();
    assert.deepEqual(await state(),{match:expected.before,cash:expected.cash,history:expected.history},kind+' reload retains pending checkpoint without engine advancement');
    assert.deepEqual(await shell.locator('#liveOptions button b').allTextContents(),expected.options.map(o=>o.label));
    assert.ok(await shell.locator('#callDock .tag-auto input').isDisabled());
    if(kind==='rescue'){
     // Independently exercise the actual BETA-VISION option and journal
     // from the same saved pending decision; keep the original for fallback.
     const alternate=await browser.newContext({storageState:await context.storageState(),viewport:{width:1440,height:900},reducedMotion:'reduce'});
     try{
      const p=await alternate.newPage();await p.goto(BASE_URL,{waitUntil:'domcontentloaded'});await p.locator('[data-title="load"]').click();
      const v=p.frameLocator('.tag-beta-frame'),r=v.frameLocator('#feed').frameLocator('#frame');
      await r.locator('#betaAudioSilent:visible, #decision:not([hidden])').first().waitFor({state:'attached'});
      if(await r.locator('#betaAudioSilent').isVisible())await r.locator('#betaAudioSilent').click();
      await v.locator('#liveOptions button').nth(expected.options.findIndex(o=>o.id===choiceId)).click();
      await p.waitForFunction(id=>window.OfficeGame.S.tagBookings.active.engine.intervention?.choice===id,choiceId);
      assert.deepEqual(await p.evaluate(()=>{const s=window.OfficeGame.S,T=s.tagBookings.active.engine;return {match:{id:T.M.decision?.id||null,t:T.M.t,legal:{...T.legal},auto:{...T.auto},rng:T.M.r.getState()>>>0,log:T.log.length,events:T.events.length,intervention:JSON.parse(JSON.stringify(T.intervention||null))},cash:s.cash,history:s.history.length};}),{match:expected.chosen,cash:expected.cash,history:expected.history},'BETA-VISION journals exactly the accepted rescue choice');
     }finally{await alternate.close();}
    }
    // Transfer the authenticated pending choice to the original commentary.
    await trial.frames().find(f=>f.url().includes('beta-vision-preview.html')).evaluate(()=>document.getElementById('betaFallback').click());
    await trial.locator('#tag-decision [data-tag-choice]').first().waitFor();
    assert.deepEqual(await trial.locator('#tag-decision [data-tag-choice]').evaluateAll(bs=>bs.map(b=>b.dataset.tagChoice)),expected.options.map(o=>o.id));
    assert.deepEqual(await state(),{match:expected.before,cash:expected.cash,history:expected.history},kind+' fallback preserves checkpoint');
    assert.ok(await trial.locator('#tag-auto').isDisabled());
    assert.ok(await trial.locator('#tag-now').isDisabled());
    await trial.locator('#tag-decision [data-tag-choice="'+choiceId+'"]').click();
    assert.deepEqual(await state(),{match:expected.chosen,cash:expected.cash,history:expected.history},kind+' resolves exactly the chosen intervention once');
    await trial.reload({waitUntil:'domcontentloaded'});
    await trial.locator('[data-title="load"]').click();
    await trial.locator('#tag-fallback').waitFor({state:'visible'});
    assert.deepEqual(await state(),{match:expected.chosen,cash:expected.cash,history:expected.history},kind+' reload after the choice retains deferred consequences');
    // The exact next engine frame is independently compared with the same
    // checkpoint through the ordinary commentary stepping path.
    await trial.locator('#tag-pause').click();
    await trial.waitForFunction(()=>!window.OfficeGame.S.tagBookings.active.engine.intervention);
    await trial.locator('#tag-pause').click();
    assert.deepEqual(await state(),{match:expected.after,cash:expected.cash,history:expected.history},kind+' consequence is applied once at the saved match clock');
    console.log('PASS P6I '+kind+' pending reload, BETA-VISION fallback and post-choice reload');
   }finally{await context.close();}
  }
  // Exercise the actual authenticated fallback transition in a separate save.
  const fallbackContext=await browser.newContext({storageState:await page.context().storageState(),viewport:{width:1440,height:900}});
  try{
   await fallbackContext.addInitScript(()=>{
    if(window===window.top)return;
    window.addEventListener('message',e=>{
     if(e.origin!==location.origin||e.source!==parent||e.data?.type!=='beta-career-fixture')return;
     parent.postMessage({type:'beta-career-fallback',token:e.data.token||e.data.snapshot?.token},location.origin);
    });
   });
   const fallback=await fallbackContext.newPage();await fallback.goto(BASE_URL,{waitUntil:'domcontentloaded'});
   await fallback.locator('[data-title="load"]').click();await fallback.locator('#app').waitFor({state:'visible'});
   const desk=fallback.locator('#tag-fallback');
   await desk.waitFor({state:'visible'});
   await assertMatchNight(fallback,'Commentary fallback remains in match night');
   assert.ok(await desk.getByRole('heading',{name:'Live commentary',exact:true}).isVisible());
   assert.equal(await desk.locator('.tag-worker').count(),4);
   const feed=await desk.locator('.tag-feed-window').boundingBox(),bench=await desk.locator('.tag-ringside-window').boundingBox();
   assert.ok(feed&&bench&&feed.x<bench.x&&feed.width>bench.width,'commentary is the main left-hand window');
   await desk.locator('#tag-pause').click();
   assert.equal(await desk.locator('#tag-pause').innerText(),'Resume');
   const fallbackFeedback=await fallback.evaluate(()=>{const q=OfficeTagMatch.liveCondition(OfficeGame.S.tagBookings.active.engine);return {control:q.controlText+(q.pressureText?' · '+q.pressureText:''),call:q.callFeedback?.text||'Your calls go to the legal wrestler. They may not listen.'};});
   assert.equal(await desk.locator('#tag-live-control').innerText(),fallbackFeedback.control);
   assert.equal(await desk.locator('#tag-hint').innerText(),fallbackFeedback.call);
   await desk.locator('[data-tag-view="key"]').click();
   assert.equal(await desk.locator('[data-tag-view="key"]').getAttribute('aria-pressed'),'true');
   await fallback.setViewportSize({width:390,height:844});
   assert.ok(await desk.locator('#tag-caption').isVisible());
   const mobileFeed=await desk.locator('.tag-feed-window').boundingBox(),mobileBench=await desk.locator('.tag-ringside-window').boundingBox();
   assert.ok(mobileFeed&&mobileBench&&mobileFeed.y<mobileBench.y,'commentary comes first on mobile');
   assert.equal(await desk.locator('[data-tag-call]').count(),6);
   assert.ok(await desk.locator('[data-tag-call="big"]').isVisible());
   assert.ok(await desk.locator('[data-tag-call="sheet"]').isVisible());
   assert.ok(await desk.locator('#tag-live-layout .ps-beat').count()>=3);
   assert.ok(await desk.locator('#tag-now').count());
   await desk.locator('#tag-auto').uncheck();
   assert.equal(await fallback.evaluate(()=>window.OfficeGame.S.tagBookings.active.engine.auto.w),false);
   await desk.locator('#tag-auto').check();
   for(const [id,key] of [['interference','askInterference'],['rescue','askRescue'],['counter','askCounter']]){
    const check=desk.locator('#tag-ask-'+id);await check.check();
    assert.equal(await fallback.evaluate(k=>window.OfficeGame.S.tagBookings.active.engine[k],key),true);
    await check.uncheck();
    assert.equal(await fallback.evaluate(k=>window.OfficeGame.S.tagBookings.active.engine[k],key),false);
   }
   for(let i=0;i<30&&!(await fallback.locator('#tag-result [data-report-tab]').count());i++){
    const choice=fallback.locator('[data-tag-choice]').first();
    if(await choice.isVisible())await choice.click();else await desk.locator('#tag-end').click();
   }
   await fallback.locator('#tag-result [data-report-tab="layout"]').click();
   assert.ok(await fallback.locator('[data-tag-plan-report]').isVisible());
   assert.match(await fallback.locator('[data-tag-finish-planned]').innerText(),/finisher/i);
   const paid=await fallback.evaluate(id=>{const s=window.OfficeGame.S;return {cash:s.cash,n:s.history.filter(h=>h.cid===id).length};},c.id);
   assert.equal(paid.n,1);
   await fallback.reload({waitUntil:'domcontentloaded'});
   await fallback.locator('[data-title="load"]').click();
   await fallback.locator('#tag-result [data-report-tab="commentary"]').click();
   assert.ok(await fallback.locator('#bv-panel-commentary .fulllog li').count()>0);
   assert.deepEqual(await fallback.evaluate(id=>{const s=window.OfficeGame.S;return {cash:s.cash,n:s.history.filter(h=>h.cid===id).length};},c.id),paid);
   await reachable(fallback.locator('#tag-after'),{width:390,height:844},'fallback after-bell button');
   await fallback.locator('#tag-after').click();
   const choices=fallback.locator('[data-tt-after]');
   await choices.first().waitFor();
   await fallback.locator('[data-tt-after="none"]').click();
   await fallback.locator('#tag-show-next').click();
   await fallback.locator('#tv').waitFor({state:'hidden'});
   assert.equal(await fallback.evaluate(()=>window.OfficeGame.abs()),c.week+1,'fallback uses shared Finish show');
  }finally{await fallbackContext.close();}
  console.log('PASS tag commentary fallback: authenticated transition, dominant commentary, four wrestlers, mobile ordering, pause, archive and actual tag control');
  await page.locator('#tt-promo-done').click();
  const beta=page.frameLocator('.tag-beta-frame'),ring=beta.frameLocator('#feed').frameLocator('#frame');
  await beta.locator('#seek').waitFor();
  // Wait for an actual ring state (the shell's seek button exists before the
  // engine has started). Retry the sound gate if it arrives after startup.
  const status=async()=>{
   const shell=page.frames().find(f=>f.url().includes('beta-vision-preview.html'));
   const inner=page.frames().find(f=>f.parentFrame()?.url().includes('ring-animation-lab.html')&&f.name()!=='feed');
   return {shell:await shell?.evaluate(()=>({state:window.__tagAuditState,error:document.getElementById('betaErrorText')?.textContent,notice:document.getElementById('notice')?.textContent,clock:document.getElementById('clock')?.textContent,line:document.getElementById('lineText')?.textContent})).catch(()=>null),
    ring:await inner?.evaluate(()=>({error:document.getElementById('error')?.textContent,visibleError:!document.getElementById('error')?.hidden,clock:document.getElementById('clock')?.textContent,phase:document.getElementById('phase')?.textContent,hidden:document.hidden})).catch(()=>null),errors:errors.slice()};
  };
  // The real tag broadcast must publish its own layout, not a singles strip.
  await beta.locator('#layoutTrack .ps-beat').first().waitFor({state:'visible'});
  assert.match(await beta.locator('#layoutCount').innerText(),/Classic hot tag/);
  assert.equal(await beta.locator('#layoutTrack .ps-lane').first().locator('.ps-beat').count(),3);
  const controls=beta.locator('#callDock .calls');
  assert.equal(await controls.locator('button.call').count(),7);
  assert.ok(await controls.locator('[data-call-id="big"]').isVisible());
  assert.ok(await controls.locator('[data-call-id="sheet"]').isVisible());
  assert.equal(await controls.locator('label.tag-auto').count(),1);
  const bounds=await controls.locator('button.call, label.tag-auto').evaluateAll(es=>es.map(e=>({top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom})));
  assert.ok(Math.max(...bounds.map(b=>b.top))<Math.min(...bounds.map(b=>b.bottom)),'all desktop tag controls share one row');
  // Stress the real layout without altering engine state or the saved commentary.
  const lineLayout=await beta.locator('#lNow').evaluate(el=>{
   const line=el.querySelector('#lineText'),original=line.textContent;
   line.textContent='Long commentary stress line. '.repeat(30);
   const archive=el.parentElement.querySelector('#archive'),views=el.parentElement.querySelector('.commentary-views');
   const before=el.scrollHeight,visible=el.clientHeight;el.scrollTop=before;
   const out={scrollable:before>visible&&el.scrollTop>0,archive:archive.clientHeight,views:views.clientHeight};
   line.textContent=original;el.scrollTop=0;return out;
  });
  assert.ok(lineLayout.scrollable&&lineLayout.archive>0&&lineLayout.views>0,'long live commentary scrolls without hiding archive');
  // Use a real live checkpoint, reload the outer page and press Continue as a player.
  if(await ring.locator('#betaAudioSilent').isVisible())await ring.locator('#betaAudioSilent').click();
  await ring.locator('#betaSkipEntrance').waitFor({state:'visible'});
  await ring.locator('#betaSkipEntrance').click();
  await beta.locator('[data-speed="4"]').click();
  await page.waitForFunction(()=>window.OfficeGame.S.tagBookings.active?.engine.M.t>0);
  await beta.locator('#pause').click();
  await beta.getByRole('button',{name:'Resume',exact:true}).waitFor();
  for(const size of responsiveSizes){
   await page.setViewportSize(size);
   await reachable(beta.locator('#pause'),size,'live pause');
   await reachable(beta.locator('#callDock .tag-auto'),size,'auto-tag toggle');
   if(size.width<900)await beta.locator('#mobileControls').click();
   await reachable(beta.locator('#layoutTrack .ps-beat').first(),size,'tag layout progress');
   if(size.width<900)await beta.locator('#mobileNarration').click();
   await reachable(beta.locator('#lNow'),size,'live commentary');
  }
  await page.setViewportSize({width:1440,height:900});
  await paired(page,'tag-live-paused');
  await beta.locator('#betaTagCondition summary').click();
  const liveFeedback=await page.evaluate(()=>{const q=OfficeTagMatch.liveCondition(OfficeGame.S.tagBookings.active.engine);return {control:q.controlText+(q.pressureText?' · '+q.pressureText:''),call:q.callFeedback?.text||''};});
  assert.equal(await beta.locator('#betaTagLiveControl').innerText(),liveFeedback.control);
  assert.equal(await beta.locator('#betaTagCallFeedback').textContent(),liveFeedback.call);
  for(const key of ['Interference','Rescue','Counter']){
   const check=beta.locator('#betaAsk'+key);await check.check();
   await page.waitForFunction(k=>window.OfficeGame.S.tagBookings.active.engine['ask'+k]===true,key);
   assert.ok(await check.isChecked());
  }
  await beta.locator('#betaAskCounter').focus();
  await beta.locator('#betaAskInterference').evaluate(el=>{el.checked=false;el.dispatchEvent(new Event('change',{bubbles:true}));});
  await page.waitForFunction(()=>window.OfficeGame.S.tagBookings.active.engine.askInterference===false);
  assert.ok(await beta.locator('#betaAskCounter').evaluate(el=>el===el.ownerDocument.activeElement),'condition refresh retains preference keyboard focus');
  await beta.locator('#betaAskInterference').check();
  await page.waitForFunction(()=>window.OfficeGame.S.tagBookings.active.engine.askInterference===true);
  console.log('PASS responsive paused tag broadcast at five phone/tablet sizes');
  // Mulberry's live state is signed, while restoring a seed normalises it to unsigned.
  // Compare the same 32 bits, not their signed decimal representation.
  const checkpoint=()=>page.evaluate(()=>{
   const s=window.OfficeGame.S,a=s.tagBookings.active,T=a.engine;
   return {cid:a.cid,clock:T.M.t,legal:T.legal,log:T.log.length,events:T.events.length,rng:T.M.r.getState()>>>0,calls:T.M.calls,auto:T.auto,requests:T.requests,interventionPrefs:[!!T.askInterference,!!T.askRescue,!!T.askCounter],decision:T.M.decision?.id||null,cash:s.cash,history:s.history.length};
  });
  const saved=await checkpoint();
  assert.ok(saved.clock>0,'a live match checkpoint was saved');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-title="load"]').click();
  await page.locator('.tag-beta-frame').waitFor({state:'visible'});
  await beta.locator('#layoutTrack .ps-beat').first().waitFor({state:'visible'});
  if(await ring.locator('#betaAudioSilent').isVisible())await ring.locator('#betaAudioSilent').click();
  await beta.getByRole('button',{name:'Resume',exact:true}).waitFor();
  assert.deepEqual(await checkpoint(),saved,'Continue restored the identical live tag checkpoint without advancing or settling');
  assert.equal(await beta.locator('#clock').innerText(),await page.evaluate(t=>window.OfficeMatch.fmt(t),saved.clock));
  console.log('PASS reload and Continue: actual live tag checkpoint, clock, legal workers, RNG, commentary, calls and money retained; paused on return');
  await beta.locator('#betaTagCondition summary').click();
  for(const key of ['Interference','Rescue','Counter']){
   const check=beta.locator('#betaAsk'+key);
   assert.ok(await check.isChecked(),'restored '+key+' preference');
   await check.uncheck();await page.waitForFunction(k=>window.OfficeGame.S.tagBookings.active.engine['ask'+k]===false,key);
  }
  console.log('PASS P6G both presentations, preference focus and saved preference restoration');
  let settled=false,last=null;
  const deadline=Date.now()+120000;
  while(Date.now()<deadline){
   if(await beta.locator('#betaError').isVisible())throw Error('BETA-VISION error: '+JSON.stringify(await status()));
   if(await beta.locator('#continueAfter').isVisible()&&await beta.locator('#continueAfter').isEnabled()){settled=true;break;}
   const state=await status(),key=JSON.stringify(state);
   if(key!==last){console.log('TAG PLAYBACK '+key);last=key;}
   if(await ring.locator('#betaAudioSilent').isVisible())await ring.locator('#betaAudioSilent').click();
   else if(state.shell?.state?.active){
    const pick=beta.locator('#liveOptions button:visible').first();
    if(await pick.isVisible()&&await pick.isEnabled())await pick.click();
    else if(!state.shell.state.waiting&&await beta.locator('#seek').isVisible()&&await beta.locator('#seek').isEnabled())await beta.locator('#seek').click();
   }
   await page.waitForTimeout(500);
  }
  assert.ok(settled,'Match did not reach a settled report: '+JSON.stringify(await status()));
  const shellReport=await page.frames().find(f=>f.url().includes('beta-vision-preview.html')).evaluate(()=>window.__tagAuditReport);
  assert.ok(shellReport?.fin,'BETA-VISION published a final rating report');
  const tag=shellReport.tag;
  assert.ok(tag?.performance?.sides,'full-time broadcast includes witnessed tag performance');
  // Render a genuine isolated stipulation bout through the same result renderer.
  // This cannot advance or settle the player's career.
  const ruleReport=await page.evaluate(()=>{
   const G=window.OfficeGame,E=window.OfficeTagMatch,s=G.S;
   const c=s.tagBookings.fixtures.find(x=>x.status==='complete');
   const teams=[['a','aMembers'],['b','bMembers']].map(([side,key])=>({id:c[side],name:c[side+'Name'],members:c[key].map(id=>({...window.OfficeTagCircuit.worker(s,id)}))}));
   const T=E.create({cid:'p9g-review',seed:c.seed,p:{...G.P(c.pid)},teams,finish:'win_clean',stip:'falls',minutes:15,slot:'main',plan:{game:'story',leash:'script',talk:'none'}});
   let n=0;while(!T.done&&n++<2500){E.next(T);if(T.M.decision)E.resolve(T,T.M.decision.options[0].id);}
   if(!T.done)throw Error('Isolated stipulation bout did not finish');
   return E.report(T);
  });
  const rulesRendered=await page.frames().find(f=>f.url().includes('beta-vision-preview.html')).evaluate(report=>{
   const host=document.createElement('div');host.innerHTML=window.OfficeBetaResults.render(report);
   const section=host.querySelector('[data-tag-stipulation-report]');
   return {text:section?.textContent||'',falls:section?.querySelectorAll('li').length||0};
  },ruleReport);
  assert.match(rulesRendered.text,/Two out of three falls/);
  assert.equal(rulesRendered.falls,ruleReport.tag.fallLedger.length);
  for(const fall of ruleReport.tag.fallLedger){assert.ok(rulesRendered.text.includes(fall.scorerName));assert.ok(rulesRendered.text.includes(fall.loserName));}
  assert.equal(await beta.locator('[data-tag-stipulation-report]').count(),tag.stip?1:0);
  console.log('PASS P9G shared stipulation report retains real named fall receipts');
  const conditionRows=beta.locator('[data-tag-report-worker]');
  assert.equal(await conditionRows.count(),4,'full-time condition table shows all four workers');
  for(const side of ['w','f'])for(const p of tag.sides[side].members){
   const row=conditionRows.filter({hasText:p.name});
   assert.equal(await row.count(),1);
   assert.match(await row.innerText(),new RegExp(String(p.stamina)+' stamina'));
  }
  await beta.locator('[data-report-tab="performance"]').click();
  assert.ok(await beta.locator('#bv-panel-performance').getByText('Team performance',{exact:true}).isVisible());
  for(const side of ['w','f'])assert.equal(await beta.locator('[data-tag-stat="tags-'+side+'"]').innerText(),String(tag.performance.sides[side].tags));
  await beta.locator('[data-report-tab="layout"]').click();
  assert.ok(await beta.locator('[data-tag-plan-report]').isVisible());
  assert.match(await beta.locator('[data-tag-plan-report]').innerText(),/Agreed layout: Classic hot tag/);
  assert.equal(await beta.locator('[data-tag-objectives] li').count(),3,'three actual psychology objectives');
  assert.ok((await beta.locator('[data-tag-objectives] li').allInnerTexts()).every(x=>x.trim().length>20),'objective reports retain useful detail');
  assert.ok(!(await beta.locator('[data-tag-objectives]').innerText()).includes('No qualifying action in this phase'),'specific objective explanation rather than generic placeholder');
  console.log('PASS P2D objective explanation in shared result report');
  assert.match(await beta.locator('[data-tag-objectives]').innerText(),/hot tag or a witnessed comeback hit/i);
  assert.match(await beta.locator('[data-tag-finish-planned]').innerText(),/finisher/i);
  assert.equal(await beta.locator('[data-tag-finish-actual]').innerText(),shellReport.tag.plan.finish.actual);
  assert.equal(await beta.locator('[data-tag-finish-delivery]').innerText(),shellReport.tag.plan.finish.delivered?'Delivered':'Not delivered');
  await beta.locator('[data-report-tab="commentary"]').click();
  assert.equal(await beta.locator('#bv-panel-commentary .fulllog li').count(),shellReport.fin.log.length);
  assert.deepEqual(shellReport.fin.log.map(l=>l.text),shellReport.receipt.final.log.map(l=>l.text),'report uses actual retained tag tape');
  await beta.locator('[data-report-tab="overview"]').click();
  for(const size of responsiveSizes){
   await page.setViewportSize(size);
   await reachable(beta.locator('#continueAfter'),size,'full-time advance');
   await reachable(beta.locator('[data-report-tab="performance"]'),size,'performance tab');
   await beta.locator('[data-report-tab="performance"]').click();
   await reachable(beta.locator('[data-tag-stat="tags-w"]'),size,'tag performance metric');
   await beta.locator('[data-report-tab="overview"]').click();
   await reachable(conditionRows.last(),size,'fourth wrestler condition');
  }
  await page.setViewportSize({width:1440,height:900});
  await paired(page,'tag-report-overview');
  console.log('PASS full-time tag report: four individual conditions, team performance and retained commentary');
  const paidBefore=await page.evaluate(id=>({cash:window.OfficeGame.S.cash,count:window.OfficeGame.S.history.filter(h=>h.cid===id).length}),c.id);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-title="load"]').click();
  await beta.locator('#continueAfter').waitFor();
  assert.equal(await beta.locator('[data-tag-report-worker]').count(),4);
  assert.deepEqual(await page.evaluate(id=>({cash:window.OfficeGame.S.cash,count:window.OfficeGame.S.history.filter(h=>h.cid===id).length}),c.id),paidBefore,'restored report does not pay twice');
  console.log('PASS Continue reopens the paid tag broadcast report without settling again');
  await beta.locator('#continueAfter').click();
  const result=await page.evaluate(id=>window.OfficeGame.S.tagCircuit.results.find(r=>r.id===id),c.id);
  assert.ok(result&&result.participants.length===4,'real match settled');
  assert.ok(result.events.length,'real match events recorded');
  assert.equal(result.tagLayout,'comeback','agreed layout preserved in career result');
  assert.ok(result.performance?.sides,'tag performance retained in career result');
  assert.equal(result.finishAgreement.planned,'finisher');
  assert.equal(result.finishAgreement.actual,result.route||null);
  assert.equal(shellReport.fin.stars,result.stars,'broadcast and career stars agree');
  assert.deepEqual(shellReport.fin.starParts,result.starParts,'broadcast and career rating breakdown agree');
  assert.equal(shellReport.structureName,'Classic hot tag');
  for(const side of ['w','f']){
   const stats=result.performance.sides[side],contacts=result.events.filter(e=>e.id==='tag_contact'&&e.side===side);
   assert.equal(stats.tags,contacts.length,'reported legal contacts agree with tape');
   assert.equal(stats.saves,result.events.filter(e=>e.id==='partner_save'&&e.side===side).length,'reported saves agree with tape');
   assert.equal(stats.tandems,result.events.filter(e=>e.id==='double_team'&&e.side===side).length,'reported tandem moves agree with tape');
   assert.equal(stats.workers.length,2,'both partners represented');
   for(const w of stats.workers)assert.equal(w.seconds,Math.round(result.condition[w.id].activeSeconds),'individual ring time agrees with condition history');
   for(const e of contacts){assert.equal(e.before[side],e.from);assert.equal(e.after[side],e.to);assert.notEqual(e.from,e.to);}
  }
  assert.equal(result.performance.sides.w.saves+result.performance.sides.f.saves,result.events.filter(e=>e.id==='partner_save').length);
  console.log('PASS tag rating and performance parity: '+JSON.stringify({stars:result.stars,layout:result.tagLayout,score:result.performance.score,w:result.performance.sides.w,f:result.performance.sides.f}));
  const id=c.id;
  const view=()=>page.evaluate(id=>window.OfficeTagAfter.view(window.OfficeGame.S,id),id);
  const choose=async key=>{
   const v=await view(),i=v.options.findIndex(o=>o.id===key);
   assert.ok(i>=0,'available after-bell choice '+key);
   await beta.locator('#afterOptions button').nth(i).click();
   await page.waitForFunction(({id,stage,key})=>{const s=window.OfficeTagAfter.state(window.OfficeGame.S)[id];return s.stage!==stage||s.choice===key;},{id,stage:v.stage,key});
  };
  await beta.locator('#afterOptions button').first().waitFor();
  assert.ok(await beta.locator('#afterOptions button.decision-option .tags i').count()>0,'broadcast shows consequence chips');
  const assertAfterCast=async frame=>{
   const rows=frame.locator('#betaAfterCast [data-after-worker]');
   assert.equal(await rows.count(),4,'broadcast presents all four named wrestlers');
   const ids=await rows.evaluateAll(nodes=>nodes.map(n=>n.dataset.afterWorker).sort());
   const v=await view();
   assert.deepEqual(ids,[...v.cast.ours,...v.cast.theirs].sort(),'cast identity agrees with career');
   assert.ok(await frame.locator('#betaAfterStage').textContent(),'current stage is named');
   assert.ok(await rows.evaluateAll(nodes=>nodes.every(n=>n.querySelector('strong')?.textContent.trim())),'every cast member has a name');
  };
  await assertAfterCast(beta);
  const firstAfter=beta.locator('#afterOptions button').first();
  await firstAfter.focus();
  assert.equal(await firstAfter.evaluate(e=>e===document.activeElement),true,'broadcast after-bell options are keyboard focusable');

  await paired(page,'tag-after-bell');
  // Open the actual persisted pending scene in an isolated browser context.
  // Do not change its choices or disturb the live match/choreography.
  const resumedContext=await browser.newContext({storageState:await page.context().storageState(),viewport:{width:390,height:844}});
  try{
   const resumed=await resumedContext.newPage();await resumed.goto(BASE_URL,{waitUntil:'domcontentloaded'});
   await resumed.locator('[data-title="load"]').click();await resumed.locator('#app').waitFor({state:'visible'});
   const resumedBeta=resumed.frameLocator('.tag-beta-frame');
   await resumedBeta.locator('#afterOptions button').first().waitFor();
   await assertAfterCast(resumedBeta);
   const resumedChoice=resumedBeta.locator('#afterOptions button').last();
   await resumedChoice.scrollIntoViewIfNeeded();
   await resumedChoice.focus();
   assert.equal(await resumedChoice.evaluate(e=>e===document.activeElement),true,'mobile resumed broadcast retains reachable keyboard choices');

   assert.deepEqual(await resumed.evaluate(id=>window.OfficeTagAfter.state(window.OfficeGame.S)[id],id),await page.evaluate(id=>window.OfficeTagAfter.state(window.OfficeGame.S)[id],id),'Continue restores the pending broadcast aftermath');
   // Exercise the supported fallback as well, rather than manually reopening the booking.
   await resumed.frames().find(f=>f.url().includes('beta-vision-preview.html')).evaluate(()=>{document.getElementById('betaFallback').click();});
   await resumed.locator('#tv.tag-after-tv .decision-option[data-tt-after]').first().waitFor();
   assert.equal(await resumed.locator('#tv.tag-after-tv [data-after-worker]').count(),4,'resumed after-bell shows all four wrestlers');
   assert.ok(await resumed.locator('#tagAfterTalk .bub').count()>0,'shared singles scene used');
   const lastChoice=resumed.locator('[data-tt-after]').last();
   for(const size of responsiveSizes){
    await resumed.setViewportSize(size);
    await reachable(lastChoice,size,'resumed after-bell choice');
   }
  }finally{await resumedContext.close();}

  assert.equal(result.winner,c.a);assert.equal(result.finish,'pinfall');assert.equal(result.scorer,expected.scorer);
  const save=result.events.find(e=>e.id==='partner_save'&&e.side==='w'&&e.saver===expected.saver&&e.defender===result.scorer);
  assert.ok(save,'actual settled match contains the witnessed save');
  const saver=save.saver;assert.ok(result.condition[saver].saves>0);
  const angle='credit';
  await choose(angle);
  const speaker=saver;
  await choose('talk:'+speaker);
  const options=(await view()).options;
  const challenge=options.find(o=>o.id==='micTitle');
  assert.ok(challenge,'earned title challenge available; no rematch fallback');
  await choose(challenge.id);
  if((await view()).stage==='follow')await choose('partner_private');
  await beta.locator('#careerAdvance').waitFor({timeout:90000});
  const shell=page.frames().find(f=>f.url().includes('beta-vision-preview.html'));
  const visuals=await shell.evaluate(()=>window.__tagAuditVisuals||[]);
  assert.ok(visuals.some(q=>q.id===angle),'physical angle was rendered');
  assert.ok(visuals.some(q=>q.id==='takeMic'&&q.actors[0]===speaker),'named partner takes the microphone');
  assert.ok(visuals.some(q=>q.id===challenge.id&&q.actors[0]===speaker),'named partner delivers the challenge');
  assert.ok(visuals.some(q=>q.id==='micReady'&&q.actors[0]===speaker),'microphone handover has a follow-through beat for the correct wrestler');
  assert.ok(visuals.some(q=>q.id==='micCrowd'&&q.actors[0]===speaker),'crowd response has a named animation beat');

  console.log('PASS actual tag choreography: '+JSON.stringify(visuals));
  const recorded=await page.evaluate(id=>{
   const G=window.OfficeGame,h=G.S.history.find(x=>x.cid===id);
   return {after:h.after,number:G.S.history.filter(x=>x.cid===id).length,offers:G.S.offers.filter(o=>o.afterMatch===id),state:window.OfficeTagAfter.state(G.S)[id]};
  },id);
  assert.equal(recorded.number,1,'settled once');
  assert.equal(recorded.after.talker,speaker);
  assert.equal(recorded.after.mic.talker,speaker);
  assert.equal(recorded.after.story.kind,'challenge');
  assert.equal(recorded.after.terminal,true);assert.deepEqual(recorded.after.log,recorded.state.log);
  assert.ok(recorded.after.actors.includes(speaker));
  assert.ok(recorded.after.angle,'physical angle retained');
  assert.equal(recorded.state.stage,'done');
  assert.equal(recorded.after.mic.target,expected.champion);
  assert.equal(recorded.after.demand.ok,true,'the actual public title demand lands');
  assert.ok(['offered','upgraded','existing'].includes(recorded.after.demand.booking.status));
  assert.match(recorded.after.story.text,/broke up a count/);
  assert.equal(await beta.locator('#careerAdvance').innerText(),'Finish show');
  await beta.locator('#careerAdvance').click({timeout:90000});
  await page.locator('#tv').waitFor({state:'hidden'});
  assert.equal(await page.locator('#app').evaluate(e=>e.inert),false,'office controls restored on exit');
  assert.equal(await page.evaluate(()=>window.OfficeGame.abs()),c.week+1,'tag-only Finish show advances the week once');
  console.log('PASS shared after-bell desk and Finish show without a duplicate result screen');

  const offer=recorded.offers.find(o=>o.afterChallenge==='micTitle');
  assert.ok(offer,'actual championship offer generated: '+JSON.stringify(recorded.after.effects));
  assert.equal(offer.b,expected.champion);assert.equal(offer.afterSpeaker,saver);assert.equal(offer.title.div,'tags');assert.equal(offer.title.pid,c.pid);assert.equal(offer.slot,'main');
  assert.ok(visuals.some(q=>q.id==='credit'&&q.actors[0]===result.scorer&&q.actors[1]===saver),'scorer credits the correct saving partner');
  console.log('PASS broadcast and report: '+JSON.stringify({winner:result.winner,scorer:result.scorer,saver:saver||null,speaker,target:recorded.after.mic.target,offer:recorded.offers.length}));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-title="load"]').click();
  await page.locator('#app').waitFor({state:'visible'});
  await page.evaluate(()=>window.OfficeUI.go('results'));
  // A real completed tag match creates a rivalry. Both links must be
  // team records, never a synthetic wrestler on the wage/meeting screen.
  const rivalry=await page.evaluate(cid=>{
   const G=window.OfficeGame,h=G.S.history.find(x=>x.cid===cid);
   return {own:h.teamIds[0],rival:h.teamIds[1]};
  },id);
  await page.setViewportSize({width:1440,height:900});
  await page.locator('[data-go="rivalries"]').filter({visible:true}).first().click();
  const feudRow=page.locator('tr').filter({has:page.locator('[data-record="t:'+rivalry.own+'"]')}).filter({has:page.locator('[data-record="t:'+rivalry.rival+'"]')}).first();
  await feudRow.waitFor({state:'visible'});
  assert.doesNotMatch(await feudRow.innerText(),/No recorded matches/);
  assert.match(await feudRow.innerText(),/\d+ W · \d+ L/);
  await feudRow.locator('[data-record="t:'+rivalry.rival+'"]').click();
  const rivalRecord=page.locator('[data-rival-team-inspector="'+rivalry.rival+'"]');
  await rivalRecord.waitFor({state:'visible'});
  assert.equal(await rivalRecord.locator('[data-tt-action],[data-tt-form]').count(),0);
  assert.doesNotMatch(await rivalRecord.innerText(),/NaN/);
  await page.evaluate(()=>window.OfficeUI.go('results'));
  const partners=await page.evaluate(cid=>window.OfficeGame.S.history.find(h=>h.cid===cid).members.w,c.id);
  for(const member of partners){
   await page.evaluate(wid=>window.OfficeUI.go('profile',wid),member);
   const matchRow=page.locator('[data-profile-match="'+id+'"]');
   await matchRow.waitFor({state:'visible'});
   assert.equal(await matchRow.count(),1,'one actual tag appearance in '+member+' profile');
   assert.match(await matchRow.innerText(),/Tag · v/);
  }
  await page.evaluate(()=>window.OfficeUI.go('results'));
  const resultRow=page.locator('.phone-table tr[data-result-id="'+id+'"]');
  assert.equal(await resultRow.count(),1,'one tag match in the unified table');
  assert.equal(await resultRow.getAttribute('data-format'),'tag');
  assert.match(await resultRow.innerText(),new RegExp('Tag team'));
  assert.ok(!(await page.locator('.tt-tag-results').count()),'no duplicate tag archive');
  await resultRow.locator('button[data-replay]').click();
  const report=page.locator('#modal');
  assert.equal(await report.locator('[data-report-worker]').count(),4,'all four participants in shared match report');
  assert.equal(await report.locator('[data-archived-tag-analysis]').count(),1);
  const archived=await page.evaluate(id=>{const q=window.OfficeTagBookings.results(window.OfficeGame.S).find(x=>x.id===id);return {count:q.analysis.fin.log.length,stars:q.analysis.fin.stars,purse:q.analysis.career.purse};},id);
  assert.equal(archived.stars,result.stars);
  await report.locator('[data-report-tab="performance"]').click();
  assert.ok(await report.getByText('Team performance',{exact:true}).isVisible());
  await report.locator('[data-report-tab="layout"]').click();
  assert.ok(await report.locator('[data-tag-plan-report]').isVisible());
  await report.locator('[data-report-tab="commentary"]').click();
  assert.equal(await report.locator('#bv-panel-commentary .fulllog li').count(),archived.count);
  assert.ok(await report.getByText('Full commentary',{exact:true}).isVisible());
  await report.locator('[data-report-tab="overview"]').click();
  assert.ok(await report.getByText('After the bell',{exact:true}).isVisible());
  await report.locator('[data-dlg="close"]').click();
  await page.setViewportSize({width:390,height:844});
  const card=page.locator('.phone-card[data-result-id="'+id+'"]');
  assert.ok(await card.isVisible());assert.equal(await card.locator('.record-link').count(),4,'four individual wrestler profile links');await card.getByRole('button',{name:'Read match report',exact:true}).click();
  assert.equal(await report.locator('[data-report-worker]').count(),4);
  await report.locator('[data-dlg="close"]').click();
  await page.setViewportSize({width:1440,height:900});
  console.log('PASS unified results: single tag row and phone card, shared report with four participants and after-bell evidence after reload');
  const next=await page.evaluate(({team,id})=>{
   const G=window.OfficeGame,B=window.OfficeTagBookings,s=G.S;
   const h=s.history.filter(x=>x.cid===id);if(h.length!==1||!h[0].after?.mic)throw Error('After-bell lost on reload');
   const played=s.tagCircuit.results.find(r=>r.id===id);
   if(played?.tagLayout!=='comeback'||!played.performance?.sides||!Array.isArray(played.starParts))throw Error('Tag match performance or layout lost on reload');
   const signed=s.tagBookings.fixtures.find(c=>c.a===team&&c.status==='signed'&&c.afterMatch===id&&c.afterChallenge==='micTitle');
   if(signed)return {id:signed.id,week:signed.week};
   for(let i=0;i<10&&!B.offers(s,team).length;i++)B.makeOffers(s,G.rand,{only:team});
   const offers=B.offers(s,team),o=offers.find(o=>o.afterMatch===id&&o.afterChallenge==='micTitle');
   if(!o){
    const fixture=s.tagBookings.fixtures.find(c=>c.id===id);
    const C=window.OfficeTagCircuit,champion=C.title(s,fixture.pid)?.holder;
    const raw=s.offers.filter(o=>B.isTagOffer(o)&&o.a===team);
    throw Error('No follow-up booking available: '+JSON.stringify({careerSeed:s.careerSeed,week:G.abs(),pid:fixture.pid,champion,target:h[0].after.mic.target,offers:raw.map(o=>({id:o.id,b:o.b,eventAbs:o.eventAbs,expiresAbs:o.expiresAbs,afterMatch:o.afterMatch,afterChallenge:o.afterChallenge,availability:B.offerAvailability(s,o)})),targetAvailability:[0,1,2,3].map(d=>({week:G.abs()+d,own:B.teamAvailability(s,team,G.abs()+d),target:B.teamAvailability(s,h[0].after.mic.target,G.abs()+d)}))}));
   }
   const b=B.book(s,o.key);if(!b.booking)throw Error(b.error||'Follow-up booking failed');
   if(b.booking.afterChallenge!=='micTitle'||!b.booking.title||b.booking.afterSpeaker!==h[0].after.mic.talker||b.booking.b!==h[0].after.mic.target)throw Error('Signed title match did not retain public challenge');
   G.save();return {id:b.booking.id,week:b.booking.week};
  },{team:initial.team,id});
  await advanceTo(page,next.week);
  // Put a genuine singles booking on the same show as the follow-up tag title match.
  // The signed tag main event remains last, including when the singles slot is tied.
  const single=await page.evaluate(()=>{
   const G=window.OfficeGame,s=G.S;
   const choose=()=>s.offers.filter(o=>!G.isTagOffer(o)&&!o.programme&&o.eventAbs===G.abs()).flatMap(o=>G.offerCandidates(o).map(w=>({o,w}))).find(({o,w})=>!G.bookingConflict(w.id,o.rid,o.eventAbs));
   let picked=choose();
   for(let i=0;i<8&&!picked;i++){G.makeOffers();picked=choose();}
   if(!picked){const w=s.free.find(w=>!w.injury&&w.id==='rex')||s.free.find(w=>!w.injury);if(w){const err=G.sign(w.id);if(err)throw Error(err);}}
   for(let i=0;i<8&&!picked;i++){picked=choose();if(!picked)G.makeOffers();}
   if(!picked)throw Error('No available singles offer in mixed career');
   const err=G.book(picked.o.id,picked.w.id);if(err)throw Error(err);
   const c=s.card.find(c=>c.wid===picked.w.id&&c.rid===picked.o.rid);
   G.save();window.OfficeUI.go('desk');return {id:c.id,wid:c.wid,rid:c.rid,finish:c.finish,week:G.abs()};
  });
  // The normal career asks for confirmation if further offers are outstanding.
  await page.evaluate(()=>{const G=window.OfficeGame;for(let i=0;i<30&&G.pending().length;i++){const m=G.pending()[0];G.answer(m.id,m.options.at(-1).id);}G.save();});
  await page.locator('#continue').click();
  if(await startConfirm.isVisible())await startConfirm.click();
  await page.locator('#tv .match-desk-sheet').waitFor();
  assert.deepEqual(await page.evaluate(()=>window.OfficeUI.night.queue),[single.id,next.id],'mixed show follows the signed card order');
  assert.equal(await page.locator('#tv .strip .r').innerText(),'Match 1 of 2');
  assert.equal(await page.locator('#tv .structure-option').count(),5,'singles planner has five structures');
  await paired(page,'singles-planning-approach');
  await plannerGeometry(page,'singles','approach');
  await page.locator('#tv [data-structure="kings_road"]').click();
  await page.waitForFunction(()=>window.OfficeUI.night.plan.room?.structurePlanning===true);
  await page.locator('#tv [data-room="plan_technical"]').click();
  await plannerGeometry(page,'singles','finish-spots');
  await page.locator('#tv [data-room="board_ok"]').click();
  for(let i=0;i<14;i++){
   const step=await page.evaluate(()=>{const r=window.OfficeUI.night.plan.room,v=window.OfficeRoom.view(r);return {stage:r.stage,situation:v.situation,ids:v.options.map(o=>o.id)};});
   if(step.stage==='review')break;
   assert.equal(step.stage,'scene');
   if(step.situation==='structure_huddle'&&!plannerComparison.some(x=>x.kind==='singles'&&x.stage==='negotiation'))await plannerGeometry(page,'singles','negotiation');
   const choice=step.situation==='structure_huddle'?'open':step.ids.includes('replace')?'replace':step.ids.includes('open')?'open':step.ids[0];
   await page.locator('#tv [data-room="'+choice+'"]').click();
  }
  await plannerGeometry(page,'singles','review');
  console.log('P2E PAIRED PLANNER AUDIT '+JSON.stringify(plannerComparison));
  await page.locator('#tv [data-room="review_ok"]').click();
  await page.locator('#tv [data-room="talk_none"]').click();
  let capturedSinglesPromo=false;
  for(let i=0;i<25;i++){
   if(await page.locator('#officeBetaFrame').count())break;
   if(!capturedSinglesPromo&&await page.locator('#tv .s-promo').isVisible()){
    await paired(page,'singles-promo-format');capturedSinglesPromo=true;
   }
   await page.locator('#tv [data-tv="bell"]:visible, #tv [data-tv="promos"]:visible, #tv [data-tv="signing"]:visible, #tv [data-segment="duel"]:visible, #tv [data-mouth]:visible, #tv [data-mic]:visible, #tv [data-contract]:visible').first().click();
  }
  const singles=page.frameLocator('#officeBetaFrame'),singlesRing=singles.frameLocator('#feed').frameLocator('#frame');
  await singles.locator('#layoutTrack .ps-beat').first().waitFor();
  assert.equal(await singles.locator('#callDock .tag-auto').count(),0,'singles has no auto-tag control');
  assert.equal(await singles.locator('#callDock .tag-call').count(),0,'singles has no tag call');
  if(await singlesRing.locator('#betaAudioSilent').isVisible())await singlesRing.locator('#betaAudioSilent').click();
  await singlesRing.locator('#betaSkipEntrance').waitFor({state:'visible'});
  await singlesRing.locator('#betaSkipEntrance').click();
  await singles.locator('[data-speed="4"]').click();
  await page.waitForFunction(()=>window.OfficeUI.night?.M?.t>0);
  await singles.locator('#pause').click();
  await singles.getByRole('button',{name:'Resume',exact:true}).waitFor();
  await paired(page,'singles-live-paused');
  const checkpointSingle=()=>page.evaluate(()=>{const m=window.OfficeUI.night.M;return {t:m.t,rng:m.r.getState()>>>0,log:m.log.length,finish:m.o.finish};});
  const singleSaved=await checkpointSingle();
  assert.equal(singleSaved.finish,single.finish);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-title="load"]').click();
  await singles.locator('#layoutTrack .ps-beat').first().waitFor();
  if(await singlesRing.locator('#betaAudioSilent').isVisible())await singlesRing.locator('#betaAudioSilent').click();
  await singles.getByRole('button',{name:'Resume',exact:true}).waitFor();
  assert.deepEqual(await checkpointSingle(),singleSaved,'singles checkpoint survives reload after tag career');
  let singleSettled=false;
  const singleDeadline=Date.now()+120000;
  while(Date.now()<singleDeadline){
   if(await singles.locator('#betaError').isVisible())throw Error(await singles.locator('#betaErrorText').innerText());
   if(await singles.locator('#continueAfter').isVisible()&&await singles.locator('#continueAfter').isEnabled()){singleSettled=true;break;}
   if(await singlesRing.locator('#betaAudioSilent').isVisible())await singlesRing.locator('#betaAudioSilent').click();
   else {
    const pick=singles.locator('#liveOptions button:visible').first();
    if(await pick.isVisible()&&await pick.isEnabled())await pick.click();
    else if(await singles.locator('#seek').isVisible()&&await singles.locator('#seek').isEnabled())await singles.locator('#seek').click();
   }
   await page.waitForTimeout(500);
  }
  assert.ok(singleSettled,'singles match settled through BETA-VISION');
  assert.equal(await singles.locator('[data-tag-report-worker]').count(),0,'singles retains two-wrestler condition report');
  assert.equal(await singles.locator('[data-tag-stat]').count(),0);
  assert.ok(await singles.locator('#bv-panel-overview').getByText('Wrestler condition',{exact:true}).isVisible());
  await paired(page,'singles-report-overview');
  await singles.locator('[data-report-tab="performance"]').click();
  assert.ok(await singles.locator('#bv-panel-performance').getByText('How the match went',{exact:true}).isVisible());
  await singles.locator('[data-report-tab="layout"]').click();
  assert.ok(await singles.locator('#bv-panel-layout').isVisible());
  await singles.locator('[data-report-tab="commentary"]').click();
  assert.ok(await singles.locator('#bv-panel-commentary .fulllog li').count()>0);
  await singles.locator('#continueAfter').click();
  // After a choice, BETA-VISION plays the dialogue and the exit animations.
  // Wait for either a new decision OR the completed show, not only a button
  // that will never reappear after the last decision.
  const afterDeadline=Date.now()+90000;
  let singlesAfterDone=false,lastAfterState=null,lastChoiceKey=null,capturedSinglesAfter=false;
  while(Date.now()<afterDeadline){
   if(await singles.locator('#betaError').isVisible())throw Error('Singles aftermath: '+await singles.locator('#betaErrorText').innerText());
   const advance=singles.locator('#careerAdvance');
   if(await advance.isVisible()&&await advance.isEnabled()){singlesAfterDone=true;break;}
   const state=await page.frames().find(f=>f.url().includes('beta-vision-preview.html')).evaluate(()=>({broadcast:window.__tagAuditState,notice:document.getElementById('notice')?.textContent,choice:document.getElementById('afterOptions')?.textContent,action:document.getElementById('lineText')?.textContent}));
   const currentAfter=await page.evaluate(()=>({stage:window.OfficeUI.night?.after?.stage,logLength:window.OfficeUI.night?.after?.log?.length}));
   const key=JSON.stringify({state,currentAfter});
   if(key!==lastAfterState){console.log('SINGLES AFTER '+key);lastAfterState=key;}
   const choice=singles.locator('#afterOptions button:visible').first();
   if(!capturedSinglesAfter&&await choice.isVisible()&&await choice.isEnabled()){
    await paired(page,'singles-after-bell');capturedSinglesAfter=true;
   }
   const choiceKey=JSON.stringify(currentAfter);
   if(choiceKey!==lastChoiceKey&&await choice.isVisible()&&await choice.isEnabled()){await choice.click();lastChoiceKey=choiceKey;}
   await page.waitForTimeout(250);
  }
  assert.ok(singlesAfterDone,'Singles after-bell did not complete: '+lastAfterState);
  assert.equal(await singles.locator('#careerAdvance').innerText(),'Next match');
  await singles.locator('#careerAdvance').click();
  await page.locator('#officeBetaFrame').waitFor({state:'detached'});
  await page.locator('#tv #tt-plan').waitFor();
  await assertMatchNight(page,'Singles advances directly into the tag meeting');
  assert.equal(await page.locator('#tv .strip .r').innerText(),'Match 2 of 2');
  assert.equal(await page.evaluate(()=>window.OfficeGame.abs()),single.week,'no week advancement between bouts');
  console.log('PASS actual singles-to-tag handoff and restored mixed show queue');
  await signLayout(page);
  // Both partners must get their own interview, not a recycled spokesperson answer.
  const topics=await page.evaluate(({id,first,saver})=>{
   const G=window.OfficeGame,TP=window.OfficeTagPromo,s=G.S,c=s.tagBookings.fixtures.find(x=>x.id===id);
   const original=s.tagCircuit.results.find(x=>x.id===first);
   const probe=(row,answerer)=>{
    // Isolated read-only interview context: no result injection into the career.
    const context={...s,history:[],tagCircuit:{...s.tagCircuit,results:[row]}};
    const st=TP.begin(context,id,{format:'interview',answerer});
    const q=st.team.question;
    const direct=TP.choices(st).find(o=>o.id==='answer-direct').line;
    TP.choose(st,'answer-direct');
    return {topic:q.topic,match:q.match,answer:direct,speaker:st.team.speaker.id,partner:q.follow.partner,pending:q.follow.pending};
   };
   const other=c.aMembers.find(x=>x!==saver);
   const ordinary={...original,events:[],condition:{},title:false,titleChanged:false,winner:c.a,scorer:saver};
   return {win:probe(ordinary,saver),mate:probe(ordinary,other),
    retained:probe({...ordinary,title:true},other),
    loss:probe({...ordinary,winner:original.b,loser:null},other),
    draw:probe({...ordinary,winner:null},other)};
  },{id:next.id,first:id,saver});
  assert.equal(topics.win.topic,'win');assert.equal(topics.mate.topic,'win');
  assert.equal(topics.win.match,id);assert.equal(topics.win.speaker,saver);
  assert.equal(topics.mate.partner,saver);assert.notEqual(topics.win.answer,topics.mate.answer);
  assert.equal(topics.retained.topic,'titleRetained');assert.equal(topics.loss.topic,'loss');assert.equal(topics.draw.topic,'draw');
  assert.ok(Object.values(topics).every(x=>x.pending&&x.partner!==x.speaker));
  await page.locator('[data-segment-tag="interview:'+saver+'"]').click();
  await page.locator('[data-tt-say="answer-direct"]').waitFor();
  const interview=await page.evaluate(id=>window.OfficeTagBookings.promoState(window.OfficeGame.S,id).team.question,next.id);
  assert.equal(interview.topic,'challenge','interviewer remembers the title challenge');
  assert.equal(interview.challenger,saver);
  assert.equal(interview.match,id);
  await page.locator('[data-tt-say="answer-direct"]').click();
  await page.locator('[data-tt-say="follow-ack"]').waitFor();
  const pendingFollow=await page.evaluate(id=>window.OfficeTagBookings.promoState(window.OfficeGame.S,id).team.question.follow,next.id);
  assert.ok(pendingFollow.pending);assert.notEqual(pendingFollow.partner,saver);
  assert.ok(Number.isFinite(pendingFollow.swing),'partner response has a real crowd effect');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-title="load"]').click();
  await page.locator('#app').waitFor({state:'visible'});
  await page.locator('[data-tt-say="follow-ack"]').waitFor();
  assert.deepEqual(await page.evaluate(id=>window.OfficeTagBookings.promoState(window.OfficeGame.S,id).team.question.follow,next.id),pendingFollow);
  await page.locator('[data-tt-say="follow-ack"]').click();
  await finishPromo(page);
  const promo=await page.evaluate(id=>window.OfficeTagPromo.result(window.OfficeTagBookings.promoState(window.OfficeGame.S,id)),next.id);
  assert.equal(promo.team.speaker,saver);assert.equal(promo.team.interview.follow.partner,pendingFollow.partner);
  assert.equal(promo.team.interview.follow.answer,'follow-ack');assert.equal(promo.team.interview.follow.pending,false);
  assert.equal(promo.team.interview.follow.resolution,'acknowledged');assert.ok(Number.isFinite(promo.team.interview.follow.responseSwing));
  console.log('PASS partner-specific interview memory, named speaker, saved interruption and follow-up choice');
  console.log('PASS saved career and next interview: '+interview.topic);
  // Complete the actual follow-up title match in the same career. Do not
  // change its seed, finish, participants, championship or result.
  const beforeSecond=await page.evaluate(({id,team})=>{
   const G=window.OfficeGame,s=G.S,c=s.tagBookings.fixtures.find(x=>x.id===id);
   return {week:G.abs(),pid:c.pid,holder:window.OfficeTagCircuit.title(s,c.pid)?.holder,
    matches:window.OfficeTagTeams.get(s,team).record.matches,first:s.history.filter(x=>x.cid===c.afterMatch).length,
    second:s.history.filter(x=>x.cid===id).length,participants:c.participants.slice()};
  },{id:next.id,team:initial.team});
  assert.equal(beforeSecond.first,1);assert.equal(beforeSecond.second,0);
  assert.ok(beforeSecond.week>c.week,'follow-up is in a later booking week');
  assert.equal(beforeSecond.holder,expected.champion,'challenged champion still holds the titles at bell time');
  await page.locator('#tt-promo-done').click();
  await beta.locator('#layoutTrack .ps-beat').first().waitFor();
  let secondSettled=false;
  const secondDeadline=Date.now()+120000;
  while(Date.now()<secondDeadline){
   if(await beta.locator('#betaError').isVisible())throw Error('Follow-up BETA-VISION error: '+JSON.stringify(await status()));
   if(await beta.locator('#continueAfter').isVisible()&&await beta.locator('#continueAfter').isEnabled()){secondSettled=true;break;}
   const state=await status();
   if(await ring.locator('#betaAudioSilent').isVisible())await ring.locator('#betaAudioSilent').click();
   else if(state.shell?.state?.active){
    const pick=beta.locator('#liveOptions button:visible').first();
    if(await pick.isVisible()&&await pick.isEnabled())await pick.click();
    else if(!state.shell.state.waiting&&await beta.locator('#seek').isVisible()&&await beta.locator('#seek').isEnabled())await beta.locator('#seek').click();
   }
   await page.waitForTimeout(500);
  }
  assert.ok(secondSettled,'Follow-up title match did not settle: '+JSON.stringify(await status()));
  const second=await page.evaluate(({id,team})=>{
   const G=window.OfficeGame,s=G.S,r=s.tagCircuit.results.find(x=>x.id===id);
   return {r,holder:window.OfficeTagCircuit.title(s,r.pid)?.holder,
    matches:window.OfficeTagTeams.get(s,team).record.matches,history:s.history.filter(x=>x.cid===id),
    active:s.tagBookings.active,fixture:s.tagBookings.fixtures.find(x=>x.id===id).status,
    weekly:s.tagBookings.week?.results.filter(x=>x.cid===id).length};
  },{id:next.id,team:initial.team});
  assert.ok(second.r.title,'the actual follow-up is a title match');
  assert.deepEqual(second.r.participants.slice().sort(),beforeSecond.participants.slice().sort());
  assert.equal(second.matches,beforeSecond.matches+1,'team record updated exactly once');
  assert.equal(second.history.length,1,'title match paid and recorded once');
  assert.equal(second.history[0].purse,second.r.purse);
  assert.equal(second.fixture,'complete');assert.equal(second.active,null);assert.equal(second.weekly,1);
  const transfer=!!second.r.winner&&['pinfall','submission'].includes(second.r.finish)&&second.r.winner!==beforeSecond.holder;
  assert.equal(second.r.titleChanged,transfer);
  assert.equal(second.holder,transfer?second.r.winner:beforeSecond.holder,'belts follow the actual title result');
  await beta.locator('#continueAfter').click();
  await beta.locator('#afterOptions button').first().waitFor();
  const secondAfter=await page.evaluate(id=>window.OfficeTagAfter.view(window.OfficeGame.S,id),next.id);
  const leave=secondAfter.options.findIndex(o=>o.id==='none');assert.ok(leave>=0);
  await beta.locator('#afterOptions button').nth(leave).click();
  await beta.locator('#careerAdvance').click({timeout:90000});
  await page.locator('#tv').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.OfficeGame.abs()),next.week+1);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-title="load"]').click();
  await page.locator('#app').waitFor({state:'visible'});
  await page.evaluate(()=>window.OfficeUI.go('results'));
  for(const played of [id,next.id]){
   assert.equal(await page.locator('.phone-table tr[data-result-id="'+played+'"]').count(),1,'both matches remain in shared results after reload');
  }
  const savedSecond=await page.evaluate(({first,second})=>{
   const s=window.OfficeGame.S;
   return {history:[first,second].map(id=>s.history.filter(x=>x.cid===id).length),
    after:window.OfficeTagAfter.state(s)[second]?.stage,
    holder:window.OfficeTagCircuit.title(s,s.tagBookings.fixtures.find(x=>x.id===second).pid)?.holder,
    active:s.tagBookings.active};
  },{first:id,second:next.id});
  assert.deepEqual(savedSecond.history,[1,1]);assert.equal(savedSecond.after,'done');
  assert.equal(savedSecond.holder,second.holder);assert.equal(savedSecond.active,null);
  await advanceTo(page,next.week+1);
  const later=await page.evaluate(({first,second})=>{
   const G=window.OfficeGame,s=G.S;
   return {week:G.abs(),history:[first,second].map(id=>s.history.filter(x=>x.cid===id).length),active:s.tagBookings.active};
  },{first:id,second:next.id});
  assert.equal(later.week,next.week+1);assert.deepEqual(later.history,[1,1]);assert.equal(later.active,null);
  console.log('PASS multi-week tag career: follow-up title match, belt rules, team record, single settlement, after-bell, two saved results and next weekly round '+JSON.stringify({firstWeek:c.week,titleWeek:next.week,laterWeek:later.week,winner:second.r.winner,holder:second.holder}));

  const mixed=await page.evaluate(({single,first,second})=>{
   const G=window.OfficeGame,s=G.S;return {singles:s.history.filter(h=>h.cid===single),tags:[first,second].map(cid=>s.history.filter(h=>h.cid===cid).length),active:s.tagBookings.active,week:G.abs(),tagResults:s.tagCircuit.results.filter(x=>x.player&&x.id===single).length};
  },{single:single.id,first:id,second:next.id});
  assert.equal(mixed.singles.length,1);assert.notEqual(mixed.singles[0].format,'tag');assert.equal(mixed.tagResults,0);
  assert.deepEqual(mixed.tags,[1,1]);assert.equal(mixed.active,null);
  assert.equal(mixed.week,single.week+1,'mixed match night advances the career exactly once');
  console.log('PASS unified mixed show: genuine singles and tag title bookings, reload, after-bell and exactly-once settlement');
  assert.deepEqual(errors,[],'no uncaught page errors');
  console.log('TP16 CAREER AUDIT '+JSON.stringify({tagResults:mixed.tags,singlesResults:mixed.singles.length,week:mixed.week,activeTagBooking:mixed.active,firstTagWeek:c.week,titleWeek:next.week,titleChanged:second.r.titleChanged,pageErrors:errors.length}));
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
