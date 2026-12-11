'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),js=path.join(root,'assets','js');
const calls=[];
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),drawImage:()=>calls.push('portrait'),ellipse:()=>calls.push('ellipse'),fill:()=>calls.push('fill')},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
const canvas=()=>({getContext:()=>ctx,width:480,height:272});
const context=vm.createContext({window:{},document:{getElementById:canvas,createElement:canvas},console});
const html=fs.readFileSync(path.join(root,'ring-roster-audit.html'),'utf8');
for(const m of html.matchAll(/<script src="assets\/js\/([^"?]+)(?:\?[^"]*)?"><\/script>/g))vm.runInContext(fs.readFileSync(path.join(js,m[1]),'utf8'),context,{filename:m[1]});
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];assert.equal(scripts.length,1);new vm.Script(scripts[0][1]);
vm.runInContext('window.OfficeMatch={GRAPH:window.OfficeMatchGraph.install({}).Graph}',context);
const W=context.window,rig=W.OfficeRingLabRender(false,e=>{throw e},true),shared=W.OfficeRingLabShared;
const base=W.OfficeData.ALL.slice(),academy=W.OfficeAcademy.preview(47),workers=[...base,...academy];
assert.equal(base.length,80);assert.equal(academy.length,120);assert.equal(new Set(workers.map(w=>w.id)).size,200);assert.equal(W.OfficeData.ALL.length,80,'preview must not mutate registry');
const paths=new Set();
for(const worker of workers)for(const band of ['young','middle','old']){
 const look=shared.wrestlerLook(worker,'w',null,W.OfficeMatch,band);
 assert.equal(look.ageBand,band);assert.ok(look.portraitPath,worker.id+' '+band+' missing portrait');assert.ok(fs.existsSync(path.join(root,look.portraitPath)),look.portraitPath+' missing file');paths.add(look.portraitPath);
 // Test renderer wiring for both actual painter branches. Synthetic texture
 // only: human visual review of the real image pixels is still required.
 const pixels=Array(36*40).fill(0x705040);
 look.portraitHead=rig.makePortraitHead(pixels);
 assert.ok(look.portraitHead);
 for(const view of ['front','back']){
  const sk=rig.presentationFrame(240,160,'stand',1,0,0,null,look.physique?.stature);
  sk.r={...sk.r,actorView:view};calls.length=0;
  rig.wrestler(sk,'w',look,null,{shadow:false});
  assert.equal(calls.includes('portrait'),view==='front',worker.id+' '+band+' '+view+' painter');
  assert.ok(calls.includes('fill'),worker.id+' '+band+' '+view+' missing body drawing');
  if(view==='back')assert.ok(calls.includes('ellipse'),worker.id+' '+band+' missing rear head drawing');
 }
}
assert.equal(paths.size,600,'each identity has three distinct portrait cells');
console.log('Roster audit: 200 unique wrestlers, 600 portrait files, 1200 front/rear painter calls');
