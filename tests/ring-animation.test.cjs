'use strict';
// Fast numerical check of the actual ring-animation renderer; no browser
// installation or duplicated animation implementation.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..','assets','js'),context=vm.createContext({window:{},document:{getElementById:()=>({getContext:()=>({})})},console});
for(const name of ["match-graph","match-catalog","graph-narration","technique-registry","technique-backgrounds"])vm.runInContext(fs.readFileSync(path.join(root,name+'.js'),'utf8'),context,{filename:name+'.js'});
vm.runInContext('window.OfficeMatch={GRAPH:window.OfficeMatchGraph.install({}).Graph}',context);
for(const name of ['lab-audio','lab-live','lab-render'])vm.runInContext(fs.readFileSync(path.join(root,name+'.js'),'utf8'),context,{filename:name+'.js'});
const rig=vm.runInContext('window.OfficeRingLabRender(false,e=>{throw e},true)',context);
// Rear hair must retain verified identity and reject background-only samples.
{
 const profile=(hair,confidence='high',maskSupported=true)=>({hair,confidence,maskSupported});
 const verified={hair:'#d1a45c',hairStyle:'swept',verifiedHairColor:true,authoredHairStyle:true};
 assert.equal(rig.portraitRearProfile(null,verified,profile('#302634','medium')),null,'weak dark sample cannot replace verified blonde');
 assert.equal(rig.portraitRearProfile(null,verified,profile('#302634')),null,'contradictory high-confidence swatch cannot replace blonde');
 assert.equal(rig.portraitRearProfile(null,verified,profile('#c79d65')).hair,'#c79d65','compatible age portrait shading is retained');
 const dark={hair:'#161925',hairStyle:'long',verifiedHairColor:true,authoredHairStyle:true};
 assert.equal(rig.portraitRearProfile(null,dark,profile('#c79d65')),null,'warm skin cannot replace verified dark hair');
 const dyed={hair:'#29347c',hairStyle:'long',verifiedHairColor:true,authoredHairStyle:true};
 assert.equal(rig.portraitRearProfile(null,dyed,profile('#303040','medium')),null,'weak neutral sample cannot erase dyed identity');
 assert.equal(rig.portraitRearProfile(null,{...dyed,explicitHairColor:true},profile('#29347d')),null,'explicit colour wins');
 const unknown={hair:'#40332d',hairStyle:'crop'};
 assert.equal(rig.portraitRearProfile(null,unknown,profile('#bc9257','medium',false)),null,'unmasked weak sample is rejected');
 assert.equal(rig.portraitRearProfile(null,unknown,profile('#bc9257','medium')).hair,'#bc9257','masked portrait can replace generic fallback');
 assert.equal(rig.portraitRearProfile(null,{...verified,hairStyle:'bald'},profile('#c79d65')).style,'bald','authored baldness wins');
 assert.equal(rig.portraitRearProfile(null,unknown,{style:'bald'}).style,'bald','portrait baldness is retained for unknown style');
 vm.runInContext(fs.readFileSync(path.join(root,'ring-portrait-sample.js'),'utf8'),context);
 const sampler=context.window.OfficeRingPortraitSample;
 const data=new Uint8ClampedArray(72*90*4);
 for(let y=0;y<90;y++)for(let x=0;x<72;x++){
  const rgb=x>=23&&x<49&&y>=4&&y<31?[180,130,55]:[12,16,22];
  data.set([...rgb,255],(y*72+x)*4);
 }
 const skin='#bd846c',masked=Array(36*40).fill(-1);
 assert.ok(sampler.samplePortraitHair(data,skin)?.hair,'unmasked false foreground can produce a swatch');
 assert.equal(sampler.samplePortraitHair(data,skin,masked),null,'excluded backdrop cannot become hair');
 for(let y=0;y<16;y++)for(let x=11;x<25;x++)masked[y*36+x]=0xb48237;
 const sampled=sampler.samplePortraitHair(data,skin,masked);
 assert.equal(sampled?.hair,'#b48237','visible hair is sampled from the same portrait');
 assert.equal(sampled?.maskSupported,true);
}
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
// Two-handed clinches should acquire the support hand continuously,
// with no 85% strength snap or stretched bones. Use an explicit
// reachable pose supported by both feet, independent of graph mapping.
const pt=(x,y)=>({x,y});
const gripActor=()=>({r:{z:0},ground:pt(5,30),hip:pt(5,11),shoulder:pt(5,0),head:pt(5,-8),
 arms:[[pt(0,0),pt(0,8),pt(0,15)],[pt(10,0),pt(10,8),pt(10,15)]],
 legs:[[pt(2,11),pt(2,19),pt(2,27)],[pt(8,11),pt(8,19),pt(8,27)]]});
