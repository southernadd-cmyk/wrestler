(function(){'use strict';
// Presentation-only locomotion. Preserve every waypoint and its allotted
// time; ease into/out of sharp turns instead of rounding through scenery.
const gaitStride=(pose,motion)=>(pose==='run'?28:19)*(motion?.stride||1);
const gaitPose=pose=>['stand','run','guard','wave','chainCarry','badgerWaddle','propCarry','propHeavy','propShoulder','trainWalk','skipBounce','stiffMarch','shoulderRoll'].includes(pose);
function sharpTurns(path,lengths){
 return path.map((p,i)=>{
  if(i===0||i===path.length-1)return false;
  const a=path[i-1],b=path[i+1],den=lengths[i-1]*lengths[i];
  return den>0&&((p[0]-a[0])*(b[0]-p[0])+(p[1]-a[1])*(b[1]-p[1]))/den<.5;
 });
}
function sampleWalkPath(a,k){
 const e=k*k*(3-2*k);
 let d=a.distance*e,i=0,travel=0;
 while(i<a.lengths.length-1&&d>a.lengths[i]){d-=a.lengths[i];travel+=a.screenLengths[i];i++;}
 const p=a.path[i],q=a.path[i+1],u=a.lengths[i]?Math.min(1,d/a.lengths[i]):1;
 const turnIn=a.turns?.[i],turnOut=a.turns?.[i+1];
 // Cubic Hermite interpolation with unit slope at ordinary waypoints
 // and zero slope at sharp corners; no overshoot or path deviation.
 const t=u+(turnIn?-u*(1-u)*(1-u):0)+(turnOut?u*u*(1-u):0);
 const along=a.screenLengths[i]*t;
 return {x:p[0]+(q[0]-p[0])*t,y:p[1]+(q[1]-p[1])*t,travel:travel+along,
  face:Math.abs(q[0]-p[0])>1?(q[0]>p[0]?1:-1):a.face,
  depthRatio:a.screenDepthRatios?.[i]??Math.abs(q[1]-p[1])/Math.max(1,a.lengths[i]),
  turnDistance:Math.min(turnIn?along:Infinity,turnOut?a.screenLengths[i]-along:Infinity)};
}
function gaitPhase(a){return ((a.gaitOffset||0)+(a.travel||0)/gaitStride(a.pose,a.look?.motion))*Math.PI*2;}
window.OfficeRingLabLocomotion={sharpTurns,sampleWalkPath,gaitPhase};
// Authored three-person choreography, in ring-space offsets. Each beat is
// [time, outgoing partner, incoming partner, opponent]; each actor is
// [x,y,height,pose,face]. Mirror the scene for the other corner.
const tagTandemTracks={
 'a perfectly timed double suplex':[
  [0,[-55,-12,0,'guard',1],[-55,18,0,'guard',1],[0,0,0,'guard',-1]],
  [.24,[-22,-17,0,'headlock',1],[-22,17,0,'headlock',1],[0,0,0,'crouch',-1]],
  [.53,[-22,-17,0,'lift',1],[-22,17,0,'lift',1],[0,0,27,'inverted',-1]],
  [.79,[-54,-17,0,'bridge',1],[-54,17,0,'bridge',1],[-65,0,0,'flat',-1]],
  [1,[-75,-30,0,'kneel',1],[-20,15,0,'guard',-1],[-65,0,0,'flat',-1]]],
 'a double hip toss that lands in unison':[
  [0,[-55,-15,0,'guard',1],[55,15,0,'guard',-1],[0,0,0,'guard',-1]],
  [.25,[-25,-15,0,'wrist',1],[25,15,0,'wrist',-1],[0,0,0,'grab',-1]],
  [.50,[-23,-24,0,'crouch',1],[23,12,0,'crouch',-1],[0,23,15,'tuck',-1]],
  [.76,[-32,-22,0,'grab',1],[32,12,0,'grab',-1],[0,65,0,'flat',-1]],
  [1,[-48,-22,0,'guard',1],[34,15,0,'guard',-1],[0,65,0,'flat',-1]]],
 'a double clothesline that turns the opponent inside out':[
  [0,[-90,-17,0,'run',1],[-90,17,0,'run',1],[0,0,0,'guard',-1]],
  [.42,[-44,-17,0,'run',1],[-44,17,0,'run',1],[0,0,0,'guard',-1]],
  [.58,[-12,-17,0,'lariatArm',1],[-12,17,0,'lariatArm',1],[9,0,9,'fall',-1]],
  [.82,[21,-25,0,'run',1],[21,25,0,'run',1],[68,0,0,'flat',-1]],
  [1,[15,-38,0,'guard',1],[22,20,0,'guard',1],[68,0,0,'flat',-1]]],
 'stereo forearms that drop the opponent in the corner':[
  [0,[-62,-22,0,'guard',1],[-62,22,0,'guard',1],[0,0,0,'guard',-1]],
  [.24,[-33,-19,0,'elbow',1],[-33,19,0,'guard',1],[0,0,0,'sell',-1]],
  [.47,[-42,-19,0,'guard',1],[-27,19,0,'elbow',1],[8,0,0,'sell',-1]],
  [.68,[-24,-19,0,'elbow',1],[-24,19,0,'elbow',1],[17,0,0,'kneel',-1]],
  [1,[-45,-25,0,'guard',1],[-20,26,0,'guard',1],[20,0,0,'flat',-1]]],
 'a double dropkick':[
  [0,[-95,-20,0,'guard',1],[-95,20,0,'guard',1],[0,0,0,'guard',-1]],
  [.30,[-55,-20,0,'run',1],[-55,20,0,'run',1],[0,0,0,'guard',-1]],
  [.52,[-22,-20,15,'doublekick',1],[-22,20,15,'doublekick',1],[6,0,0,'fall',-1]],
  [.78,[-24,-28,0,'sideDown',1],[-24,28,0,'sideDown',1],[52,0,0,'flat',-1]],
  [1,[-40,-32,0,'kneel',1],[-15,30,0,'kneel',1],[52,0,0,'flat',-1]]],
 'a springboard-assisted cutter':[
  [0,[-42,0,0,'guard',1],[65,-70,0,'run',-1],[0,0,0,'guard',-1]],
  [.24,[-20,0,0,'grab',1],[65,-70,15,'ropeCrouch',-1],[0,0,0,'crouch',-1]],
  [.52,[-20,0,0,'grab',1],[15,-20,18,'headlock',-1],[0,0,0,'sell',-1]],
  [.78,[-40,10,0,'guard',1],[-12,-20,0,'sideDown',-1],[8,0,0,'prone',-1]],
  [1,[-50,20,0,'guard',1],[-30,-18,0,'kneel',1],[8,0,0,'prone',-1]]],
 'a double shoulder block':[
  [0,[-90,-16,0,'run',1],[-90,16,0,'run',1],[0,0,0,'guard',-1]],
  [.42,[-45,-16,0,'crouch',1],[-45,16,0,'crouch',1],[0,0,0,'guard',-1]],
  [.60,[-17,-16,0,'shoulderBlock',1],[-17,16,0,'shoulderBlock',1],[10,0,0,'sell',-1]],
  [.82,[-7,-23,0,'guard',1],[-7,23,0,'guard',1],[53,0,0,'flat',-1]],
  [1,[-30,-30,0,'guard',1],[5,25,0,'guard',1],[53,0,0,'flat',-1]]],
 'a double-team neckbreaker':[
  [0,[-50,-15,0,'guard',1],[45,15,0,'guard',-1],[0,0,0,'guard',-1]],
  [.27,[-20,-12,0,'headlock',1],[21,15,0,'grab',-1],[0,0,0,'crouch',-1]],
  [.51,[-18,-12,0,'headlock',1],[21,15,0,'headlock',-1],[0,0,8,'sell',-1]],
  [.79,[-26,-20,0,'sideDown',1],[32,20,0,'sideDown',-1],[3,0,0,'flat',-1]],
  [1,[-50,-24,0,'kneel',1],[45,24,0,'kneel',-1],[3,0,0,'flat',-1]]]
};
const tagTandemDuration=move=>/suplex|cutter|neckbreaker/.test(move)?1800:1400;
// Each contact is [performer, feature, target, approach, engage, hold, release].
// Forearms are deliberately staggered; the tandem lifts and strikes share
// an impact clock. All targets refer to the opponent's actual skeleton.
const tagTandemContacts={
 'a perfectly timed double suplex':[[0,'hand','shoulder0',.17,.24,.31,.39],[1,'hand','shoulder1',.17,.24,.31,.39],[0,'hand','hip',.39,.49,.55,.67],[1,'hand','shoulder1',.39,.49,.55,.67]],
 'a double hip toss that lands in unison':[[0,'hand','wrist0',.16,.25,.48,.63],[1,'hand','wrist1',.16,.25,.48,.63]],
 'a double clothesline that turns the opponent inside out':[[0,'forearm','shoulder0',.48,.58,.59,.68],[1,'forearm','shoulder1',.48,.58,.59,.68]],
 'stereo forearms that drop the opponent in the corner':[[0,'forearm','shoulder0',.16,.24,.25,.35],[1,'forearm','shoulder1',.39,.47,.48,.57],[0,'forearm','shoulder0',.60,.68,.69,.76],[1,'forearm','shoulder1',.60,.68,.69,.76]],
 'a double dropkick':[[0,'boot','chest0',.43,.52,.53,.63],[1,'boot','chest1',.43,.52,.53,.63]],
 'a springboard-assisted cutter':[[0,'hand','wrist0',.16,.24,.48,.64],[1,'hand','head',.43,.52,.57,.69]],
 'a double shoulder block':[[0,'shoulder','chest0',.51,.60,.61,.71],[1,'shoulder','chest1',.51,.60,.61,.71]],
 'a double-team neckbreaker':[[0,'hand','head',.17,.27,.51,.66],[1,'hand','shoulder1',.17,.27,.51,.66]]
};
function tandemContactWeight(p,c){const w=Math.max(0,Math.min(1,(p-c[3])/(c[4]-c[3]),(c[6]-p)/(c[6]-c[5])));return w*w*(3-2*w);}
function applyTandemContacts(rig,move,poses,p){
 const result=[];
 for(const c of tagTandemContacts[move]||[]){
  const w=tandemContactWeight(p,c),a=poses[c[0]],b=poses[2];if(!w||!a||!b)continue;
  const q=rig.presentationTandemContact(a,b,c[1],c[2],w);
  poses[c[0]]=q.pose;result.push({...q,performer:c[0],feature:c[1],target:c[2],weight:w});
 }
 return result;
}
function tagTandemScene(side,move,p){
 const frames=tagTandemTracks[move];if(!frames)return null;
 const sign=side==='w'?1:-1,ring={l:280,r:690,t:151,b:413};
 const cx=move.startsWith('stereo forearms')?(side==='w'?ring.r-34:ring.l+34):Math.max(ring.l+105,Math.min(ring.r-105,p.x));
 const cy=move.startsWith('stereo forearms')?(side==='w'?ring.t+35:ring.b-35):move.includes('springboard')?(side==='w'?ring.t+72:ring.b-72):Math.max(ring.t+82,Math.min(ring.b-82,p.y));
 return [0,1,2].map(j=>frames.map(([t,...poses])=>{
  const [x,y,z,pose,face]=poses[j];return {t,x:cx+x*sign,y:cy+y*sign,z,pose:'tag:'+pose,face:face*sign};
 }));
}
// Use the same restrained, one-shot audio scheduler as singles. Times follow
// the authored contacts and landings; simultaneous contacts are one sound.
const tagTandemSoundTimes={
 'a perfectly timed double suplex':[[.79,'ring_landing',.94]],
 'a double hip toss that lands in unison':[[.76,'ring_landing',.78]],
 'a double clothesline that turns the opponent inside out':[[.58,'ring_strike',.83],[.82,'ring_landing',.8]],
 'stereo forearms that drop the opponent in the corner':[[.24,'ring_strike',.58],[.47,'ring_strike',.58],[.68,'ring_strike',.77],[1,'ring_landing',.48]],
 'a double dropkick':[[.52,'ring_strike',.82],[.78,'ring_landing',.84]],
 'a springboard-assisted cutter':[[.24,'rope_twang',.55],[.78,'ring_landing',.92]],
 'a double shoulder block':[[.60,'ring_strike',.82],[.82,'ring_landing',.75]],
 'a double-team neckbreaker':[[.79,'ring_landing',.88]]
};
function tagSoundCues(kind,move){
 const times=kind==='tandem'?tagTandemSoundTimes[move]||[]:kind==='slap'?[[.60,'ring_strike',.24]]:kind==='save'?[[.45,'ring_strike',.52],[.78,'ring_landing',.53]]:kind==='cheap'?[[.45,'ring_strike',.6]]:[];
 return times.map(([raw,sound,strength])=>({raw,broadcast:{sound,strength}}));
}
function tickTagSound(sfx,clip,actor,clock,speed,playing){
 if(!clip||!actor?.tandemTrack||!(actor.duration>0))return;
 const progress=Math.max(0,Math.min(1,(clock-actor.start)/actor.duration));
 sfx.tickImpactEffects(clip,clip.cues,progress,speed,playing);
}
window.OfficeTagSound={cues:tagSoundCues,tick:tickTagSound};
window.OfficeTagTandem={tracks:tagTandemTracks,duration:tagTandemDuration,contacts:tagTandemContacts,weight:tandemContactWeight,apply:applyTandemContacts,scene:tagTandemScene};
// Isolated, explicitly staged presentation fixtures. These are the very
// same frame kinds consumed by the production broadcast dispatcher.
const tagReviewOptions=[['tag','Ordinary legal tag'],['hot','Hot tag and comeback entry'],['refused','Refused tag'],['cutoff','Tag cut off'],['escape','Escape opening and legal tag'],['save','Partner breaks up a pin'],['cheap-unseen','Apron interference — unseen'],['cheap-seen','Apron interference — witnessed'],['counter-prevented','Counter-intervention — referee stops the shot'],['counter-missed','Counter-intervention — referee misses the alert'],['handover','Coordinated handover and maintained pressure'],
 ...Object.keys(tagTandemTracks).map((move,i)=>['tandem-'+i,move.replace(/^a /,'')])];
function tagReviewFrames(id,side){
 if(!['w','f'].includes(side)||!tagReviewOptions.some(x=>x[0]===id))throw Error('Unknown tag review scenario');
 const f=(kind,extra={})=>({kind,side,...extra}),approach=hope=>f('tagApproach',{hope}),contact=(hot=false,double=false)=>f('tagContact',{hot,double,rally:hot,review:true});
 if(id==='save')return [f('tagRunIn'),f('tagHit'),f('tagWarning'),f('tagApronReturn')];
 if(id==='counter-prevented')return [f('tagAlert',{side:(side==='w'?'f':'w')}),f('tagWarning'),f('tagAlertReset',{side:(side==='w'?'f':'w')})];
 if(id==='counter-missed')return [f('tagAlert',{side:(side==='w'?'f':'w')}),f('tagAlertReset',{side:(side==='w'?'f':'w')}),f('tagCheap',{seen:false}),f('tagHit',{reach:true})];
 if(id.startsWith('cheap-'))return [f('tagCheap',{seen:id==='cheap-seen'}),f('tagHit',{reach:true}),...(id==='cheap-seen'?[f('tagWarning')]:[])];
 if(id==='refused')return [approach(false),f('tagHands',{refused:true}),f('tagRecover')];
 if(id==='cutoff')return [approach(true),f('tagCutoff'),f('tagCutoffReturn')];
 if(id==='escape')return [f('tagEscapeOpening'),approach(true),f('tagHands',{hot:true}),contact(true)];
 if(id==='handover')return [approach(false),f('tagHands'),{...contact(),coordinated:true},f('tagHandover')];
 if(id.startsWith('tandem-')){
  const move=Object.keys(tagTandemTracks)[Number(id.slice(7))];
  return [approach(false),f('tagHands'),contact(false,true),f('tagTandemSetup',{move}),f('tagTandem',{move}),f('tagApronReturn')];
 }
 return [approach(id==='hot'),f('tagHands',{hot:id==='hot'}),contact(id==='hot')];
}
window.OfficeTagReview={options:tagReviewOptions,frames:tagReviewFrames};
// Shared geometry for live tags and the numerical contact audit.
function ringProject(x,y){const dx=x-485,abs=Math.abs(dx),sx=Math.sign(dx)*(Math.min(abs,205)*.63+Math.max(0,abs-205)*.33);return [240+sx*(.85+y*.00055),11+y*.45];}
function ringUnproject(x,y){const wy=(y-11)/.45,dx=(x-240)/(.85+wy*.00055),ab=Math.abs(dx),inner=205*.63;return [485+Math.sign(dx)*(ab<=inner?ab/.63:205+(ab-inner)/.33),wy];}
const TAG_CORNER={w:{apron:[268,418],corner:[294,398],inside:[322,372]},f:{apron:[702,146],corner:[676,164],inside:[648,188]}};
function tagReach(rig,side,pose,outSize,inSize){
 const inward=side==='w'?1:-1,apron=ringProject(...TAG_CORNER[side].apron);
 const arm=(p,f,size)=>rig.presentationFrame(0,0,p,f,0,0,null,size).arms[1];
 const partner=arm('offer',inward,inSize),legal=arm(pose,-inward,outSize);
 // Hand-tip alignment alone can put both elbows at full extension,
 // outside the solver's safe reach margin. Position from shoulder
 // roots and measured limb lengths instead, keeping the authored
 // direction of reach with a modest bend available in both arms.
 const length=a=>Math.hypot(a[1].x-a[0].x,a[1].y-a[0].y)+Math.hypot(a[2].x-a[1].x,a[2].y-a[1].y);
 const dx=(partner[2].x-partner[0].x)-(legal[2].x-legal[0].x);
 const dy=(partner[2].y-partner[0].y)-(legal[2].y-legal[0].y);
 const d=Math.hypot(dx,dy),scale=d>0?Math.min(1,.84*(length(partner)+length(legal))/d):0;
 return ringUnproject(apron[0]+partner[0].x-legal[0].x+dx*scale,apron[1]+partner[0].y-legal[0].y+dy*scale);
}
function tagSlapTracks(side,start,offered,contact,hot,refused){
 const k=TAG_CORNER[side],inward=side==='w'?1:-1,reach=hot?'tagLunge':'offer';
 const key=(t,location,pose,face)=>({t,x:location[0],y:location[1],z:0,pose,face});
 const out=(t,loc,pose)=>key(t,loc,pose,-inward),inn=(t,loc,pose,face=inward)=>key(t,loc,pose,face);
 const withdraw=[contact[0]+inward*18,contact[1]-inward*12];
 if(refused){
  const back=[k.apron[0]-inward*16,k.apron[1]-inward*24],short=[contact[0]+inward*14,contact[1]-inward*8];
  return {outgoing:[out(0,start,'guard'),out(.52,short,'offer'),out(.76,short,'offer'),out(1,withdraw,'openhands')],
   incoming:[inn(0,offered,'offer'),inn(.18,k.apron,'guard'),inn(.42,back,'tagDismiss',-inward),inn(.72,back,'tagDismiss',-inward),inn(1,back,'turn',-inward)],duration:1800};
 }
 return {outgoing:[out(0,start,hot?'hurt':'guard'),out(.24,start,hot?'kneel':'guard'),out(.60,contact,reach),out(.71,contact,reach),out(1,withdraw,'guard')],
  incoming:[inn(0,offered,'offer'),inn(.60,k.apron,'offer'),inn(.71,k.apron,'offer'),inn(1,k.apron,'guard')],duration:hot?1050:900};
}
// Full hand contact at the actual slap, with an eased release rather than
// locking both hands together as the next animation starts.
function tagSlapWeight(p,refused){return refused?0:Math.max(0,Math.min(1,(p-.52)/.08,(.84-p)/.13));}
function sampleTagTrack(keys,p){
 p=Math.max(0,Math.min(1,p));let i=0;while(i<keys.length-2&&p>=keys[i+1].t)i++;
 const u=keys[i],v=keys[i+1],t=Math.max(0,Math.min(1,(p-u.t)/(v.t-u.t))),e=t*t*(3-2*t);
 return {u,v,t,e,x:u.x+(v.x-u.x)*e,y:u.y+(v.y-u.y)*e,z:u.z+(v.z-u.z)*e};
}
function tagExchangePaths(side,double,hot,rally){
 const k=TAG_CORNER[side],inward=side==='w'?1:-1;
 // Enter through the side ropes, exit through the near/back ropes.
 // Distinct crossing lanes keep partners from walking through each other
 // at the turnbuckle. A tandem keeps the outgoing wrestler inside.
 const entry=[[k.apron[0],k.apron[1]-inward*56],[k.inside[0],k.apron[1]-inward*56]];
 const exit=[[k.corner[0]+inward*48,k.corner[1]],[k.corner[0]+inward*48,k.apron[1]+inward*15]];
 return {entry,exit:double?[]:exit,out:double?[k.corner[0]+inward*40,k.corner[1]]:k.apron,
  in:[k.inside[0]+inward*(rally?75:hot?46:28),k.inside[1]-inward*(rally?32:hot?24:18)]};
}
window.OfficeTagContact={reach:tagReach,tracks:tagSlapTracks,weight:tagSlapWeight,sample:sampleTagTrack,paths:tagExchangePaths,project:ringProject,corners:TAG_CORNER};
// Transfer an actual sampled actor pose into the first authored span.
// A delayed paint must not make the next clip start at an old root.
function tagTrackEntry(keys,pose){
 if(!pose)return keys;
 const [x,y]=ringUnproject(240+pose.x,146+pose.y);
 return [{...keys[0],x,y,z:pose.z??0},...keys.slice(1)];
}
function tagTrackPose(rig,keys,p,size,entry){
 const {u,v,t,x,y,z}=sampleTagTrack(keys,p),[px,py]=ringProject(x,y);
 const from=rig.presentationFrame(px,py,u.pose,u.face,0,z,null,size),to=rig.presentationFrame(px,py,v.pose,v.face,0,z,null,size);
 const authored=rig.bridgePose(from.r,to.r,t);
 if(!entry||u!==keys[0])return authored;
 return rig.bridgePose(entry,authored.r,t);
}
// A coordinated handover is pressure, not an extra landed attack.
// The incoming legal worker closes the distance and the opponent
// backs off; the outgoing worker has already returned to the apron.
function tagHandoverPlan(side,opponent,incoming){
 const i=side==='w'?1:-1,clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
 const target=[clamp(opponent[0]+i*36,350,620),clamp(opponent[1]-i*12,210,365)];
 const face=target[0]>=incoming[0]?1:-1;
 const pursue=[clamp(target[0]-face*58,300,665),clamp(target[1]+12,178,386)];
 return {target,pursue,face,duration:1150};
}
window.OfficeTagHandover={entry:tagTrackEntry,pose:tagTrackPose,plan:tagHandoverPlan};
// Render an exchange from the immutable event receipt, not the engine's
// later legal pair. A planned handover is NOT proof of a landed payoff.
function tagContactFrames(contact,double,rally){
 const side=contact.side,valid=contact.refereeSaw&&contact.from!==contact.to&&contact.before?.[side]===contact.from&&contact.after?.[side]===contact.to;
 if(!valid)return [];
 const plan=contact.sequenceHandover,linked=!!plan&&Number.isInteger(plan.setupReceipt)&&plan.setupReceipt<contact.seq&&contact.after[(side==='w'?'f':'w')]===plan.opponent;
 const cast={from:contact.from,to:contact.to,opponent:contact.after[(side==='w'?'f':'w')]};
 return [{kind:'tagContact',side,double:!!double,hot:!!contact.hot,rally:!!rally,coordinated:!!contact.coordinatedHandover,cast,linked},
  ...(contact.coordinatedHandover&&!double?[{kind:'tagHandover',side,cast,linked}]:[])];
}
function tagFinishCast(line,cast){
 const pair=line.finishPair,cue=line.namedMoveCue;
 if(pair&&['w','f'].some(side=>pair[side]!==cast[side]))return false;
 if(cue?.workerId){const side=cue.side;if(!['w','f'].includes(side)||cue.workerId!==cast[side]||cue.opponentId!==cast[side==='w'?'f':'w'])return false;}
 return true;
}
window.OfficeTagSequenceVisual={contactFrames:tagContactFrames,finishCast:tagFinishCast};

// Contested escape staging: the opponent takes the corner-side lane,
// stops the legal wrestler with an open forearm, then herds them back.
// No invented landed strike or engine damage.
const tagKey=(t,p,pose,face)=>({t,x:p[0],y:p[1],z:0,pose,face});
function tagContestTracks(rig,side,kind,vStart,bStart,reach,vSize,bSize){
 const i=side==='w'?1:-1,inside=p=>[Math.max(305,Math.min(665,p[0])),Math.max(175,Math.min(389,p[1]))];
 const at=inside([reach[0]+i*70,reach[1]-i*28]);
 const v=(t,p,pose,face=-i)=>tagKey(t,p,pose,face),b=(t,p,pose,face=i)=>tagKey(t,p,pose,face);
 if(kind==='escape'){
  const retreat=inside([at[0]+i*38,at[1]-i*34]),opening=inside([at[0],at[1]-i*22]);
  const follow=inside([retreat[0]+i*80,retreat[1]+i*18]);
  return {victim:[v(0,vStart,'guard',i),v(.42,retreat,'guard',i),v(.72,retreat,'guard'),v(1,opening,'guard')],
   blocker:[b(0,bStart,'guard',-i),b(.62,follow,'guard',-i),b(1,follow,'guard',-i)],duration:1250};
 }
 if(kind==='return'){
  const k=TAG_CORNER[side==='w'?'f':'w'],end=inside([k.inside[0]-i*80,k.inside[1]+i*34]);
  const press=inside([end[0]-i*62,end[1]+i*10]);
  return {victim:[v(0,vStart,'hurt',i),v(.44,inside([vStart[0]+i*60,vStart[1]-i*25]),'hurt',i),v(1,end,'guard',-i)],
   blocker:[b(0,bStart,'tagBarrier'),b(.44,inside([vStart[0]-i*10,vStart[1]-i*20]),'guard'),b(1,press,'guard')],duration:1250};
 }
 // Measure the actual shoulder target and arm root. Place the blocker
 // at the victim's corner-side shoulder with a comfortably bent elbow.
 const victim=rig.presentationFrame(0,0,'tagChecked',-i,0,0,null,vSize);
 const blocker=rig.presentationFrame(0,0,'tagBarrier',i,0,0,null,bSize);
 const arm=blocker.arms[1],len=Math.hypot(arm[1].x-arm[0].x,arm[1].y-arm[0].y)+Math.hypot(arm[2].x-arm[1].x,arm[2].y-arm[1].y);
 const [x,y]=ringProject(...at);
 const block=ringUnproject(x+victim.shoulder.x-arm[0].x-i*len*.73,y+victim.shoulder.y-arm[0].y);
 const back=inside([at[0]+i*44,at[1]-i*13]);
 return {victim:[v(0,vStart,'guard'),v(.34,at,'tagChecked'),v(.55,at,'tagChecked'),v(.68,at,'tagChecked'),v(1,back,'hurt',i)],
  blocker:[b(0,bStart,'guard'),b(.34,block,'tagBarrier'),b(.55,block,'tagBarrier'),b(.68,block,'tagBarrier'),b(1,block,'guard')],duration:1250};
}
function tagBarrierWeight(p){return Math.max(0,Math.min(1,(p-.34)/.16,(.78-p)/.10));}
window.OfficeTagContest={tracks:tagContestTracks,weight:tagBarrierWeight};
// Two distinct interruptions: a save interrupts a grounded cover, while
// a cheap shot comes from the apron. Only the real receipt selects them.
function tagInterruptionStage(rig,side,kind,anchor,attackerSize,targetSize){
 const i=side==='w'?1:-1,k=TAG_CORNER[side],save=kind==='save';
 const attackerPose=save?'tagSaveReach':'tagCheapReach',targetPose=save?'tag:pin':'guard';
 const p=save?[Math.max(370,Math.min(600,anchor[0])),Math.max(235,Math.min(335,anchor[1]))]:k.apron;
 const source=rig.presentationFrame(0,0,attackerPose,i,0,0,null,attackerSize);
 const target=rig.presentationFrame(0,0,targetPose,-i,0,0,null,targetSize);
 const arm=source.arms[1],len=Math.hypot(arm[1].x-arm[0].x,arm[1].y-arm[0].y)+Math.hypot(arm[2].x-arm[1].x,arm[2].y-arm[1].y);
 // Solve root positions from a reachable shoulder target, never scale limbs.
 let from,to;
 if(save){to=p;const [x,y]=ringProject(...to);from=ringUnproject(x+target.shoulder.x-arm[0].x-i*len*.76,y+target.shoulder.y-arm[0].y);}
 else{from=p;const [x,y]=ringProject(...from);to=ringUnproject(x+arm[0].x+i*len*.76-target.shoulder.x,y+arm[0].y-target.shoulder.y);}
 const end=[to[0]+i*(save?64:40),to[1]-i*16];
 return {from,to,end,attackerPose,targetPose,save,i};
}
function tagInterruptionTracks(stage){
 const {from,to,end,attackerPose,targetPose,save,i}=stage;
 const a=(t,p,pose)=>tagKey(t,p,pose,i),b=(t,p,pose)=>tagKey(t,p,pose,-i);
 return {attacker:[a(0,from,'guard'),a(.35,from,attackerPose),a(.58,from,attackerPose),a(1,from,'guard')],
  target:[b(0,to,targetPose),b(.58,to,targetPose),b(.78,end,save?'tag:sideDown':'sell'),b(1,end,save?'tag:sideDown':'hurt')],duration:save?1100:850};
}
function tagInterruptionWeight(p){return Math.max(0,Math.min(1,(p-.35)/.10,(.68-p)/.10));}
window.OfficeTagInterruption={stage:tagInterruptionStage,tracks:tagInterruptionTracks,weight:tagInterruptionWeight};
window.OfficeRingLabLive=function bootLive(rig,fail){
const $=id=>document.getElementById(id),{wrestlerLook,managerLook,presentationStature,ringAge,applyPortraitCloth,cameraEnvelope,pinCameraStrength,namedFinishCue,broadcastBounds,broadcastFocus,broadcastPrediction,broadcastCamera,crowdFlashPoint,drawCrowdFlash,softenEnvironment,venueProfile,venueSeats,spectatorRandom,seating,crowdMood,crowdPose,crowdMix,crowdCue,venueArchitecture,shadeVenue,paintSpectator,environmentShape,environmentPaint}=window.OfficeRingLabShared;
const motionQuery=window.matchMedia?.('(prefers-reduced-motion: reduce)'),reducedMotion=()=>!!motionQuery?.matches;
let drawRequest=null,timerDue=0,resumeDelay=50,hiddenResume=false,skipEntrance=false;
let broadcastView=null,broadcastAt=null;
const broadcastFuture={};
const beta=new URLSearchParams(window.OfficeOfflineRingQuery||location.search).get('beta')==='1';
const switchDisplay=beta&&new URLSearchParams(window.OfficeOfflineRingQuery||location.search).get('switchDisplay')==='1';let betaChoice=null,betaLast='',betaMoment='match',betaLines=[],betaSeeking=false,betaChoiceSerial=0,betaProduction=false,betaFinalReport=null,betaCareerPlay=false,betaJournal=[];

const D=window.OfficeData,E=window.OfficeMatch,G=window.OfficeGame,A=window.OfficeAfter;
// Tag matches: the legal pair are world.w and world.f, as in singles; each partner waits on
// the apron as world.wApron / world.fApron. A tag swaps the two actor objects, so a
// wrestler's look, portrait and position travel with them, never with the slot.
const TagE=window.OfficeTagMatch;let T=null;
// Lab only (never in the career broadcast): read-only positions of every actor, for checks.
if(!beta)window.OfficeRingLabInspect=()=>Object.fromEntries(Object.entries(world).filter(([,a])=>a.visible).map(([k,a])=>[k,{name:a.name||(k==='w'||k==='f'?M?.[k]?.short:k),workerId:a.workerId||null,x:Math.round(a.x),y:Math.round(a.y),to:[Math.round(a.tx),Math.round(a.ty)],pose:a.pose}]));
if(!D||!E||!G||!A)throw Error('Production engine did not initialise');
const canvas=$('arena'),ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
// Switch-only canvas profile: retain original 2x backing for High/Standard;
// Low halves both dimensions (75% fewer backing pixels), not logical coordinates.
function switchQuality(value){
 if(!switchDisplay||!['high','standard','low'].includes(value))return;
 const scale=value==='low'?1:2,width=480*scale,height=272*scale;
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;ctx.imageSmoothingEnabled=false;}
 canvas.dataset.graphicsQuality=value;requestDraw();
}
const col={w:'#f1ce76',f:'#d1e9f4',ref:'#e3e5e9'};
const ring={l:280,r:690,t:151,b:413};
const curtain={x:484,y:21};
let officialPin=null,refSignal=null,refTrack=null,visualCondition={w:null,f:null},crowdPulse=null,crowdLevel=0,cornerActors={},cornerAction=null;
let tagSlap=null,tagBarrier=null,tagInterruption=null,tagPendingInterruption=null,tagActiveTandem=null,pendingTandem=null;
let rigAnim=null,rigStart=0,rigPrevious=null,rigLead='w',rigDuration=1,rigHeld=null,rigPausedAt=null;let M=null,c=null,after=null,afterSeen=0,seq=0,buffer=[],timer=0,paused=false,active=false,waiting=false,mode='idle',entered=0,seenEvent=null,totalEvents=0,gen=0,banks=[],speech=null,impact=null,refPose='stand',lastMove='',lastEvent=null,afterChoice=null;
let world={w:makeActor('w'),f:makeActor('f'),ref:makeActor('ref')};
let afterCues=new Map(),afterShown=0,afterVisual='';
 let championship=null;
let nearFlash=null,lastNearFlash=-Infinity,seenNearFlash=new WeakSet(),nearFlashIndex=0,cameraPulses=[];
let audience=seating(null);let skinToken=0,warmToken=0;const skinRequests=new Map(),warmedPaths=new Set(),crowdRequests=new Map(),crowdHeadCache=new Map();
if(typeof window.addEventListener==='function')window.addEventListener('message',e=>{
 if(e.source!==window.parent||e.origin==='null'||e.data?.type!=='ring-skin-result')return;
 const crowd=crowdRequests.get(e.data.token);
 if(crowd&&crowd.path===e.data.path){crowdRequests.delete(e.data.token);clearTimeout(crowd.timeout);const head=rig.makePortraitHead(e.data.head);const skin=/^#[0-9a-f]{6}$/i.test(e.data.skin||'')?e.data.skin:null;const look=head?{head,skin}:null;if(look)crowdHeadCache.set(crowd.path,look);crowd.resolve(look);return;}
 const p=skinRequests.get(e.data.token);if(!p||e.data.path!==p.path)return;
 skinRequests.delete(e.data.token);clearTimeout(p.timeout);
 if(Object.values(world).includes(p.actor)&&p.actor.look.portraitPath===p.path){
  const look=p.actor.look,head=rig.makePortraitHead(e.data.head);
  if(/^#[0-9a-f]{6}$/i.test(e.data.skin||'')){look.skin=e.data.skin;look.skinSource='displayed portrait';}
  if(head){look.portraitHead=head;look.headSource='displayed portrait';look.rearProfile=rig.portraitRearProfile(e.data.head,look,e.data.hair);}
  applyPortraitCloth(look,e.data.cloth);
  if(p.img)p.img.title=head?'Ring head sampled from this exact portrait':look.skinSource==='displayed portrait'?'Portrait skin colour; fallback head':'Portrait sample unavailable; using appearance palette';
  requestDraw();
 }
 p.resolve();
});
// Portrait assets are presentation-only, never registered as wrestlers or managers.
function crowdPortraitPool(state){
 const portraits=window.OfficePortraits,arrived=new Set((state?.academy?.arrived||[]).map(w=>w.id));
 const active=new Set([M?.w?.id,M?.f?.id,...(state?.roster||[]).map(w=>w.id),...(state?.free||[]).map(w=>w.id),...Object.keys(state?.worldV4?.personnel||{})]);
 for(const actor of Object.values(cornerActors))if(actor.look?.id)active.add(actor.look.id);
 const selected='player-manager-'+String((Number(state?.identity?.portrait)||0)+1).padStart(2,'0');
 const usedStaff=new Set([selected,...Object.values(cornerActors).map(a=>a.look?.portraitKey)]);
 const pool=[];
 for(const person of window.OfficeAcademyRegister||[]){
  if(arrived.has(person.id)||active.has(person.id)||D.REGISTRY?.has(person.id))continue;
  const path=portraits?.portraitFrame(person.id,'young')?.fileUrl;if(path)pool.push({id:person.id,path});
 }
 for(const id of Object.keys(window.OfficeAgePortraitCells||{})){
  if(!/^player-manager-\d\d$/.test(id)||usedStaff.has(id))continue;
  const path=portraits?.portraitCell({key:id},state)?.fileUrl;if(path)pool.push({id,path});
 }
 return pool;
}
function crowdPortraitRequest(path){
 if(crowdHeadCache.has(path))return Promise.resolve(crowdHeadCache.get(path));
 return new Promise(resolve=>{
  const token=++skinToken,timeout=setTimeout(()=>{crowdRequests.delete(token);resolve(null);},6000);
  crowdRequests.set(token,{path,resolve,timeout});window.parent.postMessage({type:'ring-skin-request',token,path},'*');
 });
}
function loadCrowdPortraits(target,matchGen,state){
 // Seeded shuffle, without replacement. If seats outnumber portraits, the
 // remaining fans retain their own procedural faces. No match RNG is touched.
 const pool=crowdPortraitPool(state).map((p,i)=>({...p,order:spectatorRandom(target.seed,i+4100)})).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
 const seats=[...target.occupied].sort((a,b)=>spectatorRandom(target.seed,a+4500)-spectatorRandom(target.seed,b+4500)||a-b);
 const jobs=seats.slice(0,pool.length).map((seat,i)=>({person:target.people[seat],path:pool[i].path}));
 let next=0;
 async function worker(){while(gen===matchGen&&next<jobs.length){
  const job=jobs[next++],look=await crowdPortraitRequest(job.path);
  if(gen!==matchGen)return;
  if(look){job.person.head=look.head;job.person.portraitSkin=look.skin;requestDraw();}
 }}
 // Keep this off the match startup critical path and bound in-flight requests.
 for(let i=0;i<4;i++)worker().catch(()=>{});
}
function selectedAgePreview(){return $('agePreview').value;}
function warmSelectedPortraits(){
 const portraits=window.OfficePortraits;
 if(!portraits?.portraitCell)return;
 for(const id of [$('worker').value,$('opponent').value,$('workerPartner')?.value,$('opponentPartner')?.value]){
  const worker=D.TALENT.find(x=>x.id===id)||D.FOES.find(x=>x.id===id);
  if(!worker)continue;
  // Warm the same age-specific asset that will be shown in this lab bout.
  const path=ringAge({...worker,key:'wrestler:'+id,type:'wrestler'},null,selectedAgePreview()).portrait?.fileUrl;
  if(path&&!warmedPaths.has(path)){warmedPaths.add(path);window.parent.postMessage({type:'ring-skin-request',token:--warmToken,path},'*');}
 }
}
// Match-local gear overrides never alter portrait identity or the career wardrobe.
function applyMatchGear(){
 const q=M?.gearPlan;if(!q)return;
 const w=world.w.look,f=world.f.look;if(!w||!f)return;
 const set=(look,base,trim,cut=look.attire?.cut)=>{look.base=base;look.trim=trim;look.attire={...look.attire,base,trim,cut,authored:true};};
 if(q.gear==='borrow'||q.gear==='borrow_tight'){
  set(w,f.base,f.trim,w.covered?'twoPiece':f.attire?.cut);w.attire={...w.attire,pattern:f.attire?.pattern,details:f.attire?.details};w.borrowedName=M.f.short;w.tightGear=q.gear==='borrow_tight';
 }else if(q.gear==='tracksuit'){
  set(w,'#384b60','#d7dadb','tights');w.tracksuit=true;
 }else if(q.gear==='shop'){
  set(w,'#45bfaf','#c2e4da',w.covered?'twoPiece':'trunks');
 }
 for(const side of ['w','f'])if(q.brown?.[side]&&(side!=='w'||!q.gear)){const look=world[side].look;set(look,'#795338','#c8a478',look.covered?'twoPiece':'trunks');}
 if(q.contrast==='w'||q.contrast==='f'){
  const look=world[q.contrast].look,other=world[q.contrast==='w'?'f':'w'].look;
  const palette=[['#a44149','#e8d4a6'],['#34598f','#d8e3ee'],['#b69b42','#342d25'],['#435846','#d5e0cc']];
  const rgb=h=>[1,3,5].map(i=>parseInt((h||'#606060').slice(i,i+2),16));
  const dist=(a,b)=>rgb(a).reduce((n,x,i)=>n+(x-rgb(b)[i])**2,0);
  const [base,trim]=palette.sort((a,b)=>dist(b[0],other.base)-dist(a[0],other.base))[0];set(look,base,trim);delete look.borrowedName;delete look.tightGear;
 }
 if(q.contrast==='tape')w.redTape=true;
 if(q.knock==='strap')w.strappedPart=q.part;
}
function paintMatchWrestler(frame,side,look,name,options){
 rig.wrestler(frame,side,look,name,options);
 if(!look)return;
 const draw=(a,b,c,width)=>line(a.x,a.y,b.x,b.y,c,width);
 const mid=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
 const band=(a,b,t,c,width=5)=>{const p=mid(a,b,t),v=Math.hypot(b.x-a.x,b.y-a.y)||1,dx=(b.y-a.y)/v*width/2,dy=-(b.x-a.x)/v*width/2;line(p.x-dx,p.y-dy,p.x+dx,p.y+dy,c,2);};
 if(look.tracksuit){
  const width=look.physique?.arm||4;
  draw(frame.hip,frame.shoulder,look.base,look.physique?.waist||10);
  draw(frame.hip,frame.shoulder,look.trim,1);
  for(const arm of frame.arms){draw(arm[0],arm[1],look.base,width);draw(arm[1],mid(arm[1],arm[2],.77),look.base,width);draw(arm[0],arm[1],look.trim,1);}
 }
 if(look.borrowedName){const p=mid(frame.hip,frame.shoulder,.15);label(look.borrowedName.slice(0,5),p.x,p.y+1,look.trim,4);}
 if(look.tightGear){const p=mid(frame.hip,frame.shoulder,.30);band(frame.hip,frame.shoulder,.30,look.trim,look.physique?.waist||8);}
 if(look.redTape)band(frame.arms[1][1],frame.arms[1][2],.75,'#dc383d',6);
 const part=look.strappedPart;
 if(part){
  if(/knee|hamstring|ankle/.test(part)){const leg=frame.legs[0];band(leg[0],leg[1],part==='left hamstring'?.55:.92,'#e9e5d9',7);if(part!=='left hamstring')band(leg[1],leg[2],part==='ankle'?.85:.12,'#e9e5d9',7);}
  else if(part==='shoulder'){band(frame.arms[0][0],frame.arms[0][1],.15,'#e9e5d9',7);band(frame.arms[0][0],frame.arms[0][1],.40,'#d2cdc4',6);}
  else if(part==='neck')band(frame.shoulder,frame.head,.25,'#e9e5d9',7);
  else{band(frame.hip,frame.shoulder,.34,'#e9e5d9',10);band(frame.hip,frame.shoulder,.47,'#d2cdc4',10);}
 }
}
function assignLook(side,worker){
 const a=world[side],portraits=window.OfficePortraits,model={...worker,key:'wrestler:'+worker.id,type:'wrestler'};
 a.look=wrestlerLook(worker,side,G.S,E,selectedAgePreview());
 const img=$(side+'Portrait'),portraitPath=a.look.portraitPath;
 img.hidden=false;img.title='Ring appearance from fallback palette';
 const fallback=()=>{img.onerror=()=>{img.hidden=true};try{img.src=portraits.asData(model)}catch(_){img.hidden=true}};
 img.onerror=fallback;
 if(!portraitPath){fallback();return Promise.resolve();}
 if(window.OfficeOfflineRingAsset)return Promise.all([window.OfficeOfflineRingAsset(portraitPath,'image').then(src=>{img.src=src;},fallback),requestPortraitLook(a,img)]);
 img.src=portraitPath;
 return requestPortraitLook(a,img);
}
function requestPortraitLook(a,img=null){
 const path=a.look?.portraitPath;if(!path)return Promise.resolve();
 return new Promise(resolve=>{
  const token=++skinToken,side=a.side;
  const timeout=setTimeout(()=>{skinRequests.delete(token);if(world[side]===a&&img)img.title='Portrait sample unavailable; using appearance palette';resolve();},1800);
  skinRequests.set(token,{side,actor:a,resolve,timeout,path,img});
  window.parent.postMessage({type:'ring-skin-request',token,path},'*');
 });
}

// Original procedural sound effects. Dedicated to the public domain under
// CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/
// No recordings, third-party samples, network requests or match RNG calls.
const sfx=window.OfficeRingLabAudio(()=>M),sfxToggle=$('sfx');
sfxToggle.onchange=()=>{const on=sfx.enable(sfxToggle.checked);sfxToggle.checked=on;if(on)sfx.run(active&&!paused&&!waiting&&!document.hidden);requestDraw();};
// A single transient TV control, inside the sandbox for direct user input.
let betaSkip=null,betaAudioGate=null,audioPending=false;
function betaSound(on){sfxToggle.checked=on;sfxToggle.onchange();betaPublish();}
function retryBetaAudio(){if(sfx.enabled&&/blocked|music unavailable/i.test($('sfxState').textContent))betaSound(true);}
if(beta){
 betaAudioGate=document.createElement('div');betaAudioGate.id='betaAudioGate';betaAudioGate.hidden=true;betaAudioGate.setAttribute('role','dialog');betaAudioGate.setAttribute('aria-labelledby','betaAudioTitle');
 betaAudioGate.innerHTML='<div class="audio-start-card"><b id="betaAudioTitle">Match sound</b><p id="betaAudioHelp">Enable entrance music, crowd and ring sounds.</p><button type="button" id="betaAudioStart">Start with sound</button><button type="button" id="betaAudioSilent">Play without sound</button></div>';
 canvas.parentElement.append(betaAudioGate);
 betaSkip=document.createElement('button');betaSkip.id='betaSkipEntrance';betaSkip.type='button';betaSkip.textContent='Skip entrances';betaSkip.hidden=true;
 betaSkip.onclick=()=>{retryBetaAudio();skipEntrances();betaPublish();};canvas.parentElement.append(betaSkip);
 canvas.addEventListener('click',retryBetaAudio);
 const audioStatus=$('sfxState');
 if(audioStatus&&typeof MutationObserver==='function')new MutationObserver(betaPublish).observe(audioStatus,{childList:true,characterData:true,subtree:true});
}
if(typeof window.addEventListener==='function')window.addEventListener('pagehide',()=>sfx.run(false));
function makeActor(side){return {side,x:curtain.x,y:curtain.y,tx:curtain.x,ty:curtain.y,angle:0,pose:'stand',visible:side==='ref',walk:false,fromX:curtain.x,fromY:curtain.y,start:0,duration:1,face:1,travel:0,path:null,lastPose:null,handoff:null};}
let arenaLighting='normal',ringVisual={},bellSignal=null,stipVisual={score:null,scene:null,debris:[]},litEntrant=null;
function resetWorld(){tagSlap=null;tagBarrier=null;tagInterruption=null;tagPendingInterruption=null;tagActiveTandem=null;pendingTandem=null;litEntrant=null;arenaLighting='normal';ringVisual={};stipVisual={score:null,scene:null,debris:[]};bellSignal=null;broadcastView=null;broadcastAt=null;broadcastFuture.anim=null;broadcastFuture.future=null;cameraPulses=[];nearFlash=null;lastNearFlash=-Infinity;seenNearFlash=new WeakSet();nearFlashIndex=0;world={w:makeActor('w'),f:makeActor('f'),ref:makeActor('ref')};Object.assign(world.ref,{x:475,y:214,tx:475,ty:214,fromX:475,fromY:214});speech=null;impact=null;refPose='stand';officialPin=null;refSignal=null;refTrack=null;visualCondition={w:null,f:null};crowdPulse=null;crowdLevel=0;cornerActors={};cornerAction=null;}
resetWorld();
function move(side,x,y,pose='stand',duration=450,waypoints=[]){
 const a=world[side],now=paused?(rigPausedAt??performance.now()):performance.now();
 // For tag actors, sample the actual clock before replacing a movement.
 // Do not sample hidden legal actors while the graph owns their pose.
 if(T&&a.visible&&(a.tandemTrack||mode==='live'&&(!rigAnim||a.teamSide))){
  updateActor(a,now);const sk=presentationPose(a,now);
  const p=unproject(sk.ground.x,sk.ground.y);a.x=p[0];a.y=p[1];a.lastPose=sk.r;
  a.handoff={r:sk.r,at:now};
 }
 a.entranceTrack=null;a.entranceZ=0;a.tandemTrack=null;a.tagEntryPose=null;
 if(a.visible&&!a.handoff&&a.lastPose)a.handoff={r:a.lastPose,at:now};
 // Carry the phase of the last displayed gait across consecutive paths,
 // including a walk-to-run change. Standstill/gesture paths start fresh.
 a.gaitOffset=a.walk&&gaitPose(a.pose)&&gaitPose(pose)?((gaitPhase(a)/(Math.PI*2))%1+1)%1:0;
 a.turnDistance=Infinity;a.depthRatio=0;
 a.visible=true;a.fromX=a.x;a.fromY=a.y;a.tx=x;a.ty=y;a.start=now;a.duration=duration/Number($('speed').value);
 a.path=[[a.x,a.y],...waypoints,[x,y]].filter((p,i,all)=>i===0||p[0]!==all[i-1][0]||p[1]!==all[i-1][1]);
 a.lengths=a.path.slice(1).map((p,i)=>Math.hypot(p[0]-a.path[i][0],p[1]-a.path[i][1]));
 a.screenLengths=a.path.slice(1).map((p,i)=>{const v=point(...p),u=point(...a.path[i]);return Math.hypot(v[0]-u[0],v[1]-u[1]);});
 a.screenDepthRatios=a.path.slice(1).map((p,i)=>{const v=point(...p),u=point(...a.path[i]);return Math.abs(v[1]-u[1])/Math.max(1e-6,a.screenLengths[i]);});
 a.turns=sharpTurns(a.path,a.lengths);
 a.distance=a.lengths.reduce((sum,n)=>sum+n,0);a.screenDistance=a.screenLengths.reduce((sum,n)=>sum+n,0);a.travel=0;a.walk=a.screenDistance>=5;a.pose=pose;
}
let entranceCues={w:'normal',f:'normal'};
// Keep ordinary silent entrances short. Stunts need readable beats even
// without music; compute the duration once per entrant, not per frame.
function entranceDuration(q,sound,skip,meeting=false){
 if(skip)return 250;
 if(sound)return 12000;
 if(meeting)return 8500;
 if(!q)return 2800;
 if(['rope_descent','abseil','wall_bars','deckchair','bar_cart','trainees','conga','jury','mic','phone','letter','contract','intro_card','spanner','measure','encore','crowd_entry','bell_intro','human_steps'].includes(q.kind))return 8000;
 return 5500;
}
function entranceMs(side=litEntrant){
 return entranceDuration(M?.entranceScripts?.[side],sfx.enabled,skipEntrance,side==='w'&&['w','f'].some(s=>M?.entranceScripts?.[s]?.kind==='letter'));
}
function entranceSide(l){if(mode!=='entrance'||l.t!=='00:00')return null;if(T&&['w','f'].includes(l.tagEntranceSide))return l.tagEntranceSide;if(l.text.startsWith(M.f.name+' comes out first.'))return 'f';if(l.text.startsWith('Here comes '+M.w.name+'.'))return 'w';return null;}
function cornerHome(side,i=0){return side==='w'?[249-i*32,350+i*21]:[732+i*36,344+i*25];}
function cornerRoute(side){return [[side==='w'?193:786,113],[side==='w'?193:786,337]];}
function cornerDestination(side,index,own,foe,beat){
 // Two separate lanes, outside the apron and clear of the timekeeper,
 // commentary desk and entrance steps. React to nearby floor action.
 const left=side==='w',x=left?(index?216:249):(index?772:734),home=cornerHome(side,index);
 const y=Math.max(left?337:307,Math.min(left?381:410,home[1]+Math.sin(beat*.9+index*1.8)*24+(own.y-home[1])*.20));
 const options=[[x,y],[x,Math.min(left?382:420,y+24)],[x,Math.max(left?332:305,y-26)]];
 return options.sort((a,b)=>Math.min(...[own,foe].map(p=>Math.hypot(b[0]-p.x,b[1]-p.y)))-Math.min(...[own,foe].map(p=>Math.hypot(a[0]-p.x,a[1]-p.y))))[0];
}
function cornerRoutine(now,resolved,mood){
 if(paused||!active||mode!=='live')return;
 const pos=side=>{if(resolved){const sk=side===rigLead?resolved.a:resolved.d,p=unproject(sk.ground.x,sk.ground.y);return{x:p[0],y:p[1]};}return world[side];};
 for(const a of Object.values(cornerActors)){
  if(!a.visible||a.leaving||cornerAction?.key===a.side||now<a.start+a.duration)continue;
  const own=pos(a.teamSide),foe=pos(otherSide(a.teamSide)),home=cornerHome(a.teamSide,a.cornerIndex);
  const inLane=a.teamSide==='w'?a.x>=193&&a.x<=260&&a.y>=332&&a.y<=382:a.x>=720&&a.x<=786&&a.y>=300&&a.y<=420;
  const nearby=Math.min(Math.hypot(a.x-own.x,a.y-own.y),Math.hypot(a.x-foe.x,a.y-foe.y))<46;
  if(inLane&&!nearby&&a.nextPatrol&&now<a.nextPatrol)continue;
  const beat=(a.patrolBeat||0)+1;a.patrolBeat=beat;
  const dest=cornerDestination(a.teamSide,a.cornerIndex,own,foe,beat);
  a.nextPatrol=now+(1100+(beat%3)*350)/Number($('speed').value);
  if(!inLane&&a.x>266&&a.x<704){
   move(a.side,...dest,'stand',900,[[a.teamSide==='w'?260:710,a.y],[a.teamSide==='w'?260:710,home[1]]]);
  }else if(Math.hypot(dest[0]-a.x,dest[1]-a.y)>9){
   move(a.side,...dest,'stand',nearby?600:950);
  }else{
   const ownDown=resolved&&((a.teamSide===rigLead?resolved.a:resolved.d).r.angles[0]**2>2400);
   const pose=ownDown?'talk':mood.wave>.4?'celebrate':beat%3===0?'talk':'guard';
   move(a.side,a.x,a.y,pose,650);
  }
 }
}
function addCorner(key,side,name,worker=null,teamId=null){
 if(!name||cornerActors[key])return;
 const a=makeActor(key);a.teamSide=side;a.name=name;a.manager=key.endsWith('Manager');a.cornerIndex=key.endsWith('Second')?1:0;a.look=worker?wrestlerLook(worker,side,G.S,E,selectedAgePreview()):managerLook(side,G.S?.identity,teamId,G.S,selectedAgePreview());
 cornerActors[key]=a;world[key]=a;
}
function setupCorners(){
 addCorner('wManager','w',M.o.identity?.manager);
 const own=M.sheet?.corner,rival=M.rivalCorner;
 if(own)addCorner('wSecond','w',own.short,G.W(own.id));
 if(rival){addCorner('fManager','f',rival.manager,null,rival.teamId);if(rival.second)addCorner('fSecond','f',rival.second.short,G.F(rival.second.id)||D.findWrestler(rival.second.id));}
}
function escort(side){
 Object.values(cornerActors).filter(a=>a.teamSide===side&&a.manager).forEach((a,i)=>{
  Object.assign(a,{x:484+(i?18:-18),y:38+i*13,tx:484,ty:38});
  move(a.side,...cornerHome(side,a.cornerIndex),'stand',entranceMs(side)-120,cornerRoute(side));
 });
}
function leaveCorner(a){if(!a?.visible)return;a.leaving=true;move(a.side,484,28,'stand',2200,[[a.teamSide==='w'?193:786,337],[a.teamSide==='w'?193:786,113],[484,113]]);}
function cornerLine(l){
 const t=l.text||'',own=M.sheet?.corner,rival=M.rivalCorner,clock=paused?(rigPausedAt??performance.now()):performance.now();
 // Seconds are backstage until the actual engine announcement.
 for(const key of ['wSecond','fSecond']){
  const a=cornerActors[key];if(!a||a.visible||a.leaving)continue;
  if(t.startsWith(a.name+' ')&&/comes out|takes up|at ringside|joins|walks down|walks out in|in the corner|at the back of/i.test(t)){
   Object.assign(a,{x:484,y:28,tx:484,ty:28});move(key,...cornerHome(a.teamSide,a.cornerIndex),'stand',1550,cornerRoute(a.teamSide));return 1650;
  }
 }
 const candidates=[['wSecond',own?.short],['fSecond',rival?.second?.short],['fManager',rival?.manager]].filter(([key,name])=>name&&cornerActors[key]?.visible&&!cornerActors[key].leaving);
 // Match the actor of the actual narration, not another name mentioned later.
 const named=candidates.find(([key,name])=>t.startsWith(name+' '))||candidates.find(([key,name])=>t.includes(name+' is thrown out')||t.includes(name+' is back in the crowd'));
 if(/second official comes running/i.test(t)){if(cornerAction?.kind==='refbump'){cornerAction.replace=true;Object.assign(world.ref,{x:484,y:28,lastPose:null,handoff:null});move('ref',475,214,'stand',1500,[[484,113],[250,113],[250,405],[302,388]]);}return 1550;}
 if(/official is down/i.test(t)&&own?.job==='refbump'){
  releaseRig(clock);move('ref',world.ref.x,world.ref.y,'down',250);cornerAction={kind:'refbump',at:clock,span:2400/Number($('speed').value)};return 1200;
 }
 if(!named)return 0;
 const [key]=named,a=cornerActors[key],side=a.teamSide,home=cornerHome(side,a.cornerIndex);
 if(/thrown out|points to the back/i.test(t)){leaveCorner(a);cornerAction=null;return 2200;}
 if(/back in the crowd/i.test(t)){move(key,...home,'stand',850,[[side==='w'?270:700,home[1]]]);cornerAction=null;return 950;}
 if(/comes over the barrier.*lays out/i.test(t)){
  releaseRig(clock);const victim=side==='w'?'f':'w',v=world[victim];updateActor(v,clock);
  const x=Math.max(320,Math.min(650,v.x)),y=Math.max(205,Math.min(365,v.y));
  move(key,x+(side==='w'?-23:23),y,'strike',550,[[side==='w'?270:700,y]]);
  move(victim,x,y,'down',650);cornerAction={kind:'runin',key,victim,at:clock,span:1100/Number($('speed').value)};return 1150;
 }
 if(/is over the barrier.*referee turns/i.test(t)){move(key,side==='w'?265:705,home[1],'guard',500);cornerAction={kind:'distract',key,at:clock,span:1000/Number($('speed').value)};return 1000;}
 if(/apron|referee by the sleeve|referee.s face/i.test(t)&&/shout|argue|sleeve|face/i.test(t)){move(key,side==='w'?267:704,home[1],'talk',450);cornerAction={kind:'distract',key,at:clock,span:1800/Number($('speed').value)};return 900;}
 if(/screaming instructions/i.test(t)){move(key,...home,'talk',400);a.nextPatrol=clock+800/Number($('speed').value);return 800;}
 return 0;
}
// Time-normalized entrance-only tracks. The last key is always the ordinary
// ring arrival, even on failure; skips and restores settle to that endpoint.
// Both the ordinary entrance and its impersonation use this exact
// routine when a copy stunt is booked. Identity stays with the actor.
function signatureEntrance(side,worker,old=false){
 const variants=['shoulderRoll','salute','taunt','wave'],id=String(worker?.id||worker?.name||worker?.short||'');
 const signature=[...id].reduce((n,ch)=>n+ch.charCodeAt(0),0)%variants.length;
 const pose=variants[(signature+(old?1:0))%variants.length];
 const end=side==='w'?[356,345]:[613,220],P=(t,x,y,pose='stand',z=0)=>({t,x,y,pose,z});
 return [P(0,484,29),P(.18,484,113,pose),P(.32,484,113,pose),P(.49,250,113),P(.65,250,290,old?'propRead':pose),P(.80,250,405),P(.88,302,388),P(1,...end)];
}
function entranceTrack(side,q){
 const end=side==='w'?[356,345]:[613,220],k=q.kind,ok=q.ok;
 const P=(t,x,y,pose='stand',z=0)=>({t,x,y,pose,z});
 const start=P(0,484,29),hall=P(.18,484,113),aisle=P(.4,250,113),floor=P(.78,250,405),steps=P(.88,302,388),finish=P(1,...end);
 const path=(...keys)=>[/Ride$/.test(keys[0]?.pose||'')?{...start,pose:keys[0].pose,z:keys[0].z}:start,...keys,finish];
 const pause=(pose='point')=>path(P(.18,484,113),P(.36,250,113),P(.57,250,220,pose),P(.68,250,220,pose),P(.87,302,388));
 switch(k){
 case 'fire_doors':return ok?[P(0,920,100),P(.25,798,113,'celebrate'),P(.60,732,335),P(.83,695,383),finish]:[P(0,920,100),P(.22,798,113,'propListen'),P(.42,798,113,'point'),P(.60,732,240,'openhands'),P(.83,695,383),finish];
 case 'crowd_entry':return ok?[P(0,99,180,'seatedCrowd'),P(.16,99,180,'stand'),P(.28,99,180,'coatShed'),P(.46,181,210,'aerial',14),P(.58,250,260,'climbLand'),P(.84,302,388),finish]:[P(0,70,180,'stand'),P(.18,99,180,'propRead'),P(.35,99,180,'offer'),P(.50,145,135,'point'),P(.64,181,135,'coatShed'),P(.84,302,388),finish];
 case 'rope_descent':
  return ok?[P(0,223,345,'ropeMount',84),P(.16,223,345,'ropeSlide',76),P(.43,223,345,'ropeSlide',35),P(.57,223,345,'ropeSlide',7),P(.65,223,345,'climbLand',0),P(.74,249,365,'entranceRoll',0),P(.82,260,385,'stand'),steps,finish]:
   [P(0,223,345,'ropeMount',84),P(.15,223,345,'ropeCheck',84),P(.28,223,345,'ropeCheck',84),P(.40,192,345,'stand',84),P(.63,253,345,'run',0),P(.82,250,405,'run'),steps,finish];
 case 'abseil':
  return ok?[P(0,222,342,'climbWave',79),P(.14,222,342,'climbWave',79),P(.36,222,342,'abseilStep',49),P(.56,222,342,'abseilStep',19),P(.67,222,342,'climbLand',0),P(.75,222,342,'wave'),P(.83,250,405),steps,finish]:
   [P(0,222,342,'climbWave',79),P(.28,222,342,'abseilStep',40),P(.43,222,342,'climbStuck',40),P(.59,222,342,'climbStuck',40),P(.70,222,342,'ladderClimb',19),P(.79,222,342,'ladderClimb',0),P(.87,250,405),steps,finish];
 case 'wall_bars':
  return ok?[P(0,224,190,'wallReach',30),P(.18,224,215,'wallTraverse',30),P(.60,224,354,'wallTraverse',30),P(.72,264,383,'climbDrop',23),P(.80,290,388,'climbLand',0),P(.88,302,388),finish]:
   [P(0,224,190,'wallReach',30),P(.36,224,265,'wallTraverse',30),P(.49,224,265,'climbStuck',30),P(.61,224,265,'climbStuck',30),P(.77,224,265,'ladderClimb',0),P(.84,250,405),steps,finish];
 case 'diagonal':return ok?path(P(.25,335,113),P(.68,250,345),steps):path(P(.25,335,113),P(.43,760,255,'point'),P(.60,760,255,'point'),P(.86,695,388));
 case 'bag':return ok?[P(0,914,100,'propShoulder'),P(.3,798,113,'propShoulder'),P(.55,732,240,'propShoulder'),P(.85,695,388,'propCarry'),finish]:[P(0,914,100,'propShoulder'),P(.22,798,113,'point'),P(.42,798,113,'offer'),P(.55,798,113,'offer'),P(.85,695,388),finish];
 case 'encore':return path(P(.14,484,113,'openhands'),P(.26,484,113,'kneel'),P(.40,484,29),P(.54,484,29,ok?'celebrate':'stand'),P(.66,250,113),P(.88,302,388));
 case 'blackout':return ok?path(P(.12,484,113,'point'),P(.48,250,405,'run'),P(.66,...end,'stand'),P(.88,...end,'celebrate')):
  path(P(.12,484,113,'point'),P(.32,250,113,'run'),P(.47,302,388,'ropeCaught'),P(.67,302,388,'ropeCaught'),P(.81,330,373,'stand'),P(.9,...end,'stand'));
 case 'blackout_torch':return path(P(.12,484,113,'point'),P(.26,484,113,'openhands'),P(.48,250,113,'stand'),P(.7,250,355,'stand'),steps);
 case 'smoke':return ok?path(P(.16,484,113,'stand'),P(.30,484,113,'celebrate'),P(.52,250,113),P(.76,250,385),steps):
  path(P(.14,484,113,'stand'),P(.27,484,113,'smokeCough'),P(.41,484,65,'smokeCough'),P(.53,484,29,'stand'),P(.62,484,29,'stand'),P(.72,250,113,'run'),P(.86,302,388,'stand'));
 case 'statues':return ok?path(P(.15,484,113),P(.30,484,113,'point'),P(.43,250,113),P(.60,250,113,'stand'),P(.72,250,300),P(.85,250,300,'wave'),steps):path(hall,aisle,P(.51,250,245,'stand'),P(.75,250,245,'stand'),P(.86,302,388));
 case 'handshakes':return path(hall,P(.3,250,113,'offer'),P(.42,200,200,'offer'),P(.55,200,270,'offer'),P(.70,200,330,ok?'wave':'openhands'),steps);
 case 'copy_walk':return ok?signatureEntrance(side,q.opponent||{}):signatureEntrance(side,q.opponent||{},true);
 case 'phone_torches':return path(hall,aisle,P(.70,250,365,ok?'run':'kneel'),P(.87,302,388,ok?'aerial':'kneel',ok?23:0));
 case 'human_steps':return ok?path(hall,aisle,P(.58,250,360,'run'),P(.68,265,378,'climbDrop',11),P(.78,287,388,'aerial',23),P(.88,302,388,'climbLand')):path(hall,aisle,P(.59,250,360,'run'),P(.68,267,378,'down'),P(.78,267,378,'kneel'),steps);
 case 'scooter':return ok?path(P(.18,484,113,'scooterRide',18),P(.38,250,113,'scooterRide',18),P(.68,250,365,'scooterRide',18),P(.77,250,385,'scooterRide',18),P(.84,266,395,'stand'),steps):path(P(.18,484,113,'scooterRide',10),P(.34,250,113,'scooterRide',10),P(.49,250,240,'scooterRide',10),P(.59,250,240,'point'),P(.79,250,385,'transportPush'),P(.87,302,388,'stand'));
 case 'bmx':return ok?path(P(.18,484,113,'bikeRide',11),P(.38,250,113,'bikeRide',11),P(.68,250,365,'bikeRide',11),P(.78,250,385,'bikeRide',11),P(.85,268,395,'stand'),steps):path(P(.18,484,113,'bikeRide',9),P(.38,250,113,'bikeRide',9),P(.49,250,245,'bikeRide',9),P(.58,250,245,'kneel'),P(.71,250,245,'point'),P(.82,250,365,'stand'),steps);
 case 'pallet':return ok?path(P(.18,484,113,'palletRide',6),P(.36,250,113,'palletRide',6),P(.69,250,365,'palletRide',6),P(.78,250,385,'palletRide',6),P(.85,268,395,'stand'),steps):path(P(.18,484,113,'palletRide',6),P(.35,250,113,'palletRide',6),P(.62,250,405,'palletRide',6),P(.70,282,405,'down'),P(.78,268,405,'kneel'),P(.88,302,388,'stand'));
 case 'pony':return ok?path(P(.2,484,113,'ponyRide',12),P(.4,250,113,'ponyRide',12),P(.7,250,355,'ponyRide',12),P(.78,250,375,'ponyRide',12),P(.86,267,394,'stand'),steps):path(P(.18,484,113,'ponyRide',12),P(.36,250,113,'ponyRide',12),P(.52,220,245,'ponyRide',12),P(.66,220,245,'ponyRide',12),P(.76,244,255,'stand'),P(.88,302,388,'stand'));
 case 'litter':return ok?path(P(.2,484,113,'litterRide',17),P(.4,250,113,'litterRide',17),P(.7,250,370,'litterRide',17),P(.79,250,390,'litterRide',17),P(.85,267,395,'stand'),steps):path(P(.2,484,113,'litterRide',17),P(.4,250,113,'litterRide',17),P(.67,250,385,'litterRide',17),P(.76,250,385,'litterRide',3),P(.85,270,395,'stand'),steps);
 case 'bar_cart':return ok?path(P(.18,484,113,'transportPush'),P(.40,250,113,'transportPush'),P(.56,250,245,'offer'),P(.70,250,245,'aerial',18),P(.81,250,405),steps):path(P(.18,484,113,'transportPush'),P(.40,250,113,'transportPush'),P(.54,250,245,'transportPush'),P(.65,250,245,'chainTug'),P(.74,250,245,'offer'),steps);
 case 'boxes':return ok?path(P(.14,484,75,'run'),P(.26,484,125,'run'),P(.42,250,113,'run'),floor,steps):path(P(.14,484,75,'run'),P(.26,484,112,'down'),P(.45,484,112,'kneel'),P(.60,484,112,'offer'),P(.73,250,113),steps);
 case 'banner':return ok?path(P(.14,484,75,'run'),P(.26,484,125,'aerial',8),P(.43,250,113,'celebrate'),floor,steps):path(P(.14,484,75,'run'),P(.25,484,86,'chainTug'),P(.43,484,113,'kneel'),P(.58,250,113,'openhands'),floor,steps);
 case 'deckchair':return ok?path(P(.12,484,95,'chairBound'),P(.36,484,95,'chairBound'),P(.49,484,95,'stand'),P(.63,250,113),floor,steps):path(P(.12,484,95,'chairBound'),P(.35,484,95,'chairBound'),P(.50,250,113,'chairBound',6),P(.76,250,405,'chairBound',6),P(.86,302,388,'stand'));
 case 'skip_rope':return ok?path(P(.18,484,113,'skipBounce'),P(.40,250,113,'skipBounce'),P(.70,250,350,'skipBounce'),steps):path(P(.18,484,113,'skipBounce'),P(.40,250,113,'skipBounce'),P(.53,220,245,'skipBounce'),P(.64,220,245,'kneel'),P(.75,220,245,'offer'),steps);
 case 'scorecards':return path(hall,aisle,P(.64,250,350,'kneel'),P(.77,250,350,'scoreBridge'),P(.86,250,350,ok?'propRead':'openhands'),steps);
 case 'spanner':return ok?path(hall,aisle,P(.50,280,151,'propTwist'),P(.62,690,151,'propTwist'),P(.74,690,413,'propTwist'),P(.87,280,413,'propTwist')):path(hall,aisle,P(.60,280,413,'propTwist'),P(.74,280,413,'kneel'),P(.90,280,413,'propTwist'));
 case 'measure':return ok?path(hall,aisle,P(.50,280,151,'propMeasure'),P(.61,690,151,'propMeasure'),P(.74,690,413,'propMeasure'),P(.88,280,413,'propMeasure')):path(hall,aisle,P(.55,280,151,'propMeasure'),P(.72,280,151,'point'),P(.88,280,151,'openhands'));
 case 'padlock':return path(hall,aisle,P(.60,302,388,'kneel'),P(.75,302,388,'propTwist'),P(.90,302,388,ok?'raisehand':'offer'));
 case 'stone':return path(P(.18,484,113,'propHeavy'),P(.40,250,113,'propHeavy'),P(.68,250,365,'propHeavy'),P(.81,280,388,'kneel'),P(.93,280,388,ok?'stand':'point'));
 case 'cushion':{const [x,y]=side==='w'?[690,151]:[280,151];return path(hall,aisle,floor,P(.86,x,y,'offer'),P(.94,x,y,ok?'propPat':'openhands'));}
 case 'notice':{const [x,y]=side==='w'?[690,151]:[280,151];return path(hall,aisle,P(.70,302,388),P(.84,x,y,'offer'),P(.94,x,y,ok?'seatedCrowd':'propSearch',ok?19:0));}
 case 'timer':return path(hall,aisle,P(.64,250,350,'propCarry'),P(.78,280,388,'propTwist'),P(.90,280,388,ok?'offer':'point'));
 case 'bell_intro':return path(P(.16,484,95,'stand'),P(.40,484,95,ok?'salute':'openhands'),P(.56,250,113),floor,steps);
 case 'foghorn':return path(P(.16,484,95,'stand'),P(.30,484,95,ok?'taunt':'point'),P(.50,250,113),floor,steps);
 case 'whistle':return ok?path(P(.18,484,113,'whistleCall'),P(.40,250,113,'trainWalk'),P(.70,250,370,'trainWalk'),steps):path(P(.20,484,95,'propListen'),P(.42,484,95,'openhands'),P(.58,250,113,'groupBow'),P(.78,250,350,'wave'),steps);
 case 'bell':return path(P(.16,484,95,'raisehand'),P(.37,484,95,'raisehand'),P(.55,250,113,ok?'taunt':'point'),floor,steps);
 case 'flint':return path(P(.16,484,95,'propTwist'),P(.40,484,95,ok?'raisehand':'propTwist'),P(.54,484,95,ok?'celebrate':'offer'),P(.70,250,113),steps);
 case 'clock':return path(P(.15,484,95,'offer'),P(.28,484,95,'offer'),P(.48,484,95,ok?'stand':'propTwist'),P(.60,250,113),floor,steps);
 case 'static':return path(P(.16,484,95,'offer'),P(.42,484,95,ok?'raisehand':'propSearch'),P(.57,250,113),floor,steps);
 case 'foam':return path(P(.16,484,95,'propTwist'),P(.40,484,95,ok?'celebrate':'propRead'),P(.56,250,113,ok?'wave':'point'),floor,steps);
 case 'tellies':return path(P(.18,484,95,'stand'),P(.35,484,113,ok?'taunt':'point'),P(.51,250,113),floor,steps);
 case 'ice':return path(P(.14,484,95,'kneel'),P(.36,484,95,'propDip'),P(.48,484,95,ok?'raisehand':'offer'),P(.63,250,113),floor,steps);
 case 'inspection':return path(P(.16,484,95,'separate'),P(.32,484,95,'separate'),P(.49,484,95,ok?'raisehand':'offer'),P(.64,250,113),floor,steps);
 case 'chair':return path(P(.14,484,95,'seatedCrowd'),P(.43,484,95,'seatedCrowd'),P(.56,484,95,ok?'stand':'offer'),P(.69,250,113),steps);
 case 'ladder':return path(hall,aisle,P(.53,250,245,'ladderClimb',12),P(.66,250,245,'propSpeak',22),P(.76,250,245,ok?'wave':'propSpeak'),steps);
 case 'gavel':return path(P(.16,484,95,'raisehand'),P(.35,484,95,ok?'propTwist':'openhands'),P(.55,250,113),floor,steps);
 case 'clapper':return path(P(.18,484,95,'offer'),P(.34,484,95,ok?'celebrate':'chainTug'),P(.47,484,95,ok?'wave':'offer'),P(.62,250,113),floor,steps);
 case 'sunrise':return ok?path(hall,aisle,P(.60,250,270),floor,steps):path(hall,P(.33,250,113,'point'),P(.45,250,113,'stand'),P(.61,250,260,'stand'),floor,steps);
 case 'projector':return ok?path(hall,aisle,P(.61,250,270,'stand'),floor,steps):path(hall,P(.36,250,113,'point'),P(.53,250,113,'openhands'),P(.71,250,345),steps);
 case 'stars':return ok?path(hall,aisle,P(.62,250,270,'wave'),floor,steps):path(hall,P(.38,250,113,'point'),P(.51,250,113,'openhands'),P(.73,250,345),steps);
 case 'beat_lights':return ok?path(hall,P(.35,250,113,'run'),P(.67,250,365,'run'),P(.83,290,388,'aerial',12),steps):path(hall,P(.36,250,113,'stand'),P(.52,250,215,'point'),P(.73,250,345),steps);
 case 'orange_torches':return path(hall,aisle,P(.61,250,270,ok?'wave':'point'),floor,steps);
 case 'fairy':return ok?path(P(.15,484,113,'run'),P(.34,250,113,'run'),P(.64,250,365,'run'),P(.79,302,388,'celebrate'),steps):path(P(.15,484,113,'run'),P(.36,250,113,'run'),P(.52,250,230,'point'),P(.75,250,375,'run'),steps);
 case 'silent_walk':return ok?path(hall,aisle,P(.60,250,270),floor,steps):path(P(.18,484,113,'stiffMarch'),P(.40,250,113,'stiffMarch'),P(.68,250,350,'stiffMarch'),steps);
 case 'icecream':return ok?[P(0,920,100),P(.23,798,113,'wave'),P(.53,732,240),P(.83,695,383),finish]:[P(0,920,100),P(.23,798,113,'wave'),P(.42,798,113,'point'),P(.62,732,240,'openhands'),P(.83,695,383),finish];
 case 'stopwatch':return ok?path(hall,aisle,floor,steps):/conga/.test(q.line||'')?path(hall,aisle,P(.52,250,245,'stand'),P(.65,250,245,'point'),floor,steps):path(hall,P(.30,250,113),P(.45,250,350,'propListen'),P(.57,484,29,'run'),P(.73,250,113,'run'),steps);
 case 'count_steps':return ok?path(hall,aisle,P(.66,250,350,'stand'),steps):path(hall,aisle,P(.55,200,270,'propSearch'),P(.65,200,270,'point'),P(.80,250,405),steps);
 case 'compass':return ok?path(hall,aisle,floor,steps):path(P(.2,484,113),P(.4,760,255,'point'),P(.58,760,255,'point'),P(.86,695,388));
 case 'dog':return ok?path(hall,aisle,floor,steps):path(hall,aisle,P(.53,200,245,'point'),P(.70,200,245,'kneel'),floor,steps);
 case 'pigeon':return path(P(.15,484,113,'raisehand'),P(.29,484,113,'wave'),P(.54,250,113),steps);
 case 'double':return path(P(.20,484,29,'stand'),P(.38,484,113,'stand'),P(.58,250,113,ok?'wave':'point'),P(.80,250,405),steps);
 case 'jury':return path(hall,aisle,P(.55,250,245,'stand'),P(.70,250,345,ok?'taunt':'point'),steps);
 case 'children':return ok?path(hall,aisle,P(.58,250,240,'offer'),P(.68,250,240,'offer'),floor,steps):path(hall,aisle,P(.57,250,240,'down'),P(.66,250,240,'kneel'),P(.76,250,300,'wave'),steps);
 case 'trainees':return ok?path(hall,aisle,P(.55,250,290,'whistleCall'),P(.70,250,290,'point'),P(.82,250,405),steps):path(hall,aisle,P(.52,250,270,'whistleCall'),P(.60,250,270,'point'),P(.72,250,270,'whistleCall'),P(.81,250,405),steps);
 case 'pawns':return ok?path(hall,aisle,P(.72,250,365),P(.82,250,365,'wave'),steps):path(hall,aisle,P(.55,250,245,'point'),P(.69,250,345),steps);
 case 'conga':return ok?path(P(.18,484,113,'congaDance'),P(.39,250,113,'congaDance'),P(.58,205,310,'congaDance'),P(.76,250,405,'congaDance'),P(.88,302,388,'congaDance')):path(P(.18,484,113,'congaDance'),P(.39,250,113,'congaDance'),P(.56,250,250,'point'),P(.68,250,330),steps);
 case 'choir':return path(hall,aisle,P(.64,250,300,ok?'stand':'congaDance'),floor,steps);
 case 'clay_belt':return path(hall,aisle,P(.70,250,365),P(.81,302,388,ok?'offer':'kneel'),P(.93,302,388,'stand'));
 case 'steps':return path(hall,aisle,P(.64,250,350,ok?'point':'openhands'),P(.80,302,388,'point'),P(.92,302,388,'stand'));
 case 'invoice':return path(hall,aisle,P(.54,250,245,ok?'wave':'point'),P(.67,250,300),floor,steps);
 case 'lamp':case 'umbrella':return ok?path(hall,aisle,P(.68,250,330),floor,steps):path(hall,aisle,P(.52,250,245,'point'),P(.67,250,245,'stand'),P(.82,250,405),steps);
 case 'cards':case 'hymn':case 'standard':case 'crier':case 'handbell':case 'bugle':return path(hall,P(.35,250,113),P(.58,250,250,ok?'stand':'point'),floor,steps);
 case 'witness':return path(hall,aisle,P(.50,250,240,'offer'),P(.68,250,240,ok?'celebrate':'openhands'),floor,steps);
 case 'stop_go':return ok?path(hall,P(.36,250,113),P(.48,250,113,'stand'),P(.68,250,340),steps):path(hall,P(.35,250,113),P(.56,250,113,'point'),P(.69,220,250),P(.82,250,405),steps);
 case 'chain':return ok?path(P(.18,484,113,'chainCarry'),P(.38,250,113,'chainCarry'),P(.68,250,350,'chainCarry'),P(.81,250,385,'chainCarry'),steps):path(P(.12,484,75,'chainCarry'),P(.25,484,75,'chainTug'),P(.43,484,75,'chainTug'),P(.53,484,75,'offer'),P(.68,250,113,'chainCarry'),P(.83,250,405,'chainCarry'),steps);
 case 'badger':return ok?path(P(.16,484,113,'badgerWaddle'),P(.37,250,113,'badgerWaddle'),P(.50,250,245,'badgerWaddle'),P(.59,250,245,'maskLift'),P(.68,250,245,'raisehand'),P(.82,250,405),steps):path(P(.16,484,113,'badgerWaddle'),P(.37,250,113,'badgerWaddle'),P(.52,250,245,'maskLift'),P(.64,250,245,'maskStuck'),P(.81,250,405,'badgerWaddle'),steps);
 case 'coat':return ok?path(hall,aisle,P(.51,250,245,'coatTurn'),P(.63,250,245,'coatTurn'),P(.73,250,345,'taunt'),floor,steps):path(hall,aisle,P(.51,250,245,'coatTurn'),P(.67,250,245,'coatStuck'),P(.80,250,375,'wave'),steps);
 case 'brown_trunks':return ok?path(hall,aisle,P(.55,250,245,'salute'),P(.66,250,245,'salute'),floor,steps):path(hall,aisle,P(.50,250,220,'waistbandFix'),P(.59,250,220,'waistbandFix'),P(.74,250,365,'stand'),steps);
 case 'hi_vis':return ok?path(hall,P(.36,250,113,'point'),P(.52,250,245,'point'),P(.69,250,350,'openhands'),floor,steps):path(hall,aisle,P(.61,250,350,'point'),P(.78,302,388,'down'),P(.84,302,388,'kneel'),P(.92,302,388,'stand'));
 case 'ordinary':return path(hall,aisle,floor,steps);
 case 'mic':return path(P(.16,484,95,'offer'),P(.27,484,95,'offer'),P(.34,484,95,'propSpeak'),P(.48,484,95,'propSpeak'),P(.53,484,95,'offer'),P(.62,484,95,'offer'),P(.72,250,113),P(.84,250,405),steps);
 case 'phone':return ok?path(P(.18,484,113,'propListen'),P(.39,250,113,'propListen'),P(.60,250,365,'propListen'),P(.70,302,388,'stand'),P(.82,440,214,'offer'),P(.94,440,214,'offer')):path(hall,P(.35,250,113,'propSearch'),P(.52,250,240,'propSearch'),P(.66,250,240,'point'),floor,steps);
 case 'letter':return path(hall,aisle,P(.68,250,365,'propCarry'),floor,steps);
 case 'notebook':return path(hall,aisle,P(.52,250,245,'propRead'),P(.65,250,245,'propRead'),P(.78,250,385,ok?'taunt':'openhands'),steps);
 case 'deck':return path(hall,P(.35,250,113),P(.48,210,235,'offer'),P(.58,210,235,'offer'),P(.72,250,345,ok?'groupBow':'propSearch'),steps);
 case 'script':return path(P(.14,484,95,'propRead'),P(.28,484,95,'propTear'),P(.43,484,95,ok?'propScatter':'propTear'),P(.57,484,95,ok?'celebrate':'point'),P(.70,250,113),P(.84,250,405),steps);
 case 'contract':case 'intro_card':return path(P(.14,484,95,'offer'),P(.30,484,95,'offer'),P(.48,250,113,'stand'),P(.68,250,345,ok?'wave':'point'),steps);
 case 'diagram':return path(P(.16,484,95,'propRead'),P(.32,484,95,'raisehand'),P(.48,484,95,ok?'raisehand':'point'),P(.62,250,113),P(.83,250,405),steps);
 case 'clipboard':return ok?path(hall,aisle,P(.51,220,210,'kneel'),P(.62,220,210,'propRead'),P(.82,302,388,'offer'),P(.92,302,388,'stand')):path(hall,aisle,P(.49,220,200,'propRead'),P(.63,220,285,'kneel'),P(.79,302,388,'propRead'),P(.92,302,388,'stand'));
 case 'flask':return path(hall,aisle,P(.62,250,350),P(.75,302,388,'seatedCrowd'),P(.85,302,388,'propDrink'),P(.94,302,388,'stand'));
 case 'stickers':case 'masks':case 'flapjacks':case 'watering':return path(hall,P(.32,250,113,'offer'),P(.48,200,200,'offer'),P(.60,200,270,ok?'offer':'openhands'),P(.75,200,330,ok?'offer':'wave'),steps);
 case 'pencil':return path(P(.18,484,113,'propCarry'),P(.40,250,113,'propCarry'),P(.65,250,350,'propCarry'),P(.80,302,388,ok?'offer':'propMeasure'),P(.92,302,388,'stand'));
 case 'globe':return path(P(.18,484,113,'propShoulder'),P(.40,250,113,'propShoulder'),P(.56,250,245,ok?'propShoulder':'propRead'),P(.72,200,270,ok?'wave':'offer'),floor,steps);
 case 'scales':return path(hall,aisle,P(.53,250,245,'stand'),P(.70,250,245,ok?'celebrate':'kneel'),P(.83,250,405),steps);
 case 'hod':return path(P(.18,484,113,'propShoulder'),P(.40,250,113,'propShoulder'),P(.68,250,350,'propShoulder'),P(.80,302,388,ok?'offer':'kneel'),P(.93,302,388,'stand'));
 case 'flipchart':return path(hall,aisle,P(.65,250,350),P(.80,265,379,'offer'),P(.92,265,379,ok?'point':'propRead'));
 case 'shirts':return path(hall,aisle,P(.52,200,240,'offer'),P(.68,200,270,ok?'offer':'openhands'),floor,steps);
 case 'carpet':return path(hall,aisle,P(.68,250,330,ok?'wave':'point'),floor,steps);
 default:return pause(['mic','witness','contract','notebook','intro_card'].includes(k)?'talk':ok?'offer':'point');
 }
}
function letterMeetingTrack(keys,recipient){
 const end=keys.at(-1),[rx,ry]=point(recipient.tx,recipient.ty),[x,y]=unproject(rx-23,ry+2);
 return [...keys.slice(0,-1).map(k=>({...k,t:k.t*.70})),{t:.79,x,y,pose:'offer',z:0},{t:.92,x,y,pose:'offer',z:0},end];
}
function scriptedEntranceFrame(a,now){
 const keys=a.entranceTrack,p=Math.max(0,Math.min(1,(now-a.start)/a.duration));let i=0;
 while(i<keys.length-2&&p>=keys[i+1].t)i++;
 const u=keys[i],v=keys[i+1],t=(p-u.t)/(v.t-u.t),ease=t*t*(3-2*t);
 const distance=Math.hypot(v.x-u.x,v.y-u.y),from=point(u.x,u.y),to=point(v.x,v.y);
 a.x=u.x+(v.x-u.x)*ease;a.y=u.y+(v.y-u.y)*ease;a.entranceZ=u.z+(v.z-u.z)*ease;
 a.pose=p===1?'stand':v.pose;a.walk=distance>2&&p<1;
 if(Math.abs(v.x-u.x)>1)a.face=v.x>u.x?1:-1;
 a.travel=keys.slice(1,i+1).reduce((n,key,j)=>{const a=point(keys[j].x,keys[j].y),b=point(key.x,key.y);return n+Math.hypot(b[0]-a[0],b[1]-a[1]);},0)+Math.hypot(to[0]-from[0],to[1]-from[1])*ease;
 a.screenDistance=keys.slice(1).reduce((n,key,j)=>{const a=point(keys[j].x,keys[j].y),b=point(key.x,key.y);return n+Math.hypot(b[0]-a[0],b[1]-a[1]);},0);a.turnDistance=Infinity;
 if(p===1){a.entranceTrack=null;a.entranceZ=0;a.walk=false;a.path=null;}
}
// A single promotion/division belt is a visual prop, never a match-engine actor.
function setupChampionship(production,w,f,p){
 championship=null;if(T)return;
 const div=D.divisionOf(w.id),art=D.belt(p.id,div);
 if(!art)return;
 const t=G.S?.territory,held=t?.titles?.[p.id]?.[div]?.holder;
 const preview=production?'career':($('beltPreview')?.value||'career');
 const holder=preview==='career'?(held===w.id?'w':held===f.id?'f':null):preview==='none'?null:preview[0];
 if(holder!=='w'&&holder!=='f')return;
 const onLine=production?!!c.title&&c.title.pid===p.id&&c.title.div===div&&(production.committed||window.OfficeTerritory.titleValid(G.S,t,c)):preview.endsWith('-title');
 const img=new Image();
 championship={art,holder,onLine,img,stage:'entrant',pre:false,post:false,recipient:holder};
 img.onload=requestDraw;if(window.OfficeOfflineRingAsset){window.OfficeOfflineRingAsset(art.img,'image').then(src=>{img.src=src;},()=>{});}else img.src=art.img;
}
function beltRecipient(){
 const b=championship;if(!b)return null;
 const result=window.OfficeOutcome.interpret(c,M.final);
 return b.onLine&&result.beltChangeAllowed&&result.winner?result.winner:b.holder;
}
// Queue these presentation-only beats around the existing bell/result frames.
// No additional E.next(), RNG calls, or career journal entries.
function championshipBeat(kind){
 const b=championship;if(!b)return 0;
 const owner=b.holder,recipient=b.recipient;
 const routeOut=[[674,388],[720,405],[780,305]],routeIn=[[780,305],[720,405],[674,388]];
 const approach=(side)=>{const x=side==='w'?440:528;move(side,x,290,'offer',650);move('ref',x+(side==='w'?38:-38),290,'offer',650);};
 switch(kind){
 case 'collect': b.stage='entrant';approach(owner);phase('Championship');setStatus('The referee approaches the champion',b.art.name);return 750;
 case 'take':b.stage='take';move(owner,world[owner].tx,290,'offer',700);move('ref',world.ref.tx,290,'offer',700);return 750;
 case 'show':b.stage='ref';move('ref',484,255,b.onLine?'raisehand':'stand',650);move(owner,owner==='w'?356:613,owner==='w'?345:220,'stand',650);setStatus(b.onLine?'The referee displays the championship':'The referee takes the championship for safekeeping',b.art.name);return 950;
 case 'carryOut':b.stage='ref';move('ref',780,266,'stand',1500,routeOut);return 1550;
 case 'store':b.stage='stored';move('ref',484,235,'stand',1500,routeIn);return 1550;
 case 'retrieve':b.stage='stored';move('ref',780,266,'stand',1500,routeOut);phase('Championship');setStatus('The referee retrieves the championship',b.art.name);return 1550;
 case 'carryIn':b.stage='ref';move('ref',484,255,'stand',1500,routeIn);return 1550;
 case 'present':b.stage='ref';approach(recipient);return 750;
 case 'give':b.stage='give';move(recipient,world[recipient].tx,290,'offer',700);move('ref',world.ref.tx,290,'offer',700);setStatus(b.onLine&&recipient!==owner?'The new champion receives the belt':M.graph?.outcome?.winner===recipient?'The champion receives the belt':'The belt returns to its rightful champion',b.art.name);return 750;
 case 'celebrate':b.stage='awarded';move(recipient,world[recipient].tx,290,M.graph?.outcome?.winner===recipient?'raisehand':'stand',650);move('ref',484,235,'stand',650);return 900;
 }
 return 0;
}
function enterRing(side){
 litEntrant=skipEntrance?null:side;
 const duration=entranceMs(side);escort(side);const q=M.entranceScripts?.[side];if(!skipEntrance)sfx.entrance(side,duration/Number($('speed').value),entranceCues[side]);
 const a=world[side];Object.assign(a,{x:484,y:29,tx:484,ty:29});
 move(side,side==='w'?356:613,side==='w'?345:220,'stand',duration-200,[[484,113],[250,113],[250,405],[302,388]]);
 const opponent=otherSide(side),copyBooked=M.entranceScripts?.[opponent]?.kind==='copy_walk';
 if(!skipEntrance&&(q||copyBooked||side==='w'&&M.entranceScripts?.f?.kind==='letter')){
  const script=q||{kind:'ordinary',ok:true};
  let keys=script.kind==='copy_walk'?entranceTrack(side,{...script,opponent:M[opponent]}):!q&&copyBooked?signatureEntrance(side,M[side]):entranceTrack(side,script);
  if(script.kind==='crowd_entry'&&script.ok!==false){const seat=audience.seats[entranceDisguiseSeat()];if(seat){const [x,y]=unproject(seat.x,seat.y+3);keys=keys.map((v,i)=>i<3?{...v,x,y}:v);}}
  // The opponent enters first. Hold their envelope until the second
  // wrestler is present; meet at the opponent's actual ring-side position.
  a.entranceTrack=side==='w'&&(script.kind==='letter'||M.entranceScripts?.f?.kind==='letter')?letterMeetingTrack(keys,world.f):keys;
  a.entranceZ=a.entranceTrack[0].z;a.pose=a.entranceTrack[0].pose;a.path=null;a.x=a.entranceTrack[0].x;a.y=a.entranceTrack[0].y;
 }
}
function exitRing(side){for(const a of Object.values(cornerActors))if(a.teamSide===side&&!a.leaving)leaveCorner(a);const ap=world[side+'Apron'];if(ap?.visible&&!ap.leaving){ap.leaving=true;move(ap.side,484,28,'stand',2600,side==='w'?[[236,418],[236,113],[484,113]]:[[736,146],[736,113],[484,113]]);}const a=world[side];if(!a.visible||a.leaving)return;a.leaving=true;move(side,484,28,'stand',2200,[[302,388],[250,405],[250,113],[484,113]]);}
function winner(){const actual=M.graph?.outcome?.winner;if(actual==='w'||actual==='f')return actual;if(M.outcome==='nc')return null;if(M.outcome==='double')return 'w';if(M.outcome==='dq')return 'f';return D.FINISHES[c.finish]?.win?'w':'f';}
function addOptions(el,items,selected){
 el.replaceChildren();for(const [id,label] of items){const o=document.createElement('option');o.value=id;o.textContent=label;el.append(o);}if(selected)el.value=selected;
}
addOptions($('worker'),D.TALENT.map(w=>[w.id,w.name]),'rex');
function opponents(prefer){const div=D.divisionOf($('worker').value);addOptions($('opponent'),D.FOES.filter(w=>D.divisionOf(w.id)===div).map(w=>[w.id,w.name]),prefer);}
const tagSelection=!!TagE&&new URLSearchParams(window.OfficeOfflineRingQuery||location.search).get('tag')==='1'&&!!$('workerPartner')&&!!$('opponentPartner');
function partnerOptions(el,list,excluded,prefer){
 const div=D.divisionOf($('worker').value);
 const candidates=list.filter(x=>!excluded.includes(x.id)&&D.divisionOf(x.id)===div&&!x.injury);
 addOptions(el,candidates.map(x=>[x.id,x.name]),candidates.some(x=>x.id===prefer)?prefer:undefined);
}
function partners(wp=$('workerPartner')?.value,fp=$('opponentPartner')?.value){
 if(!tagSelection)return;
 const excluded=[$('worker').value,$('opponent').value];
 partnerOptions($('workerPartner'),D.TALENT,excluded,wp);
 partnerOptions($('opponentPartner'),D.FOES,[...excluded,$('workerPartner').value],fp);
}
opponents('silas');partners();$('worker').onchange=()=>{opponents($('opponent').value);if(!$('opponent').value)opponents();partners();warmSelectedPortraits();};
$('opponent').onchange=()=>{partners();warmSelectedPortraits();};
if(tagSelection){$('workerPartner').onchange=()=>{partners();warmSelectedPortraits();};$('opponentPartner').onchange=warmSelectedPortraits;
 if(!beta){$('tagReviewControls').hidden=false;addOptions($('tagReview'),[['full','Full live match'],...tagReviewOptions],'full');}}
const reviewSelection=()=>tagSelection&&!beta&&$('tagReview').value!=='full';
let reviewing=false;
$('agePreview').onchange=warmSelectedPortraits;
addOptions($('promotion'),D.PROMOS.map(p=>[p.id,p.name]),'crown');
addOptions($('plan'),Object.entries(D.PLANS).map(([id,p])=>[id,p.name||p.label||id]),'story');
addOptions($('managerPortrait'),window.OfficePortraits.PLAYER_PORTRAITS.map((p,i)=>[String(i),p.label]),'0');
const stuntCatalog=(()=>{
 const R=window.OfficeRoom;
 return [...Object.entries(R.DAFT||{}).map(([id,e])=>({id:'voice-'+id,label:'Voice · '+id,...e})),...Object.entries(R.DAFT_OWN||{}).map(([id,e])=>({id:'own-'+id,label:id,...e})),...Object.entries(R.DAFT_MORE||{}).flatMap(([id,entries])=>entries.map((e,i)=>({id:'more-'+id+'-'+i,label:'Voice · '+id,...e})))];
})();
if($('stuntPreview'))addOptions($('stuntPreview'),[['none','No entrance stunt'],...stuntCatalog.map(e=>[e.id,e.label+' — '+e.pitch])],'none');
const settings={stuntPreview:'stuntPreview',stuntResult:'stuntResult',stuntSide:'stuntSide',beltPreview:'beltPreview',cameraView:'cameraView',agePreview:'agePreview',managerPortrait:'managerPortrait',worker:'w',opponent:'f',promotion:'promotion',plan:'plan',finish:'finish',slot:'slot',feudHeat:'feudHeat',seed:'seed',minutes:'minutes',entranceIncident:'entranceIncident',cornerJob:'cornerJob',rivalCorner:'rivalCorner',auto:'auto',speed:'speed',sfx:'sfx'};
if(tagSelection)Object.assign(settings,{workerPartner:'wp',opponentPartner:'fp'});
if(tagSelection&&!beta)Object.assign(settings,{tagReview:'tagReview',tagReviewSide:'tagReviewSide'});
function restoreSettings(){
 const query=new URLSearchParams(window.OfficeOfflineRingQuery||location.search);
 for(const [id,key] of Object.entries(settings)){const el=$(id),value=query.get(key);if(value===null)continue;
  if(el.type==='checkbox'){if(value==='1'||value==='0')el.checked=value==='1';}
  else if(el.tagName==='SELECT'){if(Array.from(el.options).some(o=>o.value===value))el.value=value;}
  else if(el.type==='number'){const n=Number(value);if(value.trim()!==''&&Number.isInteger(n)&&n>=Number(el.min)&&n<=Number(el.max))el.value=String(n);}
  if(id==='worker')opponents();
  if(id==='worker'||id==='opponent'||id==='workerPartner')partners();
 }
}
function persistSettings(){const values={};for(const [id,key] of Object.entries(settings)){const el=$(id);if(el.type==='number'&&!el.validity.valid)continue;values[key]=el.type==='checkbox'?(el.checked?'1':'0'):el.value;}window.parent.postMessage({type:'ring-settings',settings:values},'*');}
restoreSettings();
if(tagSelection&&!beta){const updateReviewButton=()=>{$('start').textContent=reviewSelection()?'Play / replay scenario':'Run tag match';};$('tagReview').addEventListener('change',updateReviewButton);updateReviewButton();}
$('sfxState').textContent=$('sfx').checked?'On':'Off';warmSelectedPortraits();
for(const id of Object.keys(settings))$(id).addEventListener('change',persistSettings);
$('cameraView').addEventListener('change',()=>{broadcastView=null;broadcastAt=null;requestDraw();});
const crtToggle=$('crt');function applyCRT(on){rig.setCRT(on);if(crtToggle)crtToggle.checked=rig.crtOn();requestDraw();}
if(crtToggle){crtToggle.checked=rig.crtOn();crtToggle.addEventListener('change',()=>{applyCRT(crtToggle.checked);window.parent.postMessage({type:'ring-crt',on:rig.crtOn()},'*');});}
for(const id of ['seed','feudHeat'])$(id).addEventListener('input',persistSettings);
persistSettings();
function setStatus(action,detail){$('action').textContent=action;$('detail').textContent=detail||'';}
function log(t,text,kind=''){const p=document.createElement('p');p.className=kind;const time=document.createElement('time');time.textContent=t;p.append(time,document.createTextNode(text));const el=$('log');const near=el.scrollHeight-el.scrollTop-el.clientHeight<70;el.append(p);if(near)el.scrollTop=el.scrollHeight;}
function stamp(n){return E.fmt(n);}
function stats(t){if(!M)return;$('attendance').textContent=audience.count+' / '+audience.capacity;$('clock').textContent=t||stamp(M.t);$('crowd').textContent=Math.round(M.crowd)+'%';$('rating').textContent=(M.final?.stars??E.liveStars(M)).toFixed(2)+' / 5';$('wEnergy').style.width=Math.max(0,Math.min(100,M.wSt))+'%';$('fEnergy').style.width=Math.max(0,Math.min(100,M.fSt))+'%';$('count').textContent=String(totalEvents);}
function phase(s){$('phase').textContent=s;}
function place(side,zone,baseX,baseY,area){if(zone==='top')return [side==='w'?ring.l+16:ring.r-16,ring.t+16];if(zone==='apron')return [side==='w'?ring.l-18:ring.r+18,ring.b-50];if(zone==='floor'){if(area==='ramp')return [side==='w'?450:518,104];return [side==='w'?ring.l-70:ring.r+70,ring.b-48];}return [baseX,baseY];}
function snapshot(e){
 const p=e.physical||{};const s=e.control;const a=e.preControl==='w'||e.preControl==='f'?e.preControl:s;
 const centerX=484+Math.sin(totalEvents*.77)*76,centerY=282+Math.cos(totalEvents*.53)*45;
 const n=E.GRAPH.A[e.id]||{};const family=n.family||'';let close=p.grip||['strike','grapple','submission','pin','chain','hold','contact'].includes(family)||e.position==='mat';
 let dx=close?24:57;let wpos=place('w',p.locations?.w||(e.position==='outside'?'floor':'ring'),centerX-dx,centerY,p.area),fpos=place('f',p.locations?.f||(e.position==='outside'?'floor':'ring'),centerX+dx,centerY+6,p.area);
 // Two wrestlers brawling on the floor occupy the same side rather than opposite sides.
 if(p.locations?.w==='floor'&&p.locations?.f==='floor'&&p.area!=='ramp'){wpos=[741,336];fpos=[787,350];}
 if(p.locations?.w==='apron'&&p.locations?.f==='apron'){wpos=[365,ring.b+15];fpos=[411,ring.b+15];}
 if(p.locations?.w==='top'&&p.locations?.f==='top'){wpos=[ring.r-37,ring.t+13];fpos=[ring.r-12,ring.t+13];}
 const corner=/corner|turnbuckle/.test(e.id);if(corner&&p.locations?.w==='ring'&&p.locations?.f==='ring'){wpos=[ring.r-80,ring.t+62];fpos=[ring.r-28,ring.t+27];}
 if(/rope_run|rebound/.test(e.id)&&a){(a==='w'?wpos:fpos)[0]=a==='w'?ring.l+25:ring.r-25;}
 function pose(side){if(e.down===side)return 'down';if(p.locations?.[side]==='top')return 'top';if(e.position==='mat')return s===side?'kneel':'down';if(p.grip)return 'grapple';if(s==='neutral')return 'guard';if(a===side&&/kick|boot/.test(e.id))return 'kick';if(a===side&&/strike|clothesline|punch|chop|elbow|forearm|lariat/.test(family+' '+e.id))return 'strike';if(a===side&&/aerial|springboard|dive/.test(family))return 'aerial';if(a===side&&/power|suplex|slam|grapple|throw/.test(family+' '+e.id))return 'lift';if(/rope_run|rebound/.test(e.id)&&a===side)return 'run';return 'guard';}
 if(!rigAnim){move('w',...wpos,pose('w'));move('f',...fpos,pose('f'));}move('ref',Math.max(314,Math.min(650,centerX+88)),Math.max(178,centerY-75),e.position==='mat'?'kneel':'stand');
 // Impact effects follow authored frames, not this approximate world snapshot.
 $('physical').textContent='Zones: '+(p.locations?.w||e.position||'unknown')+' / '+(p.locations?.f||e.position||'unknown')+(p.grip?' • '+p.grip:'')+(e.down?' • '+(e.down==='w'?M.w.short:M.f.short)+' down':'');
 $('control').textContent=s==='w'?M.w.short:s==='f'?M.f.short:'Neutral';
}
function fitEndpoint(anim,e,lead){const end=anim.seq.at(-1);for(const [key,side] of [['a',lead],['d',lead==='w'?'f':'w']]){const zone=e.physical?.locations?.[side],p=end[key];if((anim.topEnd||anim.coverageEnd)&&(zone==='top'&&p.z>=9||zone==='ring'&&rig.arenaZone(p)==='ring')){/* retain rope and landing locations */}else if(anim.outsideEnd&&rig.arenaZone(p)===zone){/* retain authored surface endpoint */}else if(zone==='floor'){p.x=side===lead?153:184;p.y=e.physical?.area==='ramp'?-65:30;p.z=0;}else if(zone==='apron'){p.x=side===lead?116:137;p.y=26;p.z=0;}else if(zone==='top'){p.x=side===lead?82:94;p.y=-39;p.z=20;}else if(zone==='ring'&&p.x>108){p.x=side===lead?-22:22;p.y=4;p.z=0;}if(e.down===side&&zone!=='top'&&!anim.officiating){if((!anim.groundEnd&&!anim.topEnd&&!anim.coverageEnd)||(!rig.matPose(p)&&!(anim.to.family==='submission'&&p.z>2&&end.contact))){p.angles=rig.R(0,0,0,'flat').angles;p.z=0;}}}if(e.physical&&'grip' in e.physical&&!anim.officiating)end.contact=e.physical.grip||'';}
function setRigStatures(anim,lead){
 const a=world[lead]?.look?.physique,d=world[otherSide(lead)]?.look?.physique;
 anim.statures={a:a?.stature,d:d?.stature};
 const width=p=>Number.isFinite(p?.shoulder)&&Number.isFinite(p?.hip)?(p.shoulder+p.hip)/2:undefined;
 anim.bodyWidths={a:width(a),d:width(d)};
 anim.bodyMasses={a:a?.kg,d:d?.kg};
 anim.motions={a:world[lead]?.look?.motion,d:world[otherSide(lead)]?.look?.motion};
}
function rigFrameAt(now){
 return rig.at(rigAnim,rig.hitStopTime(rigAnim,rigProgress(now)));
}
function rigProgress(now){return Math.max(0,Math.min(1,((rigPausedAt??now)-rigStart)/rigDuration));}
function impactShake(now){
 if(mode!=='live'||!rigAnim||reducedMotion())return[0,0];
 const major=rig.impactBroadcast(rigAnim,rigProgress(now));
 if(major.shake[0]||major.shake[1])return major.shake.map(Math.round);
 const hold=rig.hitStopActive(rigAnim,rigProgress(now));if(!hold)return[0,0];
 const amp=(hold.kind==='landing'?2.2:1.4)*hold.power*(1-hold.age),phase=hold.age*Math.PI*6;
 return[Math.round(Math.sin(phase)*amp),Math.round(Math.cos(phase*1.3)*amp*.6)];
}
function capturePresentation(side,now){
 const a=world[side];updateActor(a,now);return presentationPose(a,now).r;
}
function unproject(x,y){return ringUnproject(x,y);}
function releaseRig(now=performance.now()){
 if(!rigAnim)return;
 const f=rigFrameAt(now),resolved=rig.resolveFrame(f,rigAnim.desc.clip);
 for(const [key,side] of [['a',rigLead],['d',rigLead==='w'?'f':'w']]){
  const a=world[side],sk=resolved[key],p=unproject(sk.ground.x,sk.ground.y);
  Object.assign(a,{x:p[0],y:p[1],tx:p[0],ty:p[1],fromX:p[0],fromY:p[1],start:now,duration:1,path:null,walk:false,travel:0,face:sk.r.face,lastPose:sk.r,handoff:{r:sk.r,at:now},tandemTrack:null,tagEntryPose:null});
 }
 rigAnim=null;rigHeld=null;
}
function eventFrame(e){
 // A graph action must belong to the two currently displayed legal workers.
 // Do not animate a stale buffered strike on a different wrestler.
 if(T&&e.participants&&['w','f'].some(side=>world[side]?.workerId!==e.participants[side])){console.warn('Tag presentation pairing mismatch',e.seq,e.participants);return;}
 stipVisual.scene=null;
 if(cornerAction&&['distract','runin'].includes(cornerAction.kind)){const a=cornerActors[cornerAction.key];if(a?.visible&&!a.leaving)move(a.side,...cornerHome(a.teamSide,a.cornerIndex),'stand',700,[[a.teamSide==='w'?260:710,a.y],[a.teamSide==='w'?260:710,cornerHome(a.teamSide,a.cornerIndex)[1]]]);cornerAction=null;}
 if(Number.isFinite(e.visualCrowd))crowdLevel=e.visualCrowd;
 if(e.visualCondition)visualCondition=e.visualCondition;
 // Scheduled covers have their own narrated count lines. Keep the last
 // landed pose until the explicit cover, not a reset to hidden actors.
 if(e.id==='scheduled_nearfall'){
  totalEvents++;lastEvent=e;lastMove='Near fall';officialPin=null;refSignal=null;
  if(e.sourceSide==='w'||e.sourceSide==='f')officialPin={side:e.sourceSide,pending:true,count:0};
  phase('Wrestling');snapshot(e);log(stamp(e.t),'GRAPH · Near fall','event');return;
 }
 officialPin=null;refSignal=null;
 totalEvents++;const n=E.GRAPH.A[e.id];
 if(e.id==='scheduled_submission_escape')crowdPulse={kind:'cheer',power:.83,at:paused?(rigPausedAt??performance.now()):performance.now(),span:1250/Number($('speed').value)};
 const lead=e.preControl==='w'||e.preControl==='f'?e.preControl:e.control==='f'?'f':'w',now=paused?(rigPausedAt??performance.now()):performance.now();
 if(n){
  const next=rig.build(rigPrevious,n,lead);
  if(next){
   if(rigAnim){
    let previous=rigFrameAt(now);
    // Start free grounded exchanges from the displayed roots rather than
    // the pre-separation authored coordinates. Held, aerial, and official
    // transitions retain their original handover contract.
    if(!previous.contact&&!previous.ropeContact&&!rigAnim.officiating&&['a','d'].every(k=>previous[k].z<.5&&Math.abs(previous[k].rot)<15&&Math.abs(previous[k].angles[0])<35&&!rig.matPose(previous[k])&&rig.arenaZone(previous[k])==='ring')){
     const shown=rig.resolveFrame(previous,rigAnim.desc.clip);
     previous={...previous,a:{...previous.a,x:shown.a.r.x,y:shown.a.r.y},d:{...previous.d,x:shown.d.r.x,y:shown.d.r.y}};
    }
    rig.handoverStart(next,previous,rigLead!==lead);
   }
   else{rig.handoverStart(next,{a:capturePresentation(lead,now),d:capturePresentation(otherSide(lead),now),contact:'',strength:0},false);}
   rig.outsideChoreo(next,e,lead);rig.topChoreo(next,e,lead);rig.stageRingExchange(next,totalEvents);
   for(const side of ['w','f']){world[side].tandemTrack=null;world[side].tagEntryPose=null;if(T)world[side].handoff=null;}
   if(T){tagSlap=null;tagBarrier=null;tagInterruption=null;tagActiveTandem=null;}
   rigAnim=next;rigStart=now;rigPausedAt=paused?now:null;rigDuration=rigAnim.duration/Number($('speed').value);rigLead=lead;
   fitEndpoint(rigAnim,e,lead);setRigStatures(rigAnim,lead);rigAnim.impacts=rig.impactCues(rigAnim,n,e);
   rig.signatureChoreo(rigAnim,M[lead],D.PROFILES[M[lead]?.id],n,e);
   rig.prepareMajorImpacts(rigAnim,e);
   rigDuration=rigAnim.duration/Number($('speed').value);
   rigAnim.crowdBig=!!e.scriptedBig||!!rigAnim.signatureBeat;
   rigAnim.condition={a:visualCondition[lead],d:visualCondition[otherSide(lead)]};rigHeld=rig.at(rigAnim,1);
   if(rigAnim.signatureBeat&&rigAnim.impacts.length){
    const speed=Number($('speed').value),at=rigStart+rig.cuePlaybackTime(rigAnim,rigAnim.signatureBeat.impact)*rigDuration,span=Math.max(260,550/speed);
    queueCameraPulse(Math.max(now,at-span*.25),span,.38);
   }
  }else releaseRig(now);
  rigPrevious=n;
 }else{releaseRig(now);rigPrevious=null;}
 lastEvent=e;lastMove=n?.name||e.id.replaceAll('_',' ');phase(rigAnim?.signatureBeat?'Trademark move':'Wrestling');snapshot(e);setStatus(lastMove,(e.preControl==='w'?M.w.short:e.preControl==='f'?M.f.short:'Exchange')+' • '+(e.arc||'match').replaceAll('_',' '));log(stamp(e.t),'GRAPH · '+lastMove,'event');stats(stamp(e.t));
}
const otherSide=side=>side==='w'?'f':'w';
function pinLine(text){
 const t=String(text||'').trim(),counts=[...t.matchAll(/\b(ONE|TWO|THREE)!/g)].map(m=>({ONE:1,TWO:2,THREE:3})[m[1]]);
 const escape=/shoulder up|kick(?:s|ed)?[ -]?out|kicks? free|breaks the count|escapes? (?:the cover|at the last moment)|survives the cover|two and a half|hand almost hit three|last-second escape|survives!|survived (?:the|a)|has escaped/i.test(t);
 const rope=/foot (?:is )?on the rope|rope break|reaches? the rope/i.test(t);
 const tap=/\bTAPS!/.test(t);
 return {counts,escape,rope,tap,cover:/\bcover[.!]?$|hooks? (?:the |a )?(?:far )?leg|referee drops into position|drapes an arm|rolls .+ up/i.test(t)};
}
function pinSide(l,final=false){
 if(final){const v=M.graph?.outcome?.winner;if(v==='w'||v==='f')return v;}
 if(officialPin?.side)return officialPin.side;
 if(lastEvent?.down==='w'||lastEvent?.down==='f')return otherSide(lastEvent.down);
 const t=l.text||'',w=M.w.short,f=M.f.short;
 if(t.startsWith(w+' '))return 'w';if(t.startsWith(f+' '))return 'f';
 return lastEvent?.control==='f'?'f':'w';
}
function officialClip(side,kind,now,countDuration=0){
 const previous=rigAnim?rigFrameAt(now):{a:capturePresentation(side,now),d:capturePresentation(otherSide(side),now),contact:'',strength:0,owner:'a'};
 const swap=!!rigAnim&&rigLead!==side,pr=swap?previous.d:previous.a,vr=swap?previous.a:previous.d;
 let tail=rig.pinFrames(pr,vr,kind),duration=kind==='hold'?480:680;
 if(countDuration){
  duration=countDuration+680;
  const coverEnd=countDuration/duration;
  tail=[{...tail[0],t:Math.min(.18,coverEnd*.45)},{...tail[1],t:coverEnd},{...tail[2],t:coverEnd+(1-coverEnd)*.5},{...tail[3],t:1}];
 }
 const seq=[{t:0,a:pr,d:vr,contact:'',stage:'Current position'},...tail];
 const next={desc:{clip:'officialPin'},seq,duration};
 if(['leveragePin','leverageHold','footBreak'].includes(kind))next.ropeContact=kind;
 rig.handoverStart(next,previous,swap);
 rigAnim=next;rigLead=side;setRigStatures(next,side);rigStart=now;rigDuration=next.duration/Number($('speed').value);rigHeld=rig.at(next,1);
 if(paused)rigPausedAt=now;
}
// A booked finish reuses the actual move's entrance and holding pose, not
// its ordinary near-fall escape. The separate count lines own the count.
function bookedFinishClip(cue,now){
 const side=cue.side,ids={small_package:'pn_small_package',schoolboy:'pn_schoolboy',backslide:'pn_backslide',crucifix_pin:'pn_crucifix',crossface_submission:'sm_crossface'};
 if(!['w','f'].includes(side))return 0;
 if(cue.kind==='ref_distracted'){refSignal={kind:'finish_distracted',side,at:now,span:12000/Number($('speed').value)};return 700;}
 if(cue.kind==='rope_leverage'){officialClip(side,'leveragePin',now);officialPin={side,count:0};refSignal=null;phase('Pin attempt');return 800;}
 if(cue.kind==='sub_rope_hold'){officialClip(side,'leverageHold',now);officialPin=null;refSignal=null;phase('Submission');return 1000;}
 if(cue.kind==='sub_hold'){
  const n=E.GRAPH.A[cue.moveId],built=n?.family==='submission'&&rig.build(null,n,side);
  if(!built)return 0;
  const hold=built.seq.slice(1).filter(f=>f.contact&&f.t<1).at(-1);
  if(!hold||!(hold.t>0))return 0;
  const seq=built.seq.filter(f=>f.t<=hold.t).map(f=>({...f,t:f.t/hold.t}));
  const next={desc:built.desc,seq,duration:Math.max(1200,built.duration*hold.t),terminalSubmission:true};
  const previous=rigAnim?rigFrameAt(now):{a:capturePresentation(side,now),d:capturePresentation(otherSide(side),now),contact:'',strength:0,owner:'a'};
  rig.handoverStart(next,previous,!!rigAnim&&rigLead!==side);rigAnim=next;rigLead=side;setRigStatures(next,side);rigStart=now;rigDuration=next.duration/Number($('speed').value);rigHeld=rig.at(next,1);
  if(paused)rigPausedAt=now;officialPin=null;refSignal=null;phase('Submission');return next.duration+100;
 }
 // Booked DQs are explicit referee decisions, never a pin count.
 if(cue.kind==='dq_warning'||cue.kind==='dq_verdict'){
  const countTo=cue.kind==='dq_warning'&&cue.countTo===5?5:0,duration=countTo?2500:1000;
  officialPin=null;refSignal={kind:cue.kind,side,countTo,at:now,span:duration/Number($('speed').value)};
  phase(cue.kind==='dq_warning'?'Referee warning':'Disqualification');return duration+100;
 }
 const K=cue.kind;
 const distraction=refSignal?.kind==='finish_distracted'?refSignal:null;
 if(['dq_repeat_punch','dq_repeat_punch_setup','dq_corner_break','dq_corner_break_setup','dq_eye_rake','dq_visible_low_blow','dq_rope_choke','dq_rope_choke_setup'].includes(K)){
  const previous=rigAnim?rigFrameAt(now):{a:capturePresentation(side,now),d:capturePresentation(otherSide(side),now),contact:'',strength:0,owner:'a'};
  const swap=!!rigAnim&&rigLead!==side,R=rig.R;
  const seq=[{t:0,a:swap?previous.d:previous.a,d:swap?previous.a:previous.d,contact:'',stage:'Current position'}];
  const A=(x,p,y=3)=>R(x,y,0,p,1),B=(x,p,y=5)=>R(x,y,0,p,-1);
  const add=(t,a,d,stage,contact='')=>seq.push({t,a,d,stage,contact});
  const setup=K.endsWith('_setup');
  if(K.startsWith('dq_repeat_punch')){
   add(.28,A(-18,'guard'),B(17,'guard'),'Square up');
   add(.55,A(-8,'punch'),B(9,'sell'),'Closed-fist punch','strike');
   if(!setup){add(.73,A(-18,'guard'),B(13,'crouch'),'Ignore warning');add(.89,A(-8,'punch'),B(9,'sell'),'Repeat illegal punch','strike');}
   add(1,A(-16,'guard'),B(17,'sell'),'Opponent reels');
  }else if(K.startsWith('dq_corner_break')){
   add(.35,A(65,'grab',-28),B(91,'guard',-29),'Trap opponent in corner');
   add(.65,A(76,'punch',-28),B(91,'sell',-29),'Corner attack','strike');
   add(1,A(73,'grab',-28),B(91,'crouch',-29),setup?'Keep opponent cornered':'Refuse to break');
  }else if(K.startsWith('dq_rope_choke')){
   add(.4,A(65,'grab',-32),B(85,'crouch',-37),'Force opponent onto ropes');
   add(.75,A(73,'grab',-32),B(85,'sell',-37),'Illegal rope choke','head');
   add(1,A(73,'grab',-32),B(85,'sell',-37),setup?'Hold against ropes':'Refuse to release','head');
  }else if(K==='dq_eye_rake'){
   add(.3,A(-18,'grab'),B(14,'guard'),'Reach in');
   add(.58,A(-8,'punch'),B(8,'sell'),'Eye rake','head');
   add(1,A(-16,'guard'),B(18,'crouch'),'Opponent recoils');
  }else{
   add(.35,A(-16,'crouch'),B(15,'guard'),'Approach');
   add(.65,A(-7,'punch'),B(9,'crouch'),'Visible low blow');
   add(1,A(-15,'guard'),B(15,'sell'),'Opponent doubles over');
  }
  const next={desc:{clip:'terminalDQ'},seq,duration:setup?1100:1500};
  rig.handoverStart(next,previous,swap);rigAnim=next;rigLead=side;setRigStatures(next,side);rigStart=now;rigDuration=next.duration/Number($('speed').value);rigHeld=rig.at(next,1);
  if(paused)rigPausedAt=now;officialPin=null;refSignal=null;phase('The finish');return next.duration+100;
 }
 // Terminal preparation is deliberately separate from the subsequent held cover.
 if(['hidden_low_blow','fake_injury','hidden_choke','rope_trap','missed_charge','showboat'].includes(K)){
  const previous=rigAnim?rigFrameAt(now):{a:capturePresentation(side,now),d:capturePresentation(otherSide(side),now),contact:'',strength:0,owner:'a'};
  const swap=!!rigAnim&&rigLead!==side,R=rig.R;
  const seq=[{t:0,a:swap?previous.d:previous.a,d:swap?previous.a:previous.d,contact:'',stage:'Current position'}];
  const add=(t,a,d,stage,contact='')=>seq.push({t,a,d,stage,contact});
  const A=(x,p,face=1,y=3)=>R(x,y,0,p,face),B=(x,p,face=-1,y=5)=>R(x,y,0,p,face);
  if(K==='hidden_low_blow'){
   add(.35,A(-16,'crouch'),B(15,'guard'),'Concealed approach');
   add(.65,A(-7,'punch'),B(9,'crouch'),'Low blow');
   add(1,A(-15,'guard'),B(15,'sell'),'Opponent doubles over');
  }else if(K==='fake_injury'){
   add(.30,A(-22,'halfKneel'),B(18,'guard'),'Clutch knee');
   add(.60,A(-17,'kneel'),B(4,'crouch'),'Opponent checks injury');
   add(1,A(-9,'punch'),B(8,'sell'),'Surprise cheap shot','strike');
  }else if(K==='hidden_choke'){
   add(.35,A(-18,'grab'),B(12,'guard'),'Close in');
   add(.72,A(-8,'grab'),B(8,'sell'),'Illegal choke','head');
   add(1,A(-16,'guard'),B(14,'crouch'),'Release before official returns');
  }else if(K==='rope_trap'){
   add(.5,A(-12,'grab',1,-30),B(12,'guard',-1,-30),'Draw opponent towards ropes');
   add(1,A(-8,'crouch',1,-38),B(8,'sell',-1,-38),'Catch off balance');
  }else if(K==='missed_charge'){
   add(.35,A(77,'guard',-1,-29),B(10,'run',1,-29),'Opponent charges');
   add(.65,A(56,'guard',-1,-8),B(91,'fall',1,-29),'Missed charge into buckles');
   add(1,A(61,'guard',1,-12),B(85,'sell',-1,-26),'Opponent staggers back');
  }else{
   add(.35,A(-27,'guard'),B(10,'spread',1),'Premature celebration');
   add(1,A(2,'grab'),B(18,'guard',1),'Slip behind opponent');
  }
  const next={desc:{clip:'terminalPreparation'},seq,duration:K==='missed_charge'?1500:1100};
  rig.handoverStart(next,previous,swap);rigAnim=next;rigLead=side;setRigStatures(next,side);rigStart=now;rigDuration=next.duration/Number($('speed').value);rigHeld=rig.at(next,1);
  if(paused)rigPausedAt=now;officialPin=null;refSignal=distraction;phase('The finish');return next.duration+100;
 }
 if(!ids[cue.kind]||!['w','f'].includes(side))return 0;
 const n=E.GRAPH.A[ids[cue.kind]],built=n&&rig.build(null,n,side);
 if(!built)return 0;
 const submission=cue.kind==='crossface_submission';
 const hold=built.seq.find(f=>f.stage===(submission?'Maintain hold':'Cover held'))||built.seq.at(-1);
 const end=hold.t;
 if(!(end>0))return 0;
 const seq=built.seq.filter(f=>f.t<=end).map(f=>({...f,t:f.t/end}));
 const next={desc:built.desc,seq,duration:Math.max(800,built.duration*end),terminalSubmission:submission};
 const previous=rigAnim?rigFrameAt(now):{a:capturePresentation(side,now),d:capturePresentation(otherSide(side),now),contact:'',strength:0,owner:'a'};
 rig.handoverStart(next,previous,!!rigAnim&&rigLead!==side);
 rigAnim=next;rigLead=side;setRigStatures(next,side);rigStart=now;rigDuration=next.duration/Number($('speed').value);rigHeld=rig.at(next,1);
 if(paused)rigPausedAt=now;
 officialPin=submission?null:{side,count:0};refSignal=null;
 phase(submission?'Submission':'Pin attempt');
 return next.duration+100;
}
// MA2: a named finisher is a witnessed presentation event, not an extra
// engine graph action. Only landed events may show impact or a held submission.
function namedMovePresentation(q,now){
 if(q?.kind!=='finisher'||!['w','f'].includes(q.side)||!['landed','escaped','failed'].includes(q.outcome))return 0;
 const side=q.side,n=E.GRAPH.A[q.moveId];if(!n||n.reverse||n.blockOf||n.counterOf)return 0;
 const built=rig.build(null,n,side);if(!built)return 0;
 const previous=rigAnim?rigFrameAt(now):{a:capturePresentation(side,now),d:capturePresentation(otherSide(side),now),contact:'',strength:0,owner:'a'};
 const swap=!!rigAnim&&rigLead!==side;
 let next=built;
 rig.handoverStart(built,previous,swap);
 if(q.outcome!=='landed'){
  const start=built.seq[0],setup=built.seq[1],R=rig.R;
  if(!setup)return 0;
  const a=R(setup.a.x,setup.a.y,0,'guard',setup.a.face),d=R(setup.d.x,setup.d.y,0,'guard',setup.d.face);
  const retreat=R(a.x-a.face*8,a.y,0,q.outcome==='failed'?'halfKneel':'guard',a.face);
  const clear=R(d.x-d.face*12,d.y,0,'guard',d.face);
  next={desc:{clip:'namedFinisherAttempt'},seq:[start,{t:.48,a,d,contact:'',stage:'Finisher setup'},{t:1,a:retreat,d:clear,contact:'',stage:q.outcome==='failed'?'Setup fails':'Opponent escapes'}],duration:1250};
 }else if(n.family==='submission'){
  const hold=built.seq.slice(1).filter(f=>f.contact&&f.t<1).at(-1);if(!hold||!(hold.t>0))return 0;
  next={desc:built.desc,seq:built.seq.filter(f=>f.t<=hold.t).map(f=>({...f,t:f.t/hold.t})),duration:Math.max(1350,built.duration*hold.t),terminalSubmission:true};
 }else{
  const end=built.seq.at(-1),R=rig.R;
  // The narrated finisher has landed. Keep the opponent down for the
  // subsequent official cover rather than resetting to a neutral guard.
  end.d=R(end.d.x,end.d.y,0,'flat',end.d.face);
  if(q.exhausted)end.a=R(end.a.x,end.a.y,0,'sideDown',end.a.face);
  end.contact='';next.impacts=rig.impactCues(next,n,{});
  next.crowdBig=true;next.duration=Math.max(next.duration,1500);
 }
 if(q.outcome==='landed'){rig.finisherChoreo(next,M[side],{submission:n.family==='submission',exhausted:!!q.exhausted});rig.prepareMajorImpacts(next);}
 officialPin=q.outcome==='landed'&&n.family!=='submission'&&!q.exhausted?{side,pending:true,count:0}:null;
 refSignal=null;rigAnim=next;rigLead=side;rigPrevious=null;setRigStatures(next,side);
 next.condition={a:visualCondition[side],d:visualCondition[otherSide(side)]};
 rigStart=now;rigPausedAt=paused?now:null;rigDuration=next.duration/Number($('speed').value);rigHeld=rig.at(next,1);
 phase(q.outcome==='landed'?(n.family==='submission'?'Submission':'The finish'):'Finisher attempt');
 return next.duration+100;
}
function officiateLine(l,now){
 if(l.namedMoveCue){const delay=namedMovePresentation(l.namedMoveCue,now);if(delay)return delay;}
 if(l.finishCue&&l.finishCue.kind!=='submission_end'){
  const delay=bookedFinishClip(l.finishCue,now);if(delay)return delay;
 }
 const info=pinLine(l.text),n=l.actionId&&E.GRAPH.A[l.actionId];
 // The authored graph clip already depicts its own count and kick-out.
 if(n&&rig.pinKind(n))return 0;
 const explicit=l.kind==='count',final=info.counts.includes(3);
 if(l.ropeContact){
  // The three booked finish cues use the managed wrestler as the covering
  // wrestler. In the protected loss it is the opponent who reaches the rope.
  officialClip('w',l.ropeContact,now);
  const release=l.ropeContact==='footBreak',pin=l.ropeContact==='leveragePin';
  officialPin=pin?{side:'w',count:0}:null;
  refSignal=release?{kind:'break',at:now,span:800/Number($('speed').value)}:null;
  phase(release?'Rope break':pin?'Pin attempt':'Submission');
  return 800;
 }
 if(info.tap&&explicit){
  if(!rigAnim){const side=pinSide(l,true),nowA=capturePresentation(side,now),nowD=capturePresentation(otherSide(side),now),dir=nowA.x<=nowD.x?1:-1;const a=rig.R(nowD.x-dir*12,nowD.y-2,0,'kneel',dir),d=rig.R(nowD.x,nowD.y,0,'flat',-dir);rigAnim={desc:{clip:'submissionCheck'},seq:[{t:0,a:nowA,d:nowD,contact:'',stage:'Current position'},{t:1,a,d,contact:'ground-head',stage:'Submission'}],duration:350};rigLead=side;setRigStatures(rigAnim,side);rigStart=now;rigDuration=350/Number($('speed').value);}
  officialPin=null;refSignal={kind:'tap',side:l.finishCue?.side||rigLead,at:now,span:650/Number($('speed').value)};
  phase('Submission');return 700;
 }
 if(explicit&&(info.cover||info.counts.length)){
  const side=pinSide(l,final);
  if(!officialPin||officialPin.pending||officialPin.side!==side||officialPin.finished){
   officialClip(side,'hold',now);officialPin={side,count:0};
  }
  if(info.counts.length){
   officialPin.count=info.counts.at(-1);
   const duration=Math.max(600,info.counts.length*430);
   refSignal={kind:'count',counts:info.counts,at:now,span:duration/Number($('speed').value)};
   if(final)officialPin.finished=true;
   if(info.escape&&!final){
    officialClip(side,'escape',now,duration);officialPin={side,count:officialPin.count,finished:true};
    refSignal={kind:'countEscape',counts:info.counts,at:now,span:duration/Number($('speed').value),escapeSpan:680/Number($('speed').value)};
    phase('Kick-out');return duration+780;
   }
   phase(final?'The finish':'Pin attempt');return duration+100;
  }
  phase('Pin attempt');return 600;
 }
 if(officialPin&&!officialPin.pending&&!officialPin.finished&&(info.escape||info.rope)&&['crowd','play','count'].includes(l.kind)){
  const near=!info.rope&&officialPin.count>=2;officialClip(officialPin.side,info.rope?'release':'escape',now);officialPin=null;refSignal={kind:info.rope?'break':'escape',near,at:now,span:680/Number($('speed').value)};
  phase(info.rope?'Rope break':'Kick-out');return 800;
 }
 return 0;
}
function floorLine(l,now){
 const t=l.text||'';
 if(!rigAnim||!M||!rigAnim.to)return 0;
 const f=rigFrameAt(now),outside=rig.arenaZone(f.a)!=='ring'||rig.arenaZone(f.d)!=='ring';
 if(!outside)return 0;
 const count=/referee (?:is up to|has reached|reaches) (six|eight|[0-9]+)/i.exec(t)||/rolls in at (eight)/i.exec(t);
 if(count&&!['nodq','anywhere'].includes(M.o?.stip)){const num={six:6,eight:8}[count[1].toLowerCase()]||Number(count[1]);if(Number.isFinite(num))refSignal={kind:'floorCount',count:num,at:now,span:1300/Number($('speed').value)};}
 // The engine occasionally resets physical state directly during a
 // narrated return. Use its actual line, not an invented timed outcome.
 if(!/both wrestlers scramble back|scramble back through the ropes|beat the referee.s count back|choose to go back through the ropes|choose to take the fight back inside|return through the ropes by choice|climb back into the ring|rolls .+ back under the bottom rope|slides .+ under the bottom rope|choose to bring the fight back inside/i.test(t))return 0;
 const n=E.GRAPH.A.roll_inside,next=rig.build(rigPrevious,n,rigLead);
 rig.handoverStart(next,f,false);rig.outsideChoreo(next,{physical:{locations:{w:'ring',f:'ring'},area:'ring',grip:null}},rigLead);
 rigAnim=next;setRigStatures(next,rigLead);rigStart=now;rigDuration=next.duration/Number($('speed').value);rigHeld=rig.at(next,1);rigPrevious=n;
 if(paused)rigPausedAt=now;
 return next.duration;
}
// Schedule only genuine delivered-finisher narration and second-count
// beats. A short pulse is independent of the next graph clip, so it
// can ease back out across a normal handover.
function queueCameraPulse(at,duration,power){
 if(reducedMotion()||!Number.isFinite(at)||!(duration>0))return;
 cameraPulses.push({at,duration,power});
 cameraPulses=cameraPulses.filter(p=>p.at+p.duration>at-2000).slice(-4);
}
function cameraStrength(clock){
 if(mode!=='live'||reducedMotion()){cameraPulses=[];return 0;}
 cameraPulses=cameraPulses.filter(p=>clock<p.at+p.duration);
 let amount=rigAnim?Math.max(pinCameraStrength(rigAnim,rigProgress(clock)),rig.impactBroadcast(rigAnim,rigProgress(clock)).focus):0;
 for(const p of cameraPulses){const t=(clock-p.at)/p.duration;amount=Math.max(amount,p.power*cameraEnvelope(t,0,.25,.5,1));}
 return amount;
}
// Reuse an occupied seat and its look. The audience actor is presentation
// only and is never included in normal wrestling graph events.
function audienceActor(role){
 const key='crowd_'+role;
 if(world[key])return world[key];
 const used=new Set(Object.values(world).filter(a=>a.spectator).map(a=>a.seat));
 const seats=[...audience.occupied].filter(i=>!used.has(i)).sort((i,j)=>{
  const a=audience.seats[i],b=audience.seats[j],target=role==='heckler'?48:role==='filmer'?446:432,y=role==='nan'?125:190;
  return Math.abs(a.x-target)+Math.abs(a.y-y)-Math.abs(b.x-target)-Math.abs(b.y-y);
 });
 const seat=seats[0],s=audience.seats[seat],person=audience.people[seat],home=s?unproject(s.x,s.y):[role==='heckler'?145:825,380];
 const a=makeActor(key);a.spectator=true;a.seat=seat;a.home=home;
 a.look={...managerLook('f'),attire:{cut:'shirt'},base:['#535767','#705251','#495a63','#756e5b','#4e5450','#67617a','#59677a','#886b55','#385a57','#795f79','#87724c','#6e7781','#834d47','#586f67','#927b8d','#465372'][person?.shirt??0],skin:person?.portraitSkin||['#e0b997','#b98965','#8f654e','#6a4939','#4e332c','#c59a77','#a4775b','#efd1ae'][person?.skin??0],portraitHead:person?.head||null};
 Object.assign(a,{x:home[0],y:home[1],tx:home[0],ty:home[1],fromX:home[0],fromY:home[1],incidentFace:role==='heckler'?1:-1});
 if(role==='nan')a.look={...a.look,portraitHead:null,hair:'#d2d0cb',base:'#746780',attire:{cut:'shirt'}};
 world[key]=a;return a;
}
function seatSpectator(a,prop){
 a.seatedProp=prop;a.visible=false;a.leaving=false;
}
function moveHecklerBack(a){
 const old=a.seat,seat=audience.seats[old];if(!seat)return;
 const used=new Set(Object.values(world).filter(x=>x!==a&&x.spectator).map(x=>x.seat));
 const candidates=audience.seats.map((s,i)=>({s,i})).filter(({s,i})=>s.section===seat.section&&!used.has(i)&&Math.abs(s.x-240)>Math.abs(seat.x-240));
 candidates.sort((u,v)=>Math.abs(u.s.y-seat.y)+Math.abs(u.s.x-seat.x)-Math.abs(v.s.y-seat.y)-Math.abs(v.s.x-seat.x));
 const target=candidates[0];if(!target)return;
 if(!audience.occupied.has(target.i)){audience.occupied.delete(old);audience.occupied.add(target.i);}
 [audience.people[old],audience.people[target.i]]=[audience.people[target.i],audience.people[old]];
 a.seat=target.i;a.home=unproject(target.s.x,target.s.y);
}
function crowdIncidentLine(l,now){
 const q=l.crowdIncident;if(!q)return 0;
 const a=audienceActor(q.role),key=a.side,left=q.role==='heckler',edge=left?250:720,inside=left?400:510,opponent=left?'w':'f';
 a.leaving=false;
 if(q.beat==='show_sign'){a.prop='sign';move(key,...a.home,'wave',450);return 900;}
 if(q.beat==='family_wave'){a.prop='sign';move(key,...a.home,'wave',700);world.w.incidentFace=1;move('w',620,345,'wave',750);return 1450;}
 if(q.beat==='nan_approach'){
  a.prop='sign';const y=Math.max(295,Math.min(395,a.home[1]));
  move(key,810,y,'stand',650);world.f.incidentFace=1;
  move('f',782,y,'stand',1600,[[670,390],[720,390],[782,390]]);return 1750;
 }
 if(q.beat==='nan_tap'){a.prop='sign';move(key,a.tx,a.ty,'point',450);move('f',world.f.tx-5,world.f.ty,'sell',650);return 1200;}
 if(q.beat==='nan_heckle'){a.prop='sign';move(key,...a.home,'point',750);return 1300;}
 if(q.beat==='seat_sign'){
  seatSpectator(a,'sign');
  if(world.f.tx>ring.r)move('f',613,220,'stand',1500,[[720,390],[670,390]]);
  delete world.f.incidentFace;delete world.w.incidentFace;return 1650;
 }
 if(q.beat==='phone_on'||q.beat==='phone_second'){a.prop='phone';move(key,...a.home,'point',500);return 1000;}
 if(q.beat==='play_camera'){a.prop='phone';move(key,...a.home,'point',400);world.w.incidentFace=1;move('w',650,345,'celebrate',700);return 1350;}
 if(q.beat==='phone_off'){a.prop=null;move(key,...a.home,'stand',450);return 950;}
 if(q.beat==='seat_phone'){seatSpectator(a,a.prop);delete world.w.incidentFace;return 500;}
 if(q.beat==='move_back'){moveHecklerBack(a);move(key,...a.home,'stand',900);return 1100;}
 if(q.beat==='heckle_only'){move(key,...a.home,'point',600);return 1100;}
 if(q.beat==='security'){a.security=true;move(key,...a.home,'stand',450);return 1000;}
 if(q.beat==='stand'){move(key,...a.home,'stand',400);return 700;}
 if(q.beat==='stare'||q.beat==='work'||q.beat==='point'){
  releaseRig(now);rigPrevious=null;
  move(key,...a.home,q.beat==='point'?'point':'stand',400);
  if(q.beat!=='point'){world.w.incidentFace=-1;move('w',310,310,q.beat==='work'?'point':'guard',650);}
  return 1400;
 }
 if(q.beat==='enter'){
  releaseRig(now);rigPrevious=null;
  move(key,inside,310,'stand',1400,[[edge,380],[left?305:670,380]]);
  move(opponent,left?427:550,310,'guard',650);return 1550;
 }
 if(q.beat==='bump'){
  world.w.incidentFace=-1;move('w',424,310,'grapple',420);
  move(key,390,310,'down',650);return 1100;
 }
 if(q.beat==='dropkick'||q.beat==='missed'||q.beat==='shove'){
  a.incidentFace=1;
  move(key,q.beat==='missed'?500:530,310,q.beat==='shove'?'grapple':'dropkick',600);
  if(q.beat!=='missed')move('f',565,310,q.beat==='shove'?'sell':'down',650);
  return 800;
 }
 if(q.beat==='land'){move(key,a.tx,a.ty,'down',350);return 650;}
 if(q.beat==='recover'){move(key,a.tx,a.ty,'stand',550);return 800;}
 if(q.beat==='exit'){
  const wasInside=a.tx>=ring.l&&a.tx<=ring.r;
  move(key,...a.home,'stand',wasInside?1200:450,wasInside?[[left?305:670,380],[edge,380]]:[]);
  a.leaving=true;delete world.w.incidentFace;delete world.f.incidentFace;
  if(mode==='live'){move('w',427,290,'guard',550);move('f',541,290,'guard',550);}
  return wasInside?1300:650;
 }
 return 0;
}
// These beats are presentation only; never insert a move into the live graph.
function promoPresentation(l,clock){
 const q=l.promoCue;if(!q)return 0;
 const a=world[q.side];if(!a?.visible)return 0;
 if(mode==='entrance'&&!skipEntrance){
  if(q.kind==='ambush_sell')move(q.side,a.tx,a.ty,'hurt',650);
  else if(q.kind==='rally'){move(q.side,a.tx,a.ty,'wave',650);crowdPulse={kind:'cheer',power:.7,at:clock,span:1000/Number($('speed').value)};}
  else if(q.kind==='wary')move(q.side,a.tx,a.ty,'guard',650);
  else if(q.kind==='respect')move(q.side,a.tx,a.ty,'openhands',650);
  else return 0;
  return 850;
 }
 if(mode==='result'&&q.kind==='promise_verdict'){
  crowdPulse={kind:q.kept?'cheer':'boo',power:.7,at:clock,span:1000/Number($('speed').value)};
  // A broken prediction can be an intended heel beat, not an injury.
  move(q.side,a.x,a.y,q.kept?'celebrate':'openhands',600);return 950;
 }
 return 0;
}
// Presentation-only authored beats for the four existing stipulations.
function stipulationLine(l,clock){
 const q=l.stipCue;if(!q||['submission_selected','hardcore_selected'].includes(q.kind))return null;
 if(q.kind==='rules'){if(q.stip==='falls')stipVisual.score={w:0,f:0};return 0;}
 if(q.kind==='final_score'){stipVisual.score={...q.score};return 0;}
 if(mode!=='live')return 0;
 const side=q.side,other=otherSide(side);
 if(q.kind==='hardcore_cover'){
  if(!officialPin||officialPin.side!==side){officialClip(side,'hold',clock);officialPin={side,count:0};}
  refSignal=null;phase('Pin attempt');return 650;
 }
 if(q.kind==='fall_move'){
  const submission=['crossface','armbar'].includes(q.method);
  const cue=submission?{kind:'sub_hold',side,moveId:q.method==='armbar'?'sm_armbar':'sm_crossface'}:{kind:q.method,side};
  return bookedFinishClip(cue,clock)||null;
 }
 if(q.kind==='fall_count'){
  if(!rigAnim)officialClip(side,'hold',clock);
  officialPin={side,count:3,finished:true};
  refSignal={kind:'count',counts:[1,2,3],at:clock,span:1290/Number($('speed').value)};
  phase('Fall count');return 1390;
 }
 if(q.kind==='submission_end'){
  officialPin=null;refSignal={kind:q.passout?'submission_stop':q.verbal?'submission_verbal':'tap',side,at:clock,span:950/Number($('speed').value)};
  phase(q.passout?'Referee stoppage':q.verbal?'Verbal submission':'Submission');return 1050;
 }
 const prior=rigAnim?rigFrameAt(clock):{a:capturePresentation(side,clock),d:capturePresentation(other,clock),contact:'',strength:0};
 const swap=!!rigAnim&&rigLead!==side,pa=swap?prior.d:prior.a,pd=swap?prior.a:prior.d;
 const R=(x,y,pose,face=1,z=0,rot=0)=>{const p=point(x,y);return rig.R(p[0]-240,p[1]-146,z,pose,face,rot);};
 const F=(t,a,d,stage,contact='')=>({t,a,d,stage,contact});
 const seq=[F(0,pa,pd,'Current position')];
 const k=q.kind;
 const add=(t,a,d,stage,contact='')=>seq.push(F(t,a,d,stage,contact));
 let duration=2200,officiating=null,scene=null;
 const settle=(x,y,pose='guard',victim='guard')=>[R(x-40,y,pose,1),R(x+40,y,victim,-1)];
 const floor=['crowd_cover','bar_cover','stage_finish','merch_finish','aisle_finish','bar_finish'].includes(k)||(k==='anywhere_terminal'&&q.location!=='ring');
 if(k==='fall_score'){
  stipVisual.score={...q.score};add(1,...settle(485,284),'Separate for next fall');duration=950;officialPin=null;refSignal=null;
 }else if(k==='fall_cradle'){
  add(.5,R(460,285,'grab'),R(500,285,'crouch',-1),'Catch the cradle');
  add(1,R(475,285,'pin'),R(497,285,'flat',-1),'Cradle held','leg');duration=1050;
  officialPin={side,count:0};
 }else if(k==='submission_hold'||k==='submission_break'||k==='submission_finish'||k==='submission_passout'||k==='submission_leverage'){
  const rope=k==='submission_break'||k==='submission_leverage',y=rope?163:284;
  add(.40,R(455,y,'grab'),R(495,y,'kneel',-1),'Take the hold');
  add(.75,R(474,y,'headlock'),R(495,y,'prone',-1),'Submission applied','ground-head');
  if(k==='submission_break')add(1,R(460,220,'kneel'),R(510,220,'kneel',-1),'Rope break and release');
  else add(1,R(474,y,'headlock'),R(495,y,'prone',-1),'Submission held','ground-head');
  duration=1800;officialPin=null;
  if(k==='submission_break')refSignal={kind:'break',at:clock+duration*.7/Number($('speed').value),span:600/Number($('speed').value)};
 }else if(k==='anywhere_terminal'){
  const locations={stage:[485,88],crowd:[115,340],ringside:[755,360],bar:[855,285],backstage:[485,42],merch:[840,388],aisle:[232,352],ring:[485,284]};
  const [x,y]=locations[q.location]||locations.ring,dir=x<485?-1:1;
  const a=(offset,pose,z=0)=>R(x-dir*offset,y,pose,dir,z),d=(offset,pose,z=0)=>R(x+dir*offset,y,pose,-dir,z);
  if(q.location!=='ring'){
   const edge=x<485?250:720,walkY=['stage','backstage'].includes(q.location)?115:370;
   add(.22,R(edge,walkY,'run',dir),R(edge+dir*40,walkY,'sell',-dir),'Move towards '+q.location);
  }
  add(.40,a(52,'grab'),d(18,'guard'),'Reach '+q.location);
  if(q.action==='slam'){
   add(.62,a(20,'lift'),d(12,'spread',18),'Lift opponent');
   add(.81,a(24,'kneel'),d(14,'flat'),'Slam onto the surface');
  }else if(q.action==='strike'||q.action==='low'){
   add(.63,a(12,q.action==='low'?'crouch':'punch'),d(12,'sell'),q.action==='low'?'Low blow':'Decisive strike',q.action==='strike'?'strike':'');
   add(.82,a(26,'kneel'),d(14,'flat'),'Opponent falls');
  }else if(q.action==='miss'){
   add(.61,a(48,'guard'),d(25,'run'),'Opponent charges');
   add(.78,a(35,'guard'),d(48,'fall'),'Missed charge into barricade');
  }else{
   add(.60,a(16,'grab'),d(12,'crouch'),q.action==='cradle'?'Catch the cradle':'Catch opponent off guard','upper-body');
   add(.80,a(12,'pin'),d(14,'tuck'),'Fold into cover','leg');
  }
  add(1,a(12,'pin'),d(q.action==='miss'?30:14,'flat'),'Shoulders held down','leg');
  duration=2800;officialPin={side,count:0};
  scene=q.location==='ring'?null:{kind:q.location==='merch'?'merch_finish':q.location==='bar'?'bar_finish':'anywhere_'+q.location,side,x,y};
 }else if(floor){
  const loc={crowd_cover:[115,340],bar_cover:[855,285],stage_finish:[485,88],merch_finish:[840,388],aisle_finish:[232,352],bar_finish:[855,285]}[k],x=loc[0],y=loc[1],dir=x<485?-1:1;
  const a=(offset,pose,z=0)=>R(x-dir*offset,y,pose,dir,z),d=(offset,pose,z=0)=>R(x+dir*offset,y,pose,-dir,z);
  // Leave through the ropes; the selected venue area then becomes the cover location.
  const edge=x<485?250:720,walkY=k==='stage_finish'?115:370;
  add(.22,R(edge,walkY,'run',dir),R(edge+dir*40,walkY,'sell',-dir),'Leave the ring');
  add(.48,a(55,'grab'),d(12,'sell'),'Reach '+k.replace(/_/g,' '));
  add(.62,a(14,'kneel'),d(14,'flat'),'Landing on the floor');
  const near=k.endsWith('_cover');
  if(near){
   add(.70,a(12,'pin'),d(14,'flat'),'Cover on the floor','leg');
   add(.90,a(12,'pin'),d(14,'flat'),'Two count','leg');
   add(1,a(60,'kneel'),d(22,'sideDown'),'Shoulder up');
   officiating={begin:.70,end:.90,counts:2,escape:true,owner:'a'};duration=4300;
  }else{
   add(1,a(12,'kneel'),d(14,'flat'),'Finish on the floor');duration=2600;
  }
  scene={kind:k,side,x,y};
 }else if(['chair_hit','chair_finish','chair_reverse','chair_miss','table_break','table_finish'].includes(k)){
  const table=k.startsWith('table'),x=k==='table_break'?748:485,y=k==='table_break'?358:290;
  const a=(offset,pose,z=0)=>R(x-offset,y,pose,1,z),d=(offset,pose,z=0)=>R(x+offset,y,pose,-1,z);
  add(.23,R(k==='table_break'?720:710,360,'crouch'),R(k==='table_break'?748:525,340,'sell',-1),'Collect '+(table?'table':'chair'));
  if(table){
   add(.46,a(40,'grab'),d(12,'sell'),'Set the table');
   add(.66,a(20,'lift'),d(12,'spread',19),'Lift over the table');
   add(.82,a(25,'kneel'),d(12,'flat'),'Table breaks');
   add(1,a(36,'kneel'),d(12,'flat'),'After impact');
   duration=2900;
  }else if(k==='chair_finish'){
   add(.46,a(38,'crouch'),d(16,'sell'),'Set the chair on the mat');
   add(.70,a(20,'grab'),d(10,'spread',12),'Finisher onto the chair');
   add(1,a(22,'kneel'),d(10,'flat'),'After impact');duration=2600;
  }else if(k==='chair_reverse'){
   add(.43,a(35,'guard'),d(22,'lift'),'Opponent raises the chair');
   add(.60,a(12,'punch'),d(18,'sell'),'Intercept the chair');
   add(.78,a(12,'punch'),d(15,'fall'),'Chair impact');
   add(1,a(28,'kneel'),d(15,'flat'),'After impact');duration=2600;
  }else if(k==='chair_miss'){
   add(.47,a(45,'guard'),d(18,'lift'),'Chair raised by the opponent');
   add(.70,a(16,'crouch'),d(35,'punch'),'Swing misses');
   add(1,a(12,'pin'),d(18,'flat'),'Roll-up','leg');duration=2400;
  }else{
   add(.48,a(36,'lift'),d(16,'sell'),'Chair raised');
   add(.74,a(12,'punch'),d(15,'fall'),'Chair impact');
   add(1,a(28,'kneel'),d(15,'flat'),'After impact');duration=2400;
  }
  scene={kind:k,side,x,y};
  if(table&&!stipVisual.debris.some(b=>b.x===x&&b.y===y))stipVisual.debris.push({x,y});
 }else return null;
 officialPin=k==='fall_cradle'||k==='anywhere_terminal'||k==='chair_miss'&&q.finish?{side,count:0}:null;
 if(k!=='submission_break')refSignal=null;
 const next={desc:{clip:'stipulation'},seq,duration,...(officiating?{officiating}:{})};
 if(k==='submission_leverage')next.ropeContact='leverageHold';
 rigAnim=next;rigLead=side;setRigStatures(next,side);rigStart=clock;rigDuration=duration/Number($('speed').value);rigHeld=rig.at(next,1);
 if(paused)rigPausedAt=clock;
 stipVisual.scene=scene;
 phase(k==='fall_score'?'Next fall':k.startsWith('submission')?'Submission':floor?'Falls count anywhere':k.startsWith('fall')?'Fall attempt':'No disqualification');
 return duration+100;
}
function balconyLine(l,now){
 const q=l.balconyCue;if(mode!=='live'||!q||!['approach','climb','botched','landed'].includes(q.phase)||!['w','f'].includes(q.side))return 0;
 const old=rigAnim,prior=old?rigFrameAt(now):{a:capturePresentation(q.side,now),d:capturePresentation(otherSide(q.side),now)};
 const previous=old&&rigLead!==q.side?{a:prior.d,d:prior.a}:prior;
 const next=rig.balconyClip(previous,q.side,q.phase,old?.balcony);
 officialPin=null;refSignal=null;stipVisual.scene=null;rigAnim=next;rigLead=q.side;rigPrevious=null;setRigStatures(next,q.side);rigStart=now;rigPausedAt=paused?now:null;rigDuration=next.duration/Number($('speed').value);rigHeld=rig.at(next,1);
 phase('Wrestling');setStatus(q.phase==='botched'?'Botched balcony dive':q.phase==='landed'?'Balcony dive':q.phase==='climb'?'Up to the balcony':'Into the aisle','Balcony stunt');return next.duration;
}
function botchLine(l,now){
 const q=l.botchCue;if(mode!=='live'||!q||!['w','f'].includes(q.side))return 0;
 const prior=rigAnim?rigFrameAt(now):{a:capturePresentation(q.side,now),d:capturePresentation(otherSide(q.side),now)};
 const previous=rigAnim&&rigLead!==q.side?{a:prior.d,d:prior.a}:prior;
 const next=rig.botchClip(previous,q.id,q.side,!!q.outside);
 officialPin=null;refSignal=null;stipVisual.scene=null;rigAnim=next;rigLead=q.side;rigPrevious=null;setRigStatures(next,q.side);rigStart=now;rigPausedAt=paused?now:null;rigDuration=next.duration/Number($('speed').value);rigHeld=rig.at(next,1);
 phase('Wrestling');setStatus('Botched move','Loss of control');return next.duration;
}
function lineFrame(l){
 // A stale terminal cue must never animate an apron partner as the
 // scorer/receiver. Keep the commentary visible if the cast is stale.
 if(T&&!tagFinishCast(l,{w:world.w?.workerId,f:world.f?.workerId})){
  console.warn('Tag finish presentation pairing mismatch',l.finishPair,l.namedMoveCue);
  log(l.t||stamp(M.t),l.text,'speech');setStatus(l.text,'Finish presentation pairing mismatch');return 0;
 }
 const t=l.t||stamp(M.t),cue=crowdCue(l),clock=paused?(rigPausedAt??performance.now()):performance.now();
 if(cue)crowdPulse={...cue,at:clock,span:cue.span/Number($('speed').value)};
 if(l.lightingCue)arenaLighting=l.lightingCue;
 let equipmentDelay=0;
 if(l.ringCue){
  const {kind,state}=l.ringCue;ringVisual[kind]=state;equipmentDelay=state==='collapse'?2200:1600;
  if(kind==='ref'&&mode==='entrance'){
   move('ref',484,252,['brief','confused','three','steer','trust'].includes(state)?'point':'stand',500);
   if(state==='steer')move('w',440,275,'point',600);
  }
 }
 if(l.kind==='bell'&&l.bellCue&&(mode==='entrance'||mode==='live')){ringVisual.bell=l.bellCue;if(l.bellCue==='broken_pan')ringVisual.panBroken=true;bellSignal={at:clock,final:mode!=='entrance'};}
 const side=entranceSide(l);
 if(side){entered++;if(T)tagEnter(side);else enterRing(side);phase('Entrances');crowdPulse={...(cue||{kind:'cheer',power:.49,span:1150}),at:clock,span:Math.min(2500,entranceMs(side))/Number($('speed').value)};const musicCue=entranceCues[side],title=sfx.themeTitle(side,musicCue);if(title&&sfx.enabled&&!skipEntrance)log(t,'Entrance audio · '+title,'event');}
 // Audio follows the same sampled crowd reaction as the sprites.
 if(mode==='entrance'&&l.kind==='bell'){$('skipEntrances').disabled=true;sfx.endEntrance();sfx.bell(false,l.bellCue);mode='live';move('w',427,290,'guard');move('f',541,290,'guard');phase('Wrestling');}
 const crowdDelay=(mode==='entrance'||mode==='live'||mode==='result')?crowdIncidentLine(l,clock):0;
 const botchDelay=balconyLine(l,clock)||botchLine(l,clock);
 const previousSignal=refSignal,stipDelay=botchDelay?null:stipulationLine(l,clock),cornerDelay=mode==='live'||mode==='entrance'?cornerLine(l):0,floorDelay=mode==='live'&&!botchDelay&&stipDelay===null?floorLine(l,clock):0,officialDelay=mode==='live'&&!botchDelay?(stipDelay??officiateLine(l,clock)):0;
 if(mode==='live'){
  const speed=Number($('speed').value);
  if(l.namedMoveCue?.outcome==='landed'&&rigAnim?.finisherBeat){
   const b=rigAnim.finisherBeat,peak=rigStart+rig.cuePlaybackTime(rigAnim,b.impact)*rigDuration;
   const span=Math.max(360,Math.min(950,1100/speed));
   queueCameraPulse(Math.max(clock,peak-span*.25),span,1);
  }else if(!l.namedMoveCue&&namedFinishCue(l,M))queueCameraPulse(clock,Math.max(300,Math.min(850,850/speed)),1);
  if(refSignal&&refSignal!==previousSignal){const sig=refSignal;
   if((sig.kind==='count'||sig.kind==='countEscape')&&sig.counts.includes(2)&&!sig.counts.includes(3)){
    const at=sig.at+sig.span*(sig.counts.indexOf(2)+.25)/sig.counts.length;queueCameraPulse(at,Math.max(260,650/speed),.9);
   }else if(sig.kind==='escape'&&sig.near)queueCameraPulse(sig.at,Math.max(260,600/speed),.85);
  }
 }
 if(l.kind==='bell'){refPose='stand';world.ref.pose='stand';officialPin=null;refSignal=null;}
 if(M.stage==='over'&&l.kind==='bell'&&mode!=='result'){
  sfx.bell(true,l.bellCue);if(!crowdPulse||clock-crowdPulse.at>=crowdPulse.span)crowdPulse={kind:'cheer',power:.9,at:clock,span:1450/Number($('speed').value)};releaseRig(clock);mode='result';phase('The bell');
  if(stipVisual.scene&&M.o.stip==='anywhere'){const v=M.graph?.outcome?.winner;if(v==='w'||v==='f'){const a=world[v],d=world[otherSide(v)];move(v,a.x,a.y,'celebrate',550);move(d,d.x,d.y,'down',350);const r=world.ref;move('ref',r.x,r.y,'stand',350);}}
  // The graph's actual outcome takes precedence over the booked finish.
  // "double" is an off-script win in this engine, not a draw.
  const victor=M.graph?.outcome?.winner;
  sfx.stopTheme();
  if(victor==='w'||victor==='f'){
   sfx.victory(victor);
   const title=sfx.themeTitle(victor);
   if(title&&sfx.enabled)log(t,'Winner music · '+(victor==='w'?M.w.name:M.f.name)+' · '+title+' (Abstraction)','event');
  }
 }
 if(beta){const speaker=D.BOOTH?.[l.who];betaLines.push({t,text:l.text,kind:l.kind||'',big:!!l.big,who:l.who||'',speaker:speaker?{name:speaker.name,short:speaker.short,img:speaker.img}:null});if(betaLines.length>41)betaLines.shift();}
 const voices={pbp:'Gloria',colour:'Vic',runner:'Backstage'};
 log(t,(voices[l.who]?voices[l.who]+' · ':'')+l.text,l.kind==='rating'?'speech':'');
 if(mode==='result'||l.kind==='count'||l.kind==='bell'||mode==='entrance')setStatus(l.text,l.kind==='rating'?'Official rating':'Engine commentary');
 else $('detail').textContent=l.text;
 const promoDelay=promoPresentation(l,clock);
 stats(t);return Math.max(botchDelay,officialDelay,cornerDelay,floorDelay,crowdDelay,l.lightingCue?1500:0,equipmentDelay,promoDelay);
}
function conditionSnapshot(M){
 const out={};for(const side of ['w','f']){const knock=side==='w'&&M.gearPlan?.knock,actual=side==='w'?!!M.injury:!!M.foeHurt,ambush=M.t<120?M.promoContract?.[side]:null,hurt=actual||!!knock||!!ambush;out[side]={stamina:Number(side==='w'?M.wSt:M.fSt)||0,damage:Number(M.graph?.damage?.[side])||0,hurt,part:(actual?(side==='w'?M.injuryPart:M.foeInjuryPart):null)||(knock?M.gearPlan.part:null)||ambush||M.graph?.selling?.[side]?.part||M.graph?.targets?.[side]||''};}return out;
}
function enqueueEngine(){
 if(T)return enqueueTag();
 const previous=seenEvent;if(betaCareerPlay)betaJournal.push(['n']);const l=E.next(M);const events=M.graph?.events||[];const idx=previous?events.lastIndexOf(previous):-1;
 const added=events.slice(idx+1);if(events.length)seenEvent=events.at(-1);
 const condition=conditionSnapshot(M);
 for(const e of added){if(!e.id.startsWith('outcome_'))buffer.push({kind:'event',e:{...e,visualCondition:condition,visualCrowd:M.crowd}});}
 if(l)buffer.push({kind:'line',l,condition,crowd:M.crowd});
 if(!l&&M.decision)buffer.push({kind:'decision'});
 else if(!l&&M.done)buffer.push({kind:beta&&betaMoment==='match'?'debrief':'afterStart'});
}
// ---- Tag matches ----
const tagLab=()=>!!TagE&&new URLSearchParams(window.OfficeOfflineRingQuery||location.search).get('tag')==='1';
// Each team's corner: the partner's spot on the apron, where the legal wrestler reaches
// to tag, and where the incoming wrestler steps in. w works the near-left post, f the far-right.
function startTagLab(w,f,p,seed,c,sheet){
 const div=D.divisionOf(w.id),valid=x=>x&&D.divisionOf(x.id)===div&&!x.injury;
 const wp=D.TALENT.find(x=>x.id===$('workerPartner').value),fp=D.FOES.find(x=>x.id===$('opponentPartner').value);
 if(!valid(wp)||!valid(fp)||new Set([w.id,f.id,wp.id,fp.id]).size!==4)throw Error('Select four different eligible wrestlers in the same division.');
 if(!G.W(wp.id))G.S.roster.push({...wp});
 T=TagE.create({cid:c.id,seed,p,...(sheet?{sheet}:{}),slot:c.slot,feudHeat:c.feudHeat,finish:c.finish,minutes:Number($('minutes').value),plan:{game:$('plan').value,leash:'script',talk:'none'},identity:{manager:'Ring Lab',stable:'Test Stable'},
  teams:[{id:'tt-lab-w',name:w.short+' & '+wp.short,members:[{...w},{...wp}]},{id:'tt-lab-f',name:f.short+' & '+fp.short,members:[{...f},{...fp}]}]});
 return T.M;
}
function setupTagActors(){
 const ready=[];
 for(const side of ['w','f']){
  world[side].name=T.people[T.legal[side]].worker.name;world[side].workerId=T.legal[side];
  const id=T.sides[side].members.find(x=>x!==T.legal[side]),worker=T.people[id].worker,a=makeActor(side+'Apron');
  Object.assign(a,{teamSide:side,apron:true,workerId:id,name:worker.short,look:wrestlerLook(worker,side,G.S,E,selectedAgePreview())});
  world[a.side]=a;ready.push(requestPortraitLook(a));
 }
 return ready;
}
// One tag frame: its team entrances, tag beats, graph events and commentary, in order.
function enqueueTag(){
 if(betaCareerPlay)betaJournal.push(['n']);
 const f=TagE.next(T);queueTagFrame(f);
}
function queueTagFrame(f){
 const condition=conditionSnapshot(M);
 if(!f){if(T.done)buffer.push(...(beta&&betaMoment==='match'?[{kind:'debrief'}]:[{kind:'exitF'},{kind:'exitW'},{kind:'complete'}]));return;}
 if(f.kind==='entrance'){
  // The same entrance line starts both team members; environment and bell cues
  // must stay in the production engine's order, not be replayed after both walkouts.
  f.lines.forEach(l=>buffer.push({kind:'line',l,condition,crowd:M.crowd}));
  return;
 }
 const approach=f.events.find(e=>e.id==='tag_approach'),contact=f.events.find(e=>e.id==='tag_contact');
 const double=f.events.find(e=>e.id==='double_team'),save=f.events.find(e=>e.id==='partner_save'),cheap=f.events.find(e=>['illegal_interference','legal_interference'].includes(e.id)),prevented=f.events.find(e=>e.id==='tag_interference_prevented');
 if(approach)buffer.push({kind:'tagApproach',side:approach.side,hope:f.events.some(e=>e.id==='tag_hope')});
 const escape=f.events.find(e=>e.id==='tag_escape_opening');if(escape)buffer.push({kind:'tagEscapeOpening',side:escape.side});
 const cutoff=f.events.find(e=>e.id==='tag_cutoff');if(cutoff)buffer.push({kind:'tagCutoff',side:cutoff.side},{kind:'tagCutoffReturn',side:cutoff.side});
 const refused=f.events.find(e=>e.id==='tag_refused');
 if(contact||refused){
  const event=contact||refused;
  buffer.push({kind:'tagHands',side:event.side,hot:!!event.hot,refused:!!refused});
  if(contact)buffer.push(...tagContactFrames(contact,double,f.events.some(e=>e.id==='tag_comeback_start')));
  else buffer.push({kind:'tagRecover',side:event.side});
 }
 // A hot tag with the advantage: both partners hit the opponent before one leaves.
 if(double)buffer.push({kind:'tagTandemSetup',side:double.side,move:double.move},{kind:'tagTandem',side:double.side,move:double.move});
 for(const e of f.events)if(e.graph&&!e.id.startsWith('outcome_'))buffer.push({kind:'event',e:{...e,visualCondition:condition,visualCrowd:M.crowd}});
 const returns=new Set();if(double)returns.add(double.side);
 for(const l of f.lines){
  // The partner breaks up the count as the call is made, and the cheap shot lands
  // as it is called, so the picture never runs ahead of the commentary.
  const saveHit=save&&l.textureId==='tag-partner-save',saveWarning=save&&save.refereeWarned&&l.textureId==='tag-save-warning';
  const stopped=prevented&&l.textureId==='tag-interference-prevented',missed=cheap&&l.textureId==='tag-counter-missed';
  const cheapHit=cheap&&(l.textureId==='tag-cheap-shot'||l.kind==='bad'&&/cheap shot/.test(l.text));
  if(saveHit){buffer.push({kind:'tagRunIn',side:save.side},{kind:'tagHit',side:save.side});returns.add(save.side);}
  if(stopped||missed)buffer.push({kind:'tagAlert',side:otherSide((stopped?prevented:cheap).side)});
  if(cheapHit)buffer.push({kind:'tagCheap',side:cheap.side,seen:!!cheap.refereeSaw,legal:cheap.id==='legal_interference'},{kind:'tagHit',side:cheap.side,reach:true});
  buffer.push({kind:'line',l,condition,crowd:M.crowd});
  if(saveWarning)buffer.push({kind:'tagWarning',side:save.side});
  if(stopped)buffer.push({kind:'tagWarning',side:prevented.side},{kind:'tagAlertReset',side:otherSide(prevented.side)});
  if(missed)buffer.push({kind:'tagAlertReset',side:otherSide(cheap.side)});
  if(cheapHit&&cheap.refereeSaw&&cheap.id==='illegal_interference')buffer.push({kind:'tagWarning',side:cheap.side});
 }
 for(const side of returns)buffer.push({kind:'tagApronReturn',side});
 if(f.kind==='decision'&&M.decision)buffer.push({kind:'decision'});
}
function tagView(){
 const controls=TagE.tagControls(T);return {...TagE.liveCondition(T),...controls,stipulation:M.o.stip||null,ruleName:window.OfficeStips?.name(M.o.stip)||null,fallScore:stipVisual.score?{...stipVisual.score}:null,canTag:mode==='live'&&controls.canTag,canHold:mode==='live'&&controls.canHold};
}
function tagReport(fin){
 return {...TagE.report(T),receipt:betaCareerPlay?TagE.receipt(T):null};
}
function restoreTagPresentation(production){
 betaLines=T.log.slice(-41).map(l=>{const q=D.BOOTH?.[l.who];return {t:l.t,text:l.text,kind:l.kind||'',big:!!l.big,who:l.who||'',speaker:q?{name:q.name,short:q.short,img:q.img}:null};});
 arenaLighting=T.log.findLast(l=>l.lightingCue)?.lightingCue||'normal';
 for(const l of T.log){const q=l.stipCue;if(q?.kind==='rules'&&q.stip==='falls')stipVisual.score={w:0,f:0};if(q?.score)stipVisual.score={...q.score};if(q?.kind==='table_break'||q?.kind==='table_finish'){const p=q.kind==='table_break'?{x:748,y:358}:{x:485,y:290};if(!stipVisual.debris.some(b=>b.x===p.x&&b.y===p.y))stipVisual.debris.push(p);}if(l.ringCue)ringVisual[l.ringCue.kind]=l.ringCue.state;if(l.bellCue){ringVisual.bell=l.bellCue;if(l.bellCue==='broken_pan')ringVisual.panBroken=true;}}
 const inRing=production.committed||M.stage!=='entrance';
 if(inRing){
  mode=T.done||production.committed?'result':'live';skipEntrance=true;sfx.endEntrance();$('skipEntrances').disabled=true;
  if(championship){championship.pre=true;championship.stage=production.committed?'awarded':'stored';championship.post=!!production.committed;}
  move('w',427,290,'guard');move('f',541,290,'guard');
  if(!production.committed&&M.story?.position==='outside'){move('w',733,358,'guard');move('f',788,358,'guard');}
  for(const side of ['w','f'])if(world[side+'Apron'])move(side+'Apron',...TAG_CORNER[side].apron,'stand');
  settleEntranceActors();phase(mode==='result'?'The bell':'Wrestling');
  visualCondition=conditionSnapshot(M);crowdLevel=M.crowd;seenEvent=M.graph?.events?.at(-1)||null;
 }else{
  for(const side of ['f','w'])if(T.log.some(l=>l.tagEntranceSide===side)){tagEnter(side);settleEntranceActors();}
 }
 stats(E.fmt(M.t));
 if(T.log.length)setStatus(T.log.at(-1).text,'Restored tag match checkpoint');
 if(!paused)setPaused(true);
 if(!production.committed&&T.intervention?.kind==='rescue'&&T.intervention.prefixPublished){const now=rigPausedAt??performance.now();officialClip('f','hold',now);officialPin={side:'f',count:2};rigPausedAt=now+rigDuration;phase('Pin attempt');}
 if(production.committed){
  // Reopen the paid report or the authoritative after-bell scene without
  // generating another result, or replaying any career decisions.
  debrief();
  if(production.afterState){tagAfterReceive(production.afterState,null);resumeDelay=50;if(paused)setPaused(false);else schedule(50);}
  return;
 }
 if(switchDisplay){requestDraw();return;}
 if(T.done&&!production.committed)buffer.push({kind:'debrief'});
 else if(M.decision){buffer.push({kind:'decision'});process();}
 requestDraw();betaPublish();
}
// ---- After the bell, for tag teams ----
// The career begins the scene and applies every call; this plays the lines it sends and
// animates the four people in it, then everyone walks out.
let tagAfter=null;
const tagActor=wid=>Object.values(world).find(a=>a.workerId===wid&&a.visible&&!a.leaving);
function tagAfterView(){
 const v=tagAfter,done=v.stage==='done'&&afterShown>=v.log.length;
 const stages={choose:'Choose the angle',follow:'Respond to the disagreement',postAngle:'Who speaks?',mic:'On the microphone',reply:'Respond to your partner',refusal:'The refused tag',done:'Complete'};
 const cast=['ours','theirs'].flatMap(side=>(v.cast[side]||[]).map(id=>{
  const worker=T.people[id]?.worker,actor=Object.values(world).find(a=>a.workerId===id);
  return {id,side,name:worker?.name||actor?.name||id,portrait:actor?.look?.portraitPath||null,roles:[id===v.cast.talker?'Microphone':null,id===v.cast.scorer?'Scored the fall':null,id===v.cast.fallen?'Took the fall':null,v.facts?.condition?.[id]?.injured?'Injured':null].filter(Boolean)};
 }));
 const stage=afterShown<v.log.length?'playing':v.stage;
 return {stage:v.stage!=='done'?'angle':'done',sceneStage:stage,cast,title:v.title,ask:v.ask,stepLabel:stage==='playing'?'Scene playing':stages[stage]||v.title,planLabel:'',
  log:v.log.slice(0,afterShown).map((text,i)=>{const q=v.cues?.find(q=>q.index===i&&q.speaker),a=q&&tagActor(q.speaker);return {side:q?(v.cast.ours.includes(q.speaker)?'w':'f'):'stage',who:q?(T.people[q.speaker]?.worker.name||a?.name||q.speaker):null,portrait:q?(a?.look?.portraitPath||null):null,text};}),cons:done||afterShown>=v.log.length?v.cons:[],visual:afterVisual};
}
function tagAfterReceive(state,choice){
 if(mode==='debrief'){
  tagAfter=state;afterShown=0;afterVisual='';mode='after';betaMoment='after';phase('After the bell');speech=null;releaseRig(tagClock());
  // Both teams in the ring: partners climb in beside their legal wrestler.
  move('w',430,292,'stand',900);move('f',545,288,'stand',900);move('ref',485,236,'stand',800);
  if(world.wApron?.visible)move('wApron',404,322,'stand',1500,[TAG_CORNER.w.corner]);
  if(world.fApron?.visible)move('fApron',572,316,'stand',1500,[TAG_CORNER.f.corner]);
  // A turn the career has already played out is animated with its first line.
  if(state.turn)tagAfter.beat={id:'turn',at:Math.min(1,state.log.length-1)};
 }else if(mode==='career-wait'){
  const beat=choice?{id:choice.id,at:choice.from}:null;tagAfter=state;tagAfter.beat=beat;mode='after';
 }else return false;
 for(let i=afterShown;i<tagAfter.log.length;i++)buffer.push({kind:'tagAfterLine',index:i});
 buffer.push(tagAfter.stage!=='done'?{kind:'tagAfterDecision'}:{kind:'exitF'},...(tagAfter.stage!=='done'?[]:[{kind:'exitW'},{kind:'complete'}]));
 betaPublish();return true;
}
function tagAfterLine(index){
 const text=tagAfter.log[index]||'',b=tagAfter.beat;afterShown=index+1;speech=null;
 const pulse=crowdCue({text});if(pulse)crowdPulse={...pulse,at:tagClock(),span:pulse.span/Number($('speed').value)};
 setStatus('After the bell',text);
 const cues=tagAfter.cues?.filter(q=>q.index===index)||[];
 if(cues.length){for(const q of cues){if(q.speaker){const a=tagActor(q.speaker);if(a)speech={side:a.side,name:a.name||q.speaker,text};}}buffer.unshift(...cues.map(q=>({kind:'tagAfterCue',cue:q})));betaPublish();return 100;}
 if(b&&b.at===index)tagAfterBeat(b.id);
 const reaction=tagAfter.mic?.partnerReaction;if(reaction?.index===index){const a=tagActor(reaction.id);if(a){const p=tagAt(a);move(a.side,p.x,p.y,'talk',850);}}
 if(b?.id==='confront'&&index===b.at+1)tagAfterBeat('answerRefusal');
 if(b?.id==='beatdown'&&tagAfter.worked===false&&index===b.at+1)tagAfterBeat('fightback');
 // Moments the lines themselves call: a partner walking out, a turn after a blame.
 if(/walk out and leave/.test(text)){const f=tagActor(tagAfter.cast?.fallen);if(f){f.leaving=true;move(f.side,484,28,'stand',2600,[[f.teamSide==='f'||f.side[0]==='f'?736:236,113],[484,113]]);}}
 if(tagAfter.turn&&b?.id!=='turn'&&/ attacks .*This was not in anybody/.test(text))tagAfterBeat('turn');
 betaPublish();return 1800;
}
function tagAfterDecision(){
 speech=null;const v=tagAfter;
 choice(v.ask||v.title,v.options,id=>{if(betaCareerPlay){mode='career-wait';window.parent.postMessage({type:'beta-career-event',stage:'tag',id,logLength:v.log.length},'*');}},['none']);
 return 700;
}
// Career-authored cue IDs, never prose matching. Each phase has a duration
// and uses worker IDs rather than assuming the legal wrestler is the speaker.
function tagAfterCue(q){
 const ids=q.actors||[],a=ids[0],b=ids[1],c=tagAfter.cast||{};
 const get=id=>tagActor(id),clock=tagClock();
 const go=(id,x,y,p='stand',ms=650,route=[],face=null)=>{
  const w=get(id);if(!w)return;updateActor(w,clock);w.afterFace=face;move(w.side,x,y,p,ms,route);
 };
 const hold=(id,p,ms=650,face=null)=>{const w=get(id);if(w)go(id,w.tx,w.ty,p,ms,[],face);};
 const near=(id,other,p,dx=30,ms=650)=>{const w=get(other),v=get(id);if(w&&v){const sign=v.tx<=w.tx?-1:1;go(id,w.tx+sign*dx,w.ty,p,ms,[], -sign);}};
 const official=(x,y,p='separate',ms=650)=>{if(world.ref.visible){updateActor(world.ref,clock);move('ref',x,y,p,ms);}};
 const depart=(id,route,pose='stand',ms=2400)=>{const w=get(id);if(!w)return;updateActor(w,clock);w.afterFace=null;w.leaving=true;move(w.side,484,28,pose,ms,route);};
 const exitRoute=(id,lane=0)=>{const left=c.ours.includes(id),x=left?236+lane*12:736-lane*12;return [[left?302:674,388-lane*14],[x,405-lane*14],[x,113+lane*9],[484+lane*12,113]];};
 const facePair=(id,other,p)=>{const v=get(id),w=get(other);if(v&&w)hold(id,p,750,w.tx>=v.tx?1:-1);};
 const queue=(id,actors,extra={})=>buffer.unshift({kind:'tagAfterCue',cue:{id,actors,...extra}});
 afterVisual=JSON.stringify({id:q.id,actors:ids});
 switch(q.id){
 case 'opening':{
  if(ids.length===2){const left=c.ours.includes(a),x=left?430:540;go(a,x-22,288,'raisehand',800);go(b,x+22,312,'raisehand',800);official(x,260,'raisehand',800);}
  if(q.fallen)hold(q.fallen,'down',650);
  return 1200;}
 case 'handshake':
  near(a,b,'offer',26,650);facePair(b,a,'stand');return 1000;
 case 'handshakeAccepted':
  near(a,b,'offer',22,500);facePair(b,a,'offer');queue('handshakeRelease',ids);return 850;
 case 'handshakeRelease':
  facePair(a,b,'clap');facePair(b,a,'clap');return 900;
 case 'handshakeRefused':
  facePair(a,b,'turn');facePair(b,a,'openhands');return 1100;
 case 'creditVerbal':
  facePair(a,b,'point');return 1300;
 case 'contextOpening':
  if(q.opening==='official_space'||q.opening==='own_assistance'){hold(a,'hurt');official(485,275,'beckon');}
  else if(q.opening==='corner_protest'){applyAfterBeat({ms:1000,extra:{corner:'f'}});hold(a,'stand');}
  else{facePair(a,b,q.opening==='respect_offer'?'wave':'point');facePair(b,a,'stand');}
  return 1300;
 case 'contextAction':{
  const action=(q.action||'').split(':')[0];
  if(['give_space','check_injury'].includes(action)){facePair(a,b,'openhands');official(485,275,'beckon');}
  else if(['address_corner','confront_corner'].includes(action)){hold(a,'point');applyAfterBeat({ms:1000,extra:{corner:'f'}});}
  else if(action==='protest'){hold(a,'point');official(485,270,'separate');}
  else{facePair(a,b,['join_respect','acknowledge'].includes(action)?'clap':action==='apologise'?'openhands':'talk');facePair(b,a,'stand');}
  return 1400;}
 case 'contextReaction':{
  const care=['officials_attend','appreciate','space'].includes(q.reaction);
  if(care){official(485,275,'beckon');hold(b,'stand');}
  else{facePair(a,b,['shared_respect','reciprocate'].includes(q.reaction)?'clap':['reject_explanation','corner_backed','reject_apology','argue_back','defend_corner'].includes(q.reaction)?'point':['dismiss','brief_respect'].includes(q.reaction)?'turn':'openhands');facePair(b,a,'stand');}
  return 1500;}
 case 'followResponse':
  facePair(a,b,['follow_press','partner_insist'].includes(q.choice)?'point':q.choice==='follow_challenge'?'guard':'openhands');
  facePair(b,a,['heated','dismissed','unresolved','rebuffed'].includes(q.reaction)?'point':'stand');
  if(q.choice.startsWith('follow_'))official(485,265,'separate');
  return 1600;
 case 'micCrowd':
  hold(a,q.landed?'celebrate':'openhands',900);return 1300;
 case 'celebrate':
  ids.forEach((id,i)=>go(id,755-i*22,365-i*18,'wave',2500,[[302+i*15,388],[230+i*18,405],[230+i*18,170+i*18],[735-i*18,170+i*18],[755-i*22,280+i*18]]));
  return 2750;
 case 'lapReturn':
  ids.forEach((id,i)=>go(id,430-i*35,292+i*27,q.cheered?'celebrate':'stand',1250,[[674-i*18,388-i*10]]));return 1500;
 case 'credit':
  near(a,b,'offer',24,650);hold(b,'stand');queue('creditRaise',ids);return 700;
 case 'creditRaise':
  facePair(a,b,'raisehand');facePair(b,a,'raisehand');return 1100;
 case 'staredown':
  ids.slice(0,2).forEach((id,i)=>go(id,454,282+i*35,'guard',750,[],1));
  ids.slice(2).forEach((id,i)=>go(id,516,282+i*35,'guard',750,[],-1));official(485,265);return 1400;
 case 'confront':case 'blame':
  near(a,b,'point',32);facePair(b,a,q.id==='blame'?'kneel':'guard');official(485,242,'stand');return 1500;
 case 'answerRefusal':case 'answerBlame':case 'hear':case 'back':
  facePair(a,b,'talk');facePair(b,a,'stand');return 2000;
 case 'hearEnd':case 'support':case 'settle':case 'backstage':
  hold(a,'openhands');hold(b,'stand');official(485,265,'separate');return 1000;
 case 'protect':
  near(a,b,'kneel',20);hold(b,'down');official(485,275,'beckon');return 1300;
 case 'escort':
  hold(b,q.hurt?'hurt':'stand');queue('escortExit',ids,{hurt:q.hurt});return 650;
 case 'escortExit':
  depart(a,exitRoute(a,0),'stand',2700);depart(b,exitRoute(b,1),q.hurt?'hurt':'stand',2700);return 2900;
 case 'walkout':
  depart(a,exitRoute(a),'stand',2500);hold(b,'point');return 2700;
 case 'beatdown':case 'fightback':
  ids.slice(0,2).forEach((id,i)=>near(id,ids[i+2],'run',30,500));queue('attackContact',ids,{worked:q.id==='beatdown'});return 600;
 case 'attackContact':
  ids.slice(0,2).forEach((id,i)=>near(id,ids[i+2],'strike',22,430));
  ids.slice(2).forEach(id=>hold(id,q.worked?'down':'sell',650));official(485,255,'beckon');return 950;
 case 'security':case 'betrayalExit':
  applyAfterBeat({ms:1500,extra:{security:q.id==='security'?6:2}});
  if(q.id==='betrayalExit'){depart(a,exitRoute(a),'stand',2400);depart(b,exitRoute(b,1),'hurt',2700);return 2900;}
  ids.slice(0,2).forEach((id,i)=>go(id,420,282+i*37,'guard',750,[],1));
  ids.slice(2).forEach((id,i)=>go(id,550,282+i*37,'guard',750,[],-1));official(485,265);return 1600;
 case 'workedExit':
  ids.forEach((id,i)=>depart(id,exitRoute(id,i),'hurt',2500));return 2700;
 case 'turn':
  near(a,b,'offer',26,650);hold(b,'stand');queue('turnHit',ids);return 700;
 case 'turnHit':
  near(a,b,'strike',21,430);hold(b,'down',650);return 1200;
 case 'takeMic':
  hold(b,'stand');official(485,250,'offer');if(get(a))go(a,465,280,'offer',700);queue('micReady',[a]);return 950;
 case 'micReady':
  hold(a,'micRespect',650);official(485,235,'stand');return 700;
 case 'partnerReaction':
  hold(b,'stand');hold(a,q.stance==='disagree'?'micProtest':q.stance==='guarded'?'talk':'micRespect');return 2300;
 case 'handmic':case 'challenge':
  hold(a,'micChallenge',950);hold(b,'stand');return 2300;
 case 'micWalk':
  hold(a,'offer');official(485,250,'offer');queue('micReturned',[a]);return 850;
 case 'micReturned':
  hold(a,'stand');official(485,235,'stand');return 600;
 case 'endAngle':
  ids.forEach(id=>hold(id,'stand'));return 650;
 default:
  if(q.id.startsWith('mic')){const pose={micRespect:'micRespect',micConcede:'micRespect',micBelts:'micRespect',micGloat:'micGloat',micDispute:'micProtest'}[q.id]||'micChallenge';hold(a,pose,950);hold(b,'stand');return 2300;}
  return 900;
 }
}
function tagAfterBeat(id){
 const c=tagAfter.cast||{},ours=c.ours||[],theirs=c.theirs||[];
 const hold=(wid,p,ms=500)=>{const a=tagActor(wid);if(a){const q=tagAt(a);move(a.side,q.x,q.y,p,ms);}};
 const go=(wid,x,y,p,ms=750)=>{const a=tagActor(wid);if(a)move(a.side,x,y,p,ms);};
 const near=(wid,dx,dy=0)=>{const a=tagActor(wid);if(!a)return null;const q=tagAt(a);return [q.x+dx,q.y+dy];};
 if(id==='credit'){const partner=ours.find(w=>w!==c.scorer),p=near(partner,-21);if(p)go(c.scorer,...p,'raisehand');hold(partner,'raisehand',1000);}
 else if(id==='celebrate'){ours.forEach(w=>hold(w,'celebrate',650));theirs.forEach(w=>hold(w,'sell',500));}
 else if(id==='staredown'){go(ours[0],452,288,'guard');go(ours[1],452,318,'guard');go(theirs[0],518,288,'guard');go(theirs[1],518,318,'guard');}
 else if(id==='confront'&&c.refusal){const p=near(c.refusal.to,30);if(p)go(c.refusal.from,...p,'point');hold(c.refusal.to,'guard');}
 else if((id==='answerRefusal'||id==='hear')&&c.refusal)hold(c.refusal.to,'talk',850);
 else if(id==='back'&&c.refusal)hold(c.refusal.from,'talk',850);
 else if(id==='protect'){const m=ours.find(w=>w!==c.fallen),p=near(c.fallen,-20);hold(c.fallen,'down',300);if(p)go(m,...p,'kneel');}
 else if(id==='blame'){const m=ours.find(w=>w!==c.fallen),p=near(c.fallen,-34);hold(c.fallen,'kneel',300);if(p)go(m,...p,'talk');}
 else if(id==='beatdown'){ours.forEach((w,i)=>{const p=near(theirs[i],-26);if(p)go(w,...p,'strike',650);});theirs.forEach(w=>hold(w,'down',800));}
 else if(id==='fightback'){theirs.forEach((w,i)=>{const p=near(ours[i],26);if(p)go(w,...p,'strike',650);});ours.forEach(w=>hold(w,'sell',750));}
 else if(c.talker&&(id.startsWith('talk:')||id.startsWith('mic')))hold(c.talker,({micRematch:'micChallenge',micTitle:'micChallenge',micSlot:'micChallenge',micDispute:'micChallenge',micRespect:'micRespect',micGloat:'micGloat',micWalk:'stand'})[id]||(id.startsWith('micCall:')?'micChallenge':'talk'),900);
 else if(id==='handmic'||id==='challenge'){hold(c.fallen||ours[0],'talk',900);}
 else if(id==='turn'){const t=tagAfter.turn,p=t&&near(t.on,24);if(p){go(t.by,...p,'strike',650);hold(t.on,'down',850);}}
}
function tagClock(){return paused?(rigPausedAt??performance.now()):performance.now();}
// The legal starter uses every existing entrance prop/pose. The partner accompanies
// them on foot, with a separate lane, and goes round the outside to their own apron.
function tagEnter(side){
 enterRing(side);
 const a=world[side+'Apron'],lead=world[side];if(!a)return;
 const q=M.entranceScripts?.[side],home=TAG_CORNER[side].apron;
 if(!skipEntrance&&!lead.entranceTrack&&!q){lead.entranceTrack=entranceTrack(side,{kind:'ordinary',ok:true});lead.path=null;}
 const right=['fire_doors','bag','icecream'].includes(q?.kind)&&!skipEntrance;
 const special=['rope_descent','abseil','wall_bars','crowd_entry'].includes(q?.kind);
 const start=right?[920,125]:[508,29];
 const route=right?[[798,130],[736,135]]:[[508,113],[218,113],[218,390]];
 const toApron=side==='w'?(right?[[736,447],[236,447]]:[]):(right?[]:[[218,447],[736,447],[736,146]]);
 Object.assign(a,{x:start[0],y:start[1],tx:start[0],ty:start[1],fromX:start[0],fromY:start[1]});
 move(a.side,...home,'stand',entranceMs(side)-200,[...route,...toApron]);
 if(skipEntrance||!lead.entranceTrack)return;
 // Follow the timing of ground-based stunts (including scooter stops, botches,
 // encore and blackouts), but never mount their vehicle, prop or climb with them.
 // For aerial/alternative entrances the partner takes the safe aisle instead.
 if(special)return;
 const track=lead.entranceTrack;
 const keys=track.filter(k=>k.t<.73&&(k.z===0||/Ride$/.test(k.pose))).map(k=>{
  let x=Math.max(195,Math.min(940,k.x+(right?18:-28))),y=Math.max(24,Math.min(435,k.y-12));
  // A stunt may take the lead inside the ropes before the partner gets there.
  // Keep the companion outside rather than following them through the ring.
  if(x>260&&x<710&&y>135&&y<425){if(y<185)y=120;else if(y>360)y=447;else x=x<485?218:736;}
  return {t:k.t*.82,x,y,pose:'stand',z:0};
 });
 if(!keys.length||keys[0].t!==0)keys.unshift({t:0,x:start[0],y:start[1],pose:'stand',z:0});
 const last=keys.at(-1),lane=last.x>690?736:218;
 // Stay out of the ring; cross behind it along the back aisle if necessary.
 const tail=side==='w'?(lane===736?[[736,447],[236,447]]:[[218,390]]):(lane===218?[[218,120],[736,120]]:[[736,135]]);
 tail.forEach(([x,y],i)=>keys.push({t:.72+.21*(i+1)/(tail.length+1),x,y,pose:'stand',z:0}));
 keys.push({t:1,x:home[0],y:home[1],pose:'stand',z:0});
 a.entranceTrack=keys;a.start=lead.start;a.duration=lead.duration;a.path=null;a.x=keys[0].x;a.y=keys[0].y;
}
// The legal wrestler breaks free and reaches for the partner, who stretches out a hand.
function tagApproach(side,hope=false){
 releaseRig(tagClock());const k=TAG_CORNER[side],a=world[side+'Apron'];
 const inward=side==='w'?1:-1,reach=tagReachPosition(side,'offer');
 move(side,reach[0]+inward*35,reach[1]-inward*16,hope?'hurt':'run',hope?1350:1100);if(a)move(a.side,...k.apron,'offer',600);
 phase(hope?'A chance to escape':'Looking for the tag');return hope?1500:1300;
}
// Stage the exchange before swapping the two actor slots. Solve the reach
// in screen space so the slap lands at either corner and at either stature.
function tagReachPosition(side,pose){return tagReach(rig,side,pose,presentationStature(world[side]),presentationStature(world[side+'Apron']));}
function tagHands(side,hot,refused){
 const out=world[side],inn=world[side+'Apron'];if(!inn)return 100;
 const now=tagClock();updateActor(out,now);updateActor(inn,now);
 const contact=tagReachPosition(side,hot?'tagLunge':'offer');
 const {outgoing,incoming,duration}=tagSlapTracks(side,[out.x,out.y],[inn.x,inn.y],contact,hot,refused);
 playTagTrack(out,outgoing,duration,now);playTagTrack(inn,incoming,duration,now);
 tagSlap={out,inn,refused:!!refused,duration,cues:tagSoundCues(refused?'refused':'slap')};
 phase(refused?'Tag refused':hot?'Hot tag':'Tag at the corner');return duration;
}
// A legal opponent physically blocks the escape lane. The apron partner
// reaches out but never touches the trapped wrestler or switches actor slots.
function tagContest(side,kind){
 const now=tagClock();releaseRig(now);tagBarrier=null;rigPrevious=null;
 const victim=world[side],blocker=world[otherSide(side)],partner=world[side+'Apron'];
 updateActor(victim,now);updateActor(blocker,now);
 const q=tagContestTracks(rig,side,kind,[victim.x,victim.y],[blocker.x,blocker.y],tagReachPosition(side,'offer'),presentationStature(victim),presentationStature(blocker));
 playTagTrack(victim,q.victim,q.duration,now);playTagTrack(blocker,q.blocker,q.duration,now);
 if(kind==='cutoff')tagBarrier={victim,blocker};
 if(partner)move(partner.side,...TAG_CORNER[side].apron,kind==='return'?'stand':'offer',650);
 phase(kind==='escape'?'An opening to escape':kind==='cutoff'?'Tag cut off':'Keeping them isolated');return q.duration;
}
function tagEscapeOpening(side){return tagContest(side,'escape');}
function tagCutoff(side){return tagContest(side,'cutoff');}
function tagCutoffReturn(side){return tagContest(side,'return');}
function tagRecover(side){
 const now=tagClock(),out=world[side],inn=world[side+'Apron'];tagSlap=null;
 updateActor(out,now);updateActor(inn,now);
 out.lastPose=presentationPose(out,now).r;inn.lastPose=presentationPose(inn,now).r;
 const k=TAG_CORNER[side],i=side==='w'?1:-1;
 const retreat=[k.inside[0]+i*44,k.inside[1]-i*18];
 move(side,...retreat,'hurt',1050);move(side+'Apron',...k.apron,'turn',850);
 phase('Left in the ring');return 1150;
}
// Contact: the two change places. The actors themselves swap slots, so the legal pair are
// still world.w and world.f for every effect, clip and camera that follows.
function tagContact(side,double=false,hot=false,rally=false,coordinated=false,cast=null){
 releaseRig(tagClock());const key=side+'Apron',out=world[side],inn=world[key],k=TAG_CORNER[side];
 if(!inn)return 300;
 // Never swap the wrong actors on a delayed or duplicate presentation beat.
 if(cast&&(out.workerId!==cast.from||inn.workerId!==cast.to||world[otherSide(side)].workerId!==cast.opponent))return 300;
 const now=tagClock();updateActor(out,now);updateActor(inn,now);
 // Capture the real end of the slap even when drawing is throttled.
 out.lastPose=presentationPose(out,now).r;inn.lastPose=presentationPose(inn,now).r;tagSlap=null;rigPrevious=null;
 world[side]=inn;world[key]=out;
 inn.side=side;delete inn.teamSide;inn.apron=false;inn.name=T.people[inn.workerId]?.worker.name||inn.name;
 out.side=key;out.teamSide=side;out.apron=true;out.name=T.people[out.workerId]?.worker.short||out.name;
 const route=tagExchangePaths(side,double,hot,rally);
 move(key,...route.out,double?'guard':'stand',double?550:1450,route.exit);
 move(side,...route.in,rally||coordinated?'run':'stand',rally||coordinated?1000:1250,route.entry);
 phase(coordinated?'Coordinated exchange':rally?'Hot tag — comeback':hot?'Hot tag':'A legal tag');return double?1400:1600;
}
function tagHandover(side,cast=null){
 if(cast&&(world[side].workerId!==cast.to||world[side+'Apron']?.workerId!==cast.from||world[otherSide(side)].workerId!==cast.opponent))return 300;
 const now=tagClock();releaseRig(now);rigPrevious=null;
 const a=world[side],b=world[otherSide(side)];updateActor(a,now);updateActor(b,now);
 const q=tagHandoverPlan(side,[b.x,b.y],[a.x,a.y]);
 move(otherSide(side),...q.target,'guard',q.duration-250);
 move(side,...q.pursue,'guard',q.duration-100);
 phase('Incoming partner keeps the pressure on');return q.duration;
}
// Who a team moment hits: the opposing legal wrestler. Beats work from where each actor
// is heading, not where the last drawn frame left them, so a fast or throttled
// broadcast never stacks two bodies on one spot.
const tagFoe=side=>world[otherSide(side)];
const tagAt=a=>({x:a.tx,y:a.ty});
// The partner comes from their own corner's side of the opponent; a double-team's legal
// wrestler takes the other side.
const tagBeside=(side,foe,gap)=>{const p=tagAt(foe),left=TAG_CORNER[side].corner[0]<p.x;return [p.x+(left?-gap:gap),p.y+6];};
// The partner (and, for a double-team, the legal wrestler too) runs to the opponent.
function tagRunIn(side,both=false){
 const now=tagClock();releaseRig(now);const foe=tagFoe(side),k=TAG_CORNER[side],a=world[side+'Apron'];if(!a)return 200;
 if(both){move(a.side,...tagBeside(side,foe,46),'run',800,[k.corner]);move(side,...tagBeside(side,foe,-46),'run',700);phase('Double-team');return 850;}
 // Keep the legal defender down, and the covering wrestler over them
 // until the incoming partner has actually broken the cover.
 const q=tagInterruptionStage(rig,side,'save',[world[side].x,world[side].y],presentationStature(a),presentationStature(foe));
 tagPendingInterruption={side,q,seen:true};tagInterruption=null;rigPrevious=null;
 officialPin=null;refSignal=null;
 move(side,q.to[0]+q.i*13,q.to[1]+5,'down',400);
 move(otherSide(side),...q.to,'tag:pin',400);
 move(a.side,...q.from,'run',1000,[[k.apron[0],k.apron[1]-q.i*56],[k.inside[0],k.apron[1]-q.i*56]]);
 move('ref',q.to[0]-q.i*10,q.to[1]+45,'kneel',500);
 phase('Partner rushes to break the cover');return 1100;
}
function tagHit(side,{both=false,drop=false,reach=false}={}){
 const foe=tagFoe(side),a=world[side+'Apron'];if(!a)return 200;
 const pending=tagPendingInterruption;
 if(pending?.side===side&&!both){
  const {q,seen}=pending;tagPendingInterruption=null;
  const tracks=tagInterruptionTracks(q);
  const now=tagClock();playTagTrack(a,tracks.attacker,tracks.duration,now);playTagTrack(foe,tracks.target,tracks.duration,now);
  tagInterruption={attacker:a,target:foe,duration:tracks.duration,cues:tagSoundCues(q.save?'save':'cheap')};
  if(q.save){move('ref',world.ref.tx,world.ref.ty,'separate',450);phase('Cover broken by partner');}
  else phase(seen?'Apron interference witnessed':'Unseen apron interference');
  return tracks.duration;
 }
 const hold=(key,pose,ms)=>{const p=tagAt(world[key]);move(key,p.x,p.y,pose,ms);};
 hold(a.side,'strike',420);if(both)hold(side,'strike',420);
 hold(otherSide(side),drop?'down':'sell',reach?380:460);
 return drop?900:reach?620:560;
}
function tagCheap(side,seen=false,legal=false){
 const now=tagClock();releaseRig(now);const k=TAG_CORNER[side],a=world[side+'Apron'],foe=tagFoe(side);if(!a)return 200;
 const q=tagInterruptionStage(rig,side,'cheap',k.apron,presentationStature(a),presentationStature(foe));
 tagPendingInterruption={side,q,seen};tagInterruption=null;rigPrevious=null;officialPin=null;refSignal=null;
 move(otherSide(side),...q.to,'guard',650);move(a.side,...q.from,'stand',400);
 if(!seen){const own=[485+q.i*105,290-q.i*45];move(side,...own,'guard',600);move('ref',own[0]+q.i*40,own[1]+12,'point',600);}
 else move('ref',k.inside[0]+q.i*90,k.inside[1]-q.i*55,'guard',650);
 phase(legal?'Interference permitted':seen?'Referee watching the corner':'Referee distracted');return 750;
}
function tagAlert(side,reset=false){
 const a=world[side+'Apron'];if(!a)return 200;
 const now=tagClock();updateActor(a,now);a.lastPose=presentationPose(a,now).r;
 move(a.side,a.x,a.y,reset?'stand':'point',reset?280:450);
 if(!reset)phase('Apron partner alerts the referee');
 return reset?300:550;
}
function tagWarning(side){
 const k=TAG_CORNER[side],i=side==='w'?1:-1,a=world[side+'Apron'];
 if(!a)return 200;
 const now=tagClock();updateActor(a,now);tagInterruption=null;
 a.lastPose=presentationPose(a,now).r;
 move(a.side,a.x,a.y,'openhands',600);
 const rx=Math.max(315,Math.min(655,a.x+i*66)),ry=Math.max(180,Math.min(385,a.y-i*30));
 move('ref',rx,ry,'point',650);
 phase('Referee warns the partner');return 1050;
}
// The referee sends the partner back to the apron.
// Position all three performers before the authored impact track. Keeping
// the staging inside the ropes also prevents run-ins from crossing the posts.
function tandemScene(side,move){
 const scene=tagTandemScene(side,move,tagAt(tagFoe(side)));if(!scene)return null;
 return [side+'Apron',side,otherSide(side)].map((key,j)=>({key,keys:scene[j]}));
}
function tagTandemSetup(side,moveName){
 releaseRig(tagClock());tagActiveTandem=null;rigPrevious=null;
 const scene=tandemScene(side,moveName);if(!scene)return tagRunIn(side,true);
 // Keep the exact scene origin for the second beat, even at high speed.
 pendingTandem={side,moveName,scene};
 for(const {key,keys} of scene){const p=keys[0];move(key,p.x,p.y,key===otherSide(side)?'guard':'run',850);}
 phase('Double-team setup');return 950;
}
function tagTandem(side,moveName){
 const scene=pendingTandem?.side===side&&pendingTandem.moveName===moveName?pendingTandem.scene:tandemScene(side,moveName);
 pendingTandem=null;
 if(!scene)return tagHit(side,{both:true,drop:true});
 const ms=tagTandemDuration(moveName);
 const now=tagClock();for(const {key,keys} of scene)playTagTrack(world[key],keys,ms,now);
 tagActiveTandem={move:moveName,actors:scene.map(({key})=>world[key]),duration:ms,cues:tagSoundCues('tandem',moveName)};
 phase(moveName.replace(/^a /,''));
 return ms;
}
function playTagTrack(a,keys,ms,now=tagClock()){
 let entry=null;if(a.visible){updateActor(a,now);entry=presentationPose(a,now).r;}
 keys=tagTrackEntry(keys,entry);const first=keys[0],last=keys.at(-1);
 Object.assign(a,{tandemTrack:keys,tagEntryPose:entry,start:now,duration:ms/Number($('speed').value),x:first.x,y:first.y,fromX:last.x,fromY:last.y,tx:last.x,ty:last.y,pose:'guard',path:null,walk:false,handoff:null,entranceTrack:null,entranceZ:0});
}
function tandemFrame(a,now){
 return sampleTagTrack(a.tandemTrack,(now-a.start)/a.duration);
}
function tagApronReturn(side){
 const a=world[side+'Apron'],k=TAG_CORNER[side];if(!a)return 200;
 const now=tagClock(),i=side==='w'?1:-1;updateActor(a,now);a.lastPose=presentationPose(a,now).r;tagInterruption=null;tagActiveTandem=null;
 move(a.side,...k.apron,'stand',1250,[[k.inside[0]+i*40,k.apron[1]+i*15],[k.apron[0],k.apron[1]+i*15]]);return 1350;
}
function clearDecision(){betaChoice=null;waiting=false;$('decision').hidden=true;$('decision').replaceChildren();}
function choice(title,options,choose,preferred,body='',id=null){
 const explicitTagChoice=T&&['tag_apron_interference','tag_partner_rescue','tag_counter_interference'].includes(id);
 const automatic=$('auto').checked&&options.length&&!explicitTagChoice;
 const resume=beta&&!automatic&&(!paused||betaSeeking);
 if(beta)betaChoice={token:++betaChoiceSerial,id,title,body,clock:$('clock').textContent,options:options.map(o=>({id:o.id,label:o.label||o.id,hint:o.hint||'',tags:o.tags||[]}))};
 const el=$('decision');el.hidden=false;el.replaceChildren();const h=document.createElement('strong');h.textContent=title;el.append(h);waiting=true;
 for(const o of options){const b=document.createElement('button');b.textContent=o.label||o.id;b.onclick=()=>{if(!waiting)return;clearDecision();choose(o.id);if(resume&&active&&paused){resumeDelay=50;setPaused(false);}else if(active&&!paused){sfx.run(!document.hidden);schedule(50);}requestDraw();};el.append(b);}
 if(automatic){const o=preferred.map(id=>options.find(x=>x.id===id)).find(Boolean)||options[0];clearDecision();choose(o.id);}
 else{if(beta&&!paused)setPaused(true);sfx.run(false);if(beta)betaPublish();}
}
// Visual beats are selected by the resolver's actual choice and reaction IDs,
// not by matching translated dialogue. Durations are presentation-only.
function afterChoreography(stage,id,reaction){
 const beat=(w,f,ref,ms=750,extra=null)=>({w,f,ref,ms,extra});
 const W=(x=430,y=290,p='stand',face=1)=>[x,y,p,face],F=(x=540,y=290,p='stand',face=-1)=>[x,y,p,face],R=(x=484,y=235,p='stand',face=1)=>[x,y,p,face];
 const apart=()=>beat(W(),F(),R(484,268,'separate'));
 const talk=(side='w',pose='point')=>beat(side==='w'?W(440,290,pose):W(),side==='f'?F(530,290,pose):F(),R());
 const respectful=()=>beat(W(444,290,'clap'),F(526,290,'clap'),R());
 const retreat=()=>beat(W(420,300,'stand'),F(562,295,'stand'),R());
 const care=(side)=>beat(W(410,300,side==='w'?'hurt':'beckon'),F(552,300,side==='f'?'hurt':'stand'),R(side==='w'?440:520,300,'kneel',side==='w'?-1:1));
 const close=()=>beat(W(466,292,'guard'),F(507,292,'guard'),R(485,245,'separate'),850);
 const depart=(side)=>beat(null,null,null,2300,{depart:side});
 if(stage==='opening'){
  if(id==='respect_offer')return [[talk('f','wave')]];
  if(id==='rival_protest')return [[talk('f')]];
  if(id==='own_assistance')return [[care('w')]];
  if(id==='official_space')return [[care('f')]];
  if(id==='corner_protest')return [[beat(W(),F(540,290,'point',1),R(),850,{corner:'f'})]];
  return [[apart()]];
 }
 if(stage==='angle'){
  switch(id){
   case 'none':return [[apart()]];
   case 'handshake':return [[beat(W(460,290,'offer'),F(511,290),R(),850)],reaction==='accepted'?[beat(W(462,290,'offer'),F(508,290,'offer'),R(),1000),beat(W(453,290,'celebrate'),F(518,290,'clap'),R(),650)]:[beat(W(462,290,'offer'),F(546,295,'turn',1),R(),650),depart('f')]];
   case 'staredown':return [[close()],reaction==='engaged'?[beat(W(466,292,'guard'),F(507,292,'guard'),R(485,254,'separate'),1200,{security:2}),apart()]:[retreat()]];
   case 'beatdown':return [[beat(W(446,292,'run'),F(520,292,'turn',1),R(),500),beat(W(484,292,'strike'),F(526,292,'hurt',1),R(478,248,'beckon'),430)],reaction==='worked'?[beat(W(484,292,'guard'),F(548,304,'down',1),R(530,280,'kneel'),800),beat(W(456,292,'taunt'),F(576,305,'hurt',1),R(550,282,'beckon'),950),depart('f')]:[beat(W(465,292,'guard'),F(506,292,'strike'),R(485,250,'beckon'),500),beat(W(465,292,'strike'),F(506,292,'guard'),R(485,250,'beckon'),500)],...(reaction==='worked'?[]:[[beat(W(443,292,'guard'),F(530,292,'guard'),R(485,288,'separate'),1400,{security:6}),apart()]])];
   case 'celebrate':return [[beat(W(302,388,'celebrate'),F(550,290),R(),950),beat(null,null,null,2000,{lap:true}),beat(W(432,302,'wave'),null,R(),900,{returnFromLap:true})],[beat(W(430,290,reaction==='cheered'?'celebrate':'stand'),null,R(),900)]];
   case 'join_respect':case 'acknowledge':return [[beat(W(441,290,id==='acknowledge'?'clap':'wave'),F(),R())],[reaction==='shared_respect'||reaction==='reciprocate'?respectful():retreat()]];
   case 'answer_protest':case 'apologise':return [[talk('w',id==='apologise'?'openhands':'point')],[['hear_explanation','accept_apology'].includes(reaction)?retreat():talk('f')]];
   case 'address_corner':case 'confront_corner':return [[beat(W(440,290,'point',-1),F(),R(),900,{corner:'f'})],[['corner_ignored','distance_corner'].includes(reaction)?retreat():talk('f')]];
   case 'give_space':case 'check_injury':return [[care(id==='give_space'&&reaction==='quiet_exit'?'w':'f')],[care('f')]];
   case 'protest':return [[beat(W(449,272,'point'),F(),R(485,272,'separate',-1))],[reaction==='argue_back'?talk('f'):apart()]];
  }
 }
 if(stage==='follow'){
  const first={disengage:retreat(),defuse:talk('w','openhands'),press:close(),challenge:talk('w')}[id]||apart();
  const reply=['calmed','backs_off','ended','rebuffed'].includes(reaction)?retreat():reaction==='interested'?talk('f','point'):close();
  return [[first],[reply,apart()]];
 }
 if(stage==='mic'){
  if(id==='walk')return [[depart('w')]];
  const pose=id==='credit'||id==='concede'?'micRespect':id==='gloat'?'micGloat':id==='excuse'?'micProtest':'micChallenge';
  return [[beat(W(440,290,pose,id.startsWith('call:')?-1:1),null,R(),1000)],[beat(W(440,290,pose),null,R(),800)]];
 }
 return [[apart()]];
}
function applyAfterBeat(beat){
 const now=paused?(rigPausedAt??performance.now()):performance.now();
 for(const side of ['w','f','ref']){
  const a=world[side],q=beat[side];if(!q||!a||a.leaving||!a.visible)continue;
  updateActor(a,now);a.afterFace=q[3];move(side,q[0],q[1],q[2],Math.min(beat.ms*.85,850));
 }
 const e=beat.extra||{};
 if(e.depart)exitRing(e.depart);
 if(e.corner){const a=Object.values(cornerActors).find(a=>a.teamSide===e.corner&&a.visible&&!a.leaving);if(a)move(a.side,a.x,a.y,'point',650);}
 if(e.lap&&world.w.visible&&!world.w.leaving){world.w.afterFace=null;move('w',765,368,'wave',1900,[[250,405],[225,330],[225,170],[740,170],[765,285]]);}
 if(e.returnFromLap&&world.w.visible&&!world.w.leaving)move('w',432,302,'stand',850,[[740,390],[675,380]]);
 if(e.security){
  for(let i=0;i<e.security;i++){
   const key='security'+i;if(world[key])continue;
   const a=makeActor(key);a.manager=true;a.teamSide=i%2?'f':'w';a.look={base:'#262e3b',trim:'#626f7d',skin:['#b47e58','#deb18c','#81543f'][i%3],hair:'#352e2b',attire:{cut:'shirt'},physique:{shoulder:13,waist:11,hip:10,arm:4.6,leg:5.3,stature:1}};world[key]=a;
   move(key,435+(i%3)*45,242+Math.floor(i/3)*65,'separate',Math.min(1000,beat.ms*.8),[[485,113],[250,113],[250,385],[302,388]]);
  }
 }
 afterVisual=JSON.stringify(beat);
 return beat.ms;
}
function assignAfterCues(stage,id,from){
 const reaction=stage==='angle'?after.angle?.reaction:stage==='follow'?after.follow?.reaction:null;
 const groups=afterChoreography(stage,id,reaction),count=after.log.length-from;
 if(count===0){for(const beat of groups.flat())buffer.push({kind:'afterBeat',beat});return;}
 // Match narrative lines to successive beat groups; never run a second
 // action merely because a later microphone line mentions the first one.
 for(let i=0;i<count;i++){
  if(i<groups.length)afterCues.set(from+i,groups[i]);
 }
 if(groups.length>count)afterCues.set(from+count-1,[...groups[count-1],...groups.slice(count).flat()]);
}
function afterStart(authoritative=null){
 releaseRig();rigHeld=null;mode='after';phase('After the bell');const win=winner();
 const returning=M.o.stip==='anywhere'&&!!stipVisual.scene;
 for(const side of ['w','f','ref']){const a=world[side],end=side==='w'?[431,290]:side==='f'?[537,290]:[484,235],route=returning?(a.y<151?[[a.x,113],[250,113],[250,405],[302,388]]:a.x<280?[[250,405],[302,388]]:a.x>690?[[720,405],[674,388]]:[]):[];move(side,...end,side===win?'celebrate':'stand',returning?2100:450,route);}
 stipVisual.scene=null;
 $('rating').textContent=M.final.stars.toFixed(2)+' / 5';setStatus('After the bell','The real post-match resolver now takes over.');
 after=authoritative||A.begin(c,A.capture(M.final,{}),betaProduction?(c.afterPlan||null):null);if(!after)throw Error('After-the-bell engine could not initialise');
 if(!authoritative)A.attachDialogue(after,banks);
 afterSeen=0;afterShown=0;afterCues=new Map();afterVisual='';
 const winSide=winner();if(winSide){afterCues.set(0,[{w:winSide==='w'?[453,290,'raisehand',1]:[430,290,'stand',1],f:winSide==='f'?[518,290,'raisehand',-1]:[540,290,'stand',-1],ref:[winSide==='w'?480:491,281,'raisehand',winSide==='w'?-1:1],ms:1000}]);}
 if(after.intervention){const i=after.log.findIndex(x=>x.text===after.intervention.line);if(i>=0)afterCues.set(i,afterChoreography('opening',after.intervention.id,null).flat());}
 enqueueAfter();if(beta)$('auto').checked=false;
 return returning?2200:900;
}
function enqueueAfter(){
 const v=A.view(after);
 for(let i=afterSeen;i<v.log.length;i++)buffer.push({kind:'afterLine',l:v.log[i],index:i,beats:afterCues.get(i)||null});
 afterSeen=v.log.length;
 if(v.stage==='done')buffer.push({kind:'exitF'},{kind:'exitW'},{kind:'complete'});
 else buffer.push({kind:'afterDecision'});
}
function afterLine(l,index,beats){
 afterShown=Math.max(afterShown,index+1);
 const cue=crowdCue(l);if(cue)crowdPulse={...cue,at:paused?(rigPausedAt??performance.now()):performance.now(),span:cue.span/Number($('speed').value)};
 const t=stamp(M.t),spoken=(l.side==='w'||l.side==='f')&&(/^[“"]/.test(l.text)||!!l.lineId);
 log(t,(l.who?l.who+' · ':'')+l.text,spoken?'speech':'');setStatus(spoken?l.who+' speaks':'After the bell',l.text);
 speech=spoken?{side:l.side,text:l.text}:null;
 if(beats?.length){
  // Queue follow-through frames before the next narrated beat or decision.
  buffer.unshift(...beats.slice(1).map(beat=>({kind:'afterBeat',beat})));
  return Math.max(applyAfterBeat(beats[0]),spoken?2300:0);
 }
 if(spoken&&world[l.side].visible&&!world[l.side].leaving){
  const a=world[l.side],pose=l.side==='w'&&after.said?(after.said==='credit'||after.said==='concede'?'micRespect':after.said==='gloat'?'micGloat':after.said==='excuse'?'micProtest':'micChallenge'):'talk';
  move(l.side,a.tx,a.ty,pose,450);
 }
 return spoken?2300:1500;
}
// Prototype-only transport. The opaque engine frame remains isolated
// from the real career; the shell forwards only same-origin test commands.
function betaSeek(toAfter=false){
 if(!M||!active||waiting||mode==='after'||mode==='complete'||mode==='debrief')return;
 setPaused(true);clearTimeout(timer);$('auto').checked=toAfter;betaSeeking=!toAfter;
 let limit=5000;
 try{
  while(active&&!waiting&&mode!=='after'&&mode!=='complete'&&mode!=='debrief'&&limit--){process();settleEntranceActors();if(rigAnim)rigPausedAt=rigStart+rigDuration;}
  if(waiting||mode==='debrief'){requestDraw();betaPublish();return;}
  if(mode!=='after'&&mode!=='complete')throw Error('Preview could not reach the next decision or after-bell scene');
  rigPausedAt=performance.now();settleEntranceActors();setPaused(false);requestDraw();
 }finally{$('auto').checked=false;betaSeeking=false;}
}
function betaLayout(final=false){
 if(T)return TagE.layoutProgress(T,final);
 const report=E.structureReport(M),plan=M.sheet?.structurePlan?.objectives;
 if(report&&Array.isArray(plan)){
  const frac=Math.min(1,M.t/Math.max(1,M.len)),beats=plan.map((o,i)=>{const state=report.objectives[i],first=state.evidence.find(e=>e.at===state.at),window=o.window,progress=first?.progress??null;
   return {lane:i%2,start:window[0]*100,width:(window[1]-window[0])*100,owner:o.actor,slot:o.title,short:['Open','Answer','Build','Finish'][i],title:o.title+(o.call?' · called: '+o.call.label:' · called in the ring'),move:o.call?.label||'Called live',state:state.status==='pending'&&frac>=window[0]?'due':state.status,mark:progress==null?null:Math.max(0,Math.min(100,(progress-window[0])/Math.max(.001,window[1]-window[0])*100))};
  });
  return {head:final?null:Math.round(frac*100),beats,done:beats.filter(b=>['achieved','adapted'].includes(b.state)).length,total:beats.length,unit:'objectives'};
 }
 return window.OfficeSheets.strip(M,{final});
}
function betaReport(){
 const fin={...M.final,log:M.log.map(({t,text,kind,big,who,actionId})=>({t,text,kind,big,who,actionId}))};
 const S=window.OfficeSheets,structure=E.structureReport(M),plan=M.sheet?.structurePlan?.objectives||[];
 const name=id=>id?E.GRAPH.A[id]?.name||String(id).replace(/_/g,' '):'No qualifying move witnessed';
 const sheet=S.report(M);
 const actual={booked:'Booked finish delivered',dq:'Unplanned disqualification',nc:'No contest',double:'Finish broken'}[fin.outcome]||name(fin.outcome);
 if(T)return {...tagReport(fin)};
 return {fin,receipt:betaCareerPlay?{version:2,fin,evidence:{sheet:M.sheet||null,rivalCorner:M.rivalCorner||null,events:M.graph?.events||[],outcome:M.graph?.outcome||null,rng:M.r.getState()}}:null,w:{name:M.w.name,short:M.w.short},f:{name:M.f.name,short:M.f.short},
  booked:D.FINISHES[c.finish]?.name||c.finish,actual:actual+(fin.finishRoute?' · '+name(fin.finishRoute):''),winner:winner()==='w'?M.w.name:winner()==='f'?M.f.name:null,duration:E.fmt(M.t),layout:betaLayout(true),
  phaseNames:E.PHASES.map(p=>p.name),callNames:Object.fromEntries(Object.entries(E.CALLS).map(([id,o])=>[id,{name:o.name}])),
  structureName:structure?(S.STRUCTURES.catalogue().find(s=>s.id===structure.id)?.label||structure.id):null,
  objectives:(structure?.objectives||[]).map((o,i)=>{const p=plan[i],e=o.evidence.find(x=>x.at===o.at)||o.evidence.at(-1);
   return {title:p?.title||o.id,status:o.status,detail:(p?.actor==='w'?M.w.short+' · ':p?.actor==='f'?M.f.short+' · ':'')+'Called: '+(p?.call?.label||'In the ring')+' · Performed: '+name(e?.id)+(o.at!=null?' at '+E.fmt(o.at):'')};}),
  sequences:(structure?.sequences||[]).map(row=>{const objective=plan.find(o=>o.id===row.objective),d=S.DIRECTOR.deliveryDebrief(row);
   return {title:objective?.title||row.objective,status:d.label,detail:'Agreed: '+(row.receipt?.planned||objective?.sequence?.actions||[]).map(name).join(' → ')+' · Witnessed: '+((row.receipt?.witnessed||[]).map(e=>name(e.id)).join(' → ')||'No verified landing'),note:d.note};}),
  sheet:sheet?{premise:sheet.room?.premise||sheet.focus||null,calls:sheet.calls||[],revisions:sheet.revisions||[],beats:sheet.beats.map(b=>({title:b.title,status:b.status,detail:b.actual?name(b.actual):b.reason,note:b.actual?b.reason:null}))}:null};
}
function debrief(){
 betaFinalReport=betaReport();mode='debrief';phase('Full time');setPaused(true);betaPublish();requestDraw();
}
function betaPublish(){
 if(!beta||switchDisplay)return;
 if(betaSkip)betaSkip.hidden=!(active&&mode==='entrance'&&betaMoment==='match'&&!$('skipEntrances').disabled);
 if(!M)return;
 const rows=betaLines;
 const av=tagAfter?null:after?A.view(after):null;
 const state={fixture:{promotion:M.p.name,venue:M.p.venue,finish:D.FINISHES[M.o.finish]?.name||M.o.finish,game:D.PLANS[M.o.plan.game]?.name||M.o.plan.game,runningOrder:T?TagE.LAYOUTS[TagE.cleanLayout(T.layout)].name:E.structureReport(M)?'Four objectives tracked live':M.sheet?.signed?'Agreed beats tracked live':'Called in the ring',seed:M.o.seed,minutes:M.minutes,production:betaProduction,configuration:betaProduction?{stipulation:window.OfficeStips?.name(M.o.stip)||'Standard rules',structure:M.o.structureExecution?(window.OfficeSheets.STRUCTURES.catalogue().find(s=>s.id===M.sheet?.structurePlan?.structureId)?.label||M.sheet?.structurePlan?.structureId||'Signed editorial plan'):'Traditional / called live',leash:M.o.plan.leash,talk:M.o.plan.talk,preparation:Object.entries(M.o.preparation||{}).map(([k,v])=>k+' '+v).join(', ')||'None',promo:M.o.promo?'Crowd '+(M.o.promo.crowdShift??0):'No promo effect',trust:M.o.memory?.trust??null,rivalry:M.o.memory?.rivalry??null,recall:M.o.memory?.recall||null}:null},catalog:{workers:D.TALENT.map(w=>({id:w.id,name:w.name,division:D.divisionOf(w.id)})),opponents:D.FOES.map(w=>({id:w.id,name:w.name,division:D.divisionOf(w.id)})),promotions:D.PROMOS.map(p=>({id:p.id,name:p.name})),plans:Object.entries(D.PLANS).map(([id,p])=>({id,name:p.name||p.label||id}))},mode,active,paused,waiting,audioPending,sound:sfx.enabled,soundStatus:$('sfxState').textContent,clock:$('clock').textContent,phase:$('phase').textContent,venue:$('venue').textContent,
 w:{name:T?T.sides.w.name:M.w.name,short:T?T.sides.w.name:M.w.short,path:world.w.look?.portraitPath,energy:M.wSt},f:{name:T?T.sides.f.name:M.f.name,short:T?T.sides.f.name:M.f.short,path:world.f.look?.portraitPath,energy:M.fSt},
 tag:T?tagView():null,
 crowd:Math.round(M.crowd),rating:M.final?.stars??E.liveStars(M),action:$('action').textContent,detail:$('detail').textContent,control:$('control').textContent,rows,
 calls:Object.entries(E.CALLS).filter(([id])=>!T||TagE.CALL_IDS.includes(id)).map(([id,o])=>({id,name:o.name,hint:o.hint,pending:id==='big'&&!!M.bigSpotRequest||id==='sheet'&&!!(M.tagLayoutReturn||M.layoutReturn),enabled:mode==='live'&&(T?TagE.canCall(T,id):E.canCall(M,id))})),
 remaining:M.calls,momentum:M.mom,layout:betaLayout(),result:mode==='debrief'?betaFinalReport:null,journal:betaCareerPlay&&['entrance','live','result','debrief'].includes(mode)?betaJournal:null,choice:betaChoice,after:av?{stage:av.stage,title:av.title,ask:av.ask,stepLabel:av.stepLabel,planLabel:av.planLabel,log:av.log.slice(0,afterShown),cons:av.cons,visual:afterVisual}:tagAfter?tagAfterView():null};
 const json=JSON.stringify(state);if(json===betaLast)return;betaLast=json;window.parent.postMessage({type:'beta-state',state},'*');
}
if(beta)window.addEventListener('message',e=>{
 if(e.source!==window.parent||e.origin==='null'||e.data?.type!=='beta-command')return;
 const d=e.data;
 try{
  if(switchDisplay){
   if(d.action==='switch-init'&&!active){$('sfx').checked=false;$('speed').value='.5';applyCRT(false);switchQuality(d.quality);start(d.production);}
   else if(d.action==='switch-quality')switchQuality(d.quality);
   else if(d.action==='switch-pause'&&active){setPaused(true);switchRequest=null;buffer=[];}
   else if(d.action==='switch-line'&&active)presentSwitchLine(d);
   return;
  }
  if(d.action==='start'&&!active&&!audioPending){betaMoment=d.moment==='after'?'after':'match';$('auto').checked=betaMoment==='after';$('sfx').checked=d.sound!==false;if(typeof d.crt==='boolean')applyCRT(d.crt);start(d.production||null);}
  else if(audioPending)return;
  else if(d.action==='sound'){if(!d.on)betaSound(false);else betaSound(true);}
  else if(d.action==='crt'&&typeof d.on==='boolean'){applyCRT(d.on);window.parent.postMessage({type:'ring-crt',on:d.on},'*');}
  else if(d.action==='skip'&&active)skipEntrances();
  else if(d.action==='continue-after'&&mode==='debrief'&&!betaCareerPlay){afterStart();resumeDelay=50;setPaused(false);}
  else if(d.action==='career-after-state'&&betaCareerPlay&&T&&d.state?.format==='tag'&&d.career){G.S=d.career;if(!tagAfterReceive(d.state,d.choice))return;resumeDelay=50;if(paused)setPaused(false);else schedule(50);}
  else if(d.action==='career-after-state'&&betaCareerPlay&&d.state&&d.career){G.S=d.career;if(mode==='debrief'){afterStart(d.state);}else if(mode==='career-wait'){after=d.state;mode='after';const q=d.choice;if(q){if(q.stage==='angle')afterChoice=q.id;assignAfterCues(q.stage,q.id,q.from);}enqueueAfter();}else return;resumeDelay=50;if(paused)setPaused(false);else schedule(50);}
  else if(d.action==='checkpoint'&&betaCareerPlay){if(active&&!paused)setPaused(true);betaPublish();window.parent.postMessage({type:'beta-career-checkpoint',journal:betaJournal},'*');}
  else if(d.action==='pause'&&active&&!waiting&&mode!=='debrief'&&mode!=='career-wait')setPaused(!paused);
  else if(d.action==='speed'&&['.5','1','2','4'].includes(d.value)){$('speed').value=d.value;}
  else if(d.action==='seek'&&active)betaSeek();
  else if(d.action==='camera'&&['auto','wide'].includes(d.value)){$('cameraView').value=d.value;broadcastView=null;broadcastAt=null;}
  else if(d.action==='call'&&mode==='live'&&(T?TagE.canCall(T,d.id):E.canCall(M,d.id))){if(betaCareerPlay)betaJournal.push(['c',d.id]);if(T)TagE.call(T,d.id);else E.call(M,d.id);}
  else if(d.action==='tag'&&T&&mode==='live'&&!T.done){if(TagE.requestTag(T,'w')&&betaCareerPlay)betaJournal.push(['t']);}
 else if(d.action==='tag-hold'&&T&&mode==='live'&&!T.done){if(TagE.holdTag(T)&&betaCareerPlay)betaJournal.push(['h']);}
 else if(d.action==='tag-interference'&&T&&!T.done&&typeof d.on==='boolean'){if(TagE.setInterferenceChoice(T,d.on)&&betaCareerPlay)betaJournal.push(['i',d.on?1:0]);}
 else if(d.action==='tag-rescue'&&T&&!T.done&&typeof d.on==='boolean'){if(TagE.setRescueChoice(T,d.on)&&betaCareerPlay)betaJournal.push(['r',d.on?1:0]);}
 else if(d.action==='tag-counter'&&T&&!T.done&&typeof d.on==='boolean'){if(TagE.setCounterChoice(T,d.on)&&betaCareerPlay)betaJournal.push(['x',d.on?1:0]);}
  else if(d.action==='tag-auto'&&T&&!T.done&&typeof d.on==='boolean'&&T.auto.w!==d.on&&TagE.tagControls(T).canSetInterventions){T.auto.w=d.on;if(betaCareerPlay)betaJournal.push(['a',d.on?1:0]);}
  else if(d.action==='choose'&&waiting&&betaChoice&&d.token===betaChoice.token){const i=betaChoice.options.findIndex(o=>o.id===d.id);if(i>=0)$('decision').querySelectorAll('button')[i]?.click();}
  requestDraw();betaPublish();
 }catch(err){fail(err);}
});
function finishRun(){for(const a of Object.values(world))if(a.side.startsWith('security')||a.apron)a.visible=false;$('skipEntrances').disabled=true;sfx.stopTheme();sfx.run(false);active=false;paused=false;mode='complete';speech=null;world.w.visible=false;world.f.visible=false;phase('Complete');setStatus('Both wrestlers have left the arena','Match complete • '+M.final.stars.toFixed(2)+' / 5 • '+(M.final.finishRoute||M.final.outcome));$('pause').disabled=true;$('step').disabled=true;$('start').disabled=false;clearDecision();}
function process(){
 if(!active||waiting||mode==='career-wait'||mode==='debrief')return 0;
 if(!buffer.length){if(switchDisplay)return 0;if(reviewing){active=false;sfx.run(false);$('start').disabled=false;$('pause').disabled=true;$('step').disabled=true;phase('Review complete');setStatus('Scenario complete','Play / replay scenario to repeat the same staged action. No career result.');return 0;}if(mode==='after')enqueueAfter();else enqueueEngine();}
 const frame=buffer.shift();if(!frame)return 100;
 switch(frame.kind){
 case 'event':eventFrame(frame.e);return rigAnim?rigAnim.duration:690;
 case 'tagEntrance':tagEnter(frame.side);return entranceMs(frame.side);
 case 'tagApproach':return tagApproach(frame.side,frame.hope);
 case 'tagCutoff':return tagCutoff(frame.side);
 case 'tagEscapeOpening':return tagEscapeOpening(frame.side);
 case 'tagCutoffReturn':return tagCutoffReturn(frame.side);
 case 'tagHands':return tagHands(frame.side,frame.hot,frame.refused);
 case 'tagRecover':return tagRecover(frame.side);
 case 'tagContact':{
  if(reviewing&&frame.review){const side=frame.side,id=world[side+'Apron'].workerId;T.legal[side]=id;M[side]=T.people[id].worker;M[side+'St']=T.people[id].stamina;$(side+'Name').textContent=M[side].name;$(side+'Style').textContent=M[side].style;}
  return tagContact(frame.side,frame.double,frame.hot,frame.rally,frame.coordinated,frame.cast);
 }
 case 'tagHandover':return tagHandover(frame.side,frame.cast);
 case 'tagRunIn':return tagRunIn(frame.side,frame.both);
 case 'tagTandemSetup':return tagTandemSetup(frame.side,frame.move);
 case 'tagTandem':return tagTandem(frame.side,frame.move);
 case 'tagHit':return tagHit(frame.side,frame);
 case 'tagCheap':return tagCheap(frame.side,frame.seen,frame.legal);
 case 'tagAlert':return tagAlert(frame.side);
 case 'tagAlertReset':return tagAlert(frame.side,true);
 case 'tagWarning':return tagWarning(frame.side);
 case 'tagApronReturn':return tagApronReturn(frame.side);
 case 'tagAfterLine':return tagAfterLine(frame.index);
 case 'tagAfterCue':return tagAfterCue(frame.cue);
 case 'tagAfterDecision':return tagAfterDecision();
 case 'beltBeat':return championshipBeat(frame.beat);
 case 'line':{
  if(championship&&!championship.pre&&mode==='entrance'&&frame.l.kind==='bell'){
   championship.pre=true;
   if(skipEntrance){championship.stage='stored';move('ref',484,235,'stand');}
   else{buffer.unshift(...['take','show','carryOut','store'].map(beat=>({kind:'beltBeat',beat})),frame);return championshipBeat('collect');}
  }
  if(Number.isFinite(frame.crowd))crowdLevel=frame.crowd;if(frame.condition)visualCondition=frame.condition;const entrance=entranceSide(frame.l),officialDelay=lineFrame(frame.l);return entrance?entranceMs(entrance):mode==='entrance'?Math.max(650,officialDelay):frame.l.kind==='bell'?1000:Math.max(officialDelay,550+Math.min(1000,(frame.l.pause||0)*250));}
 case 'decision':choice(M.decision.prompt||M.decision.title||'Ringside decision',M.decision.options,id=>{if(T){if(!TagE.resolve(T,id))throw Error('The tag decision is no longer available.');}else E.resolve(M,id);if(betaCareerPlay)betaJournal.push(['d',id]);},['home','protect','cut','job','stop'],M.decision.body,M.decision.id);return 700;
 case 'debrief':case 'afterStart':{
  if(championship&&!championship.post){
   championship.post=true;championship.recipient=beltRecipient();
   buffer.unshift(...['carryIn','present','give','celebrate'].map(beat=>({kind:'beltBeat',beat})),frame);
   return championshipBeat('retrieve');
  }
  if(frame.kind==='debrief'){debrief();return 0;}return afterStart();
 }
 case 'afterLine':return afterLine(frame.l,frame.index,frame.beats);
 case 'afterBeat':return applyAfterBeat(frame.beat);
 case 'afterDecision':{const v=A.view(after);choice(v.ask||v.title,v.options,id=>{const from=after.log.length;if(betaCareerPlay){mode='career-wait';window.parent.postMessage({type:'beta-career-event',stage:v.stage,id,logLength:from},'*');return;}let ok;if(v.stage==='angle'){afterChoice=id;ok=A.choose(after,id);}else if(v.stage==='follow')ok=A.continueAngle(after,id);else ok=A.speak(after,id);if(ok)assignAfterCues(v.stage,id,from);enqueueAfter();},v.stage==='angle'?['staredown','handshake']:v.stage==='follow'?['defuse']:['credit','concede','rematch']);return 700;}
 case 'exitF':speech=null;for(const a of Object.values(world))if(a.side.startsWith('security')&&a.visible&&!a.leaving){a.leaving=true;move(a.side,484,28,'stand',1800,[[302,388],[250,405],[250,113],[484,113]]);}phase('Exits');setStatus(M.f.name+' leaves the ring','Presentation: return to the curtain');exitRing('f');return 2400;
 case 'exitW':if(world.f.visible&&world.f.leaving){updateActor(world.f,performance.now());if(world.f.visible&&!paused){buffer.unshift(frame);return 120;}}world.f.visible=false;sfx.departed('f');setStatus(M.w.name+' leaves the ring','Presentation: return to the curtain');exitRing('w');return 2400;
 case 'complete':{const departing=T?[world.w,world.wApron,world.f,world.fApron]:[world.w];for(const a of departing)if(a?.visible&&a.leaving)updateActor(a,performance.now());if(departing.some(a=>a?.visible&&a.leaving)&&!paused){buffer.unshift(frame);return 120;}finishRun();return 0;}
 default:return 100;
 }
}
function schedule(delay){clearTimeout(timer);timerDue=0;if(!active||paused||waiting||document.hidden)return;const wait=Math.max(30,delay);timerDue=performance.now()+wait;timer=setTimeout(()=>{timerDue=0;try{const d=process();requestDraw();if(d)schedule(d/Number($('speed').value));else if(switchDisplay)finishSwitchLine();}catch(e){active=false;sfx.run(false);$('start').disabled=false;$('skipEntrances').disabled=true;fail(e);requestDraw();}},wait);}
function settleEntranceActors(){for(const a of Object.values(world)){if(a.visible){a.x=a.fromX=a.tx;a.y=a.fromY=a.ty;a.path=null;a.walk=false;a.start=0;a.duration=1;a.handoff=null;a.entranceTrack=null;a.entranceZ=0;a.pose=a.side==='w'||a.side==='f'?'stand':a.pose;if(a.leaving&&a.spectator){a.visible=false;a.leaving=false;}}}}
function skipEntrances(){
 if(!active||mode!=='entrance')return;
 skipEntrance=true;if(championship&&championship.pre){championship.stage='stored';buffer=buffer.filter(frame=>frame.kind!=='beltBeat');move('ref',484,235,'stand');}$('skipEntrances').disabled=true;clearTimeout(timer);timerDue=0;sfx.endEntrance();settleEntranceActors();
 // Consume the real engine's entrance narration, not its match events.
 // Bound the loop so malformed engine output cannot lock the interface.
 try{let limit=150;while(mode==='entrance'&&active&&!waiting&&limit--){process();if(mode==='entrance')settleEntranceActors();}
  if(mode==='entrance'&&!waiting)throw Error('Entrance sequence did not reach the opening bell');
  resumeDelay=50;if(!paused)schedule(50);
 }catch(e){active=false;sfx.run(false);$('start').disabled=false;fail(e);}
 requestDraw();
}
$('skipEntrances').onclick=skipEntrances;
function setPaused(value){
 if(!active||paused===value)return;
 const now=performance.now();paused=value;
 if(paused){resumeDelay=timerDue?Math.max(30,timerDue-now):50;clearTimeout(timer);timerDue=0;rigPausedAt=now;sfx.run(false);}
 else{
  if(rigPausedAt!==null){const delta=now-rigPausedAt;rigStart+=delta;for(const a of Object.values(world)){a.start+=delta;if(a.handoff)a.handoff.at+=delta;if(a.nextPatrol)a.nextPatrol+=delta;}if(refSignal)refSignal.at+=delta;if(crowdPulse)crowdPulse.at+=delta;if(nearFlash)nearFlash.at+=delta;lastNearFlash+=delta;for(const pulse of cameraPulses)pulse.at+=delta;if(cornerAction)cornerAction.at+=delta;if(bellSignal)bellSignal.at+=delta;if(refTrack)refTrack.last+=delta;if(broadcastAt!==null)broadcastAt+=delta;rigPausedAt=null;}
  sfx.run(!waiting&&!document.hidden);schedule(resumeDelay);
 }
 $('pause').textContent=paused?'Resume':'Pause';requestDraw();
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){hiddenResume=active&&!paused;if(hiddenResume)setPaused(true);if(drawRequest!==null)cancelAnimationFrame(drawRequest);drawRequest=null;sfx.run(false);}
 else{if(hiddenResume&&active&&paused)setPaused(false);hiddenResume=false;requestDraw();}
});
function restoreBetaPresentation(production){
 if(T)return restoreTagPresentation(production);
 const shown=M.log.slice(0,Math.max(0,M.log.length-M.queue.length));
 betaLines=shown.slice(-41).map(l=>{const s=D.BOOTH?.[l.who];return {t:l.t,text:l.text,kind:l.kind||'',big:!!l.big,who:l.who||'',speaker:s?{name:s.name,short:s.short,img:s.img}:null};});
 arenaLighting=shown.findLast(l=>l.lightingCue)?.lightingCue||'normal';
 for(const l of shown){const q=l.stipCue;if(q?.kind==='rules'&&q.stip==='falls')stipVisual.score={w:0,f:0};if(q?.score)stipVisual.score={...q.score};if(q?.kind==='table_break'||q?.kind==='table_finish'){const p=q.kind==='table_break'?{x:748,y:358}:{x:485,y:290};if(!stipVisual.debris.some(b=>b.x===p.x&&b.y===p.y))stipVisual.debris.push(p);}if(l.ringCue)ringVisual[l.ringCue.kind]=l.ringCue.state;if(l.bellCue){ringVisual.bell=l.bellCue;if(l.bellCue==='broken_pan')ringVisual.panBroken=true;}}
 const inRing=production.committed||shown.some(l=>l.kind==='bell');
 for(const l of shown){const q=l.crowdIncident;if(!q)continue;const a=audienceActor(q.role);if(q.beat==='move_back')moveHecklerBack(a);if(q.beat==='show_sign'||q.beat==='seat_sign')seatSpectator(a,'sign');if(q.beat==='phone_on'||q.beat==='phone_second')seatSpectator(a,'phone');if(q.beat==='phone_off')seatSpectator(a,null);if(q.beat==='security')a.security=true;}
 if(inRing){if(championship){championship.pre=true;championship.stage=production.committed?'awarded':'stored';championship.post=!!production.committed;championship.recipient=championship.holder;}const bellCount=shown.filter(l=>l.kind==='bell').length;mode=production.committed||bellCount>=2?'result':'live';skipEntrance=true;sfx.endEntrance();$('skipEntrances').disabled=true;
  move('w',427,290,'guard');move('f',541,290,'guard');settleEntranceActors();phase(mode==='result'?'The bell':'Wrestling');
  // Restore the witnessed terminal scene, even if the engine already generated the remaining queued finish lines.
  const finalCue=shown.findLast(l=>l.stipCue?.finish);
  if(finalCue&&!production.committed&&M.stage==='over'){
   const oldMode=mode,clock=paused?(rigPausedAt??performance.now()):performance.now();mode='live';stipulationLine(finalCue,clock);
   if(rigAnim){const end=rigStart+rigDuration;if(paused)rigPausedAt=end;else rigStart=clock-rigDuration;if(oldMode==='result')releaseRig(paused?end:clock);}
   mode=oldMode;
  }
  const events=M.graph?.events||[];seenEvent=events.at(-1)||null;visualCondition=conditionSnapshot(M);crowdLevel=M.crowd;
 }else{for(const l of shown){const side=entranceSide(l);if(side){entered++;skipEntrance=true;enterRing(side);settleEntranceActors();}}}
 stats(stamp(M.t));if(shown.length)setStatus(shown.at(-1).text,'Restored match checkpoint');
 if(production.committed){if(production.afterState){afterStart(production.afterState);resumeDelay=50;if(paused)setPaused(false);else schedule(50);}else debrief();return;}
 if(!paused)setPaused(true);
 if(!switchDisplay&&M.decision&&!M.queue.length)process();
 requestDraw();betaPublish();
}
// A Switch Edition feed is a read-only projection. The parent supplies its
// authoritative checkpoint and the exact narrated line; process() cannot
// refill the visual buffer from either match engine in this mode.
let switchTagFrameKey=null,switchTagRemainder=[],switchRequest=null;
function finishSwitchLine(){if(switchRequest===null)return;const requestId=switchRequest;switchRequest=null;setPaused(true);window.parent.postMessage({type:'switch-display-done',requestId},'*');}
function presentSwitchLine(d){
 clearTimeout(timer);timerDue=0;buffer=[];waiting=false;switchRequest=d.requestId;
 if(d.tag){T=TagE.restore(d.checkpoint);M=T.M;}else M=E.restore(d.checkpoint);
 const line=d.line,condition=conditionSnapshot(M);
 if(!line?.text)return;
 if(d.tag&&d.frame){
  if(switchTagFrameKey!==d.frameKey){
   const trailing=switchTagRemainder.filter(f=>f.kind==='tagApronReturn'||f.kind==='tagAlertReset');
   switchTagFrameKey=d.frameKey;queueTagFrame(d.frame);
   switchTagRemainder=[...trailing,...buffer].filter(f=>!['decision','debrief','afterStart','complete'].includes(f.kind));buffer=[];
  }
  const i=switchTagRemainder.findIndex(f=>f.kind==='line'&&f.l.text===line.text&&f.l.who===line.who);
  if(i>=0)buffer=switchTagRemainder.splice(0,i+1);
  // Discard commentary that the Switch's condensed broadcast did not select.
  buffer=buffer.filter(f=>f.kind!=='line'||f.l.text===line.text&&f.l.who===line.who);
 }else{
  for(const e of d.events||[])if(!e.id.startsWith('outcome_'))buffer.push({kind:'event',e:{...e,visualCondition:condition,visualCrowd:M.crowd}});
 }
 if(!buffer.some(f=>f.kind==='line'))buffer.push({kind:'line',l:line,condition,crowd:M.crowd});
 if(reducedMotion()){
  if(!paused)setPaused(true);
  while(buffer.length){process();if(rigAnim)rigPausedAt=rigStart+rigDuration;settleEntranceActors();}
  requestDraw();finishSwitchLine();return;
 }
 if(paused)setPaused(false);else schedule(30);
}
function start(production=null){
 T=null;reviewing=reviewSelection();
 const reviewFixture=reviewing?{id:$('tagReview').value,side:$('tagReviewSide').value}:null;
 audioPending=false;if(betaAudioGate)betaAudioGate.hidden=true;
 betaProduction=!!(beta&&production);betaFinalReport=null;betaCareerPlay=!!(betaProduction&&production.checkpoint&&production.token);betaJournal=[];
 if(beta){betaLines=[];betaLast='';}sfx.run(false);sfx.reset();if(sfxToggle.checked){sfxToggle.checked=sfx.enable(true);}rigAnim=null;rigHeld=null;rigPrevious=null;rigPausedAt=null;clearTimeout(timer);gen++;const current=gen;for(const p of crowdRequests.values()){clearTimeout(p.timeout);p.resolve(null);}crowdRequests.clear();active=false;clearDecision();$('error').hidden=true;$('log').replaceChildren();resetWorld();championship=null;M=null;after=null;buffer=[];totalEvents=0;seenEvent=null;entered=0;lastEvent=null;lastMove='';afterChoice=null;banks=[];paused=false;hiddenResume=false;skipEntrance=false;mode='entrance';persistSettings();
 let w,f,p,seed,preview=[];
 const incident=window.OfficeRingEntranceIncidents;
 if(betaProduction&&production.format==='tag'){
  // A career tag match: the saved four-person match, exactly as the career holds it.
  if(!TagE)throw Error('The tag engine is not loaded in this ring view');
  if(production.version!==1||!production.tag?.checkpoint||!production.contract?.id||!production.career)throw Error('Invalid career tag match configuration');
  G.S=production.career;c=production.contract;
  T=TagE.restore(JSON.parse(JSON.stringify(production.tag.checkpoint)));M=T.M;
  w=M.w;f=M.f;p=M.p;seed=M.o.seed;
 }else if(betaProduction){
  const o=production.options,contract=production.contract;
  if(production.version!==1||!o?.w?.id||!o?.f?.id||!o?.p?.id||!o.plan||!contract||contract.wid!==o.w.id||contract.rid!==o.f.id||contract.pid!==o.p.id||!production.career)
   throw Error('Invalid career match preview configuration');
  G.S=production.career;
  if(!G.S)throw Error('Career snapshot could not be restored in the isolated renderer');
  c=contract;({w,f,p,seed}=o);
  // Exactly the production create() options, including all negotiated
  // execution-version flags. No lab defaults or synthetic promo are applied.
  if(betaCareerPlay||switchDisplay)M=E.restore(production.checkpoint);else{M=E.create(o);window.OfficeRivalCorner?.attach(M,c);}
 }else{
 G.fresh({manager:'Ring Lab',stable:'Test Stable',portrait:Number($('managerPortrait').value)});
 w={...D.TALENT.find(x=>x.id===$('worker').value)};G.S.roster.push(w);
 f=G.F($('opponent').value);p=G.P($('promotion').value);
 if(!w.id||!f||!p)throw Error('Invalid match selection');
 seed=Number($('seed').value);if(!Number.isInteger(seed)||seed<1||seed>4294967295)throw Error('Seed must be a whole number from 1 to 4294967295');
 const feudHeat=Number($('feudHeat').value);if(!Number.isFinite(feudHeat)||feudHeat<0||feudHeat>100)throw Error('Rivalry heat must be between 0 and 100');
 c={id:'ringlab-'+seed+'-'+w.id+'-'+f.id,wid:w.id,rid:f.id,pid:p.id,slot:$('slot').value,feudHeat,finish:$('finish').value};
 const job=$('cornerJob').value,game=$('plan').value;let sheet;
 if(job!=='none'){
  if(job==='runin'&&c.finish!=='win_dirty')throw Error('A planned run-in requires a dirty win.');
  if(job==='refbump'&&feudHeat<25&&!['win_dirty','lose_protected'].includes(c.finish))throw Error('A referee bump requires rivalry heat of at least 25, a dirty win or a protected loss.');
  const second=D.TALENT.find(x=>x.id!==w.id&&x.id!==f.id&&!x.injury);
  if(!second)throw Error('No eligible stablemate for this lab match.');
  if(!G.W(second.id))G.S.roster.push({...second});
  sheet=window.OfficeSheets.build(c,w,f,game,'landmarks','compromise');
  sheet=window.OfficeRingside.attach(sheet,c,second.id+':'+job);
  if(!sheet?.corner)throw Error('The engine did not accept the selected corner job.');
 }
 const stunt=stuntCatalog.find(e=>e.id===$('stuntPreview')?.value);
 if(stunt){
  const side=$('stuntSide').value==='f'?'f':'w',ok=$('stuntResult').value!=='no',line=(ok?stunt.yes:stunt.no).replaceAll('{W}',(side==='w'?w:f).short);
  sheet={...(sheet||{}),flags:{...sheet?.flags,entranceStunt:{side,ok,line}},entrance:[...(sheet?.entrance||[]),line]};
 }
 if(tagLab())M=startTagLab(w,f,p,seed,c,sheet);else M=E.create({w,f,p,seed,slot:c.slot,feudHeat:c.feudHeat,finish:c.finish,minutes:Number($('minutes').value),plan:{game,leash:'script',talk:'none'},identity:{manager:'Ring Lab',stable:'Test Stable'},...(sheet?{sheet}:{})});
 if(!T&&$('rivalCorner').value==='auto')window.OfficeRivalCorner.attach(M,c);
 preview=incident.preview($('entranceIncident').value,c,w,f,p);
 if(stunt&&sheet?.flags?.entranceStunt&&!M.entranceScripts?.[sheet.flags.entranceStunt.side])preview.push(sheet.flags.entranceStunt.line);
 }
 setupChampionship(production,w,f,p);
 setupCorners();
 audience=seating(M);crowdLevel=M.crowd;ringVisual.bell=M.ringPlan?.bell||'normal';
 const entranceSheet={entrance:[...(M.o.sheet?.entrance||[]),...preview]};entranceCues=incident.resolve(entranceSheet,w,f);
 for(const line of preview)E.note(M,line);
 sfx.prepareThemes(w,f,entranceCues);for(const p of skinRequests.values()){clearTimeout(p.timeout);p.resolve();}skinRequests.clear();const skinReady=[];for(const [side,actor] of [['w',w],['f',f]]){skinReady.push(assignLook(side,actor));$(side+'Name').textContent=actor.name;$(side+'Style').textContent=actor.style;}
 if(T)skinReady.push(...setupTagActors());for(const a of Object.values(cornerActors))skinReady.push(requestPortraitLook(a));
 $('venue').textContent=p.name+' • '+p.venue;$('control').textContent='Neutral';$('physical').textContent='Zones: entrance / entrance';phase('Entrances');setStatus('Making their way to the ring','Production match engine • seed '+seed);stats('00:00');
 const ids=[w,f].map(x=>window.OfficePromoIdentity?.bankId?.(x)||x.id);
 Promise.resolve(window.OfficePromoBanks?.load(ids)||[]).then(b=>{if(gen===current&&Array.isArray(b))banks=b;}).catch(()=>{});
 // Resolve portrait profiles before the first entrance. The timeout prevents
 // missing images or a blocked message from stalling the match.
 $('start').disabled=true;$('pause').disabled=true;$('step').disabled=true;$('skipEntrances').disabled=true;requestDraw();
 const beginReview=()=>{
  const {id,side}=reviewFixture;
  // Stage a fresh synthetic ring position; never run the match engine or
  // send a career journal/receipt. Four selected actors use normal looks.
  championship=null;skipEntrance=true;mode='live';M.stage='live';M.t=120;
  for(const [key,x,y,pose] of [['w',427,290,'guard'],['f',541,290,'guard'],['ref',484,235,'stand']])move(key,x,y,pose,1);
  for(const team of ['w','f'])move(team+'Apron',...TAG_CORNER[team].apron,'stand',1);
  if(id==='save'){const own=side==='w'?427:541;move(side,own,290,'down',1);move(otherSide(side),own+(side==='w'?18:-18),290,'kneel',1);}
  settleEntranceActors();
  if(id==='save'){world[side].pose='down';world[otherSide(side)].pose='kneel';}
  buffer=tagReviewFrames(id,side);active=true;paused=reducedMotion()||document.hidden;hiddenResume=document.hidden&&!reducedMotion();rigPausedAt=paused?performance.now():null;resumeDelay=50;
  $('skipEntrances').disabled=true;$('pause').disabled=false;$('step').disabled=false;$('pause').textContent=paused?'Resume':'Pause';
  $('physical').textContent='Staged animation fixture • no engine outcome';phase('Tag animation review');
  const label=tagReviewOptions.find(x=>x[0]===id)[1];setStatus(label,'Presentation-only • '+(side==='w'?'your team':'opposing team'));log('','REVIEW · '+label,'event');stats('02:00');
  if(!paused)schedule(50);requestDraw();loadCrowdPortraits(audience,current,G.S);
 };
 const beginPlayback=()=>{if(gen!==current||active)return;if(switchDisplay){active=true;paused=true;rigPausedAt=performance.now();sfx.run(false);restoreBetaPresentation(production);buffer=[];waiting=false;window.parent.postMessage({type:'switch-display-ready'},'*');requestDraw();return;}if(reviewing){beginReview();return;}audioPending=false;if(betaAudioGate)betaAudioGate.hidden=true;active=true;paused=reducedMotion()||document.hidden;hiddenResume=document.hidden&&!reducedMotion();rigPausedAt=paused?performance.now():null;resumeDelay=50;sfx.run(!paused);$('pause').textContent=paused?'Resume':'Pause';$('pause').disabled=false;$('step').disabled=false;$('skipEntrances').disabled=false;if(betaCareerPlay&&(production.resume||production.committed)){restoreBetaPresentation(production);}else if(beta&&betaMoment==='after'){skipEntrances();betaSeek(true);}else if(paused)setStatus('Ready for the entrances','Paused — use Step or Resume to begin.');else schedule(50);requestDraw();loadCrowdPortraits(audience,current,G.S);betaPublish();};
 Promise.all(skinReady).then(()=>{
  if(gen!==current)return;
  applyMatchGear();
  if(reviewing){beginPlayback();return;}
  if(switchDisplay||!betaAudioGate||betaMoment!=='match'||production?.committed||!sfxToggle.checked){beginPlayback();return;}
  // The trusted click must occur here, in the sandbox which owns the media.
  // Do not advance the engine or let remote transport commands skip this gate.
  audioPending=true;betaAudioGate.hidden=false;
  const yes=$('betaAudioStart'),no=$('betaAudioSilent'),help=$('betaAudioHelp');
  yes.disabled=false;no.disabled=false;yes.textContent='Start with sound';help.textContent='Enable entrance music, crowd and ring sounds.';
  yes.onclick=()=>{
   if(gen!==current||!audioPending||yes.disabled)return;
   yes.disabled=true;no.disabled=true;help.textContent='Enabling sound…';
   sfx.unlock().then(ok=>{if(gen!==current||!audioPending)return;if(ok){beginPlayback();return;}yes.disabled=false;no.disabled=false;yes.textContent='Retry sound';help.textContent='Browser audio is still blocked. Retry or play without sound.';}).catch(()=>{if(gen!==current||!audioPending)return;yes.disabled=false;no.disabled=false;help.textContent='Audio could not start. Retry or play without sound.';});
  };
  no.onclick=()=>{if(gen!==current||!audioPending||no.disabled)return;sfxToggle.checked=sfx.enable(false);beginPlayback();};
  yes.focus({preventScroll:true});setStatus('Ready for the entrances','Choose sound on the television to start.');requestDraw();betaPublish();
 });
}
$('start').onclick=()=>{try{start();}catch(e){active=false;sfx.run(false);$('start').disabled=false;fail(e);}};
$('pause').onclick=()=>{hiddenResume=false;setPaused(!paused);};
$('step').onclick=()=>{if(!active||waiting||document.hidden)return;if(!paused)setPaused(true);try{process();if(rigAnim)rigPausedAt=rigStart+rigDuration;else rigPausedAt=Math.max(rigPausedAt??performance.now(),...Object.values(world).filter(a=>a.visible).map(a=>a.start+a.duration));resumeDelay=50;requestDraw();}catch(e){active=false;sfx.run(false);$('start').disabled=false;$('skipEntrances').disabled=true;fail(e);}};
$('start').disabled=false;setStatus('Ready for the entrances','Select a bout and run the real engine.');
// The match engine remains in world coordinates. This low-resolution camera
// compresses the peripheral seating and renders a perspective ring on a 480px canvas.
const W=480,H=272;
const palettes={dock:{mat:'#a9b3b0',matHi:'#c2c9c2',skirt:'#37444a',rope:'#d7d3c1',curtain:'#68443f',floor:'#35383b'},pulse:{mat:'#aaaec6',matHi:'#c1c5d9',skirt:'#503e75',rope:'#ded7ed',curtain:'#4d3767',floor:'#282e3d'},crown:{mat:'#b8b4a4',matHi:'#d2ccba',skirt:'#243f67',rope:'#e8e1ce',curtain:'#6d2939',floor:'#363b46'},union:{mat:'#aabcc4',matHi:'#c8d7d9',skirt:'#263c57',rope:'#e8edf1',curtain:'#334e70',floor:'#303747'}};
function pal(){return palettes[M?.p?.id]||palettes.crown;}
function rect(x,y,w,h,fill){ctx.fillStyle=fill;ctx.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));}
function poly(points,c){ctx.fillStyle=c;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(Math.round(x),Math.round(y)):ctx.moveTo(Math.round(x),Math.round(y)));ctx.closePath();ctx.fill();}
function line(x1,y1,x2,y2,c,width=1){ctx.strokeStyle=c;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(Math.round(x1)+.5,Math.round(y1)+.5);ctx.lineTo(Math.round(x2)+.5,Math.round(y2)+.5);ctx.stroke();}
function ellipse(x,y,rx,ry,c){ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(Math.round(x),Math.round(y),rx,ry,0,0,Math.PI*2);ctx.fill();}
function label(s,x,y,c='#e4e9f1',size=9,align='center'){ctx.font='bold '+size+'px monospace';ctx.textAlign=align;ctx.fillStyle=c;ctx.fillText(s,Math.round(x),Math.round(y));}
function proj(x,y){return ringProject(x,y);}
function point(x,y,z=0){const p=proj(x,y);return [p[0],p[1]-z];}
function worldLine(x1,y1,x2,y2,c,width=1,z=0){const a=point(x1,y1,z),b=point(x2,y2,z);line(...a,...b,c,width);}
function faceRect(x1,y1,x2,y2,c,z=0){poly([point(x1,y1,z),point(x2,y1,z),point(x2,y2,z),point(x1,y2,z)],c);}
function shade(hex,d){const n=parseInt(hex.slice(1),16);return '#'+[n>>16,(n>>8)&255,n&255].map(v=>Math.max(0,Math.min(255,v+d)).toString(16).padStart(2,'0')).join('');}
function crowdPerson(x,y,i,now,mood){
 const a=Object.values(world).find(a=>a.spectator&&a.seat===i),person=audience.people[i];
 const nan=a?.side==='crowd_nan';
 paintSpectator(x,y,nan?{...person,head:null,hair:4,style:2,shirt:5}:person,mood,now,{rect,line,head:paintCrowdHead});
 if(a?.seatedProp==='sign'){rect(x-8,y-14,16,7,'#e8e1bd');label((M?.w?.short||'GO').slice(0,7),x,y-9,'#403a34',5);}
 if(a?.seatedProp==='phone'){rect(x+4,y-6,3,6,'#212531');rect(x+4,y-5,2,3,'#b6d5dc');}
 if(a?.security){rect(x+8,y-7,5,8,'#38404b');rect(x+9,y-11,3,4,'#c2a080');}
 if(a?.side==='crowd_heckler'){rect(x-4,y-8,8,3,'#687caa');rect(x-1,y-10,3,2,'#d7d5d0');}
}
function entranceDisguiseSeat(){
 const target=point(99,180);let nearest=-1,best=Infinity;
 for(const [i,seat] of audience.seats.entries()){if(!audience.occupied.has(i))continue;const d=Math.hypot(seat.x-target[0],seat.y-target[1]);if(d<best){best=d;nearest=i;}}
 return best<30?nearest:-1;
}
function paintCrowdHead(head,x,y,w,h){ctx.drawImage(head,Math.round(x),Math.round(y),w,h);}
let environmentVisual=null;
function backdrop(now,mood=null,env=null){
 environmentVisual=env;
 const p=pal(),v=venueProfile(M);mood=mood||crowdMood(now,M?.crowd,null,v);
 rect(0,0,W,H,'#111827');venueArchitecture(M,p,{rect,line,poly,label});
 // Entrance stage with theatre curtain and small overhead sign.
 const a=proj(386,0),b=proj(584,0);rect(a[0]-4,0,b[0]-a[0]+8,33,'#0c1120');rect(a[0],2,b[0]-a[0],28,p.curtain);
 for(let x=a[0];x<b[0];x+=5)rect(x,2,2,27,shade(p.curtain,-18));
 rect(233,2,14,28,'#0a0c12');rect(a[0]-4,30,b[0]-a[0]+8,4,v.trim);
 faceRect(410,50,560,142,'#59515a');worldLine(410,50,410,142,'#939099',2);worldLine(560,50,560,142,'#939099',2);
 label(v.venue,240,42,v.light,8);

 if(mode==='entrance'&&!skipEntrance&&['w','f'].some(side=>M?.entranceProps?.[side]?.kind==='carpet'&&world[side].visible)){const short=['w','f'].some(side=>M?.entranceScripts?.[side]?.kind==='carpet'&&M.entranceScripts[side].ok===false&&world[side].visible);faceRect(467,50,501,142,'#8b3944');faceRect(235,105,484,122,'#8b3944');faceRect(235,115,265,short?290:385,'#8b3944');}
 // Venue-specific seating retains the reach/heat/feud/slot attendance formula.
 const entrant=mode==='entrance'&&litEntrant&&world[litEntrant],stunt=entrant&&M?.entranceScripts?.[litEntrant],progress=entrant?.entranceTrack?Math.max(0,Math.min(1,(now-entrant.start)/entrant.duration)):0;
 const evacuating=stunt?.kind==='smoke'&&stunt.ok===false&&!skipEntrance&&progress>.32&&progress<.65;
 audience.seats.forEach(({x,y},i)=>{
  rect(x-6,y+3,12,11,'#171c26');
  const vacated=evacuating&&((i*13)%17)/17<Math.min(1,(progress-.32)*8,(.65-progress)*10);
  const disguisedSeat=stunt?.kind==='crowd_entry'&&stunt.ok!==false&&!skipEntrance&&entrant?.entranceTrack&&i===entranceDisguiseSeat();
  if(audience.occupied.has(i)&&!vacated&&!disguisedSeat&&!Object.values(world).some(a=>a.spectator&&a.visible&&a.seat===i)){
   const b=mode==='live'?rigAnim?.balcony:null,landing=b?point(485+b.flank*305,350):null,progress=b?rigProgress(now):0;
   const scatter=b?.phase==='botched'&&progress>.44&&landing?Math.max(0,1-Math.hypot(x-landing[0],y-landing[1])/40)*Math.min(1,(progress-.44)*5):0;
   const dx=scatter?scatter*(x<landing[0]?-14:14):0,dy=scatter?scatter*(y<landing[1]?-8:8):0;
   crowdPerson(Math.max(8,Math.min(W-8,x+dx)),Math.max(12,Math.min(H-6,y+dy)),i,now,mood);
  }
  else{rect(x-5,y-2,10,8,v.seat);rect(x-4,y-3,8,2,shade(v.seat,23));rect(x-4,y+6,8,2,'#1b222c');}
 });
 // Safety barrier: rail, uprights, lower rail.
 for(const x of [181,798]){const key=x===181?'left':'right';environmentPaint(environmentVisual,'rail',key,0,point(x,135),point(x,480),line,'#161d29',4);environmentPaint(environmentVisual,'rail',key,0,point(x,135,3),point(x,480,3),line,v.rail,2);for(let y=140;y<480;y+=40){const t=point(x,y);rect(t[0]-1,t[1]-5,3,7,'#6e7781');}}
 worldLine(181,480,798,480,'#161d29',4);worldLine(181,480,798,480,v.rail,2,3);
 for(let x=195;x<800;x+=38){const t=point(x,480);rect(t[0]-1,t[1]-5,3,7,'#6e7781');}
 // Commentary desk and timekeeper, on opposite sides of the ring.
 faceRect(203,219,262,319,'#131c2d');faceRect(204,219,258,311,'#625a50',4);
 let desk=point(232,260,5);rect(desk[0]-12,desk[1]-12,10,8,'#222b37');rect(desk[0]+2,desk[1]+4,10,8,'#252d36');label('COMMS',desk[0],desk[1]+20,'#e1cda6',7);
 faceRect(707,232,768,284,'#181c28');faceRect(708,233,768,278,'#514b45',3);const bell=point(738,253,4);
 const pan=['saucepan','broken_pan'].includes(ringVisual.bell);
 if(pan){ellipse(bell[0],bell[1],6,3,'#9da7ad');rect(bell[0]-5,bell[1]-4,10,4,'#b7c2c6');ellipse(bell[0],bell[1]-4,5,2,'#303840');line(bell[0]+5,bell[1]-2,bell[0]+(ringVisual.panBroken?11:12),bell[1]+(ringVisual.panBroken?5:-2),'#88613f',2);}
 else if(ringVisual.bell!=='shout'){rect(bell[0]-4,bell[1]-2,8,4,'#d0a85e');rect(bell[0]-2,bell[1]-5,4,4,'#ead399');}
 if(bellSignal&&now-bellSignal.at<950){const msg=ringVisual.bell==='shout'?'DING!':ringVisual.bell==='broken_pan'?(bellSignal.final?'STOP!':'CLANG!'):pan?'CLANG!':'DING!';label(msg,bell[0],bell[1]-14,'#f1ce76',8);}
 rig.paintArenaAmbient(M);
 // Elevated platform and shaded apron.
 faceRect(266,141,704,438,'#141b27');
 const tl=point(280,151),tr=point(690,151),br=point(690,413),bl=point(280,413);
 poly([tl,tr,[tr[0],tr[1]+13],[tl[0],tl[1]+13]],shade(p.skirt,-14));
 poly([tr,br,[br[0],br[1]+15],[tr[0],tr[1]+13]],shade(p.skirt,-20));
 poly([bl,br,[br[0],br[1]+16],[bl[0],bl[1]+16]],p.skirt);
 faceRect(280,151,690,413,p.mat);faceRect(289,160,681,404,p.matHi);
 rig.paintMatLighting(M);
 if(['avoid','holds','collapse'].includes(ringVisual.corner)){const q=point(675,167);ellipse(q[0],q[1],13,5,shade(p.matHi,-31));if(ringVisual.corner==='collapse'){poly([[q[0]-12,q[1]-4],[q[0]+9,q[1]-1],[q[0]+4,q[1]+8],[q[0]-6,q[1]+4]],'#292c32');line(q[0]-8,q[1]-3,q[0]+6,q[1]+4,'#a39d92',2);}else if(ringVisual.corner==='avoid'){const c=point(704,158);rect(c[0]-6,c[1]-2,12,3,'#3a3430');poly([[c[0],c[1]-14],[c[0]-5,c[1]],[c[0]+5,c[1]]],'#eb8b34');rect(c[0]-3,c[1]-6,6,2,'#f1deac');}}
 // Fine fabric seams and a subtle ring centre mark.
 for(let y=177;y<402;y+=29){
  const a=point(294,y),b=point(677,y),m=environmentVisual?.mat;
  if(m&&Math.abs(a[1]-m.y)<29)environmentShape(a,b,Math.max(0,Math.min(1,(m.x-a[0])/(b[0]-a[0]))),m.amount*(1-Math.abs(a[1]-m.y)/29),line,shade(p.matHi,-9));
  else line(...a,...b,shade(p.matHi,-9));
 }
 const flex=environmentVisual?.mat;if(flex){const radius=12+flex.phase*22;ctx.save();ctx.globalAlpha=Math.max(0,.28*(1-flex.phase)*flex.power);ellipse(flex.x,flex.y+1,radius,3+flex.phase*5,shade(p.matHi,-22));ctx.restore();}
 const center=point(485,284);
 if(v.kind==='warehouse'){for(let k=0;k<5;k++)line(center[0]-37+k*15,center[1]+15,center[0]-25+k*15,center[1]+15,v.mark,2);}
 else if(v.kind==='club'){line(center[0]-37,center[1]-9,center[0]-18,center[1]-9,v.mark,2);line(center[0]+18,center[1]+11,center[0]+37,center[1]+11,v.mark,2);}
 else if(v.kind==='ballroom'){line(center[0]-34,center[1]-9,center[0]+34,center[1]-9,v.mark);line(center[0]-34,center[1]+10,center[0]+34,center[1]+10,v.mark);}
 else{line(center[0]-47,center[1]-10,center[0]+47,center[1]-10,v.mark,2);line(center[0]-47,center[1]+11,center[0]+47,center[1]+11,v.mark,2);}
 label(v.short,center[0],center[1]+3,shade(p.matHi,-46),v.short.length>14?9:13);
 label(v.short,240,bl[1]+12,v.light,10);
 for(let x=bl[0]+6;x<br[0]-5;x+=12)line(x,bl[1]+3,x,bl[1]+15,shade(p.skirt,-8));
 rig.paintRingShadows();
 // Steps actually align with the existing engine's entrance route.
 for(let z=0;z<3;z++){const bump=environmentVisual?.steps||0;faceRect(248+z*8+bump,390,279+bump,428-z*8,['#65707e','#89949b','#acb4b6'][z],z*3);}
 // Back and side ropes. Front ropes are layered over the athletes.
 for(let z=5;z<=21;z+=8){const rope=v.rope[(z-5)/8];ringRopePaint(environmentVisual,'rope','back',z,point(280,151,z-1),point(690,151,z-1),line,'#574c46',2);ringRopePaint(environmentVisual,'rope','back',z,point(280,151,z),point(690,151,z),line,rope);ringRopePaint(environmentVisual,'rope','left',z,point(280,151,z),point(280,413,z),line,rope);ringRopePaint(environmentVisual,'rope','right',z,point(690,151,z),point(690,413,z),line,rope);}
 for(const x of [280,690])post(x,151);
}
// Keep physical contact coordinates unchanged: the slack is a shallow sag
// between posts and is overridden by any authored contact deformation.
function ringRopePaint(env,type,key,z,a,b,draw,colour,width){
 if(type==='rope'&&z>=20&&['ground','failed','carry_on'].includes(ringVisual.rope)&&!env?.rope){
  const m=[(a[0]+b[0])/2,(a[1]+b[1])/2+4];draw(...a,...m,colour,width);draw(...m,...b,colour,width);return;
 }
 environmentPaint(env,type,key,z,a,b,draw,colour,width);
}
function post(x,y){const p=point(x,y),c=venueProfile(M).post[x===280?0:1];rect(p[0]-3,p[1]-25,6,28,'#171c26');rect(p[0]-2,p[1]-25,4,26,c);rect(p[0]-1,p[1]-25,1,26,shade(c,35));for(let z=5;z<=21;z+=8){const e=environmentVisual?.post,key=(x===280?'left':'right')+'-'+(y===151?'back':'front'),offset=e?.key===key?e.amount*(x===280?1:-1):0;rect(p[0]-4+offset,p[1]-z-2,8,4,'#191e29');rect(p[0]-3+offset,p[1]-z-2,6,3,shade(c,15));}}
function frontRopes(){const v=venueProfile(M);for(let z=5;z<=21;z+=8){ringRopePaint(environmentVisual,'rope','front',z,point(280,413,z-1),point(690,413,z-1),line,'#514b48',2);ringRopePaint(environmentVisual,'rope','front',z,point(280,413,z),point(690,413,z),line,v.rope[(z-5)/8]);}post(280,413);post(690,413);}
function limb(x1,y1,x2,y2,color,width){line(x1,y1,x2,y2,'#24232a',width+2);line(x1,y1,x2,y2,color,width);line(x1,y1-1,x2,y2-1,shade(color,15),Math.max(1,width-2));}
// Screen y increases toward the camera. Use a small dead band to
// avoid repeatedly flipping the head when both stand at the same depth.
function refereeFacingView(ref,target,previous='front'){
 const depth=ref.y-target.y;
 return depth>5?'back':depth< -5?'front':previous;
}
function presentationRefView(a,x,y){
 const targets=['w','f'].map(side=>world[side]).filter(p=>p.visible&&!p.leaving);
 if(!targets.length)return 'front';
 const points=targets.map(p=>point(p.x,p.y));
 const focus={x:points.reduce((n,p)=>n+p[0],0)/points.length,y:points.reduce((n,p)=>n+p[1],0)/points.length};
 return refereeFacingView({x,y},focus,a.refView);
}
function presentationActorView(a,s,walking){
 // Entrance/exit movement follows the actual current route. When
 // stopped, use the opponent or the action watched by corner personnel.
 const previous=a.actorView||'front',last=a.viewPoint;
 a.viewPoint={...s.ground};
 if(walking&&last){
  const dy=s.ground.y-last.y,dx=s.ground.x-last.x;
  if(Math.abs(dy)>.08&&Math.abs(dy)>Math.abs(dx)*.25)return dy<0?'back':'front';
  return previous;
 }
 if(['celebrate','wave','raisehand','talk','micGloat','micRespect','micProtest','micChallenge'].includes(a.pose))return 'front';
 if(mode==='entrance'&&!a.teamSide)return previous;
 const pair=['w','f'].map(side=>world[side]).filter(p=>p.visible&&!p.leaving&&p!==a);
 const points=pair.map(p=>point(p.x,p.y));
 if(!points.length)return previous;
 const target={x:points.reduce((n,p)=>n+p[0],0)/points.length,y:points.reduce((n,p)=>n+p[1],0)/points.length};
 return rig.actionHeadView(s,target,previous);
}
function presentationPose(a,now){
 if(a.tandemTrack){
  const sk=tagTrackPose(rig,a.tandemTrack,(now-a.start)/a.duration,presentationStature(a),a.tagEntryPose);a.lastPose=sk.r;
  a.actorView=presentationActorView(a,sk,false);sk.r={...sk.r,actorView:a.actorView};return sk;
 }
 const [x,y]=point(a.x,a.y),k=Math.max(0,Math.min(1,(now-a.start)/a.duration)),other=world[(a.teamSide||a.side)==='w'?'f':'w'];
 const transportPose=/Ride$|^transportPush$|^climb|^rope|^abseil|^wall|^ladderClimb$|^entranceRoll$/.test(a.pose),walking=a.walk&&k<1&&(gaitPose(a.pose)||a.pose==='transportPush'),face=mode==='after'&&a.afterFace!=null?a.afterFace:(walking||transportPose)?a.face:a.incidentFace!=null?a.incidentFace:a.teamSide?(a.teamSide==='w'?1:-1):other.x>=a.x?1:-1;
 const total=a.screenDistance||0,travel=a.travel||0,phase=gaitPhase(a);
 const fade=walking?Math.min(1,travel/6,Math.max(0,total-travel)/6,(a.turnDistance??Infinity)/5):0;
 const weight=fade*fade*(3-2*fade);
 const hit=Math.sin(Math.PI*k);
 // The current segment, not the route's net direction, controls foot
 // travel. A route around a corner can have very different local headings.
 const depthRatio=walking?(a.depthRatio??0):0;
 let presentation=a.pose,heading=face;
 if(mode==='entrance'&&!skipEntrance){
  const entrant=world.w,meeting=entrant.visible?Math.max(0,Math.min(1,(now-entrant.start)/entrant.duration)):0;
  if(meeting>=.79&&meeting<.94&&['w','f'].includes(a.side)){
   const giver=['w','f'].find(side=>M.entranceScripts?.[side]?.kind==='letter');
   if(giver){const receiver=giver==='w'?'f':'w';heading=world[a.side==='w'?'f':'w'].x>=a.x?1:-1;presentation=a.side===receiver&&meeting>=.88&&M.entranceScripts[giver].ok!==false?'propRead':'offer';}
  }
  if(['w','f'].includes(a.side)&&['mic','contract','intro_card'].includes(M.entranceScripts?.[a.side]?.kind)&&k<.63)heading=1;
 if(a.side==='ref'){const giver=['w','f'].find(side=>{const e=world[side],q=M.entranceScripts?.[side];return e.visible&&q?.kind==='phone'&&q.ok!==false&&(now-e.start)/e.duration>=.82;});if(giver){heading=world[giver].x>=a.x?1:-1;presentation='offer';}}
 }
 if(mode==='entrance'&&!skipEntrance&&['w','f'].includes(a.side)&&M.entranceScripts?.[a.side]?.kind==='phone'&&M.entranceScripts[a.side].ok!==false&&k>=.82&&k<.94){heading=world.ref.x>=a.x?1:-1;presentation='offer';}
 if(championship&&['take','give'].includes(championship.stage)){
  const side=championship.stage==='take'?championship.holder:championship.recipient;
  if(a.side===side||a.side==='ref'){const target=a.side==='ref'?world[side]:world.ref;heading=target.x>=a.x?1:-1;presentation='offer';}
 }
 let sk=rig.presentationFrame(x,y,presentation,heading,0,a.entranceTrack?a.entranceZ||0:a.pose==='top'?19:a.pose==='aerial'||a.pose==='dropkick'?Math.round(hit*14):0,{phase,weight,gesture:k,depthRatio,kg:a.look?.physique?.kg,motion:a.look?.motion,idlePhase:now*.004,idleWeight:walking?0:Math.max(0,Math.min(1,(k-.85)/.15))},presentationStature(a));
 if((mode==='entrance'||mode==='live'||mode==='after'||mode==='result')&&visualCondition[a.side]&&['stand','guard','run'].includes(a.pose)){
  const r={...sk.r,angles:sk.r.angles.slice()};
  rig.fatiguePose(r,visualCondition[a.side],walking?.7:1,walking?phase:now*.006,walking);sk=rig.skeleton(r);
 }
 if(a.handoff){
  const t=Math.max(0,(now-a.handoff.at)*Number($('speed').value)/260);
  if(t<1)sk=rig.bridgePose(a.handoff.r,sk.r,t);else a.handoff=null;
 }
 if(a.side==='ref'){a.refView=presentationRefView(a,x,y);sk.r={...sk.r,refView:a.refView};}
 else {a.actorView=presentationActorView(a,sk,walking);sk.r={...sk.r,actorView:a.actorView};}
 a.lastPose=sk.r;return sk;
}
// Choose a real position beside the visible shoulder line. Prefer a
// near-side clear angle, not a fixed corner unrelated to the action.
function refereeTarget(a,d,check,outside=false){
 const center=check?d.shoulder:{x:(a.hip.x+d.hip.x)/2,y:(a.ground.y+d.ground.y)/2};
 const pts=[a.hip,a.shoulder,a.head,...a.legs.flat(),d.hip,d.shoulder,d.head,...d.legs.flat()];
 const radius=check?29:48;
 const minX=outside?18:117,maxX=outside?462:363,minY=outside?42:94,maxY=outside?252:184;
 let best=null;
 for(const [dx,dy] of [[0,1],[1,.55],[-1,.55],[1,-.55],[-1,-.55],[0,-1],[1,0],[-1,0]]){
  const x=Math.max(minX,Math.min(maxX,center.x+dx*radius)),y=Math.max(minY,Math.min(maxY,center.y+dy*radius));
  const clearance=Math.min(...pts.map(p=>Math.hypot(p.x-x,p.y-y)));
  const score=Math.min(clearance,check?20:36)*3-Math.abs(Math.hypot(x-center.x,y-center.y)-radius)+(dy>0?3:0);
  if(!best||score>best.score)best={x,y,score,clearance};
 }
 return best;
}
function officialView(now,frame,resolved){
 let kind='watch',count=0,slap=0,side=rigLead;
 const p=Math.max(0,Math.min(1,((rigPausedAt??now)-rigStart)/rigDuration)),o=rigAnim?.officiating;
 if(o&&p>=o.begin-.09&&(!o.escape||p<=.86)){
  kind='pin';side=o.owner==='d'?otherSide(rigLead):rigLead;
  if(o.counts&&p>=o.begin&&p<=o.end){
   const t=Math.min(.999999,(p-o.begin)/(o.end-o.begin))*o.counts;
   count=Math.floor(t)+1;slap=t%1;
  }else if(o.escape&&p>o.end){kind='escape';count=o.counts;}
 }else if(['clean_break','rope_break','submission_ropes'].includes(rigAnim?.to?.id)&&rigAnim.seq.some(q=>/Referee (?:signals|orders)/.test(q.stage)&&p>=q.t-.08&&p<=q.t+.22)){kind='break';}
 else if(officialPin&&!officialPin.pending){kind='pin';side=officialPin.side;count=officialPin.count||0;}
 else if(rigAnim?.ropeContact==='leverageHold'||rigAnim?.terminalSubmission){kind='submission';side=rigLead;}
 else if(rigAnim?.desc?.clip==='stipulation'&&rigAnim.seq.some(f=>f.stage==='Submission applied')&&rigProgress(now)<1){kind='submission';side=rigLead;}
 else if(lastEvent&&E.GRAPH.A[lastEvent.id]?.family==='submission'&&!E.GRAPH.A[lastEvent.id]?.blockOf){kind='submission';side=lastEvent.control==='f'?'f':'w';}
 if(refSignal){
  const t=(now-refSignal.at)/refSignal.span;
  if((refSignal.kind==='count'||refSignal.kind==='countEscape')&&t>=0&&t<=1){
   kind='pin';const q=Math.min(.999999,t)*refSignal.counts.length;
   count=refSignal.counts[Math.floor(q)];slap=q%1;
  }else if(refSignal.kind==='countEscape'&&now-refSignal.at<=refSignal.span+refSignal.escapeSpan){kind='escape';count=refSignal.counts.at(-1);}
  else if(refSignal.kind==='countEscape'){kind='watch';count=0;}
  else if(t>=0&&t<=1&&refSignal.kind!=='count'){kind=refSignal.kind;if(['dq_warning','dq_verdict','submission_stop','submission_verbal'].includes(kind))side=refSignal.side;count=kind==='floorCount'?refSignal.count:kind==='dq_warning'&&refSignal.countTo?Math.min(refSignal.countTo,1+Math.floor(t*refSignal.countTo)):kind==='escape'?officialPin?.count||0:0;}
 }
 if(kind==='tap'){const v=refSignal?.side||M.graph?.outcome?.winner;if(v==='w'||v==='f')side=v;}
 const a=side===rigLead?resolved.a:resolved.d,d=side===rigLead?resolved.d:resolved.a;
 const check=['pin','submission','tap','escape','break'].includes(kind);
 const outside=(check||!!stipVisual.scene)&&rig.arenaZone(d.r)==='floor'&&M?.o?.stip==='anywhere';
 let target=refereeTarget(a,d,check,outside);
 if(kind==='finish_distracted'){const [x,y]=point(620,175);target={x,y};kind='watch';count=0;}
 if(kind==='floorCount'){const f=rig.arenaZone(d.r)==='floor'?d:a;const x=f.ground.x<240?124:356;target={x,y:Math.max(100,Math.min(181,f.ground.y-8))};}
 if(cornerAction?.kind==='distract'&&now-cornerAction.at<cornerAction.span){const c=cornerActors[cornerAction.key];if(c?.visible){const p=point(c.x,c.y);target={x:Math.max(117,Math.min(363,p[0])),y:Math.max(94,Math.min(184,p[1]))};kind='watch';count=0;}}
 if(cornerAction?.kind==='refbump'&&now-cornerAction.at<cornerAction.span&&!cornerAction.replace){kind='down';count=0;}
 if(!refTrack){const p=point(world.ref.x,world.ref.y);refTrack={x:p[0],y:p[1],last:now};}
 const dt=Math.max(0,Math.min(100,now-refTrack.last)),dist=Math.hypot(target.x-refTrack.x,target.y-refTrack.y),step=Math.min(1,dt*(check?.26:.15)/Math.max(dist,.001));
 refTrack.x+=(target.x-refTrack.x)*step;refTrack.y+=(target.y-refTrack.y)*step;refTrack.last=now;refTrack.moving=dist>.5;
 const pos=unproject(refTrack.x,refTrack.y);Object.assign(world.ref,{x:pos[0],y:pos[1],pose:check?'kneel':'stand'});
 const distracted=cornerAction?.kind==='distract'&&now-cornerAction.at<cornerAction.span?cornerActors[cornerAction.key]:null;
 const special=refSignal?.kind==='finish_distracted'?point(720,175):distracted?.visible?point(distracted.x,distracted.y):null;
 const focus=special?{x:special[0],y:special[1]}:kind==='floorCount'?(rig.arenaZone(d.r)==='floor'?d.ground:a.ground):kind==='dq_warning'?a.ground:check?d.ground:{x:(a.ground.x+d.ground.x)/2,y:(a.ground.y+d.ground.y)/2};
 const view=refereeFacingView(refTrack,focus,world.ref.refView);world.ref.refView=view;
 return {x:refTrack.x,y:refTrack.y,face:(special?special[0]:kind==='dq_warning'?a.shoulder.x:d.shoulder.x)>=refTrack.x?1:-1,view,kind,count,slap,check:kind==='watch'?false:check,outside};
}
function refWhistle(frame){if(frame.r.refView==='back'||!['brief','trust','three','confused','steer'].includes(ringVisual.ref))return;const h=frame.head;line(h.x-2,h.y+5,h.x+2,h.y+10,'#292e35');rect(h.x+1,h.y+9,3,2,'#d9e1e3');}
function drawOfficial(v,frame=rig.refereeSignalPose(v)){
 rig.referee(frame,{shadow:false,staticHair:refereeStaticHair(performance.now())});refWhistle(frame);
 const {x,y,kind,count}=v;
 if((kind==='pin'||kind==='floorCount'||kind==='dq_warning')&&count){rect(x-10,y-43,20,11,'#14223c');label(String(count),x,y-35,'#f1ce76',9);}
}
function drawCorner(a,now,sk=presentationPose(a,now)){
 if(a.manager)rig.manager(sk,a.look,{shadow:false});
 else rig.wrestler(sk,a.teamSide,a.look,a.name,{talk:false,shadow:false});
}
// Prop art is kept outside the authored wrestling rig. Every object follows
// the entrance actor or a fixed ringside location, never a graph participant.
function entranceObject(k,x,y,ok=true,phase=0){
 const dark='#29303b',metal='#b7bec1',paper='#e7dfc4',gold='#d3ac51';
 const sign=(words,c='#ded8c6')=>{rect(x-9,y-12,18,11,dark);rect(x-8,y-11,16,9,c);label(words,x,y-4,dark,5);};
 const wheel=(xx,yy,r=4)=>{ellipse(xx,yy,r,r,dark);ellipse(xx,yy,r-2,r-2,metal);};
 const bell=()=>{poly([[x-4,y],[x-3,y-6],[x,y-9],[x+3,y-6],[x+5,y]],gold);rect(x-5,y,10,2,metal);rect(x-1,y-11,2,3,dark);};
 switch(k){
 case 'chain':for(let i=0;i<5;i++){ellipse(x+i%2*2,y+i*3,2,3,metal);ellipse(x+i%2*2,y+i*3,1,1,dark);}break;
 case 'bell':case 'handbell':case 'crier':bell();break;
 case 'phone':case 'stopwatch':rect(x-3,y-8,6,10,dark);rect(x-2,y-7,4,6,'#b9d9de');if(k==='stopwatch')label('0',x,y-2,dark,5);break;
 case 'mic':line(x,y-6,x,y+4,dark,3);ellipse(x,y-7,3,3,metal);break;
 case 'spanner':line(x-3,y+5,x+3,y-7,metal,3);line(x+1,y-7,x+5,y-9,metal,2);break;
 case 'flint':line(x-4,y+2,x+4,y-3,metal,2);if(ok!==false)for(let i=0;i<4;i++)line(x,y-3,x+Math.cos(i*1.6)*8,y-3+Math.sin(i*1.6)*8,gold);break;
 case 'letter':case 'script':case 'contract':case 'notebook':case 'intro_card':case 'clipboard':case 'diagram':case 'deck':
  rect(x-5,y-9,10,12,k==='letter'?'#b98b55':k==='notebook'?dark:paper);if(k==='letter'){line(x-5,y-9,x,y-4,'#806044');line(x+5,y-9,x,y-4,'#806044');}else for(let i=0;i<3;i++)rect(x-3,y-6+i*2,6-i,1,k==='notebook'?paper:dark);if(k==='clipboard')rect(x-2,y-10,4,2,metal);break;
 case 'cards':case 'jury':case 'scorecards':case 'notice':case 'hymn':case 'flipchart':
  sign(k==='jury'?'GUILTY':k==='scorecards'?(ok===false?'BUS 42':'9.5'):k==='notice'?'SEIZED':k==='hymn'?(ok===false?'104':'12'):k==='flipchart'?(ok===false?'QUIZ':'PLAN'):ok===false?'THANKS':'READY',k==='notice'?'#da6a61':paper);if(k==='flipchart'||k==='hymn'){line(x-5,y,x-8,y+10,metal,2);line(x+5,y,x+8,y+10,metal,2);}break;
 case 'stop_go':ellipse(x,y-7,7,7,ok===false?'#bd4149':phase<.35?'#bd4149':'#48905d');label(ok===false||phase<.35?'STOP':'GO',x,y-5,'#f5eee0',5);rect(x-1,y,2,12,metal);break;
 case 'clay_belt':rect(x-12,y-3,24,6,'#875c48');ellipse(x,y,5,5,gold);if(ok===false)line(x-1,y-5,x+1,y+5,dark,2);break;
 case 'cushion':ellipse(x,y-2,8,4,'#583b55');ellipse(x,y-3,7,3,'#80536e');break;
 case 'stone':ellipse(x,y-7,9,9,'#74787d');ellipse(x-2,y-10,5,4,'#a1a2a0');break;
 case 'masks':case 'badger':ellipse(x,y-4,6,5,k==='badger'?'#dedede':'#ad3c4c');rect(x-4,y-6,8,3,dark);rect(x-3,y-5,2,1,paper);rect(x+1,y-5,2,1,paper);break;
 case 'stickers':case 'flapjacks':case 'shirts':rect(x-7,y-4,14,7,k==='flapjacks'?'#c18a55':paper);for(let i=0;i<3;i++)rect(x-5+i*4,y-4,3,3,k==='flapjacks'?'#99643e':'#7d5770');break;
 case 'umbrella':poly([[x-15,y-4],[x-10,y-13],[x,y-17],[x+10,y-13],[x+15,y-4]],dark);line(x,y-5,x,y+11,metal,2);break;
 case 'bag':rect(x-8,y-4,16,10,'#4d4f65');line(x-4,y-5,x+3,y-5,metal,2);break;
 case 'pencil':line(x-7,y+11,x+8,y-17,'#d7aa53',5);poly([[x+5,y-18],[x+10,y-15],[x+12,y-24]],paper);break;
 case 'compass':ellipse(x,y-3,5,5,paper);line(x-3,y,x+3,y-6,'#be4248',2);break;
 case 'lamp':poly([[x-8,y-18],[x-5,y-29],[x+5,y-29],[x+8,y-18]],'#f2d99a');line(x,y-18,x,y+2,metal,2);ellipse(x,y+3,7,2,dark);break;
 case 'globe':ellipse(x,y-6,10,10,'#5089aa');ellipse(x-4,y-8,4,5,'#79a66b');ellipse(x+4,y-2,3,5,'#79a66b');if(ok===false)rect(x+4,y-11,5,7,dark);break;
 case 'whistle':rect(x-3,y-3,6,4,metal);rect(x+3,y-2,4,2,metal);break;
 case 'foam':case 'watering':case 'ice':case 'flask':
  rect(x-5,y-8,10,11,k==='flask'?'#704746':metal);if(k==='watering')line(x+3,y-3,x+12,y-10,metal,3);if(k==='foam'&&ok!==false)for(let i=0;i<4;i++)ellipse(x+Math.sin(i*2)*3,y-9-i*3,4,3,'#e9e9db');if(k==='ice')rect(x-4,y-7,8,4,'#c9e3ea');break;
 case 'padlock':rect(x-4,y-5,8,8,gold);ctx.strokeStyle=metal;ctx.lineWidth=2;ctx.strokeRect(x-3,y-10,6,6);break;
 case 'gavel':line(x-5,y+5,x+4,y-5,'#986744',3);rect(x-1,y-8,9,4,'#68452e');break;
 case 'hod':rect(x-9,y-8,18,5,'#8e5546');rect(x-7,y-12,7,4,'#b47159');rect(x+1,y-12,7,4,'#ac7059');line(x,y-3,x,y+9,metal,2);break;
 case 'standard':case 'banner':line(x-8,y-23,x-8,y+8,metal,2);rect(x-7,y-22,20,13,k==='standard'?'#6c3441':'#d3bd8b');label(k==='standard'?'LEGION':'GO!',x+3,y-14,paper,5);break;
 case 'bugle':line(x-7,y-3,x+4,y-3,gold,3);poly([[x+2,y-4],[x+8,y-8],[x+8,y+2],[x+2,y-2]],gold);break;
 case 'measure':line(x-10,y-1,x+10,y-1,gold,2);rect(x-10,y-4,5,6,dark);break;
 case 'clapper':rect(x-9,y-8,18,10,dark);line(x-9,y-9,x+8,y-13,paper,3);label('TAKE 2',x,y-2,paper,5);break;
 case 'scales':rect(x-10,y-3,20,5,metal);rect(x-4,y-4,8,3,dark);break;
 case 'chair':case 'deckchair':line(x-8,y-16,x+5,y,metal,2);line(x+7,y-8,x-5,y+3,metal,2);line(x-8,y-8,x+8,y-8,'#8b6257',5);break;
 case 'ladder':line(x-7,y-21,x-9,y+1,metal,2);line(x+6,y-21,x+10,y+1,metal,2);for(let i=0;i<4;i++)line(x-7,y-18+i*5,x+7,y-18+i*5,metal,2);break;
 case 'timer':paintSandTimer(x,y,0);break;
 case 'dog':case 'pony':{
  const big=k==='pony',size=big?1.65:1;
  ellipse(x,y-6*size,10*size,4*size,'#88674e');ellipse(x+9*size,y-10*size,4*size,5*size,'#88674e');
  for(const dx of [-7,5])line(x+dx*size,y-4*size,x+dx*size,y+1,'#634936',big?3:2);
  line(x-9*size,y-8*size,x-14*size,y-12*size,'#634936',2);break;}
 case 'pigeon':ellipse(x,y-2,5,3,'#919ba5');ellipse(x+4,y-5,2,2,'#677584');line(x-2,y-3,x-8,y-6,metal,2);break;
 case 'bmx':case 'scooter':case 'pallet':case 'bar_cart':
  wheel(x-10,y);wheel(x+10,y);
  if(k==='bmx'){line(x-10,y,x,y-10,'#b5bfc8',2);line(x,y-10,x+10,y,'#b5bfc8',2);line(x-10,y,x+10,y,'#b5bfc8',2);line(x+10,y,x+7,y-15,metal,2);}
  else{rect(x-12,y-8,24,6,k==='pallet'?'#cfad4d':'#655c65');line(x+9,y-7,x+9,y-19,metal,2);if(k==='bar_cart'){rect(x-12,y-13,24,5,'#885c40');rect(x-6,y-18,5,5,'#dcaa65');}}
  break;
 case 'steps':for(let i=0;i<3;i++)rect(x-12+i*4,y-3-i*5,24-i*4,5,'#939a9d');break;
 case 'litter':rect(x-18,y-8,36,5,'#8b4656');line(x-23,y-6,x+23,y-6,metal,2);break;
 case 'clock':rect(x-6,y-20,12,20,'#526269');rect(x-4,y-17,8,8,paper);line(x,y-13,x+2,y-16,dark);rect(x-4,y-6,8,2,dark);break;
 case 'static':line(x,y-3,x,y-15,metal,4);ellipse(x,y-20,8,8,'#c2cdd4');rect(x-8,y-3,16,4,dark);break;
 case 'invoice':rect(x-5,y-21,10,24,paper);for(let i=0;i<7;i++)rect(x-3,y-19+i*3,6,1,'#948d7f');break;
 case 'tellies':for(let i=0;i<3;i++)for(let j=0;j<4;j++){rect(x-22+j*11,y-25+i*8,10,7,dark);rect(x-21+j*11,y-24+i*8,8,5,i===2&&j===3&&ok===false?'#467b59':'#8dabbc');}break;
 case 'boxes':for(let i=0;i<3;i++)for(let j=0;j<3;j++){rect(x-15+j*10,y-23+i*8,9,7,'#ae895d');line(x-11+j*10,y-23+i*8,x-11+j*10,y-16+i*8,'#6e5844');}break;
 case 'skip_rope':ctx.strokeStyle=metal;ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(x,y-9,13,20,phase*Math.PI,0,Math.PI*2);ctx.stroke();break;
 case 'inspection':case 'trainees':case 'pawns':case 'children':case 'choir':case 'witness':case 'conga':case 'double':case 'carpet':case 'hi_vis':case 'fairy':case 'coat':break;
 }
}
const entranceGroups={stopwatch:1,deckchair:2,clapper:1,banner:2,shirts:1,inspection:1};
const stagedGroups=new Set(['jury','children','trainees','pawns','conga','choir','clay_belt','steps','invoice','lamp','umbrella','cards','hymn','standard','crier','handbell','bugle','witness','stop_go','double','human_steps']);
// Helpers are presentation-only rigs. Positions are sampled from the actual
// entrance route, not the match graph; no helper can become a competitor.
function groupSample(keys,t){
 t=Math.max(0,Math.min(1,t));let i=0;while(i<keys.length-2&&t>=keys[i+1].t)i++;
 const a=keys[i],b=keys[i+1],u=(t-a.t)/(b.t-a.t),v=u*u*(3-2*u);
 return {x:a.x+(b.x-a.x)*v,y:a.y+(b.y-a.y)*v,face:b.x===a.x?-1:Math.sign(b.x-a.x)};
}
function groupPlan(kind,ok,p,keys,line=''){
 const out=[],sample=t=>groupSample(keys,t),lead=sample(p);
 const add=(x,y,pose='stand',extra={})=>out.push({x,y,pose,face:1,scale:.85,...extra});
 const follower=(i,lag=.045,pose='stand',extra={})=>{const t=p-i*lag;if(t<0)return;const q=sample(t);add(q.x,q.y,pose,{face:q.face,...extra});};
 const ahead=(i,pose='stand',extra={})=>{const q=sample(Math.min(.83,p+.055*(i+1)));add(q.x,q.y,pose,{face:q.face,...extra});};
 if(kind==='jury'){
  for(let i=0;i<12;i++){const y=150+i*19,raised=p>.28+i*.028;add(i%2?192:169,y,raised?'raisehand':'seatedCrowd',{scale:.78,prop:raised?'juryCard':null,upside:!ok&&i%2===0,house:!ok&&i===5,face:i%2?1:-1,stationary:true});}
 }else if(kind==='children'){
  for(let i=0;i<8;i++){const y=150+Math.floor(i/2)*49,near=Math.abs(lead.y-y)<45&&lead.x<320;const tackle=!ok&&p>.48&&p<.68&&i>=2&&i<6;
   add(tackle?250+(i%2?10:-10):i%2?195:265,y,tackle?'grapple':near?'groupBow':'stand',{scale:.56,face:i%2?1:-1,stationary:true});}
 }else if(kind==='trainees'){
  for(let i=0;i<5;i++){
   const t=ok?.48:.44,second=!ok&&p>=.65,late=!ok&&i===4&&!second;
   const down=ok?p>=t&&p<.69:!late&&(p>=t&&p<.57||p>=.70&&p<.79);
   const getup=ok?p>=.69&&p<.76:p>=.57&&p<.65||p>=.79&&p<.85;
   if(p>.41){const q=sample(.41);add(q.x+(i%2?22:-22),q.y-24-Math.floor(i/2)*35,down?'down':getup?'kneel':late?'point':'stand',{stationary:true});}
   else follower(i+1,.036);
  }
 }else if(kind==='pawns'){
  for(let i=0;i<8;i++){
   if(!ok&&p>.43){const q=sample(.43);add(q.x+(i%2?27:-27),q.y+(Math.floor(i/2)-1)*25,'talk',{prop:'pawn',stationary:true});}
   else if(ok&&p>.69){const q=sample(.69);add(q.x+(i%2?35:-35),q.y-Math.floor(i/2)*30,'stand',{prop:'pawn',stationary:true});}
   else{const q=sample(Math.min(.69,p+.035*(i+1)));add(q.x+(i%2?11:-11),q.y-Math.floor(i/2)*9,'stand',{prop:'pawn',face:q.face});}
  }
 }else if(kind==='conga'){
  // Compact representative line, with the tail turning towards the bar on failure.
  for(let i=0;i<12;i++){
   const t=p-(i+1)*.027;if(t<0)continue;
   if(!ok&&t>.43){const u=Math.min(1,(t-.43)/.35);add(250+450*u,245-25*u,'congaDance',{face:1});}
   else if(ok&&p>.82&&i<2){const q=sample(.88);add(q.x+25+i*25,q.y-15,'congaDance',{stationary:true});}
   else if(ok&&p>.85&&i>=2){const q=sample(.76);add(q.x-20-(i%3)*20,q.y-20-Math.floor(i/3)*21,'clap',{stationary:true});}
   else follower(i+1,.027,'congaDance');
  }
 }else if(kind==='choir'){
  const balcony=/community choir/.test(line);
  for(let i=0;i<(balcony?6:3);i++){
   const pose=ok?'choirSing':p>.24?(i%2?'congaDance':'choirSing'):'choirSing';
   if(balcony)add(335+i*55,97,pose,{z:12,stationary:true,prop:'songbook',voice:i});
   else{const q=sample(Math.min(.75,p+.10+i*.045));add(q.x+(i-1)*15,q.y,pose,{prop:'songbook',voice:i,face:q.face});}
  }
 }else if(kind==='human_steps'){
  for(let i=0;i<4;i++)add(250+i*12,360+i*9,!ok&&p>.64&&i===2?'down':'kneel',{stationary:true,scale:.95});
 }else if(kind==='double'){
  const q=sample(Math.min(.8,p+.22));if(p<.88)add(q.x,q.y,ok?'wave':'celebrate',{double:true,face:q.face,scale:1});
 }else if(kind==='steps'||kind==='clay_belt'){
  const q=sample(Math.min(.81,p+.035)),failed=kind==='steps'&&!ok&&p>.55;
  const u=failed?Math.min(1,(p-.55)/.35):0,x=failed?485-235*Math.cos(u*Math.PI*2):q.x,y=failed?290+105*Math.sin(u*Math.PI*2):q.y;
  for(let i=0;i<4;i++)add(x+(i%2?17:-17),y+(i<2?-9:9),p>.79&&(kind==='clay_belt'&&!ok||kind==='steps'&&ok)?'kneel':'grapple',{face:i%2?-1:1,stationary:p>.79&&kind==='clay_belt',groupProp:i===0?kind:null,propX:x,propY:y});
 }else if(kind==='invoice'){
  for(let i=0;i<2;i++){const q=sample(Math.min(.78,p+.06+i*.08));add(q.x,q.y,'offer',{prop:'invoice',face:q.face,snag:!ok&&p>.47});}
 }else if(kind==='witness'){
  add(202,240,p>.45&&p<.72?'talk':'stand',{stationary:true,face:1});
 }else{
  const pose=kind==='bugle'?'choirSing':kind==='crier'||kind==='handbell'?'raisehand':kind==='cards'||kind==='stop_go'?'raisehand':'offer';
  const held=!ok&&['lamp','umbrella'].includes(kind)&&p>.5;
  if(held){const q=sample(.5);add(q.x+19,q.y,pose,{prop:kind,stationary:true});}
  else ahead(0,pose,{prop:kind});
 }
 return out;
}
function paintGroupEntrance(a,frame,q,p){
 const k=q.kind,ok=(M.entranceScripts?.[a.side]?.ok??q.ok)!==false,script=M.entranceScripts?.[a.side];
 const helpers=groupPlan(k,ok,p,a.entranceTrack,script?.line||q.line||'');
 for(const h of helpers.sort((a,b)=>a.y-b.y)){
  const [x,y]=point(h.x,h.y);
  const sk=rig.presentationFrame(x,y,h.pose,h.face,0,h.z||0,{phase:p*45+(h.voice||0)*1.5,weight:h.stationary?0:.65,gesture:p},h.scale);
  const look=h.double?a.look:{...managerLook(a.side),base:h.prop==='pawn'?'#ddd9c8':k==='trainees'?'#526477':k==='choir'?'#414c63':['#687486','#89675d','#756a80'][Math.abs(Math.round(h.x+h.y))%3],portraitHead:null};
  if(h.double)rig.wrestler(sk,a.side,look,null);else rig.manager(sk,look,{shadow:false});
  const hand=sk.arms[1][2];
  if(h.prop==='juryCard'){const xx=hand.x,yy=hand.y-4;ctx.save();ctx.translate(xx,yy);if(h.upside)ctx.rotate(Math.PI);rect(-9,-6,18,11,'#eee1bb');label(h.house?'HOUSE':'GUILTY',0,1,'#4e4541',5);ctx.restore();}
  else if(h.prop==='pawn'){ellipse(sk.head.x,sk.head.y-4,5,5,'#e6e1d2');rect(sk.head.x-4,sk.head.y,8,3,'#e6e1d2');}
  else if(h.prop==='songbook'){rect(hand.x-6,hand.y-6,12,8,'#d1c2a2');line(hand.x,hand.y-6,hand.x,hand.y+2,'#625a50');}
  else if(h.prop==='cards'){rect(hand.x-10,hand.y-7,20,12,'#eee1bb');label((ok?['TRAINED','READY','TAP EARLY']:['THANKS','TAP EARLY','READY'])[Math.min(2,Math.floor(p*3))],hand.x,hand.y,'#403d38',5);}
  else if(h.prop==='umbrella')entranceObject('umbrella',x-7,y-42,ok,p);
  else if(h.prop==='lamp')entranceObject('lamp',hand.x,hand.y,ok,p);
  else if(h.prop==='invoice'&&h.snag){entranceObject('invoice',hand.x,hand.y,ok,p);line(hand.x,hand.y+10,x-27,y+5,'#e5dcc4',3);}
  else if(h.prop)entranceObject(h.prop,hand.x,hand.y,ok,p);
  if(h.groupProp){const [gx,gy]=point(h.propX,h.propY);if(h.groupProp==='steps')entranceObject('steps',gx,gy-(p<.79?8:0),ok,p);else if(!ok&&p>.76){entranceObject('clay_belt',gx-7,gy,false,p);entranceObject('clay_belt',gx+7,gy+4,false,p);}else entranceObject('clay_belt',gx,gy-17,true,p);}
 }
 if(k==='trainees'&&a.pose==='whistleCall')entranceObject('whistle',frame.head.x+5,frame.head.y+3,ok,p);
}

const transportKinds=new Set(['scooter','bmx','pallet','pony','litter']);
// Screen-space transport stays on the floor, while the wrestler's rig is raised
// to its seat/footboard. Park it at the actual dismount or breakdown location.
const climbingKinds=new Set(['rope_descent','abseil','wall_bars']);
function climbingState(a,now){
 const q=M?.entranceScripts?.[a.side];
 if(!q||!climbingKinds.has(q.kind)||mode!=='entrance'||skipEntrance||!a.visible||!a.entranceTrack)return null;
 return {kind:q.kind,ok:q.ok!==false,p:Math.max(0,Math.min(1,(now-a.start)/a.duration))};
}
function paintClimbingScenery(a,q){
 const {kind,ok,p}=q,wood='#a99270',steel='#aab5bd';
 if(kind==='rope_descent'){
  const [x,y]=point(223,345),top=y-84;
  rect(x-25,top-7,50,8,'#5d5961');line(x-25,top-8,x+25,top-8,steel,2);
  for(let i=-24;i<=24;i+=8)line(x+i,top-7,x+i,top-32,steel,2);
  line(x-25,top-32,x+25,top-32,steel,2);
  if(!ok){
   const start=point(192,345,84),end=point(253,345);
   for(let i=0;i<12;i++){const t=i/12,u=(i+1)/12,xx=start[0]+(end[0]-start[0])*t,yy=start[1]+(end[1]-start[1])*t;line(xx-5,yy, start[0]+(end[0]-start[0])*u+5,yy,wood,3);}
   line(start[0]-8,start[1]-11,end[0]-8,end[1]-11,steel,2);
   if(p<.40){const hand=point(223,345,84);line(hand[0]+10,hand[1]-30,hand[0]+16,hand[1]+6,'#c7bea9',2);}
  }else if(p>.65)line(x,top-30,x,y-5,'#c7bea9',2);
 }else if(kind==='abseil'){
  const [x,y]=point(222,342),left=x-23,top=y-113;
  rect(left,top,46,113,'#59616c');rect(left+2,top+2,42,109,'#687480');
  for(let i=0;i<12;i++){const xx=left+5+(i*17)%34,yy=top+9+i*8;rect(xx,yy,5,3,['#baa86a','#93648b','#657f92','#b07a5d'][i%4]);}
  rect(x-5,top-2,10,4,steel);
  if(p>.79)line(x,top,x,y-4,'#d5c8ad',1);
 }else{
  // Fixed wall-bar panels follow the aisle; the apparatus never follows the wrestler.
  for(let i=0;i<7;i++){
   const [x,y]=point(224,190+i*27);const left=x-19,top=y-65;
   rect(left,top,38,64,'#535760');line(left+2,top,left+2,y,wood,3);line(left+35,top,left+35,y,wood,3);
   for(let j=0;j<7;j++)line(left+3,top+7+j*8,left+34,top+7+j*8,wood,2);
  }
  if(!ok){const [x,y]=point(224,265);line(x+12,y-65,x+12,y-20,'#ad7d6b',3);line(x+12,y-20,x+26,y-20,'#ad7d6b',3);}
 }
 if(!ok&&kind!=='rope_descent'){
  const start=kind==='abseil'?.43:.49,finish=kind==='abseil'?.79:.77;
  if(p>=start&&p<=finish+.05){
   const [x,y]=point(kind==='abseil'?222:224,kind==='abseil'?342:265),height=kind==='abseil'?55:45;
   const slide=Math.min(1,(p-start)/.10),xx=x+(1-slide)*24;
   line(xx-9,y,xx-5,y-height,steel,2);line(xx+9,y,xx+5,y-height,steel,2);
   for(let j=0;j<Math.floor(height/7);j++)line(xx-8+j*.4,y-5-j*7,xx+8-j*.4,y-5-j*7,steel,2);
   const helper=rig.presentationFrame(x+20,y+3,p<start+.10?'transportPush':'point',-1,0,0,{phase:p*30,weight:p<start+.10?.7:0,gesture:p},.88);
   rig.manager(helper,{...managerLook(a.side),base:'#74808a',portraitHead:null},{shadow:false});
  }
 }
}
function paintClimbingAttachment(frame,q){
 const {kind,ok,p}=q;
 if(kind==='rope_descent'&&ok&&p<.65){
  const [x,y]=point(223,345,114),hand=frame.arms[1][2];line(x,y,hand.x,hand.y,'#d3c7b0',2);
  line(hand.x,hand.y,frame.hip.x,frame.hip.y+3,'#b9ad94',2);
 }else if(kind==='abseil'&&p<(ok?.67:.59)){
  const [x,y]=point(222,342,113);line(x,y,frame.hip.x,frame.hip.y,'#d5c8ad',2);
  line(frame.hip.x-5,frame.hip.y,frame.hip.x+5,frame.hip.y,'#283344',3);
  line(frame.hip.x,frame.hip.y,frame.arms[1][2].x,frame.arms[1][2].y,'#d5c8ad',1);
 }
}
function transportState(a,now){
 const q=M?.entranceScripts?.[a.side];if(!q||!transportKinds.has(q.kind)||mode!=='entrance'||skipEntrance||!a.visible)return null;
 const p=a.entranceTrack?Math.max(0,Math.min(1,(now-a.start)/a.duration)):1,k=q.kind,ok=q.ok!==false;
 const end=ok?{scooter:[.77,250,385],bmx:[.78,250,385],pallet:[.78,250,385],pony:[.78,250,375],litter:[.79,250,390]}[k]:{scooter:[.79,250,385],bmx:[.49,250,245],pallet:[.70,282,405],pony:[.66,220,245],litter:[.76,250,385]}[k];
 const parked=p>=end[0],v=parked?point(end[1],end[2]):point(a.x,a.y);
 const face=parked?(k==='pallet'&&!ok?1:-1):a.face||1;
 return {k,ok,p,x:v[0]+(!ok&&k==='scooter'&&p>.59&&!parked?face*9:0),y:v[1],face,parked,travel:a.travel||0,lowered:k==='litter'&&!ok&&p>=.67?Math.min(1,(p-.67)/.09):0};
}
function paintTransport(a,q,now){
 const {k,ok,p,x,y,face,parked,travel,lowered}=q;
 const metal='#adb5bc',dark='#252b36',rubber='#171c24',body='#536d83';
 const wheel=(dx,r=5)=>{ellipse(dx,0,r,r,rubber);ellipse(dx,0,r-2,r-2,metal);const angle=parked?0:travel/5;line(dx-Math.cos(angle)*3,-Math.sin(angle)*3,dx+Math.cos(angle)*3,Math.sin(angle)*3,dark);};
 const helper=(dx,dy,pose,colour='#687486')=>{const sk=rig.presentationFrame(x+dx*face,y+dy,pose,face,0,0,{phase:travel/4,weight:parked?0:.7,gesture:p},.88);rig.manager(sk,{...managerLook(a.side),base:colour,portraitHead:null},{shadow:false});};
 if(k==='litter'){for(const [dx,dy] of [[-19,-7],[19,-7],[-20,6],[20,6]])helper(dx,dy,lowered>.6?'kneel':'grapple');}
 if(k==='pallet'&&!parked)helper(-23,2,'transportPush','#b2bc39');
 if(k==='bmx'&&!ok&&p>.52&&p<.76)helper(-14,3,'kneel','#86684f');
 ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(face,1);
 if(k==='scooter'){
  wheel(-11,5);wheel(12,5);rect(-16,-8,33,5,body);rect(-15,-11,11,6,'#526378');rect(-9,-18,12,4,dark);rect(-10,-27,4,11,dark);rect(-4,-15,3,6,metal);line(10,-6,14,-22,metal,3);line(9,-22,17,-22,dark,3);rect(14,-15,4,3,'#f1d28a');rect(-17,-9,3,4,'#a74c4b');
  if(!ok&&p>.49){rect(-13,-13,6,2,'#b94540');rect(-7,-13,1,2,metal);}
 }else if(k==='bmx'){
  wheel(-12,8);wheel(12,8);line(-12,0,-2,-13,'#a84b42',2);line(-2,-13,12,0,'#a84b42',2);line(-12,0,4,0,'#a84b42',2);line(4,0,-2,-13,'#a84b42',2);line(12,0,10,-17,metal,2);line(10,-17,15,-18,dark,2);line(-6,-14,1,-14,dark,3);rect(-15,-2,6,2,metal);
  if(!ok&&p>.49&&p<.73)line(-10,4,3,6,'#8e8d82',2);
 }else if(k==='pallet'){
  wheel(-13,3);wheel(11,3);rect(-18,-6,33,4,'#b89637');rect(-18,-8,33,2,'#dfbc55');rect(-16,-4,26,2,'#947629');line(-13,-5,-21,-23,metal,2);line(-25,-23,-17,-23,dark,3);
 }else if(k==='pony'){
  const gait=parked?0:Math.sin(travel/4)*3;
  ellipse(-2,-12,15,7,'#8b684b');ellipse(11,-19,5,9,'#8b684b');ellipse(16,-22,6,4,'#ac8b66');rect(11,-29,2,5,'#684d3c');rect(14,-29,2,5,'#684d3c');rect(17,-24,1,1,dark);line(-14,-13,-22,-8,'#604734',3);for(const [i,dx] of [-11,-6,6,11].entries())line(dx,-8,dx+(i%2?gait:-gait),0,'#634936',3);rect(-9,-20,14,3,'#3d3935');line(8,-19,15,-21,'#58483b');
  if(!ok&&p>.52&&p<.76){rect(18,-15,6,4,'#ded1ad');rect(20,-17,3,2,'#e9e0cd');}
 }else{
  const h=17-14*lowered;rect(-22,-h,44,4,'#88503d');rect(-17,-h-3,34,4,'#9e4957');line(-29,-h+2,29,-h+2,metal,2);rect(-17,-h-7,4,4,'#d4ae66');rect(13,-h-7,4,4,'#d4ae66');
 }
 ctx.restore();
}
const floorEntranceProps=new Set(['bar_cart','stone','pallet','pony','static','tellies','steps','boxes','deckchair','scales','chair','ladder','bmx','litter','scooter','dog']);
// Costume overlays follow the rig's actual joints, including live match moves.
function paintBadgerHead(x,y,face=1){
 ellipse(x,y-1,10,9,'#33373d');ellipse(x-7,y-8,3,3,'#555961');ellipse(x+7,y-8,3,3,'#555961');
 ellipse(x,y,7,8,'#d8d8d2');poly([[x-7,y-7],[x-3,y-8],[x+2,y+5],[x-2,y+6]],'#363940');
 poly([[x+3,y-8],[x+7,y-7],[x+2,y+6],[x-2,y+5]],'#363940');rect(x-4,y-2,2,2,'#15191e');rect(x+2,y-2,2,2,'#15191e');
 ellipse(x+face*2,y+5,4,3,'#a7a8a7');ellipse(x+face*3,y+4,2,2,'#22252b');
}
function paintBadgerSuit(frame){
 const grey='#777c80',dark='#44494e';
 for(const arm of frame.arms){line(arm[0].x,arm[0].y,arm[1].x,arm[1].y,grey,8);line(arm[1].x,arm[1].y,arm[2].x,arm[2].y,dark,7);}
 for(const leg of frame.legs){line(leg[0].x,leg[0].y,leg[1].x,leg[1].y,grey,9);line(leg[1].x,leg[1].y,leg[2].x,leg[2].y,dark,8);}
 line(frame.hip.x,frame.hip.y,frame.shoulder.x,frame.shoulder.y,grey,15);
 line(frame.hip.x,frame.hip.y,frame.shoulder.x,frame.shoulder.y,'#bcbeba',7);
 paintBadgerHead(frame.head.x,frame.head.y,frame.r.face||1);
}
function paintLiveCostume(frame,side){
 const q=M?.entranceProps?.[side],s=M?.entranceScripts?.[side];
 if(q?.kind==='badger'&&(q.persist||s?.ok===false)&&M.t<120)paintBadgerSuit(frame);
}
const handheldKinds=new Set(['mic','phone','letter','notebook','deck','script','contract','intro_card','diagram','clipboard','flask','stickers','masks','flapjacks','watering']);
function handheldPhase(kind,ok,p){
 if(kind==='mic')return p<.20?'announcer':p<.27?'take':p<.53?'entrant':p<.60?'give':'announcer';
 if(kind==='phone')return !ok?'bucket':p<.83?'entrant':p<.93?'give':'ref';
 if(kind==='letter')return p<.80?'entrant':p<.88?'give':p<.92?'recipient':ok?'recipient':'bucket';
 if(kind==='contract'||kind==='intro_card')return p<.18?'entrant':p<.27?'give':'announcer';
 return 'entrant';
}
// Prepare contact constraints before painting either actor; the prop
// follows its current owner's actual hand, never a long interpolated flight.
function transferWindow(p,lo,hi){
 const u=Math.max(0,Math.min(1,(p-lo)/(hi-lo)));
 return {weight:Math.min(1,u*3,(1-u)*3),received:u>=.5};
}
function contactTransfer(a,b,p,lo,hi){
 const {weight,received}=transferWindow(p,lo,hi);
 if(weight>0)rig.presentationHandContact(a,b,weight);
 return (received?b:a)?.arms[1][2];
}
function prepareHandheldTransfers(poses,clock){
 const transfers=[];
 if(mode!=='entrance'||skipEntrance||!M||championship?.pre)return transfers;
 const clamp=p=>Math.max(0,Math.min(1,p));
 for(const side of ['f','w']){
  const q=M.entranceScripts?.[side],a=world[side],frame=poses.get(a);
  if(!frame||!q||!['letter','phone','mic','contract','intro_card'].includes(q.kind))continue;
  const k=q.kind,ok=q.ok!==false,other=side==='w'?'f':'w',p=clamp((clock-a.start)/Math.max(1,a.duration)),hand=()=>frame.arms[1][2];
  const item={kind:k,ok,p,side};
  if(k==='letter'){
   const active=world.w,meeting=active.visible?clamp((clock-active.start)/Math.max(1,active.duration)):0,receiver=poses.get(world[other]);
   const state=handheldPhase(k,ok,meeting);item.meeting=meeting;
   if(!receiver||state==='entrant')item.hand=hand();
   else if(state==='give')item.hand=contactTransfer(frame,receiver,meeting,.80,.88);
   else if(state==='recipient'){item.hand=receiver.arms[1][2];item.read=ok;}
   else{item.bucket=true;item.throwFrom=receiver.arms[1][2];}
  }else if(k==='phone'){
   const state=handheldPhase(k,ok,p),ref=poses.get(world.ref);
   if(state==='bucket')item.bucket=true;
   else if(!ref||state==='entrant')item.hand=hand();
   else if(state==='give')item.hand=contactTransfer(frame,ref,p,.83,.93);
   else item.hand=ref.arms[1][2];
  }else{
   if(p>=.75)continue;
   const state=handheldPhase(k,ok,p),[x,y]=point(524,95);
   const speaker=rig.presentationFrame(x,y,state==='announcer'?'propSpeak':'offer',-1,0,0,{gesture:p},.9);
   item.speaker=speaker;
   if(state==='entrant')item.hand=hand();
   else if(state==='take')item.hand=contactTransfer(speaker,frame,p,.20,.27);
   else if(state==='give')item.hand=contactTransfer(frame,speaker,p,k==='mic'?.53:.18,k==='mic'?.60:.27);
   else item.hand=speaker.arms[1][2];
   item.micOff=!ok&&k==='mic'&&state==='entrant';
  }
  transfers.push(item);
 }
 return transfers;
}
function paintHandheldTransfer(transfers){
 const bucket=point(199,285);
 for(const item of transfers){
  const {kind:k,ok,p,side,speaker}=item;
  if(speaker){
   rig.manager(speaker,{...managerLook(side),base:'#46505d',portraitHead:null},{shadow:false});
   if(item.micOff){const dest=speaker.arms[1][2];rect(dest.x-2,dest.y+4,4,2,'#ae4949');}
  }
  if(item.bucket){
   rect(bucket[0]-7,bucket[1]-9,14,10,'#785c42');ellipse(bucket[0],bucket[1]-9,7,3,'#c4ab84');
   if(k==='letter'&&item.meeting<.97&&item.throwFrom){const u=Math.max(0,Math.min(1,(item.meeting-.92)/.05)),h=item.throwFrom;entranceObject(k,h.x+(bucket[0]-h.x)*u,h.y+(bucket[1]-5-h.y)*u-Math.sin(u*Math.PI)*18,ok,p);}
   else entranceObject(k,bucket[0],bucket[1]-5,ok,p);
   if(k==='phone'&&p<.70)for(const d of [-8,8])line(bucket[0]+d,bucket[1]-14,bucket[0]+d*1.5,bucket[1]-20,'#f1d895');
  }else if(item.hand){
   const h=item.hand;entranceObject(k,h.x,h.y,ok,p);
   if(item.read){rect(h.x-6,h.y-11,12,8,'#e9e1cc');line(h.x-4,h.y-8,h.x+4,h.y-8,'#6d665e');}
  }
 }
}
function paintHandheldEntrance(a,frame,q,p){
 const k=q.kind,ok=(M.entranceScripts?.[a.side]?.ok??q.ok)!==false,h=frame.arms[1][2],l=frame.arms[0][2];
 if(['letter','phone','mic','contract','intro_card'].includes(k))return;
 if(k==='notebook'){
  if(p<.79){const x=(h.x+l.x)/2,y=(h.y+l.y)/2;rect(x-7,y-8,14,10,'#252c35');rect(x-6,y-7,6,8,'#e5dcc5');rect(x+1,y-7,5,8,'#e5dcc5');line(x,y-7,x,y+1,'#5d5950');label(ok?'NAME':'EGGS',x,y-2,'#3d3c39',5);}
 }else if(k==='script'){
  if(!ok||p<.26)entranceObject(k,h.x,h.y,ok,p);
  else if(p<.43){for(const v of [h,l])rect(v.x-3,v.y-6,6,8,'#e7dfc4');}
  else if(p<.63){for(let i=0;i<8;i++){const t=(p-.43)/.2;rect(h.x+(i-3.5)*t*8,h.y+(i%3-2)*t*7+t*t*12,3,3,'#e7dfc4');}}
 }else if(k==='deck'){
  if(p<.45||!ok&&p>.74)entranceObject(k,h.x,h.y,ok,p);
  if(p>=.43&&p<.74){const [x,y]=point(ok?188:Math.max(110,188-(p-.43)*230),235);const helper=rig.presentationFrame(x,y,ok?'offer':'run',1,0,0,{gesture:p},ok?.80:.6);rig.manager(helper,{...managerLook(a.side),base:'#74695e',portraitHead:null},{shadow:false});const hand=helper.arms[1][2];entranceObject(k,hand.x,hand.y,ok,p);if(ok&&p>.52){rect(hand.x-3,hand.y-9,7,10,'#e7dfc4');label('Q♥',hand.x,hand.y-3,'#a34749',5);}}
 }else if(k==='clipboard'){
  entranceObject(k,h.x,h.y,ok,p);
  if(p>.46){const [x,y]=point(221,210);line(x-8,y,x+13,y+6,'#242b33',2);rect(x-3,y-1,6,4,'#b3b2a9');if(!ok)label('11',h.x,h.y-3,'#a04747',5);}
 }else if(k==='flask'){
  if(p<.95){entranceObject(k,l.x,l.y,ok,p);if(p>.72){rect(h.x-3,h.y-5,6,6,ok?'#b5bfc3':'#c79c65');if(p>.72&&p<.80)line(l.x,l.y-4,h.x,h.y-5,'#a27d52');}}
 }else if(['stickers','masks','flapjacks','watering'].includes(k)){
  const remaining=k==='masks'&&!ok?p<.28:p<.86;
  if(remaining)entranceObject(k,h.x,h.y,ok,p);
  const count=k==='masks'&&!ok?(p>.28?6:0):Math.min(6,Math.floor(Math.max(0,p-.30)*13));
  for(let i=0;i<count;i++){const [x,y]=point(184,155+i*35);if(k==='watering'){for(let j=0;j<3;j++)ellipse(x+j*3,y-12-j*2,1,1,'#8ac6d8');}else entranceObject(k,x,y-12,ok,p);}
  if(k==='stickers'&&!ok&&p>.48&&p<.74)label('BELEIVE',h.x,h.y-9,'#e9dbbc',5);
 }else if(k==='diagram'&&!ok&&p>.23&&p<.58){
  const [x,y]=point(484,78);rect(x-20,y-46,40,23,'#dad9c8');rect(x-18,y-44,36,19,'#7a9bc2');rect(x-18,y-34,36,9,'#bca478');ellipse(x+8,y-39,4,4,'#f1ce71');label('TENERIFE',x,y-27,'#505252',5);
 }else entranceObject(k,h.x,h.y,ok,p);
}
const costumeKinds=new Set(['chain','badger','coat','brown_trunks','hi_vis']);
function paintCostumeEntrance(a,frame,q,p){
 const k=q.kind,ok=(M.entranceScripts?.[a.side]?.ok??q.ok)!==false,hand=frame.arms[1][2];
 const [x,y]=[frame.ground.x,frame.ground.y];
 if(k==='chain'){
  const snag=!ok&&p>.12&&p<.53,anchor=point(484,75,35);
  const end=snag?anchor:[hand.x-5,hand.y+14];
  for(let i=0;i<10;i++){const t=i/9,xx=hand.x+(end[0]-hand.x)*t,yy=hand.y+(end[1]-hand.y)*t+(snag?Math.sin(t*Math.PI)*2:Math.sin(t*Math.PI)*5);ellipse(xx,yy,i%2?2:1.5,i%2?1.5:2,'#c3c6c5');ellipse(xx,yy,.8,.8,'#515960');}
  if(snag){rect(anchor[0]-6,anchor[1]-2,12,3,'#9fa6ab');if(p>.30){const h=rig.presentationFrame(anchor[0]+15,y,'offer',-1,0,0,{gesture:p},.84);rig.manager(h,{...managerLook(a.side),base:'#687779',portraitHead:null},{shadow:false});}}
 }else if(k==='badger'){
  if(!ok||p<.60)paintBadgerSuit(frame);
  else if(p<.80)paintBadgerHead(hand.x,hand.y,frame.r.face||1);
  else {const [px,py]=point(250,245);paintBadgerHead(px-12,py-5);}
 }else if(k==='coat'){
  if(p>.92)return;
  const own=a.look?.base||'#6d587a',opp=world[otherSide(a.side)]?.look?.base||'#34598f';
  const left=p<.52?opp:own,right=p<.63?opp:ok?own:opp;
  const hip=frame.hip,sh=frame.shoulder;
  poly([[sh.x-7,sh.y-2],[sh.x,sh.y],[hip.x,hip.y+8],[hip.x-8,hip.y+8]],left);
  poly([[sh.x,sh.y],[sh.x+7,sh.y-2],[hip.x+8,hip.y+8],[hip.x,hip.y+8]],right);
  frame.arms.forEach((arm,i)=>{const c=i?right:left;line(arm[0].x,arm[0].y,arm[1].x,arm[1].y,c,7);line(arm[1].x,arm[1].y,arm[2].x,arm[2].y,c,6);line(arm[0].x,arm[0].y,arm[1].x,arm[1].y,'#c4c2bc',1);});
  for(const d of [-5,-2,2,5])line(sh.x+d,sh.y+2,hip.x+d,hip.y+6,'rgba(225,222,216,.38)',1);
  if(!ok&&p>.55&&p<.70)line(frame.arms[0][2].x,frame.arms[0][2].y,frame.arms[1][1].x,frame.arms[1][1].y,opp,5);
 }else if(k==='brown_trunks'){
  if(!ok&&p>.40&&p<.76){const hip=frame.hip;line(hip.x-5,hip.y-3,hip.x+5,hip.y-1,'#d3b692',2);line(hip.x+3,hip.y-2,hip.x+7,hip.y+1,'#d3b692',1);}
  if(ok&&p>.38&&p<.75){for(let i=0;i<3;i++){const [xx,yy]=point(186,215+i*37);const h=rig.presentationFrame(xx,yy,'salute',1,0,0,{gesture:p},.78);rig.manager(h,{...managerLook(a.side),base:'#746e66',portraitHead:null},{shadow:false});}}
 }else if(k==='hi_vis'){
  line(frame.hip.x,frame.hip.y,frame.shoulder.x,frame.shoulder.y,'#c8d83d',10);
  for(const t of [.26,.66]){const xx=frame.hip.x+(frame.shoulder.x-frame.hip.x)*t,yy=frame.hip.y+(frame.shoulder.y-frame.hip.y)*t;line(xx-5,yy,xx+5,yy,'#e3e6d9',2);}
  if(!ok&&p>.72&&p<.90){const [xx,yy]=point(302,388);rect(xx-6,yy-4,12,3,'#b8aa55');}
 }
}
const remainingKinds=new Set(['pencil','globe','scales','hod','flipchart','shirts','boxes','banner','bar_cart','deckchair','skip_rope','scorecards','spanner','measure','padlock','stone','cushion','notice','timer','bell_intro','foghorn','whistle','bell','flint','clock','static','foam','tellies','ice','inspection','chair','ladder','gavel','clapper','stopwatch','count_steps','bag','dog','pigeon','encore','handshakes']);
function paintRemainingEntrance(a,frame,q,p){
 const k=q.kind,ok=(M.entranceScripts?.[a.side]?.ok??q.ok)!==false,h=frame.arms[1][2],l=frame.arms[0][2],g=frame.ground;
 const at=(kind,x,y,z=0)=>{const v=point(x,y,z);entranceObject(kind,...v,ok,p);};
 const held=(kind=k)=>entranceObject(kind,h.x,h.y,ok,p);
 const helper=(x,y,pose,face=1,scale=.85)=>{
  const v=point(x,y),sk=rig.presentationFrame(...v,pose,face,0,0,{gesture:p,phase:p*30,weight:0},scale);
  rig.manager(sk,{...managerLook(a.side),base:'#696b70',portraitHead:null},{shadow:false});return sk.arms[1][2];
 };
 const [cx,cy]=point(484,95),[sx,sy]=point(302,388);
 const textSign=(x,y,words)=>{rect(x-12,y-9,24,10,'#eee2c6');label(words,x,y-2,'#33343b',5);};
 if(k==='pencil'){
  if(p<.79)held();
  else {entranceObject('pencil',sx-14,sy+4,ok,p);if(!ok&&p<.94){line(h.x,h.y,sx+5,sy-18,'#d4c096',1);textSign(sx-22,sy+3,'GAP');}}
  if(ok&&p>.4&&p<.6){const v=helper(184,210,'offer',1,.6);rect(v.x-2,v.y-3,4,4,'#e2dbcd');}
 }else if(k==='globe'||k==='hod'){
  const stop=k==='globe'?.63:.80,shoulder=frame.shoulder;
  if(p<stop)entranceObject(k,shoulder.x+7,shoulder.y-2,ok,p);
  else if(!ok&&k==='globe'&&p<.83){const v=helper(184,270,'offer',1,.6);entranceObject(k,v.x,v.y,false,p);rect(h.x-3,h.y-3,6,4,'#79a66b');}
  else if(!ok&&k==='hod'&&p<.96){const v=helper(265,388,'kneel',1);entranceObject(k,sx-10,sy+2,false,p);for(let i=0;i<3;i++)rect(v.x+i*5,v.y+3,4,3,'#aa715d');}
 }else if(k==='scales'){
  const [x,y]=point(250,245);entranceObject(k,x,y,ok,p);rect(x-6,y-6,12,4,'#333941');
  if(p>.47&&p<.75){const kg=a.look?.physique?.kg;label(ok?(Number.isFinite(kg)?String(Math.round(kg)):'KG'):p<.56?'0':'ERR',x,y-3,'#e1e5d5',5);}
 }else if(k==='flipchart'){
  const [x,y]=point(265,379);entranceObject(k,x,y,ok,p);
  if(p<.78)rect(x-10,y-14,20,12,'#65636c');else textSign(x,y-3,ok?'PLAN':'QUIZ 9');
 }else if(k==='shirts'){
  const v=helper(185,220,'offer',1);entranceObject(k,v.x,v.y,ok,p);if(p>.47&&p<.75){textSign(v.x,v.y-8,ok?String(M?.[a.side]?.short||'').slice(0,6):'OTHER');if(ok)rect(h.x-3,h.y-3,6,3,'#c7c99a');}
 }else if(k==='boxes'){
  if(p<.24)entranceObject(k,cx,cy+3,ok,p);
  else for(let i=0;i<9;i++){const t=Math.min(1,(p-.24)*4),x=cx+(i-4)*5*t,y=cy+5+(i%3)*4+t*4;rect(x-3,y-4,6,5,ok?'#ae895d':'#aa895c');if(!ok&&i%2===0){rect(x-2,y-5,4,6,'#b3c2ba');rect(x-1,y-3,2,3,'#dca456');}}
 }else if(k==='banner'){
  const u=helper(452,95,'raisehand',1),v=helper(516,95,'raisehand',-1);
  if(p<.26||!ok){rect(Math.min(u.x,v.x),Math.min(u.y,v.y)-4,Math.abs(u.x-v.x)+2,14,'#d3bd8b');label('GO!',cx,Math.min(u.y,v.y)+5,'#645369',7);}
  else if(p<.6){for(let i=0;i<12;i++){const t=(p-.26)/.34;rect(cx+(i-6)*6*t,cy-20+(i%4)*3+t*t*18,2,2,'#dcbf75');}}
 }else if(k==='bar_cart'){
  const v=p<.55?{x:g.x+10,y:g.y}: {x:point(250,245)[0]+10,y:point(250,245)[1]};
  ctx.save();ctx.translate(v.x,v.y);if(!ok&&p>.54&&p<.74)ctx.rotate((p-.54)*Math.PI*8);entranceObject(k,0,0,ok,p);ctx.restore();
  if(p>.50&&p<.75){const u=helper(184,245,'offer',1);rect(u.x-2,u.y-5,4,5,'#e8a65a');}
 }else if(k==='deckchair'){
  if(p<.48||!ok&&p<.87){entranceObject(k,g.x,g.y-2,ok,p);line(frame.hip.x-6,frame.hip.y,frame.hip.x+6,frame.hip.y,'#b69d79',2);
   if(!ok&&p>.35){helper(a.x-28,a.y,'propHeavy',1);helper(a.x+28,a.y,'propHeavy',-1);}}
 }else if(k==='skip_rope'){
  if(ok||p<.54)entranceObject(k,(h.x+l.x)/2,Math.max(h.y,l.y),ok,p);
  else if(p<.78)for(let i=0;i<11;i++){const [x,y]=point(188+i*5,245+i%4*7);rect(x,y,3,2,'#e8dcc2');}
 }else if(k==='scorecards'){
  for(let i=0;i<3;i++){const v=helper(183,318+i*28,'raisehand',1);if(p>.58)textSign(v.x,v.y,ok?['9','9','9.5'][i]:['6','7','BUS 42'][i]);}
 }else if(k==='spanner'||k==='measure'||k==='padlock'){
  if(k==='measure'&&p>.43){const next=p<.61?[690,151]:p<.74?[690,413]:p<.88?[280,413]:[280,151];const [x,y]=point(...next,7);line(h.x,h.y,x,y,'#dfb55b',1);}
  else held();
  if(!ok&&k==='spanner'&&p>.62){const u=point(280,413,21),v=point(690,413,21);line(...u,(u[0]+v[0])/2,(u[1]+v[1])/2+9,'#c6bbaf',2);line((u[0]+v[0])/2,(u[1]+v[1])/2+9,...v,'#c6bbaf',2);}
  if(!ok&&k==='padlock'&&p>.70){const v=helper(250,388,'offer',1);line(v.x-4,v.y-5,v.x+4,v.y+4,'#a4abb0',2);line(v.x+4,v.y-5,v.x-4,v.y+4,'#a4abb0',2);}
  if(!ok&&k==='measure'&&p>.72)helper(305,151,'separate',1);
 }else if(k==='stone'||k==='timer'){
  if(p<.78)entranceObject(k,(h.x+l.x)/2,(h.y+l.y)/2,ok,p);else at(k,280,388,5);
  if(!ok&&k==='stone'&&p>.8){rect(sx-21,sy-4,13,5,'#b56853');line(sx-20,sy-4,sx-7,sy-9,'#aab3b7',2);}
 }else if(k==='cushion'||k==='notice'){
  if(p<.84)held();else{const v=point(a.side==='w'?687:280,156,k==='notice'&&ok?18:5);entranceObject(k,...v,ok,p);}
 }else if(k==='clock'){
  at(k,516,95);if(p<.48){rect(h.x-2,h.y-5,4,6,'#e1d7bf');if(!ok&&p>.28)textSign(cx+14,cy-18,'JAM');}
 }else if(k==='static'||k==='foam'||k==='tellies'){
  at(k,516,95);if(k==='static'&&p>.24&&p<.56&&ok)for(let i=0;i<5;i++)line(frame.head.x+(i-2)*2,frame.head.y-5,frame.head.x+(i-2)*3,frame.head.y-13,'#beb6a0',1);
  if(k==='static'&&!ok&&p>.32&&p<.54)helper(540,95,'propTwist',-1);
  if(k==='foam'&&ok&&p>.2&&p<.56)for(let i=0;i<6;i++)ellipse(cx+15+Math.sin(i*2)*3,cy-5-i*4,4,3,'#eee9dd');
  if(k==='tellies'&&!ok&&p>.2&&p<.65){rect(cx+25,cy-7,7,5,'#467b59');rect(cx+28,cy-5,1,1,'#e9e5d5');}
 }else if(k==='ice'){
  at(k,484,95);if(p>.34&&p<.54){if(ok){for(let i=0;i<5;i++)rect(frame.head.x+(i-2)*3,frame.head.y+5+i%2*4,1,2,'#b8dce7');}else{const v=helper(520,95,'offer',-1);rect(v.x-2,v.y-7,4,9,'#c1c29e');}}
 }else if(k==='inspection'){
  if(p<.53){const v=helper(520,95,'offer',-1);if(!ok&&p>.3)rect(v.x-2,v.y-2,4,3,'#d6e5ce');}
 }else if(k==='chair'||k==='ladder'){
  if(k==='chair'&&p<.56)entranceObject(k,cx,cy,ok,p);
  if(k==='chair'&&!ok&&p>.42&&p<.65)helper(516,95,'offer',-1);
  if(k==='ladder'&&p>.39&&p<(ok?.78:.67)){at(k,250,245);}
  if(k==='ladder'&&!ok&&p>.64&&p<.85){const v=helper(215,245,'propCarry',1);entranceObject(k,v.x,v.y+8,ok,p);}
 }else if(k==='bell_intro'||k==='foghorn'||k==='bell'||k==='whistle'||k==='flint'||k==='gavel'||k==='clapper'){
  if(k==='bell_intro'&&p<.45){const v=helper(516,95,'propTwist',-1);entranceObject('bell',v.x,v.y,ok,p);if(!ok)textSign(v.x,v.y-10,'DING');}
  else if(k==='foghorn'&&p<.42){const v=helper(516,95,'propSpeak',-1);entranceObject('bugle',v.x,v.y,ok,p);if(ok)line(v.x-11,v.y-8,v.x-17,v.y-10,'#e1c57b');}
  else if(k==='flint'&&p<.55){held();if(!ok&&p>.42){const v=helper(452,95,'offer',1);rect(v.x-1,v.y-4,3,5,'#c99459');}}
  else if(k==='clapper'&&p<.49){const v=helper(516,95,'offer',-1);entranceObject(k,v.x,v.y,ok,p);if(!ok&&p>.28)line(v.x,v.y,h.x,h.y,'#c6ad8e',2);}
  else if(k==='gavel'&&!ok&&p>.32&&p<.56){rect(cx+20+(p-.32)*50,cy-18+(p-.32)*55,6,3,'#68452e');}
  else if(p<.66&&k!=='bell_intro'&&k!=='foghorn')held();
 }else if(k==='stopwatch'||k==='count_steps'){
  if(p<.92){const v=helper(184,245,'raisehand',1);const n=Math.round(p*(k==='count_steps'?38:/forty-two/.test(q.line||'')?42:41));textSign(v.x,v.y,ok?String(n):p>.55?'AGAIN':String(n+2));}
  if(!ok&&/conga/.test(q.line||'')&&p>.45&&p<.66)for(let i=0;i<4;i++)helper(200+i*45,245,'congaDance',1);
 }else if(k==='bag'){
  if(p<.78)entranceObject(k,frame.shoulder.x+6,frame.shoulder.y+2,ok,p);
  if(!ok&&p>.2&&p<.56){const v=helper(815,113,'offer',-1);textSign(v.x,v.y,'£6');}
 }else if(k==='dog'){
  const [x,y]=!ok&&p>.48?point(184,245):[g.x+12,g.y];if(!ok&&p>.48&&/rolls over/.test(q.line||'')){ctx.save();ctx.translate(x,y-4);ctx.rotate(Math.PI);entranceObject(k,0,0,ok,p);ctx.restore();}else entranceObject(k,x,y,ok,p);
 }else if(k==='pigeon'){
  if(p<.22)held();else if(p<.7){const t=(p-.22)/.48;entranceObject(k,cx+Math.sin(t*Math.PI*2)*38+t*(ok?100:48),cy-25-t*45,ok,p);}else if(!ok)entranceObject(k,290,15,false,p);
 }else if(k==='encore'){
  if(p>.24&&p<.56&&ok){for(let i=0;i<3;i++)helper(184,150+i*35,'clap',1);}
 }else if(k==='handshakes'){
  for(let i=0;i<4;i++)helper(183,180+i*48,'offer',1);
  if(!ok&&p>.72)helper(260,345,'point',-1);
 }
}
function paintEntranceExtras(a,frame,now){
 const prop=M?.entranceProps?.[a.side],script=M?.entranceScripts?.[a.side],q=prop||script;if(!q)return;
 const k=q.kind;if(transportKinds.has(k))return;const progress=Math.max(0,Math.min(1,(now-a.start)/Math.max(1,a.duration))),walking=mode==='entrance'&&!skipEntrance&&(a.walk||a.entranceTrack)&&progress<1;
 if(!walking)return;
 if(k==='crowd_entry'){
  const ok=q.ok!==false,cut=ok?.28:.64,hand=frame.arms[1][2];
  if(progress<cut){const colour='#536274';line(frame.hip.x,frame.hip.y,frame.shoulder.x,frame.shoulder.y,colour,14);for(const arm of frame.arms){line(arm[0].x,arm[0].y,arm[1].x,arm[1].y,colour,7);line(arm[1].x,arm[1].y,arm[2].x,arm[2].y,colour,6);}line(frame.shoulder.x,frame.shoulder.y,frame.hip.x,frame.hip.y,'#9aa4ae',1);if(!ok&&progress>.14){rect(hand.x-3,hand.y-5,6,8,'#e6dac2');label('F',hand.x,hand.y,'#3d424a',5);}}
  else if(progress<cut+.13){poly([[hand.x-6,hand.y-4],[hand.x+4,hand.y-6],[hand.x+7,hand.y+7],[hand.x-5,hand.y+6]],'#536274');}
  return;
 }
 if(['icecream','fire_doors','silent_walk','copy_walk'].includes(k))return;
 if(costumeKinds.has(k)){paintCostumeEntrance(a,frame,q,progress);return;}
 if(handheldKinds.has(k)){paintHandheldEntrance(a,frame,q,progress);return;}
 if(stagedGroups.has(k)&&a.entranceTrack){paintGroupEntrance(a,frame,q,progress);return;}
 if(remainingKinds.has(script?.kind||k)){paintRemainingEntrance(a,frame,script||q,progress);return;}
 const [x,y]=[frame.ground.x,frame.ground.y],hand=frame.arms[1][2];
 if(k==='fairy'){
  line(frame.hip.x,frame.hip.y,frame.shoulder.x,frame.shoulder.y,k==='hi_vis'?'#d3df50':k==='coat'?'#7c6d8a':'#344c59',9);
  if(k==='fairy'){
   const ok=(M.entranceScripts?.[a.side]?.ok??q.ok)!==false,glow=reducedMotion()?.8:ok?.78+.22*Math.sin(progress*Math.PI*12)**2:.65+.22*Math.sin(progress*Math.PI*2)**2;
   const bulb=(x,y)=>{ellipse(x,y,3,3,'rgba(76,201,227,'+(.22*glow)+')');rect(x-1,y-1,2,2,'#9de9f0');};
   for(const [i,arm] of frame.arms.entries())if(ok||i===1){
    line(arm[0].x,arm[0].y,arm[1].x,arm[1].y,'#344c59',6);line(arm[1].x,arm[1].y,arm[2].x,arm[2].y,'#344c59',5);
    for(let j=0;j<4;j++){const u=j/4,v=u<.5?arm[0]:arm[1],w=u<.5?arm[1]:arm[2],t=(u% .5)*2;bulb(v.x+(w.x-v.x)*t,v.y+(w.y-v.y)*t);}
   }
   if(ok)for(let j=0;j<4;j++){const t=j/4;for(const d of [-3,3])bulb(frame.shoulder.x+(frame.hip.x-frame.shoulder.x)*t+d,frame.shoulder.y+(frame.hip.y-frame.shoulder.y)*t);}
  }
 }else if(k==='umbrella')entranceObject(k,x,y-41,q.ok);
 else if(k==='pigeon')entranceObject(k,x+15+Math.sin(progress*8)*12,y-40,q.ok);
 else if(floorEntranceProps.has(k)){const ride=['scooter','bmx','pony','litter','pallet'].includes(k)&&progress<.8&&!(q.ok===false&&progress>.55);entranceObject(k,ride?x:x+18,y+1,q.ok,progress);}
 else if(k!=='carpet'&&k!=='inspection'&&k!=='double'&&k!=='children'&&k!=='trainees'&&k!=='pawns'&&k!=='choir'&&k!=='conga'&&k!=='witness')entranceObject(k,hand.x+3,hand.y,q.ok,progress);
 const count=entranceGroups[k]||0;
 for(let i=0;i<count;i++){
  // Reduced formations are legible at broadcast scale; no extra competitors.
  const dx=(i%2===0?-1:1)*(18+Math.floor(i/2)*9),dy=-9-Math.floor(i/2)*9;
  const pose=k==='trainees'&&progress>.7&&(q.ok!==false||i!==count-1)?'down':k==='children'?'kneel':'stand';
  const sk=rig.presentationFrame(x+dx,y+dy,pose,dx<0?1:-1,0,0,{phase:gaitPhase(a)+i*.8,weight:.65,gesture:progress},.83);
  const look=k==='double'?a.look:{...managerLook(a.side),base:k==='pawns'?'#e1ded2':k==='trainees'?'#5a6575':['#687486','#89675d','#756a80'][i%3],portraitHead:null};
  if(k==='double')rig.wrestler(sk,a.side,look,null);else rig.manager(sk,look);
  if(['jury','cards','stop_go','clay_belt','standard','hymn','bugle','crier','handbell','shirts','clapper','invoice'].includes(k)&&i<2){const h=sk.arms[1][2];entranceObject(k,h.x,h.y,q.ok,progress);}
  if(k==='pawns')ellipse(sk.head.x,sk.head.y-5,4,4,'#e1ded2');
 }
}
function stuntPresent(kind,failed=false){
 return ['w','f'].some(side=>{const q=M?.entranceScripts?.[side];return q?.kind===kind&&(!failed||q.ok===false);});
}
function refereeStaticHair(clock){
 if(!stuntPresent('static',true))return false;
 if(mode!=='entrance')return ['live','result','debrief','after','career-wait'].includes(mode);
 return ['w','f'].some(side=>{const q=M.entranceScripts?.[side],a=world[side];return q?.kind==='static'&&q.ok===false&&a.visible&&(skipEntrance||clock>=a.start+.54*a.duration);});
}
function sandTimerFraction(ok,mode,t,len){
 if(ok===false)return mode==='entrance'?0:1;
 if(['result','debrief','after','career-wait','complete'].includes(mode))return 1;
 return mode==='entrance'?0:Math.min(.98,Math.max(0,(t||0)/Math.max(1,len||1)));
}
function paintSandTimer(x,y,fraction){
 const f=Math.max(0,Math.min(1,fraction)),glass='#b8d5d5',gold='#d3ac51';
 rect(x-7,y-15,14,2,'#b7bec1');rect(x-7,y,14,2,'#b7bec1');
 poly([[x-5,y-13],[x+5,y-13],[x,y-7],[x+5,y],[x-5,y],[x,y-7]],glass);
 if(f<1){const top=(1-f)*5;poly([[x-top,y-8-top],[x+top,y-8-top],[x,y-7]],gold);}
 if(f>0){const h=5*Math.sqrt(f);poly([[x-4,y-1],[x+4,y-1],[x+4-h*.8,y-1-h],[x-4+h*.8,y-1-h]],gold);}
 if(f>0&&f<1)rect(x,y-7,1,4,gold);
}
function paintEntranceVenue(clock){
 if(!M)return;
 const a=mode==='entrance'&&litEntrant?world[litEntrant]:null,q=a&&M.entranceScripts?.[a.side],p=a?Math.max(0,Math.min(1,(clock-a.start)/Math.max(1,a.duration))):1;
 const vanSide=['w','f'].find(side=>M.entranceScripts?.[side]?.kind==='icecream'&&world[side].visible);
 if(vanSide&&mode==='entrance'&&!skipEntrance){
  const v=M.entranceScripts[vanSide],actor=world[vanSide],t=Math.max(0,Math.min(1,(clock-actor.start)/actor.duration));
  if(v.ok!==false||t<.86){
   const x=423+(v.ok===false?Math.max(0,t-.35)*125:0),y=46;
   rect(x-25,y-23,43,21,'#e9dfbb');poly([[x+18,y-23],[x+26,y-15],[x+26,y-2],[x+18,y-2]],'#d8d3b5');rect(x+19,y-18,6,7,'#7193a1');rect(x-21,y-19,31,11,'#454c58');rect(x-21,y-9,31,3,'#ca9d8a');label('ICES',x-5,y-11,'#eee2bd',7);rect(x-25,y-5,50,4,'#d39895');for(const d of [-16,16]){ellipse(x+d,y,5,5,'#20232c');ellipse(x+d,y,2,2,'#a7a8a7');}
   poly([[x-9,y-24],[x-5,y-34],[x-1,y-24]],'#b3895d');ellipse(x-5,y-34,5,4,'#f2e4ce');
   if(v.ok===false&&t>.38)for(let i=0;i<5;i++){const k=Math.max(0,t-.38-i*.035),xx=390+i*7+k*105,yy=63+i%2*12;const sk=rig.presentationFrame(xx,yy,'run',1,0,0,{phase:k*80,weight:1,gesture:t},.54);rig.manager(sk,{...managerLook(vanSide),base:['#637a90','#a56863','#897e62'][i%3],portraitHead:null},{shadow:false});}
  }
 }
 if(q?.kind==='crowd_entry'&&!skipEntrance&&q.ok===false&&p<.50){
  const [x,y]=point(99,180),spectator=rig.presentationFrame(x,y+2,'seatedCrowd',1,0,0,{gesture:p},.82);rig.manager(spectator,{...managerLook(a.side),base:'#716451',portraitHead:null},{shadow:false});
 }
 if(stuntPresent('foam',true)&&mode==='live'&&((stipVisual.score?.w||0)+(stipVisual.score?.f||0))>=1){
  const [x,y]=point(516,95);entranceObject('foam',x,y,true);for(let i=0;i<5;i++)ellipse(x+Math.sin(i*2)*2,y-8-i*3,3,2,'#e9e9db');
 }
}
function paintPersistentEntranceProps(){
 if(!M)return;
 for(const side of ['w','f']){
  const q=M.entranceProps?.[side];if(!q?.persist||q.kind==='badger'||(mode==='entrance'&&(!world[side].visible||world[side].walk||world[side].entranceTrack)))continue;
  if(q.kind==='pigeon'){entranceObject('pigeon',290,15,q.ok);continue;}
  const p=['stone','timer'].includes(q.kind)?point(280,388,5):q.kind==='flipchart'?point(265,379):side==='w'?point(265,379):point(710,311);
  if(q.kind==='timer')paintSandTimer(p[0],p[1],sandTimerFraction(M.entranceScripts?.[side]?.ok??q.ok,mode,M.t,M.len));
  else if(q.kind==='dog')entranceObject('dog',p[0]-12,p[1]+8,q.ok);
  else if(q.kind==='cushion'){const corner=side==='w'?point(687,156,5):point(280,156,5);ellipse(corner[0],corner[1],8,3,'#80536e');}
  else if(q.kind==='notice'){const corner=side==='w'?point(687,156,18):point(280,156,18);entranceObject('notice',corner[0],corner[1],q.ok);}
  else entranceObject(q.kind,p[0],p[1],M.entranceScripts?.[side]?.ok??q.ok);
 }
}
// Draw real belt art at logical TV scale with a readable pixel-art fallback.
function paintChampionship(x,y,raised=false){
 const b=championship;if(!b)return;
 const width=raised?29:23,height=raised?12:10;
 ctx.save();ctx.translate(Math.round(x),Math.round(y));
 rect(-width/2,-height/2+2,width,height-4,'#211b18');
 if(b.img.complete&&b.img.naturalWidth){
  const ratio=b.img.naturalWidth/b.img.naturalHeight,h=Math.min(height,width/ratio),w=Math.min(width,height*ratio);
  ctx.drawImage(b.img,-w/2,-h/2,w,h);
 }else{
  rect(-6,-height/2,12,height,'#c79a37');rect(-4,-height/2+1,8,height-2,'#f3d67b');
  rect(-2,-2,4,4,'#73501b');rect(-10,-2,3,4,'#d4b15c');rect(7,-2,3,4,'#d4b15c');
 }
 ctx.restore();
}
function beltAnchor(frame,side){
 if(!frame)return null;
 const a=world[side],h=frame.arms[1][2];
 return {x:h.x,y:h.y+(a.pose==='raisehand'?-4:3),raised:a.pose==='raisehand'};
}
function paintBeltTransfer(poses,clock){
 const b=championship;if(!b||!['take','give'].includes(b.stage))return;
 const side=b.stage==='take'?b.holder:b.recipient;
 const a=beltAnchor(poses.get(world[side]),side),r=beltAnchor(poses.get(world.ref),'ref');
 if(!a||!r)return;
 const ref=world.ref,k=Math.max(0,Math.min(1,(clock-ref.start)/ref.duration)),received=k>=.5;
 const h=b.stage==='take'?(received?r:a):(received?a:r);
 paintChampionship(h.x,h.y);
}
function paintActorBelt(a,frame){
 const b=championship;if(!b)return;
 const owns=b.stage==='entrant'&&a.side===b.holder||b.stage==='ref'&&a.side==='ref'||b.stage==='awarded'&&a.side===b.recipient;
 if(!owns)return;
 const h=beltAnchor(frame,a.side);if(h)paintChampionship(h.x,h.y,h.raised);
}
function actor(a,now,frame){
 if(!a.visible||!frame)return;
 if(a.teamSide){drawCorner(a,now,frame);return;}
 if(a.side==='ref'){rig.referee(frame,{shadow:false,staticHair:refereeStaticHair(now)});refWhistle(frame);paintActorBelt(a,frame);return;}
 if(a.spectator){
 rig.manager(frame,a.look,{shadow:false});const h=frame.head,hand=frame.arms[1][2];
 if(a.side==='crowd_heckler'&&a.pose!=='down'){rect(h.x-5,h.y-8,10,5,'#687caa');rect(h.x-2,h.y-11,4,4,'#d7d5d0');}
 if(a.side==='crowd_nan'){rect(h.x-5,h.y-8,10,3,'#d2d0cb');rect(h.x-5,h.y-5,2,6,'#d2d0cb');rect(h.x+3,h.y-5,2,6,'#d2d0cb');}
 if(a.prop==='sign'){const x=hand.x+(a.pose==='point'?-8:0),y=hand.y-5;rect(x-9,y-5,18,10,'#e8e1bd');label((M?.w?.short||'GO').slice(0,7),x,y+2,'#403a34',6);}
 if(a.prop==='phone'){rect(hand.x-3,hand.y-4,6,8,'#222934');rect(hand.x-2,hand.y-3,4,5,'#b8d5db');}
 if(a.security){rect(h.x+12,h.y+5,7,17,'#343c47');rect(h.x+13,h.y-1,5,6,'#c2a080');}
 return;
}
 const transport=transportState(a,now);if(transport)paintTransport(a,transport,now);
 const climbing=climbingState(a,now);if(climbing)paintClimbingAttachment(frame,climbing);
 paintMatchWrestler(frame,a.side,a.look,M?.[a.side]?.name||M?.[a.side]?.short||a.side,{talk:a.pose==='talk'||a.pose.startsWith('mic'),shadow:false});
 paintEntranceExtras(a,frame,now);if(mode==='live'||mode==='entrance'&&(!a.entranceTrack||skipEntrance))paintLiveCostume(frame,a.side);paintActorBelt(a,frame);
}
function updateActor(a,now){
 if(!a.visible)return;
 if(a.tandemTrack){const p=tandemFrame(a,now);a.x=p.x;a.y=p.y;return;}
 if(a.entranceTrack){scriptedEntranceFrame(a,now);return;}
 const k=Math.min(1,Math.max(0,(now-a.start)/a.duration)),e=k*k*(3-2*k);
 if(a.path&&a.distance>0){
  Object.assign(a,sampleWalkPath(a,k));
 }else{a.x=a.fromX+(a.tx-a.fromX)*e;a.y=a.fromY+(a.ty-a.fromY)*e;}
 if(a.leaving&&k>=1){a.visible=false;if(a.side==='w'||a.side==='f')sfx.departed(a.side);}
}
// Camera glints are cosmetic, local to one occupied seat, never a
// full-screen flash. Two-count escapes only, at most one every 1.5 s.
function updateNearFlash(clock){
 if(reducedMotion()||mode!=='live'){nearFlash=null;return;}
 const sig=refSignal,o=rigAnim?.officiating,candidates=[];
 if(sig?.kind==='countEscape'&&sig.counts.at(-1)===2)candidates.push({id:sig,at:sig.at+sig.span});
 else if(sig?.kind==='escape'&&sig.near)candidates.push({id:sig,at:sig.at});
 if(o?.escape&&o.counts>=2)candidates.push({id:rigAnim,at:rigStart+rig.cuePlaybackTime(rigAnim,o.end)*rigDuration});
 for(const q of candidates){
  if(clock<q.at||seenNearFlash.has(q.id))continue;
  seenNearFlash.add(q.id);
  if(clock-q.at>=180||q.at-lastNearFlash<1500)continue;
  const spot=crowdFlashPoint(audience,nearFlashIndex++);if(spot){nearFlash={at:q.at,spot};lastNearFlash=q.at;}
 }
 if(nearFlash&&clock-nearFlash.at>=180)nearFlash=null;
}
function clamp01(x){return Math.max(0,Math.min(1,x));}
function currentCrowdMood(clock){
 let pulse=crowdPulse;
 const speed=Number($('speed').value);
 if(mode==='live'&&rigAnim){
  const progress=Math.max(0,Math.min(1,(clock-rigStart)/rigDuration)),o=rigAnim.officiating;
  const consider=q=>{if(clock>=q.at&&clock-q.at<q.span&&(!pulse||q.at>=pulse.at||clock-pulse.at>=pulse.span))pulse=q;};
  const fin=rigAnim.finisherBeat;
  if(fin&&progress<rig.cuePlaybackTime(rigAnim,fin.impact))consider({kind:'tension',at:rigStart,span:Math.max(1,rig.cuePlaybackTime(rigAnim,fin.impact)*rigDuration),power:.88});
  if(fin?.submission&&progress>=rig.cuePlaybackTime(rigAnim,fin.anticipation))consider({kind:'tension',at:rigStart+rig.cuePlaybackTime(rigAnim,fin.anticipation)*rigDuration,span:rigDuration+800/speed,power:.9});
  if(o&&progress>=o.begin&&progress<=o.end)pulse={kind:'tension',at:clock,span:1,power:.86};
  else if(o?.escape&&progress>o.end)consider({kind:'cheer',at:rigStart+o.end*rigDuration,span:1250/speed,power:.9});
  else{
   const broadcast=rig.impactBroadcast(rigAnim,progress,reducedMotion()).crowd;
   if(broadcast)consider({...broadcast,at:rigStart+broadcast.at*rigDuration,span:broadcast.span/speed});
   for(const cue of rigAnim.impacts||[]){
    if(!cue.broadcast&&cue.power>=.36)consider({kind:'impact',at:rigStart+rig.cuePlaybackTime(rigAnim,cue.t)*rigDuration,span:(cue.power>.7?1150:800)/speed,power:cue.power});
   }
   if(rigAnim.crowdBig&&!(rigAnim.impacts||[]).length)consider({kind:'cheer',at:rigStart+.72*rigDuration,span:(rigAnim.signatureBeat?850:1250)/speed,power:rigAnim.signatureBeat?.60:.84});
  }
  if(refSignal&&(refSignal.kind==='count'||refSignal.kind==='countEscape')){
   const sig=refSignal,age=clock-sig.at,last=sig.counts.at(-1),finalAt=sig.at+sig.span*(sig.counts.length-1+.55)/sig.counts.length;
   if(last===3&&clock>=finalAt&&clock-finalAt<1450/speed)pulse={kind:'cheer',at:finalAt,span:1450/speed,power:.95};
   else if(sig.kind==='countEscape'&&age>=sig.span&&age-sig.span<1350/speed)pulse={kind:'cheer',at:sig.at+sig.span,span:1350/speed,power:.9};
   else if(age>=0&&age<sig.span)pulse={kind:'tension',at:clock,span:1,power:.83};
  }
 }
 return crowdMood(clock,crowdLevel,pulse,venueProfile(M));
}
function requestDraw(){if(!document.hidden&&drawRequest===null)drawRequest=requestAnimationFrame(draw);}
// Venue-specific show lighting. No change to match RNG or actor positions.
const showLightRigs={
 warehouse:{tint:'255,224,175',dim:.16,glow:.08,radius:67,beam:.025},
 club:{tint:'220,194,255',dim:.22,glow:.10,radius:61,beam:.055},
 ballroom:{tint:'255,238,201',dim:.19,glow:.09,radius:72,beam:.045},
 arena:{tint:'229,244,255',dim:.23,glow:.12,radius:79,beam:.055}
};
const lightClamp=(n)=>Math.max(0,Math.min(1,n));
const lightSmooth=n=>{const t=lightClamp(n);return t*t*(3-2*t);};
function showSpotlight(a,amount,camera,shake){
 if(!a?.visible||amount<=0)return;
 const profile=showLightRigs[venueProfile(M).kind]||showLightRigs.ballroom;
 const quality=.86+.22*lightClamp(Number(M?.p?.reach??57)/100);
 const [gx,gy]=point(a.x,a.y);
 const x=gx*camera.zoom+camera.x+shake[0],y=(gy-18-(a.entranceZ||0)*.55)*camera.zoom+camera.y+shake[1];
 const radius=profile.radius*camera.zoom,dim=profile.dim*amount*quality,glow=profile.glow*amount*quality;
 ctx.save();
 // Soft falloff outside the performer; never cut a hard-edged hole or
 // dim the wrestler's face. Screen-space coordinates follow the camera.
 ctx.translate(x,y);ctx.scale(1,.83);
 const shade=ctx.createRadialGradient(0,0,radius*.32,0,0,radius*1.62);
 shade.addColorStop(0,'rgba(8,12,23,0)');
 shade.addColorStop(.45,'rgba(8,12,23,'+(dim*.12)+')');
 shade.addColorStop(1,'rgba(8,12,23,'+dim+')');
 ctx.fillStyle=shade;ctx.fillRect(-x,-y/.83,W,H/.83);
 const pool=ctx.createRadialGradient(0,10,0,0,10,radius);
 pool.addColorStop(0,'rgba('+profile.tint+','+glow+')');
 pool.addColorStop(.5,'rgba('+profile.tint+','+(glow*.38)+')');
 pool.addColorStop(1,'rgba('+profile.tint+',0)');
 ctx.fillStyle=pool;ctx.fillRect(-radius,10-radius,2*radius,2*radius);
 ctx.restore();
 // A restrained suggestion of overhead light, not a solid opaque cone.
 if(!reducedMotion()){
  ctx.save();const sx=profile===showLightRigs.warehouse?240:x<240?128:352,sy=0;
  const beam=ctx.createLinearGradient(sx,sy,x,y+radius*.55);
  beam.addColorStop(0,'rgba('+profile.tint+','+(profile.beam*amount)+')');beam.addColorStop(1,'rgba('+profile.tint+',0)');
  ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(sx-3,sy);ctx.lineTo(x-radius*.52,y+radius*.55);ctx.lineTo(x+radius*.52,y+radius*.55);ctx.lineTo(sx+3,sy);ctx.closePath();ctx.fill();ctx.restore();
 }
}
function paintShowLighting(clock,camera,shake){
 // Explicit faults and special lighting scripts take priority over show
 // spotlights; no contradictory illumination during a blackout.
 if(arenaLighting!=='normal')return;
 if(mode==='entrance'&&!skipEntrance&&litEntrant){
  const a=world[litEntrant];if(!a?.visible)return;
  const q=M?.entranceScripts?.[litEntrant];
  if(q&&['blackout','blackout_torch','smoke','sunrise','stars','phone_torches','orange_torches','projector','fire_doors','beat_lights','silent_walk','crowd_entry'].includes(q.kind))return;
  const p=lightClamp((clock-a.start)/Math.max(1,a.duration));
  const amount=lightSmooth(p/.10)*(1-lightSmooth((p-.83)/.17));
  showSpotlight(a,amount,camera,shake);return;
 }
 if(mode==='result'||mode==='after'){
  // Never infer a winner from a draw or a planned result.
  const side=M?.graph?.outcome?.winner;
  if(side!=='w'&&side!=='f')return;
  const a=world[side];
  if(a?.visible&&!a.leaving&&['celebrate','raisehand','wave'].includes(a.pose)){
   const p=lightClamp((clock-a.start)/Math.max(1,a.duration));
   showSpotlight(a,.8*lightSmooth(p/.65),camera,shake);
  }
 }
}
// Screen-space lighting after the world and camera transform. No strobes.
function paintArenaLighting(clock,camera,shake){
 paintShowLighting(clock,camera,shake);
 const entrant=mode==='entrance'&&litEntrant?world[litEntrant]:null;
 const script=entrant&&M.entranceScripts?.[entrant.side];
 const a=entrant&&(entrant.entranceTrack||script?.kind==='blackout'&&arenaLighting==='blackout'||script?.kind==='smoke'&&['smoke','smoke_alarm'].includes(arenaLighting))?entrant:null;
 const q=a&&script,p=a?Math.max(0,Math.min(1,(clock-a.start)/a.duration)):0;
 if(q&&!skipEntrance){
  const k=q.kind,ok=q.ok;ctx.save();
  const dark=(alpha)=>{ctx.fillStyle='rgba(8,12,22,'+Math.max(0,Math.min(.97,alpha))+')';ctx.fillRect(0,0,W,H);};
  const glow=(x,y,r,c,alpha)=>{const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+c+','+alpha+')');g.addColorStop(1,'rgba('+c+',0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);};
  if(k==='blackout'){
   // Hold darkness until the reveal, not after the wrestler has reached the ring.
   const reveal=ok?.66:.47;
   dark(.96*lightSmooth(p/.12)*(1-lightSmooth((p-reveal)/.09)));
  }
  if(k==='blackout_torch'){
   dark(.45*lightSmooth((p-.10)/.16));
   if(p>.26){glow(60,144,45,'245,224,171',.25);glow(418,155,45,'245,224,171',.25);}
  }
  if(k==='smoke'){
   const strength=ok?lightSmooth(p/.15)*(1-lightSmooth((p-.54)/.32)):lightSmooth(p/.18)*(1-lightSmooth((p-.59)/.15));
   for(let i=0;i<12;i++){
    const x=240+(i%5-2)*20-Math.min(94,p*115),y=46+Math.floor(i/5)*17+p*42;
    glow(x+(reducedMotion()?0:Math.sin(i+p*5)*10),y,30+i%3*6,'209,219,224',strength*(ok?.36:.56));
   }
   if(!ok&&p>.23&&p<.65){
    rect(328,17,10,5,'#743f41');rect(330,18,6,3,'#d2746e');glow(333,20,18,'205,88,74',.28);
    rect(196,16,89,11,'#733d42');label('FIRE ALARM',240,24,'#f7e1ca',7);
   }
  }
  if(k==='sunrise'){
   const fade=ok?1-lightSmooth(p/.83):Math.max(1-lightSmooth((p-.15)/.13),lightSmooth((p-.33)/.13)*(1-lightSmooth((p-.94)/.06)));
   dark(.78*fade);
   if(ok)glow(240,62,175,'255,187,92',.30*lightSmooth(p/.75));
   else if(p>.47){rect(35,88,10,16,'#59758a');rect(37,90,6,5,'#d9dfc6');glow(40,99,34,'192,222,229',.40);}
  }
  if(['stars','phone_torches','orange_torches','projector','fire_doors','beat_lights'].includes(k)){
   dark(k==='beat_lights'?.22:.45);
   if(k==='projector'){
    const [x,y]=point(a.x,a.y);
    rect(225,8,25,12,'#626b78');rect(244,11,8,5,'#d9d9b9');
    const target=ok?[x,y-14]:[390,90];
    poly([[247,14],[target[0]-32,target[1]+16],[target[0]+32,target[1]+16]],'rgba(245,226,181,.26)');
    if(ok){for(let i=0;i<18;i++){const t=(i*.131+p*.4)%1,xx=247+(x-247)*t+(i%5-2)*6*t,yy=14+(y-14)*t;rect(xx,yy,1,1,'#e4dcca');}}
    else{
     rect(359,55,67,42,'#d2ccb2');rect(361,58,63,28,'#8da5ad');rect(361,80,63,11,'#6e716b');
     for(let i=0;i<6;i++)rect(363+i*10,84,5,3,'#ded9c7');
     const hx=367+Math.min(48,(p*.8%1)*80);ellipse(hx,78,7,5,'#625044');for(let j=0;j<4;j++)line(hx-5+j*3,75,hx-7+j*3,71,'#59473d');ellipse(hx+5,79,3,3,'#b9a080');rect(hx+6,78,1,1,'#332d2c');
     label('ROAD SAFETY',392,95,'#3b4248',5);
    }
   }else if(k==='fire_doors'){
    const [x,y]=point(a.x,a.y),count=ok?5:1;
    for(let i=0;i<count;i++){const yy=16+i*9;poly([[470,yy],[x-35,y+10+i*3],[x+35,y+10+i*3]],ok?'rgba(255,235,180,.12)':'rgba(255,235,180,.20)');rect(464,yy-1,4,3,'#f4e0ab');}
    if(!ok&&p>.28){rect(452,18,12,5,'#a34d46');label('ALARM',447,15,'#f0b4a0',6);}
   }else if(k==='beat_lights'){
    // Slow local sweeps only; no flashing or full-screen strobe.
    const t=reducedMotion()?.5:ok?p:Math.max(0,p-.24),centre=ok?70+340*t:410-280*t;
    glow(centre,70,135,ok?'108,140,220':'194,124,173',.33);
    if(ok)glow(480-centre,157,105,'220,143,94',.22);
   }else if(k==='stars'){
    for(let i=0;i<38;i++){
     const x=ok?24+(i*37)%430:357+(i*13)%55,y=ok?8+(i*17)%48:89+(i*11)%35;
     rect(x,y,i%5===0?2:1,i%5===0?2:1,'#eae1bd');
    }
   }else{
    const count=k==='orange_torches'&&!ok?Math.max(1,Math.ceil(28*(1-p))):ok?32:12;
    for(let i=0;i<count;i++){
     const x=(i%2?423:57)+(i%4)*4,y=70+(i%15)*11;
     rect(x,y,2,2,k==='orange_torches'?'#f0b66d':'#e8e9d9');
     glow(x,y,12,k==='orange_torches'?'242,174,92':'223,230,233',.18);
    }
   }
  }
  ctx.restore();
 }
 if(arenaLighting==='normal'||(q&&!skipEntrance&&((q.kind==='blackout'&&arenaLighting==='blackout')||(q.kind==='smoke'&&['smoke','smoke_alarm'].includes(arenaLighting)))))return;
 ctx.save();
 if(arenaLighting==='torch'){
  ctx.fillStyle='rgba(9,13,30,.69)';ctx.fillRect(0,0,W,H);
  const beam=(x,y,tx,ty,width)=>{
   const g=ctx.createLinearGradient(x,y,tx,ty);
   g.addColorStop(0,'rgba(255,226,154,.38)');g.addColorStop(1,'rgba(255,237,192,.09)');
   ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx-width,ty);ctx.lineTo(tx+width,ty);ctx.closePath();ctx.fill();
   ctx.fillStyle='#f4dfaa';ctx.fillRect(x-2,y-1,4,3);
  };
  beam(67,137,235,191,60);beam(413,139,245,191,60);beam(240,63,240,170,74);
  const pool=ctx.createRadialGradient(W*.5,H*.65,10,W*.5,H*.65,W*.34);
  pool.addColorStop(0,'rgba(255,228,162,.21)');pool.addColorStop(1,'rgba(255,228,162,0)');ctx.fillStyle=pool;ctx.fillRect(0,0,W,H);
 }else if(arenaLighting==='dim'||arenaLighting==='blackout'){
  ctx.fillStyle=arenaLighting==='dim'?'rgba(12,16,35,.38)':'rgba(8,12,25,.77)';ctx.fillRect(0,0,W,H);
 }else if(arenaLighting==='smoke'||arenaLighting==='smoke_alarm'){
  const motion=reducedMotion()?0:clock*.0003;
  for(let i=0;i<10;i++){
   const x=48+i*21+Math.sin(i*2+motion)*12,y=49+(i%4)*14;
   const fog=ctx.createRadialGradient(x,y,2,x,y,32);
   fog.addColorStop(0,arenaLighting==='smoke_alarm'?'rgba(190,198,207,.44)':'rgba(217,225,235,.37)');fog.addColorStop(1,'rgba(217,225,235,0)');
   ctx.fillStyle=fog;ctx.fillRect(x-32,y-32,64,64);
  }
 }
 ctx.restore();
}
// Gallery is drawn in the same projected arena as the ring. The front
// rail is layered over the climber, not over a wrestler on the floor.
function paintBalcony(clock,front){
 const s=rigAnim?.balcony;if(mode!=='live'||!s)return;
 const x=o=>485+s.flank*o,p=(o,y,z=0)=>point(x(o),y,z),h=s.height;
 const deck=[p(315,286,h),p(386,286,h),p(386,342,h),p(315,342,h)];
 if(!front){
  for(const [o,y] of [[320,288],[380,288],[320,340],[380,340]])line(...p(o,y,0),...p(o,y,h),'#444952',4);
  poly([deck[0],deck[3],p(315,342,h-7),p(315,286,h-7)],'#4d4e58');
  poly(deck,'#67646a');line(...deck[0],...deck[1],'#9b9490',2);line(...deck[1],...deck[2],'#989393',2);
  for(const o of [360,376])line(...p(o,303,0),...p(o,303,h),'#989da3',2);
  for(let z=4;z<h;z+=6)line(...p(360,303,z),...p(376,303,z),'#9ba2a6',1.5);
  line(...p(386,286,h+10),...p(386,342,h+10),'#b5b6b5',2);
  for(const y of [286,300,314,328,342])line(...p(386,y,h),...p(386,y,h+10),'#8d9296',2);
  return;
 }
 line(...p(315,286,h+10),...p(315,342,h+10),'#d2c9b9',2);
 line(...p(315,286,h+5),...p(315,342,h+5),'#777b80',1);
 for(const y of [286,300,314,328,342])line(...p(315,y,h),...p(315,y,h+10),'#8e9398',2);
}
function paintStipObjects(clock,resolved,front){
 const q=stipVisual.scene,progress=rigAnim?.desc?.clip==='stipulation'?rigProgress(clock):1;
 if(!front){
  for(const b of stipVisual.debris){if(q&&q.x===b.x&&q.y===b.y&&progress<.80)continue;const [x,y]=point(b.x,b.y);for(let i=0;i<7;i++){const dx=(i%3-1)*12,dy=Math.floor(i/3)*4;poly([[x+dx-6,y+dy],[x+dx+5,y+dy-3],[x+dx+8,y+dy+2],[x+dx-3,y+dy+5]],i%2?'#a07b54':'#694d39');}}
  if(!q)return;
  const [x,y]=point(q.x,q.y);
  if(q.kind.startsWith('table')&&progress>=.23&&progress<.80){line(x-16,y-14,x-16,y+3,'#68727e',2);line(x+16,y-14,x+16,y+3,'#68727e',2);poly([[x-20,y-17],[x+13,y-20],[x+21,y-12],[x-12,y-9]],'#a27b54');}
  if(q.kind.startsWith('bar')){rect(x-23,y-21,46,15,'#634c3a');rect(x-24,y-24,48,4,'#ac8967');for(let i=0;i<4;i++)rect(x-18+i*8,y-29,4,5,'#d9b47d');label('BAR',x,y-31,'#e7dfc4',7);}
  if(q.kind==='merch_finish'){rect(x-24,y-19,48,16,'#485567');for(let i=0;i<4;i++)rect(x-19+i*10,y-17,8,6,['#e8d4ab','#a86e57','#ded9d2','#627591'][i]);label('MERCH',x,y-23,'#e7dfc4',7);}
  return;
 }
 if(q?.kind.startsWith('chair')){
  if(q.kind==='chair_finish'&&progress>=.46){const [x,y]=point(q.x,q.y);poly([[x-12,y-2],[x+6,y-5],[x+14,y+2],[x-4,y+5]],'#9da7ad');line(x-12,y-2,x-4,y+5,'#343d48',2);}
  else if(resolved&&progress>.23&&progress<.80){const holder=q.kind==='chair_miss'||(q.kind==='chair_reverse'&&progress<.60)?'d':'a',hand=resolved[holder].arms[1][2];entranceObject('chair',hand.x,hand.y+4);}
  else if(progress>=.80){const [x,y]=point(q.x,q.y);entranceObject('chair',x+20,y+5);}
 }
}
function draw(now){
 drawRequest=null;if(document.hidden)return;
 const clock=paused?(rigPausedAt??now):now,mood=currentCrowdMood(clock);
 const graphFrame=mode==='live'&&rigAnim?rigFrameAt(clock):null,graphResolved=graphFrame?rig.resolveFrame(graphFrame,rigAnim.desc.clip):null;
 const fx=graphFrame?rig.impactFX(rigAnim,rigProgress(clock),reducedMotion()):[];updateNearFlash(clock);
 const cameraAmount=cameraStrength(clock);
 // Update actors and official once, before choosing the viewport. The same
 // official pose is then painted below; tracking must not advance twice.
 for(const a of Object.values(world))updateActor(a,clock);
 cornerRoutine(clock,graphResolved,mood);
 const official=graphResolved?officialView(clock,graphFrame,graphResolved):null;
 const floor=graphResolved?[graphResolved.a,graphResolved.d].some(s=>rig.arenaZone(s.r)==='floor'):[world.w,world.f].some(a=>a.visible&&(a.x<ring.l-8||a.x>ring.r+8||a.y>ring.b+4||a.y<ring.t));
 const wide=reviewing||!!world.wApron?.tandemTrack||!!world.fApron?.tandemTrack||mode!=='live'||!!rigAnim?.balcony||!!stipVisual.scene||$('cameraView').value==='wide'||reducedMotion()||arenaLighting==='torch'||floor||!!cornerAction||!!speech||Object.values(world).some(a=>a.spectator&&a.visible);
 let camera={zoom:1,x:0,y:0};
 if(!wide){
  const boxes=graphResolved?[broadcastBounds(graphResolved.a),broadcastBounds(graphResolved.d)]:[world.w,world.f].filter(a=>a.visible).map(a=>{const [x,y]=point(a.x,a.y);return {left:x-32,right:x+32,top:y-55,bottom:y+12};});
  const ref=official||(()=>{const [x,y]=point(world.ref.x,world.ref.y);return {x,y};})();
  boxes.push({left:ref.x-25,right:ref.x+25,top:ref.y-54,bottom:ref.y+12});
  // Update real coverage every frame, but reuse the look-ahead sample
  // within a short authored-time bucket. Freeze composition while paused;
  // the camera can still pull back/reframe if a manual step needs coverage.
  let focus=null;
  if(graphResolved&&!paused){
   const future=broadcastPrediction(broadcastFuture,rigAnim,rigProgress(clock),ahead=>{
    const frame=rig.at(rigAnim,rig.hitStopTime(rigAnim,ahead));
    return {a:rig.skeleton(frame.a),d:rig.skeleton(frame.d)};
   });
   focus=broadcastFocus(graphResolved,future);
  }
  camera=broadcastCamera(boxes,cameraAmount,broadcastView,paused?0:broadcastAt===null?16:clock-broadcastAt,W,H,focus);
 }
 broadcastView=camera;broadcastAt=clock;
 // Shake translates the whole scene; paint the exposed edge first.
 // The live canvas has a 2x backing store, while all rig/arena coordinates
 // remain logical 480x272. The transition inspector is unchanged.
 ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
 const shake=impactShake(clock);if(shake[0]||shake[1]){ctx.fillStyle='#080e1e';ctx.fillRect(0,0,W,H);}ctx.save();ctx.translate(shake[0]+camera.x,shake[1]+camera.y);ctx.scale(camera.zoom,camera.zoom);
 backdrop(clock,mood,softenEnvironment(rig.environmentFrame(rigAnim,graphFrame,graphResolved,graphFrame?rig.hitStopTime(rigAnim,rigProgress(clock)):0)));for(const side of ['w','f']){const a=world[side],q=climbingState(a,clock);if(q)paintClimbingScenery(a,q);}paintBalcony(clock,false);paintStipObjects(clock,graphResolved,false);rig.paintImpactFX(fx,'mat');if(nearFlash)drawCrowdFlash(ctx,rect,nearFlash.spot,clock-nearFlash.at,reducedMotion());
 // Audio follows the same timeline sampled by the entrance renderer.
 // The failed fire-door alarm carries into wrestling, including skipped
 // entrances/restored matches, but ceases at the closing bell.
 const soundSide=mode==='entrance'&&!skipEntrance?litEntrant:null,soundActor=soundSide&&world[soundSide],soundScript=soundSide&&M?.entranceScripts?.[soundSide];
 const soundProgress=soundActor?Math.max(0,Math.min(1,(clock-soundActor.start)/Math.max(1,soundActor.duration))):0;
 const alarm=['entrance','live'].includes(mode)&&['w','f'].some(side=>{const q=M?.entranceScripts?.[side],a=world[side];return q?.kind==='fire_doors'&&q.ok===false&&(mode==='live'||a.visible&&(skipEntrance||(clock-a.start)/Math.max(1,a.duration)>=.23));});
 sfx.tickEntranceEffects({side:soundSide,script:soundScript,progress:soundProgress,alarm,clock,speed:Number($('speed').value),playing:active&&!paused&&!waiting&&!document.hidden});
 if(graphFrame&&rigAnim.impacts?.some(c=>c.broadcast))sfx.tickImpactEffects(rigAnim,rigAnim.impacts.map(c=>({...c,raw:rig.cuePlaybackTime(rigAnim,c.t)})),rigProgress(clock),Number($('speed').value),active&&!paused&&!waiting&&!document.hidden&&!betaSeeking);
 // Sample at the same actor clock as the tag choreography, including muted,
 // paused or seeking frames so old impacts cannot play on resume.
 const tagSoundPlaying=active&&!paused&&!waiting&&!document.hidden&&!betaSeeking,tagSoundSpeed=Number($('speed').value);
 tickTagSound(sfx,tagSlap,tagSlap?.out,clock,tagSoundSpeed,tagSoundPlaying);
 tickTagSound(sfx,tagInterruption,tagInterruption?.attacker,clock,tagSoundSpeed,tagSoundPlaying);
 tickTagSound(sfx,tagActiveTandem,tagActiveTandem?.actors[0],clock,tagSoundSpeed,tagSoundPlaying);
 if(active&&!paused&&!waiting&&sfx.enabled)sfx.mixCrowd(crowdMix(audience,mood,clock),clock);
 const arr=Object.values(world).sort((a,b)=>a.y-b.y);
 const behind=a=>a.y<ring.t,inside=a=>a.y>=ring.t&&a.y<=ring.b+4&&a.x>=ring.l-8&&a.x<=ring.r+8;
 // Resolve each presentation pose once: handovers and gait state are shared
 // by the ground pass and the existing depth-sorted actor pass.
 const graphActive=mode==='live'&&rigAnim;
 const poses=new Map();
 for(const a of arr){if(!a.visible||(graphActive&&!a.teamSide&&!a.spectator))continue;const s=presentationPose(a,clock);poses.set(a,s);}
 if(tagSlap&&tagSlap.out.tandemTrack&&tagSlap.inn.tandemTrack){
  const {out,inn,refused}=tagSlap,p=(clock-out.start)/out.duration,w=tagSlapWeight(p,refused);
  if(w>0)rig.presentationHandContact(poses.get(out),poses.get(inn),w);
 }
 if(tagBarrier&&tagBarrier.victim.tandemTrack&&tagBarrier.blocker.tandemTrack){const {victim,blocker}=tagBarrier,p=(clock-blocker.start)/blocker.duration,w=tagBarrierWeight(p),a=poses.get(blocker),b=poses.get(victim);if(w>0&&a&&b)rig.presentationArmTarget(a,b.shoulder,w);}
 if(tagInterruption&&tagInterruption.attacker.tandemTrack&&tagInterruption.target.tandemTrack){const {attacker,target}=tagInterruption,p=(clock-attacker.start)/attacker.duration,w=tagInterruptionWeight(p),a=poses.get(attacker),b=poses.get(target);if(w>0&&a&&b)rig.presentationArmTarget(a,b.shoulder,w);}
 if(tagActiveTandem&&tagActiveTandem.actors.every(a=>a.tandemTrack)){
  const {move,actors}=tagActiveTandem,p=(clock-actors[0].start)/actors[0].duration,frames=actors.map(a=>poses.get(a));
  if(frames.every(Boolean)){applyTandemContacts(rig,move,frames,p);actors.forEach((a,i)=>poses.set(a,frames[i]));}
 }
 for(const [a,s] of poses)rig.paintContactShadow(s,a.look);
 const handheldTransfers=prepareHandheldTransfers(poses,clock);
 if(championship&&['take','give'].includes(championship.stage)){
  const side=championship.stage==='take'?championship.holder:championship.recipient,ref=world.ref,p=Math.max(0,Math.min(1,(clock-ref.start)/Math.max(1,ref.duration)));
  const a=poses.get(world[side]),b=poses.get(ref);rig.presentationHandContact(a,b,transferWindow(p,0,1).weight);
 }
 const officialPose=graphActive?rig.refereeSignalPose(official):null;
 if(graphActive){
  const lead=world[rigLead],foe=world[otherSide(rigLead)],a=graphResolved.a,d=graphResolved.d;
  lead.actorView=rig.actionHeadView(a,d.ground,lead.actorView);foe.actorView=rig.actionHeadView(d,a.ground,foe.actorView);
  a.r={...a.r,actorView:lead.actorView};d.r={...d.r,actorView:foe.actorView};
  rig.paintContactShadow(graphResolved.a,world[rigLead].look);rig.paintContactShadow(graphResolved.d,world[rigLead==='w'?'f':'w'].look);rig.paintContactShadow(officialPose);}
 const paintActor=a=>actor(a,clock,poses.get(a));
 if(!(mode==='live'&&rigAnim))for(const a of arr.filter(behind))paintActor(a);
 else for(const a of arr.filter(a=>(a.teamSide||a.spectator)&&behind(a)))paintActor(a);
 if(mode==='live'&&rigAnim){
 const frame=graphFrame,resolved=graphResolved,items=[{s:resolved.a,side:rigLead},{s:resolved.d,side:rigLead==='w'?'f':'w'}].sort((a,b)=>a.s.ground.y-b.s.ground.y);
 const ref=official,paint=q=>q.ref?drawOfficial(q.ref,officialPose):(paintMatchWrestler(q.s,q.side,world[q.side].look,M[q.side].name||M[q.side].short,{shadow:false}),paintLiveCostume(q.s,q.side));
 items.push({ref,s:{ground:{x:ref.x,y:ref.y}}});items.sort((a,b)=>a.s.ground.y-b.s.ground.y);
 const inRing=q=>q.ref?!q.ref.outside:rig.arenaZone(q.s.r)==='ring';
 for(const q of items.filter(inRing))paint(q);rig.paintImpactFX(fx,'ring');frontRopes();for(const q of items.filter(q=>!inRing(q)))paint(q);rig.paintImpactFX(fx,'outside');for(const a of arr.filter(a=>(a.teamSide||a.spectator)&&!behind(a)))paintActor(a);
 }else{for(const a of arr.filter(inside))paintActor(a);frontRopes();for(const a of arr.filter(a=>!behind(a)&&!inside(a)))paintActor(a);}
 paintBalcony(clock,true);
 paintStipObjects(clock,graphResolved,true);
 paintPersistentEntranceProps();
 paintEntranceVenue(clock);
 if(championship?.stage==='stored'){const p=point(752,269,5);paintChampionship(p[0],p[1]);}
 paintHandheldTransfer(handheldTransfers);
 paintBeltTransfer(poses,clock);
 if(speech&&world[speech.side]?.visible&&!world[speech.side].leaving){const a=world[speech.side],p=point(a.x,a.y);const x=Math.max(78,Math.min(298,p[0]-52)),y=Math.max(50,p[1]-59);rect(x,y,104,14,'#14223c');rect(x,y,104,1,'#f1ce76');label((speech.name||M[speech.side]?.short||world[speech.side].name||'Wrestler')+' SPEAKS',x+52,y+10,'#f1ce76',8);}
 ctx.restore();
 paintArenaLighting(clock,camera,shake);
 rig.paintCRT();
 if(stipVisual.score){rect(174,4,132,15,'#14223c');label('FALLS  '+stipVisual.score.w+' – '+stipVisual.score.f,240,15,'#f1ce76',9);}
 betaPublish();
 // Only redraw while something is actually animating. The scheduled
 // engine event, controls or visibility change will wake a static frame.
 const moving=Object.values(world).some(a=>a.visible&&(!graphFrame||a.teamSide||a.spectator)&&(clock<a.start+a.duration||a.handoff));
 const graphMoving=graphFrame&&clock<rigStart+rigDuration;
 const signalMoving=refSignal&&clock<refSignal.at+refSignal.span+(refSignal.escapeSpan||0);
 if(bellSignal&&clock-bellSignal.at>=950)bellSignal=null;
 if(active&&!paused&&!waiting&&(moving||graphMoving||signalMoving||bellSignal||nearFlash||cameraPulses.length>0||mood.wave>0||(graphFrame&&refTrack?.moving)||sfx.crowdActive||alarm&&sfx.enabled))requestDraw();
}
requestDraw();
};
})();
