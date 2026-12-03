'use strict';
// Promotional captures from the running game, never reconstructed screens.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const out=path.resolve('promo-output'), base='http://127.0.0.1:8765/';
fs.mkdirSync(out,{recursive:true});
const viewport={width:1920,height:1080};
async function ready(page){
 await page.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled([...document.images].filter(i=>i.loading!=='lazy').map(i=>i.decode()));});
 await page.waitForTimeout(800);
}
async function shot(page,name){await ready(page);await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});console.log('Captured '+name);}
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 const ctx=await browser.newContext({viewport,deviceScaleFactor:1});
 const page=await ctx.newPage();page.setDefaultTimeout(15000);
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.locator('[data-title="new"]').waitFor();
 await shot(page,'01-title');
 await page.locator('[data-title="new"]').click();
 await page.locator('#modal [data-dlg="identity-save"]').click();
 await page.locator('#app').waitFor({state:'visible'});
 for(const [screen,name] of [['scouting','02-scouting'],['pyramid','03-rankings'],['ringfax','04-ringfax'],['tagpyramid','05-tag-division']]){
  await page.evaluate(s=>window.OfficeUI.go(s),screen);
  await page.locator('#view .screen').waitFor();
  if(screen==='ringfax')await page.evaluate(async()=>{await document.fonts.ready;window.OfficeRingfax.fit()});
  await shot(page,name);
 }
 await ctx.close();
 // Capture the genuine isolated BETA-VISION engine preview, not a fabricated match
 // or a claimed completed career. Audio is intentionally not recorded.
 const vctx=await browser.newContext({viewport,deviceScaleFactor:1,recordVideo:{dir:path.join(out,'raw'),size:viewport}});
 const beta=await vctx.newPage();beta.setDefaultTimeout(20000);
 await beta.goto(base+'beta-vision-preview.html',{waitUntil:'domcontentloaded'});
 const frame=beta.frameLocator('#feed').frameLocator('#frame');
 await frame.locator('canvas#arena').waitFor({state:'visible'});
 // Skip available entrance presentation so the clip shows actual ring action.
 const skip=frame.locator('#betaSkipEntrance');
 for(let i=0;i<8;i++){
  if(await skip.isVisible())await skip.click().catch(()=>{});
  const soundChoice=frame.locator('#betaAudioSilent');
  if(await soundChoice.isVisible())await soundChoice.click().catch(()=>{});
  await beta.waitForTimeout(1000);
 }
 await beta.waitForFunction(()=>{const t=document.querySelector('#lineText')?.textContent||'';const clock=document.querySelector('#clock')?.textContent||'';return t.length>0&&!/Preparing the ring footage/i.test(t)&&/\d+:\d+/.test(clock)&&clock.trim()!=='00:00';},{},{timeout:30000});
 await shot(beta,'06-beta-vision');
 await beta.waitForTimeout(12000);
 const video=beta.video();await vctx.close();if(video)await video.saveAs(path.join(out,'beta-vision-raw.webm'));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