const gap=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const gripVictim={shoulder:pt(3,0)};
function clinch(weight,type='upper-body',victim=gripVictim){
 const actor=gripActor();
 rig.contactSolve(actor,victim,type,'',weight);
 for(const arm of actor.arms){assert.ok(Math.abs(gap(arm[0],arm[1])-8)<1e-7);assert.ok(Math.abs(gap(arm[1],arm[2])-7)<1e-7);}
 assert.deepEqual(actor.legs,gripActor().legs);
 return actor;
}
const target=pt(7,2),initial=clinch(.35).arms[1][2],mid=clinch(.65).arms[1][2],full=clinch(1).arms[1][2];
assert.ok(gap(mid,target)<gap(initial,target),'support hand engages progressively');
assert.ok(gap(full,target)<gap(mid,target),'full grip improves contact');
assert.ok(gap(clinch(.8499).arms[1][2],clinch(.8501).arms[1][2])<.05,'no threshold snap');
assert.deepEqual(clinch(1,'upper-body',{shoulder:pt(-20,0)}).arms[1],gripActor().arms[1],'unreachable supporting hand remains authored');
assert.deepEqual(clinch(1,'head',{head:pt(3,0)}).arms[1],gripActor().arms[1],'single-hand hold remains unchanged');
// Exercise the actual presentation path sampler, including a right-angle
// turn. Route and duration stay fixed; travel drives the footstep phase.
const locomotion=context.window.OfficeRingLabLocomotion;
const route={path:[[0,0],[10,0],[10,10]],lengths:[10,10],screenLengths:[10,10],distance:20,face:1};
route.turns=locomotion.sharpTurns(route.path,route.lengths);
assert.equal(route.turns[1],true);
const sample=k=>locomotion.sampleWalkPath(route,k);
assert.equal(sample(0).travel,0);
assert.equal(sample(.5).x,10);assert.equal(sample(.5).y,0);
assert.equal(sample(.5).turnDistance,0);
assert.equal(sample(1).x,10);assert.equal(sample(1).y,10);assert.equal(sample(1).travel,20);
assert.ok(10-sample(.499).x<.001&&sample(.501).y<.001,'slow into and out of sharp turn');
let lastTravel=-1;
for(let i=0;i<=100;i++){const p=sample(i/100);assert.ok(p.travel>=lastTravel&&p.travel<=20);assert.ok(p.x===10||p.y===0);lastTravel=p.travel;}
const straight={...route,path:[[0,0],[10,0],[20,0]],turns:[false,false,false]};
assert.equal(locomotion.sampleWalkPath(straight,.5).travel,10);
const prior=locomotion.gaitPhase({pose:'stand',travel:12,gaitOffset:.2});
const continued=locomotion.gaitPhase({pose:'run',travel:0,gaitOffset:prior/(2*Math.PI)});
assert.ok(Math.abs(prior-continued)<1e-9,'walk/run phase carry');
// A heavy landing compresses then recoils, without any change to its
// root, clearance, cue time or endpoints. Sampling is deterministic.
const landed=rig.R(20,0,0,'flat',-1),standing=rig.R(-20,0,0,'guard',1);
function landingClip(cues=true,contact='',z=0){
 const victim={...landed,z,angles:[...landed.angles]};
 return {desc:{clip:'slam'},duration:1000,seq:[0,.25,1].map(t=>({t,a:standing,d:victim,contact})),
 impacts:cues?[{t:.25,owner:'a',victim:'d',kind:'landing',power:.94}]:[]};
}
const landing=landingClip(),quiet=landingClip(false);
const landingDelta=(t,i)=>rig.at(landing,t).d.angles[i]-rig.at(quiet,t).d.angles[i];
assert.ok(landingDelta(.34,6)>5,'legs compress after landing');
assert.ok(landingDelta(.54,6)<-1,'smaller counter-recoil before settling');
assert.ok(Math.abs(landingDelta(.54,6))<landingDelta(.34,6)*.4);
assert.equal(landingDelta(.25,6),0,'impact key not shifted by spring');
assert.equal(landingDelta(.27,1),0,'shoulders lag the compression');
assert.ok(landingDelta(.37,1)<-1,'shoulders follow through');
for(const t of [0,.25,.34,.54,.63,1]){
 const p=rig.at(landing,t).d,q=rig.at(quiet,t).d;
 for(const k of ['x','y','z','rot','face'])assert.equal(p[k],q[k],'landing roots fixed');
}
for(const t of [0,.25,.64,1])assert.deepEqual(rig.at(landing,t).d,rig.at(quiet,t).d,'spring starts and ends at rest');
const heldLanding=landingClip(true,'body'),heldQuiet=landingClip(false,'body');
assert.deepEqual(rig.at(heldLanding,.34).d,rig.at(heldQuiet,.34).d,'locked grip protected');
assert.deepEqual(rig.at(landingClip(true,'',8),.34).d,rig.at(landingClip(false,'',8),.34).d,'airborne pose protected');
const savedLanding=rig.at(landing,.34);rig.at(landing,.54);assert.deepEqual(rig.at(landing,.34),savedLanding,'deterministic seek');
// Retarget the same choreography to different stature without stretching
// bones in the contact solver or changing the authored support plane.
const shortPose={...standing,stature:.9},tallPose={...standing,stature:1.12};
const shortRig=rig.skeleton(shortPose),tallRig=rig.skeleton(tallPose);
assert.ok(gap(tallRig.hip,tallRig.head)>gap(shortRig.hip,shortRig.head));
assert.deepEqual(shortRig.ground,tallRig.ground);
function boneCheck(sk,size){
 for(const arm of sk.arms){assert.ok(Math.abs(gap(arm[0],arm[1])-8*size)<1e-7);assert.ok(Math.abs(gap(arm[1],arm[2])-7*size)<1e-7);}
 for(const leg of sk.legs){assert.ok(Math.abs(gap(leg[0],leg[1])-8*size)<1e-7);assert.ok(Math.abs(gap(leg[1],leg[2])-8*size)<1e-7);}
}
boneCheck(shortRig,.9);boneCheck(tallRig,1.12);
const retarget=clip();retarget.statures={a:.9,d:1.12};
for(const t of [0,.1,.25,.5,.75,1]){
 const frame=rig.at(retarget,t);
 assert.equal(frame.a.stature,.9);assert.equal(frame.d.stature,1.12);
 for(const contact of ['', 'upper-body','wrist','leg','strike']){
  const out=rig.resolveFrame({...frame,contact,strength:.9},'punch');
  boneCheck(out.a,.9);boneCheck(out.d,1.12);
 }
}
assert.equal(retarget.seq[0].a.stature,undefined,'shared keyframes unchanged');
const presenter=rig.presentationFrame(240,146,'stand',1,0,0,null,1.12);
boneCheck(presenter,1.12);boneCheck(rig.bridgePose(shortRig.r,presenter.r,.5),1.12);
// Camera composition follows the action, but all protected actors
// stay within the viewport even when the predictive focus is extreme.
const cameraTools=context.window.OfficeRingLabShared;
const subjects={a:rig.skeleton({...standing,x:42}),d:rig.skeleton({...standing,x:72})};
const future={a:rig.skeleton({...standing,x:110}),d:rig.skeleton({...standing,x:140})};
const here=cameraTools.broadcastFocus(subjects),ahead=cameraTools.broadcastFocus(subjects,future);
assert.ok(ahead.x>here.x&&ahead.x-here.x<=18,'bounded lead room');
const boxes=[cameraTools.broadcastBounds(subjects.a),cameraTools.broadcastBounds(subjects.d)];
const centre=cameraTools.broadcastCamera(boxes),tracking=cameraTools.broadcastCamera(boxes,0,null,16,480,272,ahead);
assert.ok(tracking.x<centre.x,'camera follows action to the right');
const fits=(cam,boxes)=>{for(const box of boxes){assert.ok(box.left*cam.zoom+cam.x>=-1e-7);assert.ok(box.right*cam.zoom+cam.x<=480+1e-7);assert.ok(box.top*cam.zoom+cam.y>=-1e-7);assert.ok(box.bottom*cam.zoom+cam.y<=272+1e-7);}};
fits(tracking,boxes);
fits(cameraTools.broadcastCamera(boxes,1,tracking,16,480,272,{x:-900,y:900}),boxes);
const spread=[{left:20,right:460,top:20,bottom:250}];
const pullback=cameraTools.broadcastCamera(spread,0,tracking,16,480,272,ahead);
assert.ok(pullback.zoom<tracking.zoom);fits(pullback,spread);
const approach=cameraTools.broadcastCamera(boxes,0,{zoom:1,x:0,y:0},16,480,272,ahead);
assert.ok(approach.zoom>1&&approach.zoom<tracking.zoom);fits(approach,boxes);
// The live presentation path must leave manager stature to the
// existing painter, while seconds retain wrestler skeleton proportions.
for(const stature of [.93,1.08]){
 const look={physique:{stature}};
 const manager=rig.presentationFrame(240,146,'stand',1,0,0,null,cameraTools.presentationStature({manager:true,look}));
 const second=rig.presentationFrame(240,146,'stand',1,0,0,null,cameraTools.presentationStature({manager:false,look}));
 boneCheck(manager,1);boneCheck(second,stature);
 assert.equal(manager.r.stature,undefined);
 assert.equal(second.r.stature,stature);
}
// A hold starts with a definite anatomical hand and retains it even
// when the opponent crosses to the other side. A release allows reselection.
const holdA=rig.R(0,0,0,'guard',1),leftD=rig.R(-14,0,0,'guard',-1),rightD=rig.R(14,0,0,'guard',-1);
const holdKey=(t,d,contact='head',owner='a')=>({t,a:holdA,d,contact,owner});
const heldClip={desc:{clip:'hold'},duration:1000,seq:[holdKey(0,leftD),holdKey(.3,rightD),holdKey(.5,rightD,''),holdKey(.7,rightD),holdKey(1,rightD)]};
const acquired=rig.at(heldClip,0).grip;
assert.equal(acquired.arm,0);
assert.deepEqual(rig.at(heldClip,.3).grip,acquired);
assert.equal(rig.at(heldClip,.5).grip,undefined);
assert.equal(rig.at(heldClip,.8).grip.arm,1,'release permits a different primary hand');
assert.deepEqual(rig.at(heldClip,.1).grip,acquired,'seeking does not change the acquisition');
const carry={desc:{clip:'hold'},duration:1000,seq:[holdKey(0,rightD),holdKey(1,rightD)]};
rig.handoverStart(carry,rig.at(heldClip,.3),false);
assert.deepEqual(rig.at(carry,.7).grip,acquired,'same grip survives handover');
const reverseCarry={desc:{clip:'hold'},duration:1000,seq:[holdKey(0,rightD,'head','d'),{t:1,a:rightD,d:holdA,contact:'head',owner:'d'}]};
rig.handoverStart(reverseCarry,rig.at(heldClip,.3),true);
assert.deepEqual(rig.at(reverseCarry,.7).grip,acquired,'role swap preserves anatomical hand');
const locked=gripActor();
rig.contactSolve(locked,{head:pt(8,0)},'head','',1,{type:'head',arm:0});
assert.ok(gap(locked.arms[0][2],pt(8,0))<1e-7);
assert.deepEqual(locked.arms[1],gripActor().arms[1],'solver does not switch to nearer arm');
const wrist={desc:{clip:'wrist'},duration:1000,seq:[holdKey(0,leftD,'wrist'),holdKey(1,rightD,'wrist')]};
assert.deepEqual(rig.at(wrist,1).grip,rig.at(wrist,0).grip,'target wrist stays selected');
// Broad wrestlers require more free-standing clearance than lean ones.
const overlapA=rig.R(-2,0,0,'guard',1),overlapD=rig.R(2,0,0,'guard',-1);
function separation(widthA,widthD,contact=''){
 const frame={a:{...overlapA,bodyWidth:widthA},d:{...overlapD,bodyWidth:widthD},contact,strength:1};
 return rig.resolveFrame(frame,'guard');
}
const leanPair=separation(8,8),standardPair=separation(12,12),heavyPair=separation(20,20);
const clearance=out=>Math.abs(out.a.hip.x-out.d.hip.x);
assert.ok(clearance(leanPair)<clearance(standardPair));
assert.ok(clearance(heavyPair)>clearance(standardPair));
assert.ok(Math.abs(clearance(standardPair)-12)<1e-7);
assert.ok(clearance(heavyPair)<=17+1e-7);
assert.equal(heavyPair.a.r.z,overlapA.z);assert.equal(heavyPair.d.r.z,overlapD.z);
const profileClip=clip();profileClip.bodyWidths={a:20,d:8};
const profileFrame=rig.at(profileClip,.5);
assert.equal(profileFrame.a.bodyWidth,20);assert.equal(profileFrame.d.bodyWidth,8);
assert.equal(profileClip.seq[0].a.bodyWidth,undefined);
const downFrame={a:{...landed,x:0,bodyWidth:20},d:{...landed,x:1,bodyWidth:20},contact:''};
const downPair=rig.resolveFrame(downFrame,'guard');
assert.equal(downPair.a.r.x,0);assert.equal(downPair.d.r.x,1,'mat poses do not separate');
const airborneFrame={a:{...overlapA,z:8,bodyWidth:20},d:{...overlapD,z:8,bodyWidth:20},contact:''};
const airbornePair=rig.resolveFrame(airborneFrame,'guard');
assert.equal(airbornePair.a.r.x,overlapA.x);assert.equal(airbornePair.d.r.x,overlapD.x);
const closeGrip=separation(20,20,'body');
assert.ok(closeGrip.residual<=2,'heavyweight body grip remains reachable');
// Predictive samples are reused in a 60ms authored-time bucket;
 // current coverage is still checked even with a stale prediction.
