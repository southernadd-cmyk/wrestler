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
// Human audit corrections are specific to the reviewed age variant.
const expectations=[
 ['young','style','shoulder','juno nova anya jett marisol vera leandro sasha cleo academy-028 academy-044 academy-068 academy-073 academy-078'],
 ['middle','style','shoulder','otis aisha priya sylvia noelle'],
 ['young','style','jaw','miro cass ari academy-012 academy-034 academy-070 academy-082 academy-090 academy-096 academy-098 academy-104 academy-108 academy-116'],
 ['middle','style','jaw','faye'],
 ['middle','style','bald','rocco gideon'],
 ['young','hair','#211d26','anya'],
 ['young','hair','#211d24','leandro'],
 ['young','hair','#211e23','kofi'],
 ['middle','hair','#211d24','ivo'],
 ['young','hair','#70418c','rina'],
 ['young','hair','#a63338','nikita'],
 ['middle','hair','#a63338','elodie'],
 ['young','hair','#d5ae67','kellan academy-028 academy-072 academy-083 academy-104'],
 ['young','hair','#b86635','academy-004 academy-033 academy-055 academy-077'],
 ['young','hair','#a58751','academy-008 academy-009 academy-093'],
 ['young','hair','#397c53','academy-032'],
 ['young','hair','#926a48','academy-042 academy-049 academy-060 academy-079'],
 ['young','cover','hair','lyra'],
 ['young','cover','full-mask','nico'],
 ['young','cover','hijab','academy-006'],
 ['young','coverColor','#704588','academy-006'],
 ['young','tips','#d5ae67','academy-041'],
 ['young','height',4,'academy-100']
];
const reviewed=new Set();
for(const [band,field,value,ids] of expectations)for(const id of ids.split(' ')){
 const worker=workers.find(w=>w.id===id);assert.ok(worker,id+' missing');reviewed.add(id+'|'+band);
 const look=shared.wrestlerLook(worker,'w',null,W.OfficeMatch,band);
 const rear=rig.portraitRearProfile(null,look,null);
 assert.equal(rear?.[field],value,id+' '+band+' reviewed '+field);
}
assert.equal(reviewed.size,60,'all actionable human audit entries covered');
assert.equal(reviewed.has('ash|young'),false,'flagged without note; do not guess');
for(const [band,field,value,ids] of expectations)for(const id of ids.split(' ')){
 const worker=workers.find(w=>w.id===id);
 const other=band==='young'?'middle':'young';
 if(reviewed.has(id+'|'+other))continue;
 const look=shared.wrestlerLook(worker,'w',null,W.OfficeMatch,other);
 const baseline=rig.portraitRearProfile(null,{...look,id:'unreviewed'},null);
 const actual=rig.portraitRearProfile(null,look,null);
 assert.equal(JSON.stringify(actual),JSON.stringify(baseline),id+' unreviewed age stays unchanged');
}
const paths=new Set();
for(const worker of workers)for(const band of ['young','middle','old']){
 const look=shared.wrestlerLook(worker,'w',null,W.OfficeMatch,band);
 assert.equal(look.ageBand,band);assert.ok(look.portraitPath,worker.id+' '+band+' missing portrait');assert.ok(fs.existsSync(path.join(root,look.portraitPath)),look.portraitPath+' missing file');paths.add(look.portraitPath);
 // Test renderer wiring for both actual painter branches. Synthetic texture
 // only: human visual review of the real image pixels is still required.
 const pixels=Array(36*40).fill(0x705040);
 look.portraitHead=rig.makePortraitHead(pixels);
 look.rearProfile=rig.portraitRearProfile(pixels,look,null);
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
