'use strict';
// Fast numerical check of the actual ring-animation renderer; no browser
// installation or duplicated animation implementation.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..','assets','js'),context=vm.createContext({window:{},document:{getElementById:()=>({getContext:()=>({})})},console});
for(const name of ["match-graph","match-catalog","graph-narration","technique-registry","technique-backgrounds"])vm.runInContext(fs.readFileSync(path.join(root,name+'.js'),'utf8'),context,{filename:name+'.js'});
vm.runInContext('window.OfficeMatch={GRAPH:window.OfficeMatchGraph.install({}).Graph}',context);
for(const name of ['lab-audio','lab-live','lab-render'])vm.runInContext(fs.readFileSync(path.join(root,name+'.js'),'utf8'),context,{filename:name+'.js'});
const rig=vm.runInContext('window.OfficeRingLabRender(false,e=>{throw e},true)',context);
const a=rig.R(-22,0,0,'guard',1),d=rig.R(22,0,0,'guard',-1),b=rig.R(-20,0,0,'guard',1);
b.angles[1]=a.angles[1]+40;
const clip=()=>({desc:{clip:'guard'},duration:1000,seq:[{t:0,a,d,contact:''},{t:.5,a:b,d,contact:''},{t:1,a:b,d,contact:''}]});
const normal=clip(),live=clip();
rig.handoverStart(live,{a,d,contact:'',strength:1},false);
const near=rig.at(live,.025),old=rig.at(normal,.025);
assert.ok(near.a.angles[1]>old.a.angles[1],'free handover begins moving before old stagger delay');
for(const t of [0,.5,.75,1])assert.deepEqual(rig.at(live,t).a,rig.at(normal,t).a,'authored boundaries and later spans stay unchanged');
for(const t of [.025,.1,.25,.49]){
 const x=rig.at(live,t).a,y=rig.at(normal,t).a;
 for(const k of ['x','y','z','rot','face'])assert.equal(x[k],y[k],'root trajectory unchanged');
 assert.ok(x.angles[1]>=a.angles[1]&&x.angles[1]<=b.angles[1],'handover stays inside authored angle range');
}
for(const protect of ['impact','grip','blocked','official','airborne','facing']){
 const x=clip(),y=clip();
 // Each variant owns its keys/poses so it cannot contaminate other cases.
 for(const c of [x,y]){
  c.seq=c.seq.map(k=>({...k,a:{...k.a,angles:[...k.a.angles]},d:{...k.d,angles:[...k.d.angles]}}));
  if(protect==='impact')c.impacts=[{t:.5,power:.8,kind:'strike',victim:'d'}];
  if(protect==='grip')c.seq[1].contact='wrist';
  if(protect==='blocked')c.to={blockOf:'strike'};
  if(protect==='official')c.officiating=true;
  if(protect==='airborne')c.seq[1].a.z=9;
  if(protect==='facing')c.seq[1].a.face=-1;
 }
 y.liveHandover=true;
 assert.deepEqual(rig.at(y,.1).a,rig.at(x,.1).a,'protected span: '+protect);
}
const result=rig.audit();
assert.equal(result.invalid,0,'non-finite authored or solved poses');
assert.equal(result.missing.length,0,'unmapped nodes');
assert.equal(result.covered,result.edges,'unmapped graph edges');
assert.ok(result.nodes>900&&result.edges>6000,'actual complete graph');
console.log('PASS ring animation: '+result.nodes+' nodes, '+result.edges+' edges; '+result.contactReview+' / '+result.contactSamples+' contact samples exceed 2px (diagnostic, not a release gate).');