const predictionCache={},predictionClip={duration:1000};let samples=0;
const sampler=p=>({p,n:++samples});
const prediction=(anim,p)=>cameraTools.broadcastPrediction(predictionCache,anim,p,sampler);
assert.equal(prediction(predictionClip,0),prediction(predictionClip,.03));
assert.equal(samples,1);
assert.notEqual(prediction(predictionClip,.06).n,1);
assert.equal(samples,2);
prediction({duration:1000},.06);assert.equal(samples,3,'new clip invalidates prediction');
prediction(predictionClip,.95);assert.equal(samples,4,'seek invalidates prediction');
assert.equal(prediction(predictionClip,1),prediction(predictionClip,.95));
const frozen=cameraTools.broadcastCamera(boxes,0,tracking,0,480,272,null);
assert.deepEqual(frozen,tracking,'pause retains exact camera transform');
const stepped=cameraTools.broadcastCamera(spread,0,tracking,0,480,272,null);
fits(stepped,spread);assert.ok(stepped.zoom<tracking.zoom,'manual step preserves coverage');
assert.deepEqual(cameraTools.broadcastCamera(boxes,0,frozen,0,480,272,null),frozen,'repeat pause is stable');
// Keep the existing full graph diagnostic, now split by real held
// contact versus intentional acquisition/release gaps.
const result=rig.audit();
assert.equal(Object.values(result.contactBreakdown).reduce((sum,q)=>sum+q.samples,0),result.contactSamples);
assert.equal(Object.values(result.contactBreakdown).reduce((sum,q)=>sum+q.review,0),result.contactReview);
console.log('Contact breakdown: '+JSON.stringify(result.contactBreakdown));
console.log('MA11 engaged review: '+JSON.stringify(result.engagedReview));
console.log('MA11 transition review: '+JSON.stringify(result.transitionReview));
console.log('MA11 exact motion groups: '+JSON.stringify(result.duplicateMotion));
assert.equal(result.invalid,0,'non-finite authored or solved poses');
assert.equal(result.missing.length,0,'unmapped nodes');
assert.equal(result.covered,result.edges,'unmapped graph edges');
assert.ok(result.nodes>900&&result.edges>6000,'actual complete graph');
console.log('PASS ring animation: '+result.nodes+' nodes, '+result.edges+' edges; '+result.contactReview+' / '+result.contactSamples+' contact samples exceed 2px (diagnostic, not a release gate).');
for(const kind of ['leveragePin','leverageHold','footBreak'])for(const face of [1,-1])for(const size of [.9,1,1.12]){
 const a=rig.R(-20*face,3,0,'guard',face),d=rig.R(20*face,4,0,'flat',-face);
 const seq=[{t:0,a,d,contact:''},...rig.pinFrames(a,d,kind)],anim={seq,desc:{clip:'officialPin'},ropeContact:kind,statures:{a:size,d:size}};
 for(const t of [.52,.77,1]){
 const f=rig.at(anim,t),s=rig.resolveFrame(f,'officialPin'),single=kind==='footBreak',body=single?s.d:s.a,target=11+151*.45-(single?5:13);
 for(const leg of single?[body.legs[1]]:body.legs)assert.ok(Math.abs(leg[2].y-target)<.01,JSON.stringify({t,kind,size,face,actual:leg[2].y,target}));
 }
}
// Strike blocks and reversals show the strike that was attempted rather
// than one shared punch: kicks are caught by the leg, arms by the wrist.
{
 const ACT=vm.runInContext('window.OfficeMatch.GRAPH.A',context),seen=new Set();
 const frames=id=>rig.build(null,ACT[id]).seq.slice(1,-1);
 for(const id of Object.keys(ACT).filter(id=>/^st_.*_(blk|rev)$/.test(id)))seen.add(JSON.stringify(frames(id).map(f=>[f.a.angles,f.contact,f.stage])));
 assert.ok(seen.size>=12,'strike defences vary by attempted strike: '+seen.size);
 assert.equal(frames('st_superkick_blk').find(k=>/Intercept and block/.test(k.stage))?.contact,'leg','blocked kick is caught by the leg');
 assert.equal(frames('st_chop_blk').find(k=>/Intercept and block/.test(k.stage))?.contact,'wrist','blocked chop is caught by the arm');
 const returned=frames('st_headbutt_rev').filter(f=>f.contact==='strike');
 assert.equal(returned.length,1,'headbutt reversal has exactly one landed counter');
 assert.equal(returned[0].owner,'d','headbutt reversal belongs to the defender');
 assert.equal(returned[0].contactClip,'forearm','headbutt reversal answers with the canonical narrated forearm');
}
// Suplex, power and neck defences open on the attempted move's own setup.
{
 const ACT=vm.runInContext('window.OfficeMatch.GRAPH.A',context);
 for(const fam of ['sx','pw','nk']){
  const seen=new Set();
  for(const id of Object.keys(ACT).filter(id=>id.startsWith(fam+'_')&&/_(blk|rev)$/.test(id))){const f=rig.build(null,ACT[id]).seq[1];seen.add(JSON.stringify([f.a,f.d,f.contact]));};
  assert.ok(seen.size>=10,fam+' defences vary by attempted move: '+seen.size);
 }
 assert.match(rig.build(null,ACT.sx_german_blk).seq[1].stage,/german suplex/,'stage names the attempted move');
}
// Submission reversals start locked in the attempted hold.
{
 const ACT=vm.runInContext('window.OfficeMatch.GRAPH.A',context),seen=new Set();
 for(const id of Object.keys(ACT).filter(id=>/^sm_.*_rev$/.test(id))){const f=rig.build(null,ACT[id]).seq[1];seen.add(JSON.stringify([f.a,f.d,f.contact]));}
 assert.ok(seen.size>=20,'submission reversals vary by hold: '+seen.size);
 assert.match(rig.build(null,ACT.sm_sharpshooter_rev).seq[1].stage,/^Caught in sharpshooter/i);
}
// Corner, running, lucha, ground, chain, sprawl, pin, comeback and heel defences open on the attempted move's own setup.
{
 const ACT=vm.runInContext('window.OfficeMatch.GRAPH.A',context);
 for(const [fam,min] of [['cn',8],['rn',10],['lc',7],['gd',14],['ch',12],['pn',8],['fr',10],['hl',10]]){
  const seen=new Set();
  for(const id of Object.keys(ACT).filter(id=>id.startsWith(fam+'_')&&/_(blk|rev)$/.test(id))){const f=rig.build(null,ACT[id]).seq[1];seen.add(JSON.stringify([f.a,f.d,f.contact]));}
  assert.ok(seen.size>=min,fam+' defences vary by attempted move: '+seen.size);
 }
 assert.match(rig.build(null,ACT.rn_spear_rev).seq[1].stage,/^Attempt spear/);
 assert.match(rig.build(null,ACT.lc_tornillo_blk).seq[1].stage,/^Attempt tornillo/);
 assert.match(rig.build(null,ACT.pn_schoolboy_rev).seq[1].stage,/^Attempt schoolboy/);
 assert.match(rig.build(null,ACT.hl_hair_pull_rev).seq[1].stage,/^Attempt hair pull/);
 // Setups out at the ropes, apron or floor keep the shared in-ring opening.
 assert.doesNotMatch(rig.build(null,ACT.hl_distraction_apron_rev).seq[1].stage,/^Attempt/);
}
// Dive defences vary the run-up and plant by dive; outside setups name the move.
{
 const ACT=vm.runInContext('window.OfficeMatch.GRAPH.A',context);
 for(const k of [1,2]){
  const seen=new Set();
  for(const id of Object.keys(ACT).filter(id=>/^dv_.*_(blk|rev)$/.test(id))){const f=rig.build(null,ACT[id]).seq[k];seen.add(JSON.stringify([f.a,f.d]));}
  assert.ok(seen.size>=7,'dive defence frame '+k+' varies by dive: '+seen.size);
 }
 assert.match(rig.build(null,ACT.dv_plancha_rev).seq[2].stage,/^Plant for plancha/);
 assert.match(rig.build(null,ACT.os_steps_rev).seq[2].stage,/^Prepare whip into the ring steps/);
}
// A live handover from far away (ropes, floor) gets time to cover the
// distance rather than gliding into the next move's first key.
{
 const ACT=vm.runInContext('window.OfficeMatch.GRAPH.A',context);
 for(const [from,to] of [['rp_skin_cat','clothesline'],['floor_brawl','os_steps_rev']]){
  const prev=JSON.parse(JSON.stringify(rig.build(null,ACT[from]).seq.at(-1))),b=rig.build(ACT[from],ACT[to]),base=b.duration;
  rig.handoverStart(b,prev,!!ACT[from].reverse);
  const s0=b.seq[0],s1=b.seq[1],dist=Math.max(...['a','d'].map(k=>Math.hypot(s0[k].x-s1[k].x,s0[k].y-s1[k].y)));
  assert.ok(b.duration>base,from+' -> '+to+' handover stretched');
  assert.ok(dist/((s1.t-s0.t)*b.duration)<=.36,from+' -> '+to+' opening span speed '+dist);
 }
}
// A facing change turns through a narrow profile rather than mirroring in
// one frame: the body is narrowest at the switch and full width either side.
{
 const ACT=vm.runInContext('window.OfficeMatch.GRAPH.A',context);
 const b=rig.build(null,ACT.shove_ropes),i=b.seq.findIndex((f,j)=>j&&f.a.face!==b.seq[j-1].a.face);
 assert.ok(i>0,'shove_ropes has a facing change');
 const t0=b.seq[i-1].t,t1=b.seq[i].t,width=u=>{const sk=rig.skeleton(rig.at(b,t0+(t1-t0)*u).a),xs=[sk.hip,sk.shoulder,sk.head,...sk.arms.flat(),...sk.legs.flat()].map(p=>p.x);return Math.max(...xs)-Math.min(...xs);};
 assert.ok(width(.5)<width(0)*.5&&width(.5)<width(1)*.5,'turn narrows the body at the facing switch');
 assert.ok(width(.25)>width(0)*.8,'turn is brief, not the whole span');
}
// The core suplexes read as different moves: no two average under 6 degrees
// apart (pose angles, spacing, height and rotation sampled through the clip).
{
 const ACT=vm.runInContext('window.OfficeMatch.GRAPH.A',context);
 const ids=['snap_suplex','sx_vertical','sx_delayed','sx_fisherman','sx_german','sx_german_release','sx_brainbuster'];
 const vec=id=>{const b=rig.build(null,ACT[id]),v=[];for(let k=1;k<=8;k++){const f=rig.at(b,k/8);v.push(...f.a.angles,...f.d.angles,f.d.x-f.a.x,(f.a.z||0)*2,(f.d.z||0)*2,f.a.rot,f.d.rot);}return v;};
 const V=ids.map(vec);
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){let s=0;for(let k=0;k<V[i].length;k++)s+=Math.abs(V[i][k]-V[j][k]);assert.ok(s/V[i].length>=6,ids[i]+' and '+ids[j]+' look alike: '+(s/V[i].length).toFixed(1));}
}
// Standing strikes that used to share one clip now differ.
{
 const ACT=vm.runInContext('window.OfficeMatch.GRAPH.A',context);
 const vec=id=>{const b=rig.build(null,ACT[id]),v=[];for(let k=1;k<=8;k++){const f=rig.at(b,k/8);v.push(...f.a.angles,...f.d.angles,f.d.x-f.a.x,(f.a.z||0)*2,(f.d.z||0)*2,f.a.rot,f.d.rot);}return v;};
 const apart=(x,y)=>{const a=vec(x),b=vec(y);let s=0;for(let k=0;k<a.length;k++)s+=Math.abs(a[k]-b[k]);return s/a.length;};
 for(const [x,y,min=6] of [['st_leg_kick','st_side_kick',4],['st_side_kick','st_body_kick',4],['short_arm_lariat','st_ripcord',4],['rolling_elbow','st_rolling_koppu',4],['st_spinning_backfist','st_discus',6],['st_forearm','stiff_forearm'],['st_forearm','st_elbow_smash'],['stiff_forearm','st_elbow_smash'],['st_superkick','st_big_boot'],['st_roundhouse','st_spin_kick'],['st_mongolian','st_double_chop'],['st_chop','st_gut_punch']])
  assert.ok(apart(x,y)>=min,x+' and '+y+' look alike: '+apart(x,y).toFixed(1));
}

