'use strict';
const assert=require('node:assert/strict');
const assertChoiceVisible=require('./switch-choice-visibility.cjs');

// Called by the established Switch browser journey, using the served game.
// Only the test parent is synthetic; real game buttons/engine are exercised.
module.exports=async function keyboardAudit(browser,url){
 const p=await browser.newPage({viewport:{width:1280,height:720}}),origin=new URL(url).origin,errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
  if(!localStorage.getItem('narbe-scan-settings'))localStorage.setItem('narbe-scan-settings',JSON.stringify({autoScan:true,scanSpeedIndex:0,parking:'chosen',spaceBrake:true,waitForSpeech:true}));
  if(!localStorage.getItem('narbe-voice-settings'))localStorage.setItem('narbe-voice-settings',JSON.stringify({ttsEnabled:false}));
 });
 const shell=origin+'/switch/?officeKeyboardTest=1';
 const childURL=(flag='1')=>{
  const u=new URL(url);
  if(flag==='duplicate'){u.searchParams.append('hubKeyboard','1');u.searchParams.append('hubKeyboard','1');}
  else if(flag!=='none')u.searchParams.set('hubKeyboard',flag);
  return u.href;
 };
 await p.route(u=>u.origin===origin&&['/switch/','/elsewhere/'].includes(u.pathname)&&u.searchParams.has('officeKeyboardTest'),route=>{
  const u=new URL(route.request().url()),src=childURL(u.searchParams.get('flag')||'1').replaceAll('&','&amp;');
  return route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="en"><style>body{margin:0}iframe{display:block;border:0;width:100%;height:calc(100vh - 54px)}</style><button id="before">Before game</button><iframe title="Office" src="${src}"></iframe><button id="after">Return to games</button><script>window.addEventListener('message',e=>{const f=document.querySelector('iframe');if(e.origin===location.origin&&e.source===f?.contentWindow&&e.data?.action==='focusBackButton'){f.remove();document.querySelector('#after').focus()}})</script></html>`});
 });
 try{
  await p.goto(shell);
  let f=await p.locator('iframe').elementHandle().then(e=>e.contentFrame());
  const choice=id=>f.locator('#choices button[data-choice="'+id+'"]');
  const title=t=>f.waitForFunction(t=>document.querySelector('#heading')?.textContent===t,t);
  const active=()=>f.evaluate(()=>document.hasFocus()?document.activeElement?.dataset.choice:null);
  async function focus(id){
   await choice(id).waitFor({state:'visible',timeout:20000});
   for(let i=0;i<80;i++){
    if(await active()===id){await assertChoiceVisible(f,id);return;}
    await p.keyboard.press('Tab');
   }
   throw Error('Tab did not reach '+id+' on '+await f.locator('#heading').innerText());
  }
  async function go(id,key='Enter'){await focus(id);await p.keyboard.press(key);}
  async function allChoices(){
   for(const id of await f.locator('#choices button').evaluateAll(bs=>bs.map(b=>b.dataset.choice)))await focus(id);
  }
  // Audit the real scene rather than relying on a static viewport count:
  // at 320 CSS px / 200% text, vertical reflow is legitimate, but every
  // actual focused action, label and hint must remain reachable.
  async function reflowScene({checkCompact=true}={}){
   await p.setViewportSize({width:853,height:480});
   await f.evaluate(()=>document.fonts.ready);
   if(checkCompact){
    const geometry=await f.evaluate(()=>{
     const brief=document.querySelector('.brief').getBoundingClientRect(),decisions=document.querySelector('.decisions').getBoundingClientRect();
     return {sideBySide:Math.abs(brief.top-decisions.top)<=1&&brief.right<=decisions.left+1,width:document.documentElement.scrollWidth,viewport:innerWidth,choices:[...document.querySelectorAll('#choices button')].map(b=>b.getBoundingClientRect().height)};
    });
    assert.ok(geometry.sideBySide,'short landscape uses both reading and decision columns '+JSON.stringify(geometry));
    assert.ok(geometry.width<=geometry.viewport+1,'compact scene fits width');
    assert.ok(geometry.choices.every(h=>h>=64),'compact targets stay at least 64px tall');
   }
   await allChoices();
   await p.setViewportSize({width:320,height:600});
   await allChoices();
   assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'320px CSS reflow without horizontal scrolling');
   await p.setViewportSize({width:853,height:480});
   const enlarged=await f.addStyleTag({content:'body{--ui-scale:2!important}'});
   try{
    await allChoices();
    assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'200% text reflow without horizontal scrolling');
   }finally{await enlarged.evaluate(e=>e.remove())}
  }
  await title('Main menu');
  assert.equal(await f.evaluate(()=>window.officeKeyboardNavigation),true);
  assert.equal(await f.locator('#parkStatus').isVisible(),false);
  assert.equal(await f.locator('#choices button.scan').count(),0);
  await p.locator('#before').focus();
  await p.keyboard.press('Tab');assert.equal(await active(),'new');
  await p.keyboard.press('Tab');assert.equal(await active(),'help');
  await p.keyboard.press('Shift+Tab');assert.equal(await active(),'new');
  await p.waitForTimeout(2300);assert.equal(await active(),'new','no auto scanning');
  await go('settings','Space');await title('Settings');
  assert.equal(await choice('auto').count(),0);assert.equal(await choice('speed').count(),0);
  assert.equal(await f.evaluate(()=>window.NarbeScanManager.getSettings().autoScan),true);
  // Keep the stressed layout active while navigating, not just capturing it.
  await reflowScene();
  await p.setViewportSize({width:853,height:480});
  await focus('picture');
  assert.match(await choice('picture').innerText(),/BETA-VISION: On/);
  await p.keyboard.down('Enter');await p.keyboard.down('Enter');await p.keyboard.up('Enter');
  assert.match(await choice('picture').innerText(),/BETA-VISION: Off/,'held Enter toggles only once');
  assert.equal(await active(),'picture','settings redraw preserves focus');
  await go('back');await title('Main menu');assert.equal(await active(),'settings');
  await go('help');await title('How to play');await go('controls','Space');await title('Keyboard controls');
  await go('back');await title('How to play');assert.equal(await active(),'controls');
  await go('back');await title('Main menu');
  await go('new');await title('You run a wrestling business');await go('skip','Space');
  await title('Meet the new boss');await go('relaxed');
  assert.equal(await f.evaluate(()=>window.OfficeGame.hasSave()&&window.OfficeGame.S.switchDifficulty==='relaxed'),true);
  await go('__pause');await title('Pause');await go('continue','Space');
  assert.equal(await f.evaluate(()=>window.OfficeGame.hasSave()),true);

  // Exercise career choices and a real signing confirmation at compact sizes.
  await go('office');await title('Your desk');await reflowScene();
  const beforeBrief=await f.evaluate(()=>JSON.stringify(window.OfficeGame.S));
  await go('brief');await title('Dennis: weekly briefing');await reflowScene();
  assert.ok(await choice('stable').count(),'new manager can review free agents');
  assert.ok(await f.locator('#choices button').count()<=5,'bounded briefing choices');
  await go('stable');await title('Your stable');await go('back');await title('Dennis: weekly briefing');
  assert.equal(await active(),'stable','briefing restores the originating priority');
  await go('back');await title('Your desk');assert.equal(await active(),'brief');
  assert.equal(await f.evaluate(()=>JSON.stringify(window.OfficeGame.S)),beforeBrief,'opening and closing the optional brief changes no career state');
  await go('stable');await title('Your stable');await go('scout');await title('Find talent');
  const division=await f.evaluate(()=>{
   const G=window.OfficeGame,D=window.OfficeData;
   return D.DIVISION_ORDER.find(div=>G.S.free.some(w=>D.divisionOf(w)===div&&G.signingForecast(w.id)?.affordable));
  });
  assert.ok(division);await go(division);await title('Free agents');await reflowScene();
  if(await choice('next').count())await focus('next');
  let recruit;
  for(let i=0;i<40;i++){
   recruit=await f.evaluate(()=>{
    const G=window.OfficeGame;
    return [...document.querySelectorAll('#choices button')].map(b=>G.S.free.find(w=>w.id===b.dataset.choice)).find(w=>w&&G.signingForecast(w.id)?.affordable);
   });
   if(recruit)break;
   if(!(await choice('next').count()))break;
   await go('next');await title('Free agents');
  }
  assert.ok(recruit,'affordable recruit on the displayed pages');
  await go(recruit.id);await title(recruit.name);await go('sign');await title('Sign '+recruit.name+'?');
  await reflowScene();
  await go('cancel');await title(recruit.name);assert.equal(await active(),'sign');
  await go('sign');await title('Sign '+recruit.name+'?');await go('confirm','Space');
  assert.ok(await f.evaluate(id=>window.OfficeGame.S.roster.some(w=>w.id===id),recruit.id));
  await reflowScene();
  await p.setViewportSize({width:1280,height:720});

  // Repeatable real booked tag match, as in the existing browser journey.
  // The setup calls the engine, but every match/keyboard action uses buttons.
  await f.evaluate(()=>{
   const G=window.OfficeGame,TB=window.OfficeTagBookings,TT=window.OfficeTagTeams;
   const now=Date.now;
   try{Date.now=()=>1700000000000;G.fresh();}finally{Date.now=now;}
   G.S.cash=100000;
   if(G.sign('kit')||G.sign('sol'))throw Error('Cannot sign fixture workers');
   const team=TT.create(G.S,'kit','sol','Keyboard Pair').team;if(!team)throw Error('No team');
   let offer;for(let i=0;i<10&&!offer;i++){TB.makeOffers(G.S,G.rand,{only:team.id});offer=TB.offers(G.S,team.id)[0];}
   if(!offer)throw Error('No tag offer');
   const c=TB.book(G.S,offer.key).booking;
   while(G.abs()<c.week){for(const m of G.pending())G.answer(m.id,m.options[0].id);G.endWeek();}
   const P=TB.planFor(G.S,c.id),r=TB.plan(G.S,c.id,{layout:'balanced',game:P.base.game,starter:c.aMembers[0],tags:'normal',finisher:null},{insist:true});
   if(!r.plan)throw Error('No plan');TB.promoDone(G.S,c.id,null);TB.start(G.S,c.id);G.save();
  });
  await f.goto(childURL());await title('Main menu');
  await focus('continue');
  await go('continue');
  await f.waitForFunction(()=>document.querySelector('#heading').textContent.startsWith('At ringside'));
  const snapshot=()=>f.evaluate(()=>JSON.stringify(window.OfficeGame.S.tagBookings.active.engine));
  await go('line','Space');
  const progressed=await snapshot();assert.ok(progressed);
  await go('pause');await title('Pause');const paused=await snapshot();
  await p.waitForTimeout(500);assert.equal(await snapshot(),paused,'pause freezes match');
  await go('continue');
  await f.waitForFunction(()=>document.querySelector('#heading').textContent.startsWith('At ringside'));
  // Control the audio completion only, not the match or choices. A pending
  // utterance lets the test check interruptible live commentary reliably.
  await f.evaluate(()=>{
   const V=window.NarbeVoiceManager;
   V.speak=()=>{let finish;
    const finished=new Promise(r=>{finish=r;});
    const ticket={started:Promise.resolve(true),finished,cancel(){finish({reason:'cancelled',started:true});}};
    window.finishKeyboardSpeech=()=>finish({reason:'end',started:true});return ticket;
   };
   V.updateSettings({ttsEnabled:true});
  });
  // Redraw the live match through its real Pause and Continue actions.
  await go('pause');await title('Pause');await go('continue');
  await f.waitForFunction(()=>document.querySelector('#heading').textContent.startsWith('At ringside'));
  await go('broadcast');await title('Live broadcast');
  assert.equal(await active(),'pause');
  await p.keyboard.press('Space');await title('Pause');
  const stopped=await snapshot();await p.waitForTimeout(500);assert.equal(await snapshot(),stopped,'live keyboard pause stops the engine');
  await go('exit');await title('Exit game?');await go('confirm','Space');
  await p.waitForFunction(()=>document.activeElement.id==='after');
  for(const path of [childURL(),origin+'/elsewhere/?officeKeyboardTest=1',shell+'&flag=duplicate',shell+'&flag=none']){
   await p.goto(path);
   const child=p.frames().find(frame=>frame.url().startsWith(url)&&frame.url()!==path)||p.mainFrame();
   await child.locator('#choices button[data-choice=new]').waitFor({timeout:30000});
   assert.equal(await child.evaluate(()=>window.officeKeyboardNavigation),false,path);
  }
  assert.deepEqual(errors,[],'no uncaught game errors');
  console.log('PASS Office native keyboard: trusted entry, reverse Tab, held-key guard, career creation, match play/pause, confirmed exit and opt-in isolation');
 }finally{await p.close()}
};
