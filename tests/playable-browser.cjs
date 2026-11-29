'use strict';
// Play the real shipped interface. No screenshots, pixel-perfect expectations,
// mocked markup, or historical implementation constraints.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const URL=process.env.OFFICE_BROWSER_URL||'http://127.0.0.1:8765/';
const STORE='the-office-v23-match';
async function fixture(page){
 await page.goto(URL,{waitUntil:'domcontentloaded'});
 await page.locator('[data-title="new"]').click();
 await page.locator('#modal [data-dlg="identity-save"]').click();
 await page.locator('#app').waitFor({state:'visible'});
 return page.evaluate(store=>{
  const G=window.OfficeGame,s=G.S;
  s.cash=99999;s.rep=65;
  const err=G.sign('rex');if(err)throw Error('Fixture sign failed: '+err);
  const w=G.W('rex'),f=G.F('silas'),p=G.P('crown');
  if(!w||!f||!p)throw Error('Missing promo fixture wrestler or promoter');
  const c={id:'browser-promo-fixture',wid:w.id,rid:f.id,pid:p.id,slot:'mid',minutes:12,purse:420,finish:'win_clean',eventAbs:G.abs()};
  s.card=[c];G.save();
  const room=window.OfficeRoom.begin(c,w,f,p,{recent:[],threads:[],heat:0,rehearsed:G.rehearsed(w)});
  for(let n=0;room.stage!=='done'&&n<30;n++){
   const choices=window.OfficeRoom.options(room);if(!choices.length)throw Error('Fixture meeting has no choice');
   const preferred={board:'board_ok',review:'review_ok',curtain:'talk_none'}[room.stage];
   const choice=choices.find(o=>o.id===preferred)||choices[0];
   window.OfficeRoom.act(room,choice.id);
  }
  if(room.stage!=='done'||!room.sheet)throw Error('Fixture meeting did not complete: '+room.stage);
  room.sheet.skipPromo=false;
  const plan={cid:c.id,room,sheet:room.sheet,confirmed:true,game:room.sheet.game,leash:room.sheet.leash||'script',talk:room.sheet.talk};
  const saved={queue:[c.id],i:0,speed:'normal',results:[],before:window.OfficeNightReport.capture(s),stage:'meeting',plan,promo:null,mouth:{cid:c.id,id:'none'},past:[]};
  localStorage.setItem(store,JSON.stringify(saved));
  return saved;
 },STORE);
}
async function resume(page){
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('[data-title="load"]').click();
 await page.locator('#tv').waitFor({state:'visible'});
}

const mic=page=>page.locator('#tv [data-mic]:visible');
const loading=page=>page.locator('#tv').getByText('Preparing the microphone…',{exact:true});
// The segment picker comes first; these tests are about the face-to-face duel.
async function toPromo(page){
 await page.locator('#tv [data-tv="promos"]').click();
 const duel=page.locator('#tv [data-segment="duel"]');if(await duel.count())await duel.click();
}
async function openMic(page){
 await toPromo(page);
 await mic(page).first().waitFor({timeout:8000});
}
async function state(page){return page.evaluate(()=>JSON.parse(JSON.stringify(window.OfficeUI.night.promo)));}
async function choices(page){return page.evaluate(()=>window.OfficeMic.choices(window.OfficeUI.night.promo).map(o=>o.id));}
async function pick(page,want){
 const available=await choices(page),id=available.includes(want)?want:available[0];
 await page.locator('#tv [data-mic="'+id+'"]').click();return id;
}

async function play(browser,viewport){
 const ctx=await browser.newContext({viewport}),page=await ctx.newPage(),errors=[];
 page.setDefaultTimeout(10000);
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await fixture(page);
  await resume(page);
  await openMic(page);
  const before=await state(page);
  assert.equal(before.stage,'live');
  assert.ok(await mic(page).count()>0,'player can choose a promo response');
  const geometry=await page.evaluate(()=>{
   const box=sel=>{const r=document.querySelector(sel).getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right}};
   return {score:box('.crowd-broadcast'),talk:box('.promo-conversation'),choices:box('.s-promo .decide2'),width:innerWidth};
  });
  assert.ok(geometry.score.bottom<=geometry.talk.top+2&&geometry.talk.bottom<=geometry.choices.top+2,'promo panels must not cover each other: '+JSON.stringify(geometry));
  assert.ok([geometry.score,geometry.talk,geometry.choices].every(r=>r.left>=-2&&r.right<=geometry.width+2),'promo panels must fit the screen width');
  await pick(page,'proof');
  const first=await state(page);
  assert.equal(first.steps.length,before.steps.length+1,'click advances the conversation');
  await resume(page);
  await mic(page).first().waitFor();
  assert.deepEqual(await state(page),first,'reload preserves the conversation');
  for(let i=0;i<6&&(await state(page)).stage!=='done';i++)await pick(page,'vow');
  const done=await state(page);
  assert.equal(done.stage,'done','player can finish the promo');
  assert.ok(done.result,'completed promo produces a result');
  await page.locator('#tv [data-tv="bell"]').waitFor();
  assert.equal(await page.evaluate(()=>window.OfficeGame.S.card[0].finish),'win_clean','promo does not rewrite the contract');
  assert.deepEqual(errors,[],'no uncaught game errors');
  console.log('PASS playable promo and saved progress at '+viewport.width+'px');
 }finally{await ctx.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const results=await Promise.allSettled([play(browser,{width:1366,height:768}),play(browser,{width:390,height:844})]);
  for(const r of results)if(r.status==='rejected')console.error(r.reason);
  if(results.some(r=>r.status==='rejected'))process.exitCode=1;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
