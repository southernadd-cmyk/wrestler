'use strict';
// Opt-in Chromium career audit: real game, real booking, UI decisions, BETA-VISION
// settlement and a later interview. No synthetic match events or result injection.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const URL=process.env.OFFICE_BROWSER_URL||'http://127.0.0.1:8765/';
async function advanceTo(page,week){
 await page.evaluate(week=>{
  const G=window.OfficeGame;
  const answer=()=>{for(let i=0;i<30&&G.pending().length;i++){const m=G.pending()[0],o=m.options.find(o=>/talk|keep|stay|together/i.test(o.id+' '+o.label))||m.options.at(-1);G.answer(m.id,o.id);}};
  for(let i=0;i<8&&G.abs()<week;i++){answer();G.endWeek();}
  answer();if(G.abs()!==week||G.pending().length)throw Error('Could not reach booking week '+week+'; now '+G.abs());
  G.save();window.OfficeUI.go('tagteams');
 },week);
}
async function signLayout(page){
 await page.locator('#tt-plan').waitFor();
 for(let i=0;i<4;i++)await page.locator('.tag-plan-actions button').filter({hasText:/^(Next:|Review the match)/}).click();
 await page.getByRole('button',{name:'Sign this layout',exact:true}).click();
 const insist=page.locator('[data-tt-plan="insist"]');
 if(await insist.isVisible())await insist.click();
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
   if(d?.type==='beta-state'&&d.state){const s=d.state;if(s.after?.visual){try{const v=JSON.parse(s.after.visual);if(v.id){const a=window.__tagAuditVisuals??=[];if(!a.some(q=>JSON.stringify(q)===JSON.stringify(v)))a.push(v);}}catch{}}window.__tagAuditState={mode:s.mode,active:s.active,paused:s.paused,waiting:s.waiting,audioPending:s.audioPending,clock:s.clock,choice:s.choice?.id,journal:s.journal?.length};}
   if(['beta-error','beta-career-failure','beta-career-settled'].includes(d?.type))console.log('TAG MESSAGE '+JSON.stringify({type:d.type,message:d.message,saved:d.saved}));
  });
 });
 page.on('console',m=>{if(m.text().startsWith('TAG MESSAGE'))console.log(m.text());});
 page.setDefaultTimeout(45000);
 try{
  await page.goto(URL,{waitUntil:'domcontentloaded'});
  await page.locator('[data-title="new"]').click();
  await page.locator('#modal [data-dlg="identity-save"]').click();
  await page.locator('#app').waitFor({state:'visible'});
  const initial=await page.evaluate(()=>{
   const G=window.OfficeGame,B=window.OfficeTagBookings,s=G.S;
   s.cash=100000;s.seed=43;
   for(const id of ['kit','sol']){const err=G.sign(id);if(err)throw Error(err);}
   const t=window.OfficeTagTeams.create(s,'kit','sol','Browser Audit Pair').team;
   if(!t)throw Error('No team created');
   for(let i=0;i<10&&!B.offers(s,t.id).length;i++)B.makeOffers(s,G.rand,{only:t.id});
   const o=B.offers(s,t.id)[0];if(!o)throw Error('No offer');
   G.save();window.OfficeUI.go('tagteams');return {team:t.id,key:o.key};
  });
  await page.locator('[data-tag-book]').first().click();
  const c=await page.evaluate(team=>window.OfficeGame.S.tagBookings.fixtures.find(c=>c.a===team&&c.status==='signed'),initial.team);
  assert.ok(c,'booking accepted through UI');
  await advanceTo(page,c.week);
  await page.locator('[data-go="tagmatch"][data-id="'+c.id+'"]').first().click();
  await signLayout(page);
  await page.locator('[data-segment-tag="faceoff"]').click();
  await finishPromo(page);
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
  await beta.locator('#continueAfter').click();
  const result=await page.evaluate(id=>window.OfficeGame.S.tagCircuit.results.find(r=>r.id===id),c.id);
  assert.ok(result&&result.participants.length===4,'real match settled');
  assert.ok(result.events.length,'real match events recorded');
  const id=c.id;
  const view=()=>page.evaluate(id=>window.OfficeTagAfter.view(window.OfficeGame.S,id),id);
  const choose=async key=>{
   const v=await view(),i=v.options.findIndex(o=>o.id===key);
   assert.ok(i>=0,'available after-bell choice '+key);
   await beta.locator('#afterOptions button').nth(i).click();
   await page.waitForFunction(({id,stage,key})=>{const s=window.OfficeTagAfter.state(window.OfficeGame.S)[id];return s.stage!==stage||s.choice===key;},{id,stage:v.stage,key});
  };
  await beta.locator('#afterOptions button').first().waitFor();
  const saver=c.aMembers.find(m=>m!==result.scorer&&result.condition[m]?.saves>0);
  const angle=result.winner===c.a&&result.scorer?'credit':'staredown';
  await choose(angle);
  const speaker=saver||c.aMembers.find(m=>m!==result.scorer)||c.aMembers[0];
  await choose('talk:'+speaker);
  // A title shot is earned and optional. Otherwise make a real rematch request.
  const options=(await view()).options;
  const challenge=options.find(o=>o.id==='micTitle')||options.find(o=>o.id==='micRematch');
  assert.ok(challenge,'public challenge available');
  await choose(challenge.id);
  await beta.locator('#careerAdvance').waitFor({timeout:90000});
  const shell=page.frames().find(f=>f.url().includes('beta-vision-preview.html'));
  const visuals=await shell.evaluate(()=>window.__tagAuditVisuals||[]);
  assert.ok(visuals.some(q=>q.id===angle),'physical angle was rendered');
  assert.ok(visuals.some(q=>q.id==='takeMic'&&q.actors[0]===speaker),'named partner takes the microphone');
  assert.ok(visuals.some(q=>q.id===challenge.id&&q.actors[0]===speaker),'named partner delivers the challenge');
  console.log('PASS actual tag choreography: '+JSON.stringify(visuals));
  await beta.locator('#careerAdvance').click({timeout:90000});
  const recorded=await page.evaluate(id=>{
   const G=window.OfficeGame,h=G.S.history.find(x=>x.cid===id);
   return {after:h.after,number:G.S.history.filter(x=>x.cid===id).length,offers:G.S.offers.filter(o=>o.afterMatch===id),state:window.OfficeTagAfter.state(G.S)[id]};
  },id);
  assert.equal(recorded.number,1,'settled once');
  assert.equal(recorded.after.talker,speaker);
  assert.equal(recorded.after.mic.talker,speaker);
  assert.equal(recorded.after.story.kind,'challenge');
  assert.ok(recorded.after.angle,'physical angle retained');
  assert.equal(recorded.state.stage,'done');
  if(recorded.offers.length)assert.equal(recorded.offers[0].b,recorded.after.mic.target,'offer matches challenged team');
  else assert.ok(recorded.after.effects.some(t=>/offer|date|signed|match/i.test(t)),'unavailable offer explicitly explained');
  console.log('PASS broadcast and report: '+JSON.stringify({winner:result.winner,scorer:result.scorer,saver:saver||null,speaker,target:recorded.after.mic.target,offer:recorded.offers.length}));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-title="load"]').click();
  await page.locator('#app').waitFor({state:'visible'});
  const next=await page.evaluate(({team,id})=>{
   const G=window.OfficeGame,B=window.OfficeTagBookings,s=G.S;
   const h=s.history.filter(x=>x.cid===id);if(h.length!==1||!h[0].after?.mic)throw Error('After-bell lost on reload');
   const signed=s.tagBookings.fixtures.find(c=>c.a===team&&c.status==='signed');
   if(signed)return {id:signed.id,week:signed.week};
   for(let i=0;i<10&&!B.offers(s,team).length;i++)B.makeOffers(s,G.rand,{only:team});
   const offers=B.offers(s,team),o=offers.find(o=>o.afterMatch===id)||offers[0];
   if(!o)throw Error('No follow-up booking available');
   const b=B.book(s,o.key);if(!b.booking)throw Error(b.error||'Follow-up booking failed');
   G.save();return {id:b.booking.id,week:b.booking.week};
  },{team:initial.team,id});
  await advanceTo(page,next.week);
  await page.locator('[data-go="tagmatch"][data-id="'+next.id+'"]').first().click();
  await signLayout(page);
  await page.locator('[data-segment-tag^="interview:"]').first().click();
  await page.locator('[data-tt-say="answer-direct"]').waitFor();
  const interview=await page.evaluate(id=>window.OfficeTagBookings.promoState(window.OfficeGame.S,id).team.question,next.id);
  assert.notEqual(interview.topic,'firstTag','interviewer remembers the last match');
  assert.equal(interview.match,id);
  await page.locator('[data-tt-say="answer-direct"]').click();
  await finishPromo(page);
  console.log('PASS saved career and next interview: '+interview.topic);
  assert.deepEqual(errors,[],'no uncaught page errors');
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