// MA3: named moves gain individual anticipation and selling without
// changing the underlying contact or adding a fake impact.
{
 const ACT=vm.runInContext('window.OfficeMatch.GRAPH.A',context);
 const make=()=>{const b=rig.build(null,ACT.pw_powerbomb);b.impacts=rig.impactCues(b,ACT.pw_powerbomb,{});return b;};
 const plain=make(),a=make(),b=make(),before=JSON.stringify(plain.seq),cues=plain.impacts.map(c=>({...c}));
 rig.finisherChoreo(a,{id:'rex'});rig.finisherChoreo(b,{id:'nikita'});
 assert.ok(a.duration>plain.duration&&b.duration>plain.duration);
 assert.notEqual(JSON.stringify(a.seq),JSON.stringify(b.seq),'individual powerbomb presentation');
 assert.equal(JSON.stringify(plain.seq),before,'ordinary clip unchanged');
 assert.equal(a.impacts.length,cues.length,'no invented impact');
 for(let i=0;i<cues.length;i++){assert.equal(a.impacts[i].kind,cues[i].kind);assert.equal(a.impacts[i].victim,cues[i].victim);assert.ok(a.impacts[i].power>=cues[i].power);}
 for(const k of plain.seq)assert.ok(a.seq.some(q=>q.stage===k.stage&&JSON.stringify(q.a)===JSON.stringify(k.a)&&JSON.stringify(q.d)===JSON.stringify(k.d)&&q.contact===k.contact),'authored key preserved '+k.stage);
 assert.ok(a.seq.every((k,i)=>!i||k.t>a.seq[i-1].t),'strictly ordered keys');assert.equal(a.seq.at(-1).t,1);
 const aerial=rig.build(null,ACT.ar_moonsault);aerial.impacts=rig.impactCues(aerial,ACT.ar_moonsault,{});rig.finisherChoreo(aerial,{id:'lyra'});
 for(const t of [0,.2,.4,.6,.8,1]){const f=rig.at(aerial,t);assert.ok([f.a,f.d].every(p=>[p.x,p.y,p.z,p.rot,...p.angles].every(Number.isFinite)));}
 const sub=rig.build(null,ACT.sm_crossface),hold=sub.seq.slice(1).filter(f=>f.contact&&f.t<1).at(-1);assert.ok(hold);
 const terminal={desc:sub.desc,seq:sub.seq.filter(f=>f.t<=hold.t).map(f=>({...f,t:f.t/hold.t})),duration:1500,terminalSubmission:true};
 rig.finisherChoreo(terminal,{id:'silas'},{submission:true});assert.equal(terminal.seq.at(-1).contact,hold.contact);assert.equal(terminal.impacts.length,0);assert.equal(terminal.seq.at(-1).t,1);
}

