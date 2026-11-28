const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');const out='beta-preview-output';fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});try{
 for(const viewport of [{width:1366,height:768},{width:1024,height:600},{width:390,height:844}]){
 const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.__betaSeen=[];window.addEventListener('message',e=>{if(e.data?.type==='beta-state')window.__betaSeen.push(e.data.state)});});
 await page.goto('http://127.0.0.1:8765/beta-vision-preview.html');
 await page.waitForFunction(()=>document.querySelector('#phase').textContent==='Wrestling'&&document.querySelectorAll('#archive li').length>=2,null,{timeout:35000});
 await page.locator('#pause').click();await page.waitForFunction(()=>document.querySelector('#pause').textContent==='Resume');
 const metrics=await page.evaluate(()=>{const box=s=>{const r=document.querySelector(s).getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height,width:r.width}};return {body:box('.beta-watch>.wbody'),tv:box('.beta-glass'),live:box('#lNow'),history:box('#archive'),foot:box('.tv-foot'),text:document.querySelector('#lineText').textContent,count:document.querySelectorAll('#archive li').length}});
 console.log('LAYOUT '+JSON.stringify({viewport,metrics}));assert.ok(metrics.live.height>=55);assert.ok(metrics.history.height>=25);assert.ok(metrics.tv.height>=65);assert.ok(metrics.live.bottom<=metrics.body.bottom+2);assert.ok(metrics.history.bottom<=metrics.body.bottom+2);assert.ok(metrics.tv.bottom<=metrics.live.top+2);if(viewport.width>720)assert.ok(metrics.history.bottom<=metrics.foot.top+2);
 await page.locator('#keyLines').click();await page.locator('#allLines').click();assert.equal(await page.locator('#archive li').count(),metrics.count);
 await page.locator('#lNow').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/'+viewport.width+'-match.jpg',type:'jpeg'});
 if(viewport.width===1366){const inner=page.frameLocator('#feed').frameLocator('#frame');await inner.locator('#betaEnableAudio').click();await page.waitForFunction(()=>document.querySelector('#sound').textContent==='Sound: on',null,{timeout:10000});console.log('AUDIO '+JSON.stringify({status:await page.locator('#sound').getAttribute('title'),inner:await inner.locator('#sfxState').textContent()}));await page.locator('#sound').click();await page.waitForFunction(()=>document.querySelector('#sound').textContent==='Sound: off');}
 await page.locator('#afterTab').click();await page.waitForFunction(()=>document.querySelectorAll('#afterOptions button').length>0,null,{timeout:45000});
 await page.locator('#afterOptions button').filter({hasText:'Attack after the bell'}).click({timeout:10000});
 await page.waitForFunction(()=>window.__betaSeen.some(s=>s.after?.visual&&JSON.parse(s.after.visual).w?.[2]==='strike'),null,{timeout:15000});
 await page.screenshot({path:out+'/'+viewport.width+'-attack.jpg',type:'jpeg'});
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('#afterOptions button')).some(b=>b.textContent.includes('Say nothing')),null,{timeout:30000});
 const visuals=await page.evaluate(()=>[...new Set(window.__betaSeen.map(s=>s.after?.visual).filter(Boolean))].map(JSON.parse));console.log('ACTION '+JSON.stringify({viewport,visuals:visuals.slice(-12),errors}));
 assert.equal(errors.length,0);await page.locator('#afterOptions button').filter({hasText:'Say nothing'}).click();await page.close();
 }
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
