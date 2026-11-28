'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const out='ring-review-output';fs.mkdirSync(out,{recursive:true});
function emit(name,data){fs.writeFileSync(out+'/'+name+'.jpg',data);const b64=data.toString('base64');for(let i=0;i<b64.length;i+=1800)console.log('REVIEW_IMAGE '+name+' '+i+' '+b64.slice(i,i+1800));}
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
try{for(const spec of [{name:'desktop',viewport:{width:1280,height:900},w:'rex',f:'silas'},{name:'mobile',viewport:{width:390,height:844},w:'mara',f:'roxy'},{name:'reduced',viewport:{width:1280,height:900},w:'rex',f:'silas',reducedMotion:'reduce'}]){
const page=await browser.newPage({viewport:spec.viewport,reducedMotion:spec.reducedMotion||'no-preference'});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.goto('http://127.0.0.1:8765/ring-animation-lab.html?view=match&w='+spec.w+'&f='+spec.f+'&cornerJob=support&sfx=0&cameraView=auto');
const f=page.frameLocator('#frame');await f.locator('#start').click({timeout:30000});await f.locator('#skipEntrances').waitFor({timeout:30000});await f.locator('#skipEntrances').click({timeout:30000});
if(spec.reducedMotion!=='reduce'){await page.waitForTimeout(350);if(await f.locator('#pause').innerText()==='Pause')await f.locator('#pause').click();}
await f.locator('#step').click();await page.waitForTimeout(150);
const can=f.locator('#arena'),box=await can.boundingBox();
emit(spec.name+'-broadcast',await can.screenshot({type:'jpeg',quality:82}));
await f.locator('#cameraView').selectOption('wide');await page.waitForTimeout(100);
emit(spec.name+'-wide',await can.screenshot({type:'jpeg',quality:82}));
const metrics=await f.locator('body').evaluate(el=>({scroll:el.scrollWidth,viewport:el.clientWidth}));
console.log('REVIEW_RESULT '+JSON.stringify({name:spec.name,box,metrics,phase:await f.locator('#phase').innerText(),error:await f.locator('#error').innerText(),errs}));
assert.equal(errs.length,0);assert.equal(await f.locator('#error').innerText(),'');assert.ok(metrics.scroll<=metrics.viewport+2,'horizontal overflow');
await page.close();
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
