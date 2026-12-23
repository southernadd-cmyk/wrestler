'use strict';
// The Pages build is managed by GitHub, separately from the source test job.
// Wait for the exact receiver, app, and manifest from this checkout to appear
// before running the same native journey against the real published site.
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {setTimeout:delay}=require('node:timers/promises');

const url='https://southernadd-cmyk.github.io/wrestler/switch/';
const release=process.env.GITHUB_SHA||'manual';
const names=['hub.config.json','keyboard-choice.js','app.js','index.html'];
const root=path.join(__dirname,'../switch');
const digest=buffer=>createHash('sha256').update(buffer).digest('hex');
const expected=Object.fromEntries(names.map(name=>[name,digest(fs.readFileSync(path.join(root,name)))]));

async function verifyPublished(){
 const deadline=Date.now()+5*60*1000;
 let attempt=0;
 let pending=names;
 while(Date.now()<deadline){
  attempt++;
  const results=await Promise.all(names.map(async name=>{
   const u=new URL(name,url);u.searchParams.set('release',release);u.searchParams.set('probe',String(attempt));
   try{
    const r=await fetch(u,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(!r.ok)return {name,reason:'HTTP '+r.status};
    const bytes=Buffer.from(await r.arrayBuffer());
    if(digest(bytes)!==expected[name])return {name,reason:'not the checked-out release'};
    if(name==='hub.config.json'){
     const m=JSON.parse(bytes.toString('utf8'));
     if(m.keyboardNavigation!==1||m.profileSaves!==1||!m.hubs?.switch||m.hubs?.benny!==false||!m.standalone)
      return {name,reason:'capability or original compatibility flags missing'};
    }
    return {name,reason:null};
   }catch(e){return {name,reason:e.message};}
  }));
  pending=results.filter(r=>r.reason).map(r=>r.name+': '+r.reason);
  if(!pending.length){console.log('Published Office receiver, app, entry page and manifest match the checked-out release');return;}
  console.log('Waiting for Pages deployment:',pending.join('; '));await delay(10000);
 }
 throw Error('Published Office release did not converge: '+pending.join('; '));
}

(async()=>{
 await verifyPublished();
 // The acceptance journey routes only a same-origin test parent. It does
 // not replace the Office iframe, manifest, game assets, or engine.
 const {chromium}=require('playwright');
 const browser=await chromium.launch({headless:true});
 try{
  await require('./switch-keyboard-browser.cjs')(browser,url);
 }finally{await browser.close();}
 console.log('PASS published Office native keyboard release');
})().catch(e=>{console.error(e);process.exitCode=1;});
