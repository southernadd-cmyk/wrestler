'use strict';
const fs=require('node:fs'),{chromium}=require('playwright');
const base='http://127.0.0.1:8765',out='ring-review-output';
fs.mkdirSync(out,{recursive:true});
function emit(name,data){
 fs.writeFileSync(out+'/'+name+'.jpg',data);
 const b64=data.toString('base64');
 for(let i=0;i<b64.length;i+=1800)console.log('REVIEW_IMAGE '+name+' '+i+' '+b64.slice(i,i+1800));
}
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/__review.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><body style="background:#172333"><canvas id="arena" width="960" height="544" style="display:none"></canvas><canvas id="sheet"></canvas></body></html>'}));
 await page.goto(base+'/__review.html');
 for(const n of ['match-graph','match-catalog','graph-narration','technique-registry','technique-backgrounds','portrait-age-map','portraits','data','roster-registry','academy-register','academy','lab-render'])await page.addScriptTag({url:base+'/assets/js/'+n+'.js'});
 const html=fs.readFileSync('ring-animation-lab.html','utf8');
 const sampler=html.slice(html.indexOf('function sampleSkinPixels'),html.indexOf("if(params.get('frame')"));
 await page.addScriptTag({content:sampler+'\nwindow.__samplePortrait=samplePortrait;'});
 const cases=await page.evaluate(async()=>{
  const D=window.OfficeData,P=window.OfficePortraits,S=window.OfficeRingLabShared;
  window.OfficeRosterV4.enableProfiles();
  window.OfficeMatch={GRAPH:window.OfficeMatchGraph.install({}).Graph};
  const R=window.OfficeRingLabRender(false,e=>{throw e},true),rookies=window.OfficeAcademy.preview(47);
  const list=[['rex','young'],['rex','old'],['mara','young'],['mara','old'],['lyra','middle'],['kofi','middle'],['nikita','middle'],['brick','middle'],['aisha','middle'],['dax','middle'],['academy-002','young'],['academy-006','young'],['academy-007','young'],['academy-009','young'],['academy-014','old'],['academy-120','young']];
  const sheet=document.querySelector('#sheet');sheet.width=920;sheet.height=4*188;
  const g=sheet.getContext('2d');g.imageSmoothingEnabled=false;g.fillStyle='#162435';g.fillRect(0,0,sheet.width,sheet.height);
  const arena=document.querySelector('#arena'),ctx=arena.getContext('2d'),info=[];
  for(let i=0;i<list.length;i++){
   const [id,band]=list[i],w=D.findWrestler(id)||rookies.find(x=>x.id===id);
   const q=S.wrestlerLook(w,'w',null,window.OfficeMatch,band),im=new Image();im.src=q.portraitPath;await im.decode();
   const p=window.__samplePortrait(im,q.portraitPath);
   q.portraitHead=R.makePortraitHead(p.head);
   if(p.skin)q.skin=p.skin;S.applyPortraitCloth(q,p.cloth);
   const x=i%4*230,y=Math.floor(i/4)*188;
   g.fillStyle='#22364d';g.fillRect(x+2,y+2,226,184);
   g.drawImage(im,x+8,y+8,94,118);
   ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,480,272);const sk=R.presentationFrame(240,130,'stand',1);
   R.wrestler(sk,'w',q);
   g.drawImage(arena,432,138,96,136,x+109,y+8,112,159);
   g.font='bold 12px sans-serif';g.fillStyle='#f1eee6';g.fillText(w.name.slice(0,25),x+8,y+145);g.font='11px sans-serif';g.fillStyle='#b8c9d9';g.fillText(band+' • '+q.physique.kg+' kg',x+8,y+160);
   g.fillStyle=q.base;g.fillRect(x+8,y+167,16,10);g.fillStyle=q.skin;g.fillRect(x+27,y+167,16,10);
   info.push({id,band,head:!!q.portraitHead,skin:q.skin,base:q.base,cloth:p.cloth,cut:q.attire.cut});
  }
  const refs=document.createElement('canvas');refs.id='refsheet';refs.width=800;refs.height=240;document.body.append(refs);
  const rg=refs.getContext('2d');rg.imageSmoothingEnabled=false;rg.fillStyle='#22364d';rg.fillRect(0,0,800,240);
  const poses=[['Standing',R.presentationFrame(240,130,'stand',1)],['Walking',R.presentationFrame(240,130,'run',-1)],['Count raised',R.refereeSignalPose({x:240,y:130,face:1,kind:'pin',count:2,slap:0,check:true})],['Count slap',R.refereeSignalPose({x:240,y:130,face:1,kind:'pin',count:2,slap:.55,check:true})],['Submission',R.refereeSignalPose({x:240,y:130,face:-1,kind:'submission',check:true})],['Down',R.refereeSignalPose({x:240,y:130,face:1,kind:'down'})]];
  for(let i=0;i<poses.length;i++){const [name,sk]=poses[i],x=i%3*266,y=Math.floor(i/3)*120;ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,480,272);R.referee(sk);rg.drawImage(arena,400,140,160,142,x+68,y+2,130,110);rg.fillStyle='#f1eee6';rg.font='bold 12px sans-serif';rg.fillText(name,x+8,y+19);}
  const ms=document.createElement('canvas');ms.id='managersheet';ms.width=880;ms.height=6*140;document.body.append(ms);
  const mg=ms.getContext('2d');mg.imageSmoothingEnabled=false;mg.fillStyle='#162435';mg.fillRect(0,0,ms.width,ms.height);
  const staff=[...Array.from({length:16},(_,i)=>['w',null,i]),...['iron','coastal','northern','eastbank','meridian','redwood'].map(id=>['f',id,0])];
  for(let i=0;i<staff.length;i++){const [side,id,index]=staff[i],q=S.managerLook(side,{portrait:index},id,null,'middle'),im=new Image();im.src=q.portraitPath;await im.decode();const sampled=window.__samplePortrait(im,q.portraitPath);q.portraitHead=R.makePortraitHead(sampled.head);if(sampled.skin)q.skin=sampled.skin;S.applyPortraitCloth(q,sampled.cloth);if(!q.portraitHead)throw Error('Manager head missing '+q.portraitKey);
   const x=i%4*220,y=Math.floor(i/4)*140;mg.fillStyle='#22364d';mg.fillRect(x+2,y+2,216,136);mg.drawImage(im,x+8,y+8,72,90);ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,480,272);R.manager(R.presentationFrame(240,130,'stand',1),q);mg.drawImage(arena,432,138,96,136,x+84,y+4,105,120);mg.fillStyle='#f1eee6';mg.font='bold 11px sans-serif';mg.fillText(id||'Player '+(index+1),x+8,y+116);mg.fillText(q.attire.cut,x+8,y+130);
  }
  return info;
 });
 console.log('REVIEW_CASES '+JSON.stringify(cases));
 emit('portrait-sprite-sheet',await page.locator('#sheet').screenshot({type:'jpeg',quality:76}));
 emit('referee-pose-sheet',await page.locator('#refsheet').screenshot({type:'jpeg',quality:85}));
 emit('manager-portrait-sheet',await page.locator('#managersheet').screenshot({type:'jpeg',quality:78}));
 await page.close();
 for(const spec of [{name:'rex-silas',w:'rex',f:'silas',age:'actual',manager:4},{name:'mara-roxy',w:'mara',f:'roxy',age:'old',manager:5}]){
  const p=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(base+'/ring-animation-lab.html?view=match&w='+spec.w+'&f='+spec.f+'&agePreview='+spec.age+'&managerPortrait='+spec.manager+'&cornerJob=support&sfx=0');
  const frame=p.frameLocator('#frame');await frame.locator('#start').waitFor({timeout:30000});await frame.locator('#start').click({timeout:30000});
  await frame.locator('#skipEntrances').click({timeout:30000});
  await p.waitForTimeout(250);
  console.log('REVIEW_MATCH '+spec.name+' '+JSON.stringify({worker:await frame.locator('#wName').innerText(),opponent:await frame.locator('#fName').innerText(),phase:await frame.locator('#phase').innerText(),error:await frame.locator('#error').innerText(),pageErrors:errs,workerPortrait:await frame.locator('#wPortrait').getAttribute('title'),opponentPortrait:await frame.locator('#fPortrait').getAttribute('title')}));
  emit(spec.name,await frame.locator('#arena').screenshot({type:'jpeg',quality:82}));
  // Step real engine once while paused and capture another frame.
  await frame.locator('#step').click();await p.waitForTimeout(150);
  emit(spec.name+'-step',await frame.locator('#arena').screenshot({type:'jpeg',quality:80}));
  await p.close();
 }
 console.log('REVIEW_PAGE_ERRORS '+JSON.stringify(errors));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