// MA4: ownership, landed-result gating and the three presentation tiers.
{
 const A=vm.runInContext('window.OfficeMatch.GRAPH.A',context),n=A.pw_powerbomb,e={id:n.id,preControl:'w'},w={id:'rex'},profile={signature:[n.id]};
 const make=()=>{const a=rig.build(null,n);a.impacts=rig.impactCues(a,n,e);return a;};
 const ordinary=make(),signature=make(),finish=make(),before=JSON.stringify(ordinary.seq),end=JSON.stringify(ordinary.seq.at(-1));
 rig.signatureChoreo(signature,w,profile,n,e);rig.finisherChoreo(finish,w);
 assert.ok(signature.signatureBeat&&!signature.finisherBeat);assert.ok(signature.duration>ordinary.duration&&signature.duration<finish.duration);
 assert.equal(JSON.stringify(signature.seq.at(-1).a),JSON.stringify(ordinary.seq.at(-1).a));assert.equal(JSON.stringify(signature.seq.at(-1).d),JSON.stringify(ordinary.seq.at(-1).d));
 assert.equal(signature.seq.at(-1).contact,ordinary.seq.at(-1).contact);assert.equal(signature.impacts.length,ordinary.impacts.length);
 const noOwnership=make(),failed=make();rig.signatureChoreo(noOwnership,{id:'lyra'},{signature:['ar_moonsault']},n,e);rig.signatureChoreo(failed,w,profile,n,{...e,grappleResolution:'blocked'});
 assert.equal(JSON.stringify(noOwnership.seq),before);assert.equal(JSON.stringify(failed.seq),before);assert.ok(!noOwnership.signatureBeat&&!failed.signatureBeat);
 assert.equal(rig.signatureRank(w,profile,{...n,reverse:true},e),-1);
 assert.ok(signature.seq.every((k,i)=>!i||k.t>signature.seq[i-1].t));
 for(const t of [0,.2,.4,.6,.8,1]){const q=rig.at(signature,t);assert.ok([q.a,q.d].every(p=>[p.x,p.y,p.z,p.rot,...p.angles].every(Number.isFinite)));}
}

// MA5: broadcast effects use only existing collision cues and share one
// timeline. Ordinary light blows and unsuccessful strikes stay quiet.
{
 const c={t:.4,owner:'a',victim:'d',kind:'landing',power:.94};
 const strike={...c,kind:'strike',power:.72};
 assert.equal(rig.majorImpactProfile({...strike,power:.36}),null);
 assert.equal(rig.majorImpactProfile(strike,'ordinary',true),null);
 const heavy=rig.majorImpactProfile(c),fin=rig.majorImpactProfile(c,'finisher');
 assert.ok(heavy.holdMs>rig.majorImpactProfile(strike).holdMs);
 assert.ok(fin.camera>heavy.camera&&fin.sellScale>heavy.sellScale&&fin.crowdMs>heavy.crowdMs);
 const a=landingClip(),before=JSON.stringify(a.seq),n=a.impacts.length;
 rig.prepareMajorImpacts(a);assert.equal(a.impacts.length,n);assert.equal(JSON.stringify(a.seq),before);
 const on=rig.cuePlaybackTime(a,a.impacts[0].t);
 assert.ok(rig.impactBroadcast(a,on-.08).crowd?.kind==='tension');
 assert.equal(rig.impactBroadcast(a,on+.025).crowd.kind,'impact');
 assert.ok(rig.impactBroadcast(a,on+.025).shake.some(x=>x!==0));
 const reduced=rig.impactBroadcast(a,on+.025,true);assert.equal(reduced.focus,0);assert.ok(reduced.shake.every(x=>x===0));
 assert.ok(Math.abs(rig.hitStopTime(a,1)-1)<1e-9);
 for(const t of [0,.25,.34,.54,1]){const p=rig.at(a,t).d,q=rig.at(landingClip(false),t).d;for(const k of ['x','y','z','rot','face'])assert.equal(p[k],q[k]);}
 const none=landingClip(false);rig.prepareMajorImpacts(none);assert.equal(none.impacts.length,0);assert.equal(rig.impactBroadcast(none,.5).crowd,null);
}

// MA6: strike follow-through and running knee mechanics preserve the
// actual collision key and never add an extra hit to a single attack.
{
 const A=vm.runInContext('window.OfficeMatch.GRAPH.A',context),ids=['st_palm','st_throat_thrust','st_mongolian','st_ripcord','st_open_slap','st_double_chop','st_superkick','st_big_boot','st_roundhouse','st_spin_kick','st_leg_kick','st_body_kick','st_axe_kick','rn_knee','rn_elbow','rn_lariat','rn_bicycle_knee'];
 for(const id of ids){const a=rig.build(null,A[id]);assert.ok(a.seq.some(k=>k.contact==='strike'),id+' collision');assert.equal(a.seq.filter(k=>k.contact==='strike').length,1,id+' no invented strike');assert.ok(a.seq.every((k,i)=>!i||k.t>a.seq[i-1].t),id+' ordered phases');for(const u of [0,.22,.4,.52,.7,.94,1]){const f=rig.at(a,u);assert.ok([f.a,f.d].every(p=>[p.x,p.y,p.z,p.rot,...p.angles].every(Number.isFinite)),id+' finite poses');}}
 const bicycle=rig.build(null,A.rn_bicycle_knee);assert.ok(bicycle.seq.some(k=>/Switch the leading knee/.test(k.stage)));assert.ok(bicycle.seq.some(k=>/Land on one knee after bicycle/.test(k.stage)));
 const kick=rig.build(null,A.st_superkick);assert.ok(kick.seq.some(k=>/Retract the striking boot/.test(k.stage)));
}

// MA7: the powerbomb stands after impact; the sit-out version actually
// sits. Selected compact throws gain transfer keys without extra hits.
{
 const A=vm.runInContext('window.OfficeMatch.GRAPH.A',context),bomb=rig.build(null,A.pw_powerbomb),sit=rig.build(null,A.pw_sitout);
 const b=bomb.seq.find(k=>k.stage==='Powerbomb landing'),q=sit.seq.find(k=>/Sit out between legs/.test(k.stage));
 assert.ok(b&&q);assert.notDeepEqual(b.a.angles,q.a.angles);assert.equal(b.d.z,0);
 for(const id of ['sx_belly_back','sx_dragon','sx_tiger','sx_falcon_arrow','sx_exploder','sx_overhead','pw_body_slam','pw_sidewalk','pw_uranage','pw_alabama','nk_implant']){
  const a=rig.build(null,A[id]);assert.ok(a.seq.length>=7,id+' intermediate transfer keys');assert.ok(a.seq.every((k,i)=>!i||k.t>a.seq[i-1].t),id+' ordered keys');
  for(const u of [0,.24,.4,.52,.66,.81,1]){const f=rig.at(a,u);assert.ok([f.a,f.d].every(p=>[p.x,p.y,p.z,p.rot,...p.angles].every(Number.isFinite)),id+' finite poses');}
 }
}

// MA8: expanded rotating flights have a release phase without changing
// collision count, support keys or the defender's recorded destination.
{
 const A=vm.runInContext('window.OfficeMatch.GRAPH.A',context);
 for(const id of ['ar_frog','ar_moonsault','ar_shooting_star','ar_swanton','ar_450','sb_moonsault','sb_dropkick','dv_suicide','dv_plancha','dv_asai','dv_cannonball']){
  const a=rig.build(null,A[id]);assert.ok(a.seq.every((k,i)=>!i||k.t>a.seq[i-1].t),id+' ordered flight keys');
  assert.ok(a.seq.some(k=>k.a.z>8),id+' real airborne phase');
  const cues=rig.impactCues(a,A[id],{});assert.ok(cues.some(c=>c.kind==='landing'&&c.victim==='d'),id+' landed recipient cue');
  for(const u of [0,.29,.43,.56,.65,.73,.84,.9,1]){const f=rig.at(a,u);assert.ok([f.a,f.d].every(p=>[p.x,p.y,p.z,p.rot,...p.angles].every(Number.isFinite)),id+' finite flight');}
 }
 const moon=rig.build(null,A.ar_moonsault);assert.ok(moon.seq.some(k=>k.stage==='Open out of rotation before descent'));
 const dive=rig.build(null,A.dv_plancha);assert.ok(dive.seq.some(k=>k.stage==='Push off into flight'));assert.ok(dive.seq.some(k=>k.stage==='Extend toward ringside opponent'));
}

// MA9: resistance stays within the existing anatomical lock; no extra
// attack, changed root position or pressure applied during release.
{
 const A=vm.runInContext('window.OfficeMatch.GRAPH.A',context);
 const held=rig.build(null,A.sm_armbar),k=held.seq.findIndex((q,i)=>i>0&&q.contact==='ground-arm'&&held.seq[i-1].contact===q.contact);
 assert.ok(k>0,'armbar has sustained hold');
 const time=(held.seq[k-1].t+held.seq[k].t)/2,f=rig.at(held,time);
 assert.ok(f.holdResistance?.weight>0,'free-hand resistance');
 assert.notEqual(f.grip.replyArm,f.grip.targetArm,'trapped arm never used as free hand');
 assert.deepEqual(rig.at(held,time),f,'deterministic hold seek');
 assert.ok(!rig.at(held,1).holdResistance,'no resistance added at authored endpoint');
 const abdominal=rig.build(null,A.sm_abdominal_rev);
 assert.ok(abdominal.seq.some(q=>q.stage==='Defender lowers base under stretch'));
 assert.ok(abdominal.seq.some(q=>q.stage==='Hip toss out of stretch'),'preserve narrated hip toss');
 const octopus=rig.build(null,A.sm_octopus_rev),clear=octopus.seq.find(q=>q.stage==='Replant feet and step clear');
 assert.ok(clear&&clear.a.z===0&&clear.d.z===0&&!clear.contact,'octopus standing recovery');
}

// MA10: a prop reacts on the authored impact, not the preceding drive.
{
 const A=vm.runInContext('window.OfficeMatch.GRAPH.A',context);
 const env=(a,t)=>{const f=rig.at(a,t);return rig.environmentFrame(a,f,rig.resolveFrame(f,a.desc.clip),t);};
 for(const [id,drive,hit,prop] of [['os_steps','Drive into steps','Impact beside steps','steps'],['os_barricade','Drive into barricade','Barricade impact','rail']]){
  const a=rig.build(null,A[id]),p=a.seq.find(k=>k.stage===drive),q=a.seq.find(k=>k.stage===hit);assert.ok(p&&q,id+' contact phases');
  assert.ok(!env(a,p.t)[prop],id+' no premature prop impact');assert.ok(env(a,q.t)[prop],id+' prop reacts at contact');
 }
 const rope=rig.build(null,A.rope_run),load=rope.seq.find(k=>k.stage==='Load side rope');assert.ok(load);
 assert.equal(env(rope,load.t).rope?.key,'right','whipped wrestler loads the right rope');
}

 // Every authored tandem track has three performers, valid articulated poses,
 // strictly increasing key times, and a distinct sequence of movement.
 {
  const tandem=context.window.OfficeTagTandem;
  assert.equal(Object.keys(tandem.tracks).length,8);
  const signatures=new Set();
  for(const [name,frames] of Object.entries(tandem.tracks)){
   assert.equal(frames[0][0],0);assert.equal(frames.at(-1)[0],1);
   assert.ok(tandem.duration(name)>=1400);
   let previous=-1;
   for(const [t,...actors] of frames){
    assert.ok(t>previous);previous=t;assert.equal(actors.length,3);
    for(const [x,y,z,pose,face] of actors){
     assert.ok([x,y,z].every(Number.isFinite)&&z>=0);
     assert.ok(face===1||face===-1);
     const authored=rig.R(0,0,z,pose,face);
     const shown=rig.presentationFrame(240,146,'tag:'+pose,face,0,z);
     assert.deepEqual(Array.from(shown.r.angles),Array.from(authored.angles),name+' uses actual '+pose+' pose');
    }
   }
   signatures.add(JSON.stringify(frames));
  }
  assert.equal(signatures.size,8,'no shared generic tandem clip');
 }

// TP14F: every staged fixture uses the real broadcast dispatch vocabulary,
 // on either team, with exactly the authored tandem move and no career frames.
{
 const review=context.window.OfficeTagReview,tandem=context.window.OfficeTagTandem;
 assert.equal(review.options.length,19);
 const allowed=new Set(['tagApproach','tagHands','tagContact','tagHandover','tagRecover','tagCutoff','tagCutoffReturn','tagEscapeOpening','tagRunIn','tagHit','tagApronReturn','tagCheap','tagWarning','tagTandemSetup','tagTandem','tagAlert','tagAlertReset']);
 for(const [id] of review.options)for(const side of ['w','f']){
  const frames=review.frames(id,side);
  assert.ok(frames.length&&frames.every(f=>allowed.has(f.kind)&&f.side===(['tagAlert','tagAlertReset'].includes(f.kind)?(side==='w'?'f':'w'):side)));
  assert.equal(frames.filter(f=>f.kind==='tagContact').length,['refused','cutoff','save','cheap-unseen','cheap-seen','counter-prevented','counter-missed'].includes(id)?0:1);
  if(id==='counter-prevented')assert.deepEqual(Array.from(frames,f=>f.kind),['tagAlert','tagWarning','tagAlertReset']);
  if(id==='counter-missed')assert.deepEqual(Array.from(frames,f=>f.kind),['tagAlert','tagAlertReset','tagCheap','tagHit']);
  if(id.startsWith('tandem-')){
   const move=Object.keys(tandem.tracks)[Number(id.slice(7))];
   assert.equal(frames.find(f=>f.kind==='tagTandem').move,move);
   assert.equal(frames.at(-1).kind,'tagApronReturn');
  }
 }
 assert.throws(()=>review.frames('unknown','w'));assert.throws(()=>review.frames('tag','x'));
 console.log('PASS all 19 tag review scenarios route to production presentation beats on either side');
}

// TP14A: sample the actual articulated hand tracks at both corners and
// across wrestler heights. The solver retains each arm's original length.
{
 const C=context.window.OfficeTagContact;
 const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),lengths=s=>s.arms[1].slice(1).map((p,i)=>gap(p,s.arms[1][i]));
 const pose=(keys,p,size)=>{const {u,v,t,x,y,z}=C.sample(keys,p),[px,py]=C.project(x,y);return rig.bridgePose(rig.presentationFrame(px,py,u.pose,u.face,0,z,null,size).r,rig.presentationFrame(px,py,v.pose,v.face,0,z,null,size).r,t);};
 let max=0,minRefused=Infinity,samples=0;
 for(const side of ['w','f'])for(const a of [.8,1,1.2])for(const b of [.8,1,1.2])for(const hot of [false,true]){
  const k=C.corners[side],inward=side==='w'?1:-1,contact=C.reach(rig,side,hot?'tagLunge':'offer',a,b),start=[contact[0]+inward*35,contact[1]-inward*16];
  const yes=C.tracks(side,start,k.apron,contact,hot,false),no=C.tracks(side,start,k.apron,contact,hot,true);
  for(const p of [.60,.63,.66,.70]){
   const x=pose(yes.outgoing,p,a),y=pose(yes.incoming,p,b),before=[...lengths(x),...lengths(y)];
   const hit=rig.presentationHandContact(x,y,C.weight(p,false));assert.ok(hit,'engaged tag is reachable: '+JSON.stringify({side,a,b,hot,p,contact}));max=Math.max(max,hit.residual);samples++;
   assert.ok(hit.residual<.15,'slap contact residual');
   [...lengths(x),...lengths(y)].forEach((v,i)=>assert.ok(Math.abs(v-before[i])<1e-6,'no stretched arms'));
  }
  for(const p of [.52,.65,.76,.9,1]){
   assert.equal(C.weight(p,true),0);const x=pose(no.outgoing,p,a),y=pose(no.incoming,p,b);minRefused=Math.min(minRefused,gap(x.arms[1][2],y.arms[1][2]));
  }
  assert.equal(C.weight(1,false),0);
 }
 assert.ok(minRefused>3,'refusal remains visibly separated');
 for(const side of ['w','f']){
  const q=C.paths(side,false,false,false);assert.deepEqual(Array.from(q.out),Array.from(C.corners[side].apron));
  assert.ok(q.entry[0][0]<280||q.entry[0][0]>690,'entry starts outside side ropes');
  assert.ok(q.entry[1][0]>280&&q.entry[1][0]<690,'entry crosses side ropes');
  assert.ok(q.exit[1][1]<151||q.exit[1][1]>413,'exit crosses different rope side');
  assert.ok(q.in[0]>280&&q.in[0]<690&&q.in[1]>151&&q.in[1]<413,'incoming finishes inside ring');
  assert.equal(C.paths(side,true,false,false).exit.length,0,'tandem retains outgoing partner');
 }
 console.log('TP14A TAG CONTACT AUDIT '+JSON.stringify({samples,maxResidual:max,minimumRefusalGap:minRefused}));
}

// TP14B: real shoulder barrier contact and mirrored legal escape tracks.
{
 const C=context.window.OfficeTagContact,Q=context.window.OfficeTagContest;
 const pose=(keys,p,size)=>{const {u,v,t,x,y,z}=C.sample(keys,p),[px,py]=C.project(x,y);return rig.bridgePose(rig.presentationFrame(px,py,u.pose,u.face,0,z,null,size).r,rig.presentationFrame(px,py,v.pose,v.face,0,z,null,size).r,t);};
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),lengths=s=>s.arms[1].slice(1).map((p,i)=>dist(p,s.arms[1][i]));
 let samples=0,max=0;
 for(const side of ['w','f'])for(const a of [.8,1,1.2])for(const b of [.8,1,1.2]){
  const i=side==='w'?1:-1,reach=C.reach(rig,side,'offer',a,1),start=[485-i*50,290],opp=[485+i*50,290];
  const cutoff=Q.tracks(rig,side,'cutoff',start,opp,reach,a,b);
  for(const t of [.50,.55,.60,.67]){
   const v=pose(cutoff.victim,t,a),q=pose(cutoff.blocker,t,b),before=lengths(q);
   const residual=rig.presentationArmTarget(q,v.shoulder,Q.weight(t));assert.ok(residual<.15,'reachable shoulder '+JSON.stringify({side,a,b,t,residual}));
   max=Math.max(max,dist(q.arms[1][2],v.shoulder));samples++;
   lengths(q).forEach((n,j)=>assert.ok(Math.abs(n-before[j])<1e-6,'no arm stretching'));
  }
  assert.equal(Q.weight(0),0);assert.equal(Q.weight(1),0);
  assert.ok((cutoff.victim.at(-1).x-cutoff.victim[2].x)*i>0,'victim retreats from own corner');
  for(const kind of ['escape','return']){
   const tracks=Q.tracks(rig,side,kind,start,opp,reach,a,b);
   for(const keys of [tracks.victim,tracks.blocker]){
    assert.equal(keys[0].t,0);assert.equal(keys.at(-1).t,1);
    for(const k of keys.slice(1))assert.ok(k.x>=280&&k.x<=690&&k.y>=151&&k.y<=413,'legal wrestler remains in ring');
   }
  }
 }
 assert.ok(max<.15);console.log('TP14B CUTOFF AUDIT '+JSON.stringify({samples,maxResidual:max}));
}

// TP14C: both interruptions share exact reach geometry with the live scene.
{
 const C=context.window.OfficeTagContact,I=context.window.OfficeTagInterruption;
 const pose=(keys,p,size)=>{const {u,v,t,x,y,z}=C.sample(keys,p),[px,py]=C.project(x,y);return rig.bridgePose(rig.presentationFrame(px,py,u.pose,u.face,0,z,null,size).r,rig.presentationFrame(px,py,v.pose,v.face,0,z,null,size).r,t);};
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),lengths=s=>s.arms[1].slice(1).map((p,i)=>dist(p,s.arms[1][i]));
 let samples=0,max=0;
 for(const side of ['w','f'])for(const a of [.8,1,1.2])for(const b of [.8,1,1.2])for(const kind of ['save','cheap']){
  const q=I.stage(rig,side,kind,[485,290],a,b),tracks=I.tracks(q);
  for(const t of [.45,.48,.52,.56]){
   const x=pose(tracks.attacker,t,a),y=pose(tracks.target,t,b),before=lengths(x);
   const residual=rig.presentationArmTarget(x,y.shoulder,I.weight(t));
   assert.ok(residual<.15,'reachable interruption '+JSON.stringify({side,a,b,kind,t,residual}));max=Math.max(max,dist(x.arms[1][2],y.shoulder));samples++;
   lengths(x).forEach((n,j)=>assert.ok(Math.abs(n-before[j])<1e-6,'unchanged limb lengths'));
  }
  assert.ok((q.end[0]-q.to[0])*q.i>0,'victim moves away after interruption');
  if(kind==='cheap')assert.deepEqual(Array.from(q.from),Array.from(C.corners[side].apron),'partner stays on apron');
  else assert.equal(tracks.target[0].pose,'tag:pin','cover held until contact');
 }
 assert.equal(I.weight(0),0);assert.equal(I.weight(1),0);assert.ok(max<.15);
 const R=context.window.OfficeTagReview;
 for(const side of ['w','f']){
  assert.ok(R.frames('save',side).some(f=>f.kind==='tagWarning'));
  assert.ok(R.frames('cheap-seen',side).some(f=>f.kind==='tagWarning'));
  assert.ok(!R.frames('cheap-unseen',side).some(f=>f.kind==='tagWarning'));
 }
 console.log('TP14C INTERRUPTION AUDIT '+JSON.stringify({samples,maxResidual:max}));
}

// TP14D: sample every authored contact window at engagement, midpoint and
// hold end, mirrored for both teams and across three body-size combinations.
{
 const T=context.window.OfficeTagTandem,C=context.window.OfficeTagContact;
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const lengths=s=>[...s.arms,...s.legs].flatMap(l=>[dist(l[0],l[1]),dist(l[1],l[2])]);
 const report=[];
 for(const [name,keys] of Object.entries(T.tracks)){
  const cues=T.contacts[name];assert.ok(cues&&cues.length>=2,name+' has authored contact targets');
  let samples=0,max=0,maxShift=0;
  for(const sign of [1,-1])for(const size of [.8,1,1.2])for(const c of cues)for(const p of [c[4],(c[4]+c[5])/2,c[5]]){
   const actors=T.scene(sign===1?'w':'f',name,{x:485,y:290});
   const raw=actors.map((k,j)=>{const {u,v,t,x,y,z}=C.sample(k,p),[px,py]=C.project(x,y),stature=j===2?2-size:size;
    return rig.bridgePose(rig.presentationFrame(px,py,u.pose,u.face,0,z,null,stature).r,rig.presentationFrame(px,py,v.pose,v.face,0,z,null,stature).r,t);});
   const before=raw.map(lengths),poses=raw.slice(),results=T.apply(rig,name,poses,p);
   const q=results.find(q=>q.performer===c[0]&&q.feature===c[1]&&q.target===c[2]);
   assert.ok(q&&q.weight>.999999,name+' has full authored contact');
   assert.ok(q.residual<.15,name+' contact residual '+JSON.stringify({sign,size,p,c,residual:q.residual,shift:q.shift}));
   max=Math.max(max,q.residual);maxShift=Math.max(maxShift,q.shift);samples++;
   for(let j=0;j<3;j++)lengths(poses[j]).forEach((v,i)=>assert.ok(Math.abs(v-before[j][i])<1e-6,name+' preserves limb length'));
   assert.ok(q.shift<55,name+' excessive correction: '+q.shift);
   assert.ok(q.pose.r.z>=0,name+' does not introduce below-mat height');
  }
  for(const c of cues){assert.equal(T.weight(0,c),0);assert.equal(T.weight(1,c),0);}
  assert.equal(keys.at(-1)[3][2],0,name+' opponent lands on mat');
  assert.ok(keys.at(-1).slice(1).every(q=>q[2]===0),name+' all performers land');
  report.push({move:name,samples,maxResidual:max,maxRootCorrection:maxShift});
 }
 console.log('TP14D TANDEM CONTACT AUDIT '+JSON.stringify(report));
}

// A target inside the minimum folding radius must move the root away,
// not stretch the forearm or silently accept a residual.
{
 const source=rig.presentationFrame(240,146,'tag:headlock',1,0,0,null,1.2);
 const target=rig.presentationFrame(240,146,'tag:guard',-1,0,0,null,1);
 const anchor=source.arms[1][0];target.head={x:anchor.x,y:anchor.y};
 const q=rig.presentationTandemContact(source,target,'hand','head',1);
 assert.ok(q.residual<.15,'coincident root and target must be reachable');
 assert.ok(q.shift>0,'too-close contact needs an outward root correction');
 const a=source.arms[1],b=q.pose.arms[1];
 for(let i=0;i<2;i++)assert.ok(Math.abs(Math.hypot(a[i+1].x-a[i].x,a[i+1].y-a[i].y)-Math.hypot(b[i+1].x-b[i].x,b[i+1].y-b[i].y))<1e-6,'minimum radius preserves arm lengths');
}

// TP14E: the first sampled tag pose belongs to the actual actor and clock,
// not the next animation's authored starting position. Later key poses
// and contact windows remain untouched, even with the opposite lead.
{
 const H=context.window.OfficeTagHandover,T=context.window.OfficeTagTandem,C=context.window.OfficeTagContact;
 let samples=0;
 for(const side of ['w','f'])for(const size of [.8,1,1.2])for(const name of Object.keys(T.tracks)){
  const keys=T.scene(side,name,{x:485,y:290})[0],first=keys[0],last=keys.at(-1);
  const [x,y]=C.project(first.x+22,first.y-17);
  const prior=rig.presentationFrame(x,y,'hurt',first.face,0,2,null,size).r;
  const prepared=H.entry(keys,prior),start=H.pose(rig,prepared,0,size,prior);
  assert.ok(Math.hypot(start.r.x-prior.x,start.r.y-prior.y)<1e-6,'actual root preserved');
  assert.deepEqual(Array.from(start.r.angles),Array.from(prior.angles),'actual pose preserved');assert.equal(start.r.z,prior.z);
  for(const p of [keys[1].t,.8,1]){
   const actual=H.pose(rig,prepared,p,size,prior),expected=H.pose(rig,keys,p,size,null);
   assert.deepEqual(actual.r,expected.r,'authored contact/recovery remains unchanged');
  }
  assert.deepEqual(prepared.at(-1),last);samples++;
 }
 // Real graph handover starts with the two current legal workers, regardless
 // of which one leads the next wrestling move; no stale previous pairing.
 const from=rig.R(-48,20,0,'guard',1),foe=rig.R(18,-10,0,'sell',-1);
 for(const swapped of [false,true]){
  const next=rig.build(null,context.window.OfficeMatch.GRAPH.A.probe_strike,swapped?'f':'w');
  rig.handoverStart(next,{a:from,d:foe,contact:'',strength:0},swapped);
  assert.equal(next.seq[0].a.x,swapped?foe.x:from.x);assert.equal(next.seq[0].d.x,swapped?from.x:foe.x);
 }
 for(const side of ['w','f']){
  const i=side==='w'?1:-1,q=H.plan(side,[485,290],[485-i*100,310]);
  assert.ok((q.target[0]-485)*i>0);assert.ok((q.target[0]-q.pursue[0])*i>0);
  assert.ok(q.pursue[0]>=280&&q.pursue[0]<=690&&q.pursue[1]>=151&&q.pursue[1]<=413);
  const review=context.window.OfficeTagReview.frames('handover',side);
  assert.equal(review.filter(f=>f.kind==='tagContact').length,1);
  assert.ok(review.find(f=>f.kind==='tagContact').coordinated);
  assert.equal(review.at(-1).kind,'tagHandover');
 }
 console.log('TP14E HANDOVER AUDIT '+JSON.stringify({samples,graphLeadChecks:2,coordinatedReviewSides:2}));
}

 // P4EC: the visual exchange is sourced from the legal contact receipt.
 // A linked plan is not a rendered payoff, and a stale or refused tag
 // never swaps the displayed wrestlers.
 {
  const V=context.window.OfficeTagSequenceVisual;
  const pair={w:'legalW',f:'legalF'};
  for(const side of ['w','f']){
   const line={finishPair:pair,namedMoveCue:{side,workerId:pair[side],opponentId:pair[side==='w'?'f':'w']}};
   assert.ok(V.finishCast(line,pair),'actual scorer and receiver can animate');
   assert.ok(!V.finishCast(line,{...pair,[side]:'apron'}),'stale legal cast cannot animate');
   assert.ok(!V.finishCast({...line,namedMoveCue:{...line.namedMoveCue,workerId:'apron'}},pair),'wrong named performer rejected');
  }

  for(const side of ['w','f']){
   const other=side==='w'?'f':'w',contact={side,from:'out',to:'in',seq:7,refereeSaw:true,before:{[side]:'out',[other]:'rival'},after:{[side]:'in',[other]:'rival'},coordinatedHandover:true,sequenceHandover:{slot:0,setupReceipt:6,payoff:'ch_deep_arm_drag',opponent:'rival'}};
   const frames=V.contactFrames(contact,false,false);
   assert.equal(frames.length,2);assert.equal(frames[0].kind,'tagContact');assert.equal(frames[1].kind,'tagHandover');
   assert.ok(frames.every(f=>f.linked&&f.cast.from==='out'&&f.cast.to==='in'&&f.cast.opponent==='rival'));
   assert.equal(V.contactFrames({...contact,refereeSaw:false},false,false).length,0);
   assert.equal(V.contactFrames({...contact,after:contact.before},false,false).length,0);
   assert.equal(V.contactFrames({...contact,coordinatedHandover:false},false,false).length,1);
   assert.equal(V.contactFrames(contact,true,false).length,1,'tandem does not replay a solo pressure beat');
   assert.equal(V.contactFrames({...contact,sequenceHandover:{...contact.sequenceHandover,setupReceipt:7}},false,false)[0].linked,false);
  }
  console.log('P4EC receipt-bound tag visual cast checks passed');
 }

// P11E: audio plans follow the actual authored contact/landing clock, not
// the later commentary line. Refusals and blocked approaches are silent.
{
 const S=context.window.OfficeTagSound,T=context.window.OfficeTagTandem,C=context.window.OfficeTagContact,I=context.window.OfficeTagInterruption;
 const plain=x=>JSON.parse(JSON.stringify(x));
 for(const [move,track] of Object.entries(T.tracks)){
  const cues=S.cues('tandem',move);assert.ok(cues.length>0,move+' has authored sounds');
  let prev=-1;for(const c of cues){
   assert.ok(c.raw>prev&&c.raw<=1,move+' unique ordered cues');prev=c.raw;
   assert.ok(track.some(k=>k[0]===c.raw),move+' cue on actual authored key');
   assert.ok(['ring_strike','ring_landing','rope_twang'].includes(c.broadcast.sound));
   assert.ok(c.broadcast.strength>0&&c.broadcast.strength<=1);
  }
 }
 assert.equal(S.cues('tandem','unknown').length,0);
 for(const kind of ['refused','cutoff','escape','handover','prevented'])assert.equal(S.cues(kind).length,0,kind+' must not invent impact');
 assert.equal(S.cues('slap')[0].raw,.60);
 assert.ok(C.weight(.60,false)>.99);assert.equal(C.weight(.60,true),0);
 assert.equal(S.cues('cheap')[0].raw,.45);assert.ok(I.weight(.45)>.99);
 assert.deepEqual(plain(S.cues('save').map(c=>c.raw)),[.45,.78]);
 const clip={duration:1400,cues:S.cues('tandem','a double dropkick')},actor={start:100,duration:700,tandemTrack:[{}]},calls=[];
 const sfx={tickImpactEffects:(...args)=>calls.push(args)};
 S.tick(sfx,clip,actor,464,2,true);S.tick(sfx,clip,actor,646,2,false);
 assert.equal(calls.length,2);assert.equal(calls[0][0],clip);assert.equal(calls[0][1],clip.cues);
 assert.ok(Math.abs(calls[0][2]-.52)<1e-9);assert.equal(calls[0][3],2);assert.equal(calls[0][4],true);
 assert.ok(Math.abs(calls[1][2]-.78)<1e-9);assert.equal(calls[1][4],false);
 S.tick(sfx,clip,{...actor,tandemTrack:null},700,2,true);assert.equal(calls.length,2,'retired track is silent');
 console.log('PASS P11E authored tag contact audio: all eight tandems, slap, save and interference; refusals silent; shared scheduler at 2x and pause');
}
