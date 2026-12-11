(function(){'use strict';
const $=id=>document.getElementById(id);
// A fixed seating plan per show; attendance is a presentation estimate, not
// the engine's changing crowd enthusiasm or a simulated financial gate.
// The four fictional promotions have different building types and
// visible seating layouts; keep the ring and navigation geometry fixed.
const venueProfiles={
 dock:{short:'DOCKSIDE',venue:'SHED 9',kind:'warehouse',wall:'#30383e',trim:'#a89978',seat:'#30383a',rail:'#777b73',light:'#e3cba3',mark:'#59645e',post:['#565f63','#855248'],rope:['#c4baa3','#d6cfbf','#c4baa3'],crowd:.96},
 pulse:{short:'PULSE UNDERGROUND',venue:'THE PULSE',kind:'club',wall:'#272438',trim:'#ba8cdb',seat:'#30283d',rail:'#665b80',light:'#b5a5e9',mark:'#797295',post:['#7653a1','#a15f83'],rope:['#b599d9','#f0d9f4','#b599d9'],crowd:1.12},
 crown:{short:'NORTH CROWN',venue:'CROWN BALLROOM',kind:'ballroom',wall:'#3a3036',trim:'#c2a26d',seat:'#40333e',rail:'#a08c74',light:'#efd8ae',mark:'#908474',post:['#395c8e','#8d4145'],rope:['#d9c7a9','#f0e8d6','#d9c7a9'],crowd:1},
 union:{short:'GRAND UNION',venue:'GRAND UNION ARENA',kind:'arena',wall:'#243342',trim:'#a3c0d3',seat:'#293a50',rail:'#9aa9b7',light:'#d9e9f4',mark:'#607e8e',post:['#355d80','#a04b54'],rope:['#c4dbe8','#f0f3f4','#c4dbe8'],crowd:1.05}
};
function venueProfile(M){return venueProfiles[M?.p?.id]||venueProfiles.crown;}
function venueSeats(M){
 const kind=venueProfile(M).kind,out=[];
 const add=(x,y,priority,section)=>out.push({x,y,priority,section});
 const rows=kind==='warehouse'?2:kind==='arena'?4:3,dx=kind==='arena'?13:15;
 for(let row=0;row<rows;row++){
  const y=kind==='arena'?7+row*13:12+row*17;
  for(let x=9;x<182;x+=dx)add(x,y,2-row,'back');
  for(let x=299;x<=472;x+=dx)add(x,y,2-row,'back');
 }
 const columns=kind==='warehouse'?2:kind==='club'?3:4;
 for(let row=0;row<10;row++){
  for(let col=0;col<columns;col++){
   const x=48-col*14,y=66+row*17;
   add(x,y,(48-x)/16,'left');add(480-x,y,(48-x)/16,'right');
  }
 }
 for(let x=70;x<415;x+=14)add(x,260,-.8,'front');
 return out;
}
function spectatorRandom(seed,i){let v=(seed^Math.imul(i+1,0x9e3779b9))>>>0;v=Math.imul(v^(v>>>16),0x85ebca6b);return ((v^(v>>>13))>>>0)/4294967296;}
function seating(M){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),reach=clamp(Number(M?.p?.reach??57),0,100),
  popularity=clamp(((M?.w?.heat??50)+(M?.f?.heat??50))/2,0,100),
  feud=clamp(Number(M?.o?.feudHeat??0),0,100),slot=M?.o?.slot||'mid',seed=Number(M?.o?.seed||2718),seats=venueSeats(M);
 const rand=i=>spectatorRandom(seed,i);
 const occupancy=clamp(.10+.0065*reach+.0028*popularity+.0012*feud+({opener:-.04,mid:0,feature:.045,main:.075}[slot]||0)+(M?.o?.blowoff ? .025 : 0)+(rand(999)-.5)*.05,.16,1);
 const count=Math.round(seats.length*occupancy);
 const occupied=new Set(seats.map((s,i)=>({i,score:rand(i)*2+s.priority*.42})).sort((a,b)=>a.score-b.score||a.i-b.i).slice(0,count).map(s=>s.i));
 const people=seats.map((s,i)=>({shirt:Math.floor(rand(i+500)*16),build:Math.floor(rand(i+3500)*3),clothes:Math.floor(rand(i+3800)*6),skin:Math.floor(rand(i+800)*8),hair:Math.floor(rand(i+1100)*6),style:Math.floor(rand(i+1400)*7),temper:rand(i+1700),phase:rand(i+2000)*Math.PI*2,sign:rand(i+2300)<.045}));
 return {count,capacity:seats.length,occupied,seats,people,seed};
}
function crowdMood(now,level,pulse,profile){
 const heat=Math.max(0,Math.min(1,(Number(level)||0)/100)),age=pulse?now-pulse.at:Infinity;
 const wave=pulse&&age>=0&&age<pulse.span?Math.max(0,1-age/pulse.span)*pulse.power:0;
 return {heat,wave,kind:wave>0?pulse.kind:'idle',energy:Math.min(1,(heat*.55+wave*.68)*profile.crowd)};
}
function crowdPose(person,mood,now){
 const beat=now/160+person.phase,engaged=person.temper<mood.energy;
 if(mood.kind==='tension'&&mood.wave>.15&&person.temper<.82)return {pose:'lean',rise:1};
 if(mood.kind==='boo'&&engaged)return {pose:'boo',rise:Math.sin(beat)>0?1:0};
 if((mood.kind==='cheer'||mood.kind==='impact')&&engaged&&mood.wave>.12){
  return {pose:person.sign?'sign':person.style%3===0?'clap':'cheer',rise:2+Math.round(Math.sin(beat)*1.5)};
 }
 if(engaged&&mood.heat>.45)return {pose:'watch',rise:0};
 return {pose:'sit',rise:0};
}
// One crowd mood drives both spectator sprites and the crowd sound mix.
function crowdMix(audience,mood,now){
 let clapping=0,cheering=0,booing=0;
 for(const i of audience.occupied){
  const p=crowdPose(audience.people[i],mood,now).pose;
  if(p==='clap')clapping++;
  else if(p==='cheer'||p==='sign')cheering++;
  else if(p==='boo')booing++;
 }
 const clamp=v=>Math.max(0,Math.min(1,v)),size=clamp(audience.count/217),density=clamp((clapping+cheering)/217);
 // Fractional layer weights distinguish a handful of fans from a full
 // arena. Independent excerpt offsets and rates decorrelate the voices.

 const envelope=clamp(mood.wave/.55),units=6*Math.pow(density,.8),gain=(.045+.023*mood.heat+.015*mood.wave)*envelope;
 const layers=Array.from({length:6},(_,i)=>gain*clamp(units-i));
 const boo=.32*Math.sqrt(booing/217)*envelope;
 const ambient=.10*Math.sqrt(size);
 return {layers,ambient,boo,clapping,cheering,booing,density};
}
function crowdCue(l){
 const t=String(l?.text||'');
 if(l?.kind==='count'){
  if(/\bTHREE!|TAPS!/.test(t))return {kind:'cheer',power:.95,span:1450};
  if(/\bONE!|\bTWO!|cover|hooks? .*leg/i.test(t))return {kind:'tension',power:.83,span:1050};
 }
 if(/kick(?:s|ed)?[ -]?out|shoulder up|kicks? free|two and a half|crowd erupts|big pop|roof comes off/i.test(t))return {kind:'cheer',power:.9,span:1350};
 if(/smattering of jeers|scattered boos/i.test(t))return {kind:'boo',power:.24,span:950};
 if(/\b(?:boos?|booing|booed|jeers?|jeering)\b|hostile crowd/i.test(t))return {kind:'boo',power:.83,span:1250};
 if(/polite applause|small pop|smattering of applause|scattered claps/i.test(t))return {kind:'cheer',power:.24,span:950};
 if(/decent reaction|warm applause|crowd start clapping/i.test(t))return {kind:'cheer',power:.49,span:1150};
 if(/\b(?:claps?|cheers?|cheering)\b|applause|crowd (?:roars|explodes)/i.test(t)||l?.kind==='crowd'&&l.big)return {kind:'cheer',power:.75,span:1150};
 return null;
}
function venueArchitecture(M,p,draw){
 const {rect,line,poly,label}=draw,v=venueProfile(M);
 rect(0,0,480,55,v.wall);rect(0,55,480,217,p.floor);
 if(v.kind==='warehouse'){
  // Corrugated metal, steel supports and sodium strip lighting.
  for(let x=0;x<480;x+=12)line(x,0,x,55,'#252d32');
  for(const x of [3,174,306,475]){rect(x,0,5,58,'#1c252b');line(x+1,0,x+1,58,'#697275');}
  for(let y=70;y<272;y+=20)line(0,y,480,y,shadeVenue(p.floor,-7));
  for(const x of [64,348]){rect(x,0,63,3,'#211f20');rect(x+2,1,59,2,v.light);}
  rect(177,31,126,15,'#242a2c');
 }else if(v.kind==='club'){
  // Low black ceiling, LED uprights and purple floor wash.
  for(const x of [171,306]){rect(x,0,5,57,'#1a1929');for(let y=2;y<55;y+=6)rect(x+1,y,3,3,y%12===2?v.trim:'#537cba');}
  poly([[180,0],[199,0],[256,72],[161,72]],'#35334a');poly([[281,0],[300,0],[319,72],[224,72]],'#38334d');
  for(let y=67;y<272;y+=20)line(0,y,480,y,shadeVenue(p.floor,-5));
  rect(177,31,126,15,'#191627');line(177,31,303,31,v.trim);
 }else if(v.kind==='ballroom'){
  // Wood panelling and brass-trimmed proscenium.
  for(let x=0;x<480;x+=32){rect(x,0,30,54,'#41343a');rect(x+2,3,26,48,'#342b31');line(x+3,4,x+26,4,'#78654f');}
  for(let y=63;y<272;y+=12)line(0,y,480,y,shadeVenue(p.floor,-6));
  for(let x=0;x<480;x+=26)line(x,55,x,272,shadeVenue(p.floor,-4));
  rect(174,30,132,16,'#382a2b');line(174,30,306,30,v.trim,2);
 }else{
  // Broadcast truss, stepped grandstand and a lit entrance portal.
  rect(0,0,480,5,'#121d29');for(let x=0;x<480;x+=20){line(x,0,x+10,5,'#72869a');line(x+10,5,x+20,0,'#72869a');}
  for(const x of [56,130,338,412])rect(x,2,12,3,v.light);
  for(let y=64;y<272;y+=18)line(0,y,480,y,shadeVenue(p.floor,-5));
  rect(175,30,130,16,'#142737');line(175,30,305,30,v.trim,2);
 }
}
function shadeVenue(hex,d){const n=parseInt(hex.slice(1),16);return '#'+[n>>16,(n>>8)&255,n&255].map(v=>Math.max(0,Math.min(255,v+d)).toString(16).padStart(2,'0')).join('');}
function paintSpectator(x,y,person,mood,now,draw){
 const {rect,line,head}=draw,shirts=['#535767','#705251','#495a63','#756e5b','#4e5450','#67617a','#59677a','#886b55','#385a57','#795f79','#87724c','#6e7781','#834d47','#586f67','#927b8d','#465372'];
 const skin=person.portraitSkin||['#e0b997','#b98965','#8f654e','#6a4939','#4e332c','#c59a77','#a4775b','#efd1ae'][person.skin],shirt=shirts[person.shirt],hair=['#27262a','#694932','#b69b69','#3c2c28','#a4a0a0','#482b25'][person.hair],pose=crowdPose(person,mood,now);
 const width=person.build===2?6:person.build===0?4:5,detail=shadeVenue(shirt,28),shadow=shadeVenue(shirt,-20);
 y-=pose.rise;
 rect(x-6,y+3,12,11,'#141927');
 rect(x-width,y+2,width*2,8,shadow);rect(x-width+1,y+2,width*2-2,6,shirt);
 rect(x-width,y+3,1,5,detail);rect(x+width-1,y+3,1,5,shadow);
 rect(x-2,y+1,4,2,skin);
 if(person.clothes===1){line(x-3,y+2,x,y+5,detail);line(x+3,y+2,x,y+5,detail);}
 else if(person.clothes===2){rect(x-width+1,y+5,width*2-2,1,detail);rect(x-width+1,y+7,width*2-2,1,detail);}
 else if(person.clothes===3){rect(x-1,y+3,2,6,detail);rect(x-3,y+2,6,1,shadow);}
 else if(person.clothes===4){rect(x-2,y+4,4,2,detail);}
 else if(person.clothes===5){rect(x-3,y+2,6,2,detail);rect(x+1,y+4,2,3,detail);}
 if(person.head&&head){head(person.head,x-5,y-9,10,11);}
 else{
  rect(x-3,y-6,6,8,skin);rect(x-4,y-5,1,3,shadeVenue(skin,-18));rect(x+3,y-5,1,3,shadeVenue(skin,-18));
  rect(x-3,y-7,6,2,hair);rect(x-2,y-3,1,1,'#302c32');rect(x+1,y-3,1,1,'#302c32');rect(x-1,y,2,1,shadeVenue(skin,-25));
  if(person.style===1)rect(x-4,y-8,8,2,hair);
  if(person.style===2){rect(x-4,y-4,2,7,hair);rect(x+3,y-4,2,7,hair);}
  if(person.style===3)rect(x-3,y-3,6,1,'#302c32');
  if(person.style===4){rect(x-4,y-8,8,2,shirt);rect(x+2,y-6,4,1,shirt);}
  if(person.style===5)rect(x-2,y,4,1,hair);
 }
 if(pose.pose==='cheer'||pose.pose==='sign'){
  line(x-4,y+4,x-7,y-4,shirt,3);line(x+4,y+4,x+7,y-4,shirt,3);rect(x-8,y-5,2,3,skin);rect(x+6,y-5,2,3,skin);
  if(pose.pose==='sign'){rect(x-7,y-10,14,5,'#d8d0b5');rect(x-4,y-8,8,1,'#514b48');}
 }else if(pose.pose==='clap'){
  const spread=1+Math.round((Math.sin(now/125+person.phase)+1)*2);
  line(x-4,y+3,x-spread,y-1,shirt,2);line(x+4,y+3,x+spread,y-1,shirt,2);rect(x-spread-1,y-2,2,2,skin);rect(x+spread-1,y-2,2,2,skin);
 }else if(pose.pose==='boo'){line(x+4,y+3,x+7,y-3,shirt,3);rect(x+6,y-4,3,3,skin);}
 else if(pose.pose==='lean'){line(x-4,y+3,x-2,y+7,shirt,2);line(x+4,y+3,x+2,y+7,shirt,2);}
}
// Rendering-only deflection, with fixed endpoints and local damping.
function environmentShape(p,q,focus,amount,draw,color,width=1){
 const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy)||1;
 const points=[];for(let i=0;i<=14;i++){
  const t=i/14,bend=Math.sin(Math.PI*t)*Math.exp(-Math.pow((t-focus)/.23,2))*amount;
  points.push([p[0]+dx*t-dy/len*bend,p[1]+dy*t+dx/len*bend]);
 }
 for(let i=1;i<points.length;i++)draw(...points[i-1],...points[i],color,width);
}
function environmentPaint(env,kind,key,level,p,q,draw,color,width=1){
 const c=env?.[kind];if(!c||c.key!==key){draw(...p,...q,color,width);return;}
 const factor=kind==='rope'?(level===c.level?1:.26):1;
 environmentShape(p,q,c.focus,c.amount*factor,draw,color,width);
}
function softenEnvironment(env){
 if(!env||!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return env;
 const out={...env,steps:env.steps*.25};for(const k of ['rope','post','rail','mat'])if(env[k])out[k]={...env[k],amount:env[k].amount*.25,...(k==='mat'?{power:env[k].power*.25}:{})};return out;
}
// One tiny, softly fading camera glint from an occupied seat. No screen
// flash or repeated strobe; the caller enforces a real-time cooldown.
function crowdFlashPoint(audience,seed){
 const seats=[...audience.occupied].filter(i=>audience.seats[i].section!=='front');
 if(!seats.length)return null;
 const i=seats[Math.floor(spectatorRandom(audience.seed,seed)*seats.length)],s=audience.seats[i];
 return {x:s.x+3,y:s.y-4};
}
function drawCrowdFlash(ctx,rect,spot,age,reduced){
 if(reduced||!spot||age<0||age>=180)return;
 const p=age/180,alpha=.58*Math.sin(Math.PI*Math.min(1,p*2))*(1-p);
 if(alpha<=0)return;
 ctx.save();ctx.globalAlpha=alpha;rect(spot.x-2,spot.y,5,1,'#d4dce2');rect(spot.x,spot.y-2,1,5,'#d4dce2');rect(spot.x,spot.y,1,1,'#f0e6c8');ctx.restore();
}
// A presentation-only camera pulse: smooth in, hold briefly, smooth out.
function cameraEnvelope(t,start,peak,hold,end){
 if(![t,start,peak,hold,end].every(Number.isFinite)||t<=start||t>=end)return 0;
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 if(t<peak)return smooth((t-start)/Math.max(1e-6,peak-start));
 if(t<=hold)return 1;
 return smooth((end-t)/Math.max(1e-6,end-hold));
}
function pinCameraStrength(anim,progress){
 const o=anim?.officiating;
 if(!o?.escape||o.counts<2)return 0;
 const start=Math.max(0,o.begin-.08),end=1,peak=o.begin+(o.end-o.begin)*.65;
 return cameraEnvelope(progress,start,peak,Math.min(.9,o.end),end);
}
// The engine emits some named finishes as commentary, not a graph move.
// A camera cue may emphasize that narration, but must not invent a move.
function namedFinishCue(line,M){
 if(line?.kind!=='play'||!line.big)return false;
 const t=String(line.text||'').trim().toLowerCase();
 return [M?.w,M?.f].some(w=>{
  if(!w?.short||!w.finisher)return false;
  const prefix=String(w.short).toLowerCase()+' ',name=String(w.finisher).toLowerCase();
  if(!t.startsWith(prefix))return false;
  const action=t.slice(prefix.length),phrase=/^(?:hits|flies and hits|locks in) (?:the )?/.exec(action);
  if(!phrase)return false;
  const tail=action.slice(phrase[0].length);
  return tail.startsWith(name)&&(!tail[name.length]||/[\s!.,…]/.test(tail[name.length]));
 });
}
// Work in native pixel coordinates. Protect limbs, shadows and labels,
// leave room for the existing 2px impact shake, and never reveal an edge.
function cameraTransform(resolved,strength,W=480,H=272,reduced=false){
 const neutral={zoom:1,x:0,y:0};
 if(reduced||!resolved?.a||!resolved?.d||!Number.isFinite(strength)||strength<=0)return neutral;
 strength=Math.max(0,Math.min(1,strength));
 const boxes=[resolved.a,resolved.d].map(s=>{
  const pts=[s.hip,s.shoulder,s.head,...s.arms.flat(),...s.legs.flat(),s.ground];
  return {left:Math.min(s.ground.x-46,...pts.map(p=>p.x-8)),right:Math.max(s.ground.x+46,...pts.map(p=>p.x+8)),top:Math.min(...pts.map(p=>p.y-8)),bottom:Math.max(s.ground.y+17,...pts.map(p=>p.y+8))};
 });
 const left=Math.min(...boxes.map(q=>q.left)),right=Math.max(...boxes.map(q=>q.right)),top=Math.min(...boxes.map(q=>q.top)),bottom=Math.max(...boxes.map(q=>q.bottom));
 if(![left,right,top,bottom].every(Number.isFinite)||left<0||right>W||top<0||bottom>H)return neutral;
 // Near a boundary, gently reduce the requested zoom instead of cropping.
 const pad=5;
 const zoom=Math.min(1+.1*strength,(W-2*pad)/Math.max(1,right-left),(H-2*pad)/Math.max(1,bottom-top));
 if(zoom<=1+1e-6)return neutral;
 const axis=(low,high,extent)=>{
  const min=Math.max(extent*(1-zoom),pad-low*zoom),max=Math.min(0,extent-pad-high*zoom);
  if(min>max)return null;
  const aim=extent/2-(low+high)/2*zoom;
  return Math.max(min,Math.min(max,aim));
 };
 const x=axis(left,right,W),y=axis(top,bottom,H);
 return x===null||y===null?neutral:{zoom,x,y};
}
// Broadcast framing in native coordinates. The protected bounds include
// both performers and the official (including a count graphic). This is
// entirely a viewport transform; never resize the contact skeleton.
function broadcastBounds(s){
 const pts=[s.hip,s.shoulder,s.head,...s.arms.flat(),...s.legs.flat(),s.ground];
 return {left:Math.min(...pts.map(p=>p.x-16)),right:Math.max(...pts.map(p=>p.x+16)),top:Math.min(...pts.map(p=>p.y-16)),bottom:Math.max(s.ground.y+9,...pts.map(p=>p.y+16))};
}
// Framing look-ahead uses authored poses, not an extra contact solve.
 // Keep the actual resolved actors as hard constraints; the future
 // positions influence composition only and cannot crop today's action.
function broadcastFocus(resolved,future=null){
 if(!resolved?.a||!resolved?.d)return null;
 const center=q=>({x:(q.a.hip.x+q.d.hip.x)/2,y:(q.a.head.y+q.d.head.y+q.a.ground.y+q.d.ground.y)/4});
 const now=center(resolved),next=future?.a&&future?.d?center(future):now;
 if(![now.x,now.y,next.x,next.y].every(Number.isFinite))return null;
 const limit=(v,n)=>Math.max(-n,Math.min(n,v));
 return {x:now.x+limit((next.x-now.x)*.45,18),y:now.y+limit((next.y-now.y)*.45,12)};
}
// Cache the predictive skeleton sample in authored-time buckets, never
// the actual current framing bounds. Clip changes and seeks invalidate
// by identity/bucket, and fast playback skips directly to the right bucket.
function broadcastPrediction(cache,anim,progress,sample){
 if(!anim||!(anim.duration>0))return null;
 const ahead=Math.min(anim.duration,Math.max(0,progress*anim.duration)+120);
 const bucket=Math.min(anim.duration,Math.floor(ahead/60)*60);
 if(cache.anim!==anim||cache.bucket!==bucket){
  cache.anim=anim;cache.bucket=bucket;cache.future=sample(bucket/anim.duration);
 }
 return cache.future;
}
function broadcastCamera(boxes,pulse=0,previous=null,dt=16,W=480,H=272,focus=null){
 const wide={zoom:1,x:0,y:0};
 if(!Array.isArray(boxes)||!boxes.length)return wide;
 const left=Math.min(...boxes.map(b=>b.left)),right=Math.max(...boxes.map(b=>b.right)),top=Math.min(...boxes.map(b=>b.top)),bottom=Math.max(...boxes.map(b=>b.bottom));
 if(![left,right,top,bottom].every(Number.isFinite)||left<0||right>W||top<0||bottom>H)return wide;
 const pad=8,cap=Math.min(1.42+.12*Math.max(0,Math.min(1,pulse||0)),(W-2*pad)/Math.max(1,right-left),(H-2*pad)/Math.max(1,bottom-top));
 if(cap<=1)return wide;
 // Pull back immediately when coverage requires it, ease closer more
 // slowly to avoid breathing on successive short wrestling moves.
 const elapsed=Math.max(0,Math.min(100,dt)),alpha=1-Math.exp(-elapsed/180),zoomAlpha=1-Math.exp(-elapsed/300);
 const zoom=previous?Math.min(cap,previous.zoom+(cap-previous.zoom)*zoomAlpha):cap;
 const axis=(low,high,extent,anchor,prev)=>{
  const min=Math.max(extent*(1-zoom),pad-low*zoom),max=Math.min(0,extent-pad-high*zoom);
  if(min>max)return null;
  // Compose around the action while retaining some ring context.
  const aim=Math.max(min,Math.min(max,extent/2-anchor*zoom));
  return Math.max(min,Math.min(max,Number.isFinite(prev)?prev+(aim-prev)*alpha:aim));
 };
 const centerX=Number.isFinite(focus?.x)?W/2+(focus.x-W/2)*.65:W/2;
 const centerY=Number.isFinite(focus?.y)?142+(focus.y-142)*.55:142;
 const x=axis(left,right,W,centerX,previous?.x),y=axis(top,bottom,H,centerY,previous?.y);
 return x===null||y===null?wide:{zoom,x,y};
}
// One appearance resolver for ring performers. Age-cell identity is explicit;
// the older traits are fallbacks, not verified portrait likeness.
// Ring clothing below the shoulders is a design choice, not recoverable
// from bust artwork. Known character briefs and visible outfits take
// precedence; the remaining ring cuts follow their established style.
const RING_ATTIRE={
 rex:['trunks','#252a31','#b8bdc1'],mara:['tights','#841b78','#e48bbe'],lyra:['singlet','#812c9a','#24c8b6'],brick:['singlet','#782a3e','#d5a2a1'],
 dax:['tights','#28353c','#a59878'],red:['singlet','#862d36','#d3a18f'],imani:['singlet','#a01e35','#d5a63b'],aisha:['singlet','#252c39','#d12d39','gloves'],nikita:['tights','#26232d','#d82b45','wrap'],
 kofi:['singlet','#155d92','#ebbd32'],bao:['singlet','#39376e','#e5e5df','tape'],ivo:['singlet','#28375d','#bac4ca','wrap'],rina:['tights','#59418a','#e6dfd8'],theo:['trunks','#383a40','#9aa0aa'],gideon:['trunks','#23456b','#a4b4c7'],emmett:['trunks','#39376b','#c2c2cf'],
 jun:['tights','#327e7d','#f1eae0','tape'],tomasash:['trunks','#373944','#e6ddd1','leftTape'],kezia:['singlet','#52663d','#c2b68b'],marisol:['singlet','#248c91','#b6e7dd'],winnie:['singlet','#674994','#cfbfdc'],zane:['singlet','#49683e','#b1c3a3'],cleo:['singlet','#9e2e43','#c9c8ce'],liya:['tights','#25262d','#c9a34c'],nadia:['tights','#68418f','#e7bd70'],ash:['singlet','#24262d','#767b85'],iris:['tights','#4f4864','#794567','wrap']
};
const MANAGER_ATTIRE={
 iron:['open','#765034','#e4d4bb'],coastal:['blouse','#79383c','#e8d6b9'],northern:['tie','#353038','#8e3e3c'],eastbank:['open','#645038','#e6c9a1'],meridian:['roll','#66503f','#29262a'],redwood:['open','#594337','#ded2c1'],
 'player-manager-01':['tie','#81623e','#742e42'],'player-manager-04':['blouse','#882c40','#eee2d3'],'player-manager-05':['leather','#302938','#aab0b7'],'player-manager-13':['tie','#786137','#9c3b40'],
 'player-manager-02':['open','#38394f','#d2bda5','gold'],'player-manager-03':['vest','#45424b','#762d39','glasses'],
 'player-manager-06':['checkVest','#8b6941','#e8d9ba'],'player-manager-07':['blouse','#713448','#bf9d61','gold'],
 'player-manager-08':['tie','#686572','#34323c','glasses'],'player-manager-09':['mandarin','#545369','#bca370'],
 'player-manager-10':['scarf','#424586','#a06c8a','gold'],'player-manager-11':['shirt','#303039','#42424b'],
 'player-manager-12':['scarf','#505b42','#a95058','gold'],'player-manager-14':['leather','#956737','#642e45','gold'],
 'player-manager-15':['roll','#77707d','#752b42','chain'],'player-manager-16':['plaid','#593e38','#3b3c36']
};
// The academy has a finite authored cast; use its artwork brief rather
// than a random team colour. No career or simulation state is changed.
const ACADEMY_COLOURS=Object.freeze({
 'bottle green':'#28533d','forest green':'#31563b','dark green':'#274c39','dark olive':'#54573b','royal blue':'#3657a3','deep blue':'#253e70','sky blue':'#78a9d4','pale blue':'#a0c2d8','steel grey':'#666e7c','silver grey':'#a8acb5','pale grey':'#b9bec4','dark red':'#752e38','wine red':'#772b43','deep red':'#842d3e','deep plum':'#52324f','dark purple':'#49315f','dark brown':'#50382d','dark teal':'#2a6064','burnt orange':'#b65b31','pale pink':'#dfb5c1','pale gold':'#d4bd7e',
 maroon:'#792e45',cream:'#e3d5b8',mustard:'#bd9138',black:'#292830',chocolate:'#624334',ivory:'#ece2cd',burgundy:'#7a344a',plum:'#704363',tangerine:'#e17d35',white:'#e9e6df',red:'#ba3941',lime:'#92b94a',navy:'#303e64',rust:'#ad6041',oxblood:'#642e35',cobalt:'#3659a1',gold:'#c9a348',orange:'#d47737',slate:'#59677d',purple:'#7650a0',ochre:'#b48a42',saffron:'#d7a442',tan:'#b79a72',charcoal:'#42434b',yellow:'#d6ba46',moss:'#647348',grey:'#91949e',crimson:'#b1334e',silver:'#c2c6ce',coral:'#d37a73',pink:'#c7689a',olive:'#71744c',copper:'#b77648',cyan:'#45aebf',rose:'#bc6d83',green:'#477652',blue:'#5076a9',emerald:'#328367',teal:'#347c81',violet:'#7657a5',wine:'#713446',bronze:'#a7794b',turquoise:'#3c9f9f',aqua:'#5fbfc0',indigo:'#424579',scarlet:'#cb3a44',mint:'#8dbca4'
});
// Stable clothing details derive from the authored character description.
const GEAR_DETAILS={
 rex:['leather','lace','plain'],mara:['satin','stripe','panel'],lyra:['satin','stripe','panel'],brick:['matte','lace','plain'],
 dax:['leather','lace','panel'],red:['matte','lace','plain'],imani:['satin','stripe','panel'],aisha:['leather','stripe','panel'],
 nikita:['leather','buckle','panel'],kofi:['satin','stripe','panel'],bao:['matte','lace','plain'],ivo:['matte','lace','plain'],
 rina:['satin','stripe','panel'],jun:['satin','stripe','panel'],liya:['leather','buckle','panel'],ash:['leather','buckle','plain'],iris:['leather','lace','panel']
};
function gearDetails(id,brief=''){
 const chosen=GEAR_DETAILS[id],text=String(brief).toLowerCase();
 return {material:chosen?.[0]||(/leather|vinyl/.test(text)?'leather':/satin|silk|velvet|brocade/.test(text)?'satin':'matte'),boot:chosen?.[1]||(/stripe|panel|geometric/.test(text)?'stripe':'lace'),pad:chosen?.[2]||(/panel|piping|binding|stripe/.test(text)?'panel':'plain')};
}
function academyAttire(worker,covered){
 const person=window.OfficeAcademyRegister?.find(p=>p.id===worker.id);
 if(!person)return null;
 const brief=person.gear.toLowerCase().replace(/-/g,' ');
 const keys=Object.keys(ACADEMY_COLOURS).sort((a,b)=>b.length-a.length);
 const matches=brief.match(new RegExp('\\b(?:'+keys.join('|')+')\\b','g'))||[];
 const colors=[...new Set(matches.map(k=>ACADEMY_COLOURS[k]))];
 const cut=/singlet/.test(brief)?'singlet':/high neck|heavyweight|padded|compression|sleeveless rugby/.test(brief)?'singlet':covered?'twoPiece':/technical|spectacle/i.test(person.wrestling_style)?'tights':'trunks';
 const pattern=/diagonal|lightning|chevron/.test(brief)?'diagonal':/stripe|band|checker|geometric/.test(brief)?'stripe':/star|crescent|wing/.test(brief)?'motif':'seam';
 return {cut,base:colors[0]||null,trim:colors[1]||null,wrist:'band',pattern,details:gearDetails(worker.id,brief),authored:!!colors[0],source:'academy gear brief'};
}
function ringAttire(worker,look,covered){
 const academy=academyAttire(worker,covered);if(academy)return academy;
 const chosen=RING_ATTIRE[worker.id],brief=String(worker.appearance_brief||'').toLowerCase();
 const style=String(worker.style||'').toLowerCase(),cut=chosen?.[0]||(/singlet/.test(brief)?'singlet':/trunks/.test(brief)?(covered?'twoPiece':'trunks'):/tights/.test(brief)?'tights':/heavy|brawl|power/.test(style)?'singlet':/technical|spectacle|aerial/.test(style)?'tights':covered?'twoPiece':'trunks');
 return {cut,base:chosen?.[1]||null,trim:chosen?.[2]||null,wrist:chosen?.[3]||(/gloves/.test(brief)?'gloves':/left wrist/.test(brief)?'leftTape':/tape|wrap/.test(brief)?'tape':'band'),details:gearDetails(worker.id,brief),authored:!!chosen};
}
function applyPortraitCloth(look,cloth){
 if(!look||!cloth||!/^#[0-9a-f]{6}$/i.test(cloth.base||''))return false;
 // Curated ring colours differ intentionally from some entrance jackets.
 // Keep them; use sampled clothing for the remaining cast and managers
 // without an individually authored outfit.
 if(look.attire?.authored)return false;
 look.base=cloth.base;
 if(/^#[0-9a-f]{6}$/i.test(cloth.trim||''))look.trim=cloth.trim;
 look.clothSource='displayed portrait';
 return true;
}
// Visual body construction only: none of these dimensions changes a
// skeleton joint, reach calculation, match weight or simulation attribute.
const PHYSIQUE_OVERRIDES={
 rex:'power',brick:'stocky',red:'stocky',dax:'power',lyra:'lean',
 aisha:'power',bronte:'power',zane:'power',ash:'power',kofi:'athletic',
 nikita:'lean',mara:'athletic',imani:'athletic',bao:'athletic'
};
// [shoulder, waist, limbs, visual stature]. Artistic readings of the busts,
// not measured body dimensions. Managers are free of the match contact rig.
const MANAGER_SHAPES={
 iron:[1.12,1.04,1.06,1],coastal:[.99,.94,.94,.96],northern:[1.05,.94,.94,1.06],
 eastbank:[.98,.9,.92,1.01],meridian:[1.23,1.11,1.13,1.06],redwood:[1.01,.95,.96,1],
 'player-manager-01':[1.02,.94,.94,1.04],'player-manager-02':[1.02,.96,.95,.99],
 'player-manager-03':[1.08,1.02,1.02,1.01],'player-manager-04':[1.17,1.33,1.15,.93],
 'player-manager-05':[.91,.86,.88,1.01],'player-manager-06':[1.27,1.38,1.23,.99],
 'player-manager-07':[.98,.9,.93,1.03],'player-manager-08':[.88,.86,.86,1.05],
 'player-manager-09':[1.28,1.16,1.15,1.08],'player-manager-10':[1.03,1.01,.98,.98],
 'player-manager-11':[1.03,.89,.94,1.07],'player-manager-12':[1.04,1.05,1.01,.97],
 'player-manager-13':[1.18,1.27,1.14,.94],'player-manager-14':[.96,.88,.92,1.01],
 'player-manager-15':[1.05,.93,.96,1.07],'player-manager-16':[1.01,.92,.95,1.02]
};
function wrestlerPhysique(worker,profile,covered=false){
 const bounded=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 const raw=Number(profile?.kg??worker?.profile?.kg),kg=Number.isFinite(raw)&&raw>0?raw:85;
 const mass=bounded(Math.sqrt(kg/85),.78,1.42);
 const hint=[profile?.trait,worker?.style,worker?.appearance_brief].filter(Boolean).join(' ').toLowerCase();
 const type=PHYSIQUE_OVERRIDES[worker?.id]||(/stocky|thickset|barrel.chested/.test(hint)?'stocky':/broad frame|broad shoulder|broad muscular|powerful build|powerhouse|heavyweight|power gear/.test(hint)?'power':/wiry|lean build|slender|petite/.test(hint)?'lean':kg>=135||/street brawler/.test(hint)?'stocky':/aerial|daredevil|spectacle/.test(hint)&&kg<95?'lean':'athletic');
 const proportions={power:[1.18,.93,1.12,1.08],stocky:[1.08,1.14,1.1,1.12],lean:[.91,.86,.88,.92],athletic:[1.04,.95,1,1]}[type];
 // Painted widths in logical canvas pixels. Preserve a readable taper
 // even in the smallest class and prevent huge limbs obscuring contacts.
 // Height is presentation data only. Where no measured height exists,
 // use a restrained build estimate, not a fabricated roster statistic.
 const height=Number(profile?.heightCm??worker?.heightCm??worker?.profile?.heightCm);
 const stature=bounded(Number.isFinite(height)&&height>=140&&height<=230?height/180:1+(mass-1)*.18+(type==='stocky'?-.025:type==='lean'?.015:0),.90,1.12);
 return {type,kg,stature,shoulder:bounded(13*mass*proportions[0],9,20),waist:bounded(10*mass*proportions[1],7,17),
  hip:bounded((covered?11:10.5)*mass*proportions[1],8,17),arm:bounded(4*mass*proportions[2],3,6.1),
  leg:bounded(5*mass*proportions[3],3.6,7.5),neck:bounded(4.5*mass*(type==='power'?1.12:1),3.5,6.3),
  headWidth:bounded(16*(.91+mass*.09),15,17),headHeight:bounded(18*(type==='lean'?.95:type==='stocky'?1.02:1),17,19)};
}
// Managers retain their original painter-owned vertical scale. Wrestlers
// (including seconds) instead use stature-aware skeletal IK.
function presentationStature(actor){return actor.manager?undefined:actor.look?.physique?.stature;}
function managerPhysique(key){
 const [shoulder,waist,limbs,stature]=MANAGER_SHAPES[key]||[1,1,1,1];
 return {shoulder:11*shoulder,waist:10*waist,hip:9.5*waist,arm:4*limbs,leg:5*limbs,stature};
}
// The portrait system owns age thresholds and career age lookup. The
// lab's optional preview band changes presentation only, never career age.
function ringAge(actor,state,preview='actual'){
 const portraits=window.OfficePortraits;
 const band=['young','middle','old'].includes(preview)?preview:portraits?.ageBand?.(actor,state)||'middle';
 const id=actor.key.startsWith('wrestler:')?actor.key.slice(9):actor.key;
 return {band,portrait:portraits?.portraitFrame?.(id,band)||null};
}
// Subtle paint-only changes preserve each individual's underlying build.
// Age is not a fitness or ability penalty; match weight and joints stay fixed.
function agePhysique(p,band,manager=false){
 const factors=band==='old'?[.97,1.06,1.04,.97,.98,.98]:band==='middle'?[1,1.025,1.015,1,1,1]:[1,1,1,1,1,1];
 const [shoulder,waist,hip,arm,leg,stature]=factors;
 const limit=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const out={...p,shoulder:limit(p.shoulder*shoulder,8,20),waist:limit(p.waist*waist,7,17),hip:limit(p.hip*hip,8,17),arm:limit(p.arm*arm,3,6.1),leg:limit(p.leg*leg,3.6,7.5)};
 if(manager)out.stature=p.stature*stature;
 return out;
}
function ageFallbackHair(hex,band){
 if(!/^#[0-9a-f]{6}$/i.test(hex||'')||band==='young')return hex;
 // Only procedural fallback hair is affected; actual portrait pixels are
 // never recoloured. Retain the original colour even in the older band.
 const amount=band==='old'?.38:.12,grey=[174,170,167];
 const values=[1,3,5].map((k,i)=>Math.round(parseInt(hex.slice(k,k+2),16)*(1-amount)+grey[i]*amount));
 return '#'+values.map(v=>v.toString(16).padStart(2,'0')).join('');
}
// Hair silhouettes checked against the displayed middle-age portraits,
// not the original randomly generated portrait-studio fallback. Explicit
// player appearance settings still take precedence. The swatch is only a
// fallback: the actual age portrait supplies the colour when reliable.
const RING_PORTRAIT_HAIR={
 lyra:['long','#161925'],
 juno:['long','#302634'],sol:['waves','#302833'],dee:['crop','#29232d'],kit:['spikes','#a84f27'],
 dax:['waves','#b7823e'],val:['long','#292331'],cal:['buzz','#814b35'],
 imani:['curly','#272432'],otis:['waves','#74412e'],kira:['long','#29347c'],
 ezra:['swept','#9a6943'],red:['buzz','#ac5a33'],roxy:['ponytail','#8c431d'],
 silas:['long','#30272e'],night:['long','#372c40'],rev:['swept','#77706c'],
 malik:['buzz','#302629'],dean:['waves','#332a32'],nova:['swept','#d1a45c'],
 ace:['ponytail','#6b4d37'],magnus:['long','#49343c'],tori:['long','#e0bb83']
};
function ringPortraitHair(worker){
 const verified=RING_PORTRAIT_HAIR[worker.id];
 if(verified)return {style:verified[0],color:verified[1]};
 // Academy register is the authored artwork brief for the rookie portraits.
 // Only use unambiguous length/shape clues; "long face" is not hair.
 const face=window.OfficeAcademyRegister?.find(x=>x.id===worker.id)?.face?.toLowerCase()||'';
 if(/ponytail|shoulder-length.*tied|mid-length hair tied back/.test(face))return {style:'ponytail'};
 if(/shoulder-length.*waves/.test(face))return {style:'waves'};
 if(/low braids/.test(face))return {style:'braids'};
 if(/high bun|high knots|space buns/.test(face))return {style:'topknot'};
 if(/\b(?:afro|buzzed|crew cut)\b/.test(face))return {style:/afro/.test(face)?'afro':'buzz'};
 if(/\b(?:short|cropped|close|tight)\b[^,]{0,26}\b(?:curls|coils|curly|ringlets)\b/.test(face))return {style:'curly'};
 return null;
}
// Presentation identity, derived from the existing roster rather than
// new gameplay attributes. A stable ID variation distinguishes workers
// within the same style. No random changes on a render or a save reload.
function wrestlerMotion(worker,band='middle'){
 const style=String(worker?.style||'').toLowerCase();
 const presets={brawl:[1.02,.88,1.12,7,1.08],technical:[.91,.92,.84,10,.78],spectacle:[1.10,1.18,1.18,-5,1.20],story:[.98,1.02,1.02,1,1]};
 const [stride,lift,swing,guard,energy]=presets[style]||presets.story;
 const stat=(key)=>Number.isFinite(worker?.[key])?Math.max(0,Math.min(100,worker[key])):50;
 let hash=0;for(const c of String(worker?.id||''))hash=(Math.imul(hash,31)+c.charCodeAt(0))>>>0;
 const variation=worker?.id?((hash%101)/100-.5):0;
 const age=band==='old'?.90:band==='young'?1.04:1;
 const composure=(stat('ring')+stat('psych'))/200,flair=stat('ego')/100;
 return {stride:Math.max(.85,Math.min(1.14,stride*age+variation*.055)),
  lift:lift*age,swing:swing*(.88+flair*.24)*age,
  guard:guard+(composure-.5)*6,energy:energy*age*(1.12-composure*.24),
  bias:variation*5,phase:(hash%360)*Math.PI/180};
}
function motionStride(running,motion){return (running?28:19)*(motion?.stride||1);}
function wrestlerLook(worker,side,state=null,engine=window.OfficeMatch,preview='actual'){
 const portraits=window.OfficePortraits,model={...worker,key:'wrestler:'+worker.id,type:'wrestler'};
 let look=null;try{look=portraits?.getLook(model);}catch(_){}
 const get=(key,fallback)=>portraits?.OPTIONS?.[key]?.find(([id])=>id===look?.[key])?.[1]||fallback;
 let profile=worker.profile||window.OfficeData?.PROFILES?.[worker.id];try{if(!profile)profile=engine?.scout(worker,worker,'story',0)?.you;}catch(_){}
 const hairIdentity=ringPortraitHair(worker);
 const {portrait,band}=ringAge(model,state,preview),authoredHair=!!worker.appearance?.hairColor||!!portraits?.curatedLooks?.[worker.id]||['mara','rex','lyra','brick'].includes(worker.id),covered=(worker.division||window.OfficeData?.divisionOf?.(worker.id))==='women',attire=ringAttire(worker,look,covered),physique=agePhysique(wrestlerPhysique(worker,profile,covered),band);
 return {id:worker.id,physique,motion:wrestlerMotion(worker,band),attire,trim:attire.trim,base:attire.base||get('gearColor',side==='w'?'#b89955':'#82505c'),skin:get('complexion','#c99273'),hair:ageFallbackHair(worker.appearance?.hairColor?get('hairColor','#3c2b29'):hairIdentity?.color||(authoredHair||!portrait?get('hairColor','#3c2b29'):'#40332d'),band),hairStyle:worker.appearance?.hair?look?.hair||'crop':hairIdentity?.style||(authoredHair||!portrait?look?.hair||'crop':'crop'),authoredHair,explicitHairColor:!!worker.appearance?.hairColor,verifiedHairColor:!!hairIdentity?.color||authoredHair,authoredHairStyle:!!worker.appearance?.hair||!!hairIdentity?.style||authoredHair,authoredMask:!!worker.appearance?.headwear||!!portraits?.curatedLooks?.[worker.id]||['mara','rex','lyra','brick'].includes(worker.id),beard:look?.beard,mask:(authoredHair||!portrait||!!worker.appearance?.headwear)&&look?.headwear==='mask',presentation:look?.presentation,covered,build:Math.max(.78,Math.min(1.42,Math.sqrt(physique.kg/85))),face:look?.face,gearStyle:look?.gear,headwear:look?.headwear,accessory:look?.accessory,scars:look?.scars,portraitPath:portrait?.fileUrl||null,ageBand:band,skinSource:'appearance palette'};
}
// The manager's portrait identity is the same key used by the roster UI.
function managerLook(side,identity={},teamId=null,state=null,preview='actual'){
 const portraits=window.OfficePortraits,n=Number.isInteger(identity.portrait)&&identity.portrait>=0&&identity.portrait<16?identity.portrait:0;
 const key=side==='w'?'player-manager-'+String(n+1).padStart(2,'0'):teamId?'manager:'+teamId:null;
 const {portrait,band}=key?ringAge({key},state,preview):{portrait:null,band:'middle'},chosen=MANAGER_ATTIRE[side==='w'?key:teamId];
 return {physique:agePhysique(managerPhysique(side==='w'?key:teamId),band,true),attire:{cut:chosen?.[0]||'open',accessory:chosen?.[3]||null,authored:!!chosen},trim:chosen?.[2]||null,skin:'#c59a77',base:chosen?.[1]||(side==='w'?'#4b5968':'#59454c'),hair:ageFallbackHair('#40332d',band),hairStyle:'crop',build:.92,covered:true,portraitKey:key,portraitPath:portrait?.fileUrl||null,ageBand:band,skinSource:'appearance palette'};
}
window.OfficeRingLabShared=Object.freeze({wrestlerLook,managerLook,wrestlerPhysique,wrestlerMotion,motionStride,managerPhysique,presentationStature,ringAge,agePhysique,academyAttire,applyPortraitCloth,cameraEnvelope,pinCameraStrength,namedFinishCue,cameraTransform,broadcastBounds,broadcastFocus,broadcastPrediction,broadcastCamera,crowdFlashPoint,drawCrowdFlash,softenEnvironment,venueProfile,venueSeats,spectatorRandom,seating,crowdMood,crowdPose,crowdMix,crowdCue,venueArchitecture,shadeVenue,paintSpectator,environmentShape,environmentPaint});
window.OfficeRingLabRender=function boot(live,fail,auditOnly=false){
const E=window.OfficeMatch,G=E.GRAPH,A=G.A,nodes=Object.values(A),canvas=$('arena'),ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
let M={p:{id:'crown',name:'North Crown',reach:57},crowd:55},audience=seating(M);
const W=480,H=272;
const palettes={dock:{mat:'#a9b3b0',matHi:'#c2c9c2',skirt:'#37444a',rope:'#d7d3c1',curtain:'#68443f',floor:'#35383b'},pulse:{mat:'#aaaec6',matHi:'#c1c5d9',skirt:'#503e75',rope:'#ded7ed',curtain:'#4d3767',floor:'#282e3d'},crown:{mat:'#b8b4a4',matHi:'#d2ccba',skirt:'#243f67',rope:'#e8e1ce',curtain:'#6d2939',floor:'#363b46'},union:{mat:'#aabcc4',matHi:'#c8d7d9',skirt:'#263c57',rope:'#e8edf1',curtain:'#334e70',floor:'#303747'}};
function pal(){return palettes[M?.p?.id]||palettes.crown;}
function rect(x,y,w,h,fill){ctx.fillStyle=fill;ctx.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));}
function poly(points,c){ctx.fillStyle=c;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(Math.round(x),Math.round(y)):ctx.moveTo(Math.round(x),Math.round(y)));ctx.closePath();ctx.fill();}
function line(x1,y1,x2,y2,c,width=1){ctx.strokeStyle=c;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(Math.round(x1)+.5,Math.round(y1)+.5);ctx.lineTo(Math.round(x2)+.5,Math.round(y2)+.5);ctx.stroke();}
function ellipse(x,y,rx,ry,c){ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(Math.round(x),Math.round(y),rx,ry,0,0,Math.PI*2);ctx.fill();}
function label(s,x,y,c='#e4e9f1',size=9,align='center'){ctx.font='bold '+size+'px monospace';ctx.textAlign=align;ctx.fillStyle=c;ctx.fillText(s,Math.round(x),Math.round(y));}
function proj(x,y){const dx=x-485,abs=Math.abs(dx),sx=Math.sign(dx)*(Math.min(abs,205)*.63+Math.max(0,abs-205)*.33);return [240+sx*(.85+y*.00055),11+y*.45];}
function point(x,y,z=0){const p=proj(x,y);return [p[0],p[1]-z];}
function worldLine(x1,y1,x2,y2,c,width=1,z=0){const a=point(x1,y1,z),b=point(x2,y2,z);line(...a,...b,c,width);}
function faceRect(x1,y1,x2,y2,c,z=0){poly([point(x1,y1,z),point(x2,y1,z),point(x2,y2,z),point(x1,y2,z)],c);}
function shade(hex,d){const n=parseInt(hex.slice(1),16);return '#'+[n>>16,(n>>8)&255,n&255].map(v=>Math.max(0,Math.min(255,v+d)).toString(16).padStart(2,'0')).join('');}
function crowdPerson(x,y,i,now,mood){paintSpectator(x,y,audience.people[i],mood,now,{rect,line});}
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
 // Venue-specific seating retains the reach/heat/feud/slot attendance formula.
 audience.seats.forEach(({x,y},i)=>{
  rect(x-6,y+3,12,11,'#171c26');
  if(audience.occupied.has(i))crowdPerson(x,y,i,now,mood);
  else{rect(x-5,y-2,10,8,v.seat);rect(x-4,y-3,8,2,shade(v.seat,23));rect(x-4,y+6,8,2,'#1b222c');}
 });
 // Safety barrier: rail, uprights, lower rail.
 for(const x of [181,798]){const key=x===181?'left':'right';environmentPaint(environmentVisual,'rail',key,0,point(x,135),point(x,480),line,'#161d29',4);environmentPaint(environmentVisual,'rail',key,0,point(x,135,3),point(x,480,3),line,v.rail,2);for(let y=140;y<480;y+=40){const t=point(x,y);rect(t[0]-1,t[1]-5,3,7,'#6e7781');}}
 worldLine(181,480,798,480,'#161d29',4);worldLine(181,480,798,480,v.rail,2,3);
 for(let x=195;x<800;x+=38){const t=point(x,480);rect(t[0]-1,t[1]-5,3,7,'#6e7781');}
 // Commentary desk and timekeeper, on opposite sides of the ring.
 faceRect(203,219,262,319,'#131c2d');faceRect(204,219,258,311,'#625a50',4);
 let desk=point(232,260,5);rect(desk[0]-12,desk[1]-12,10,8,'#222b37');rect(desk[0]+2,desk[1]+4,10,8,'#252d36');label('COMMS',desk[0],desk[1]+20,'#e1cda6',7);
 faceRect(707,232,768,284,'#181c28');faceRect(708,233,768,278,'#514b45',3);const bell=point(738,253,4);rect(bell[0]-4,bell[1]-2,8,4,'#d0a85e');rect(bell[0]-2,bell[1]-5,4,4,'#ead399');
 paintArenaAmbient(M);
 // Elevated platform and shaded apron.
 faceRect(266,141,704,438,'#141b27');
 const tl=point(280,151),tr=point(690,151),br=point(690,413),bl=point(280,413);
 poly([tl,tr,[tr[0],tr[1]+13],[tl[0],tl[1]+13]],shade(p.skirt,-14));
 poly([tr,br,[br[0],br[1]+15],[tr[0],tr[1]+13]],shade(p.skirt,-20));
 poly([bl,br,[br[0],br[1]+16],[bl[0],bl[1]+16]],p.skirt);
 faceRect(280,151,690,413,p.mat);faceRect(289,160,681,404,p.matHi);
 paintMatLighting(M);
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
 paintRingShadows();
 // Steps actually align with the existing engine's entrance route.
 for(let z=0;z<3;z++){const bump=environmentVisual?.steps||0;faceRect(248+z*8+bump,390,279+bump,428-z*8,['#65707e','#89949b','#acb4b6'][z],z*3);}
 // Back and side ropes. Front ropes are layered over the athletes.
 for(let z=5;z<=21;z+=8){const rope=v.rope[(z-5)/8];environmentPaint(environmentVisual,'rope','back',z,point(280,151,z-1),point(690,151,z-1),line,'#574c46',2);environmentPaint(environmentVisual,'rope','back',z,point(280,151,z),point(690,151,z),line,rope);environmentPaint(environmentVisual,'rope','left',z,point(280,151,z),point(280,413,z),line,rope);environmentPaint(environmentVisual,'rope','right',z,point(690,151,z),point(690,413,z),line,rope);}
 for(const x of [280,690])post(x,151);
}
function post(x,y){const p=point(x,y),c=venueProfile(M).post[x===280?0:1];rect(p[0]-3,p[1]-25,6,28,'#171c26');rect(p[0]-2,p[1]-25,4,26,c);rect(p[0]-1,p[1]-25,1,26,shade(c,35));for(let z=5;z<=21;z+=8){const e=environmentVisual?.post,key=(x===280?'left':'right')+'-'+(y===151?'back':'front'),offset=e?.key===key?e.amount*(x===280?1:-1):0;rect(p[0]-4+offset,p[1]-z-2,8,4,'#191e29');rect(p[0]-3+offset,p[1]-z-2,6,3,shade(c,15));}}
function frontRopes(){const v=venueProfile(M);for(let z=5;z<=21;z+=8){environmentPaint(environmentVisual,'rope','front',z,point(280,413,z-1),point(690,413,z-1),line,'#514b48',2);environmentPaint(environmentVisual,'rope','front',z,point(280,413,z),point(690,413,z),line,v.rope[(z-5)/8]);}post(280,413);post(690,413);}

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t);
const title=n=>n.name||n.id.replaceAll('_',' ').replace(/^./,s=>s.toUpperCase());
const other=s=>s==='w'?'f':'w';
const sides=['w','f'];
// All angles are degrees relative to vertical; independent shoulder/elbow,
// hip/knee rotations. Root is pelvis. z is height above mat.
const P={
 thighKick:[-12,-45,-45,50,55,-12,18,55,-8],
 backRake:[50,-48,-35,85,-10,-60,105,60,-100],
 backKnee:[22,-105,40,95,-45,-42,80,95,-90],

 ribKick:[-16,-55,-25,40,45,-12,12,78,8],
 sideKick:[-20,-38,-50,45,55,-12,18,91,-2],
 enzuigiri:[-52,-100,-20,55,40,-50,80,112,-10],
 axeHigh:[-16,-48,-25,45,40,-10,14,166,-10],
 axeDown:[14,-45,-45,45,45,-10,15,78,-8],
 runKnee:[-8,-50,-30,50,30,-25,40,105,-100],
 lariatArm:[12,-45,-45,102,0,-20,32,22,-30],
 headDive:[-72,-65,-15,65,15,-68,36,-80,45],
 mountedFist:[45,-25,-65,83,0,-60,110,60,-110],
 fistFall:[52,-25,-35,92,5,-45,75,42,-65],
 guard:[0,-55,-70,55,70,-12,18,12,-18],
 neutral:[0,-17,-10,17,10,-8,8,8,-8],
 grab:[8,-70,-45,70,45,-18,22,18,-22],
 wrist:[8,-83,-15,60,50,-10,10,10,-10],
 headlock:[18,-95,75,40,65,-22,25,18,-20],
 waist:[12,-78,-25,78,25,-17,22,17,-22],
 crouch:[25,-35,-65,35,65,-42,74,42,-74],
 punch:[9,-40,-55,95,3,-18,20,28,-26],
 chop:[12,-35,-60,110,5,-22,28,26,-25],
 elbow:[18,-45,-50,110,-105,-18,25,22,-27],
 kick:[-23,-45,40,55,40,-8,8,94,-4],
 doublekick:[-18,-35,-35,35,35,82,4,94,-5],
 knee:[-13,-48,-42,48,42,-16,18,93,-115],
 headbutt:[42,-40,-60,40,60,-18,25,20,-25],
 shoulderBlock:[24,-38,-65,22,90,-24,30,24,-22],
 run:[18,-55,-50,35,65,-46,70,35,-65],
 lift:[-12,-155,-5,155,5,-28,35,28,-35],
 overhead:[-8,-172,-5,172,5,-12,12,12,-12],
 carry:[-12,-125,-40,125,40,-15,15,15,-15],
 inverted:[180,-25,-40,25,40,-7,7,7,-7],
 fall:[75,-45,-20,45,20,-14,20,14,-20],
 flat:[90,-55,-20,-95,12,-86,-4,-94,4],
 prone:[-90,-32,65,48,-85,-82,-10,-88,-3],
 sideDown:[75,-45,-60,32,85,-68,45,-90,12],
 crawlReach:[-72,-122,12,20,-75,-72,88,30,-92],
 crawlPull:[-58,-36,-70,115,-10,-38,100,65,-120],
 plantHand:[53,-28,-40,18,85,-68,92,54,-95],
 halfKneel:[24,-20,-65,35,75,-38,115,49,-60],
 lowStrike:[54,-32,-42,85,-42,-55,110,45,-90],
 bootPlant:[12,-35,-38,32,45,-8,12,38,-27],
 ribGuard:[71,-38,-80,40,88,-55,55,-80,38],
 climbStep:[18,-135,45,122,-45,-48,100,11,-18],
 climbPull:[12,-143,35,140,-40,-15,25,48,-98],
 ropeBalance:[6,-104,-5,104,5,-16,28,16,-28],
 ropeCrouch:[25,-78,-20,78,20,-48,90,48,-90],
 ropeBrace:[20,-125,20,125,-20,-24,40,24,-40],
 frogFold:[35,-82,-55,82,55,-63,110,63,-110],
 frogExtend:[84,-120,5,-65,-10,-78,-10,-94,5],
 seated:[-10,-32,-60,32,60,-85,75,85,-75],
 kneel:[12,-55,-50,55,50,-65,115,65,-115],
 bridge:[-75,-45,-35,45,35,-55,85,55,-85],
 pin:[68,-65,-30,65,30,-50,75,45,-65],
 tuck:[45,-68,-40,68,40,-85,105,85,-105],
 spread:[0,-135,0,135,0,-40,15,40,-15],
 celebrate:[0,-165,10,165,-10,-12,10,12,-10],
 sell:[30,-22,-90,22,90,-20,28,20,-28]
};
const defs=Object.create(null);
function add(ids,clip,grip='',duration=1000){for(const id of ids.split(' '))defs[id]={clip,grip,duration,custom:true}}
add('circle','circle','',1100);add('taunt','taunt','',1150);add('crowd_pose','crowdPose','',1500);add('lockup','lock','upper-body',1050);add('headlock','headlock','head',1100);add('wristlock','wrist','wrist',950);add('arm_wringer','wringer','wrist',1100);add('hammerlock','hammer','wrist',1100);add('waistlock','waist','rear-waist',1100);add('go_behind','goBehind','rear-waist',1450);add('front_facelock','frontFacelock','front-facelock',1050);
add('headlock_escape wrist_escape waist_escape elbow_escape','escape','',1050);add('clean_break','cleanBreak','',1050);add('rope_break','ropeBreak','',1700);add('corner_break','cornerBreak','',1250);add('headlock_takeover','headlockTakeover','head',1450);add('arm_drag ch_deep_arm_drag ch_japanese_arm_drag','armdrag','wrist',1150);add('mat_takedown ch_single_leg','takedown','leg',1150);add('ch_double_leg','takedown','leg',1250);add('hip_toss','hipthrow','upper-body',1350);add('ch_hip_toss_chain','chainHipToss','upper-body',1150);
add('rope_run rope_rebound shove_ropes','ropes','',1300);add('duck_rebound','duck','',1000);add('shoulder_tackle','shoulderTackle','',1100);add('clothesline','lariat','',950);
add('st_jab','jab','',700);add('st_chop','chestChop','',850);add('st_forearm','elbow','',900);add('stiff_forearm','stiffForearm','',950);add('st_elbow_smash','elbowSmash','',950);add('st_superkick','superkick','',1000);add('st_big_boot','bigBoot','',1000);add('st_kneelift','knee','',900);add('st_headbutt','headbuttStrike','',900);add('st_gut_punch','gutPunch','',850);
add('snap_suplex','snap','front-facelock',1200);add('sx_vertical','vertical','front-facelock',1450);add('sx_delayed','delayed','front-facelock',1800);add('sx_german','german','rear-waist',1450);add('sx_german_release','germanRelease','rear-waist',1450);add('sx_belly_belly','belly','upper-body',1450);add('sx_fisherman','fisherman','front-facelock',1550);
add('pw_body_slam','slam','upper-body',1350);add('pw_powerbomb pw_sitout','bomb','front-facelock',1550);add('pw_chokeslam','chokeslam','head',1350);add('pw_military_press','militaryPress','upper-body',1650);add('pw_gorilla_press','gorillaPress','upper-body',1900);add('nk_ddt','ddt','front-facelock',1450);add('nk_snap_ddt','snapDDT','front-facelock',1050);add('nk_piledriver nk_tombstone','piledriver','upper-body',1500);add('nk_cutter','cutter','head',1100);
add('top_climb','climb','',1100);add('top_follow','followClimb','',1100);add('ar_frog','frog','',1400);add('ar_moonsault','moon','',1450);add('ar_450','flip450','',1500);add('ar_elbow_point','divingelbow','',1300);add('ar_senton','senton','',1300);add('sb_dropkick','dropkick','',1200);add('dv_suicide','dive','',1450);add('sp_superplex','vertical','front-facelock',1650);
add('early_cover','earlyCover','leg',1200);add('cover','cover','leg',1200);add('near_kickout','kickout','',950);add('pn_small_package','cradle','leg',1300);add('pn_backslide','backslide','arm',1300);add('sm_armbar sm_cross_armbreaker','armbar','arm',1400);add('sm_ankle_lock','ankle','leg',1350);add('sm_boston sm_single_crab','crab','leg',1400);add('sm_sleeper','sleeper','head',1250);add('sm_figure_four','figure4','leg',1500);add('submission_ropes','submissionRopeEscape','',1100);add('rope_crawl','crawl','',1100);add('stand_reset','rise','',850);
add('outside_toss','throwout','upper-body',1300);add('os_ropes_backdrop','ropeBackdrop','upper-body',1300);add('roll_inside','rollin','',1050);add('corner_whip','whip','wrist',1200);add('corner_push','cornerpush','upper-body',1000);add('dramatic_sell','sell','',1000);add('catch_breath','breath','',1000);
// Family composition is explicit and inspectable, not silently counted as
// individual art. Special outcomes are distinct from completed attacks.
add('rn_spear','spear','',1250);
add('rn_crossbody','runningCrossbody','',1150); // Flying shoulder uses its own coverage sequence.
add('st_standing_dropkick','standingDropkick','',1100);add('rn_dropkick','runningDropkick','',1350);
add('rn_thesz','thesz','',1300);
add('power_spinebuster','spinebuster','body-clinch',1500);add('pw_spinebuster_running','spinningSpinebuster','body-clinch',1750);
add('pw_backbreaker','backbreaker','upper-body',1450);
add('pw_samoan_drop','samoan','upper-body',1550);
add('pw_fallaway','fallaway','upper-body',1550);
add('pw_sitout','sitoutBomb','leg',1550);
add('nk_tombstone','tombstone','rear-waist',1550);
add('nk_stunner','stunner','head',1150);
add('nk_bulldog','bulldog','head',1250);
add('nk_swinging_neckbreaker','neckbreaker','head',1450);add('nk_rolling_neckbreaker','rollingNeckbreaker','head',1600);
add('nk_inverted_ddt','reverseDDT','head',1300);
add('sx_brainbuster','brainbuster','front-facelock',1500);
add('sx_deadlift_bridge','bridgingSuplex','rear-waist',1600);
add('gd_leg_drop','legdrop','',1100);
add('gd_running_senton','runningSenton','',1350);add('rn_seated_senton','seatedSenton','',1400);
add('gd_stomp','stomp','',1050);add('gd_knee_stomp','kneeStomp','',1250);add('gd_arm_stomp','armStomp','',1350);add('gd_rib_stomp','ribStomp','',1150);
add('gd_knee_drop','kneedrop','',1050);
add('gd_standing_moonsault','standingMoon','',1250);
add('st_uppercut','uppercut','',850);
add('st_spinning_backfist','backfist','',950);add('st_discus','discusLariat','',1100);
add('st_roundhouse','roundkick','',1000);add('st_spin_kick','spinKick','',1100);
add('lc_hurricanrana','hurricanrana','leg',1500);add('lc_rana_pin','ranaPin','leg',1500);
add('pn_schoolboy','schoolboy','leg',1250);
add('pn_sunset','sunset','leg',1400);
add('sm_triangle','triangle','arm',1450);
add('sm_crossface','crossface','head',1400);
add('sm_surfboard','surfboard','leg',1600);
add('sm_camel','camel','head',1450);
const flightSpecs={
 ar_headbutt:['headbutt',0,'headbutt','flat',0,1],ar_knee:['knee',0,'kneel','kneel',0,.86],ar_clothesline:['chop',0,'chop','kneel',1,1],ar_axe:['overhead',0,'grab','kneel',1,.9],ar_fist:['punch',0,'punch','kneel',0,.84],ar_legdrop:['seated',0,'seated','seated',0,1],ar_shooting_star:['tuck',-360,'pin','kneel',0,1.25],ar_swanton:['tuck',360,'flat','flat',0,1.05],ar_corkscrew:['tuck',540,'pin','kneel',0,1.2],ar_stomp:['kneel',0,'neutral','guard',0,.82],ar_missile_low:['doublekick',-65,'doublekick','flat',1,.93],ar_splash:['spread',0,'flat','pin',0,1],ar_cross_arm:['grab',45,'pin','kneel',1,.96],
 ar_frog:['spread',0,'pin','kneel',0,1.17],ar_moonsault:['tuck',-360,'flat','pin',0,1.15],ar_450:['tuck',450,'pin','kneel',0,1.2],ar_senton:['tuck',180,'flat','seated',0,.94],ar_elbow_point:['elbow',0,'elbow','seated',0,1],
 sb_dropkick:['doublekick',-70,'doublekick','flat',1,1],sb_moonsault:['tuck',-360,'flat','pin',0,1.12],sb_elbow:['elbow',0,'elbow','kneel',1,.88],sb_cutter:['headlock',0,'fall','flat',1,1],sb_arm_drag:['wrist',70,'kneel','kneel',1,.92],sb_clothesline:['chop',0,'chop','kneel',1,.96],
 dv_suicide:['flat',0,'pin','kneel',1,.9],dv_plancha:['spread',0,'flat','pin',1,1.05],dv_tope_con_hilo:['tuck',360,'flat','seated',1,1.15],dv_moonsault:['tuck',-360,'flat','pin',1,1.2],dv_apron_senton:['tuck',180,'flat','seated',0,.72],dv_cannonball:['tuck',160,'seated','seated',0,.9],dv_crossbody:['flat',0,'pin','pin',1,1],dv_asai:['tuck',-360,'flat','kneel',1,1.25],dv_somersault:['tuck',360,'pin','kneel',1,1.12]
};
// Outcome-specific profiles for failed aerial launches.
// [checked setup, crash posture, crash tilt, grounded sell, miss power]
const aerialFailureSpecs={
 ar_headbutt:["headbutt","prone",0,"crawlReach",0.78],
 ar_frog:["frogFold","prone",0,"ribGuard",0.82],
 ar_moonsault:["tuck","prone",-18,"ribGuard",0.89],
 ar_senton:["tuck","flat",14,"sideDown",0.76],
 ar_knee:["knee","sideDown",20,"sideDown",0.73],
 ar_clothesline:["chop","sideDown",-24,"plantHand",0.74],
 ar_axe:["overhead","sideDown",18,"sideDown",0.72],
 ar_fist:["punch","prone",-12,"crawlReach",0.75],
 ar_legdrop:["seated","flat",12,"ribGuard",0.76],
 ar_450:["tuck","prone",22,"ribGuard",0.92],
 ar_shooting_star:["tuck","prone",-22,"crawlReach",0.92],
 ar_swanton:["tuck","flat",-16,"ribGuard",0.87],
 ar_corkscrew:["tuck","sideDown",24,"sideDown",0.91],
 ar_stomp:["bootPlant","sideDown",-15,"sideDown",0.72],
 ar_elbow_point:["elbow","sideDown",15,"ribGuard",0.77],
 ar_missile_low:["doublekick","flat",-14,"plantHand",0.8],
 ar_splash:["spread","prone",0,"crawlReach",0.82],
 ar_cross_arm:["grab","sideDown",-12,"plantHand",0.8],
 sb_dropkick:["doublekick","flat",-16,"plantHand",0.78],
 sb_moonsault:["tuck","prone",-18,"ribGuard",0.86],
 sb_elbow:["elbow","sideDown",18,"sideDown",0.74],
 sb_cutter:["headlock","sideDown",-24,"crawlReach",0.8],
 sb_arm_drag:["wrist","sideDown",22,"plantHand",0.74],
 sb_clothesline:["chop","sideDown",-15,"sideDown",0.77],
};
// [crash pose, tilt, grounded sell, impact power]
const superFailureSpecs={
 sp_superplex:["flat",0,"ribGuard",0.94],
 sp_avalanche_german:["sideDown",24,"sideDown",0.95],
 sp_hurricanrana:["prone",-18,"crawlReach",0.88],
 sp_powerbomb:["flat",-12,"ribGuard",0.95],
 sp_spider:["sideDown",-28,"sideDown",0.96],
 sp_super_ddt:["prone",12,"crawlReach",0.94],
 sp_super_arm_drag:["sideDown",18,"plantHand",0.87],
};
const diveFailureSpecs={
 dv_suicide:["prone",-12,"crawlReach",0.9],
 dv_plancha:["prone",8,"ribGuard",0.89],
 dv_tope_con_hilo:["flat",16,"sideDown",0.94],
 dv_moonsault:["prone",-18,"ribGuard",0.95],
 dv_apron_senton:["flat",12,"ribGuard",0.84],
 dv_cannonball:["sideDown",22,"sideDown",0.86],
 dv_crossbody:["sideDown",-15,"plantHand",0.9],
 dv_asai:["prone",-24,"crawlReach",0.95],
 dv_somersault:["flat",-16,"ribGuard",0.93],
};
// Setup, defensive motion, crash silhouette, tilt and reversal beat.
const ringsideFailureSpecs={
 os_barricade:["wrist","grab","sell",8,"Turn the whip around"],
 os_post:["headlock","grab","sell",-10,"Turn away from ring post"],
 os_post_leg:["crouch","kick","sideDown",18,"Kick free of trapped leg"],
 os_apron_knee:["knee","grab","sideDown",14,"Step clear of knee"],
 os_apron_ddt:["headlock","grab","sideDown",-20,"Slip out of facelock"],
 os_floor_piledriver:["carry","crouch","sell",-12,"Lower weight to block lift"],
 os_ramp_suplex:["lift","crouch","sell",12,"Block lift and reverse"],
 os_barricade_spear:["run","elbow","sideDown",-16,"Sidestep charge"],
 os_floor_chop:["chop","grab","sell",9,"Catch swinging arm"],
 os_steps:["wrist","grab","sell",-8,"Reverse whip away from steps"],
 os_apron_slam:["carry","crouch","sideDown",20,"Slip behind attempted lift"],
 os_crowd_brawl:["punch","lift","sideDown",-24,"Throw back over barricade"],
 os_headbutt:["headbutt","grab","sell",14,"Pull head clear"],
 os_apron_forearm:["elbow","grab","sell",-16,"Deflect forearm"],
 os_ropes_choke:["headlock","grab","sideDown",26,"Pull attacker off apron"],
 os_apron_kick:["kick","grab","sideDown",-18,"Catch and turn leg"],
 rp_hangman:["headlock","crouch","fall",45,"Duck under neck hold"],
 rp_slingshot:["grab","crouch","tuck",80,"Escape leg grip"],
 rp_drop_kick_ropes:["doublekick","crouch","doublekick",-35,"Evade dropkick"],
 rp_tiger_feint:["doublekick","ropeBrace","tuck",90,"Evade rope swing"],
 rp_ropes_choke:["headlock","kick","fall",40,"Kick free of rope pressure"],
 rp_rebound_lariat:["chop","crouch","fall",65,"Duck the lariat"],
 rp_springboard_feint:["ropeCrouch","ropeBrace","tuck",-80,"Avoid feinted springboard"],
 rp_second_rope_elbow:["elbow","crouch","elbow",35,"Evade rope elbow"],
 rp_skin_cat:["inverted","ropeBrace","tuck",120,"Prevent return over rope"],
 rp_rope_hang:["wrist","elbow","fall",-50,"Free trapped arm"],
};
function aerialFailure(n){
 const original=A[n?.blockOf||n?.counterOf];
 return original&&aerialFailureSpecs[original.id]||null;
}
const cornerSpecs={
 cn_splash:['spread','flat','body','sell',22,0],cn_stinger:['spread','chop','body','sell',17,0],cn_dropkick:['doublekick','doublekick','strike','sell',24,-65],cn_forearm:['guard','elbow','strike','sell',0,0],cn_cannonball:['tuck','seated','body','seated',16,150],cn_shoulders:['crouch','headbutt','body','sell',0,0],cn_mounted_punches:['kneel','punch','strike','guard',17,0],cn_tree_of_woe:['grab','grab','leg','inverted',0,0],cn_chops:['guard','chop','strike','sell',0,0],cn_monkey_flip:['crouch','tuck','leg','fall',8,160],cn_clothesline:['run','chop','strike','sell',0,0],cn_knee:['run','knee','strike','sell',7,0],cn_snapmare:['headlock','kneel','head','seated',0,45],cn_hip_attack:['run','fall','body','sell',7,180],cn_avalanche:['spread','pin','body','sell',12,0],cn_face_buckle:['grab','headlock','head','sell',0,0],cn_choke:['grab','lift','head','guard',0,0],cn_backflip:['crouch','tuck','','guard',22,-360]
};
const superSpecs={
 sp_superplex:['lift','inverted','bridge',0,'front-facelock'],sp_avalanche_german:['waist','inverted','bridge',180,'rear-waist'],sp_hurricanrana:['seated','fall','kneel',160,'leg'],sp_powerbomb:['overhead','seated','seated',0,'leg'],sp_spider:['waist','inverted','bridge',-180,'rear-waist'],sp_super_ddt:['headlock','crouch','flat',0,'front-facelock'],sp_super_arm_drag:['wrist','fall','kneel',90,'wrist']
};
const floorSpecs={
 os_barricade:['grab','chop','upper-body','sell',0,0],os_post:['headlock','grab','head','sell',0,0],os_post_leg:['crouch','grab','leg','seated',0,0],os_apron_knee:['guard','knee','strike','sell',0,0],os_apron_ddt:['headlock','flat','front-facelock','fall',6,0],os_floor_piledriver:['carry','seated','rear-waist','inverted',20,0],os_ramp_suplex:['lift','bridge','front-facelock','inverted',25,0],os_barricade_spear:['run','pin','body','fall',5,0],os_floor_chop:['guard','chop','strike','sell',0,0],os_steps:['grab','chop','upper-body','fall',0,0],os_apron_slam:['carry','kneel','upper-body','flat',22,0],os_crowd_brawl:['guard','punch','strike','sell',0,0],os_headbutt:['crouch','headbutt','strike','sell',0,0],os_apron_forearm:['guard','elbow','strike','sell',0,0],os_ropes_choke:['grab','headlock','head','crouch',0,0],os_apron_kick:['guard','kick','strike','sell',0,0],os_count_tease:['run','guard','','guard',0,0]
};
// Each authored sequence below uses move-specific setup, action and
// recovery poses rather than the broad family fallback. Coordinates are
// in the existing rig's camera space; grapples retain named contact points.
const contactPolish2={"rear":[-8,7,4,6],"scissors":[-40,-122,12,40,-75,-72,88,30,-92],"crowd":[267,6,302,3],"super":[36,-12,4],"leg":[40,-45,40,24,-40],"arm":[38,-8,4]};
const individualMoves={
 ch_fireman:[[-12,0,0,'crouch',1,0,5,2,8,'crouch',-1,0,'upper-body','Duck under'],[-9,0,0,'carry',1,0,-3,1,22,'flat',-1,15,'upper-body','Across shoulders'],[-12,5,0,'kneel',1,0,16,6,0,'flat',-1,0,'','Turn over shoulder']],
 ch_snapmare:[[-12,0,0,'headlock',-1,0,7,2,0,'crouch',-1,0,'head','Catch the head'],[-7,3,0,'kneel',-1,0,2,2,15,'tuck',-1,90,'head','Flip over shoulder'],[-9,6,0,'kneel',-1,0,-22,7,0,'seated',-1,0,'','Seated landing']],
 ch_deep_arm_drag:[[-13,1,0,'wrist',1,0,10,2,0,'grab',-1,0,'wrist','Deep arm grip'],[-4,6,0,'kneel',1,0,-1,2,18,'fall',-1,100,'wrist','Drop under arm'],[-8,7,0,'kneel',1,0,-28,8,0,'flat',-1,0,'','Throw past hip']],
 ch_japanese_arm_drag:[[-12,0,0,'wrist',1,0,10,2,0,'grab',-1,0,'wrist','Catch wrist'],[-4,3,10,'tuck',1,90,5,2,8,'fall',-1,45,'wrist','Leap and pivot'],[12,7,0,'kneel',1,0,-18,7,0,'flat',-1,0,'','Rolling landing']],
 ch_drop_toehold:[[-17,1,0,'crouch',1,0,8,2,0,'run',-1,0,'','Drop behind feet'],[4,7,0,'flat',1,0,9,3,0,'fall',-1,15,'ground-leg','Trap ankle'],[0,7,0,'seated',1,0,24,8,0,'flat',-1,0,'ground-leg','Face-down fall']],
 standing_switch:[[-11,0,0,'waist',1,0,4,1,0,'guard',1,0,'rear-waist','Rear hold'],[0,-9,0,'crouch',-1,0,5,2,0,'guard',1,0,'','Circle behind'],[16,0,0,'waist',-1,0,3,1,0,'grab',-1,0,'rear-waist','Switch waist control']],
 knuckle_lock:[[-18,0,0,'grab',1,0,18,0,0,'grab',-1,0,'wrist','Interlock hands'],[-12,0,0,'lift',1,0,12,0,0,'lift',-1,0,'wrist','Raise linked arms'],[-10,0,0,'grab',1,0,10,0,0,'crouch',-1,0,'wrist','Press down']],
 knuckle_break:[[-12,0,0,'grab',1,0,12,0,0,'grab',-1,0,'wrist','Linked hands'],[-10,1,0,'bridge',1,0,8,2,0,'grab',-1,0,'wrist','Bridge back'],[-25,0,0,'guard',1,0,22,0,0,'guard',-1,0,'','Release']],
 ch_top_wristlock:[[-14,0,0,'wrist',1,0,9,2,0,'grab',-1,0,'wrist','Take wrist'],[-9,0,0,'lift',1,0,8,2,0,'sell',-1,0,'wrist','Raise and turn arm'],[-9,1,0,'grab',1,0,10,2,0,'crouch',-1,0,'wrist','Maintain wrist pressure']],
 ch_drop_down:[[-55,0,0,'run',1,0,12,2,0,'guard',-1,0,'','Run in'],[-2,3,0,'flat',1,0,0,2,16,'spread',-1,0,'','Drop and leapfrog'],[35,0,0,'run',1,0,-25,2,0,'run',-1,0,'','Pass and turn']],
 ch_headlock_takedown:[[-10,0,0,'headlock',1,0,6,2,0,'crouch',1,0,'head','Side headlock'],[-7,5,0,'kneel',1,0,4,3,9,'fall',1,35,'head','Turn over hip'],[-4,6,0,'seated',1,0,13,7,0,'flat',1,0,'ground-head','Hold on mat']],
 ch_leg_trip:[[-12,0,0,'grab',1,0,8,2,0,'guard',-1,0,'upper-body','Upper-body control'],[-9,1,0,'kick',1,0,8,2,0,'fall',-1,10,'','Sweep supporting leg'],[-10,4,0,'guard',1,0,23,7,0,'flat',-1,0,'','Fall backwards']],
 ch_cravate:[[-13,0,0,'grab',1,0,9,2,0,'guard',-1,0,'head','Take neck'],[-8,0,0,'headlock',1,0,7,1,0,'crouch',-1,0,'head','Twist head to side'],[-9,0,0,'headlock',1,0,9,3,0,'sell',-1,0,'head','Keep standing control']],
 ch_dragon_screw:[[-13,2,0,'grab',1,0,6,2,0,'kick',-1,0,'leg','Catch raised leg'],[-4,5,0,'tuck',1,120,7,2,5,'fall',-1,80,'ground-leg','Turn across knee'],[-9,7,0,'seated',1,0,19,7,0,'flat',-1,0,'ground-leg','Retain leg']],
 ch_kip_up:[[-17,7,0,'flat',1,0,24,3,0,'guard',-1,0,'','On back'],[-17,5,5,'tuck',1,-140,24,3,0,'guard',-1,0,'','Rock and kick up'],[-17,0,0,'guard',1,0,24,3,0,'sell',-1,0,'','Land upright']],
 ch_headlock_escape:[[-8,4,0,'seated',1,0,6,7,0,'flat',-1,0,'ground-head','Caught low'],[-7,3,0,'bridge',1,0,8,6,4,'tuck',-1,90,'','Roll through legs'],[-24,0,0,'guard',1,0,23,3,0,'guard',-1,0,'','Free of hold']],
 ch_rollthrough:[[-12,3,0,'crouch',1,0,14,2,0,'grab',-1,0,'wrist','Caught arm'],[-5,6,0,'tuck',1,180,12,3,0,'crouch',-1,0,'wrist','Forward roll'],[16,0,0,'guard',-1,0,-8,1,0,'guard',1,0,'','Stand on opposite side']],
 sm_cross_armbreaker:[[-8,4,0,'kneel',1,0,8,6,0,'flat',-1,0,'ground-arm','Capture arm'],[3,6,0,'seated',1,0,10,7,0,'flat',-1,0,'ground-arm','Sit across shoulder'],[3,7,0,'bridge',1,0,12,7,0,'flat',-1,0,'ground-arm','Extend arm']],
 sm_kimura:[[-10,4,0,'kneel',1,0,9,6,0,'flat',-1,0,'ground-arm','Secure bent arm'],[-2,6,0,'headlock',1,0,11,7,0,'flat',-1,0,'ground-arm','Figure-four grip'],[-4,6,0,'kneel',1,0,12,7,0,'sell',-1,0,'ground-arm','Rotate shoulder']],
 sm_keylock:[[-7,4,0,'kneel',1,0,9,7,0,'flat',-1,0,'ground-arm','Pin wrist'],[4,5,0,'pin',1,0,9,7,0,'flat',-1,0,'ground-arm','Press arm to mat'],[3,5,0,'crouch',1,0,12,7,0,'flat',-1,0,'ground-arm','Lift elbow']],
 sm_fujiwara:[[-10,4,0,'kneel',1,0,9,7,0,'flat',-1,0,'ground-arm','Isolate arm'],[0,7,0,'flat',1,0,13,7,0,'flat',-1,0,'ground-arm','Lie beside shoulder'],[-2,6,0,'bridge',1,0,13,7,0,'flat',-1,0,'ground-arm','Pull arm back']],
 sm_rear_naked:[[-10,3,0,'kneel',1,0,3,4,0,'seated',1,0,'ground-head','Slide behind'],[-7,6,0,'seated',1,0,3,5,0,'seated',1,0,'ground-head','Wrap around neck'],[-8,7,0,'seated',1,0,4,6,0,'seated',1,0,'ground-head','Hold from behind']],
 sm_stf:[[27,5,0,'kneel',-1,0,10,7,0,'flat',1,0,'ground-leg','Trap leg'],[9,5,0,'pin',-1,0,13,7,0,'flat',1,0,'ground-head','Reach across chin'],[8,5,0,'bridge',-1,0,13,7,0,'flat',1,0,'ground-head','Leg trapped, neck pulled']],
 sm_abdominal:[[-12,0,0,'grab',1,0,5,2,0,'guard',1,0,'upper-body','Step beside body'],[-8,1,0,'wrist',1,0,4,2,0,'sell',1,0,'upper-body','Hook arm and leg'],[-8,1,0,'grab',1,0,6,3,0,'crouch',1,0,'upper-body','Standing stretch']],
 sm_bow_arrow:[[-9,5,0,'kneel',1,0,9,7,0,'flat',-1,0,'ground-leg','Catch leg'],[0,7,0,'flat',1,0,5,3,15,'bridge',-1,0,'ground-back','Roll onto back'],[1,7,0,'flat',1,0,7,3,20,'bridge',-1,0,'ground-back','Elevate curved body']],
 sm_octopus:[[-12,0,0,'grab',1,0,5,2,0,'guard',-1,0,'upper-body','Step around shoulder'],[-2,0,7,'tuck',1,0,7,3,0,'crouch',-1,0,'ground-arm','Hook leg high'],[-3,0,3,'wrist',1,0,8,2,0,'sell',-1,0,'ground-arm','Standing arm stretch']],
 sm_lion_tamer:[[27,5,0,'kneel',-1,0,10,7,0,'flat',1,0,'ground-leg','Collect legs'],[25,3,0,'lift',-1,0,12,6,7,'bridge',1,0,'ground-leg','Raise legs high'],[22,5,0,'crouch',-1,0,10,7,0,'bridge',1,0,'ground-leg','Elevated crab']],
 sm_muffler:[[25,5,0,'kneel',-1,0,7,7,0,'flat',1,0,'ground-leg','Catch single leg'],[21,1,0,'carry',-1,0,8,4,12,'bridge',1,0,'ground-leg','Leg over shoulder'],[19,2,0,'crouch',-1,0,8,7,0,'bridge',1,0,'ground-leg','Stretch elevated leg']],
 sm_arm_triangle:[[-8,5,0,'kneel',1,0,8,7,0,'flat',-1,0,'ground-arm','Trap arm by head'],[0,7,0,'pin',1,0,8,7,0,'flat',-1,0,'ground-head','Side pressure'],[-1,7,0,'flat',1,0,9,7,0,'flat',-1,0,'ground-head','Maintain choke']],
 sm_short_arm_scissors:[[-9,5,0,'seated',1,0,8,7,0,'flat',-1,0,'ground-arm','Catch bent arm'],[0,6,0,'tuck',1,0,9,7,0,'flat',-1,0,'ground-arm','Legs close over arm'],[0,7,0,'seated',1,0,11,7,0,'flat',-1,0,'ground-arm','Hold arm between legs']],
 fr_punch_flurry:[[-19,0,0,'punch',1,0,9,2,0,'sell',-1,0,'strike','First punch'],[-15,0,0,'guard',1,0,11,2,0,'sell',-1,0,'','Reload'],[-8,0,0,'punch',1,0,12,3,0,'sell',-1,0,'strike','Second punch']],
 fr_ten_punches:[[78,-26,0,'grab',1,0,92,-32,0,'guard',-1,0,'','Climb corner'],[80,-28,15,'punch',1,0,92,-32,0,'sell',-1,0,'strike','Mounted punch'],[80,-28,15,'lift',1,0,92,-32,0,'sell',-1,0,'','Reload above corner']],
 fr_atomic_drop:[[-9,0,0,'waist',1,0,6,2,0,'guard',1,0,'rear-waist','Rear lift'],[-7,0,0,'lift',1,0,5,2,21,'seated',1,0,'rear-waist','Lift above knee'],[-7,3,0,'knee',1,0,8,3,0,'sell',1,0,'body','Drop onto knee']],
 fr_inverted_atomic:[[-10,0,0,'grab',1,0,7,2,0,'guard',-1,0,'upper-body','Front lift'],[-7,0,0,'lift',1,0,4,2,20,'spread',-1,0,'upper-body','Face-to-face lift'],[-7,3,0,'knee',1,0,8,3,0,'sell',-1,0,'body','Inverted drop']],
 fr_back_body_drop:[[-12,0,0,'crouch',1,0,32,2,0,'run',-1,0,'','Duck incoming charge'],[-6,0,0,'lift',1,0,-1,1,32,'tuck',-1,120,'','Lift over back'],[-8,0,0,'guard',1,0,-40,7,0,'flat',-1,0,'','Land behind']],
 fr_flying_forearm:[[-65,0,0,'run',1,0,20,3,0,'guard',-1,0,'','Charge'],[-5,1,16,'elbow',1,15,12,3,0,'sell',-1,0,'strike','Flying forearm'],[9,6,0,'kneel',1,0,24,7,0,'flat',-1,0,'','Both descend']],
 fr_hulk_kick:[[-70,0,0,'run',1,0,20,3,0,'guard',-1,0,'','Run in'],[-4,1,2,'kick',1,0,12,3,0,'fall',-1,0,'strike','Running boot'],[11,3,0,'guard',1,0,26,7,0,'flat',-1,0,'','Opponent down']],
 fr_mounted_comeback:[[-11,5,0,'kneel',1,0,10,7,0,'flat',-1,0,'','Mount downed rival'],[6,6,0,'kneel',1,0,10,7,0,'flat',-1,0,'','Raise fist'],[6,6,0,'punch',1,0,10,7,0,'flat',-1,0,'strike','Mounted punch']],
 fr_fight_on_knees:[[-11,5,0,'kneel',1,0,11,6,0,'kneel',-1,0,'','Both kneel'],[-8,5,0,'elbow',1,0,10,6,0,'sell',-1,0,'strike','Strike from knees'],[-12,5,0,'kneel',1,0,13,6,0,'kneel',-1,0,'','Reset on knees']],
 fr_shake_ropes:[[-62,0,0,'run',-1,0,26,3,0,'guard',-1,0,'','Go to ropes'],[-100,0,0,'grab',-1,0,26,3,0,'guard',-1,0,'','Grip ropes'],[-99,2,0,'celebrate',-1,0,26,3,0,'guard',-1,0,'','Shake ropes']],
 fr_second_wind:[[-21,5,0,'kneel',1,0,24,3,0,'guard',-1,0,'','Recover on knee'],[-19,1,0,'crouch',1,0,24,3,0,'guard',-1,0,'','Rise'],[-18,0,0,'celebrate',1,0,24,3,0,'guard',-1,0,'','Renewed energy']],
 fr_crowd_clap:[[-28,0,0,'neutral',1,0,26,3,0,'guard',-1,0,'','Turn to crowd'],[-28,0,0,'overhead',1,0,26,3,0,'guard',-1,0,'','Clap overhead'],[-26,0,0,'spread',1,0,26,3,0,'guard',-1,0,'','Encourage crowd']],
 nk_jawbreaker:[[-10,0,0,'headlock',-1,0,7,2,0,'crouch',-1,0,'head','Jaw on head'],[-8,5,0,'kneel',-1,0,6,2,0,'sell',-1,0,'head','Drop to knee'],[-16,2,0,'guard',1,0,20,3,0,'sell',-1,0,'','Recoil upright']],
 nk_russian_sweep:[[-10,0,0,'grab',1,0,5,2,0,'guard',1,0,'upper-body','Stand side by side'],[-7,3,0,'fall',1,-40,6,3,2,'fall',1,-35,'upper-body','Sweep leg and fall'],[-8,7,0,'flat',1,0,15,7,0,'flat',1,0,'','Both land']],
 nk_sto:[[-10,0,0,'grab',1,0,7,2,0,'guard',-1,0,'upper-body','Hook upper body'],[-4,3,0,'kneel',1,0,10,2,3,'fall',-1,35,'upper-body','Drive through leg sweep'],[-2,6,0,'kneel',1,0,19,7,0,'flat',-1,0,'','Drive to mat']],
 nk_tornado_ddt:[[83,-39,14,'headlock',-1,0,70,-28,0,'guard',1,0,'head','Corner facelock'],[50,-15,20,'headlock',-1,120,50,-10,4,'crouch',1,45,'front-facelock','Swing around opponent'],[25,6,0,'flat',-1,0,38,7,0,'flat',1,0,'','DDT landing']],
 nk_facebuster:[[-10,0,0,'headlock',1,0,7,2,0,'crouch',-1,0,'front-facelock','Secure head'],[-6,4,8,'seated',1,0,8,2,4,'fall',-1,30,'front-facelock','Drop face first'],[-8,6,0,'seated',1,0,16,7,0,'flat',-1,0,'','Release']],
 nk_implant:[[-10,0,0,'headlock',1,0,7,2,0,'crouch',-1,0,'front-facelock','Facelock'],[-5,2,0,'lift',1,0,4,2,23,'inverted',-1,0,'front-facelock','Lift feet off mat'],[-9,6,0,'flat',1,0,13,7,0,'flat',-1,0,'','Implant landing']],
 pw_bearhug:[[-12,0,0,'grab',1,0,8,2,0,'guard',-1,0,'body-clinch','Wrap waist'],[-7,0,0,'lift',1,0,5,2,8,'sell',-1,0,'body-clinch','Lift into bearhug'],[-8,1,0,'grab',1,0,6,2,5,'sell',-1,0,'body-clinch','Maintain squeeze']],
 pw_torture_rack:[[-10,0,0,'crouch',1,0,6,2,8,'tuck',-1,0,'upper-body','Load across shoulders'],[-7,0,0,'overhead',1,0,-2,2,33,'bridge',-1,0,'upper-body','Rack across shoulders'],[-7,0,0,'carry',1,0,-2,2,30,'bridge',-1,0,'upper-body','Hold standing']],
 pw_alabama:[[-10,0,0,'grab',1,0,6,2,0,'crouch',-1,0,'leg','Catch legs'],[-5,0,0,'carry',1,0,-4,1,25,'inverted',1,0,'leg','Load across back'],[8,5,0,'crouch',1,0,24,7,0,'flat',-1,0,'','Swing forward to mat']],
 pn_crucifix:[[-12,0,0,'grab',1,0,6,2,0,'guard',-1,0,'arm','Hook arm'],[0,4,11,'spread',1,90,5,3,4,'fall',-1,45,'arm','Wrap across shoulders'],[1,7,0,'flat',1,0,8,7,0,'tuck',-1,0,'arm','Crucifix cover']],
 pn_victory_roll:[[-12,0,0,'run',1,0,8,2,0,'guard',1,0,'','Approach behind'],[2,2,25,'seated',1,0,7,3,0,'guard',1,0,'leg','Sit on shoulders'],[16,7,0,'seated',1,0,8,7,0,'tuck',-1,0,'leg','Roll into cover']],
 pn_jackknife:[[-10,5,0,'kneel',1,0,8,7,0,'flat',-1,0,'','Approach feet'],[10,5,0,'bridge',-1,0,8,7,0,'tuck',-1,0,'leg','Fold legs over'],[9,6,0,'bridge',-1,0,8,7,0,'tuck',-1,0,'leg','Bridge over folded rival']],
 pn_magistral:[[-10,4,0,'wrist',1,0,7,5,0,'kneel',-1,0,'wrist','Thread arm'],[1,5,0,'tuck',1,170,8,5,0,'fall',-1,0,'ground-arm','Roll across back'],[2,7,0,'seated',-1,0,10,7,0,'tuck',-1,0,'ground-arm','Trap shoulders']],
 pn_bridge_rollup:[[-10,3,0,'waist',1,0,6,4,0,'crouch',1,0,'rear-waist','Rear hold'],[-5,5,0,'bridge',1,0,3,5,4,'tuck',1,120,'leg','Roll through'],[-6,7,0,'bridge',1,0,8,7,0,'flat',-1,0,'leg','Bridge pin']]
};
const familyMap={suplex:'vertical',power:'slam',neck:'ddt',strike:'jab',corner:'cornerpush',aerial:'frog',superplex:'vertical',springboard:'dropkick',dive:'dive',submission:'armbar',ground:'groundstrike',chain:'armdrag',pin:'cradle',outside:'floorstrike',heel:'heel',fire:'rally',rest:'rest',lucha:'rana',rope:'ropes',running:'lariat'};
const misc={
 probe_strike:'jab',strike_trade:'trade',counter_strike:'jab',cheap_shot:'bodyshot',corner_strikes:'chop',corner_charge:'lariat',corner_escape:'escape',mat_hold:'rest',target_hold:'armbar',target_strike:'groundstrike',mat_scramble:'scramble',hope_elbows:'elbow',hope_cutoff:'jab',aerial_attack:'frog',aerial_counter:'block',floor_brawl:'floorstrike',floor_counter:'escape',apron_stand:'apron',ramp_approach:'ramp',counter_rollup:'cradle',submission_set:'armbar',submission_roll:'escape',finish_tease:'lock',finish_counter:'escape',grapple_trip:'takedown',power_spinebuster:'slam',springboard_rise:'climb',springboard_strike:'dropkick',springboard_evaded:'block',collar_snap:'headlock',ankle_pick:'takedown',leg_wrench:'ankle',grapevine:'figure4',leveraged_bridge:'bridge',armbar_roll:'armbar',grounded_switch:'scramble',body_shot:'bodyshot',rolling_elbow:'elbow',short_arm_lariat:'lariat',rib_knee:'knee',gutbuster:'slam',heavy_slam:'slam',corner_knee:'knee',springboard_feint:'taunt',running_headscissors:'rana',rebound_counter:'escape',missile_dropkick:'dropkick',high_crossbody:'dive',top_rope_hesitation:'taunt',handstand_escape:'escape',false_handshake:'heel',opponent_study:'circle',last_second_counter:'escape',dramatic_rally:'rally',baited_charge:'lariat',quiet_reversal:'escape',floor_regroup:'floorstrike',hope_elbows_standing:'elbow',knee_strike_block:'block'};

 // Second coverage pass: explicitly authored movement, not aliases to a
 // generic family. Each row contains both actors, grip and action phase.
 const coverageMoves={
 // Core exchange and positioning actions.
 probe_strike:[[-25,0,0,"guard",1,0,12,2,0,"guard",-1,0,"","Measure distance"],[-9.5,-4.5,0,"elbow",1,0,7,2,0,"guard",-1,0,"strike","Short measuring forearm"],[-18,0,0,"guard",1,0,15,2,0,"guard",-1,0,"","Withdraw without overcommitting"]],
 cheap_shot:[[-12,0,0,"neutral",1,0,12,2,0,"neutral",-1,0,"","Break the clinch"],[-16,-1.5,0,"elbow",1,0,11,2,0,"sell",-1,0,"strike","Sneak forearm on break"],[-20,0,0,"spread",1,0,21,2,0,"sell",-1,0,"","Protest innocence"]],
 body_shot:[[-18,0,0,"crouch",1,0,10,2,0,"guard",-1,0,"","Dip shoulder"],[-9.5,6,0,"punch",1,0,11,-4,0,"crouch",-1,0,"strike","Short punch into ribs"],[-18,0,0,"guard",1,0,17,2,0,"crouch",-1,0,"","Opponent folds over ribs"]],
 rolling_elbow:[[-22,0,0,"crouch",-1,0,13,2,0,"guard",-1,0,"","Pivot away"],[2.5,-1.5,0,"elbow",1,18,13,2,0,"sell",-1,0,"strike","Turn through elbow"],[-10,0,0,"guard",1,0,24,2,0,"halfKneel",-1,0,"","Dropped to a knee"]],
 short_arm_lariat:[[-12.5,4.5,0,"wrist",1,0,11,2,0,"grab",-1,0,"wrist","Catch and pull wrist"],[2.5,3,0,"lariatArm",1,0,-0.5,5,0,"sell",-1,0,"strike","Short-arm clothesline"],[0,0,0,"guard",1,0,24,7,0,"flat",-1,0,"","Knockdown landing"]],
 corner_knee:[[64,-27,0,"grab",1,0,91,-29,0,"guard",-1,0,"","Trap against turnbuckle"],[76,-26,0,"knee",1,0,90,-29,0,"sell",-1,0,"strike","Knee into body at buckle"],[70,-26,0,"grab",1,0,91,-29,0,"crouch",-1,0,"","Keep opponent in corner"]],
 corner_charge:[[-32,-8,0,"run",1,0,90,-29,0,"ropeBrace",-1,0,"","Charge corner"],[77,-28,0,"lariatArm",1,0,93,-29,0,"sell",-1,0,"strike","Running corner collision"],[67,-25,0,"guard",1,0,91,-29,0,"sell",-1,0,"","Opponent stays in corner"]],
 corner_escape:[[65,-26,0,"run",1,0,90,-29,0,"guard",-1,0,"","Charge occupied corner"],[90,-29,0,"ropeBrace",1,0,60,-12,0,"run",-1,0,"","Defender sidesteps; attacker catches buckle","d"],[76,-25,0,"sell",-1,0,40,-10,0,"guard",1,0,"","Defender regains control","d"]],
 finish_tease:[[-2.5,6,0,"grab",1,0,-0.5,2,0,"guard",-1,0,"upper-body","Reach for finishing grip"],[-10,0,0,"headlock",1,0,7,2,0,"ropeBrace",-1,0,"upper-body","Opponent fights hands"],[-24,0,0,"guard",1,0,19,2,0,"guard",-1,0,"","No finishing hold secured"]],
 opponent_study:[[-35,8,0,"guard",1,0,34,-8,0,"guard",-1,0,"","Watch opponent"],[-25,-8,0,"crouch",1,0,27,8,0,"guard",-1,0,"","Test range and footwork"],[-30,0,0,"guard",1,0,30,2,0,"guard",-1,0,"","Neither commits"]],
 dramatic_rally:[[-18,4,0,"sideDown",1,0,27,2,0,"guard",-1,0,"","Stir on canvas"],[-15,4,0,"plantHand",1,0,27,2,0,"guard",-1,0,"","Push up despite exhaustion"],[-14,0,0,"guard",1,0,27,2,0,"guard",-1,0,"","Refuse to stay down"]],
 baited_charge:[[64,-26,0,"guard",-1,0,18,-10,0,"guard",1,0,"","Invite charge near corner"],[76,-24,0,"spread",-1,0,44,-10,0,"crouch",1,0,"","Leave deliberate opening"],[60,-12,0,"guard",-1,0,38,-10,0,"guard",1,0,"","Wait for opponent to commit"]],
 ch_short_arm:[[-11,3,0,"grab",1,0,10,2,0,"grab",-1,0,"upper-body","Opponent grips arm"],[-9.5,0,0,"crouch",1,0,9,2,0,"grab",-1,0,"upper-body","Turn trapped arm inwards"],[17,0,0,"guard",-1,0,-6,2,0,"guard",1,0,"","Slip around opponent"]],
 gd_elbow_drop:[[-8,4,0,"celebrate",1,0,9,7,0,"flat",-1,0,"","Raise elbow above chest"],[-13.5,13.5,0,"lowStrike",1,0,9,7,0,"flat",-1,0,"strike","Drop elbow across chest"],[-8,6,0,"sideDown",1,0,9,7,0,"flat",-1,0,"","Roll off chest"]],
 gd_arm_elbows:[[-8,4,0,"kneel",1,0,9,7,0,"flat",-1,0,"","Kneel across trapped wrist"],[-13.5,6,0,"lowStrike",1,0,9,7,0,"flat",-1,0,"strike","Drive elbow into arm"],[-7,6,0,"kneel",1,0,9,7,0,"flat",-1,0,"","Draw back for another elbow"]],
 rib_knee:[[-14,4,0,"kneel",1,0,9,7,0,"flat",-1,0,"","Kneel beside ribs"],[-1,6,0,"backKnee",1,0,9,7,0,"flat",-1,0,"strike","Drop knee into ribs"],[-7,6,0,"kneel",1,0,9,7,0,"flat",-1,0,"","Keep pressure on grounded rival"]],

 // Dedicated named technical and ground attacks.
 sx_gutwrench:[[-6.5,10.5,0,"waist",1,0,-6.5,-8.5,0,"crouch",-1,0,"body-clinch","Wrap midsection"],[-6,1,0,"carry",1,-25,0,1,25,"tuck",-1,90,"body-clinch","Turn opponent sideways over waist"],[-13,7,0,"sideDown",1,0,16,7,0,"flat",-1,0,"","Gutwrench landing"]],
 sx_cradle:[[1.5,-10.5,0,"headlock",1,0,0.5,2,0,"crouch",-1,0,"front-facelock","Hook head and leg"],[-3,9,0,"lift",1,-20,0,2,24,"tuck",-1,-85,"leg","Lift folded opponent"],[-12,7,0,"bridge",1,0,-21,7,0,"flat",-1,0,"","Cradle suplex landing"]],
 st_leg_kick:[[-20,0,0,"crouch",1,-10,10,2,0,"guard",-1,0,"","Chamber low kick"],[0,6,0,"thighKick",1,0,13,2,0,"sell",-1,0,"strike","Kick into thigh"],[-16,0,0,"guard",1,0,20,2,0,"halfKneel",-1,0,"","Leg buckles"]],
 gd_back_rake:[[-8,4,0,"kneel",1,0,9,7,0,"prone",-1,0,"","Reach over back"],[-7.5,-1,0,"backRake",1,0,9,7,0,"prone",-1,0,"strike","Rake across back"],[-14,0,0,"celebrate",1,0,9,7,0,"prone",-1,0,"","Taunt crowd"]],
 gd_lower_back_knee:[[-10,5,0,"kneel",1,0,9,7,0,"prone",-1,0,"","Position behind back"],[-10.5,16.5,0,"backKnee",1,0,9,7,0,"prone",-1,0,"strike","Knee into lower back"],[-12.5,16.5,0,"kneel",1,0,9,7,0,"prone",-1,0,"arm","Pull arms upward"]],
 hl_rope_leverage:[[76,2,0,"grab",1,0,59,4,0,"crouch",-1,0,"","Back towards ropes"],[100,2,0,"ropeBrace",1,0,81,4,0,"sell",-1,0,"","Pull on rope for leverage"],[74,0,0,"guard",-1,0,49,3,0,"guard",1,0,"","Release rope before referee sees"]],

 // Distinct technical holds and pin entries.
 grapple_trip:[[-15,0,0,"crouch",1,0,9,2,0,"guard",-1,0,"","Shoot for lead leg"],[-7,3,0,"kneel",1,0,6,2,4,"fall",-1,35,"leg","Capture leg and drive through"],[-8,5,0,"halfKneel",1,0,22,7,0,"flat",-1,0,"","Trip landing"]],
 rs_side_headlock:[[-1.5,14.5,0,"headlock",1,0,-3.5,-4.5,0,"sideDown",1,0,"ground-head","Gather head from side"],[-5,6,0,"seated",1,0,8,7,0,"sideDown",1,0,"ground-head","Sit beside shoulder and squeeze"],[-5,6,0,"sideDown",1,0,8,7,0,"sideDown",1,0,"ground-head","Maintain side headlock"]],
 rs_front_chancery:[[-16.5,14.5,0,"headlock",1,0,15,-4.5,0,"halfKneel",-1,0,"ground-head","Trap head under arm"],[-7,5,0,"kneel",1,0,5,7,0,"prone",-1,0,"ground-head","Drop weight across neck"],[-6,5,0,"headlock",1,0,5,7,0,"prone",-1,0,"ground-head","Grind front chancery"]],
 rs_seated_chinlock:[[-0.5,-2,0,"kneel",1,0,-7.5,7.5,0,"seated",1,0,"ground-head","Set knee behind shoulder blades"],[-7,5,0,"kneel",1,0,3,6,0,"seated",1,0,"ground-head","Pull chin back over knee"],[-8,5,0,"kneel",1,0,4,6,0,"seated",1,0,"ground-head","Maintain chinlock pressure"]],
 rs_reverse_chinlock:[[-11.5,2,0,"seated",1,0,-8.5,7,0,"seated",1,0,"ground-head","Sit behind rival"],[-8,6,0,"seated",1,0,3,7,0,"seated",1,0,"ground-head","Pull backward from seated base"],[-8,6,0,"bridge",1,0,3,7,0,"seated",1,0,"ground-head","Hold reverse chinlock"]],
 leg_wrench:[[17.5,15.5,0,"kneel",-1,0,17.5,-3.5,0,"flat",1,0,"ground-leg","Isolate bent leg"],[22,9,0,"seated",-1,0,4,7,0,"sideDown",1,0,"ground-leg","Fold leg into lap"],[18,6,0,"seated",-1,0,7,7,0,"sideDown",1,0,"ground-leg","Maintain leg pressure"]],
 grapevine:[[17.5,15.5,0,"kneel",-1,0,17.5,-3.5,0,"flat",1,0,"ground-leg","Catch both legs"],[18,9,0,"tuck",-1,0,1,7,0,"flat",1,0,"ground-leg","Thread legs around opponent"],[15,7,0,"seated",-1,0,4,7,0,"flat",1,0,"ground-leg","Lock intertwined legs"]],
 ch_rolling_wristlock:[[-15.5,3,0,"wrist",1,0,12.5,2,0,"grab",-1,0,"wrist","Secure wrist"],[-1,5,0,"tuck",1,120,8,2,0,"crouch",-1,0,"wrist","Roll beneath trapped arm"],[5,0,0,"wrist",-1,0,-9,2,0,"sell",1,0,"wrist","Rise holding wrist"]],
 pn_inside_cradle:[[-2.5,12.5,0,"headlock",1,0,-1,-7.5,0,"crouch",-1,0,"leg","Hook near leg and head"],[-5,6,0,"tuck",1,0,5,6,0,"tuck",-1,0,"leg","Fold into inside cradle"],[-6.5,16.5,0,"seated",1,0,7,-3.5,0,"flat",-1,0,"leg","Cradle shoulders down"]],
 pn_oconnor:[[-14.5,10.5,0,"waist",1,0,-2,-4,0,"guard",1,0,"rear-waist","Catch waist from behind"],[-10,8,0,"bridge",1,0,5,5,0,"tuck",1,-100,"leg","Roll opponent backwards"],[-9.5,12,0,"seated",1,0,16,1,0,"flat",1,0,"leg","Hold folded legs"]],
 rs_cover_rest:[[-12,5,0,"kneel",1,0,7,7,0,"flat",-1,0,"","Approach grounded rival"],[-8.5,6,0,"pin",1,0,7,7,0,"flat",-1,0,"body","Lay across chest"],[1.5,11.5,0,"pin",1,0,1,1,0,"flat",-1,0,"body","Lateral press"]],
 collar_snap:[[-20,0,0,"guard",1,0,18,2,0,"guard",-1,0,"","Close distance"],[-13.5,1.5,0,"headlock",1,0,11.5,2,0,"crouch",-1,0,"head","Snap head toward clinch"],[-16,0,0,"grab",1,0,8,2,0,"grab",-1,0,"upper-body","Establish clinch"]],

 // Distinct strike preparations, striking limbs and grounded recoveries.
 st_lariat_standing:[[-17,0,0,"lariatArm",1,-20,10,2,0,"guard",-1,0,"","Wind up the arm"],[-14.5,6,0,"lariatArm",1,0,10,-4,0,"sell",-1,0,"strike","Sweep arm across neck"],[0,3,0,"guard",1,0,26,7,0,"flat",-1,0,"","Knockdown landing"]],
 rn_lariat:[[-94,0,0,"ropeBrace",1,0,14,2,0,"guard",-1,0,"","Rebound off ropes"],[-13,7.5,0,"lariatArm",1,0,11.5,-4,0,"sell",-1,0,"strike","Running lariat across neck"],[25,3,0,"run",1,0,37,7,0,"flat",-1,0,"","Knockdown landing"]],
 st_enzuigiri:[[-22,0,0,"guard",1,0,9,2,0,"guard",-1,0,"","Set and pivot"],[-10.5,3,10,"enzuigiri",1,-18,10.5,-1,0,"sell",-1,0,"strike","Swing kick behind head"],[-11,5,0,"halfKneel",1,0,23,7,0,"flat",-1,0,"","Land from turning kick"]],
 st_body_kick:[[-24,0,0,"guard",1,-25,9,2,0,"guard",-1,0,"","Swing the hips back"],[0.5,-6,0,"ribKick",1,0,15,2,0,"sell",-1,0,"strike","Kick across ribs"],[-18,0,0,"guard",1,0,21,2,0,"ribGuard",-1,0,"","Clutch the ribs"]],
 st_knee_strike:[[-60,0,0,"run",1,0,14,2,0,"guard",-1,0,"","Sprint into knee"],[-4,0,9,"runKnee",1,0,12,2,0,"sell",-1,0,"strike","Running knee to jaw"],[11,4,0,"halfKneel",1,0,30,7,0,"flat",-1,0,"","Land on one knee"]],
 st_axe_kick:[[-10,0,0,"axeHigh",1,0,12,2,0,"crouch",-1,0,"","Raise heel high"],[-5.5,-3,0,"axeDown",1,0,18,2,0,"crouch",-1,0,"strike","Bring heel down onto head"],[-8,3,0,"guard",1,0,25,7,0,"flat",-1,0,"","Opponent falls"]],
 st_side_kick:[[-19,0,0,"knee",1,-5,12,2,0,"guard",-1,0,"","Chamber the knee"],[4,-4.5,0,"sideKick",1,0,19.5,2,0,"sell",-1,0,"strike","Extend side kick"],[-19,0,0,"guard",1,0,26,2,0,"fall",-1,-20,"","Pushed back"]],
 gd_headbutt:[[-12,3,0,"crouch",1,0,9,7,0,"flat",-1,0,"","Bend over target"],[6.5,0,0,"headDive",1,0,9,7,0,"flat",-1,0,"strike","Falling headbutt"],[-7,6,0,"kneel",1,0,9,7,0,"flat",-1,0,"","Recover to knees"]],
 gd_ground_pound:[[-5,6,0,"kneel",1,0,9,7,0,"flat",-1,0,"","Mount grounded opponent"],[4,6,0,"mountedFist",1,0,9,7,0,"flat",-1,0,"strike","Mounted punch"],[2,6,0,"kneel",1,0,9,7,0,"flat",-1,0,"","Draw fist back"]],
 gd_fist_drop:[[-10,4,0,"celebrate",1,0,9,7,0,"flat",-1,0,"","Raise clenched fist"],[3,6,0,"fistFall",1,0,9,7,0,"flat",-1,0,"strike","Drop fist onto opponent"],[-4,6,0,"halfKneel",1,0,9,7,0,"flat",-1,0,"","Rise from fist drop"]],

 // Dedicated loading, rotation and landing for named throws.
 sx_belly_back:[[-5.5,4.5,0,"waist",1,0,1.5,-2.5,0,"guard",1,0,"rear-waist","Scoop from behind"],[-8,0,0,"carry",1,-24,2,1,23,"tuck",1,-55,"rear-waist","Lift across hip"],[-14,6,0,"bridge",1,0,-24,7,0,"flat",1,0,"","Fall backwards"]],
 sx_northern:[[-6.5,4.5,0,"waist",1,0,1.5,-1,0,"crouch",-1,0,"upper-body","Head under arm"],[-7,1,0,"lift",1,-30,1,1,26,"tuck",-1,-90,"upper-body","Arch underneath opponent"],[-11,6,0,"bridge",1,0,-22,7,0,"flat",-1,0,"","Northern lights landing into bridge"]],
 sx_dragon:[[-6.5,3,0,"overhead",1,0,2.5,-1,0,"spread",1,0,"head","Full nelson from behind"],[-7,1,0,"lift",1,-35,1,1,25,"spread",1,-110,"head","Full nelson overhead arc"],[-12,7,0,"bridge",1,0,-26,7,0,"flat",1,0,"","Dragon bridge landing"]],
 sx_tiger:[[-16.5,4.5,0,"grab",1,0,8.5,-2.5,0,"headlock",1,0,"arm","Hook both arms behind back"],[-8,1,0,"carry",1,-35,1,1,25,"tuck",1,-120,"arm","Lift trapped arms"],[-13,6,0,"bridge",1,0,-24,7,0,"flat",1,0,"","Tiger suplex bridge landing"]],
 sx_double_underhook:[[-8.5,4.5,0,"grab",1,0,1.5,0.5,0,"crouch",-1,0,"upper-body","Both arms underhooked"],[-6,0,0,"lift",1,-15,2,2,28,"inverted",-1,-35,"upper-body","Lift between locked arms"],[-14,6,0,"flat",1,0,-24,7,0,"flat",-1,0,"","Turn over onto back"]],
 sx_butterfly:[[-10,0,0,"headlock",1,0,5,2,0,"crouch",-1,0,"upper-body","Butterfly lock at shoulders"],[-5,1,0,"lift",1,-25,0,1,29,"tuck",-1,-85,"upper-body","Tuck through butterfly grip"],[-11,7,0,"sideDown",1,0,-26,7,0,"flat",-1,0,"","Roll through butterfly throw"]],
 sx_snap_ddt:[[-5.5,-4.5,0,"headlock",1,0,1.5,6.5,0,"crouch",-1,0,"front-facelock","Quick facelock"],[-5,1,0,"lift",1,-25,2,2,22,"inverted",-1,-85,"front-facelock","Snap backward"],[-5,6,0,"pin",1,0,8,7,0,"flat",-1,0,"","Snap suplex landing into cover"]],
 sx_half_nelson:[[-8.5,-4.5,0,"headlock",1,0,3.5,6.5,0,"guard",1,0,"head","Single arm under neck"],[-6,1,0,"lift",1,-25,2,1,27,"fall",1,-110,"head","Throw over one shoulder"],[-10,7,0,"sideDown",1,0,-30,7,0,"flat",1,0,"","Half nelson landing"]],
 sx_saito:[[-11,0,0,"waist",1,0,4,2,0,"guard",1,0,"rear-waist","Rear side waist grip"],[-6,1,0,"carry",1,-45,1,1,19,"tuck",1,-135,"rear-waist","Drop backwards onto shoulder line"],[-12,7,0,"flat",1,0,-20,7,0,"flat",1,0,"","Upper back landing"]],
 sx_falcon_arrow:[[-5.5,1.5,0,"headlock",1,0,1.5,0.5,0,"crouch",-1,0,"front-facelock","Vertical suplex setup"],[-3,0,0,"overhead",1,0,-2,1,32,"inverted",-1,0,"body","Lift vertically then turn"],[-6,6,0,"seated",1,0,13,7,0,"flat",-1,0,"","Sit out into falcon arrow"]],
 pw_running_powerbomb:[[-44.5,4.5,0,"lift",1,0,-47.5,-3.5,26,"seated",-1,0,"body","Load onto shoulders"],[-9,1,0,"carry",1,0,-3,2,25,"seated",-1,0,"body","Charge with elevated opponent"],[25,6,0,"crouch",1,0,39,7,0,"flat",-1,0,"","Running powerbomb landing"]],
 pw_argentine:[[-5.5,-4.5,0,"crouch",1,0,-0.5,6.5,5,"tuck",-1,0,"upper-body","Load over shoulders"],[-9.5,-1.5,0,"carry",1,0,4.5,5.5,31,"bridge",-1,0,"body","Bend spine across shoulders"],[-7,5,0,"halfKneel",1,0,13,7,0,"flat",-1,0,"","Lower opponent to canvas"]],
 nk_double_arm_ddt:[[-10,1.5,0,"grab",1,0,3.5,2,0,"crouch",-1,0,"upper-body","Trap both arms"],[-5,1,0,"bridge",1,0,3,2,14,"inverted",-1,35,"upper-body","Fall back with trapped arms"],[-10,7,0,"flat",1,0,12,7,0,"prone",-1,0,"","Face first landing"]],
 nk_jumping_neckbreaker:[[-6.5,-3,0,"headlock",1,0,0.5,6.5,0,"guard",1,0,"head","Hook neck from side"],[-5,1,12,"headlock",1,55,5,2,3,"fall",1,35,"head","Jump and turn across neck"],[-8,7,0,"flat",1,0,13,7,0,"flat",1,0,"","Both land"]],

 // Power offence: different loading directions, carried postures and finishes.
 gutbuster:[[-13,0,0,'crouch',1,0,8,2,0,'grab',-1,0,'body-clinch','Catch waist'],[-8,0,0,'carry',1,0,0,0,25,'prone',-1,0,'body','Across chest'],[-7,5,0,'knee',1,0,3,5,10,'prone',-1,0,'body','Drop across knee']],
 pw_double_chop_slam:[[-12,0,0,'grab',1,0,8,2,0,'crouch',-1,0,'body','Scoop body'],[-8,0,0,'overhead',1,0,0,0,33,'prone',-1,0,'body','Raise across shoulders'],[-8,5,0,'halfKneel',1,0,6,6,7,'prone',-1,0,'body','Gutbuster impact']],
 heavy_slam:[[-12,0,0,'waist',1,0,8,2,0,'grab',-1,0,'body-clinch','Secure waist'],[-9,0,0,'lift',1,0,3,0,26,'fall',-1,60,'body','Lift and turn'],[-8,5,0,'kneel',1,0,24,7,0,'flat',-1,0,'','Heavy slam landing']],
 pw_body_slam:[[-15,0,0,'crouch',1,0,7,2,0,'grab',-1,0,'body','Scoop under thigh'],[-9,0,0,'carry',1,0,1,0,28,'flat',-1,105,'upper-body','Turn body over'],[-11,2,0,'guard',1,0,23,7,0,'flat',-1,0,'','Release to canvas']],
 pw_scoop_powerslam:[[-12,0,0,'grab',1,0,7,2,0,'run',-1,0,'body','Catch and scoop'],[-4,0,5,'carry',1,35,5,1,22,'flat',-1,65,'body','Fall forward'],[1,5,0,'pin',1,0,16,6,0,'flat',-1,0,'body','Powerslam landing']],
 pw_sidewalk:[[-10,0,0,'waist',1,0,4,2,0,'guard',1,0,'body','Side waist hold'],[-8,1,0,'carry',1,0,4,1,22,'flat',1,0,'body','Horizontal across hip'],[-7,7,0,'seated',1,0,11,6,0,'flat',1,0,'','Sit-out sidewalk landing']],
 pw_uranage:[[-10,0,0,'grab',1,0,7,2,0,'guard',-1,0,'upper-body','Hook under arm'],[-6,2,5,'lift',1,-25,4,2,25,'fall',-1,-55,'upper-body','Lift sideways'],[-13,6,0,'bridge',1,0,13,7,0,'flat',-1,0,'','Fall backwards']],
 pw_belly_bump:[[-11,0,0,'waist',1,0,9,2,0,'grab',-1,0,'body-clinch','Bearhug'],[-9,1,0,'lift',1,0,5,1,25,'tuck',-1,65,'body-clinch','Pop hips'],[-12,4,0,'guard',1,0,40,5,0,'flat',-1,0,'','Throw clear across canvas']],
 pw_pumphandle:[[-12,0,0,'wrist',1,0,4,2,0,'crouch',1,0,'wrist','Reach between legs'],[-6,1,0,'carry',1,0,3,1,26,'inverted',1,70,'leg','Pumphandle lift'],[-6,7,0,'kneel',1,0,17,6,0,'flat',-1,0,'','Pumphandle landing']],
 pw_side_slam:[[-10,0,0,'waist',1,0,4,2,0,'guard',1,0,'body','Catch at side'],[3,-4,0,'carry',-1,0,1,-1,22,'flat',1,145,'body','Swing around waist'],[7,7,0,'seated',-1,0,-15,7,0,'flat',1,0,'','Side slam landing']],
 pw_tiltawhirl_slam:[[-10,0,0,'grab',1,0,7,2,0,'run',-1,0,'body','Catch running opponent'],[-1,-5,0,'carry',-1,0,2,1,28,'inverted',1,220,'body','Tilt through full arc'],[4,5,0,'kneel',-1,0,-19,7,0,'flat',1,0,'','Tilt-a-whirl landing']],
 pw_lariat_catch:[[-65,0,0,'wrist',1,0,-5,2,0,'run',1,0,'wrist','Send to ropes'],[10,1,0,'chop',1,0,23,1,0,'sell',-1,0,'strike','Catch on rebound'],[15,3,0,'guard',1,0,38,7,0,'flat',-1,0,'','Rebound knockdown']],
 pw_slam_catch:[[-12,0,0,'grab',1,0,17,2,18,'spread',-1,0,'','Receive airborne opponent'],[-7,0,0,'carry',1,0,3,1,24,'flat',-1,0,'body','Catch across arms'],[-4,6,0,'pin',1,0,17,7,0,'flat',-1,0,'','Catch slam landing']],
 pw_powerslam_corner:[[56,-20,0,'guard',1,0,89,-30,0,'run',-1,0,'','Wait outside corner'],[64,-16,0,'carry',-1,0,61,-16,24,'flat',1,50,'body','Catch out of corner'],[26,4,0,'pin',-1,0,10,6,0,'flat',1,0,'','Drive to mat']],
 pw_shoulder_tackle_power:[[-65,0,0,'run',1,0,21,3,0,'guard',-1,0,'','Build speed'],[6,1,0,'headbutt',1,0,20,3,0,'sell',-1,0,'body','Drive shoulder through'],[27,3,0,'run',1,0,43,7,0,'flat',-1,0,'','Opponent down']],
 // Suplex variations.
 sx_belly_belly:[[-11,0,0,'waist',1,0,8,2,0,'grab',-1,0,'body-clinch','Chest to chest'],[-6,0,0,'lift',1,0,2,0,28,'inverted',-1,-45,'body-clinch','Arch and lift'],[-17,5,0,'bridge',1,0,-34,7,0,'flat',-1,0,'','Overhead landing']],
 sx_exploder:[[-12,0,0,'grab',1,0,7,2,0,'crouch',-1,0,'leg','Hook near thigh'],[-9,0,0,'lift',1,0,2,0,26,'tuck',-1,85,'leg','Explode sideways'],[-15,5,0,'bridge',1,0,28,7,0,'flat',-1,0,'','Exploder landing']],
 sx_side:[[-12,0,0,'waist',1,0,3,2,0,'guard',1,0,'body','Side grip'],[-8,0,0,'lift',1,0,1,1,24,'fall',1,95,'body','Lift from side'],[-14,6,0,'sideDown',1,0,12,7,0,'flat',1,0,'','Side suplex landing']],
 sx_overhead:[[-12,0,0,'waist',1,0,8,2,0,'grab',-1,0,'body-clinch','Lower hips'],[-7,0,0,'overhead',1,0,1,0,35,'inverted',-1,135,'body','Launch overhead'],[-14,4,0,'bridge',1,0,-57,6,0,'flat',-1,0,'','Long throw landing']],
 sx_tbone:[[-11,0,0,'grab',1,0,6,2,0,'guard',1,0,'upper-body','Hook side and leg'],[-8,0,0,'carry',1,0,4,0,28,'tuck',1,125,'leg','Lift across shoulder'],[-9,6,0,'seated',1,0,24,7,0,'flat',-1,0,'','T-bone landing']],
 // Strike variations, including multiple actual hits.
 st_palm:[[-18,0,0,'guard',1,0,13,2,0,'guard',-1,0,'','Open hand ready'],[-10,0,0,'punch',1,0,7,2,0,'sell',-1,0,'strike','Palm to face'],[-20,0,0,'neutral',1,0,27,2,0,'sell',-1,0,'','Head snaps back']],
 st_mongolian:[[-13,0,0,'overhead',1,0,11,2,0,'guard',-1,0,'','Raise both arms'],[-9,0,0,'grab',1,0,5,2,0,'crouch',-1,0,'strike','Double neck chop'],[-14,0,0,'neutral',1,0,20,3,0,'sell',-1,0,'','Neck recoil']],
 st_throat_thrust:[[-15,0,0,'guard',1,0,10,2,0,'guard',-1,0,'','Hide thrust'],[-10,0,0,'punch',1,0,7,2,0,'sell',-1,0,'strike','Throat thrust'],[-17,0,0,'neutral',1,0,24,3,0,'crouch',-1,0,'','Clutch throat']],
 st_ripcord:[[-16,0,0,'wrist',1,-15,6,2,0,'run',-1,15,'wrist','Yank by the wrist'],[-9,0,0,'chop',1,0,8,2,0,'sell',-1,0,'strike','Short-range lariat'],[-16,2,0,'guard',1,0,27,7,0,'sideDown',-1,0,'','Spun to the mat']],
 st_rolling_koppu:[[-19,0,0,'guard',-1,-15,12,2,0,'guard',-1,0,'','Turn the back'],[-7,0,0,'chop',-1,0,8,2,0,'sell',-1,0,'strike','Rolling chop'],[-23,3,0,'guard',1,0,24,4,0,'sideDown',-1,0,'','Dropped']],
 st_backhand:[[-15,0,0,'chop',-1,20,11,2,0,'guard',-1,0,'','Arm across the body'],[-10,0,0,'chop',-1,0,7,2,0,'sell',-1,0,'strike','Backhand across chest'],[-18,1,0,'guard',1,0,23,2,0,'sell',-1,-25,'','Head turned']],
 st_open_slap:[[-14,0,0,'spread',1,0,10,2,0,'guard',-1,0,'','Open palm'],[-10,0,0,'chop',1,0,5,2,0,'sell',-1,0,'strike','Slap to face'],[-17,0,0,'guard',1,0,15,2,0,'sell',-1,25,'','Stunned']],
 st_double_chop:[[-14,0,0,'spread',1,-10,12,2,0,'guard',-1,0,'','Arms swung wide'],[-8,0,0,'grab',1,8,9,3,0,'sell',-1,-15,'strike','Double chop to the chest'],[-16,0,0,'neutral',1,0,24,4,0,'ribGuard',-1,0,'','Chest stings']],
 st_eye_rake:[[-12,0,0,'grab',1,0,8,2,0,'guard',-1,0,'head','Reach across face'],[-8,0,0,'wrist',1,0,7,2,0,'sell',-1,0,'strike','Rake eyes'],[-21,0,0,'neutral',1,0,22,2,0,'crouch',-1,0,'','Opponent covers eyes']],
 // Heel tactics should not all look like the same illegal punch.
 false_handshake:[[-15,0,0,'wrist',1,0,16,2,0,'guard',-1,0,'','Offer hand'],[-12,0,0,'wrist',1,0,12,2,0,'wrist',-1,0,'wrist','Tentative handshake'],[-20,0,0,'guard',1,0,20,2,0,'guard',-1,0,'','Pull back suspiciously']],
 hl_hair_pull:[[-10,0,0,'grab',1,0,6,2,0,'crouch',-1,0,'head','Grab hair'],[-27,-3,0,'run',-1,0,-11,-2,0,'sell',-1,0,'head','Drag by hair'],[-35,-6,0,'guard',1,0,-19,-4,0,'sell',-1,0,'','Release under warning']],
 hl_ref_argue:[[-22,0,0,'neutral',-1,0,20,2,0,'halfKneel',-1,0,'','Turn away from opponent'],[-29,-8,0,'celebrate',-1,0,22,4,0,'kneel',-1,0,'','Protest count'],[-25,-4,0,'spread',-1,0,24,2,0,'guard',-1,0,'','Opponent recovers']],
 hl_thumb:[[-12,0,0,'guard',1,0,10,2,0,'guard',-1,0,'','Conceal hand'],[-9,0,0,'punch',1,0,7,2,0,'sell',-1,0,'strike','Thumb to eye'],[-20,0,0,'neutral',1,0,24,2,0,'crouch',-1,0,'','Look away innocently']],
 hl_low_blow_tease:[[-14,0,0,'spread',1,0,13,2,0,'guard',-1,0,'','Distract opponent'],[-8,0,0,'kick',1,0,9,2,0,'halfKneel',-1,0,'strike','Kick to knee'],[-19,0,0,'guard',1,0,23,2,0,'sell',-1,0,'','Opponent limps']],
 hl_mock:[[-26,0,0,'neutral',1,0,24,2,0,'guard',-1,0,'','Pause and stare'],[-26,0,0,'celebrate',1,0,24,2,0,'guard',-1,0,'','Mock signature pose'],[-23,0,0,'spread',1,0,20,2,0,'guard',-1,0,'','Invite reaction']],
 hl_choke_shirt:[[-12,0,0,'wrist',1,0,9,2,0,'guard',-1,0,'','Unwrap tape'],[-9,0,0,'headlock',1,0,5,2,0,'sell',-1,0,'head','Choke with tape'],[-18,0,0,'neutral',1,0,19,2,0,'crouch',-1,0,'','Hide tape']],
 hl_bite:[[-10,0,0,'grab',1,0,8,2,0,'guard',-1,0,'head','Hold forehead'],[-6,0,0,'headbutt',1,0,4,2,0,'sell',-1,0,'head','Lean in and bite'],[-18,0,0,'guard',1,0,22,2,0,'sell',-1,0,'','Release at warning']],
 hl_rake:[[-10,0,0,'grab',1,0,8,2,0,'guard',-1,0,'head','Reach for face'],[-8,0,0,'chop',1,0,7,2,0,'sell',-1,0,'strike','Rake across eyes'],[-17,0,0,'neutral',1,0,22,2,0,'crouch',-1,0,'','Opponent recoils']],
 hl_fake_injury:[[-22,0,0,'halfKneel',1,0,18,2,0,'guard',-1,0,'','Clutch knee'],[-17,0,0,'kneel',1,0,4,2,0,'crouch',-1,0,'','Opponent checks injury'],[-9,0,0,'punch',1,0,8,2,0,'sell',-1,0,'strike','Surprise attack']],
 hl_beg:[[36,-9,0,'spread',-1,0,5,2,0,'guard',1,0,'','Back away'],[65,-24,0,'kneel',-1,0,31,-8,0,'guard',1,0,'','Plead for mercy'],[72,-26,0,'ropeBrace',-1,0,37,-9,0,'guard',1,0,'','Stay in corner']],
 hl_strut:[[-25,0,0,'neutral',1,0,25,2,0,'guard',-1,0,'','Turn to crowd'],[6,-16,0,'celebrate',1,0,25,2,0,'guard',-1,0,'','Strut across ring'],[37,-4,0,'spread',-1,0,4,2,0,'guard',1,0,'','Turn back']],
 // Distinct grounded rest holds.
 rs_armbar_rest:[[-14,5,0,'seated',1,0,7,7,0,'flat',-1,0,'ground-arm','Take arm'],[-8,5,0,'seated',1,0,9,7,0,'sideDown',-1,0,'ground-arm','Lean against elbow'],[-9,5,0,'seated',1,0,9,7,0,'flat',-1,0,'ground-arm','Rest armbar']],
 rs_body_scissors:[[-11,5,0,'seated',1,0,7,7,0,'seated',1,0,'ground-back','Sit behind'],[-9,7,0,'seated',1,0,2,7,0,'seated',1,0,'body','Wrap legs around waist'],[-9,7,0,'seated',1,0,2,7,0,'sideDown',1,0,'body','Hold scissors']],
 rs_nerve_hold:[[-8,2,0,'kneel',1,0,6,6,0,'seated',1,0,'upper-body','Kneel behind'],[-7,3,0,'grab',1,0,5,7,0,'seated',1,0,'head','Press base of neck'],[-8,3,0,'kneel',1,0,5,7,0,'seated',1,0,'head','Maintain nerve hold']],
 rs_hammerlock_mat:[[-9,3,0,'kneel',1,0,8,7,0,'prone',1,0,'ground-arm','Fold arm behind'],[-4,4,0,'lowStrike',1,0,8,7,0,'prone',1,0,'ground-arm','Weight on shoulder'],[-5,4,0,'kneel',1,0,8,7,0,'prone',1,0,'ground-arm','Keep arm trapped']],
 rs_mat_stretch:[[-15,5,0,'kneel',1,0,7,7,0,'sideDown',-1,0,'ground-arm','Take wrist'],[-17,6,0,'seated',1,0,7,7,0,'flat',-1,0,'ground-arm','Lean away and stretch'],[-19,6,0,'seated',1,0,7,7,0,'flat',-1,0,'ground-arm','Maintain extension']],
 rs_wrist_mat:[[-8,3,0,'kneel',1,0,7,7,0,'flat',-1,0,'ground-arm','Plant knee by wrist'],[-5,5,0,'lowStrike',1,0,7,7,0,'flat',-1,0,'ground-arm','Press wrist down'],[-6,5,0,'kneel',1,0,7,7,0,'flat',-1,0,'ground-arm','Hold wrist']],
 rs_leg_lace:[[-14,5,0,'seated',1,0,12,7,0,'flat',-1,0,'ground-leg','Collect ankles'],[-8,5,0,'seated',1,0,8,7,0,'sideDown',-1,0,'ground-leg','Cross trapped legs'],[-10,6,0,'bridge',1,0,8,7,0,'flat',-1,0,'ground-leg','Lean back']],
 // Defensive reversals: the original defender is the active wrestler.
 headlock_escape:[[-8,0,0,'headlock',1,0,8,2,0,'crouch',1,0,'','Trapped head'],[-6,2,0,'sell',1,0,5,4,0,'bridge',1,0,'','Bridge under pressure'],[12,1,0,'crouch',-1,0,-4,0,0,'headlock',-1,0,'head','Reverse headlock']],
 wrist_escape:[[-10,0,0,'wrist',1,0,9,2,0,'grab',-1,0,'','Wrist trapped'],[-8,0,0,'grab',1,0,3,4,8,'tuck',-1,115,'','Roll under arm'],[12,2,0,'sell',-1,0,-5,0,0,'wrist',1,0,'wrist','Reverse wrist control']],
 elbow_escape:[[-10,0,0,'wrist',1,0,5,2,0,'crouch',1,0,'','Hammerlock pressure'],[-7,0,0,'sell',1,0,6,2,0,'elbow',-1,0,'strike','Back elbow escape'],[-18,0,0,'sell',1,0,17,2,0,'guard',-1,0,'','Face opponent']],
 waist_escape:[[-9,0,0,'waist',1,0,5,2,0,'guard',1,0,'','Waist grip'],[-7,0,0,'grab',1,0,3,-5,0,'wrist',-1,0,'','Peel fingers and spin'],[12,0,0,'guard',1,0,-2,2,0,'waist',1,0,'rear-waist','Take the back']],
 counter_strike:[[-16,0,0,'punch',1,0,9,2,0,'crouch',-1,0,'','Duck incoming strike'],[-9,0,0,'sell',1,0,5,2,0,'elbow',-1,0,'strike','Counter elbow'],[-23,0,0,'sell',1,0,18,2,0,'guard',-1,0,'','Defender takes control']],
 finish_counter:[[-10,0,0,'grab',1,0,8,2,0,'crouch',-1,0,'','Escape finish grip'],[-9,0,0,'sell',1,0,4,2,0,'elbow',-1,0,'strike','Elbow out of finish'],[-22,1,0,'sell',1,0,17,2,0,'guard',-1,0,'','Counter stance']],
 rebound_counter:[[-45,0,0,'run',1,0,12,2,0,'guard',-1,0,'','Read the rebound'],[-2,0,0,'run',1,0,7,13,0,'guard',-1,0,'','Sidestep the rush'],[39,0,0,'sell',1,0,8,7,0,'guard',1,0,'','Attacker stumbles past']],
 handstand_escape:[[-10,0,0,'wrist',1,0,8,2,0,'crouch',-1,0,'','Trapped arm'],[-7,0,0,'grab',1,0,5,4,0,'inverted',-1,0,'','Handstand through grip'],[18,1,0,'guard',-1,0,-12,4,0,'guard',1,0,'','Land free']],
 quiet_reversal:[[-11,0,0,'grab',1,0,10,2,0,'guard',-1,0,'','Wait for grip'],[-8,0,0,'grab',1,0,4,-12,0,'crouch',1,0,'','Step around flank'],[10,0,0,'guard',1,0,-3,2,0,'waist',1,0,'rear-waist','Take quiet control']],
 last_second_counter:[[-12,0,0,'lift',1,0,6,2,0,'crouch',-1,0,'','Recognise setup'],[-8,0,0,'sell',1,0,4,2,0,'wrist',-1,0,'wrist','Turn last-second grip'],[-22,1,0,'sell',1,0,12,2,0,'guard',-1,0,'','Reset in control']]
 };

 // Rope exchanges are staged at the actual projected side ropes, not the
 // old generic centre-ring recoil. Screen-space support stays in the ring.
 // Third coverage pass: specific holds, acrobatics and running offence.
 Object.assign(coverageMoves,{
 sm_armbar:[[-12,4,0,'seated',1,0,9,6,0,'flat',-1,0,'ground-arm','Collect extended arm'],[-3,4,0,'seated',1,0,8,6,0,'sideDown',-1,0,'ground-arm','Legs across shoulder'],[-6,5,0,'bridge',1,0,8,6,0,'flat',-1,0,'ground-arm','Extend arm across hips']],
 sm_anaconda:[[-8,3,0,'kneel',1,0,8,6,0,'prone',-1,0,'ground-head','Thread arm under neck'],[-5,5,0,'sideDown',1,0,7,6,0,'sideDown',-1,0,'ground-head','Roll into arm-trap choke'],[-5,6,0,'sideDown',1,0,8,7,0,'sideDown',-1,0,'ground-head','Squeeze trapped arm and neck']],
 sm_cobra:[[-10,4,0,"kneel",1,0,8,6,0,"seated",1,0,"ground-arm","Draw arm across throat"],[2,8,0,"seated",1,0,5,6,0,"seated",1,0,"ground-head","Lock cobra clutch"],[1,11,0,"kneel",1,0,6,6,0,"sideDown",1,0,"ground-head","Maintain clutch"]],
 sm_wristlock_ground:[[-12,5,0,'kneel',1,0,8,6,0,'flat',-1,0,'wrist','Isolate hand'],[-6,4,0,'lowStrike',1,0,8,6,0,'flat',-1,0,'wrist','Fold wrist back'],[-8,5,0,'kneel',1,0,8,6,0,'flat',-1,0,'wrist','Keep wrist bent']],
 sm_rings:[[-14,5,0,'kneel',1,0,14,7,0,'flat',-1,0,'ground-leg','Collect both legs'],[-8,5,0,'seated',1,0,10,7,0,'flat',-1,0,'ground-leg','Separate legs'],[-10,5,0,'bridge',1,0,10,7,0,'flat',-1,0,'ground-leg','Lean into stretch']],
 sm_ankle_lock:[[-15,5,0,'kneel',1,0,12,6,0,'prone',-1,0,'ground-leg','Take ankle'],[-13,4,0,'crouch',1,0,12,6,0,'prone',-1,0,'ground-leg','Raise lower leg'],[-12,4,0,'guard',1,0,12,6,0,'prone',-1,0,'ground-leg','Twist ankle']],
 sm_heel_hook:[[-12,5,0,'seated',1,0,10,7,0,'flat',-1,0,'ground-leg','Trap leg between thighs'],[-8,6,0,'sideDown',1,0,10,7,0,'sideDown',-1,0,'ground-leg','Hook heel'],[-11,6,0,'sideDown',1,0,10,7,0,'sideDown',-1,0,'ground-leg','Rotate heel']],
 sm_kneebar:[[-12,5,0,'seated',1,0,10,7,0,'flat',-1,0,'ground-leg','Collect knee'],[-6,5,0,'flat',1,0,10,7,0,'flat',-1,0,'ground-leg','Clamp knee with thighs'],[-8,5,0,'bridge',1,0,10,7,0,'flat',-1,0,'ground-leg','Extend hips into kneebar']],
 sm_toe_hold:[[-14,5,0,'kneel',1,0,12,7,0,'flat',-1,0,'ground-leg','Fold foot towards knee'],[-10,5,0,'seated',1,0,10,7,0,'sideDown',-1,0,'ground-leg','Twist toes'],[-10,5,0,'kneel',1,0,10,7,0,'sideDown',-1,0,'ground-leg','Hold folded leg']],
 sm_boston:[[-13,5,0,'grab',1,0,9,6,0,'flat',-1,0,'ground-leg','Collect both ankles'],[-4,5,0,'crouch',-1,0,7,6,0,'sideDown',1,0,'ground-leg','Turn opponent over'],[-4,5,0,'seated',-1,0,11,6,0,'prone',1,0,'ground-leg','Sit back into crab']],
 sm_single_crab:[[-14,5,0,"kneel",1,0,12,7,0,"flat",-1,0,"ground-leg","Select one leg"],[-15,11,0,"crouch",-1,0,8,7,0,"sideDown",1,0,"ground-leg","Turn over single leg"],[-15,11,0,"halfKneel",-1,0,10,7,0,"prone",1,0,"ground-leg","Pull one leg back"]],
 sm_sharpshooter:[[-13,5,0,"grab",1,0,10,7,0,"flat",-1,0,"ground-leg","Step between legs"],[-13,11,0,"crouch",-1,0,8,7,0,"sideDown",1,0,"ground-leg","Cross legs and pivot"],[-5,5,0,"kneel",-1,0,12,7,0,"prone",1,0,"ground-leg","Lean back on crossed legs"]],
 sm_cloverleaf:[[-13,5,0,"kneel",1,0,10,7,0,"flat",-1,0,"ground-leg","Fold ankles together"],[-7,11,0,"lift",-1,0,8,7,0,"sideDown",1,0,"ground-leg","Turn folded legs"],[-7,8,0,"crouch",-1,0,12,7,0,"prone",1,0,"ground-leg","Pull cloverleaf upright"]],
 sm_figure_four:[[-12,5,0,'kneel',1,0,12,6,0,'flat',-1,0,'ground-leg','Step over leg'],[-5,5,0,'seated',1,0,10,6,0,'flat',-1,0,'ground-leg','Cross ankles into figure four'],[-8,5,0,'flat',1,0,12,6,0,'flat',-1,0,'ground-leg','Lie back and apply pressure']],
 sm_deathlock:[[-10,5,0,'kneel',1,0,10,6,0,'prone',-1,0,'ground-leg','Weave ankles'],[-5,5,0,'halfKneel',1,0,9,6,0,'prone',-1,0,'ground-leg','Step through trapped legs'],[-5,5,0,'bridge',1,0,10,6,0,'prone',-1,0,'ground-leg','Fall back into deathlock']],
 sm_sleeper:[[-8,0,0,"headlock",1,0,7,1,0,"sell",1,0,"head","Rear sleeper grip"],[-11,-2,0,"kneel",1,0,7,6,0,"seated",1,0,"ground-head","Sink to canvas"],[-15,1,0,"seated",1,0,7,6,0,"sideDown",1,0,"ground-head","Arm weakens"]],
 sm_chinlock:[[-8,4,0,'kneel',1,0,6,6,0,'seated',1,0,'ground-head','Sit behind chin'],[-5,4,0,'seated',1,0,7,6,0,'seated',1,0,'ground-head','Draw chin back'],[-7,4,0,'seated',1,0,7,6,0,'seated',1,0,'ground-head','Keep chinlock']],
 sm_dragon_sleeper:[[-7,3,0,'kneel',1,0,6,6,0,'seated',1,0,'ground-head','Hook inverted head'],[-5,4,0,'headlock',1,0,6,6,0,'bridge',1,0,'ground-head','Bend neck backward'],[-5,4,0,'kneel',1,0,6,6,0,'bridge',1,0,'ground-head','Maintain dragon sleeper']],
 running_headscissors:[[-47,0,0,'run',1,0,17,2,0,'run',-1,0,'','Meet running opponent'],[-2,0,23,'doublekick',1,85,8,2,0,'crouch',-1,0,'head','Scissor head'],[12,6,0,'seated',1,0,-24,7,0,'flat',-1,0,'','Throw over']],
 lc_headscissors:[[-12,0,0,'grab',1,0,7,2,0,'guard',-1,0,'','Leap onto shoulder'],[1,-5,21,'doublekick',-1,170,6,2,0,'sell',-1,0,'head','Swing around body'],[-12,7,0,'kneel',-1,0,23,7,0,'flat',-1,0,'','Headscissors landing']],
 lc_arm_drag_wheel:[[-20,0,0,'wrist',1,0,8,2,0,'grab',-1,0,'wrist','Take wrist'],[-3,-5,9,'inverted',1,90,7,2,10,'fall',-1,55,'wrist','Cartwheel under arm'],[13,6,0,'kneel',1,0,-20,7,0,'flat',-1,0,'','Arm drag landing']],
 lc_tornillo:[[-30,0,0,'crouch',1,0,20,2,0,'guard',-1,0,'','Load spinning leap'],[-3,1,34,'tuck',1,245,17,2,0,'guard',-1,0,'','Corkscrew flight'],[8,5,0,'pin',1,0,20,7,0,'flat',-1,0,'body','Tornillo landing']],
 lc_dropkick_flip:[[-17,0,0,'crouch',1,0,17,2,0,'guard',-1,0,'','Backflip preparation'],[-30,0,22,'tuck',1,-180,17,2,0,'guard',-1,0,'','Backflip away'],[1,3,10,'doublekick',1,0,16,3,0,'sell',-1,0,'strike','Dropkick on return']],
 lc_wheelbarrow:[[-18,0,0,'run',1,0,8,2,0,'guard',1,0,'','Approach from behind'],[-3,1,17,'doublekick',1,0,8,2,0,'crouch',1,0,'body','Hook waist with legs'],[5,6,0,'seated',1,0,24,7,0,'prone',1,0,'','Face-first bulldog landing']],
 lc_head_kick:[[-17,0,0,'guard',1,0,13,2,0,'guard',-1,0,'','Step in'],[-6,0,3,'kick',1,0,8,2,0,'sell',-1,0,'strike','High kick'],[-18,3,0,'guard',1,0,27,7,0,'flat',-1,0,'','Opponent down']],
 rn_hip_attack:[[-68,0,0,'run',1,0,17,2,0,'guard',-1,0,'','Run from ropes'],[-4,1,10,'seated',-1,0,9,2,0,'sell',-1,0,'body','Turn hips into opponent'],[8,5,0,'seated',-1,0,25,7,0,'flat',-1,0,'','Hip attack landing']],
 rn_cannonball_mid:[[-54,0,0,'run',1,0,19,2,0,'seated',-1,0,'','Charge seated opponent'],[-3,2,23,'tuck',1,180,16,4,0,'seated',-1,0,'','Forward cannonball'],[7,6,0,'seated',1,0,22,7,0,'flat',-1,0,'body','Cannonball landing']],
 rn_bicycle_knee:[[-53,0,0,'run',1,0,18,2,0,'guard',-1,0,'','Run in'],[-16,1,14,'run',1,0,15,2,0,'guard',-1,0,'','Switch legs in air'],[-3,2,8,'knee',1,0,11,2,0,'sell',-1,0,'strike','Bicycle knee']],
 rn_knee:[[-65,0,0,'run',1,0,20,2,0,'guard',-1,0,'','Run from ropes'],[-6,1,3,'knee',1,0,10,2,0,'sell',-1,0,'strike','Running knee contact'],[15,4,0,'guard',1,0,31,7,0,'flat',-1,0,'','Knee knockdown']],
 rn_elbow:[[-62,0,0,'run',1,0,19,2,0,'guard',-1,0,'','Accelerate'],[-6,1,0,'elbow',1,0,8,2,0,'sell',-1,0,'strike','Running elbow'],[18,4,0,'guard',1,0,32,7,0,'flat',-1,0,'','Opponent falls']],
 rn_flying_shoulder:[[-59,0,0,'run',1,0,18,2,0,'guard',-1,0,'','Run in'],[-4,1,17,'headbutt',1,65,11,2,0,'sell',-1,0,'body','Airborne shoulder block'],[8,5,0,'prone',1,0,25,7,0,'flat',-1,0,'','Both land']],
 ch_single_leg:[[-16,0,0,'crouch',1,0,10,2,0,'guard',-1,0,'','Change levels'],[-6,2,0,'kneel',1,0,6,2,8,'sell',-1,0,'leg','Lift single leg'],[-2,5,0,'kneel',1,0,23,7,0,'flat',-1,0,'','Single-leg finish']],
 ch_double_leg:[[-22,0,0,'crouch',1,0,12,2,0,'guard',-1,0,'','Shoot below hips'],[-4,2,0,'lowStrike',1,0,7,2,10,'fall',-1,15,'body','Drive through both legs'],[4,5,0,'pin',1,0,23,7,0,'flat',-1,0,'','Follow to mat']],
 ankle_pick:[[-14,0,0,'grab',1,0,11,2,0,'guard',-1,0,'','Feint high'],[-7,3,0,'halfKneel',1,0,8,3,0,'fall',-1,30,'leg','Pick ankle'],[-9,5,0,'kneel',1,0,21,7,0,'flat',-1,0,'ground-leg','Keep ankle trapped']],
 gd_senton:[[-14,4,0,'crouch',-1,0,8,7,0,'flat',-1,0,'','Turn back to target'],[0,4,20,'tuck',-1,90,8,7,0,'flat',-1,0,'','Drop backwards'],[3,6,0,'flat',-1,0,8,7,0,'flat',-1,0,'body','Back senton landing']],
 gd_splash:[[-12,4,0,'crouch',1,0,8,7,0,'flat',-1,0,'','Spring from standing'],[1,4,17,'spread',1,65,8,7,0,'flat',-1,0,'','Spread body'],[5,6,0,'prone',1,0,8,7,0,'flat',-1,0,'body','Splash landing']],
 gd_dragon_screw_ground:[[-13,5,0,'kneel',1,0,12,7,0,'flat',-1,0,'ground-leg','Trap ankle'],[-5,5,0,'sideDown',1,0,10,7,0,'sideDown',-1,0,'ground-leg','Rotate trapped leg'],[-7,5,0,'kneel',1,0,12,7,0,'sideDown',-1,0,'ground-leg','Release torque']]
 });
 const ropeMoveIds=new Set(['shove_ropes','rope_run','rope_rebound','rp_hangman','rp_slingshot','rp_drop_kick_ropes','rp_tiger_feint','rp_ropes_choke','rp_rebound_lariat','rp_springboard_feint','rp_second_rope_elbow','rp_skin_cat','rp_rope_hang','hl_stall','hl_distraction_apron','gd_choke_ropes']);
 const comboIds=new Set(['sx_rolling_german','st_jab','st_fighting_spirit','hope_elbows','hope_elbows_standing','fr_no_sell','fr_double_clothesline','double_down_count']);
 function coverageRopeFrames(id){
  const a=(x,y,p,z=0,f=1,rot=0)=>arenaRoot(x,y,p,f,z,rot),d=(x,y,p,z=0,f=-1,rot=0)=>a(x,y,p,z,f,rot),Ff=(t,a,d,c,stage,owner='a')=>({...F(t,a,d,c,stage),owner});
  const left=a(287,280,'guard'),right=d(683,280,'guard'),center=a(477,282,'guard'),opp=d(510,282,'guard'),near=d(676,280,'sell');
  // A rebound has a stationary loading/turn beat followed by a
  // dedicated running span. Do not mirror the runner mid-ring.
  const run=(side,key)=>({...key,runSide:side});
  if(id==='shove_ropes')return [
   Ff(.15,a(660,280,'headlock'),d(675,280,'grab'),'head','Headlock at rope'),
   Ff(.24,a(630,280,'run',0,-1),d(675,280,'grab'),'','Push free'),
   run('a',Ff(.61,a(290,280,'ropeBrace',0,-1),d(580,280,'guard'),'','Load opposite ropes')),
   Ff(.67,a(290,280,'ropeBrace',0,1),d(580,280,'guard'),'','Turn at ropes'),
   run('a',Ff(.91,a(450,280,'guard'),d(550,280,'guard'),'','Return to centre'))];
  if(id==='rope_run')return [
   Ff(.16,a(465,280,'wrist'),d(487,280,'run',0,1),'wrist','Whip opponent'),
   Ff(.23,a(465,280,'guard'),d(500,280,'run',0,1),'','Release wrist'),
   run('d',Ff(.49,a(465,280,'guard'),d(682,280,'ropeBrace',0,1),'','Load side rope')),
   Ff(.55,a(465,280,'guard'),d(682,280,'ropeBrace',0,-1),'','Turn at ropes'),
   run('d',Ff(.88,a(420,280,'guard'),d(510,280,'guard',0,-1),'','Return to centre'))];
  if(id==='rope_rebound')return [
   run('a',Ff(.15,a(290,280,'ropeBrace',0,-1),d(530,285,'guard'),'','Approach first rope')),
   Ff(.19,a(290,280,'ropeBrace',0,1),d(530,285,'guard'),'','Turn at first rope'),
   run('a',Ff(.43,a(680,280,'ropeBrace',0,1),d(540,300,'guard'),'','Run to far rope')),
   Ff(.47,a(680,280,'ropeBrace',0,-1),d(540,300,'guard'),'','Turn at far rope'),
   run('a',Ff(.71,a(290,280,'ropeBrace',0,-1),d(470,302,'guard'),'','Sprint back to rope')),
   Ff(.75,a(290,280,'ropeBrace',0,1),d(470,302,'guard'),'','Turn at near rope'),
   run('a',Ff(.93,a(475,280,'guard'),d(520,302,'guard'),'','Return to centre'))];
  if(id==='rp_hangman')return [Ff(.20,a(640,280,'headlock'),near,'head','Draw head to rope'),Ff(.53,a(655,280,'kneel'),d(683,280,'fall',13,1),'head','Neck over top rope'),Ff(.68,a(649,280,'halfKneel'),d(673,282,'sell',5,1),'','Rebound away from top rope'),Ff(.83,a(640,280,'guard'),d(650,285,'sell'),'','Release neck from rope')];
  if(id==='rp_slingshot')return [Ff(.20,a(650,280,'grab'),d(668,280,'flat'),'leg','Take legs at ropes'),Ff(.49,a(652,280,'kneel'),d(683,280,'tuck',10,1),'leg','Slingshot into bottom rope'),Ff(.80,a(630,280,'seated'),d(658,282,'sideDown'),'','Recoil from rope')];
  if(id==='rp_drop_kick_ropes')return [Ff(.18,a(560,280,'run'),d(682,280,'fall',5,1),'','Drape opponent on rope'),Ff(.35,a(613,280,'tuck',10),d(682,280,'fall',5,1),'','Leap and chamber both boots'),Ff(.51,a(642,280,'doublekick',16),d(682,280,'sell',5,1),'strike','Dropkick against middle rope'),Ff(.82,a(628,280,'sideDown'),d(650,281,'sell'),'','Both recoil')];
  if(id==='rp_tiger_feint')return [Ff(.19,a(650,280,'grab'),d(610,280,'guard',0,1),'','Take rope'),Ff(.49,a(686,280,'doublekick',12,-1,40),d(628,280,'sell',0,1),'','Swing feet through rope without contact'),Ff(.65,a(677,280,'tuck',8,-1,20),d(610,280,'guard',0,1),'','Retract legs through rope'),Ff(.84,a(657,280,'guard',0,-1),d(595,280,'sell',0,1),'','Return inside')];
  if(id==='rp_ropes_choke'||id==='rp_rope_hang')return [Ff(.18,a(641,280,'grab'),d(670,280,'guard',0,1),'upper-body','Position opponent at rope'),Ff(.45,a(652,280,id==='rp_rope_hang'?'wrist':'headlock'),d(683,280,id==='rp_rope_hang'?'spread':'fall',5,1),id==='rp_rope_hang'?'wrist':'head',id==='rp_rope_hang'?'Trap arms in ropes':'Pressure across middle rope'),Ff(.67,a(654,280,id==='rp_rope_hang'?'punch':'headlock'),d(683,280,'sell',5,1),id==='rp_rope_hang'?'strike':'head',id==='rp_rope_hang'?'Strike trapped opponent':'Referee counts'),Ff(.86,a(630,280,'guard'),d(657,280,'sell'),'','Release rope pressure')];
  if(id==='rp_rebound_lariat')return [run('a',Ff(.19,a(287,280,'ropeBrace',0,-1),opp,'','Hit side rope')),Ff(.25,a(287,280,'ropeBrace',0,1),opp,'','Turn at ropes'),run('a',Ff(.45,a(385,280,'run'),opp,'','Run off rope')),Ff(.64,a(477,280,'chop'),d(505,282,'sell'),'strike','Rebound lariat contact'),Ff(.84,a(525,280,'guard'),d(550,282,'flat'),'','Lariat landing')];
  if(id==='rp_springboard_feint')return [Ff(.18,a(672,280,'grab',0,-1),d(609,280,'guard',0,1),'','Step towards apron'),Ff(.43,a(699,280,'ropeCrouch',5,-1),d(640,280,'run',0,1),'','Fake springboard from apron'),Ff(.65,a(660,280,'kick',5,-1),d(631,280,'sell',0,1),'strike','Kick instead of dive'),Ff(.85,a(650,280,'guard',0,-1),d(600,280,'sell',0,1),'','Return to canvas')];
  if(id==='rp_second_rope_elbow')return [Ff(.17,a(675,280,'climbStep',5,-1),d(570,280,'flat'),'','Climb bottom rope'),Ff(.37,a(682,280,'ropeBalance',13,-1),d(570,280,'flat'),'','Balance on middle rope'),Ff(.58,a(630,280,'elbow',25,-1),d(570,280,'flat'),'','Dive elbow first'),Ff(.80,a(polishShapes.rp_second_rope_elbow[0],polishShapes.rp_second_rope_elbow[1],polishShapes.rp_second_rope_elbow[2],0,-1),d(polishShapes.rp_second_rope_elbow[3],polishShapes.rp_second_rope_elbow[4],'flat'),'strike','Elbow landing')];
  if(id==='rp_skin_cat')return [Ff(.18,a(684,280,'grab',12,-1),opp,'','Grip top rope'),Ff(.37,a(701,280,'inverted',16,-1),opp,'','Swing over top rope'),Ff(.61,a(684,280,'tuck',21,-1,120),opp,'','Pull hips back over'),Ff(.85,a(650,280,'guard',0,-1),opp,'','Feet return to canvas')];
  if(id==='hl_stall'){return [Ff(.13,a(654,270,'guard'),opp,'','Turn away from exchange'),Ff(.28,a(690,270,'tuck',1),opp,'','Slide under bottom rope'),Ff(.43,a(734,270,'halfKneel'),opp,'','Step onto ringside floor'),Ff(.57,a(752,348,'run'),opp,'','Walk along apron'),Ff(.69,a(740,348,'celebrate'),opp,'','Play to hostile crowd'),Ff(.82,a(693,348,'tuck',1,-1),opp,'','Return under bottom rope'),Ff(.93,a(638,348,'halfKneel',0,-1),opp,'','Back inside ring'),Ff(.98,a(625,348,'guard',0,-1),opp,'','Recover stance')];}
  if(id==='hl_distraction_apron'){return [Ff(.18,a(649,322,'guard'),opp,'','Approach apron'),Ff(.36,a(695,322,'tuck',1),opp,'','Move through bottom rope'),Ff(.54,a(713,322,'ropeBrace',0,-1),opp,'','Lean on apron and gesture at referee'),Ff(.69,a(713,322,'celebrate',0,-1),opp,'','Maintain distraction'),Ff(.84,a(692,322,'tuck',1,-1),opp,'','Slide back inside'),Ff(.96,a(635,322,'guard',0,-1),opp,'','Resume standing exchange')];}
  if(id==='gd_choke_ropes'){return [Ff(.22,a(595,280,'kneel'),d(618,280,'sideDown'),'ground-head','Take grounded opponent'),Ff(.50,a(650,280,'kneel'),d(675,280,'prone'),'ground-head','Drag to bottom rope'),Ff(.77,a(657,280,'headlock'),d(678,280,'prone'),'ground-head','Apply rope pressure'),Ff(.92,a(649,280,'kneel'),d(678,280,'prone'),'','Release pressure')];}
  throw Error('Unrecognised rope move '+id);
 }
 function coverageComboFrames(id){
  const f=(t,a,d,contact,stage,owner='a')=>({...F(t,a,d,contact,stage),owner}),r=(x,p,face=1)=>R(x,0,0,p,face),a=p=>r(-11,p),d=p=>r(10,p,-1);
  if(id==='sx_rolling_german'){
  const seq=[];for(let i=0;i<3;i++){const x=26-i*25,t=.08+i*.28;seq.push(f(t,R(x,1,0,'waist',-1),R(x-15,2,0,'guard',-1),'rear-waist','Secure waist for German '+(i+1)),f(t+.10,R(x,2,4,'bridge',-1),R(x+3,2,24,'inverted',-1,55),'rear-waist','Arch through German '+(i+1)),f(t+.14,R(x+3,3,2,'bridge',-1),R(x+7,3,20,'inverted',-1,55),'','Release waist into landing'),f(t+.22,R(x+12,5,0,'bridge',-1),R(x+25,7,0,'flat',-1),'','German '+(i+1)+' landing'));}
  return seq;
 }
 if(id==='st_jab')return [f(.16,a('guard'),d('guard'),'','Measure distance'),f(.28,a('punch'),d('sell'),'strike','First jab'),f(.40,a('guard'),d('guard'),'','Retract'),f(.50,a('punch'),d('sell'),'strike','Second jab'),f(.62,a('guard'),d('guard'),'','Retract again'),f(.75,a('punch'),d('sell'),'strike','Third jab'),f(.86,r(-22,'guard'),r(24,'sell',-1),'','Separate')];
  if(id==='st_fighting_spirit'||id==='fr_no_sell'||id==='hope_elbows'||id==='hope_elbows_standing'){
   const noSell=id==='fr_no_sell',escape=id.startsWith('hope_'),pose=escape?'elbow':'punch',seq=[f(.14,a('guard'),d('guard'),'','Square up')];
   for(let i=0;i<3;i++){const owner=noSell||escape||i===1?'d':'a',t=.26+i*.23;seq.push(owner==='a'?f(t,a(pose),d('sell'),'strike','Strike exchange','a'):f(t,a(noSell?'guard':'sell'),d(pose),'strike',noSell?'Forearm with no reaction':escape?'Defender elbows free':'Return strike','d'));if(i<2)seq.push(f(t+.10,a('guard'),d('guard'),'','Reset stance'));}
   seq.push(f(.86,r(-22,'guard'),r(24,'guard',-1),'','Both stay standing'));return seq;
  }
  if(id==='fr_double_clothesline')return [f(.19,r(-43,'run'),r(43,'run',-1),'','Both charge'),f(.48,a('chop'),d('chop'),'strike','Simultaneous clotheslines'),f(.69,R(-20,3,4,'fall',1,35),R(20,3,4,'fall',-1,-35),'','Both fall backwards'),f(.85,R(-29,6,0,'flat',1),R(29,7,0,'flat',-1),'','Both land')];
  if(id==='double_down_count')return [f(.18,R(-24,5,0,'flat'),R(24,5,0,'flat',-1),'','Both down'),f(.48,R(-24,5,0,'sideDown'),R(24,5,0,'sideDown',-1),'','Referee counts'),f(.72,R(-24,5,0,'plantHand'),R(24,5,0,'plantHand',-1),'','Both stir'),f(.87,R(-24,5,0,'halfKneel'),R(24,5,0,'halfKneel',-1),'','Rise through one knee')];
  throw Error('Unrecognised combo '+id);
 }
function defenceType(n){
 if(!n.counterOf&&!n.blockOf)return null;
 const orig=A[n.counterOf||n.blockOf],line=n.lines?.[0]||'',fam=orig?.family;
 if(fam==='suplex'||fam==='neck'||fam==='strike'||fam==='ground'||fam==='rest'||fam==='lucha'||fam==='running')return fam;
 if(fam==='submission'&&(/rolls through|stretches for the ropes/.test(line)))return fam;
 if(fam==='submission'&&/hip-tosses|powers out/.test(line))return 'standing-hold';
 if(fam==='chain')return /sprawls on|drops their weight/.test(line)?'sprawl':'chain-escape';
 if(fam==='fire')return 'comeback-cutoff';
 if(fam==='pin'&&n.counterOf)return 'pin-reversal';
 if(fam==='heel'&&n.counterOf)return 'heel-reversal';
 if(fam==='power'&&n.counterOf&&!/slips out the back/.test(line))return 'power-escape';
 if(fam==='corner'&&n.counterOf&&!/gets a boot up/.test(line))return 'corner-escape';
 if(fam==='power'&&/slips out the back|too heavy to lift/.test(line))return fam;
 if(fam==='corner'&&/gets a boot up|slips out of the corner/.test(line))return fam;
 return null;
}
// Attacker pose and defender grip for an attempted standing strike.
function strikeAttempt(id){
 if(/enzuigiri/.test(id))return {pose:'enzuigiri',contact:'leg',limb:'leg',label:'enzuigiri'};
 if(/standing_dropkick/.test(id))return {pose:'doublekick',contact:'leg',limb:'leg',label:'dropkick'};
 if(/leg_kick/.test(id))return {pose:'thighKick',contact:'leg',limb:'leg',label:'leg kick'};
 if(/roundhouse|spin_kick|body_kick|koppu/.test(id))return {pose:'sideKick',contact:'leg',limb:'leg',label:'kick'};
 if(/kick|boot/.test(id))return {pose:'kick',contact:'leg',limb:'leg',label:'kick'};
 if(/knee/.test(id))return {pose:'knee',contact:'leg',limb:'leg',label:'knee'};
 if(/headbutt/.test(id))return {pose:'headbutt',contact:'head',limb:'head',label:'headbutt'};
 if(/lariat|ripcord/.test(id))return {pose:'lariatArm',contact:'wrist',limb:'arm',label:'lariat'};
 if(/elbow|forearm|discus|backfist/.test(id))return {pose:'elbow',contact:'wrist',limb:'arm',label:'elbow'};
 if(/chop|palm|thrust|mongolian/.test(id))return {pose:'chop',contact:'wrist',limb:'arm',label:'chop'};
 return {pose:'punch',contact:'wrist',limb:'arm',label:'strike'};
}
// Suplex, power, neck, corner and running defences open on the attempted
// move's own setup (its authored grip frame) instead of one shared family pose.
// Use the actual attack's wind-up and striking limb, but stop short of
// the landed impact. Blocks have no strike cue; reversals return the
// forearm promised by the graph narration after the interception.
function strikeDefenceFrames(n){
 const id=n.blockOf||n.counterOf,orig=A[id],desc=descriptor(orig),attempt=core(desc.clip,desc.grip)||[];
 const impact=attempt.findIndex(q=>q.contact==='strike');
 if(impact<1)throw Error('No authored strike approach '+id);
 const hit=attempt[impact],wind=attempt.slice(0,impact);
 // The catalogue's rolling koppu is a rolling chop, not a kick.
 const spec=id==='st_rolling_koppu'?{limb:'arm',label:'rolling chop'}:strikeAttempt(id),leg=spec.limb==='leg',head=spec.limb==='head';
 const spin=/spinning|discus|rolling_koppu|spin_kick|roundhouse|enzuigiri/.test(id);
 const airborne=/standing_dropkick|enzuigiri|knee_strike/.test(id);
 const low=/leg_kick|gut_punch|body_kick|kneelift|side_kick/.test(id);
 const double=/mongolian|double_chop/.test(id),overhead=/axe_kick|elbow_smash/.test(id);
 const chop=/chop|palm|slap|backhand|throat_thrust|rolling_koppu/.test(id);
 const q=(t,a,d,c,stage,owner='d',clip)=>({...F(t,a,d,c,stage),owner,...(clip?{contactClip:clip}:{})});
 const guard=R(10,2,0,'guard',-1),outA=R(-28,0,0,'guard',1),outD=R(27,2,0,'guard',-1);
 const prep=wind.map((f,i)=>q(.10+.20*(i+1)/wind.length,copy(f.a),copy(guard),f.contact==='wrist'?'wrist':'','Attempt: '+f.stage,'a'));
 // A checked ripcord starts with both wrestlers braced against the
 // pull, rather than a fully extended wrist and twisted standing base.
 if(id==='st_ripcord')for(const k of prep.filter(k=>k.contact==='wrist')){
  k.a.x-=4;k.d.x+=4;k.a.angles=P.crouch.slice();
 }
 const incoming=copy(hit.a);incoming.x=Math.min(-8,incoming.x-3);
 // A raised forearm or a low check intercepts without depicting a landed strike.
 const blockPose=leg?(low?'crouch':'grab'):head?'grab':double?'ropeBrace':overhead?'grab':chop?'wrist':'guard';
 const catchD=R(8,2,0,blockPose,-1);
 if(leg){catchD.angles[1]=low?-55:-110;catchD.angles[2]=low?65:28;catchD.angles[3]=low?70:105;catchD.angles[4]=low?-45:-35;}
 else if(double){catchD.angles[1]=-110;catchD.angles[2]=30;catchD.angles[3]=110;catchD.angles[4]=-30;}
 else if(overhead||head){catchD.angles[1]=-145;catchD.angles[2]=45;}
 else {catchD.angles[1]=chop?-95:-65;catchD.angles[2]=chop?20:55;}
 const grip=leg?'leg':head?'head':'wrist';
 const name=orig.name||spec.label;
 const intercepted=q(.46,incoming,catchD,grip,(n.blockOf?'Intercept and block ':'Catch ')+name);
 const recover=R(spin?-22:-18,spin?6:2,0,airborne?'halfKneel':low?'crouch':'guard',1,spin?25:0);
 if(n.blockOf){
  // Replant the kicking foot, finish the checked turn, or withdraw the arm.
  const label=airborne?'Land without connecting':spin?'Finish checked rotation':leg?'Lower checked leg':head?'Pull head clear':'Withdraw intercepted arm';
  return [...prep,intercepted,q(.69,recover,R(17,2,0,'guard',-1),'',label),q(.88,outA,outD,'','Both reset after block')];
 }
 const turn=R(-7,spin?5:1,0,low?'crouch':'sell',-1,spin?25:0);
 const turnD=R(9,2,0,'wrist',-1);
 const returnA=R(-8,1,0,'sell',1),returnD=R(7,2,0,'elbow',-1);
 return [...prep,intercepted,...(['st_ripcord','st_open_slap','st_palm','st_throat_thrust','st_chop','st_elbow_smash','st_forearm','stiff_forearm','st_headbutt'].includes(id)?[q(.50,copy(incoming),copy(catchD),'',head?'Release head before turning':'Free wrist before turning')]:[]),q(.58,airborne?recover:turn,turnD,'','Turn attacker off line'),q(.72,returnA,returnD,'strike','Defender returns forearm','d','forearm'),...(['st_open_slap','st_palm','st_throat_thrust','st_chop','st_elbow_smash','st_forearm','stiff_forearm','st_headbutt'].includes(id)?[q(.77,copy(returnA),copy(returnD),'','Withdraw forearm before recoil')]:[]),q(.89,R(-29,3,0,'sell'),outD,'','Attacker recoils; defender in control')];
}
// Preserve the move-specific grip and interrupted loading motion, not
// the successful throw. The narrated counter comes from the defender.
function suplexDefenceFrames(n){
 const id=n.blockOf||n.counterOf,orig=A[id],desc=descriptor(orig),keys=core(desc.clip,desc.grip)||[];
 const lift=keys.find(f=>f.d.z>=12),first=keys[0];
 if(!first||!lift)throw Error('Missing suplex setup '+id);
 const setup=keys.find(f=>f.t<=.4&&f!==first&&f.d.z<=5&&f.contact&&f.t<lift.t)||first;
 const grip=setup.contact||desc.grip||'upper-body',dir=setup.a.face||1;
 const rear=setup.a.face===setup.d.face,sideGrip=['sx_side','sx_tbone','sx_saito','sx_belly_back'].includes(id);
 const under=/underhook|butterfly|tiger|dragon|nelson/.test(id),leg=/fisherman|cradle|exploder|tbone/.test(id);
 const delayed=id==='sx_delayed',release=id==='sx_german_release',rolling=id==='sx_rolling_german';
 const name=(orig.name||'suplex').toLowerCase();
 const q=(t,a,d,c,stage,owner='a')=>({...F(t,a,d,c,stage),owner});
 const a0=copy(setup.a),d0=copy(setup.d);
 const loadA=copy(lift.a),loadD=copy(lift.d);
 const partial=n.blockOf?(delayed?6:release?7:rolling?4:3):(delayed?15:release?13:leg?9:12);
 loadA.z=0;loadA.rot*=.25;loadD.z=partial;loadD.rot*=.27;
 loadD.angles=loadD.angles.map((v,i)=>mix(d0.angles[i],v,n.blockOf?.28:.53));
 const catchGrip=lift.contact||grip;
 const settleD=R(rolling?d0.x:loadD.x,loadD.y,0,under?'grab':leg?'halfKneel':'crouch',d0.face);
 const settleA=R(rolling?a0.x:loadA.x,loadA.y,0,under?'grab':'crouch',dir);
 // Falcon Arrow changes from head control to a checked body lift.
 const stages=[q(.18,a0,d0,grip,'Attempt '+name),...(id==='sx_falcon_arrow'?[q(.26,R(a0.x,a0.y,0,'crouch',dir),R(d0.x,d0.y,2,'tuck',d0.face),'','Release head to brace body')]:[]),q(delayed?.43:.36,loadA,loadD,catchGrip,delayed?'Resist delayed lift':release?'Check explosive lift':rolling?'Stop first waist lift':leg?'Resist hooked-leg lift':under?'Resist trapped-arm lift':'Check initial lift')];
 if(n.blockOf){
  const d=copy(settleD),a=copy(settleA);
  d.angles[5]=-38;d.angles[6]=55;d.angles[7]=-25;d.angles[8]=38;
  return [...stages,q(.56,a,d,grip,leg?'Free hooked leg and plant feet':under?'Lower weight against arm lock':'Hook leg and lower weight'),q(.84,R(a0.x-dir*5,a0.y,0,'grab',a0.face),R(d0.x+dir*5,d0.y,0,'guard',d0.face),grip,'Reset grip without throw')];
 }
 const face=rear?d0.face:dir,center=clamp((a0.x+d0.x)/2,-25,25);
 const actorX=center-face*10,victimX=center+face*6;
 const freeA=R(center,2,0,under?'grab':'sell',face),freeD=R(actorX,sideGrip?9:-5,0,leg?'halfKneel':'run',face);
 const holdA=R(victimX,2,0,'guard',face),holdD=R(actorX,1,0,'waist',face);
 const upA=R(victimX-face*6,3,24,'inverted',face,face*65),upD=R(actorX+face*2,2,0,'bridge',face);
 const downA=R(actorX-face*27,7,0,'flat',face),downD=R(actorX-face*6,5,0,'bridge',face);
 return [...stages,q(.51,freeA,freeD,'',rear?'Switch behind rear grip':leg?'Free leg and slip down behind':under?'Unthread arms and slip behind':'Slip down the back','d'),q(.63,holdA,holdD,'rear-waist','Defender locks waist','d'),q(.76,upA,upD,'rear-waist','Defender counter suplex lift','d'),q(.88,downA,downD,'','Counter suplex landing','d')];
}
// Interrupted power moves use the attempted move's actual carry/load.
 // The three authored non-lift counters (bearhug, lariat and tackle) stay
 // in their separate power-escape branch.
function powerDefenceFrames(n){
 const id=n.blockOf||n.counterOf,orig=A[id],desc=descriptor(orig),keys=core(desc.clip,desc.grip)||[];
 const lift=keys.find(f=>f.d.z>=19&&f.contact),first=keys[0];
 if(!first||!lift)throw Error('Missing power lift '+id);
 const prior=keys.filter(f=>f.t<lift.t),setup=prior.findLast(f=>f.contact)||first;
 const grip=setup.contact||lift.contact||desc.grip||'body',dir=setup.a.face||1;
 const press=/press/.test(id),bomb=/powerbomb|sitout/.test(id),rack=/argentine|samoan|torture_rack/.test(id),side=/sidewalk|side_slam|uranage|tiltawhirl/.test(id),scoop=/body_slam|scoop|backbreaker|fallaway|slam_catch/.test(id),leg=/alabama|pumphandle/.test(id);
 const name=(orig.name||'power move').toLowerCase();
 const q=(t,a,d,c,stage,owner='a')=>({...F(t,a,d,c,stage),owner});
 const a0=copy(setup.a),d0=copy(setup.d);
 // Running powerbomb and airborne catches have no grounded opening in
 // their landed version: lower the victim to an attempted reception.
 a0.z=0;d0.z=0;
 if(setup===lift){a0.angles=P.crouch.slice();d0.angles=P.guard.slice();}
 // Interrupted lifts must begin with a grounded reception, not the
 // compressed silhouette from the later, successful airborne load.
 if(['pw_military_press','pw_pumphandle','pw_spinebuster_running'].includes(id)){
  a0.x-=dir*4;d0.x+=dir*4;
  a0.angles=P[id==='pw_military_press'?'grab':id==='pw_pumphandle'?'wrist':'kneel'].slice();
  if(id!=='pw_pumphandle')d0.angles=P.guard.slice();
 }
 // A checked powerbomb begins bent forward, never already inverted.
 if(id==='pw_powerbomb'||id==='pw_sitout'){
  a0.x+=dir*4;d0.x-=dir*4;d0.angles=P.tuck.slice();
 }
 // Keep the checked Argentine load within the grounded upper-body grip.
 if(id==='pw_argentine')d0.y-=4;
 const pre=first!==setup&&first!==lift?[q(.10,copy(first.a),copy(first.d),'','Approach '+name)]:[];
 for(const f of pre){f.a.z=0;f.d.z=Math.min(8,f.d.z);}
 const loadA=copy(lift.a),loadD=copy(lift.d);
 loadA.z=0;loadA.rot*=.3;loadD.z=n.blockOf?Math.min(5,lift.d.z*.18):Math.min(16,lift.d.z*.55);loadD.rot*=.42;
 loadD.angles=loadD.angles.map((v,i)=>mix(d0.angles[i],v,n.blockOf?.35:.70));
 const loadGrip=lift.contact||grip;
 const opening=[...pre,q(.22,a0,d0,grip,'Attempt '+name),q(.40,loadA,loadD,loadGrip,press?'Check press at chest height':bomb?'Resist shoulder lift':rack?'Resist shoulder carry':side?'Check sideways rotation':leg?'Resist trapped-leg lift':scoop?'Resist cradle lift':'Check initial lift')];
 const standA=R(a0.x,a0.y,0,'crouch',a0.face),standD=R(d0.x,d0.y,0,leg?'halfKneel':'guard',d0.face);
 if(n.blockOf){
  standD.angles[5]=-35;standD.angles[6]=46;standD.angles[7]=-27;standD.angles[8]=38;
  // Replant under the checked lateral load, then separate.
  if(['pw_powerslam_corner','pw_tiltawhirl_slam','pw_side_slam'].includes(id)){
   standA.x+=dir*4;standD.x-=dir*4;
   standA.angles=P.grab.slice();standD.angles=P.crouch.slice();
  }
  // Keep the checked load supported as the recipient replants their feet.
  // Release the body or leg grip only after lowering, not mid-descent.
  const retainLoad=bomb||id==='pw_argentine'||id==='pw_pumphandle'||id==='pw_spinebuster_running';
  if(retainLoad){standA.angles=P.crouch.slice();standD.angles=P.tuck.slice();}
  return [...opening,...(['pw_military_press','pw_gorilla_press'].includes(id)?[q(.50,R(loadA.x,loadA.y,0,'carry',dir),R(loadD.x,loadD.y,2,'crouch',d0.face),'','Lower checked press before regripping')]:[]),q(.61,standA,standD,retainLoad?loadGrip:grip,'Lower opponent; plant both feet'),q(.85,R(a0.x-dir*14,a0.y,0,'guard',dir),R(d0.x+dir*11,d0.y,0,'guard',-dir),'','Lift fails; both standing')];
 }
 const center=clamp((loadA.x+loadD.x)/2,-58,58),depth=clamp(loadA.y,-24,22);
 // Escape down behind the attacker, not through a completed slam.
 const freeA=R(center+dir*4,depth,0,'sell',dir),freeD=R(center-dir*13,depth+(side?9:-6),0,rack||leg?'halfKneel':'guard',dir);
 const shoveA=R(center+dir*20,depth,0,'run',dir),shoveD=R(center+dir*6,depth,0,'grab',dir);
 const rope=dir*95;
 return [...opening,q(.55,freeA,freeD,'',press?'Slide down from press':rack?'Slip off shoulders':bomb?'Slide down behind shoulders':leg?'Free legs and slip behind':side?'Unwind and slip behind':'Slip out the back','d'),q(.66,shoveA,shoveD,'upper-body','Defender shoves attacker toward ropes','d'),q(.78,R(rope,depth,0,'ropeBrace',dir),R(center+dir*9,depth,0,'guard',dir),'','Attacker hits ropes','d'),q(.89,R(rope-dir*12,depth+5,0,'sideDown',-dir),R(center+dir*12,depth,0,'guard',dir),'','Attacker falls after rebound','d')];
}
// Interrupt the individual neck move before its landing. The graph's
// reversal is a push-off followed by a back body drop, never the original hit.
function neckDefenceFrames(n){
 const id=n.blockOf||n.counterOf,orig=A[id],desc=descriptor(orig),keys=core(desc.clip,desc.grip)||[];
 const initial=keys.findIndex(f=>f.contact),setup=keys[initial],load=keys[initial+1];
 if(!setup||!load)throw Error('Missing neck setup '+id);
 const grip=setup.contact||desc.grip||'head',dir=setup.a.face||1;
 const corner=id==='nk_tornado_ddt',driver=/piledriver|tombstone/.test(id),turn=/neckbreaker|inverted_ddt|cutter|stunner|jawbreaker/.test(id),sweep=/russian_sweep|sto/.test(id),run=id==='nk_bulldog',arms=id==='nk_double_arm_ddt';
 const name=(orig.name||'neck move').toLowerCase();
 const q=(t,a,d,c,stage,owner='a')=>({...F(t,a,d,c,stage),owner});
 const a0=copy(setup.a),d0=copy(setup.d),a1=copy(load.a),d1=copy(load.d);
 // Keep the distinguishing pre-impact angle and direction but arrest the
 // descent, lift or turn before either wrestler reaches the mat.
 a1.z=corner?7:Math.min(4,a1.z*.35);d1.z=driver?Math.min(9,d1.z*.35):Math.min(4,d1.z*.35);
 a1.rot*=.45;d1.rot*=.35;
 a1.angles=a1.angles.map((v,i)=>mix(a0.angles[i],v,.55));
 d1.angles=d1.angles.map((v,i)=>mix(d0.angles[i],v,.45));
 const pre=keys.slice(0,initial).map((f,i)=>q(.08+.06*i,copy(f.a),copy(f.d),'','Approach '+name));
 const seq=[...pre,q(.22,a0,d0,grip,'Attempt '+name),q(.38,a1,d1,load.contact||grip,corner?'Check the swing from corner':driver?'Resist the inverted lift':sweep?'Plant foot against sweep':run?'Stop running headlock':turn?'Check the neck turn':arms?'Free trapped arms':'Resist the head pull')];
 const away=a1.x<=d1.x?1:-1,mid=(a1.x+d1.x)/2,depth=clamp((a1.y+d1.y)/2,-30,24);
 const cx=clamp(mid,-65,65);
 const freeA=R(cx-away*16,depth,0,corner?'halfKneel':'sell',away),freeD=R(cx+away*13,depth+(sweep?5:0),0,driver?'halfKneel':'grab',-away);
 const label=corner?'Push off corner and step down':driver?'Unfold and return feet to canvas':arms?'Unhook arms and push clear':sweep?'Step free of leg sweep':run?'Brace and push runner away':turn?'Unwind neck grip and push away':'Push head grip away';
 if(n.blockOf){
  const endA=R(corner?82:clamp(cx-away*27,-95,95),corner?-30:depth,0,'guard',away),endD=R(corner?49:clamp(cx+away*27,-95,95),corner?-21:depth,0,'guard',-away);
  return [...seq,q(.57,freeA,freeD,'',label,'d'),q(.85,endA,endD,'','Separate without impact','d')];
 }
 const back=R(cx-away*13,depth,0,'run',away),duck=R(cx+away*9,depth+2,0,'crouch',-away);
 const liftA=R(cx+away*9,depth+2,27,'inverted',away,away*100),liftD=R(cx+away*10,depth+2,0,'lift',-away);
 const land=R(clamp(cx+away*38,-95,95),depth+7,0,'flat',away),guard=R(cx+away*10,depth+2,0,'guard',away);
 return [...seq,q(.51,freeA,freeD,'',label,'d'),q(.63,back,duck,'','Defender ducks under attacker','d'),q(.76,liftA,liftD,'upper-body','Counter back body drop','d'),q(.89,land,guard,'','Backdrop landing','d')];
}
// Preserve the actual hold through a failed rope escape; a successful
// escape rolls through the specific trapped limb before both wrestlers rise.
function submissionDefenceFrames(n,source=null){
 const id=n.blockOf||n.counterOf,orig=A[id],desc=descriptor(orig),held=core(desc.clip,desc.grip).at(-1);
 const grip=held.contact||desc.grip||'ground-back',name=(orig.name||'hold').toLowerCase();
 const standing=id==='sm_abdominal'||id==='sm_octopus',elevated=id==='sm_surfboard'||id==='sm_bow_arrow';
 const arm=/ground-arm|wrist|^arm$/.test(grip),leg=/leg/.test(grip),crab=/boston|single_crab|sharpshooter|cloverleaf|lion_tamer/.test(id),crossed=/figure_four|deathlock|heel_hook|kneebar|rings|toe_hold/.test(id);
 const rear=/rear_naked|sleeper|chinlock|cobra/.test(id),scissors=/triangle|scissors/.test(id),back=/camel|stf|crossface|anaconda/.test(id);
 const q=(t,a,d,c,stage,owner='a')=>({...F(t,a,d,c,stage),owner});
 let a=copy(held.a),d=copy(held.d);
 if(source){
  // Begin from the actual preceding hold when it is still engaged.
  // Otherwise place the technique-specific attempted hold at the live
  // recipient's location. Never invent a new grip during the handover.
  if(source.contact===grip&&(source.owner||'a')==='a'&&arenaZone(source.a)==='ring'&&arenaZone(source.d)==='ring'){
   a=copy(source.a);d=copy(source.d);
  }else{const dx=source.d.x-d.x,dy=source.d.y-d.y;a.x+=dx;d.x+=dx;a.y+=dy;d.y+=dy;}
 }
 const shift=(r,dx,dy)=>{const p=copy(r);p.x=clamp(p.x+dx,-105,105);p.y=clamp(p.y+dy,-60,43);return p;};
 const fix=r=>shift(r,0,0);a=fix(a);d=fix(d);
 if(id==='sm_rear_naked'&&n.blockOf)d.angles=P.seated.slice();
 const reach=copy(d),free=arm&&id!=='sm_triangle'?3:1;
 reach.angles[free]=free===1?-122:122;reach.angles[free+1]=free===1?12:-12;
 if(leg||back)reach.angles[0]=mix(d.angles[0],P.crawlReach[0],.26);
 if(standing)reach.angles[0]=mix(d.angles[0],P.grab[0],.25);
 if(id==='sm_surfboard')reach.angles=reach.angles.map((v,i)=>mix(d.angles[i],v,.35));
 const near=[{x:-105,y:d.y},{x:105,y:d.y},{x:d.x,y:-60},{x:d.x,y:43}].sort((u,v)=>Math.hypot(u.x-d.x,u.y-d.y)-Math.hypot(v.x-d.x,v.y-d.y))[0];
 const dx=(near.x-d.x)*.25,dy=(near.y-d.y)*.25,towardA=shift(a,dx,dy),towardD=shift(reach,dx,dy);
 if(n.blockOf){
  const tx=-towardD.x*.30,ty=-towardD.y*.30,backA=shift(towardA,tx,ty),backD=shift(d,dx+tx,dy+ty);
  if(elevated){backD.z=0;backD.angles=P.sideDown.map((v,i)=>mix(v,d.angles[i],.25));}
  const endD=copy(backD),endA=copy(backA);
  if(!standing&&!matPose(endD)){endD.z=0;endD.angles[0]=d.angles[0]<0?-80:80;}
  return [q(.18,a,d,grip,'Maintain original hold: '+name),q(.40,towardA,towardD,grip,'Defender reaches for rope'),q(.66,backA,backD,grip,'Drag opponent back towards centre'),q(.85,endA,endD,grip,'Hold remains locked')];
 }
 const escapeDir=d.face||1,side=a.x<=d.x?1:-1,twistA=copy(a),twistD=copy(d);
 const profile=crab?'Turn hips under crab':crossed?'Uncross trapped legs':leg?'Rotate through leg grip':scissors?'Turn shoulder through leg trap':arm?'Roll trapped shoulder through':rear?'Peel grip and turn inwards':elevated?'Lower from elevated stretch':back?'Roll underneath pressure':'Roll through pressure';
 twistA.z=0;twistD.z=elevated?5:0;twistD.rot=(rear?-1:1)*escapeDir*(crossed?45:crab?25:arm?30:40);
 twistD.angles=twistD.angles.map((v,i)=>mix(v,P.sideDown[i],elevated?.55:.38));
 if(leg){twistD.angles[5]=crab?-54:-70;twistD.angles[6]=crossed?85:55;twistD.angles[7]=crossed?-45:-78;twistD.angles[8]=crab?35:12;}
 else if(arm){twistD.angles[1]=-88;twistD.angles[2]=scissors?35:65;twistD.angles[3]=scissors?100:45;}
 else {twistD.angles[1]=-105;twistD.angles[2]=58;twistD.angles[3]=65;twistD.angles[4]=-75;}
 const turn=shift(twistD,side*(leg?5:3),rear?-6:4),anchor=shift(twistA,-side*3,0);
 if(id==='sm_camel'){
  // The seated handler follows the chin during the escape instead of
  // anchoring the headlock at an unreachable distance.
  a.x=clamp(a.x+escapeDir*-4,-105,105);d.x=clamp(d.x+escapeDir*5,-105,105);
  anchor.x=clamp(anchor.x+escapeDir*-4,-105,105);turn.x=clamp(turn.x+escapeDir*5,-105,105);
 }
 // These holds lose the grip during the roll, not after it: do not
 // artificially stretch the attacker's arms to keep a released limb.
 const earlyRelease=['sm_sleeper','sm_ankle_lock','sm_muffler','sm_lion_tamer'].includes(id);
 const clearD=atPose(shift(turn,side*(crab?18:leg?14:10),scissors?7:0),'sideDown'),clearA=atPose(shift(anchor,-side*7,0),crab?'halfKneel':rear?'seated':'kneel');
 const riseD=atPose(shift(clearD,side*5,0),'halfKneel'),riseA=atPose(shift(clearA,-side*7,0),'guard');
 const endA=atPose(riseA,'guard'),endD=atPose(riseD,'guard');endA.face=side;endD.face=-side;
 return [q(.18,a,d,grip,'Caught in '+name),...(['sm_muffler','sm_ankle_lock','sm_lion_tamer'].includes(id)?[q(.24,atPose(a,'crouch'),copy(d),'','Loosen leg grip before turning','d')]:[]),...(id==='sm_sleeper'?[q(.24,copy(a),copy(d),'','Peel arm away before turning','d')]:[]),q(.36,anchor,turn,earlyRelease?'':grip,profile,earlyRelease?'d':'a'),q(.52,clearA,clearD,'','Break '+name+' grip','d'),q(.70,riseA,riseD,'','Plant hand and rise','d'),q(.88,fix(endA),fix(endD),'','Both back on feet','d')];
}
// A sidestepped running attack retains its own wind-up and missed
// trajectory. No body contact or defender knockdown is authored.
function runningDefenceFrames(n){
 const id=n.counterOf||n.blockOf,orig=A[id],desc=descriptor(orig),keys=core(desc.clip,desc.grip)||[];
 const first=keys[0];
 const hit=keys.find(f=>f.contact==='strike'||f.contact==='body'||/collision|cannonball|bicycle knee/i.test(f.stage));
 if(!first||!hit)throw Error('Missing running approach '+id);
 const dir=first.a.face||1,name=(orig.name||'running attack').toLowerCase();
 const q=(t,a,d,stage,owner='a')=>({...F(t,a,d,'',stage),owner});
 const airborne=hit.a.z>9||/crossbody|dropkick|thesz|senton|cannonball|flying_shoulder|bicycle_knee|hip_attack/.test(id);
 const roll=/senton|cannonball/.test(id),knee=/knee/.test(id),spear=id==='rn_spear',hip=id==='rn_hip_attack';
 const a0=copy(first.a),d0=R(first.d.x,first.d.y,0,'guard',-dir);
 const evadeY=clamp(d0.y+23,-52,38),evade=R(d0.x-dir*5,evadeY,0,'run',-dir);
 const miss=copy(hit.a);
 // Carry the missed attack past the original target while the defender
 // moves sideways out of the travel lane.
 miss.x=d0.x+dir*12;miss.y=d0.y-5;miss.z=Math.min(23,miss.z);
 const wind=keys.filter(f=>f.t>first.t&&f.t<hit.t);
 const prep=wind.map((f,i)=>q(.18+.18*(i+1)/wind.length,copy(f.a),copy(evade),'Defender sidesteps; '+f.stage,'d'));
 const clear=R(d0.x-dir*10,evadeY,0,'guard',dir);
 const catchX=dir*94,runX=dir*67;
 const recovery=R(runX,d0.y-5,0,roll?'halfKneel':airborne?'halfKneel':spear?'crouch':'run',hip?-dir:dir);
 if(knee&&!airborne){recovery.angles[5]=-38;recovery.angles[6]=54;}
 const label=roll?'Miss and roll through onto feet':airborne?'Land from missed leap':spear?'Pull out of missed shoulder drive':knee?'Replant after missed knee':'Run past defender';
 const rope=R(catchX,d0.y-5,0,'ropeBrace',dir);
 const endA=R(dir*73,d0.y-3,0,'sell',-dir),endD=R(d0.x-dir*2,evadeY-5,0,'guard',dir);
 return [q(.16,a0,d0,'Attempt '+name),...prep,q(.40,R(d0.x-dir*14,d0.y-5,Math.min(hit.a.z,8),airborne?'tuck':'run',dir),evade,'Defender steps off the line','d'),q(.52,miss,clear,'Missed '+name,'d'),q(.68,recovery,clear,label,'d'),q(.80,rope,clear,'Attacker runs into ropes','d'),q(.92,endA,endD,'Defender takes control','d')];
}
// A corner defence starts from the actual attempted attack, then uses
// the catalogue's boot, push-off or missed charge without a landed attack.
function cornerDefenceFrames(n){
 const id=n.blockOf||n.counterOf,orig=A[id],desc=descriptor(orig),keys=core(desc.clip,desc.grip)||[];
 const first=keys[0],hit=keys[1];if(!first||!hit)throw Error('Missing corner setup '+id);
 const name=(orig.name||'corner attack').toLowerCase(),boot=/gets a boot up/.test(n.lines?.[0]||'');
 const tree=id==='cn_tree_of_woe',mounted=id==='cn_mounted_punches',air=hit.a.z>5;
 const hold=/monkey_flip|snapmare|face_buckle|choke|tree_of_woe/.test(id),chops=id==='cn_chops';
 const q=(t,a,d,c,stage,owner='a',clip)=>({...F(t,a,d,c,stage),owner,...(clip?{contactClip:clip}:{})});
 const a0=copy(first.a),d0=copy(first.d);
 const incoming=copy(hit.a);incoming.x=boot?70:68;incoming.z=Math.min(air?11:4,incoming.z*.55);incoming.rot*=.5;
 const waiting=R(92,first.d.y,0,'ropeBrace',-1);
 const dStep=R(70,Math.min(30,first.d.y+24),0,'run',-1),outD=R(36,Math.min(30,first.d.y+27),0,'guard',1);
 const setup=[q(.18,a0,d0,'','Attempt '+name)];
 if(n.blockOf){
  const miss=copy(incoming);miss.x=chops?72:80;
  const recover=R(chops?68:78,first.a.y,0,air?'halfKneel':hold?'crouch':'guard',-1);
  if(chops){miss.angles=P.chop.slice();miss.angles[3]=50;recover.angles=P.wrist.slice();}
  return [...setup,q(.37,incoming,tree?R(86,first.d.y+10,4,'tuck',-1):dStep,'',tree?'Defender unhooks from turnbuckles':mounted?'Defender slips below mounted attacker':'Defender slips out of corner','d'),q(.55,miss,outD,'','Attacker pulls up before '+name,'d'),q(.72,recover,outD,'',air?'Land without contact':chops?'Withdraw chopping arm':'Withdraw from corner','d'),q(.88,R(65,first.a.y+6,0,'guard',-1),outD,'','Both standing','d')];
 }
 if(boot){
  const kicked=copy(incoming);kicked.x=73;kicked.z=Math.min(4,kicked.z);kicked.angles=kicked.angles.map((v,i)=>mix(v,P.sell[i],.35));
  const raised=R(90,first.d.y,0,'kick',-1);
  const recoil=R(52,first.a.y+6,0,air?'halfKneel':'sell',-1);
  return [...setup,q(.36,incoming,waiting,'','Close on turnbuckles'),q(.50,kicked,raised,'strike','Defender raises boot','d','kick'),q(.70,recoil,R(83,first.d.y+5,0,'guard',-1),'',air?'Land and recoil from boot':'Reel away from boot','d'),q(.88,R(32,first.a.y+12,0,'sell',1),R(65,first.d.y+12,0,'guard',-1),'','Defender in control','d')];
 }
 const pressure=copy(incoming);pressure.x=77;
 const braced=copy(hit.d);braced.z=tree?8:0;
 const shoved=R(64,first.a.y+8,0,mounted||air?'halfKneel':'sell',1);
 const free=R(84,first.d.y+5,0,'grab',-1);
 return [...setup,q(.34,pressure,braced,'','Interrupt '+name,'d'),q(.48,shoved,free,'',tree?'Unhook and push attacker away':mounted?'Push attacker down from ropes':hold?'Break grip and shove clear':'Shove attacker away','d'),q(.68,R(40,first.a.y+17,0,'sell',1),R(59,first.d.y+15,0,'run',-1),'','Fight out of corner','d'),q(.88,R(18,0,0,'guard',1),R(47,-5,0,'guard',-1),'','Back in open ring','d')];
}
// Retain the attempted chain grip and its particular weight transfer.
// The return technique still follows the catalogue, not an invented finish.
function chainDefenceFrames(n){
 const id=n.counterOf||n.blockOf,orig=A[id],desc=descriptor(orig),keys=core(desc.clip,desc.grip)||[];
 const first=keys[0],next=keys[1];if(!first||!next)throw Error('Missing chain setup '+id);
 const name=(orig.name||'chain move').toLowerCase(),line=n.lines?.[0]||'';
 const drag=/arm drag/.test(line),single=id==='ch_single_leg',double=id==='ch_double_leg',carry=id==='ch_fireman',bridge=id==='knuckle_lock',toe=id==='ch_drop_toehold';
 const q=(t,a,d,c,stage,owner='a')=>({...F(t,a,d,c,stage),owner});
 const a0=copy(first.a),d0=copy(first.d),dir=a0.face||1;
 const a1=copy(next.a),d1=copy(next.d);
 a1.z=Math.min(5,a1.z*.35);d1.z=Math.min(6,d1.z*.35);a1.rot*=.35;d1.rot*=.35;
 a1.angles=a1.angles.map((v,i)=>mix(a0.angles[i],v,.65));
 d1.angles=d1.angles.map((v,i)=>mix(d0.angles[i],v,.45));
 const cx=clamp((a1.x+d1.x)/2,-35,35),cy=clamp((a1.y+d1.y)/2,-25,20);
 const opening=[q(.17,a0,d0,first.contact||'','Attempt '+name)];
 if(drag){
  // Release the attempted grip while the defender changes level, turns
  // through the wrist, or catches the exposed arm.
  const wrist=/wristlock|arm_drag|hip_toss/.test(id),head=/facelock|headlock|cravate|snapmare/.test(id),screw=id==='ch_dragon_screw';
  const step=R(cx+dir*12,cy+(head?5:-4),0,head?'crouch':screw?'halfKneel':'wrist',-dir);
  const reach=copy(a1);reach.z=0;reach.angles=reach.angles.map((v,i)=>mix(v,P.grab[i],.45));
  const aCatch=R(cx-dir*9,cy,0,'grab',dir),dCatch=R(cx+dir*9,cy,0,'wrist',-dir);
  const throwA=R(cx+dir*3,cy+3,14,'tuck',dir,dir*95),throwD=R(cx+dir*8,cy+4,0,'kneel',-dir);
  const landA=R(cx+dir*27,cy+7,0,'flat',dir),landD=R(cx+dir*6,cy+5,0,'kneel',dir);
  return [...opening,q(.32,a1,d1,'',head?'Slip head free':screw?'Plant freed leg':wrist?'Turn through arm control':'Intercept position change','d'),q(.43,reach,step,'','Reach for exposed arm','d'),...(id==='ch_hip_toss_chain'?[q(.49,copy(aCatch),copy(dCatch),'','Face opponent and gather exposed wrist','d')]:[]),q(.54,aCatch,dCatch,'wrist','Defender catches wrist','d'),q(.66,throwA,throwD,'wrist','Counter arm drag','d'),...(id==='ch_hip_toss_chain'?[q(.71,copy(throwA),copy(throwD),'','Release wrist before landing','d')]:[]),q(.79,landA,landD,'','Arm drag landing','d'),q(.92,R(cx+dir*28,cy+7,0,'halfKneel',-dir),R(cx+dir*4,cy+4,0,'guard',dir),'','Recover facing','d')];
 }
 // Sprawl, bridge or hop over the attempted leg trap before circling
 // behind; the final rear waist control is intentionally shared.
 const face=dir,base=R(cx-face*7,cy+3,0,carry?'crouch':'kneel',face);
 const evade=copy(d1);
 if(single||double){evade.angles=P.prone.slice();evade.angles[5]=single?-48:-82;evade.angles[7]=double?-88:-65;evade.z=0;}
 else if(carry){evade.angles=P.crouch.slice();evade.z=0;}
 else if(bridge){evade.angles=P.bridge.slice();evade.z=0;}
 else {evade.angles=P.tuck.slice();evade.z=toe?11:15;}
 const label=single?'Kick trapped leg back and sprawl':double?'Sprawl both legs back':carry?'Drop weight off shoulders':bridge?'Bridge out of linked hands':toe?'Step over ankle trap':'Hop over sweeping leg';
 const circleA=R(cx-face*4,cy+2,0,'halfKneel',face),circleD=R(cx-face*24,cy-5,0,'run',face);
 const endA=R(cx,cy,0,'guard',face),endD=R(cx-face*18,cy+2,0,'waist',face);
 return [...opening,...(carry?[q(.24,copy(a0),{...copy(d0),z:Math.max(0,d0.z-2)},'','Loosen shoulder grip','d')]:[]),q(.34,a1,d1,'','Interrupt '+name,'d'),q(.48,base,evade,'',label,'d'),q(.68,circleA,circleD,'','Circle behind attacker','d'),q(.88,endA,endD,'rear-waist','Take back control','d')];
}
// A grounded defender rolls away from the specific impact lane or kicks
// the attacker away. Keep the attempted strike out of the contact cues.
function groundDefenceFrames(n,source=null){
 const id=n.counterOf||n.blockOf,orig=A[id],desc=descriptor(orig),keys=core(desc.clip,desc.grip)||[];
 const first=keys[0],next=keys[1];if(!first||!next)throw Error('Missing ground setup '+id);
 const name=(orig.name||'ground move').toLowerCase(),kick=/kicks? .*away/.test(n.lines?.[0]||'');
 const stomp=/stomp/.test(id),flip=/moonsault/.test(id),senton=/senton/.test(id),air=keys.some(f=>f.a.z>8);
 const knee=/knee/.test(id),leg=/leg_drop|dragon_screw/.test(id),head=/headbutt|elbow_neck|choke/.test(id),arm=/arm/.test(id);
 const q=(t,a,d,c,stage,owner='a',clip)=>({...F(t,a,d,c,stage),owner,...(clip?{contactClip:clip}:{})});
 let a0=copy(first.a),d0=copy(first.d);
 const dx=source?source.d.x-d0.x:0,dy=source?source.d.y-d0.y:0;
 const shift=p=>{const r=copy(p);r.x=clamp(r.x+dx,-103,103);r.y=clamp(r.y+dy,-59,41);return r;};
 a0=shift(a0);d0=shift(d0);
 const dir=a0.x<=d0.x?1:-1,side=d0.y>8?-1:1;
 const approach=shift(next.a),prepD=copy(d0);
 const opening=[q(.16,a0,d0,first.contact||'','Attempt '+name)];
 if(kick){
  const turn=copy(prepD);turn.z=0;turn.angles=turn.angles.map((v,i)=>mix(v,P.sideDown[i],.5));turn.face=-dir;
  const attacker=copy(approach);attacker.z=0;attacker.rot=0;
  const fend=R(d0.x,d0.y,0,'sideDown',-dir);fend.angles[5]=-65;fend.angles[6]=45;fend.angles[7]=80;fend.angles[8]=-12;
  const hitA=R(d0.x-dir*17,d0.y,0,'sell',dir);
  const backA=R(clamp(d0.x-dir*32,-102,102),d0.y+side*4,0,'sell',dir);
  const upD=R(d0.x,d0.y+side*8,0,'plantHand',-dir);
  return [...opening,q(.31,attacker,turn,'',leg?'Pull trapped ankle free':arm?'Free trapped wrist':head?'Release rope pressure and turn':knee?'Turn away from back pressure':'Turn under attacker','d'),q(.46,hitA,fend,'strike','Grounded defender kicks attacker away','d','kick'),q(.65,backA,upD,'','Plant hand after kick','d'),q(.78,backA,atPose(upD,'halfKneel'),'','Rise through one knee','d'),q(.91,atPose(backA,'guard'),atPose(upD,'guard'),'','Both standing','d')];
 }
 const rollD=copy(d0);rollD.z=0;rollD.rot=0;rollD.x=clamp(d0.x+dir*(stomp?14:10),-103,103);rollD.y=clamp(d0.y+side*15,-59,41);
 rollD.angles=rollD.angles.map((v,i)=>mix(v,P.sideDown[i],.55));
 const clearD=atPose(rollD,'sideDown',dir*5,side*8);clearD.x=clamp(clearD.x,-103,103);clearD.y=clamp(clearD.y,-59,41);
 const contactIndex=keys.findIndex(f=>f.contact==='strike'||f.contact==='body'||/landing|lands|across chest|impact/i.test(f.stage));
 const missed=shift(keys[contactIndex<1?Math.min(2,keys.length-1):contactIndex].a);
 const wind=keys.slice(1,contactIndex>1?contactIndex:2);
 const prep=wind.map((f,i)=>q(.28+.12*i/Math.max(1,wind.length),shift(f.a),copy(rollD),'','Roll clear of '+name,'d'));
 const down=copy(missed);down.z=0;
 const recover=atPose(down,stomp?'bootPlant':flip?'halfKneel':senton?'seated':air||leg?'seated':knee?'kneel':head?'plantHand':'halfKneel');
 const riseA=atPose(recover,'halfKneel',-dir*8,0),riseD=atPose(clearD,'plantHand');
 const endA=atPose(riseA,'guard'),endD=atPose(riseD,'guard');endA.face=dir;endD.face=-dir;
 return [...opening,...prep,q(.49,down,clearD,'','Missed '+name,'d'),q(.65,recover,riseD,'',stomp?'Replant missed boot':flip?'Land from empty backflip':senton?'Recover from missed senton':'Recover from empty canvas','d'),q(.79,riseA,atPose(riseD,'halfKneel'),'','Rise separately','d'),q(.92,endA,endD,'','Both standing','d')];
}
// Preserve the acrobatic entry and interrupted rotation without playing
// the landed attack or the rana's pin-count sequence.
function luchaDefenceFrames(n){
 const id=n.counterOf||n.blockOf,orig=A[id],desc=descriptor(orig);
 const name=(orig.name||'lucha move').toLowerCase();
 const rana=/rana/.test(id),pin=id==='lc_rana_pin',scissors=/headscissors/.test(id),wheel=id==='lc_wheelbarrow',cart=id==='lc_arm_drag_wheel',kick=id==='lc_head_kick',hands=id==='lc_handspring',rope=id==='lc_rope_walk',flip=id==='lc_dropkick_flip';
 // These rope moves have their real approach authored in topChoreo,
 // rather than in the underlying finalCore fallback.
 const keys=hands||rope?build(null,orig).seq.slice(1,-1):core(desc.clip,desc.grip)||[];
 const first=keys[0];if(!first||keys.length<2)throw Error('Missing lucha setup '+id);
 const dir=first.a.face||1,q=(t,a,d,c,stage,owner='a')=>({...F(t,a,d,c,stage),owner});
 const target=copy(first.d),a0=copy(first.a);
 const stop=keys.findIndex(f=>hands?/spring backwards/i.test(f.stage):rope?/launch/i.test(f.stage):flip?/dropkick on return/i.test(f.stage):/scissor|around head|swing around|cartwheel|corkscrew|hook waist|high kick/i.test(f.stage));
 const index=stop>0?stop:1,entry=keys[index],mid=copy(entry.a);
 const cx=clamp(target.x,-65,65),cy=clamp(target.y,-35,25);
 const guard=R(cx,cy,0,'guard',-dir);
 const prep=keys.slice(1,index).map((f,i)=>q(.14+.22*(i+1)/index,copy(f.a),copy(guard),'',f.stage,'a'));
 const opening=[q(.12,a0,target,first.contact||'','Attempt '+name),...prep];
 const checkD=R(cx,cy,0,rana||scissors||wheel?'grab':'guard',target.face);
 if(n.blockOf){
  const abort=copy(mid);abort.x=clamp(cx-dir*(kick?13:wheel?14:pin?12:18),-105,105);abort.y=cy-8;
  if(pin){abort.angles=P.tuck.slice();abort.rot=dir*50;}
  const touch=R(clamp(cx-dir*(flip?33:rope?25:pin?16:21),-105,105),cy-10,0,kick?'bootPlant':cart||pin?'plantHand':hands?'halfKneel':rana||wheel?'crouch':'halfKneel',dir);
  const endA=R(touch.x-dir*8,cy-8,0,'guard',dir),endD=R(cx+dir*9,cy+5,0,'guard',-dir);
  return [...opening,...(cart?[q(.22,R(cx-dir*20,cy-3,0,'wrist',dir),copy(target),'','Release wrist before aborting cartwheel')]:[]),q(.46,abort,checkD,'',pin?'Abort folding pin entry':rana?'Release scissor entry':wheel?'Unhook waist before throw':cart?'Abort arm-drag rotation':kick?'Withdraw high kick':rope?'Land short from rope walk':'Abort '+name,'d'),q(.67,touch,guard,'','Land without contact','d'),q(.88,endA,endD,'','Face each other again','d')];
 }
 const flight=copy(mid);flight.x=cx-dir*13;flight.y=cy;flight.z=Math.max(kick?3:8,Math.min(30,flight.z));
 if(pin){flight.angles=P.tuck.slice();flight.rot=dir*45;}
 const caught=copy(flight);caught.x=cx-dir*6;caught.z=kick?10:Math.min(24,Math.max(16,flight.z));caught.rot*=.65;
 const carry=R(cx,cy,0,'carry',-dir);
 const label=kick?'Catch raised leg and scoop':pin?'Catch compact rana pin entry':rana?'Catch scissor entry':wheel?'Catch wheelbarrow at waist':cart?'Catch cartwheel rotation':rope?'Catch rope-walk leap':hands?'Catch handspring rebound':'Catch airborne rotation';
 const lift=R(cx-dir*8,cy,24,'flat',dir,dir*20),load=R(cx,cy,0,'carry',-dir);
 const land=R(cx-dir*27,cy+6,0,'flat',dir),kneel=R(cx-dir*8,cy+3,0,'kneel',-dir);
 // The defender strips the wrist before intercepting the cartwheel.
 return [...opening,...(cart?[q(.22,R(cx-dir*20,cy-3,0,'wrist',dir),copy(target),'','Release wrist before cartwheel')]:[]),q(.40,flight,checkD,'','Intercept '+name,'d'),q(.53,caught,carry,'body',label,'d'),q(.65,lift,load,'body','Defender prepares counter slam','d'),q(.80,land,kneel,'','Counter slam landing','d'),q(.91,land,R(cx-dir*5,cy,0,'guard',-dir),'','Defender in control','d')];
}
// Failed pin attempts retain their own entry, leverage change and escape.
function pinReversalFrames(n){
 const r=([x,p,face=1,y=5,z=0,rot=0])=>R(x,y,z,p,face,rot);
 const entries={
  pn_small_package:[
   [[-21,"headlock",1,8],[5,"crouch",-1,-4],"leg","Reach for small package"],
   [[-6,"tuck"],[4,"seated",-1],"","Defender widens base and sits"],
   [[-11,"flat",1,-4],[4,"kneel",-1,8],"leg","Defender folds attacker back briefly"],
   [[-17,"sideDown"],[12,"halfKneel",-1],"","Unhook legs and separate"]
  ],
  pn_schoolboy:[
   [[12,"crouch",-1,3],[-4,"guard",-1,0],"","Slip behind knees"],
   [[8,"kneel",-1],[-5,"crouch",-1],"","Defender drops hips and braces"],
   [[3,"sideDown",-1],[-8,"seated",1],"","Turn over trapped leg"],
   [[18,"plantHand",-1],[-16,"halfKneel",1],"","Step clear of schoolboy"]
  ],
  pn_inside_cradle:[
   [[6,"headlock",1,10],[-12,"crouch",-1,-6],"leg","Reach inside for head and near leg"],
   [[-6,"tuck",1,7],[5,"plantHand",-1,3],"","Defender posts free hand"],
   [[-5,"sideDown",1,6,0,25],[6,"tuck",-1,5,0,-35],"","Roll across posted shoulder"],
   [[-19,"kneel"],[14,"bootPlant",-1],"","Slip head free"]
  ],
  pn_crucifix:[
   [[-24,"grab",1,0],[15,"guard",-1,-1],"arm","Hook arm for crucifix"],
   [[-1,"spread",1,4,9,80],[5,"crouch",-1,3],"","Defender bends under arm trap"],
   [[-7,"tuck",1,6,0,115],[6,"halfKneel",-1],"","Shake attacker off shoulder"],
   [[-21,"sideDown"],[15,"guard",-1,0],"","Withdraw trapped arm"]
  ],
  pn_sunset:[
   [[-25,"run",1,0],[7,"guard",-1,0],"","Approach for sunset flip"],
   [[3,"tuck",1,1,17,150],[7,"crouch",-1,2],"","Flip over waist"],
   [[18,"seated",-1,6],[8,"crouch",-1,3],"","Defender stays on feet against pull"],
   [[25,"sideDown",-1],[-9,"guard",1,0],"","Defender steps over and out"]
  ],
  pn_victory_roll:[
   [[-15,"run",1,0],[8,"guard",1,2],"","Approach from behind"],
   [[2,"seated",1,2,25],[7,"crouch",1,3],"","Defender leans forward under shoulder ride"],
   [[14,"tuck",1,5,6,110],[0,"plantHand",1,5],"","Roll over without securing legs"],
   [[24,"kneel",-1],[-12,"halfKneel",1],"","Defender rolls to opposite side"]
  ],
  pn_backslide:[
   [[-19,"grab",-1,0],[16,"grab",1,0],"arm","Interlock arms back to back"],
   [[-5,"crouch",-1,3],[5,"bootPlant",1,2],"","Defender plants feet against pull"],
   [[-9,"kneel",-1],[10,"wrist",1,2],"","Unwind one arm and pivot"],
   [[-18,"halfKneel",1],[17,"guard",-1,0],"","Break remaining arm hook"]
  ],
  pn_oconnor:[
   [[-24,"waist",1,6],[0,"guard",1,-6],"rear-waist","Catch waist from behind"],
   [[-9,"bridge",1,5],[4,"crouch",1,4],"","Defender lowers centre of gravity"],
   [[-14,"flat",1,7],[9,"bootPlant",1,3],"","Step through waist grip"],
   [[-23,"plantHand"],[18,"guard",-1,0],"","Turn to face attacker"]
  ],
  pn_jackknife:[
   [[-10,"kneel"],[8,"flat",-1,7],"","Approach feet for jackknife"],
   [[13,"crouch",-1,-1],[-4,"tuck",-1,7],"leg","Attempt to fold both legs"],
   [[15,"fall",-1,5,2,-20],[2,"sideDown",-1,6],"","Defender extends legs and turns onto hip"],
   [[27,"halfKneel",-1],[-13,"plantHand",1],"","Roll clear before shoulders are trapped"]
  ],
  pn_magistral:[
   [[-10,"wrist",1,4],[-2,"kneel",-1,2],"wrist","Thread arm for La Magistral"],
   [[1,"tuck",1,5,0,130],[8,"plantHand",-1],"","Defender posts rather than rolling over"],
   [[5,"seated",-1,7],[10,"halfKneel",-1],"","Pull elbow out of trap"],
   [[-17,"kneel"],[21,"guard",-1,0],"","Unwind cradle"]
  ],
  pn_bridge_rollup:[
   [[-16,"waist",1,12],[6,"crouch",1,-2],"rear-waist","Secure rear hold for bridging rollup"],
   [[-5,"bridge",1,5],[3,"tuck",1,5,4,85],"","Defender turns sideways out of arch"],
   [[-9,"sideDown",1,7],[10,"plantHand",1,5],"","Bridge collapses as waist grip opens"],
   [[-22,"halfKneel"],[18,"guard",-1,0],"","Defender rises from side"]
  ]
 };
 const entry=entries[n.counterOf];if(!entry)throw Error('Unknown pin reversal '+n.counterOf);
 const seq=entry.map(([a,d,c,stage],i)=>({...F([.16,.37,.58,.76][i],r(a),r(d),c,i===0?'Attempt '+(A[n.counterOf].name||'pin').toLowerCase()+' — '+stage:stage),owner:i===0?'a':'d'}));
 if(n.counterOf==='pn_magistral')seq.splice(1,0,{...seq[0],t:.23,a:copy(seq[0].a),d:copy(seq[0].d),contact:'',owner:'d',stage:'Free wrist before posting'});
 if(n.counterOf==='pn_crucifix')seq.splice(1,0,{...seq[0],t:.23,a:copy(seq[0].a),d:copy(seq[0].d),contact:'',owner:'d',stage:'Free arm before ducking under'});
 const last=seq.at(-1),dir=last.a.x<last.d.x?1:-1;
 seq.push({...F(.86,r([dir*-24,'halfKneel',dir,3]),r([dir*22,'guard',-dir,0]),'','Defender back on feet'),owner:'d'});
 seq.push({...F(.94,r([dir*-27,'guard',dir,0]),r([dir*24,'guard',-dir,0]),'','Both standing without a count'),owner:'d'});
 return seq;
}
// Rest holds keep the original grip, but each has a different attempted
// escape and a different reapplication of pressure if the attempt fails.
function restDefenceFrames(n){
 const id=n.blockOf||n.counterOf,orig=A[id],desc=descriptor(orig),held=core(desc.clip,desc.grip).at(-1);
 const grip=held.contact||desc.grip||'ground-back',name=(orig.name||'hold').toLowerCase();
 // [escape pose, supporting pose, direction, roll, struggle, release]
 const profiles={
  rs_side_headlock:['halfKneel','seated',1,18,'Turn chin into elbow and post free hand','Slide head under the arm'],
  rs_armbar_rest:['tuck','seated',1,-28,'Bend elbow and turn trapped shoulder','Pull elbow across hips'],
  rs_body_scissors:['seated','bridge',-1,34,'Plant heel and turn hips between legs','Unthread waist from scissors'],
  rs_nerve_hold:['wrist','kneel',1,12,'Raise shoulder and peel fingers','Push hand off neck'],
  rs_front_chancery:['plantHand','headlock',-1,-24,'Post both knees and duck chin','Slip backwards under forearm'],
  rs_leg_lace:['tuck','bridge',1,42,'Rotate ankles and draw knees together','Uncross legs and roll away'],
  rs_seated_chinlock:['halfKneel','kneel',1,9,'Drive up against knee in back','Duck chin and prise forearm away'],
  rs_hammerlock_mat:['prone','kneel',-1,-32,'Roll toward trapped shoulder','Bring wrist around the hip'],
  rs_reverse_chinlock:['sideDown','seated',-1,29,'Turn sideways against rearward pull','Slide head out of reverse grip'],
  rs_mat_stretch:['sideDown','seated',1,-17,'Draw extended arm towards chest','Roll inward to shorten lever'],
  rs_wrist_mat:['plantHand','kneel',-1,21,'Turn palm inward and raise elbow','Pull wrist underneath body']
 };
 const p=profiles[id];if(!p)throw Error('Unknown rest hold '+id);
 const [pose,support,dir,rot,struggle,release]=p;
 const q=(t,a,d,c,stage,owner='a')=>({...F(t,a,d,c,stage),owner});
 const a=copy(held.a),d=copy(held.d);
 const shift=(r,x,y)=>{const z=copy(r);z.x+=x;z.y+=y;return z;};
 const blend=(r,target,k)=>{const z=copy(r);z.angles=z.angles.map((v,i)=>mix(v,P[target][i],k));return z;};
 if(n.blockOf){
  // The grip stays engaged. Only small joint changes are possible
  // before the original hold is reapplied; never replace it with a crawl.
  const reach=blend(d,pose,.18),brace=blend(a,support,.12);
  const pulledA=shift(a,-dir*8,dir*2),pulledD=shift(d,-dir*8,dir*2);
  return [q(.20,a,d,grip,'Maintain original hold: '+name),q(.43,brace,reach,grip,struggle),
   q(.67,pulledA,pulledD,grip,'Attacker blocks escape and reapplies '+name),
   q(.85,copy(pulledA),copy(pulledD),grip,'Hold remains locked')];
 }
 const side=a.x<=d.x?1:-1;
 const turnA=blend(a,support,.4),turnD=blend(d,pose,.72);
 turnD.rot=rot;turnD.x+=side*5;turnD.y+=dir*4;
 const clearA=atPose(shift(a,-side*9,-dir*3),support);
 const clearD=atPose(shift(d,side*15,dir*5),pose);clearD.rot=rot*.35;
 const riseA=atPose(shift(clearA,-side*5,0),'halfKneel');
 const riseD=atPose(shift(clearD,side*7,0),'halfKneel');
 const endA=atPose(riseA,'guard'),endD=atPose(riseD,'guard');endA.face=side;endD.face=-side;
 return [q(.18,a,d,grip,'Caught in '+name),...(id==='rs_reverse_chinlock'?[q(.24,copy(a),copy(d),'','Loosen chinlock before turning','d')]:[]),q(.37,turnA,turnD,'',struggle,'d'),
  q(.55,clearA,clearD,'',release,'d'),q(.73,riseA,riseD,'','Defender pushes to feet','d'),
  q(.90,endA,endD,'','Both free; defender in control','d')];
}
// Individual heel interruptions preserve the tactic's position and direction.
// The defender owns the retaliation; the attempted foul never lands.
function heelReversalFrames(n){
 const id=n.counterOf,name=A[id].name.toLowerCase();
 const r=([x,p,face=1,y=0,z=0,rot=0])=>R(x,y,z,p,face,rot);
 const q=(t,a,d,c,stage,owner='d',clip)=>({...F(t,a,d,c,stage),owner,...(clip?{contactClip:clip}:{})});
 if(id==='hl_stall'){
  const ar=(x,y,p,face=1,z=0)=>arenaRoot(x,y,p,face,z);
  return [q(.15,ar(745,335,'neutral',-1),ar(660,335,'guard',1),'','Stalling on floor','a'),
   q(.32,ar(745,335,'spread',-1),ar(716,335,'run',1),'','Defender follows to floor'),
   q(.49,ar(735,335,'sell',-1),ar(749,335,'grab',-1),'','Turn staller towards ring'),
   q(.67,ar(690,335,'tuck',-1,3),ar(715,335,'grab',-1),'','Throw through bottom rope'),
   q(.82,ar(630,335,'halfKneel',-1),ar(675,335,'tuck',-1),'','Defender slides back inside'),
   q(.94,ar(590,335,'guard',1),ar(650,335,'guard',-1),'','Both inside; defender in control')];
 }
 const e={
  hl_hair_pull:[
   [[-10,'grab'],[6,'crouch',-1],'head','Hair grip'],
   [[-9,'wrist'],[7,'wrist',-1],'wrist','Defender catches pulling wrist'],
   [[-11,'sell'],[8,'grab',-1],'','Peel hand away'],
   [[-8,'sell'],[7,'punch',-1],'punch','Fire back'],
   [[-27,'sell'],[24,'guard',-1],'','Grip broken']],
  hl_ref_argue:[
   [[-22,'spread',-1,-5],[20,'halfKneel',-1,3],'','Argue with official'],
   [[-18,'celebrate',-1,-7],[-2,'grab',-1,-4],'','Defender approaches from behind'],
   [[-10,'sell',1,-5],[7,'wrist',-1,-4],'','Spin attacker round'],
   [[-8,'sell',1,-4],[7,'punch',-1,-4],'punch','Right hand after turn'],
   [[-24,'sell',1,-6],[17,'guard',-1,-4],'','Argument interrupted']],
  hl_thumb:[
   [[-12,'guard'],[10,'guard',-1],'','Conceal thumb'],
   [[-7,'punch'],[8,'wrist',-1],'wrist','Intercept thumb before eye'],
   [[-10,'grab'],[11,'guard',-1],'','Knock hand aside'],
   [[-7,'sell'],[8,'punch',-1],'punch','Answer with punch'],
   [[-24,'sell'],[25,'guard',-1],'','Eye jab avoided']],
  hl_low_blow_tease:[
   [[-14,'spread'],[13,'guard',-1],'','Distract before knee kick'],
   [[-9,'thighKick'],[7,'crouch',-1],'leg','Catch kicking leg'],
   [[-12,'halfKneel',-1,3,0,18],[10,'grab',-1,3],'','Turn attacker off balance'],
   [[-7,'sell',1,3],[8,'elbow',-1,3],'forearm','Return forearm'],
   [[-29,'sell',1,6],[21,'guard',-1,3],'','Kick intercepted']],
  hl_rope_leverage:[
   [[100,'ropeBrace',1,2],[81,'crouch',-1,4],'','Illegal rope leverage'],
   [[98,'sell',1,2],[81,'halfKneel',-1,4],'','Referee orders hand off ropes'],
   [[88,'grab',-1,2],[70,'grab',1,4],'','Defender turns into opening'],
   [[80,'sell',-1,3],[65,'punch',1,3],'punch','Take advantage'],
   [[94,'sell',-1,5],[62,'guard',1,3],'','Rope grip released']],
  hl_mock:[
   [[-24,'celebrate',1,-8],[24,'guard',-1,0],'','Mock signature pose'],
   [[-18,'spread',1,-8],[6,'run',-1,-5],'','Defender closes on showboater'],
   [[-9,'celebrate',1,-5],[9,'elbow',-1,-5],'','Catch mid-pose'],
   [[-8,'sell',1,-5],[7,'elbow',-1,-5],'forearm','Forearm interrupts mockery'],
   [[-29,'sell',1,-7],[22,'guard',-1,-5],'','Showboater recoils']],
  hl_choke_shirt:[
   [[-12,'wrist'],[9,'guard',-1],'','Unwrap wrist tape'],
   [[-9,'headlock'],[5,'grab',-1],'head','Referee calls for release'],
   [[-17,'spread'],[6,'guard',-1],'','Choke released; defender steps forward'],
   [[-8,'sell'],[7,'elbow',-1],'forearm','Defender comes back swinging'],
   [[-32,'sell'],[19,'guard',-1],'','Tape choke interrupted']],
  hl_bite:[
   [[-10,'grab'],[8,'guard',-1],'head','Reach for forehead'],
   [[-7,'headbutt'],[6,'grab',-1],'upper-body','Defender pushes face away'],
   [[-14,'sell'],[10,'headbutt',-1],'','Draw head back'],
   [[-5,'sell'],[6,'headbutt',-1],'headbutt','Defender returns headbutt'],
   [[-23,'sell',1,-4],[23,'guard',-1,2],'','Bite stopped']],
  hl_rake:[
   [[-10,'grab'],[8,'guard',-1],'','Reach across eyes'],
   [[-8,'chop'],[7,'ropeBrace',-1],'wrist','Raise arm to shield face'],
   [[-13,'wrist',1,4],[10,'elbow',-1,4],'','Brush raking hand aside'],
   [[-7,'sell',1,4],[8,'elbow',-1,4],'forearm','Forearm in reply'],
   [[-25,'sell',1,8],[22,'guard',-1,4],'','Eyes protected']],
  hl_fake_injury:[
   [[-22,'halfKneel'],[18,'guard',-1],'','Clutch knee'],
   [[-16,'kneel'],[12,'guard',-1],'','Defender stays out of trap'],
   [[-10,'crouch'],[10,'guard',-1],'','Attacker springs up'],
   [[-8,'sell'],[7,'kick',-1],'kick','Catch rising attacker with kick'],
   [[-31,'sell',1,2],[22,'guard',-1],'','Fake injury exposed']],
  hl_beg:[
   [[72,'kneel',-1,-26],[39,'guard',1,-14],'','Plead for mercy in corner'],
   [[65,'halfKneel',-1,-23],[45,'grab',1,-19],'','Defender takes wrist'],
   [[48,'sell',-1,-15],[34,'wrist',1,-15],'','Pull attacker from corner'],
   [[39,'sell',-1,-10],[24,'punch',1,-10],'punch','Let fly away from corner'],
   [[58,'sell',-1,-5],[15,'guard',1,-10],'','Begging ignored']],
  hl_distraction_apron:[
   [[105,'ropeBrace',1,4],[68,'guard',1,5],'','Gesture towards apron'],
   [[102,'celebrate',1,4],[83,'run',1,5],'','Referee ignores distraction'],
   [[92,'spread',1,4],[77,'elbow',1,4],'','Approach while attacker looks away'],
   [[85,'sell',1,4],[64,'elbow',1,0],'forearm','Catch distracted attacker'],
   [[93,'sell',-1,7],[58,'guard',1,4],'','Both inside ropes']],
  hl_strut:[
   [[-24,'neutral',1,-9],[25,'guard',-1,2],'','Turn to crowd'],
   [[6,'celebrate',1,-15],[-15,'run',1,-13],'','Defender follows strut'],
   [[24,'spread',1,-9],[8,'elbow',1,-9],'','Close behind showboater'],
   [[22,'sell',1,-9],[1,'elbow',1,-11],'forearm','Forearm to back of head'],
   [[42,'sell',-1,-5],[-3,'guard',1,-9],'','Strut interrupted']]
 }[id];if(!e)throw Error('Unknown heel reversal '+id);
 const seq=e.map(([a,d,c,label],i)=>q([.16,.36,.50,.67,.91][i],r(a),r(d),i===3?'strike':c,
  i===0&&!['hl_rope_leverage','hl_distraction_apron'].includes(id)?'Attempt '+name+' — '+label:label,i===0?'a':'d',i===3?c:undefined));
 if(id==='hl_fake_injury')seq.splice(4,0,q(.74,r([-8,'sell']),r([7,'kick',-1]),'','Retract kick before separation'));
 return seq;
}
// Each interrupted comeback has its own wind-up, interception and fall.
// Keep the actual counter knee and avoid showing a successful initial attack.
function comebackCutoffFrames(n){
 const id=n.counterOf,name=A[id].name.toLowerCase();
 const r=([x,p,face=1,y=0,z=0,rot=0])=>R(x,y,z,p,face,rot);
 const q=(t,a,d,c,label,owner='d',clip)=>({...F(t,r(a),r(d),c,label),owner,...(clip?{contactClip:clip}:{})});
 const e={
  fr_no_sell:[[-11,'guard'],[10,'elbow',-1],[-8,'celebrate'],[8,'guard',-1],0,0,1,'crouch','flat','Stand firm against forearms','Defender changes level'],
  fr_punch_flurry:[[-19,'guard'],[9,'guard',-1],[-9,'punch'],[8,'wrist',-1],0,2,1,'halfKneel','sideDown','Load comeback fist','Check fist before it lands'],
  fr_ten_punches:[[78,'grab',1,-26],[92,'guard',-1,-32],[76,'halfKneel',1,-24],[90,'grab',-1,-26],73,-24,1,'kneel','flat','Start climbing corner','Defender cuts off climb'],
  fr_shake_ropes:[[-75,'run',-1,0],[18,'guard',-1,3],[-98,'ropeBrace',-1,2],[-72,'run',-1,3],-75,2,-1,'ropeBrace','sideDown','Reach for ropes','Defender closes from behind'],
  fr_second_wind:[[-21,'halfKneel',1,5],[24,'guard',-1,3],[-12,'crouch',1,3],[10,'grab',-1,3],0,3,1,'plantHand','prone','Struggle up from knee','Cut off rise'],
  fr_crowd_clap:[[-28,'neutral',1,-7],[26,'guard',-1,0],[-15,'overhead',1,-7],[6,'run',-1,-6],-3,-6,1,'kneel','sideDown','Turn to crowd','Close while hands are overhead'],
  fr_atomic_drop:[[-9,'waist',1,0],[6,'guard',1,2],[-8,'lift',1,2],[7,'wrist',-1,2],0,2,1,'crouch','flat','Reach for rear lift','Defender turns before being lifted'],
  fr_back_body_drop:[[-12,'crouch'],[32,'run',-1,2],[-9,'lift'],[8,'guard',-1,2],0,0,1,'plantHand','prone','Duck incoming charge','Defender pulls up instead of being thrown'],
  fr_flying_forearm:[[-65,'run'],[20,'guard',-1,3],[-18,'elbow',1,2,6],[8,'guard',-1,2],0,2,1,'tuck','sideDown','Run up for flying forearm','Intercept leap on descent'],
  fr_inverted_atomic:[[-10,'grab'],[7,'guard',-1,2],[-8,'lift',1,-3],[8,'grab',-1,-3],0,-3,1,'halfKneel','flat','Reach for front lift','Defender braces before lift'],
  fr_hulk_kick:[[-70,'run'],[20,'guard',-1,3],[-11,'kick',1,3,2],[10,'crouch',-1,3],0,3,1,'halfKneel','sideDown','Run in for boot','Defender steps inside kicking range'],
  fr_mounted_comeback:[[-11,'kneel',1,5],[10,'flat',-1,7],[-5,'grab',1,5],[9,'halfKneel',-1,7],0,6,1,'tuck','flat','Move in to mount','Defender rises before mount'],
  fr_fight_on_knees:[[-11,'kneel',1,5],[11,'kneel',-1,6],[-8,'elbow',1,4],[9,'halfKneel',-1,5],0,5,1,'kneel','prone','Square up on knees','Defender plants foot first']
 }[id];if(!e)throw Error('Unknown comeback counter '+id);
 const [a0,d0,a1,d1,x,y,dir,recoil,fall,start,interrupt]=e;
 const attacker=(dx,p,dy=0,z=0,rot=0)=>[x+dir*dx,p,dir,y+dy,z,rot],defender=(dx,p,dy=0)=>[x+dir*dx,p,-dir,y+dy];
 return [q(.16,a0,d0,'','Attempt '+name+' — '+start,'a'),
  q(.37,a1,d1,'',interrupt),
  q(.58,attacker(-6,'sell',0),defender(8,'knee',1),'strike','Defender knee to gut','d','bodyshot-knee'),
  q(.73,attacker(-15,recoil,3,0,dir*9),defender(14,'guard',2),'','Comeback cut off'),
  q(.91,attacker(-28,fall,6),defender(27,'guard',2),'','Attacker stays down')];
}
function defensiveFrames(n){
 const frames=familyDefenceFrames(n),kind=defenceType(n);
 if(kind==='suplex'||kind==='power'||kind==='neck'||kind==='submission'||kind==='running'||kind==='corner'||kind==='corner-escape'||kind==='chain-escape'||kind==='sprawl'||kind==='ground'||kind==='lucha'||kind==='pin-reversal'||kind==='rest'||kind==='heel-reversal'||kind==='comeback-cutoff')return frames;
 // Submission/rest reversals start inside the attempted hold, locked.
 const held=['submission','rest'].includes(kind)&&n.counterOf;
 if(!held&&!['suplex','neck','power','power-escape','corner','corner-escape','running','lucha','ground','chain-escape','pin-reversal','comeback-cutoff','heel-reversal','sprawl'].includes(kind))return frames;
 const orig=A[n.blockOf||n.counterOf],desc=orig&&descriptor(orig);
 let setup=null;try{const fr=desc&&core(desc.clip,desc.grip)||[];setup=held?fr.at(-1):fr.find(f=>f.t<=.34);}catch(_){}
 if(!setup)return frames;
 const name=(orig.name||'move').toLowerCase(),open={...frames[0],a:copy(setup.a),d:copy(setup.d),contact:setup.contact||desc.grip||frames[0].contact,stage:(held?'Caught in ':'Attempt ')+name,owner:held?'a':frames[0].owner};
 // Keep the shared grip where the move's own setup would not hold contact.
 if(open.contact&&resolveFrame(open,'defence:'+n.id).residual>2)return frames;
 // Keep the shared opening where a non-running setup is far from the next frame (ropes, apron, floor).
 const nx=frames[1];if(kind!=='running'&&nx&&Math.max(Math.abs(open.a.x-nx.a.x),Math.abs(open.d.x-nx.d.x))>80)return frames;
 return [open,...frames.slice(1)];
}
function familyDefenceFrames(n){
 const kind=defenceType(n),block=!!n.blockOf,r=(x,p,face=1,y=0,z=0,rot=0)=>R(x,y,z,p,face,rot);
 const q=(t,a,d,c,stage,owner='d')=>({...F(t,a,d,c,stage),owner,contactClip:c==='strike'?(kind==='corner'?'kick':kind==='strike'?'forearm':kind==='ground'?'kick':n.id):undefined});
 const a=p=>r(-12,p),d=p=>r(10,p,-1),fall=r(-28,'flat',1,7);
 const guardA=r(-28,'guard'),guardD=r(28,'guard',-1);
 const line=n.lines?.[0]||'';
 if(kind==='standing-hold'){
  if(/hip-tosses/.test(line))return [q(.17,r(-10,'waist',1),r(4,'crouch',1),'body','Abdominal stretch','a'),q(.28,r(-8,'grab',1),r(4,'crouch',1,2),'upper-body','Defender lowers base under stretch','a'),q(.40,r(-4,'grab',1),r(5,'lift',-1),'arm','Defender turns hips'),q(.64,r(1,'tuck',1,2,20,110),r(6,'crouch',-1,2),'arm','Hip toss out of stretch'),q(.70,r(-7,'tuck',1,4,14,75),r(7,'crouch',-1,2),'','Release trapped arm as attacker descends'),q(.79,r(-24,'flat',1,7),r(8,'guard',-1),'','Attacker lands'),q(.86,r(-23,'plantHand',1,7),r(18,'guard',-1),'','Defender steps clear of hip toss'),q(.94,r(-22,'guard',1,0),guardD,'','Release stretch')];
  return [q(.19,r(-5,'grab',1),r(4,'sell',1),'upper-body','Octopus stretch','a'),q(.42,r(-8,'grab',1,0,8),r(5,'lift',1),'arm','Peel attacker off'),q(.60,r(-12,'tuck',1,3,3,35),r(8,'grab',-1),'','Unhook the raised leg'),q(.72,r(-22,'sell',1,3),r(10,'grab',-1),'','Break stretch'),q(.81,r(-24,'crouch',1,3),r(19,'guard',-1),'','Replant feet and step clear'),q(.90,guardA,guardD,'','Both free')];
 }
 if(kind==='chain-escape')return chainDefenceFrames(n);
 if(kind==='comeback-cutoff')return comebackCutoffFrames(n);
 if(kind==='pin-reversal')return pinReversalFrames(n);
 if(kind==='power-escape'){
  if(/bearhug/.test(line))return [q(.18,a('waist'),d('grab'),'body-clinch','Bearhug attempt','a'),q(.39,a('sell'),d('grab'),'head','Clap both ears'),q(.62,r(-7,'fall',1,4),r(5,'headlock',-1,3),'head','Defender headlock takeover'),q(.72,r(-16,'sideDown',1,6),r(3,'halfKneel',-1,4),'head','Lower under headlock'),q(.83,fall,r(2,'kneel',-1,5),'ground-head','Headlock on mat')];
  if(/dropkick/.test(line))return [q(.18,r(-47,'run'),d('guard'),'','Lariat rebound','a'),q(.37,r(-5,'chop'),r(10,'crouch',-1),'','Duck lariat'),q(.49,r(-8,'sell'),r(10,'tuck',-1,2,7),'','Spring into counter dropkick'),{...q(.60,r(-8,'sell'),r(8,'doublekick',-1,2,13),'strike','Counter dropkick'),contactClip:'dropkick'},q(.69,r(-16,'fall',1,3,3,25),r(12,'tuck',-1,4,9),'','Retract both boots and descend'),q(.84,fall,r(16,'sideDown',-1,6),'','Both land')];
  return [q(.18,r(-48,'run'),d('guard'),'','Shoulder charge','a'),q(.41,r(5,'run'),r(2,'flat',-1,5),'','Defender drops flat'),q(.60,r(18,'fall',1,3,7,35),r(3,'halfKneel',-1,4),'leg','Defender trips runner'),q(.68,r(24,'fall',1,5,4,22),r(4,'halfKneel',-1,4),'','Release trapped leg as runner falls'),q(.84,r(34,'flat',1,7),r(7,'guard',1),'','Attacker hits canvas')];
 }
 if(kind==='corner-escape'){
  if(/backflip/.test(line))return [q(.18,r(65,'tuck',1,-27,20),r(90,'guard',-1,-32),'','Backflip attempt','a'),q(.43,r(79,'flat',1,-28,22),r(86,'carry',-1,-28),'body','Catch in midair'),q(.68,r(58,'flat',1,-8),r(79,'kneel',-1,-11),'','Drop attacker'),q(.88,r(52,'halfKneel',1,-7),r(76,'guard',-1,-15),'','Defender free of corner')];
  return cornerDefenceFrames(n);
 }
 if(kind==='heel-reversal')return heelReversalFrames(n);
 if(kind==='submission')return submissionDefenceFrames(n);
 if(kind==='rest')return restDefenceFrames(n);
 if(kind==='suplex')return suplexDefenceFrames(n);
 if(kind==='neck')return neckDefenceFrames(n);
 if(kind==='strike')return strikeDefenceFrames(n);
 if(kind==='ground')return groundDefenceFrames(n);
 if(kind==='lucha')return luchaDefenceFrames(n);
 if(kind==='sprawl')return chainDefenceFrames(n);
 if(kind==='power')return powerDefenceFrames(n);
 if(kind==='corner')return cornerDefenceFrames(n);
 if(kind==='running')return runningDefenceFrames(n);
 throw Error('Unknown defensive outcome '+n.id);
}
const polishShapes={"os_apron_knee":[213,16,3,213,3,"runKnee","prone"],"rp_second_rope_elbow":[556,290,"sideDown",565,275],"fr_fight_on_knees":[1,0,"mountedFist",7,9,"halfKneel"],"os_post":[231,393,223,413]};
function descriptor(n){
 if(n.id==='knee_strike_block')return {clip:'kneeClinch',grip:'upper-body',duration:1700,custom:true};
 if(["strike_trade","corner_strikes","counter_rollup","gd_elbow_neck","hope_cutoff","target_strike","mat_scramble","floor_brawl","floor_counter","apron_stand","ramp_approach","floor_regroup","missile_dropkick","lc_rope_walk","lc_handspring"].includes(n.id))return {clip:'finalCore:'+n.id,grip:'',duration:1500,custom:true};
 if(["mat_hold","target_hold","submission_set","grounded_switch","leveraged_bridge","armbar_roll","submission_roll","springboard_rise","springboard_feint","top_rope_hesitation","aerial_attack","aerial_counter","springboard_strike","springboard_evaded","high_crossbody"].includes(n.id))return {clip:'coreAction:'+n.id,grip:'',duration:1550,custom:true};
 const attempted=n.blockOf||n.counterOf;
 if(n.counterOf&&ringsideFailureSpecs[attempted])return {clip:'ringsideFailure:'+n.id,grip:'',duration:2000,custom:true};
 if(superFailureSpecs[attempted])return {clip:'superFailure:'+n.id,grip:'',duration:n.blockOf?1750:1900,custom:true};
 if(diveFailureSpecs[attempted])return {clip:'diveFailure:'+n.id,grip:'',duration:n.blockOf?1750:2000,custom:true};
 if(aerialFailure(n))return {clip:'aerialFailure:'+n.id,grip:'',duration:n.blockOf?1750:1900,custom:true};
 if(defenceType(n))return {clip:'defence:'+n.id,grip:'',duration:n.blockOf?1350:1600,custom:true};
 if(ropeMoveIds.has(n.id))return {clip:'ropeCoverage:'+n.id,grip:G.PHYSICAL_GRIP_MOVES[n.id]||G.GRIP_ENTRY[n.id]||'',duration:({rope_rebound:4400,rope_run:2600,shove_ropes:3300,rp_rebound_lariat:2150,hl_stall:2800,hl_distraction_apron:2400})[n.id]||1750,custom:true};
 if(comboIds.has(n.id))return {clip:'comboCoverage:'+n.id,grip:'',duration:n.id==='sx_rolling_german'?2850:n.id==='double_down_count'?2300:1550,custom:true};
 if(coverageMoves[n.id])return {clip:'coverage:'+n.id,grip:G.PHYSICAL_GRIP_MOVES[n.id]||G.GRIP_ENTRY[n.id]||'',duration:n.id==='gd_ground_pound'?1600:/^pw_|^sx_|slam|gutbuster/.test(n.id)?1550:1250,custom:true};
 if(individualMoves[n.id])return {clip:'individual:'+n.id,grip:G.PHYSICAL_GRIP_MOVES[n.id]||'',duration:1450,custom:true};
 if(flightSpecs[n.id])return {clip:'flight:'+n.id,grip:'',duration:n.family==='dive'?1500:1400,custom:true};
 if(cornerSpecs[n.id])return {clip:'corner:'+n.id,grip:G.PHYSICAL_GRIP_MOVES[n.id]||'',duration:1250,custom:true};
 if(superSpecs[n.id])return {clip:'super:'+n.id,grip:superSpecs[n.id][4],duration:1750,custom:true};
 if(floorSpecs[n.id])return {clip:'floor:'+n.id,grip:floorSpecs[n.id][2],duration:1450,custom:true};
 if(defs[n.id])return defs[n.id];
 const original=A[n.counterOf||n.blockOf],base=original||n,f=base.family,id=base.id;
 if(n.blockOf)return{clip:'block',grip:G.PHYSICAL_GRIP_MOVES[base.id]||'',duration:1000,custom:false,attempt:descriptor(base)?.clip};
 if(n.counterOf||n.reverse)return{clip:'escape',grip:G.PHYSICAL_GRIP_MOVES[base.id]||'',duration:1100,custom:false,attempt:original?descriptor(base)?.clip:undefined};
 let clip=misc[id]||familyMap[f];if(!clip)return null;
 if(f==='strike'||f==='ground'||f==='running'||f==='corner'){if(/kick|boot|enzuigiri/.test(id))clip='kick';else if(/knee/.test(id))clip='knee';else if(/elbow|forearm/.test(id))clip='elbow';else if(/chop|slap/.test(id))clip='chop';else if(/headbutt/.test(id))clip='headbutt';else if(/lariat|spear|tackle/.test(id))clip='lariat';}
 if(f==='suplex'){if(/german|belly_back|dragon|tiger|saito|half_nelson/.test(id))clip='german';else if(/belly_belly|exploder|overhead|side|tbone/.test(id))clip='belly';else if(/cradle|fisherman/.test(id))clip='fisherman';else if(/ddt/.test(id))clip='ddt';}
 if(f==='power'){if(/bomb|sitout|alabama/.test(id))clip='bomb';else if(/press/.test(id))clip='press';else if(/choke/.test(id))clip='chokeslam';else if(/rack|argentine|bearhug/.test(id))clip='carry';}
 if(f==='neck'){if(/piledriver|tombstone/.test(id))clip='piledriver';else if(/cutter|stunner|bulldog/.test(id))clip='cutter';}
 if(f==='submission'||f==='rest'){if(/ankle|heel|toe|kneebar|leg_lace/.test(id))clip='ankle';else if(/crab|cloverleaf|sharpshooter/.test(id))clip='crab';else if(/figure_four|deathlock/.test(id))clip='figure4';else if(/sleeper|choke|chinlock|headlock|chancery/.test(id))clip='sleeper';}
 if(['aerial','springboard','dive'].includes(f)){if(/moon|shooting_star/.test(id))clip='moon';else if(/450|corkscrew|somersault/.test(id))clip='flip450';else if(/senton|swanton/.test(id))clip='senton';else if(/elbow/.test(id))clip='divingelbow';else if(/kick/.test(id))clip='dropkick';}
 return{clip,grip:G.PHYSICAL_GRIP_MOVES[id]||G.GRIP_ENTRY[id]||'',duration:/vertical|german|bomb|moon|frog|dive|flip|slam/.test(clip)?1400:1050,custom:false};
}
const R=(x=0,y=0,z=0,pose='guard',face=1,rot=0)=>({x,y,z,angles:P[pose].slice(),face,rot});
const copy=r=>({...r,angles:r.angles.slice()});
const pair=(a,d)=>({a,d});
const neutral=()=>pair(R(-25,0,0,'guard',1),R(25,3,0,'guard',-1));
const close=()=>pair(R(-13,0,0,'grab',1),R(13,2,0,'grab',-1));
function state(n){if(!n)return neutral();const f=neutral(),a=f.a,d=f.d;
 if(n.zone==='mat'){if(n.down==='d')Object.assign(d,R(20,8,0,'flat',-1));else if(n.down==='a')Object.assign(a,R(-20,8,0,'flat',1));else {Object.assign(a,R(-18,2,0,'kneel',1));Object.assign(d,R(18,5,0,'seated',-1));}}
 if(n.zone==='top'){
  const spring=n.id==='springboard_rise';
  Object.assign(a,perchPose({side:1,y:spring?275:151,spring},'ropeBalance'));
  Object.assign(d,n.id==='top_follow'?perchPose({side:1,y:151,spring:false},'ropeBrace',true):arenaRoot(490,280,n.down==='d'?'flat':'guard',1));
 }
 if(n.zone==='corner'){Object.assign(a,R(58,-20,0,'guard',1));Object.assign(d,R(90,-32,0,'sell',-1));}
 if(n.zone==='outside'){const l=outsideLocations(n),p=(zone,i)=>l.area==='ramp'?arenaRoot(466+i*37,88+i*23,n.down===(i?'d':'a')?'flat':'guard',i?-1:1):arenaRoot(zone==='ring'?645:zone==='apron'?698:738+i*29,320+i*14,n.down===(i?'d':'a')?'flat':'guard',i?-1:1);Object.assign(a,p(l.a,0));Object.assign(d,p(l.d,1));}
 const grip=G.GRIP_ENTRY[n.id];if(['headlock','front_facelock','waistlock','go_behind'].includes(n.id)&&n.zone==='standing'){const desc=descriptor(n),last=core(desc.clip,desc.grip).at(-1);return pair(copy(last.a),copy(last.d));}if(grip&&n.zone==='standing'){return pair(R(-12,0,0,grip==='wrist'?'wrist':grip==='head'?'headlock':grip==='rear-waist'?'waist':'grab',1),R(12,2,0,'grab',grip==='rear-waist'?1:-1))}
 return f;
}
// Intermediate choreography: root trajectories, individual pose vectors, and
// optional physical contact. Endpoint is always the actual destination metadata.
const F=(t,a,d,contact='',stage='Action')=>({t,a,d,contact,stage});
const kneeClinchShape=[4,-2,8,2];
// MA6: technique-specific wind-up and follow-through between existing
// collision keys. Do not change the authored collision poses, grip or
// final graph state; defences also use these preparations.
const strikePolish={
 chestChop:{wind:[-42,-62,142,12],follow:[-30,-55,86,18],label:'Draw open hand across chest'},
 uppercut:{wind:[-35,-75,30,100],follow:[-45,-62,140,65],label:'Dip and scoop upward'},
 headbuttStrike:{wind:[-55,-70,55,70],follow:[-35,-95,35,95],label:'Brace after head contact'},
 superkick:{chamber:[-24,35,112,-126],followLeg:[-12,14,63,-90],label:'Retract the striking boot'},
 bigBoot:{chamber:[-35,52,68,-15],followLeg:[-30,25,34,-42],label:'Step through and replant'},
 roundkick:{chamber:[-22,25,71,-106],followLeg:[-10,10,51,-66],label:'Pivot through the hip'},
 spinKick:{chamber:[-24,30,65,-88],followLeg:[-12,18,48,-74],label:'Complete the turn and replant'},
 backfist:{wind:[-95,18,38,65],follow:[-65,-30,94,20],label:'Turn the shoulder through'},
 discusLariat:{wind:[-125,12,135,-8],follow:[-42,-55,104,12],label:'Carry the lariat through'},
 'coverage:st_palm':{wind:[-42,-62,43,90],follow:[-44,-65,82,10],label:'Open palm extends then recoils'},
 'coverage:st_throat_thrust':{wind:[-35,-58,24,112],follow:[-35,-70,35,90],label:'Snatch the hand back quickly'},
 'coverage:st_mongolian':{wind:[-160,-5,160,5],follow:[-72,-18,72,18],label:'Both hands chop down'},
 'coverage:st_ripcord':{follow:[-48,-70,112,5],label:'Release the wrist and sweep through'},
 'coverage:st_rolling_koppu':{wind:[-92,-35,52,40],follow:[-45,-40,118,12],label:'Complete the rolling turn'},
 'coverage:st_backhand':{wind:[-105,-25,45,55],follow:[-52,-30,100,12],label:'Sweep back across the body'},
 'coverage:st_open_slap':{wind:[-40,-45,110,45],follow:[-55,-48,50,65],label:'Snap the open hand away'},
 'coverage:st_double_chop':{wind:[-155,0,155,0],follow:[-70,-35,70,35],label:'Both arms rebound'},
 'coverage:st_leg_kick':{chamber:[-18,24,47,-90],followLeg:[-10,16,42,-68],label:'Withdraw the low kick'},
 'coverage:st_body_kick':{chamber:[-25,32,80,-110],followLeg:[-12,22,56,-76],label:'Draw the knee back from ribs'},
 'coverage:st_side_kick':{chamber:[-16,22,92,-115],followLeg:[-12,14,65,-85],label:'Rechamber the side kick'},
 'coverage:st_axe_kick':{followLeg:[-12,18,38,-35],label:'Heel descends and foot replants'},
 'coverage:st_knee_strike':{followLeg:[-28,78,42,-55],label:'Land and absorb the running knee'},
 'coverage:rn_knee':{chamber:[-30,55,86,-99],followLeg:[-22,45,38,-52],label:'Knee retracts into running step'},
 'coverage:rn_elbow':{wind:[-43,-65,78,-105],follow:[-40,-52,84,-80],label:'Elbow passes the target'},
 'coverage:rn_lariat':{wind:[-45,-45,105,0],follow:[-42,-50,94,5],label:'Run through with arm extended'}
};
function strikePolishFrames(clip,keys){
 if(!keys?.length)return keys;
 // The bicycle knee must visibly switch legs before impact, rather than
 // using the same airborne running silhouette throughout.
 if(clip==='coverage:rn_bicycle_knee'&&keys.length===3){
  const [start,air,hit]=keys,swap={...air,a:copy(air.a),d:copy(air.d),t:air.t+(hit.t-air.t)*.44,stage:'Switch the leading knee in flight'};
  const p=swap.a.angles;
  [p[5],p[6],p[7],p[8]]=[-p[7],-p[8],-p[5],-p[6]];
  const land={...hit,a:R(hit.a.x+12,hit.a.y+3,0,'halfKneel',hit.a.face),d:R(hit.d.x+15,hit.d.y+5,0,'flat',hit.d.face),t:.94,contact:'',stage:'Land on one knee after bicycle strike'};
  return [start,air,swap,hit,land];
 }
 const spec=strikePolish[clip]||strikePolish[clip.replace(/^individual:/,'coverage:')];if(!spec)return keys;
 const hitIndex=keys.findIndex(k=>k.contact==='strike');
 if(hitIndex<1)return keys;
 const hit=keys[hitIndex],prev=keys[hitIndex-1],after=keys[hitIndex+1],out=keys.slice();
 const blend=(a,b,u,t,stage)=>({...a,t,a:interp(a.a,b.a,u),d:interp(a.d,b.d,u),contact:'',stage});
 const arms=(p,v)=>{for(let j=0;j<4;j++)p.angles[j+1]=v[j];};
 const legs=(p,v)=>{for(let j=0;j<4;j++)p.angles[j+5]=v[j];};
 // Add only free keys; never pause or disconnect an established wrist grip.
 if(!prev.contact&&hit.t-prev.t>.11&&(spec.wind||spec.chamber)){
  const k=blend(prev,hit,.42,prev.t+(hit.t-prev.t)*.42,'Distinct striking preparation');
  if(spec.wind)arms(k.a,spec.wind);
  if(spec.chamber)legs(k.a,spec.chamber);
  out.splice(hitIndex,0,k);
 }
 // A free recovery key carries the striking limb through the collision
 // before returning to guard. Keep the original contact and landing keys.
 if(after&&!after.contact&&after.t-hit.t>.12&&(spec.follow||spec.followLeg)){
  const k=blend(hit,after,.43,hit.t+(after.t-hit.t)*.43,spec.label);
  if(spec.follow)arms(k.a,spec.follow);
  if(spec.followLeg)legs(k.a,spec.followLeg);
  out.splice(out.indexOf(hit)+1,0,k);
 }
 return out;
}
// MA7: distinguish the mechanics of the compact three-key throws. Add
// weight-bearing load and airborne transfer keys between the existing
// authored grips and landings; never change the original collision key.
// The transfer remains elevated until the actual landing.
const throwPolish={
 'coverage:sx_belly_back':{load:'Set rear waist and bend knees',release:'Carry the hip across before falling',bend:10,arc:.62},
 'coverage:sx_northern':{load:'Drop hips beneath the opponent',release:'Arch beneath the lift',bend:14,arc:.48},
 'coverage:sx_dragon':{load:'Lower base under the full nelson',release:'Continue overhead nelson arc',bend:9,arc:.64},
 'coverage:sx_tiger':{load:'Load both trapped arms',release:'Turn through the trapped-arm bridge',bend:13,arc:.67},
 'coverage:sx_double_underhook':{load:'Gather weight between underhooks',release:'Turn the inverted body over',bend:12,arc:.54},
 'coverage:sx_butterfly':{load:'Crouch beneath butterfly grip',release:'Roll the folded body sideways',bend:11,arc:.66},
 'coverage:sx_half_nelson':{load:'Shift weight to one shoulder',release:'Continue single-shoulder throw',bend:8,arc:.7},
 'coverage:sx_saito':{load:'Sit into rear waist grip',release:'Rotate toward upper back',bend:15,arc:.72},
 'coverage:sx_falcon_arrow':{load:'Brace for vertical lift',release:'Turn vertical lift into seated drop',bend:10,arc:.48},
 'coverage:sx_exploder':{load:'Sink under the hooked thigh',release:'Turn sideways through release',bend:14,arc:.60},
 'coverage:sx_side':{load:'Set the side base',release:'Carry the sideways rotation',bend:9,arc:.60},
 'coverage:sx_overhead':{load:'Load both hips under the bearhug',release:'Extend the long overhead throw',bend:16,arc:.43},
 'coverage:sx_tbone':{load:'Brace beneath the hooked leg',release:'Turn across the shoulder',bend:12,arc:.65},
 'coverage:sx_gutwrench':{load:'Lower hips under waist grip',release:'Rotate across the waist',bend:12,arc:.58},
 'coverage:sx_cradle':{load:'Gather the folded leg and head',release:'Carry the folded body over',bend:13,arc:.59},
 'coverage:pw_body_slam':{load:'Scoop and bend through the knees',release:'Tip body off the chest',bend:14,arc:.57},
 'coverage:pw_scoop_powerslam':{load:'Catch momentum low',release:'Follow body forward to canvas',bend:11,arc:.65},
 'coverage:pw_sidewalk':{load:'Set side waist base',release:'Lower horizontal carry into sit-out',bend:10,arc:.48},
 'coverage:pw_uranage':{load:'Load under the arm',release:'Carry sideways lift into backward arc',bend:9,arc:.64},
 'coverage:pw_belly_bump':{load:'Compress before the hip pop',release:'Extend the long release throw',bend:15,arc:.40},
 'coverage:pw_pumphandle':{load:'Gather the leg into carry',release:'Turn the inverted load down',bend:13,arc:.57},
 'coverage:pw_side_slam':{load:'Brace under the side catch',release:'Continue the waist swing',bend:10,arc:.69},
 'coverage:pw_tiltawhirl_slam':{load:'Catch and absorb running momentum',release:'Unwind tilt-a-whirl arc',bend:9,arc:.71},
 'coverage:pw_alabama':{load:'Load trapped legs onto back',release:'Swing down from the back carry',bend:15,arc:.52},
 'coverage:nk_implant':{load:'Set base for elevated facelock',release:'Lower into implant descent',bend:9,arc:.44},
 'coverage:nk_double_arm_ddt':{load:'Drop base under trapped arms',release:'Fall back through trapped-arm descent',bend:8,arc:.58}
};
function throwPolishFrames(clip,keys){
 const spec=throwPolish[clip]||throwPolish[clip.replace(/^individual:/,'coverage:')];
 if(!spec||keys?.length!==3)return keys;
 const [start,lift,land]=keys;
 if(!start.contact||!lift.contact||lift.d.z<12||land.d.z>2||start.a.z>2)return keys;
 const out=[start];
 // Preserve both contact targets when the grip changes: use the original
 // setup's grip for loading, then let the authored lift acquire the new one.
 const load={...start,t:mix(start.t,lift.t,.38),a:interp(start.a,lift.a,.24),d:interp(start.d,lift.d,.14),stage:spec.load};
 load.a.z=0;load.d.z=Math.min(5,load.d.z);
 load.a.angles[0]+=spec.bend*.36;
 load.a.angles[5]-=spec.bend*.5;load.a.angles[6]+=spec.bend;
 load.a.angles[7]+=spec.bend*.5;load.a.angles[8]-=spec.bend;
 out.push(load,lift);
 const u=spec.arc;
 const transfer={...lift,t:mix(lift.t,land.t,u),a:interp(lift.a,land.a,u),d:interp(lift.d,land.d,u),contact:land.contact===lift.contact?lift.contact:'',stage:spec.release};
 // Keep this a transfer, not a second mat collision. The original final
 // landing remains the sole low key after the lift.
 transfer.d.z=Math.max(7,transfer.d.z);
 out.push(transfer,land);
 return out;
}
function core(clip,grip){return throwPolishFrames(clip,strikePolishFrames(clip,coreBase(clip,grip)));}
function coreBase(clip,grip){
 if(clip==='kneeClinch'){
  const [ax,ay,dx,dy]=kneeClinchShape;
  const a=R(-13,0,0,'grab',1),d=R(13,2,0,'grab',-1),hit=R(ax,ay,0,'knee',1),victim=R(dx,dy,0,'sell',-1);
  const g=F(.23,a,d,'upper-body','Hold upper-body clinch'),h=F(.48,hit,victim,'strike','First knee to ribs');
  h.contactClip='knee_strike_block';
  const reset=F(.61,R(-9,0,0,'grab',1),R(8,2,0,'crouch',-1),'','Draw knee back while holding clinch');
  const second=F(.78,hit,victim,'strike','Second knee to ribs');second.contactClip='knee_strike_block';
  return [g,h,reset,second,F(.91,a,d,'','Keep hold after knee strikes')];
 }
 if(clip.startsWith('finalCore:')){const id=clip.slice(10);
  if(id==='strike_trade'){const a=core('trade','');return a.map((q,i)=>{if(i===0){q.a.angles[1]=-78;q.a.angles[2]=-48;q.d.angles[1]=-80;q.d.angles[2]=-55;q.stage='Both raise forearms for exchange';}else if(i===1)q.stage='First forearm lands';else q.stage='Opponent answers with forearm';return q;});}
  if(id==='corner_strikes'){const a=R(65,-28,0,'grab',1),d=R(91,-30,0,'guard',-1),hit=R(76,-28,0,'elbow',1),sell=R(91,-30,0,'sell',-1);return [F(.18,a,d,'','Trap opponent at turnbuckle'),F(.38,hit,sell,'strike','First short forearm'),F(.56,a,d,'','Draw forearm back'),F(.74,hit,sell,'strike','Second forearm'),F(.88,R(69,-28,0,'guard',1),sell,'','Keep opponent cornered')];}
  if(id==='counter_rollup'){return [{...F(.18,R(-10,0,0,'grab',1),R(9,2,0,'crouch',-1),'upper-body','Defender ducks underneath'),owner:'d'},{...F(.44,R(-2,4,0,'tuck',1),R(10,5,0,'seated',-1),'leg','Defender folds attacker into roll-up'),owner:'d'},{...F(.78,R(-5,7,0,'flat',1),R(6,5,0,'pin',-1),'leg','Shoulders caught on canvas'),owner:'d'}];}
  if(id==='gd_elbow_neck'){const a=core('elbow','');a[0].a.angles[1]=-110;a[0].a.angles[2]=70;a[0].stage='Raise elbow above neck';a[2].a.angles=P.halfKneel.slice();a[2].stage='Recover beside neck';return a;}
  if(id==='hope_cutoff'){const a=core('jab','');a[0].a.angles=P.kneel.slice();a[0].stage='Read escape on canvas';a[1].stage='Intercept attempted comeback';a[2].a.angles=P.kneel.slice();a[2].d.angles=P.sideDown.slice();a[2].stage='Keep opponent grounded';return a;}
  if(id==='target_strike'){const a=core('groundstrike','');a[0].a.angles[1]=-100;a[0].a.angles[2]=40;a[0].stage='Isolate target for short strike';a[2].a.angles=P.kneel.slice();a[2].stage='Gather opponent away from ropes';return a;}
  return core('rest','');}

 if(clip.startsWith('coreAction:'))return core(clip.slice(11)==='submission_roll'?'escape':'rest','');
 const c=close(),f=neutral(),flat=R(21,7,0,'flat',-1),g=grip||'upper-body';
 const gripFrame=F(.23,c.a,c.d,g,'Establish contact');
 if(clip.startsWith('ringsideFailure:'))return core('escape','');
 if(clip.startsWith('superFailure:')||clip.startsWith('diveFailure:')){const n=A[clip.split(':')[1]];return core(n.blockOf?'block':'escape','');}
 if(clip.startsWith('aerialFailure:')){const n=A[clip.slice(14)];return core(n.blockOf?'block':'escape','');}
 if(clip.startsWith('defence:'))return defensiveFrames(A[clip.slice(8)]);
 if(clip.startsWith('ropeCoverage:'))return coverageRopeFrames(clip.slice(13));
 if(clip.startsWith('comboCoverage:'))return coverageComboFrames(clip.slice(14));
 if(clip.startsWith('coverage:')){const id=clip.slice(9),spec=coverageMoves[id];const make=(v,t)=>F(t,R(...v.slice(0,6)),R(...v.slice(6,12)),v[12],v[13]);if(id==='gd_ground_pound')return [make(spec[0],.15),make(spec[1],.3),make(spec[2],.45),make(spec[1],.6),make(spec[2],.81)];return spec.map((v,i)=>make(v,[.22,.52,.81][i]));}
 if(clip.startsWith('individual:')){
  const id=clip.slice(11),spec=individualMoves[id].map(v=>v.slice());if(id==='fr_fight_on_knees'){const p=polishShapes.fr_fight_on_knees;[spec[1][0],spec[1][1],spec[1][3],spec[1][6],spec[1][7],spec[1][9]]=p;}
  return spec.map((v,i)=>F([.22,.52,.81][i],R(...v.slice(0,6)),R(...v.slice(6,12)),v[12],v[13]));
 }
 const hit=(pose)=>[F(.22,R(-27,0,0,'crouch'),R(25,3,0,'guard',-1),'','Wind up'),F(.52,R(-12,0,0,pose),R(9,3,0,'sell',-1),'strike','Contact'),F(.76,R(-20,0,0,'guard'),R(28,7,0,'sell',-1),'','Reaction')];
 // Each suplex has its own lift, hang and landing shape. Landing positions
 // stay where the shared throw put them so the clip still meets its end state.
 const suplex=(type)=>{
  if(type==='snap')return[gripFrame,F(.33,R(-11,0,0,'crouch'),R(4,1,5,'tuck',-1),g,'Snap load'),F(.45,R(-12,1,0,'lift',1,-15),R(-1,1,20,'fall',-1,-70),g,'Snap over'),F(.62,R(-12,4,0,'bridge'),R(23,8,0,'flat',-1),'','Quick landing')];
  if(type==='vertical')return[gripFrame,F(.38,R(-10,0,0,'crouch'),R(4,1,4,'tuck',-1),g,'Load'),F(.50,R(-10,0,0,'lift'),R(1,1,30,'inverted',-1),g,'Lift to vertical'),F(.64,R(-10,0,0,'lift'),R(1,1,34,'inverted',-1),g,'Hang straight up'),F(.77,R(-11,2,0,'fall',1,-20),R(8,3,18,'inverted',-1,-90),'','Fall back'),F(.88,R(-12,4,0,'flat'),R(23,8,0,'flat',-1),'','Landing')];
  if(type==='delayed')return[gripFrame,F(.30,R(-10,0,0,'crouch'),R(4,1,4,'tuck',-1),g,'Load'),F(.42,R(-10,0,0,'lift'),R(1,1,32,'inverted',-1),g,'Lift to vertical'),F(.56,R(-13,0,0,'lift',1,-6),R(-2,1,34,'inverted',-1,-6),g,'Hold it up'),F(.70,R(-8,0,0,'lift',1,6),R(3,1,34,'inverted',-1,6),g,'Still holding'),F(.84,R(-12,4,0,'bridge'),R(23,8,0,'flat',-1),'','Drop')];
  if(type==='fisherman')return[gripFrame,F(.40,R(-10,0,0,'crouch'),R(4,1,4,'tuck',-1,20),g,'Hook the leg'),F(.54,R(-10,0,0,'overhead'),R(0,1,30,'flat',-1),g,'Lift across the shoulders'),F(.66,R(-11,2,0,'bridge',1,-10),R(10,3,16,'flat',-1,-60),'','Roll over'),F(.80,R(-12,4,0,'bridge'),R(18,8,0,'flat',-1),'','Bridge'),F(.92,R(-12,4,0,'bridge'),R(20,8,0,'flat',-1),'','Hold the bridge')];
  if(type==='german')return[F(.23,R(-10,0,0,'waist',1),R(2,1,0,'grab',1),g,'Establish rear waist contact'),F(.40,R(-10,0,0,'crouch',1),R(2,1,3,'tuck',1),g,'Lock the waist'),F(.52,R(-10,0,0,'lift',1,-15),R(1,1,22,'fall',1,40),g,'Lift'),F(.64,R(-8,2,0,'bridge',1,20),R(8,2,26,'inverted',1,140),g,'Arch back'),F(.78,R(-5,4,0,'bridge',1),R(25,8,0,'flat',1),'','Bridge')];
  if(type==='germanRelease')return[F(.23,R(-10,0,0,'waist',1),R(2,1,0,'grab',1),g,'Establish rear waist contact'),F(.40,R(-10,0,0,'crouch',1),R(2,1,3,'tuck',1),g,'Lock the waist'),F(.50,R(-10,0,0,'lift',1,-10),R(1,1,24,'fall',1,50),g,'Lift'),F(.60,R(-8,0,0,'crouch',1,10),R(14,1,30,'inverted',1,150),'','Release mid-arc'),F(.74,R(-8,0,0,'guard',1),R(32,8,0,'flat',1),'','Crash down'),F(.86,R(-8,0,0,'guard',1),R(30,8,0,'sideDown',1),'','Roll away')];
  return throws(type);
 };
 const throws=(type)=>{
  const rear=type==='german',vertical=['vertical','delayed','fisherman','piledriver'].includes(type),bomb=type==='bomb',press=type==='press',ddt=type==='ddt',belly=type==='belly',a=R(-10,0,0,'lift'),d=R(1,1,vertical?29:24,vertical?'inverted':'fall',rear?1:-1);
  if(rear){a.x=10;a.face=-1;d.x=-2;d.face=-1;d.rot=-30;}
  if(bomb){a.angles=P.overhead.slice();d.z=27;d.angles=P.seated.slice();d.face=-1;}
  if(press){a.angles=P.overhead.slice();d.z=39;d.angles=P.flat.slice();}
  if(ddt){a.angles=P.headlock.slice();d.z=5;d.angles=P.crouch.slice();}
  if(belly){a.angles=P.grab.slice();d.rot=55;d.z=20;}
  return[gripFrame,F(type==='delayed'?.36:.44,R(-10,0,0,'crouch'),R(4,1,4,'tuck',-1),g,'Load'),F(type==='delayed'?.63:.56,a,d,g,'Lift / rotation'),F(.79,R(rear?5:-12,4,0,bomb||type==='fisherman'?'seated':ddt||rear||vertical?'bridge':'kneel'),R(rear?-25:23,8,0,'flat',-1),'','Landing')];
 };
 if(clip.startsWith('flight:')){
  const id=clip.slice(7),[flight,spin,impact,land,standing,height]=flightSpecs[id],dive=id.startsWith('dv_'),spring=id.startsWith('sb_'),apron=id==='dv_apron_senton',asai=id==='dv_asai',cannon=id==='dv_cannonball';
  const startX=apron||asai?128:dive?-62:spring?86:85,startY=dive?28:spring?0:-39,startZ=apron||asai?5:dive?0:spring?9:22;
  const targetX=dive?170:20,targetY=dive?32:7,face=dive?1:-1,airX=startX+(targetX-startX)*.58,airY=startY+(targetY-startY)*.58,top=standing?'guard':'flat',victim=R(targetX,targetY,0,top,-face);
  const contact=/dropkick|missile|clothesline|forearm|axe|fist|headbutt|elbow|knee|stomp|cutter|arm_drag/.test(id)&&standing?'strike':'';
  return[F(.18,R(startX,startY,startZ,cannon?'run':'crouch',face),victim,'',apron?'Apron launch':spring||asai?'Spring off ropes':dive?'Run toward ropes':'Top-rope launch'),
   F(.44,R(airX,airY,(dive?34:45)*height,flight,face,spin*.52),victim,'','Flight'),
   F(.67,R(targetX-(standing?9:4)*face,targetY,standing?10:8,impact,face,spin),R(targetX,targetY,0,standing?'sell':'flat',-face),contact,'Impact'),
   F(.85,R(targetX-9*face,targetY+2,0,land,face),R(targetX+7*face,targetY+3,0,'flat',-face),'','Landing')];
 }
 if(clip.startsWith('corner:')){
  const id=clip.slice(7),[wind,hitPose,contact,react,z,spin]=cornerSpecs[id],victim=R(92,-32,0,'guard',-1),flip=id==='cn_monkey_flip'||id==='cn_snapmare',backflip=id==='cn_backflip',tree=id==='cn_tree_of_woe',mount=id==='cn_mounted_punches';
  const x=flip?24:backflip?38:82,y=flip?6:backflip?-8:-29;
  const steps=[F(.2,R(mount?81:24,-22,mount?8:0,wind),victim,'','Corner setup'),
   F(.49,R(79,-29,z,hitPose,1,spin*.55),R(92,-32,tree?15:0,react,-1),contact,'Corner action'),
   F(.78,R(x,y,0,flip?'kneel':backflip?'guard':hitPose,1,backflip?spin:0),R(flip?32:92,flip?8:-32,tree?13:0,flip?'flat':react,-1),tree?'leg':'','Corner reaction')];
  if(id==='cn_shoulders'||id==='cn_mounted_punches'||id==='cn_chops')steps.splice(2,0,F(.63,R(72,-27,mount?10:0,wind),victim,'','Recoil for another strike'));
  return steps;
 }
 if(clip.startsWith('super:')){
  const id=clip.slice(6),[load,flip,landing,spin,hold]=superSpecs[id],rear=id==='sp_avalanche_german'||id==='sp_spider',d=R(94,-39,20,'crouch',rear?-1:1);
  return[F(.20,R(80,-39,20,'grab',rear?-1:1),d,hold,'Both on turnbuckle'),
   F(.43,R(78,-35,25,load,-1),R(83,-35,35,flip,-1),hold,'Top-rope lift'),
   F(.63,R(48,-13,25,load,-1,spin*.6),R(38,-10,28,flip,-1,spin),'','Fall toward ring'),
   F(.83,R(13,6,0,landing,-1),R(23,8,0,'flat',-1),'','Mat impact')];
 }
 if(clip.startsWith('floor:')){
  const id=clip.slice(6),[wind,hitPose,hold,reaction,z,spin]=floorSpecs[id],apron=id.includes('apron')||id==='os_ropes_choke',ramp=id==='os_ramp_suplex',x=apron?127:ramp?12:161,y=ramp?-65:30,dx=apron?10:15,face=1;
  const d=R(x+dx,y+4,0,'guard',-1),toss=/ddt|piledriver|suplex|slam|spear/.test(id),exit=id==='os_count_tease';
  return[F(.20,R(x-14,y,0,wind,face),d,'','Ringside setup'),
   F(.49,R(x,y,0,hold==='strike'?hitPose:wind,face),R(x+dx-6,y+2,z,reaction,-1,spin),hold,'Ringside contact'),
   F(.78,R(exit?91:x-4,exit?12:y+3,0,hitPose,face),R(x+dx,y+5,0,toss?'flat':reaction,-1),'','Ringside reaction')];
 }
 switch(clip){
 case'spear':return[F(.22,R(-82,0,0,'run'),f.d,'','Sprint'),F(.50,R(-12,2,4,'pin',1),R(2,3,3,'fall',-1),'body','Shoulder drives into waist'),F(.76,R(6,6,0,'pin'),R(20,7,0,'flat',-1),'','Drive to mat')];
 case'runningCrossbody':return[F(.22,R(-76,0,0,'run'),f.d,'','Run-up'),F(.48,R(-10,2,19,'flat'),R(10,3,0,'guard',-1),'','Horizontal leap'),F(.67,R(9,5,6,'flat'),R(16,6,3,'fall',-1),'body','Body collision'),F(.72,R(9,5,4,'flat'),R(16,6,2,'fall',-1),'','Descend together'),F(.84,R(9,6,0,'pin'),flat,'','Landing')];
 case'shoulderTackle':return[F(.18,R(-72,0,0,'run'),R(19,3,0,'guard',-1),'','Accelerate off ropes'),F(.39,R(-28,0,0,'crouch'),R(13,3,0,'guard',-1),'','Lower shoulder and plant foot'),F(.56,R(-4,0,0,'headbutt',1,12),R(9,3,2,'fall',-1,-24),'strike','Shoulder-to-chest collision'),F(.79,R(22,0,0,'run'),R(35,7,0,'flat',-1),'','Drive through; shoulder tackle landing')];
 case'runningDropkick':return[F(.16,R(-91,0,0,'ropeBrace'),R(18,3,0,'guard',-1),'','Push off ropes'),F(.36,R(-45,0,0,'run'),R(14,3,0,'guard',-1),'','Sprint toward opponent'),F(.49,R(-23,0,13,'tuck',1,-28),R(12,3,0,'guard',-1),'','Jump and chamber both legs'),F(.63,R(-8,0,21,'doublekick',1,-70),R(11,3,3,'fall',-1,-18),'strike','Running dropkick to chest'),F(.86,R(0,7,0,'sideDown',1),R(36,7,0,'flat',-1),'','Both land apart')];
 case'standingDropkick':return[F(.23,R(-22,0,0,'crouch'),R(12,3,0,'guard',-1),'','Plant feet without a run-up'),F(.48,R(-6,0,20,'doublekick',1,-70),R(12,3,0,'sell',-1),'strike','Both boots up'),F(.76,R(-13,6,0,'flat'),flat,'','Both land')];
 case'thesz':return[F(.24,R(-62,0,0,'run'),f.d,'','Charge'),F(.48,R(0,0,19,'seated'),R(8,3,1,'fall',-1),'body','Leap onto opponent'),F(.76,R(15,7,0,'kneel'),flat,'','Mounted landing')];
 case'spinebuster':return[F(.23,R(-19,0,0,'crouch'),R(12,2,0,'run',-1),'','Catch the runner'),F(.48,R(-6,0,0,'lift'),R(4,1,26,'fall',-1),'body','Lift across waist'),F(.73,R(9,6,0,'kneel'),R(18,7,0,'flat',-1),'','Drive down')];
 case'spinningSpinebuster':return[F(.17,R(-17,0,0,'crouch'),R(68,2,0,'run',-1),'','Brace for the rebound'),F(.35,R(-7,0,0,'grab'),R(4,2,7,'crouch',-1),'body-clinch','Catch the charging waist'),F(.52,R(-4,-3,0,'lift',1,-18),R(3,-1,26,'tuck',-1,-35),'body','Scoop and pivot'),F(.68,R(10,2,0,'carry',-1,35),R(17,3,18,'fall',1,100),'body','Turn through the spin'),F(.85,R(15,6,0,'kneel',-1),R(22,7,0,'flat',1),'','Spinning spinebuster landing')];
 case'backbreaker':return[gripFrame,F(.46,R(-7,0,0,'carry'),R(5,2,21,'flat',-1),'upper-body','Across chest'),F(.68,R(-5,5,0,'kneel'),R(9,4,9,'bridge',-1),'body','Back across knee'),F(.75,R(-7,5,0,'kneel'),R(13,5,5,'fall',-1),'','Let opponent slide off knee'),F(.84,R(-10,5,0,'kneel'),flat,'','Release')];
 case'samoan':return[gripFrame,F(.44,R(-5,0,0,'crouch'),R(3,2,12,'tuck',-1),'upper-body','Load shoulders'),F(.61,R(-5,0,0,'carry'),R(-1,2,31,'flat',-1),'upper-body','Fireman carry'),F(.79,R(-9,6,0,'flat'),R(10,8,0,'flat',-1),'','Fall backward')];
 case'fallaway':return[gripFrame,F(.45,R(-6,0,0,'carry'),R(5,2,23,'flat',-1),'upper-body','Cradle across chest'),F(.65,R(-12,4,0,'bridge'),R(-25,2,24,'fall',-1,150),'','Throw overhead'),F(.83,R(-10,6,0,'flat'),R(-42,8,0,'flat',-1),'','Separate landing')];
 case'sitoutBomb':return[gripFrame,F(.37,R(-7,0,0,'crouch'),R(1,2,7,'inverted',-1),'front-facelock','Load'),F(.47,R(-7,0,0,'carry'),R(0,2,17,'tuck',-1),'','Transfer grip to legs'),F(.58,R(-6,0,0,'overhead'),R(1,2,29,'seated',-1),'leg','Shoulder height'),F(.68,R(-3,2,0,'crouch'),R(5,4,16,'fall',-1,25),'leg','Drive down while dropping hips into sit-out'),F(.78,R(0,6,0,'seated'),R(9,7,0,'flat',-1),'leg','Sit out between legs')];
 case'tombstone':return[gripFrame,F(.45,R(-6,0,0,'carry'),R(4,2,26,'inverted',1),'rear-waist','Invert against torso'),F(.55,R(-6,0,0,'carry'),R(4,2,26,'inverted',1),'rear-waist','Hold upright against chest before kneeling drop'),F(.68,R(-4,4,0,'kneel'),R(3,3,12,'inverted',1),'rear-waist','Drop to both knees'),F(.85,R(-6,5,0,'kneel'),flat,'','Lay opponent flat')];
 case'stunner':return[F(.24,R(-11,0,0,'headlock',-1),R(8,2,0,'crouch',-1),'head','Jaw over shoulder'),F(.52,R(-7,4,0,'seated',-1),R(5,3,0,'sell',-1),'head','Sit-out jaw impact'),F(.79,R(-10,5,0,'seated'),flat,'','Recoil')];
 case'bulldog':return[F(.25,R(-8,0,0,'headlock'),R(8,2,0,'guard',1),'head','Side headlock'),F(.49,R(18,0,9,'run'),R(28,2,6,'fall',1),'head','Running leap'),F(.76,R(35,5,0,'seated'),R(45,7,0,'flat',1),'','Face-first landing')];
 case'neckbreaker':return[F(.19,R(-11,0,0,'headlock'),R(8,2,0,'guard',-1),'head','Hook neck from front'),F(.38,R(-6,-5,0,'headlock',1,-12),R(4,0,0,'crouch',-1),'head','Step around opponent'),F(.56,R(0,1,0,'grab',-1,35),R(6,2,6,'fall',1,-50),'head','Swing through to back-to-back'),F(.76,R(-5,6,0,'flat',-1),R(13,7,0,'flat',1),'','Swinging neckbreaker landing'),F(.90,R(-11,6,0,'seated',-1),R(17,7,0,'flat',1),'','Release and sit up')];
 case'rollingNeckbreaker':return[F(.18,R(-12,0,0,'headlock'),R(7,2,0,'crouch',-1),'head','Gather from the side'),F(.36,R(-7,4,0,'halfKneel'),R(4,2,3,'crouch',-1),'head','Drop low and turn'),F(.54,R(-3,5,4,'tuck',1,100),R(4,3,8,'fall',-1,65),'head','Roll together through the turn'),F(.73,R(7,6,0,'sideDown',1,0),R(15,7,0,'flat',-1),'','Rolling neckbreaker landing'),F(.90,R(19,5,0,'halfKneel',-1),R(15,7,0,'flat',-1),'','Roll clear onto one knee')];
 case'reverseDDT':return[F(.24,R(8,0,0,'headlock',-1),R(-6,2,0,'bridge',-1),'head','Reverse facelock'),F(.53,R(6,3,0,'kneel'),R(-3,3,5,'bridge',-1),'head','Pull backwards'),F(.8,R(8,5,0,'seated'),R(-13,7,0,'flat',-1),'','Back-first landing')];
 case'brainbuster':return[gripFrame,F(.36,R(-8,0,0,'crouch'),R(4,1,7,'tuck',-1),'front-facelock','Load'),F(.50,R(-8,0,0,'lift'),R(3,1,34,'inverted',-1),'front-facelock','Vertical lift'),F(.66,R(-7,0,0,'lift',1,4),R(2,1,36,'inverted',-1,4),'front-facelock','Hang upside down'),F(.80,R(-9,4,0,'seated'),R(6,6,4,'inverted',-1,8),'','Steep descent'),F(.89,R(-11,6,0,'seated'),flat,'','Release')];
 case'bridgingSuplex':return[F(.22,R(11,0,0,'waist',-1),R(-4,2,0,'guard',-1),'rear-waist','Rear waistlock'),F(.49,R(9,0,0,'lift',-1),R(-2,2,25,'inverted',-1),'rear-waist','Lift overhead'),F(.76,R(0,6,0,'bridge',-1),R(-22,7,0,'flat',-1),'rear-waist','Hold bridge')];
 case'legdrop':return[F(.24,R(-32,1,0,'run'),flat,'','Step in'),F(.48,R(4,5,19,'seated'),flat,'','Extend leg'),F(.71,R(10,5,0,'seated'),flat,'','Leg across chest')];
 case'runningSenton':return[F(.15,R(-90,1,0,'ropeBrace'),flat,'','Rebound from ropes'),F(.34,R(-42,2,0,'run'),flat,'','Run at grounded opponent'),F(.52,R(8,5,21,'tuck',1,105),flat,'','Forward rotation above opponent'),F(.73,R(18,6,0,'flat',1,180),flat,'','Back-first senton impact'),F(.87,R(3,6,0,'sideDown'),flat,'','Roll off grounded opponent')];
 case'seatedSenton':return[F(.18,R(-49,0,0,'run'),R(13,3,0,'guard',-1),'','Approach standing opponent'),F(.40,R(-13,1,23,'tuck',1,100),R(13,3,0,'guard',-1),'','Flip forward in the air'),F(.60,R(8,3,15,'seated',1,0),R(13,3,5,'fall',-1,30),'','Seated collision'),F(.80,R(12,6,0,'seated'),R(21,7,0,'flat',-1),'','Seated senton landing'),F(.91,R(10,6,0,'halfKneel'),R(21,7,0,'flat',-1),'','Recover beside opponent')];
 case'stomp':case'kneeStomp':case'armStomp':case'ribStomp':return stompFrames(clip,flat,1).slice(0,-1);
 case'kneedrop':return[F(.25,R(-9,3,0,'guard'),flat,'','Set'),F(.49,R(7,4,14,'kneel'),flat,'','Drop knee'),F(.72,R(10,6,0,'kneel'),flat,'','Knee lands')];
 case'standingMoon':return[F(.23,R(15,0,0,'crouch',-1),flat,'','Plant feet'),F(.46,R(18,3,28,'tuck',-1,-160),flat,'','Backflip'),F(.69,R(20,6,7,'flat',-1,-360),flat,'','Chest-first descent'),F(.84,R(15,6,0,'pin'),flat,'','Landing')];
 case'uppercut':return[F(.22,R(-19,0,0,'crouch'),f.d,'','Dip'),F(.49,R(-8,0,0,'lift'),R(8,3,0,'sell',-1),'strike','Upward punch'),F(.78,R(-18,0,0,'guard'),R(27,5,0,'sell',-1),'','Recoil')];
 case'backfist':return[F(.25,R(-21,0,0,'chop',-1,-45),f.d,'','Turn away'),F(.54,R(-9,0,0,'chop',1,35),R(8,3,0,'sell',-1),'strike','Spinning backfist'),F(.79,R(-17,0,0,'guard'),R(26,6,0,'sell',-1),'','Recover')];
 // Standing strikes with their own wind-up, contact and reaction.
 case'chestChop':return[F(.24,R(-24,0,0,'chop',1,-25),f.d,'','Draw the hand back'),F(.50,R(-10,0,0,'chop',1,10),R(9,3,0,'sell',-1,-12),'strike','Chop across the chest'),F(.78,R(-19,0,0,'guard'),R(26,6,0,'ribGuard',-1),'','Clutch the chest')];
 case'stiffForearm':return[F(.26,R(-25,0,0,'elbow',1,-20),f.d,'','Pull the forearm back'),F(.50,R(-10,0,0,'elbow',1,12),R(9,3,0,'fall',-1,-25),'strike','Stiff forearm'),F(.76,R(-18,0,0,'guard'),R(28,6,0,'halfKneel',-1),'','Stagger to a knee')];
 case'elbowSmash':return[F(.24,R(-20,0,0,'overhead'),f.d,'','Raise the elbow'),F(.50,R(-9,1,0,'elbow',1,25),R(8,3,0,'crouch',-1),'strike','Smash down'),F(.78,R(-18,0,0,'guard'),R(22,6,0,'kneel',-1),'','Buckle')];
 case'superkick':return[F(.24,R(-24,0,0,'knee',1,-8),f.d,'','Chamber the leg'),F(.50,R(-14,0,0,'kick',1,-15),R(10,3,0,'fall',-1,-35),'strike','Superkick to the jaw'),F(.80,R(-20,0,0,'guard'),R(30,8,0,'flat',-1),'','Out cold')];
 case'bigBoot':return[F(.22,R(-32,0,0,'run'),f.d,'','Step in'),F(.48,R(-12,0,0,'kick'),R(10,3,0,'sell',-1,-20),'strike','Big boot'),F(.78,R(-18,0,0,'guard'),R(28,7,0,'seated',-1),'','Knocked down')];
 case'spinKick':return[F(.22,R(-24,0,0,'guard',-1),f.d,'','Turn the back'),F(.36,R(-18,0,0,'tuck',-1,-20),f.d,'','Spin through'),F(.56,R(-10,0,0,'sideKick',1,0),R(10,3,0,'sell',-1,-15),'strike','Spinning heel kick'),F(.82,R(-21,0,0,'guard'),R(27,7,0,'sideDown',-1),'','Drop')];
 case'headbuttStrike':return[F(.24,R(-22,0,0,'guard',1,-22),f.d,'','Lean back'),F(.50,R(-10,0,0,'headbutt',1,20),R(8,3,0,'sell',-1,-20),'strike','Headbutt'),F(.78,R(-18,0,0,'sell'),R(25,6,0,'halfKneel',-1),'','Both rattled')];
 case'gutPunch':return[F(.24,R(-24,1,0,'crouch'),f.d,'','Drop the shoulder'),F(.50,R(-8,2,0,'punch',1,15),R(9,3,0,'crouch',-1),'strike','Punch to the gut'),F(.78,R(-19,0,0,'guard'),R(24,5,0,'ribGuard',-1),'','Double over')];
 case'discusLariat':return[F(.22,R(-22,0,0,'spread',-1),f.d,'','Turn away'),F(.40,R(-17,0,0,'spread',-1,-25),f.d,'','Spin with the arm out'),F(.58,R(-10,0,0,'lariatArm',1,15),R(9,3,0,'fall',-1,-30),'strike','Discus lariat'),F(.82,R(-18,0,0,'guard'),R(28,8,0,'flat',-1),'','Flattened')];
 case'roundkick':return[F(.24,R(-24,0,0,'guard',-1),f.d,'','Pivot'),F(.52,R(-10,0,0,'kick',1,22),R(10,3,0,'sell',-1),'strike','Sweep kick across'),F(.8,R(-21,0,0,'guard'),R(26,6,0,'sell',-1),'','Replant')];
 case'hurricanrana':return[F(.19,R(-40,0,0,'run'),f.d,'','Approach'),F(.39,R(2,1,30,'seated'),R(6,3,0,'guard',-1),'','Legs around head'),F(.58,R(2,3,13,'tuck',1,150),R(12,4,12,'fall',-1,100),'','Pull through flip'),F(.75,R(-10,6,0,'sideDown'),R(25,7,0,'flat',-1),'','Hurricanrana landing'),F(.89,R(-15,5,0,'halfKneel'),R(25,7,0,'flat',-1),'','Release and recover apart')];
 case'ranaPin':{
  const folded=R(13,7,0,'flat',-1);folded.angles[5]=-130;folded.angles[6]=52;folded.angles[7]=-125;folded.angles[8]=45;
  const sit=R(1,5,0,'seated',1);sit.angles[1]=-62;sit.angles[2]=-32;sit.angles[3]=65;sit.angles[4]=24;
  return [F(.17,R(-36,0,0,'run'),R(12,3,0,'guard',-1),'','Run into rana'),F(.35,R(3,1,29,'seated'),R(6,3,0,'guard',-1),'','Scissor head with legs'),F(.54,R(2,3,15,'tuck',1,160),R(12,4,13,'fall',-1,105),'','Flip through without letting go'),F(.73,sit,folded,'leg','Fold both legs into rana pin'),F(.90,sit,folded,'leg','Sit through with shoulders down')];
 }
 case'schoolboy':return[F(.26,R(12,3,0,'crouch',-1),R(-4,1,0,'guard',-1),'','Slip behind knees'),F(.5,R(10,5,0,'kneel',-1),R(1,4,4,'tuck',-1),'leg','Pull backward'),F(.78,R(4,6,0,'pin',-1),R(-5,7,0,'tuck',-1),'leg','Shoulders down')];
 case'sunset':return[F(.24,R(-25,0,0,'run'),f.d,'','Approach'),F(.47,R(3,1,17,'tuck',1,150),R(7,2,0,'crouch',-1),'','Flip over waist'),F(.76,R(22,6,0,'seated',-1),R(9,7,0,'tuck',-1),'leg','Pull into pin')];
 case'triangle':return[F(.25,R(-4,4,0,'seated'),R(6,3,0,'kneel',-1),'arm','Secure arm'),F(.58,R(0,6,0,'flat'),R(7,5,0,'crouch',-1),'','Legs close around shoulder'),F(.84,R(0,6,0,'tuck'),R(8,5,0,'kneel',-1),'arm','Hold')];
 case'crossface':return[F(.24,R(-9,4,0,'kneel'),flat,'arm','Trap arm'),F(.54,R(5,5,0,'seated'),R(15,7,0,'flat',-1),'head','Pull across face'),F(.84,R(5,5,0,'bridge'),R(15,7,0,'flat',-1),'head','Maintain hold')];
 case'surfboard':return[F(.24,R(-4,4,0,'kneel'),flat,'leg','Hook legs'),F(.48,R(0,5,0,'flat'),R(2,3,12,'bridge',-1),'arm','Roll underneath'),F(.74,R(1,5,0,'flat'),R(2,3,26,'bridge',-1),'arm','Elevated stretch')];
 case'camel':return[F(.24,R(-7,5,0,'kneel'),flat,'','Straddle back'),F(.56,R(10,5,0,'seated'),R(15,7,0,'bridge',-1),'head','Pull chin upward'),F(.84,R(10,5,0,'seated'),R(15,7,0,'bridge',-1),'head','Maintain stretch')];
 case'circle':return[F(.35,R(-26,-10,0,'guard'),R(27,10,0,'guard',-1),'','Circle'),F(.68,R(-23,9,0,'guard'),R(23,-7,0,'guard',-1),'','Close distance')];
 case'taunt':case'crowdPose':return personalityFrames(clip,f.a,f.d).slice(0,-1);
 case'rally':case'breath':case'sell':return[F(.45,R(-24,0,0,clip==='sell'?'sell':clip==='breath'?'crouch':'celebrate'),f.d,'','Reaction')];
 case'headlock':return[F(.20,R(-12,0,0,'grab'),R(7,2,0,'guard',-1),'upper-body','Take collar control'),F(.45,R(-8,0,0,'headlock'),R(5,2,0,'crouch',1),'head','Turn shoulder alongside opponent'),F(.72,R(-8,0,0,'headlock'),R(6,2,0,'crouch',1),'head','Squeeze side headlock')];
 case'frontFacelock':return[F(.18,R(-14,0,0,'grab'),R(9,2,0,'guard',-1),'upper-body','Reach over from the front'),F(.41,R(-8,0,0,'headlock'),R(5,2,0,'crouch',-1),'front-facelock','Pull head forwards beneath arm'),F(.75,R(-9,0,0,'grab'),R(5,2,0,'crouch',-1),'front-facelock','Brace front facelock')];
 case'waist':return[F(.18,R(-14,0,0,'grab'),R(5,2,0,'guard',1),'','Close in behind'),F(.40,R(-10,0,0,'waist'),R(5,2,0,'grab',1),'rear-waist','Join hands around waist'),F(.72,R(-10,0,0,'waist'),R(5,2,0,'crouch',1),'rear-waist','Brace against widened stance')];
 case'goBehind':return[F(.16,R(-15,0,0,'grab'),R(10,2,0,'grab',-1),'upper-body','Engage from front'),F(.34,R(-2,-5,0,'crouch'),R(10,2,0,'grab',-1),'','Duck under arm'),F(.51,R(16,-9,0,'run',-1),R(8,2,0,'guard',-1),'','Circle behind on the far side'),F(.70,R(19,0,0,'waist',-1),R(5,2,0,'guard',-1),'rear-waist','Catch waist from behind'),F(.87,R(19,0,0,'waist',-1),R(5,2,0,'crouch',-1),'rear-waist','Establish rear control')];
 case'hammer':return[F(.18,R(-13,0,0,'grab',1),R(4,2,0,'guard',1),'','Step behind arm'),F(.36,R(-10,0,0,'wrist',1),R(4,2,0,'grab',1),'wrist','Fold wrist behind back'),F(.72,R(-9,0,0,'waist',1),R(4,2,0,'grab',1),'wrist','Control')];
 case'lock':case'wrist':case'wringer':return[gripFrame,F(.63,R(-9,0,0,clip==='hammer'?'waist':clip==='wrist'||clip==='wringer'?'wrist':'grab'),R(9,2,0,'grab',clip==='hammer'?1:-1),grip||g,'Control')];
 case'cleanBreak':case'cornerBreak':case'ropeBreak':return breakFrames(clip,clip==='cornerBreak'?R(58,-20,0,'guard'):c.a,clip==='cornerBreak'?R(90,-32,0,'guard',-1):clip==='ropeBreak'?flat:c.d,grip).slice(0,-1);
 case'break':case'escape':case'block':return[gripFrame,F(.48,R(-9,0,0,clip==='block'?'crouch':'sell'),R(7,3,0,clip==='block'?'grab':'elbow',-1),'wrist','Interrupt / escape'),F(.75,R(-29,-1,0,'sell'),R(24,5,0,'guard',-1),'','Release')];
 case'jab':return hit('punch');case'bodyshot':return hit('punch').map((f,i)=>i===1?{...f,a:R(-8,1,0,'punch'),d:R(9,3,0,'sell',-1)}:f);
 case'chop':return hit('chop');case'elbow':return hit('elbow');case'kick':return hit('kick');case'knee':return hit('knee');case'headbutt':return hit('headbutt');case'trade':return [...hit('punch').slice(0,2),{...F(.78,R(-12,0,0,'sell'),R(10,3,0,'punch',-1),'strike','Return strike'),owner:'d'}];
 case'lariat':return[F(.25,R(-76,0,0,'run'),f.d,'','Run-up'),F(.41,R(-27,0,0,'lariatArm',1,-15),R(12,3,0,'guard',-1),'','Extend arm across upper chest'),F(.55,R(-7,0,0,'lariatArm'),R(6,3,4,'fall',-1,-35),'strike','Clothesline collision'),F(.8,R(12,1,0,'guard'),flat,'','Landing')];
 case'headlockTakeover':return[F(.18,R(-9,0,0,'headlock'),R(5,2,0,'crouch',1),'head','Keep the side headlock'),F(.38,R(-6,3,0,'halfKneel'),R(5,2,3,'crouch',1),'head','Lower centre of gravity'),F(.56,R(-1,5,0,'sideDown'),R(6,4,8,'fall',1,65),'head','Roll opponent over hip'),F(.75,R(-5,6,0,'sideDown'),R(7,7,0,'flat',1),'','Headlock takeover landing'),F(.89,R(-5,6,0,'kneel'),R(7,7,0,'flat',1),'','Release into mat position')];
 case'armdrag':return[F(.18,R(-14,0,0,'wrist'),R(7,2,0,'grab',-1),'wrist','Catch extended wrist'),F(.37,R(-8,3,0,'halfKneel'),R(4,2,3,'grab',-1),'wrist','Drop under arm and pull'),F(.53,R(-6,5,0,'kneel'),R(-1,3,15,'tuck',-1,95),'wrist','Guide shoulder over arm'),F(.61,R(-7,5,0,'kneel'),R(-12,5,10,'fall',-1,55),'','Release wrist as opponent rotates down'),F(.73,R(-10,5,0,'kneel'),R(-28,7,0,'flat',1),'','Arm drag landing'),F(.88,R(-8,4,0,'halfKneel',-1),R(-28,7,0,'flat',1),'','Turn towards grounded opponent')];
 case'hipthrow':return[F(.18,R(-12,0,0,'grab'),R(8,2,0,'grab',-1),'upper-body','Lock arms'),F(.37,R(-3,1,0,'waist',-1),R(7,2,3,'crouch',-1),'upper-body','Turn hips across opponent'),F(.55,R(-3,2,0,'crouch',-1,15),R(-5,0,19,'tuck',-1,100),'upper-body','Load and throw over hip'),F(.63,R(0,2,0,'crouch',-1,8),R(-14,3,12,'fall',-1,60),'','Release upper body through descending arc'),F(.76,R(3,1,0,'guard',-1),R(-29,7,0,'flat',1),'','Hip toss landing'),F(.89,R(5,1,0,'guard',-1),R(-29,7,0,'flat',1),'','Remain standing')];
 case'chainHipToss':return[F(.17,R(-13,0,0,'wrist'),R(7,2,0,'run',-1),'wrist','Catch advancing arm'),F(.33,R(-4,-2,0,'grab',-1),R(6,2,3,'run',-1),'arm','Pivot quickly under arm'),F(.48,R(-5,1,0,'lift',-1),R(-3,2,15,'fall',-1,125),'arm','Redirect momentum across hip'),F(.54,R(-5,1,0,'lift',-1),R(-3,2,15,'fall',-1,125),'','Release arm after hip rotation'),F(.66,R(-7,2,0,'crouch',-1),R(-22,7,0,'flat',1),'','Chain hip toss landing'),F(.84,R(-3,4,0,'halfKneel',-1),R(-22,7,0,'flat',1),'','Settle into follow-up position')];
 case'takedown':case'rana':return[gripFrame,F(.5,R(-8,1,0,clip==='rana'?'tuck':'crouch'),R(5,2,clip==='takedown'?5:15,'fall',-1,clip==='rana'?100:30),g,'Off balance'),F(.78,R(-13,5,0,'kneel'),flat,'','Mat landing')];
 case'snap':case'vertical':case'delayed':case'german':case'germanRelease':case'fisherman':return suplex(clip);
 case'belly':return throws(clip);
 case'bomb':return[gripFrame,F(.39,R(-9,0,0,'crouch'),R(2,2,8,'inverted',-1),'front-facelock','Load between legs'),F(.47,R(-8,0,0,'carry'),R(0,2,17,'tuck',-1),'','Transfer grip to legs'),F(.59,R(-6,0,0,'lift'),R(1,2,28,'seated',-1),'leg','Lift to shoulders'),F(.70,R(-6,1,0,'crouch'),R(6,4,14,'fall',-1,24),'leg','Drive opponent downward'),F(.77,R(-6,4,0,'crouch'),R(11,7,0,'flat',-1),'','Powerbomb landing'),F(.91,R(-9,3,0,'guard'),R(11,7,0,'flat',-1),'','Stand above opponent')];
 case'press':case'militaryPress':return[F(.18,R(-12,0,0,'grab'),R(7,2,0,'guard',-1),'upper-body','Secure standing grip'),F(.36,R(-8,0,0,'crouch'),R(0,1,9,'tuck',-1),'upper-body','Gather and lift'),F(.52,R(-6,0,0,'lift'),R(0,1,25,'flat',-1),'body','Raise to shoulder height'),F(.66,R(-6,0,0,'overhead'),R(-1,1,39,'flat',-1),'body','Extend arms overhead'),F(.78,R(-10,0,0,'spread'),R(11,4,20,'flat',-1),'','Release to the side'),F(.90,R(-14,0,0,'guard'),R(24,7,0,'flat',-1),'','Back-first press drop landing')];
 case'gorillaPress':return[F(.16,R(-13,0,0,'crouch'),R(7,2,0,'crouch',-1),'upper-body','Scoop from a lower stance'),F(.34,R(-7,0,0,'carry'),R(1,2,23,'prone',-1),'body','Carry horizontally across chest'),F(.51,R(-5,0,0,'overhead'),R(-1,0,39,'prone',-1),'body','Press face-down at arm length'),F(.66,R(0,1,0,'overhead'),R(4,1,39,'prone',-1),'body','Display held overhead'),F(.78,R(3,1,0,'grab'),R(18,4,19,'prone',-1),'','Push forward and release'),F(.89,R(0,2,0,'crouch'),R(32,7,0,'prone',-1),'','Face-first press slam landing'),F(.95,R(-3,1,0,'spread'),R(32,7,0,'prone',-1),'','Stand over opponent')];
 case'piledriver':return[gripFrame,F(.43,R(-8,0,0,'crouch'),R(0,2,15,'inverted',-1),'rear-waist','Invert'),F(.51,R(-8,0,0,'crouch'),R(0,2,15,'inverted',-1),'rear-waist','Brief inverted hold before seated drop'),F(.65,R(-7,0,0,'seated'),R(2,2,4,'inverted',-1),'rear-waist','Drop'),F(.84,R(-8,4,0,'seated'),flat,'','Reaction')];
 case'ddt':return[F(.19,R(-10,0,0,'headlock'),R(7,2,0,'crouch',-1),'front-facelock','Secure facelock'),F(.39,R(-8,1,0,'headlock'),R(5,2,0,'crouch',-1),'front-facelock','Pause in standing hold'),F(.58,R(-13,3,0,'bridge'),R(4,3,8,'fall',-1,25),'front-facelock','Fall backwards together'),F(.74,R(-12,6,0,'flat'),R(2,5,0,'prone',-1),'','DDT landing'),F(.89,R(-14,6,0,'seated'),R(16,7,0,'prone',-1),'','Release and sit up')];
 case'snapDDT':return[F(.14,R(-15,0,0,'guard'),R(8,2,0,'guard',-1),'','Step sharply inside'),F(.29,R(-8,0,0,'headlock'),R(6,2,0,'crouch',-1),'front-facelock','Catch the head'),F(.47,R(-5,2,4,'headlock'),R(7,2,10,'tuck',-1,55),'front-facelock','Quick downward rotation'),F(.63,R(-7,6,0,'sideDown'),R(8,6,0,'prone',-1),'','Snap DDT landing'),F(.82,R(-4,5,0,'halfKneel'),R(17,7,0,'prone',-1),'','Spring back to one knee')];
 case'cutter':return[F(.25,R(-12,0,0,'headlock',-1),R(8,2,0,'guard',-1),'head','Shoulder catch'),F(.54,R(-4,2,6,'fall',-1),R(6,3,7,'fall',-1),'head','Jump and drop'),F(.66,R(-8,4,3,'sideDown',-1),R(8,5,4,'fall',-1),'','Release shoulder catch just above canvas'),F(.78,R(-12,5,0,'flat'),flat,'','Landing')];
 case'slam':return[gripFrame,F(.42,R(-9,0,0,'crouch'),R(4,2,10,'tuck',-1),'upper-body','Scoop'),F(.62,R(-9,0,0,'carry'),R(3,2,25,'flat',-1),'upper-body','Turn across chest'),F(.8,R(-13,4,0,'kneel'),flat,'','Landing')];
 case'chokeslam':return[F(.25,R(-13,0,0,'grab'),R(9,2,0,'guard',-1),'head','Throat grip'),F(.52,R(-8,0,0,'lift'),R(5,2,25,'neutral',-1),'head','One-arm lift'),F(.60,R(-8,0,0,'lift'),R(5,2,25,'neutral',-1),'head','Suspend opponent at full lift'),F(.68,R(-7,1,0,'grab'),R(9,4,13,'fall',-1,-35),'','Drive down and release'),F(.79,R(-10,2,0,'guard'),flat,'','Release')];
 case'carry':return[gripFrame,F(.45,R(-8,0,0,'crouch'),R(4,2,9,'tuck',-1),'upper-body','Load'),F(.67,R(-8,0,0,'carry'),R(-2,1,27,'flat',-1),'upper-body','Across shoulders'),F(.84,R(-12,4,0,'kneel'),flat,'','Lower')];
 case'frog':case'moon':case'flip450':case'divingelbow':case'senton':case'dropkick':case'dive':{
 const outside=clip==='dive',x=outside?156:25,dy=outside?30:6,spin=clip==='moon'?-360:clip==='flip450'?450:clip==='senton'?180:0;
 return[F(.2,R(85,-38,22,'crouch',-1),R(x,dy,0,'flat',-1),'','Launch'),F(.45,R(58,-18,45,clip==='frog'?'spread':'tuck',-1,spin*.52),R(x,dy,0,'flat',-1),'','Flight'),F(.7,R(x,dy,12,clip==='dropkick'?'kick':clip==='divingelbow'?'elbow':'pin',-1,spin),'','Descent'),F(.84,R(x-8,dy,0,'kneel',-1),R(x+10,dy,0,'flat',-1),'body','Impact')].map(q=>({...q,d:q.d||flat}));}
 case'earlyCover':return coverChoreo(R(-20,0,0,'guard'),flat,true).filter(q=>q.t<1);
 case'cradle':return [
 F(.25,R(-14,3,0,'headlock',1),R(14,5,0,'crouch',-1),'head','Catch the head and near leg'),
 F(.55,R(-4,4,0,'tuck',1,24),R(8,6,0,'tuck',-1,-28),'leg','Roll into a tight small package'),
 F(.84,R(-4,4,0,'sideDown',1,8),R(8,6,0,'tuck',-1,0),'leg','Fold knees towards shoulders')];
 case'backslide':return [
 F(.25,R(-14,3,0,'grab',-1),R(9,5,0,'grab',1),'arm','Interlock arms back to back'),
 F(.55,R(-9,4,0,'crouch',-1),R(4,6,6,'inverted',1,-35),'arm','Pull opponent over the back'),
 F(.84,R(-8,4,0,'kneel',-1),R(7,6,0,'flat',1),'arm','Hold both shoulders with hooked arms')];
 case'cover':case'bridge':return[F(.28,R(-10,3,0,'kneel'),flat,'leg','Cover setup'),F(.58,R(10,6,0,clip==='bridge'?'bridge':'pin'),R(18,7,0,'flat',-1),'leg','Hook leg'),F(.82,R(10,6,0,'pin'),flat,'leg','Hold shoulders')];
 case'kickout':return[F(.24,R(9,5,0,'pin'),R(16,7,0,'flat',-1),'leg','Cover'),F(.48,R(-4,4,7,'fall'),R(17,6,0,'bridge',-1),'','Shoulder up'),F(.76,R(-24,5,0,'kneel'),R(24,7,0,'seated',-1),'','Separate')];
 case'armbar':case'ankle':case'crab':case'figure4':case'sleeper':case'rest':return[F(.26,R(-10,3,0,'kneel'),flat,g,'Secure hold'),F(.58,R(clip==='ankle'||clip==='crab'?38:-4,5,0,clip==='crab'?'crouch':clip==='sleeper'?'kneel':'seated'),R(12,7,0,clip==='sleeper'?'seated':'flat',-1),clip==='ankle'||clip==='crab'||clip==='figure4'?'leg':clip==='sleeper'?'head':'arm','Apply pressure'),F(.84,R(clip==='ankle'?38:-5,5,0,'seated'),flat,g,'Hold')];
 case'groundstrike':return[F(.25,R(-8,5,0,'kneel'),flat,'','Set base'),F(.57,R(0,6,7,'elbow'),flat,'strike','Ground contact'),F(.78,R(-11,5,0,'kneel'),flat,'','Recover')];
 case'ropes':case'duck':return[F(.24,R(-86,0,0,'run',-1),f.d,'','Run to ropes'),F(.48,R(-96,0,0,'spread',1),f.d,'','Rebound'),F(.77,R(-5,0,0,'run',1),R(27,3,0,clip==='duck'?'crouch':'guard',-1),'','Return')];
 case'followClimb':return[F(.22,R(58,-22,0,'grab'),R(83,-39,21,'ropeBrace',-1),'','Approach occupied corner'),F(.48,R(77,-32,5,'climbStep'),R(83,-39,21,'ropeBrace',-1),'','Follow onto lower rope'),F(.76,R(83,-39,21,'ropeBrace'),R(72,-32,21,'ropeBrace',-1),'','Both balance')];
 case'ropeBackdrop':return[F(.19,R(55,12,0,'crouch'),R(22,12,0,'run',1),'','Set near ropes'),F(.44,R(78,12,0,'crouch'),R(85,12,22,'tuck',1,130),'','Lift charging opponent over back'),F(.68,R(81,12,0,'lift'),R(140,20,28,'inverted',1,180),'','Clear top strand'),F(.86,R(68,12,0,'guard'),R(163,28,0,'flat',1),'','Floor landing')];
 case'submissionRopeEscape':return[F(.22,R(-6,5,0,'seated'),R(21,7,0,'crawlPull',-1),'','Resist submission'),F(.48,R(35,12,0,'kneel'),R(61,15,0,'crawlReach',1),'','Reach for rope'),F(.72,R(46,14,0,'guard'),R(92,20,0,'plantHand',1),'','Release on rope break'),F(.9,R(48,14,0,'guard'),R(91,20,0,'halfKneel',1),'','Rise at ropes')];
 case'climb':case'apron':case'ramp':case'rollin':case'throwout':case'whip':case'cornerpush':case'floorstrike':case'crawl':case'rise':case'scramble':case'heel':{
 if(clip==='whip')return [F(.40,R(25,-10,0,'grab',1),R(35,-8,0,'guard',-1),'','Close and reach for wrist'),F(.65,R(56,-20,0,'grab'),R(92,-32,0,'sell',-1),g,'Send opponent toward corner'),F(.84,R(58,-20,0,'guard'),R(90,-32,0,'ropeBrace',-1),'','Release at turnbuckles')];
 if(clip==='cornerpush')return [F(.34,R(39.6,-13.75,0,'crouch'),f.d,'','Close distance'),F(.48,R(56,-19,0,'grab'),R(75,-25,0,'guard',-1),g,'Take upper-body control'),F(.65,R(72,-25,0,'grab'),R(92,-32,0,'sell',-1),g,'Drive opponent into corner'),F(.72,R(72,-25,0,'grab'),R(92,-32,0,'sell',-1),'','Release shove'),F(.84,R(65,-22,0,'guard'),R(92,-32,0,'ropeBrace',-1),'','Opponent braces at turnbuckles')];
  const at={climb:[83,-39,20,'crouch'],apron:[132,28,0,'guard'],ramp:[0,-92,0,'run'],rollin:[90,20,0,'tuck'],throwout:[78,12,0,'grab'],whip:[56,-20,0,'grab'],cornerpush:[72,-25,0,'grab'],floorstrike:[155,28,0,'punch'],crawl:[72,20,0,'kneel'],rise:[-18,3,0,'kneel'],scramble:[-12,5,0,'tuck'],heel:[-12,0,0,'punch']}[clip];
 const dest=clip==='throwout'?R(163,28,10,'fall',-1):clip==='whip'||clip==='cornerpush'?R(92,-32,0,'sell',-1):clip==='floorstrike'?R(182,34,0,'sell',-1):f.d;
 return[F(.34,R(at[0]*.55,at[1]*.55,at[2]*.4,'crouch'),f.d,'','Prepare'),F(.65,R(...at),dest,clip==='throwout'||clip==='whip'||clip==='cornerpush'?g:'','Move through space')];}
 default:return null;
 }
}
// Normalize source/destination to the incoming attacker, swapping roles
// after a reversal exactly as graph.apply does. Source attacker is the
// post-control holder; the next event may be driven by either side.
// The graph says whether a cover succeeds, escapes or merely begins.
// A pin counter that only *almost* becomes a pin never receives a count.
function pinKind(n){
 if(!n)return '';
 if(n.id==='cover')return 'cover';
 if(n.id==='early_cover'||n.id==='rs_cover_rest')return 'early';
 if(n.id==='near_kickout'||n.id==='counter_rollup'||n.nearfall&&!n.blockOf&&!n.counterOf)return 'escape';
 return '';
}
function pinFrames(pinner,victim,kind='hold',contact='leg'){
 const dir=pinner.x<=victim.x?1:-1,vy=victim.y, vx=victim.x;
 if(['leveragePin','leverageHold','footBreak'].includes(kind)){
  const x=clamp(arenaWorld(victim).x,335,635);
  const hold=kind==='leverageHold',release=kind==='footBreak';
  const a=arenaRoot(x-dir*14,158,hold?'headlock':'pin',dir);
  const d=arenaRoot(x,163,hold?'prone':'flat',-dir);
  const settle=F(.52,a,d,'','Reach the ropes');
  const finish=release?arenaRoot(x-dir*46,178,'kneel',dir):a;
  return [settle,F(1,finish,d,'',release?'Referee breaks the cover':'Hold the rope leverage')];
 }
 const holdA=R(vx-dir*9,vy-2,0,'pin',dir),holdD=R(vx,vy,0,'flat',-dir);
 // Bend the hooked leg while keeping the shoulder line on the mat.
 holdD.angles[5]=-75;holdD.angles[6]=75;
 const liftA=R(vx-dir*15,vy-3,3,'fall',dir,-dir*14);
 const liftD=R(vx+dir*3,vy,0,'flat',-dir,-dir*20);
 liftD.angles[1]=-120;liftD.angles[5]=-35;liftD.angles[6]=85;
 const outA=R(vx-dir*27,vy-3,0,'kneel',dir),outD=R(vx+dir*14,vy+1,0,'flat',-dir,-dir*13);
 outD.angles[5]=-62;outD.angles[6]=48;
 if(kind==='release')return [F(.45,holdA,holdD,contact,'Release on the ropes'),F(1,outA,holdD,'','Break the hold')];
 if(kind==='escape')return [
 F(.24,holdA,holdD,contact,'Cover held'),F(.48,holdA,holdD,contact,'Shoulders down'),
 F(.72,liftA,liftD,'','Shoulder up — kick-out'),F(1,outA,outD,'','Cover broken')];
 return [F(.52,holdA,holdD,contact,'Hook the leg'),F(1,holdA,holdD,contact,'Hold shoulders down')];
}
// A routine cover keeps the far leg hooked; an early cover is a hurried
// lateral press with a shallow hook and a quick shoulder escape.
function coverChoreo(pinner,victim,early){
 const dir=pinner.x<=victim.x?1:-1,vx=victim.x,vy=victim.y,face=victim.face;
 const base=R(vx,vy,0,'flat',face),held=copy(base),a=R(vx-dir*9,vy-2,0,'pin',dir);
 if(early){
  held.angles[5]=-52;held.angles[6]=65;
  a.angles[0]=77;a.angles[1]=-38;a.angles[2]=-50;a.angles[5]=-72;a.angles[6]=90;
  const l=R(vx-dir*14,vy-3,3,'fall',dir,-dir*20),d=copy(held);d.rot=-dir*23;d.angles[1]=-110;
  const away=R(vx-dir*24,vy-3,0,'halfKneel',dir),free=copy(base);free.rot=-dir*12;
  return [F(.18,R(vx-dir*19,vy-3,0,'halfKneel',dir),base,'','Rush alongside opponent'),F(.35,a,held,'leg','Quick lateral press and hook'),F(.52,a,held,'leg','Shoulders down'),F(.72,a,held,'leg','One count; opponent strains'),F(.82,l,d,'','Shoulder up before two'),F(1,away,free,'','Early cover broken')];
 }
 held.angles[5]=-75;held.angles[6]=75;
 return [F(.22,R(vx-dir*21,vy-3,0,'kneel',dir),base,'','Kneel alongside opponent'),F(.47,R(vx-dir*12,vy-2,0,'lowStrike',dir),held,'leg','Reach across to hook far leg'),F(.69,a,held,'leg','Settle chest across shoulders'),F(1,a,held,'leg','Hold shoulders down for referee')];
}
// A separate near-kickout event continues the actual held cover instead
// of moving both wrestlers to a new generic cover before the count.
function heldCoverKickout(pinner,victim){
 const phases=pinFrames(pinner,victim,'escape');
 return [...phases.slice(0,2).map(q=>({...q,a:copy(pinner),d:copy(victim)})),...phases.slice(2)];
}
function downPose(r){return r.z<=2&&Math.abs(r.angles[0])>=48&&Math.abs(r.rot)<60;}
function matPose(r){return r.z<=2&&(downPose(r)||Math.abs(r.angles[5])>=55&&Math.abs(r.angles[7])>=40);}
function atPose(r,pose,dx=0,dy=0,rot=0){return R(r.x+dx,r.y+dy,0,pose,r.face,rot);}
// Each stomp uses its own weight transfer and boot placement. The target
// is located on the actual grounded rig, not a fixed point on the canvas.
const stompProfiles={
 stomp:{approach:'Step beside torso',lift:'Raise boot',impact:'Stomp to torso',recover:'Step away',wind:[-4,-35,-35,35,35,-12,18,65,-105],hit:[10,-30,-35,30,35,-15,18,18,-24],offset:13,depth:-2,peak:.43,hitT:.61,tail:.82},
 kneeStomp:{approach:'Move to the legs',lift:'Balance and lift heel above knee',impact:'Stomp to knee',recover:'Withdraw from the leg',wind:[-12,-60,-30,60,30,-22,28,82,-125],hit:[22,-42,-25,42,25,-24,30,5,-9],offset:19,depth:1,peak:.49,hitT:.66,tail:.86},
 armStomp:{approach:'Circle to the exposed arm',lift:'Set support foot outside arm and raise boot',impact:'Stomp to arm',recover:'Pull boot clear of arm',wind:[24,-70,-55,25,70,-36,48,72,-106],hit:[30,-45,-50,60,35,-32,42,28,-32],offset:10,depth:-5,peak:.51,hitT:.70,tail:.88},
 ribStomp:{approach:'Step alongside rib cage',lift:'Lean back and chamber boot',impact:'Stomp to ribs',recover:'Recoil and step clear',wind:[-22,-38,-45,82,5,-13,20,95,-118],hit:[-5,-55,-35,58,15,-20,28,42,-54],offset:16,depth:3,peak:.40,hitT:.57,tail:.79}
};
function stompTarget(s,clip){
 return clip==='kneestomp'||clip==='gd_knee_stomp'?s.legs[0][1]:clip==='armstomp'||clip==='gd_arm_stomp'?s.arms[0][1]:clip==='ribstomp'||clip==='gd_rib_stomp'?V(mix(s.hip.x,s.shoulder.x,.48),mix(s.hip.y,s.shoulder.y,.48)):V(mix(s.hip.x,s.shoulder.x,.72),mix(s.hip.y,s.shoulder.y,.72));
}
function stompFrames(clip,anchor,dir){
 const spec=stompProfiles[clip],v=copy(anchor),target=stompTarget(skeleton(v),clip.toLowerCase());
 const hit=R(target.x-240,target.y-146,0,'guard',dir);hit.angles=spec.hit.slice();
 // Match the authored striking boot to the selected anatomical point.
 const boot=skeleton(hit).legs[1][2];hit.x+=target.x-boot.x;hit.y+=target.y-boot.y;
 const wind=R(hit.x-dir*4,hit.y+spec.depth,0,'guard',dir);wind.angles=spec.wind.slice();
 const setup=R(hit.x-dir*spec.offset,hit.y+spec.depth,0,'guard',dir);
 const back=R(hit.x-dir*(spec.offset+5),hit.y+spec.depth,0,'guard',dir);
 const react=copy(v);
 // Keep the torso and hips on the canvas; only the affected limb recoils.
 if(clip==='kneeStomp'){react.angles[5]-=12;react.angles[6]+=28;}
 else if(clip==='armStomp'){react.angles[1]+=20;react.angles[2]-=35;}
 else if(clip==='ribStomp'){react.angles[1]-=24;react.angles[2]-=30;react.angles[3]+=20;}
 else {react.angles[1]-=12;react.angles[3]+=12;react.angles[6]+=12;react.angles[8]-=12;}
 const frames=[F(.22,setup,copy(v),'',spec.approach),F(spec.peak,wind,copy(v),'',spec.lift),
  F(spec.hitT,hit,copy(v),'strike',spec.impact),F(spec.tail,back,react,'',spec.recover),
  F(1,copy(back),copy(react),'','Stay grounded after stomp')];
 return frames;
}
// Non-contact gestures and breaks are staged relative to the actual ring
// position. They must not reset wrestlers to centre or invent a strike.
function ringStep(r,pose,dx=0,dy=0,face=r.face){
 const p=arenaWorld(r);
 return arenaRoot(clamp(p.x+dx,294,676),clamp(p.y+dy,165,399),pose,face);
}
function personalityFrames(clip,a,d){
 const dir=a.x<=d.x?1:-1,foe=-dir,watch=ringStep(d,'guard',0,0,foe),ready=ringStep(a,'guard',0,0,dir);
 if(clip==='taunt'){
  const spread=ringStep(a,'spread',0,0,dir),dare=ringStep(a,'grab',dir*5,0,dir);
  dare.angles[1]=-125;dare.angles[2]=-12;dare.angles[3]=92;dare.angles[4]=-75;
  return [F(.18,ready,watch,'','Face opponent'),F(.38,spread,watch,'','Spread arms in challenge'),F(.62,dare,ringStep(d,'guard',-foe*8,0,foe),'','Beckon opponent forward'),F(.83,spread,watch,'','Opponent refuses to rush in'),F(1,ready,watch,'','Return to guard')];
 }
 const turn=ringStep(a,'guard',-dir*16,22,-dir),pose=ringStep(a,'celebrate',-dir*21,28,-dir),salute=copy(pose);
 salute.angles[1]=-165;salute.angles[2]=12;salute.angles[3]=82;salute.angles[4]=-15;
 const approach=ringStep(d,'guard',foe*12,6,foe);
 return [F(.18,turn,watch,'','Turn away toward spectators'),F(.39,pose,watch,'','Raise both arms to crowd'),F(.64,salute,approach,'','Acknowledge the crowd'),F(.82,turn,approach,'','Opponent watches for opening'),F(1,ringStep(turn,'guard',0,0,dir),approach,'','Turn back to opponent')];
}
function breakFrames(clip,a,d,grip){
 const dir=a.x<=d.x?1:-1,foe=-dir;
 const hands=r=>{const q=ringStep(r,'spread',0,0,dir);q.angles[1]=-105;q.angles[2]=-38;q.angles[3]=105;q.angles[4]=38;return q;};
 if(clip==='ropeBreak'){
  const w=arenaWorld(d),edges=[{x:294,y:clamp(w.y,165,399)},{x:676,y:clamp(w.y,165,399)},{x:clamp(w.x,294,676),y:165},{x:clamp(w.x,294,676),y:399}];
  edges.sort((p,q)=>Math.hypot(p.x-w.x,p.y-w.y)-Math.hypot(q.x-w.x,q.y-w.y));
  const e=edges[0],face=Math.abs(e.x-w.x)>3?(e.x>w.x?1:-1):d.face;
  const reach=arenaRoot(e.x,e.y,'crawlReach',face),held=ringStep(reach,'kneel',-dir*24,-8,dir);
  const clear=ringStep(reach,'guard',-dir*49,e.y>282?-20:20,dir),up=ringStep(reach,'guard',0,e.y>282?-12:12,foe);
  return [F(.16,held,reach,grip,'Defender catches bottom rope'),F(.32,held,reach,grip,'Referee signals break'),F(.48,hands(held),reach,'','Release hold and show hands'),F(.66,clear,ringStep(reach,'plantHand',0,0,face),'','Give defender room'),F(.83,clear,ringStep(reach,'halfKneel',0,0,face),'','Defender rises with rope support'),F(1,clear,up,'','Both standing after rope break')];
 }
 const heldA=copy(a),heldD=copy(d);
 const release=hands(a),back=ringStep(a,'guard',-dir*(clip==='cornerBreak'?63:38),clip==='cornerBreak'?20:0,dir);
 if(clip==='cornerBreak'){
  const watch=ringStep(d,'ropeBrace',0,0,foe),step=ringStep(d,'guard',foe*28,20,foe);
  return [F(.18,heldA,heldD,grip,'Stop corner pressure'),F(.36,release,watch,'','Open hands and back out of corner'),F(.62,back,watch,'','Give opponent space at turnbuckles'),F(.82,back,step,'','Opponent cautiously leaves corner'),F(1,back,step,'','Both free of corner')];
 }
 const watch=ringStep(d,'guard',0,0,foe),step=ringStep(d,'guard',-foe*17,0,foe);
 return [F(.18,heldA,heldD,grip,'Referee signals clean break'),F(.38,release,watch,'','Open hands and release'),F(.65,back,step,'','Take a clean step apart'),F(1,back,step,'','Both return to guard')];
}
function groundChoreo(anim){
 if(anim.officiating)return anim;
 const n=anim.to;if(!n)return anim;
 const start=anim.seq[0],old=anim.groundSource||anim.seq.slice(1);anim.groundSource=old;
 const authored=old.map(q=>({...q,a:copy(q.a),d:copy(q.d)})),first=start.a,second=start.d;
 if(anim.liveHandover&&defenceType(n)==='ground'&&arenaZone(first)==='ring'&&arenaZone(second)==='ring'){
  const phases=groundDefenceFrames(n,start),last=phases.at(-1);
  anim.seq=[start,...phases,{...last,t:1,a:copy(last.a),d:copy(last.d)}];anim.groundEnd=true;return anim;
 }
 if(anim.liveHandover&&defenceType(n)==='submission'&&arenaZone(first)==='ring'&&arenaZone(second)==='ring'){
  const phases=submissionDefenceFrames(n,start),last=phases.at(-1);
  anim.seq=[start,...phases,{...last,t:1,a:copy(last.a),d:copy(last.d)}];anim.groundEnd=true;return anim;
 }
 if(arenaZone(first)==='ring'&&arenaZone(second)==='ring'&&['cleanBreak','cornerBreak','ropeBreak','taunt','crowdPose'].includes(anim.desc.clip)){
  const clip=anim.desc.clip,personality=clip==='taunt'||clip==='crowdPose';
  anim.seq=[start,...(personality?personalityFrames(clip,first,second):breakFrames(clip,first,second,start.contact||''))];anim.groundEnd=true;return anim;
 }
 const special=['mat_hold','target_hold','submission_set','grounded_switch','leveraged_bridge','armbar_roll','submission_roll','rope_crawl','submission_ropes','rope_break','stand_reset','dramatic_sell','mat_scramble','submission_roll','grounded_switch','mat_hold','target_hold','target_strike','submission_set'];
 const matAttack=!n.reverse&&!n.counterOf&&!n.blockOf&&n.zone==='mat'&&(n.family==='ground'||n.family==='submission'||(n.family==='rest'&&anim.coverageEnd)||special.includes(n.id)||["rib_knee"].includes(n.id));
 const onRing=r=>Math.abs(r.x)<=108&&r.y>=-65&&r.y<=45;
 if(!onRing(first)||!onRing(second)||(!matAttack&&!special.includes(n.id)&&!(downPose(first)||downPose(second)))){anim.seq=[start,...authored];anim.groundEnd=false;return anim;}
 const dir=first.x<=second.x?1:-1,clampX=x=>clamp(x,-105,105),clampY=y=>clamp(y,-60,43);
 const fixed=(r)=>{r.x=clampX(r.x);r.y=clampY(r.y);return r;};
 const victim=downPose(second)?copy(second):atPose(second,'flat');
 const lowA=atPose(victim,'kneel',-dir*17,-2);lowA.face=dir;
 const retreat=atPose(first,'guard',-dir*15,-5);fixed(retreat);
 const kneel=(r)=>fixed(atPose(r,'halfKneel',0,0));
 const frame=(t,a,d,grip,stage,owner='a')=>({...F(t,fixed(a),fixed(d),grip,stage),owner});
 const rope=(r)=>{
  const choices=[{x:-105,y:r.y},{x:105,y:r.y},{x:r.x,y:43},{x:r.x,y:-60}].sort((a,b)=>Math.hypot(a.x-r.x,a.y-r.y)-Math.hypot(b.x-r.x,b.y-r.y));
  return choices[0];
 };
 const crawl=(r,t,pose)=>{const edge=rope(r),p=atPose(r,pose,(edge.x-r.x)*t,(edge.y-r.y)*t);if(Math.abs(edge.x-r.x)>2)p.face=edge.x>=r.x?1:-1;return fixed(p);};
 const holdGrip=anim.desc.grip||start.contact||'';
 let seq=null;
 if(n.id==='mat_scramble'){
  const down=atPose(victim,'sideDown'),a1=atPose(lowA,'plantHand',dir*3,2),d1=atPose(down,'crawlPull',-dir*4,1);
   const fall=atPose(a1,'prone'),control=atPose(d1,'kneel'),turn=atPose(a1,'sideDown',dir*8,1),rise=atPose(d1,'halfKneel',-dir*5,-2);
   turn.angles[1]=-85;turn.angles[2]=65;rise.angles[3]=95;rise.angles[4]=-30;
   seq=[frame(.23,a1,d1,holdGrip,'Defender threads hips underneath'),frame(.52,turn,rise,'','Roll through and post hand','d'),frame(.80,fall,control,holdGrip,'Defender establishes top control','d'),frame(1,fall,control,holdGrip,'Maintain reversed mat control','d')];anim.duration=1500;
 }else if(n.id==='mat_hold'){
  const g=holdGrip||'ground-back',anchor=atPose(victim,'prone');
   const p=atPose(lowA,'pin',dir*5,1),brace=copy(p);brace.angles[5]=-65;brace.angles[6]=95;
   seq=[frame(.24,lowA,anchor,g,'Plant knee alongside grounded opponent'),
    frame(.55,atPose(lowA,'lowStrike',dir*6,1),atPose(anchor,'crawlPull'),g,'Shift chest weight to stop escape'),
    frame(.72,brace,anchor,g,'Widen base and smother escape'),
    frame(.84,p,anchor,g,'Maintain chest pressure'),frame(1,p,anchor,g,'Keep opponent grounded')];anim.duration=1450;
 }else if(n.id==='target_hold'){
  const g=holdGrip||'ground-back',anchor=atPose(victim,'prone');
   const pressure=atPose(lowA,'lowStrike',dir*6,1),p=atPose(lowA,'pin',dir*5,1),check=copy(pressure);check.angles[6]=100;check.angles[8]=-105;
   seq=[frame(.24,lowA,anchor,g,'Isolate worked limb'),
    frame(.42,check,atPose(anchor,'crawlPull'),g,'Adjust knee and trap limb'),
    frame(.55,pressure,atPose(anchor,'crawlPull'),g,'Apply sustained pressure'),
    frame(.84,p,anchor,g,'Keep pressure without striking'),frame(1,p,anchor,g,'Maintain isolation')];anim.duration=1600;
 }else if(n.id==='submission_set'){
  const g=holdGrip||'ground-back',anchor=atPose(victim,'prone');
   const hold=atPose(lowA,'pin',dir*5,1),p=atPose(lowA,'lowStrike',dir*6,1),cinch=copy(hold);cinch.angles[0]=58;cinch.angles[6]=95;
   seq=[frame(.24,lowA,anchor,g,'Gather opponent into submission'),
    frame(.55,p,atPose(anchor,'crawlPull'),g,'Tighten hold as opponent resists'),
    frame(.72,cinch,anchor,g,'Set hips and cinch grip'),
    frame(.84,hold,anchor,g,'Maintain submission'),frame(1,hold,anchor,g,'Keep opponent trapped')];anim.duration=1750;
 }else if(n.id==='grounded_switch'){
  const down=atPose(victim,'sideDown'),a1=atPose(lowA,'plantHand',dir*3,2),d1=atPose(down,'crawlPull',-dir*4,1);
   const hold=atPose(lowA,'kneel'),anchor=atPose(victim,'prone');
   seq=[frame(.23,a1,d1,holdGrip,'Plant hand and move knee'),
    frame(.43,atPose(lowA,'halfKneel',dir*9,3),atPose(down,'sideDown'),'','Pivot hips across grounded opponent'),
    frame(.64,atPose(lowA,'kneel',dir*6,2),anchor,holdGrip,'Reapply weight from new position'),
    frame(.84,hold,anchor,holdGrip,'Settle into switched hold'),frame(1,hold,anchor,holdGrip,'Maintain mat control')];anim.duration=1500;
 }else if(n.id==='leveraged_bridge'){
  const v=atPose(victim,'flat'),p=atPose(v,'bridge',-dir*12,-2),b=atPose(v,'bridge',dir*4,1);
   const fallen=atPose(p,'flat',-dir*3,2),top=atPose(b,'kneel',dir*3,-2);
   seq=[frame(.18,atPose(lowA,'pin'),v,'','Attacker holds leverage'),
    frame(.38,atPose(lowA,'pin'),b,'','Defender arches shoulders and hips','d'),
    frame(.60,atPose(p,'sideDown'),atPose(b,'bridge'),'','Turn the bridge underneath attacker','d'),
    frame(.82,fallen,top,'','Attacker nearly caught flat','d'),frame(1,fallen,top,'','Defender keeps leverage','d')];anim.duration=1550;
 }else if(n.id==='armbar_roll'){
  const v=atPose(victim,'sideDown'),p=atPose(lowA,'seated'),fallen=atPose(lowA,'prone',dir*5,1),top=atPose(v,'kneel',-dir*5,2);
   seq=[frame(.18,p,v,'','Attacker traps arm'),
    frame(.40,atPose(p,'sideDown'),atPose(v,'tuck',-dir*2,1),'','Defender rolls towards trapped arm','d'),
    frame(.62,atPose(p,'sideDown',dir*6,1),atPose(v,'plantHand',-dir*4,1),'','Turn pressure back onto attacker','d'),
    frame(.82,fallen,top,'','Defender clears arm and takes control','d'),frame(1,fallen,top,'','Attacker grounded after reversal','d')];anim.duration=1550;
 }else if(n.id==='submission_roll'){
  const rolled=atPose(victim,'sideDown',dir*5,1),planted=atPose(victim,'plantHand',dir*8,2),k=kneel(planted),up=atPose(k,'sell');
   const a=matPose(first)?kneel(first):retreat,finalA=matPose(first)?atPose(a,'guard'):retreat;
   seq=[frame(.16,atPose(a,'kneel'),atPose(victim,'tuck'),'','Defender shifts hips into hold','d'),
    frame(.33,a,rolled,'','Roll through and free trapped limb','d'),frame(.50,a,planted,'','Plant hand and break grip','d'),
    frame(.70,finalA,k,'','Rise through one knee','d'),frame(.87,finalA,up,'','Push to feet','d'),
    frame(1,finalA,atPose(up,'guard'),'','Both standing; hold broken','d')];anim.duration=1700;
 }else if(n.id==='gd_choke_ropes'){
  // Follow the head rather than the pelvis as the recipient rolls.
  // A kneeling handler remains beside the head and retains reachable arms.
  const drag=(v,pose='kneel')=>{const head=skeleton(v).head,p=atPose(v,pose,head.x-240-v.x-dir*4,-3);p.face=dir;return p;};
  const d1=crawl(victim,.28,'sideDown'),d2=crawl(victim,.65,'prone'),d3=crawl(victim,.94,'prone');
  // Keep the head on the same side as the handler during the drag.
  d1.face=d2.face=d3.face=dir;
  d1.angles=P.prone.slice();
  seq=[frame(.18,drag(victim),victim,'ground-head','Secure grounded opponent'),
   frame(.38,drag(d1),d1,'ground-head','Drag towards bottom rope'),
   frame(.58,drag(d2),d2,'ground-head','Pull along canvas'),
   frame(.76,drag(d3,'headlock'),d3,'ground-head','Apply rope pressure; referee counts'),
   frame(.92,drag(d3),d3,'','Release pressure'),
   frame(1,drag(d3),d3,'','Opponent stays grounded at ropes')];anim.duration=2050;
 }else if(n.id==='rope_crawl'||n.id==='submission_ropes'){
  const release=n.id==='submission_ropes',grip=start.contact||'';
  const drag=(r,pose='kneel')=>{const a=atPose(r,pose,-dir*16,-5);a.face=dir;return a;};
  if(release){
   const d1=crawl(victim,.16,'sideDown'),d2=crawl(victim,.40,'crawlPull'),d3=crawl(victim,.92,'crawlReach');
   const held=(r)=>{const a=drag(r,matPose(first)?'seated':'kneel');return a;};
   const clear=atPose(d3,'guard',-dir*28,-8);clear.face=dir;
   seq=[frame(.15,held(d1),d1,grip,'Twist against submission'),frame(.33,held(d2),d2,grip,'Drag toward rope under tension'),frame(.55,held(d3),d3,grip,'Catch bottom rope'),frame(.70,drag(d3,'halfKneel'),d3,'','Referee orders hold released'),frame(.84,clear,kneel(d3),'','Attacker backs away; defender rises'),frame(1,clear,atPose(d3,'sell'),'','Both standing after rope break')];anim.duration=2050;
  }else{
   const d1=crawl(victim,.20,'crawlReach'),d2=crawl(victim,.43,'crawlPull'),d3=crawl(victim,.66,'crawlReach'),d4=crawl(victim,.92,'crawlPull'),d5=crawl(victim,.92,'crawlReach');
   seq=[frame(.17,drag(d1),d1,grip,'Stretch toward bottom rope'),frame(.34,drag(d2),d2,grip,'Pull body forward'),frame(.52,drag(d3),d3,grip,'Reach again under pressure'),frame(.69,drag(d4),d4,grip,'Drag hips to rope'),frame(.86,drag(d5),d5,grip,'Reach bottom rope'),frame(1,drag(d5),d5,grip,'Still grounded at rope')];anim.duration=1950;
  }
 }else if(n.id==='stand_reset'||n.id==='dramatic_sell'){
  const rolled=atPose(victim,'sideDown',dir*5,1),planted=atPose(victim,'plantHand',dir*8,2),k=kneel(planted),up=atPose(k,'sell');
  const a=matPose(first)?kneel(first):retreat;
  const finalA=matPose(first)?atPose(a,'guard'):retreat;
  seq=[frame(.20,a,rolled,'','Roll clear'),frame(.42,a,planted,'','Plant hand on canvas'),frame(.65,finalA,k,'','One knee underneath'),frame(.84,finalA,up,'','Push to feet'),frame(1,finalA,atPose(up,n.id==='dramatic_sell'?'sell':'guard'),'','Recover balance',n.reverse?'d':'a')];
  if(n.id==='dramatic_sell')seq[1].d=atPose(victim,'ribGuard',dir*8,2);
  // If the preceding event already left both upright, do not invent a fall.
  if(!matPose(second)&&n.id!=='submission_roll'&&n.id!=='dramatic_sell')seq=null;
  else anim.duration=1550;
 }else if(stompProfiles[anim.desc.clip]&&matAttack){
  seq=stompFrames(anim.desc.clip,victim,dir);
  for(const q of seq){fixed(q.a);q.d.x=victim.x;q.d.y=victim.y;}
 }else if(matAttack){
  // Ground offence must not bring its target to standing just to strike.
  // Keep specific submission shapes (including genuine elevated stretches).
  const last=authored.at(-2)||authored[0],isStrike=n.family==='ground'&&n.id!=='gd_dragon_screw_ground'||n.id==='target_strike'||["rib_knee"].includes(n.id);
  if(last){
   const anchor=downPose(second)?second:victim,reference=authored[0].d,dx=anchor.x-reference.x,dy=anchor.y-reference.y;
   for(const q of authored.slice(0,-1)){
    q.a.x+=dx;q.a.y+=dy;q.d.x+=dx;q.d.y+=dy;
    fixed(q.a);fixed(q.d);
    if(isStrike){q.d.z=0;q.d.angles=anchor.angles.slice();q.d.rot=anchor.rot;q.d.face=anchor.face;q.d.x=anchor.x;q.d.y=anchor.y;}
    else if(q.d.z<2&&!matPose(q.d)&&!(anim.coverageEnd&&(q.d.angles[5]**2+q.d.angles[7]**2)>5000))q.d.angles=P.sideDown.slice();
   }
   if(isStrike){
    // Use move-specific anatomical contact instead of the generic jab.
    if(/stomp/.test(n.id)){
     const hit=authored.find(q=>/Stomp/i.test(q.stage));if(hit){hit.a.angles=P.bootPlant.slice();hit.contact='strike';hit.contactClip=n.id;}
    }else if(!['gd_headbutt','gd_fist_drop','gd_ground_pound'].includes(n.id)&&/elbow_drop|headbutt|fist_drop|elbow_neck|arm_elbows|ground_pound/.test(n.id)){
     const hit=authored.find(q=>q.contact==='strike')||authored[1];if(hit){hit.a.angles=P.lowStrike.slice();hit.a.z=0;hit.contact='strike';hit.contactClip=n.id;}
    }
    // A prone recipient's head is on the opposite side of the hips.
    // Move the falling headbutt toward that head without rotating the victim.
    if(n.id==='gd_headbutt'&&anchor.angles[0]<-60){
     const hit=authored.find(q=>q.contact==='strike');
     if(hit){
      const aHead=skeleton(hit.a).head,dHead=skeleton(hit.d).head;
      hit.a.x=clampX(hit.a.x+clamp((dHead.x-aHead.x)*.38,-18,18));
     }
    }
    const end=authored.at(-1);end.a=copy(last.a);end.d=copy(last.d);end.contact=n.id==='gd_lower_back_knee'?last.contact:'';end.stage=n.id==='gd_lower_back_knee'?'Keep arms pulled back':'Stay down after impact';
   }else{
    const end=authored.at(-1);end.a=copy(last.a);end.d=copy(last.d);end.contact=last.contact;end.stage='Maintain grounded hold';
   }
   seq=authored;
  }
 }else if(downPose(first)||downPose(second)){
  // A standing-only next move needs an actual rise before its setup.
  // Do not insert one into aerial, outside, pin, block or reversal clips.
  if(n.zone==='standing'&&!n.reverse&&!n.blockOf&&!n.counterOf){
   const q=authored[0],ra=downPose(first),rd=downPose(second);
   if((ra&&!matPose(q.a))||(rd&&!matPose(q.d))){
    const p=(r,need,pose)=>need?atPose(r,pose):copy(r);
    seq=[frame(.10,p(first,ra,'plantHand'),p(second,rd,'plantHand'),'','Plant hand'),frame(.22,p(first,ra,'halfKneel'),p(second,rd,'halfKneel'),'','Rise through one knee'),...authored.map(q=>({...q,t:.28+q.t*.72}))];anim.duration+=420;
   }
  }
 }
 // A leg trap beginning on the back should not pull the defender upright
 // just to interpolate to a face-down pose. Keep the hips on the canvas
 // while the defender twists a knee and reaches to resist the hold.
 const blockedDeathlock=anim.from?.id==='ch_single_leg'&&n.id==='sm_deathlock_blk';
 const lacedTarget=anim.from?.id==='rs_leg_lace'&&n.id==='target_hold';
 if((blockedDeathlock||lacedTarget)&&downPose(second)&&second.angles[0]>0){
  for(const q of seq||authored){
   const resist=blockedDeathlock?q.stage.includes('reaches'):q.t>=.42&&q.t<=.55;
   q.d.angles=(resist?P.sideDown:P.flat).slice();
   q.d.angles[5]=-70;q.d.angles[6]=resist?45:25;
   if(blockedDeathlock&&resist){q.d.angles[1]=-105;q.d.angles[2]=20;}
  }
 }
 if(seq){anim.seq=[start,...seq];anim.groundEnd=true;}
 else{anim.seq=[start,...authored];anim.groundEnd=false;}
 return anim;
}
// Screen-space locations are derived from the arena's actual projected
// geometry. A floor actor is not an in-ring actor merely shifted right.
function arenaRoot(x,y,pose='guard',face=1,z=0,rot=0){
 const p=proj(x,y);return R(p[0]-240,p[1]-146,z,pose,face,rot);
}
function arenaWorld(r){
 const y=(r.y+146-11)/.45,dx=r.x/(.85+y*.00055),a=Math.abs(dx),inner=205*.63;
 return {x:485+Math.sign(dx)*(a<=inner?a/.63:205+(a-inner)/.33),y};
}
function arenaZone(r){
 const p=arenaWorld(r);
 if(p.x>=280&&p.x<=690&&p.y>=151&&p.y<=413)return 'ring';
 if(p.x>=266&&p.x<=704&&p.y>=141&&p.y<=438)return 'apron';
 return 'floor';
}
function outsideLocations(n){
 if(!n||n.zone!=='outside')return {a:'ring',d:'ring',area:'ring'};
 const id=n.id;
 if(['outside_toss','os_ropes_backdrop','floor_regroup'].includes(id))return {a:'ring',d:'floor',area:'floor'};
 if(id==='apron_stand')return {a:'apron',d:'floor',area:'apron'};
 if(['os_apron_knee','os_apron_ddt','os_apron_slam'].includes(id))return {a:'apron',d:'apron',area:'apron'};
 return {a:'floor',d:'floor',area:/ramp/.test(id)?'ramp':'floor'};
}
// A flat wrestler is much wider than their root. Fit the entire landing
// silhouette in the side aisle, rather than treating a floor root as proof
// of clearance. Check projected apron/rail edges at each joint's depth.
function throwLanding(side,depth,face,stature=1){
 const preferred=clamp(depth+35,365,410);
 let best=null;
 for(const y of [preferred,375,390,405,420])for(const o of [267,277,287,297,307])for(const angle of [60,72,84]){
  const r=arenaRoot(485+side*o,y,'flat',face,0,angle*side);
  // Allow for a large wrestler, including the head and attire outlines.
  const s=skeleton({...r,stature:Math.max(1.12,stature)}),pts=[
   [s.head,8],[s.shoulder,8],[s.hip,7],...s.arms.flat().map(p=>[p,4]),...s.legs.flat().map(p=>[p,5])
  ];
  let clearance=Infinity;
  for(const [p,pad] of pts){
   const d=(p.y-11)/.45,apron=proj(side===1?704:266,d)[0],rail=proj(side===1?798:181,d)[0];
   let gap=Math.min(side*(p.x-apron)-pad,side*(rail-p.x)-pad,p.y-proj(485,141)[1]-pad,proj(485,480)[1]-p.y-pad);
   // Keep clear of the desk/timekeeper and the left-hand ring steps.
   const obstacles=side===1?[[707,232,768,284]]:[[203,219,262,319],[248,390,279,428]];
   for(const [x1,y1,x2,y2] of obstacles){
    const corners=[proj(x1,y1),proj(x2,y1),proj(x1,y2),proj(x2,y2)];
    const l=Math.min(...corners.map(q=>q[0]))-pad,rr=Math.max(...corners.map(q=>q[0]))+pad;
    const top=proj(x1,y1)[1]-pad-4,bottom=proj(x2,y2)[1]+pad;
    if(p.x>=l&&p.x<=rr&&p.y>=top&&p.y<=bottom)gap=Math.min(gap,-Math.min(p.x-l,rr-p.x,p.y-top,bottom-p.y));
   }
   clearance=Math.min(clearance,gap);
  }
  const score=Math.min(clearance,8)*5-Math.abs(y-preferred)*.035-Math.abs(angle-72)*.025;
  if(!best||score>best.score)best={r,score,y,o};
 }
 return best;
}
// Route a walking root around the apron and the actual steel-step
// footprint. Test the interpolated screen segment (not just its world
// endpoints), because the arena projection is nonlinear.
function ringsideRoute(from,to){
 const step=r=>{const p=arenaWorld(r);return p.x>=242&&p.x<=284&&p.y>=383&&p.y<=434;};
 const nodes=[copy(from),copy(to),...[ [250,130],[720,130],[250,452],[720,452],[230,375],[230,442],[245,375],[245,442] ].map(([x,y])=>arenaRoot(x,y,'neutral'))];
 const clear=(a,b)=>{
  const allowStep=step(a)||step(b);
  const n=Math.max(12,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/2));
  for(let i=1;i<n;i++){const u=i/n,p={x:mix(a.x,b.x,u),y:mix(a.y,b.y,u)};
   if(arenaZone(p)!=='floor'||(!allowStep&&step(p)))return false;
  }
  return true;
 };
 const dist=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),used=new Set();dist[0]=0;
 while(used.size<nodes.length){
  let i=-1;for(let j=0;j<nodes.length;j++)if(!used.has(j)&&(i<0||dist[j]<dist[i]))i=j;
  if(i<0||!Number.isFinite(dist[i])||i===1)break;
  used.add(i);
  for(let j=0;j<nodes.length;j++)if(!used.has(j)&&j!==i&&clear(nodes[i],nodes[j])){
   const d=dist[i]+Math.hypot(nodes[j].x-nodes[i].x,nodes[j].y-nodes[i].y);
   if(d<dist[j]){dist[j]=d;prev[j]=i;}
  }
 }
 if(!Number.isFinite(dist[1]))return null;
 const route=[];for(let i=1;i>0;i=prev[i])route.unshift(nodes[i]);
 return route;
}
function outsideChoreo(anim,event=null,lead=anim.lead){
 const n=anim.to;if(!n||anim.officiating)return anim;
 const start=anim.seq[0],fromA=arenaZone(start.a),fromD=arenaZone(start.d),isOutside=n.zone==='outside'||n.id==='roll_inside'||n.id==='os_count_tease';
 if(!isOutside&&fromA==='ring'&&fromD==='ring')return anim;
 if(!isOutside&&n.zone==='top')return anim;
 const phys=event?.physical,other=lead==='w'?'f':'w',loc=phys?.locations?{a:phys.locations[lead],d:phys.locations[other],area:phys.area}:outsideLocations(n);
 if(!['ring','floor','apron'].includes(loc.a)||!['ring','floor','apron'].includes(loc.d))return anim;
 const old=anim.outsideSource||anim.seq.slice(1);anim.outsideSource=old;
 const id=n.id,rev=!!n.reverse,blocked=!!n.blockOf,counter=!!n.counterOf,moveId=n.counterOf||n.blockOf||id;
 const aw=arenaWorld(start.a),dw=arenaWorld(start.d);
 const side=moveId==='os_steps'?-1:(fromD!=='ring'&&Math.abs(dw.x-485)>130?Math.sign(dw.x-485):fromA!=='ring'&&Math.abs(aw.x-485)>130?Math.sign(aw.x-485):counter&&moveId.startsWith('rp_')&&ringsideFailureSpecs[moveId]?Math.sign((Math.abs(dw.x-485)>=Math.abs(aw.x-485)?dw.x:aw.x)-485)||1:1);
 const x=v=>485+side*v,depth=clamp(fromD==='floor'&&dw.y>=160?dw.y:fromA==='floor'&&aw.y>=160?aw.y:320,205,loc.a==='apron'||loc.d==='apron'?399:425);
 const facing=side,at=(offset,y,pose='guard',face=facing,z=0,rot=0)=>arenaRoot(x(offset),y,pose,face,z,rot);
 const rigAt=(zone,index,pose='guard',y=depth)=>{
  if(zone==='ring')return at(index===0?153:188,y,pose,index===0?side:-side);
  if(zone==='apron')return at(213,y+(index===0?-13:17),pose,index===0?side:-side);
  if(loc.area==='ramp')return arenaRoot(466+index*37,88+index*23,pose,index===0?1:-1);
  return at(index===0?253:286,y+(index===0?-14:12),pose,index===0?side:-side);
 };
 const a0=rigAt(loc.a,0),d0=rigAt(loc.d,1),finishA=copy(a0),finishD=copy(d0),Ff=(t,a,d,c,stage,owner='a')=>({...F(t,a,d,c,stage),owner});
 const endPose=(r,pose)=>{const p=copy(r);p.angles=P[pose].slice();p.z=0;p.rot=0;return p;};
 const prep=(r,pose)=>endPose(r,pose);
 const A=(o,y,p='guard',z=0,rot=0)=>at(o,y,p,side,z,rot),D=(o,y,p='guard',z=0,rot=0)=>at(o,y,p,-side,z,rot);
 let seq=[],dur=1600;
 // Crossing the ropes uses a low body under the bottom strand, or a
 // visibly elevated trajectory over the top strand, never a standing slide.
 const cross=(zone,which,pose='guard')=>rigAt(zone,which,pose);
 if(id==='floor_brawl'){
  const ready=prep(a0,'crouch');ready.angles[1]=-105;ready.angles[2]=55;
  seq=[Ff(.20,ready,d0,'','Measure forearm at ringside'),Ff(.52,prep(a0,'elbow'),prep(d0,'sell'),'strike','Ringside forearm'),Ff(.80,prep(a0,'guard'),prep(d0,'sell'),'','Step back from barricade')];dur=1650;
 }else if(id==='floor_counter'){
  const pusher=D,target=A,pairAt=(t,p,q,g,stage)=>Ff(t,q,p,g,stage,'d');
  seq=[pairAt(.20,pusher(249,depth-8,'grab'),target(275,depth+4,'guard'),'','Defender catches incoming forearm'),
  pairAt(.48,pusher(270,depth-3,'grab'),target(295,depth+5,'fall',3),'upper-body','Turn and drive attacker into rail'),
  pairAt(.72,pusher(272,depth,'kneel'),target(312,depth+7,'flat'),'','Barricade impact'),
  pairAt(.89,pusher(270,depth,'guard'),target(310,depth+7,'sideDown'),'','Attacker recoils from rail')];
  seq[0].d.angles[1]=-110;seq[0].d.angles[2]=75;Object.assign(finishA,seq.at(-1).a);Object.assign(finishD,seq.at(-1).d);dur=1850;
 }else if(id==='apron_stand'){
  seq=[Ff(.23,A(250,depth,'grab'),D(272,depth,'guard'),'upper-body','Guide opponent to apron'),Ff(.49,A(225,depth,'plantHand'),D(243,depth+12,'grab'),'','Both brace hands on apron'),Ff(.63,A(216,depth,'climbStep',3),D(250,depth+12,'ropeBrace'),'','Step up while opponent braces'),Ff(.76,A(213,depth,'halfKneel'),D(253,depth+12,'guard'),'','Struggle for position at apron')];dur=1800;
 }else if(id==='ramp_approach'){
  seq=[Ff(.24,A(252,205,'grab'),D(278,217,'guard'),'upper-body','Guide opponent along aisle'),Ff(.49,A(252,113,'grab'),D(278,125,'guard'),'upper-body','Turn behind ring towards ramp'),Ff(.77,arenaRoot(466,88,'grab',1),arenaRoot(503,111,'sell',-1),'upper-body','Arrive at entrance ramp')];
  seq[0].a.angles[5]=-35;seq[0].a.angles[7]=25;seq[1].d.angles[5]=-30;seq[1].d.angles[7]=30;dur=2200;
 }else if(id==='floor_regroup'){
  const y=depth;seq=[Ff(.20,A(115,y,'guard'),D(184,y,'sideDown'),'','Defender rolls towards rope'),Ff(.46,A(151,y,'guard'),D(205,y,'tuck',1),'','Slide under bottom rope'),Ff(.72,A(155,y,'guard'),D(245,y,'halfKneel'),'','Lower to floor'),Ff(.88,A(155,y,'ropeBrace'),D(263,y,'sell'),'','Recover on floor while attacker watches')];Object.assign(finishA,seq.at(-1).a);Object.assign(finishD,seq.at(-1).d);dur=1900;
 }else if(counter&&ringsideFailureSpecs[moveId]){
  const [wind,defend,crashPose,tilt,label]=ringsideFailureSpecs[moveId],rope=moveId.startsWith('rp_');
  const y=depth,clearY=clamp(y+(y>295?-32:32),165,400);
  // The engine records both competitors on the floor, standing, after
  // these reversals. Show the attacker's spill and the defender following
  // safely, without a successful version of the attempted attack.
  const endA=A(292,y,'sell'),endD=D(260,clearY,'guard');
  if(rope){
   const through=moveId==='rp_ropes_choke'||moveId==='rp_rope_hang',spring=/springboard|second_rope|skin_cat|tiger_feint/.test(moveId);
   const run=moveId==='rp_rebound_lariat'||moveId==='rp_drop_kick_ropes';
   const z=spring?(moveId==='rp_skin_cat'?12:13):0;
   const windup=A(run?102:168,y,run?'run':spring?'ropeCrouch':wind,z);
   const launch=A(194,y,wind,spring?13:run&&moveId==='rp_drop_kick_ropes'?12:0);
   const guard=D(181,clearY,defend),duck=D(179,clearY,'crouch');
   seq=[Ff(.16,windup,D(178,y,'guard'),'','Prepare attempted rope move'),
    Ff(.33,launch,guard,'',label,'d'),
    Ff(.49,A(215,y,crashPose,through?9:30,tilt*side*.6),duck,'',through?'Tumble through ropes':'Momentum carries attacker over top rope','d'),
    Ff(.66,A(248,y,'fall',through?10:24,tilt*side),D(203,clearY,'tuck',1),'','Defender follows beneath bottom rope','d'),
    {...Ff(.78,A(270,y,'sideDown'),D(227,clearY,'halfKneel'),'','Attacker lands on ringside floor','d'),aerialImpact:{kind:'landing',victim:'a',power:.84}},
    Ff(.91,A(282,y,'plantHand'),endD,'','Attacker struggles back up','d')];
   Object.assign(finishA,endA);Object.assign(finishD,endD);dur=2050;
  }else{
   const apron=/apron|ropes_choke/.test(moveId),crowd=moveId==='os_crowd_brawl';
   const startOffset=crowd?341:apron?213:252;
   // If a source is inside the ring, establish the exit before attacking.
   const entering=fromA==='ring'?A(195,y,'tuck',1):apron?A(213,y,'ropeBrace'):A(startOffset,y,'guard');
   const setA=A(startOffset,y,wind),setD=D(crowd?326:apron?243:270,y, 'guard');
   const counterA=A(crowd?329:apron?230:268,y,'sell'),counterD=D(crowd?319:apron?253:256,clearY,defend);
   const crash=A(crowd?292:306,y,crashPose,0,tilt*side);
   seq=[Ff(.13,entering,setD,'','Approach contested position'),
    Ff(.28,setA,setD,'','Prepare '+(G.A[moveId]?.name||'ringside move').toLowerCase()),
    Ff(.45,counterA,counterD,'',label,'d'),
    Ff(.63,A(crowd?310:290,y,'fall',crowd?22:apron?8:3,tilt*side*.5),D(crowd?316:268,clearY,'grab'),'','Defender turns attacker towards rail','d'),
    {...Ff(.77,crash,D(crowd?305:276,clearY,'guard'),'',crowd?'Landing back on ringside floor':'Barricade impact','d'),aerialImpact:{kind:'landing',victim:'a',power:crowd?.85:.76}},
    Ff(.91,A(292,y,'sell'),endD,'','Attacker regains footing','d')];
   Object.assign(finishA,endA);Object.assign(finishD,endD);dur=1950;
  }
 }else if(diveFailureSpecs[moveId]&&(blocked||counter)){
  const [fly,spin,hit,land,standing,height]=flightSpecs[moveId];
  const [crashPose,tilt,sell,power]=diveFailureSpecs[moveId];
  const apron=/apron_senton|cannonball/.test(moveId),back=spin<-100;
  const load=A(apron?213:150,depth,'ropeCrouch',0);load.face=back?-side:side;
  for(let i=1;i<=4;i++)load.angles[i]=P[fly][i];
  // Bigger dives take a longer run-up; the plant leans into the dive's rotation.
  const ready=A(apron?213:Math.round(110-35*height),depth,apron?'ropeBalance':'run'),lean=clamp(spin/360,-1,1)*-12,diveName=(G.A[moveId]?.name||'dive').toLowerCase();
  const recipient=D(270,depth,'guard'),clear=D(267,depth+(depth>295?-48:48),'guard');
  // A stopped dive ends on the engine's declared surface via an ordinary
  // descent, never via an offensive flight. The graph currently places both
  // wrestlers on the floor even when the original attack is abandoned.
  if(blocked){
   const safe=rigAt(loc.a,0),step=A(213,depth,'tuck',2),lower=A(245,depth,'halfKneel');
   const checked=copy(load);checked.angles[0]=clamp(checked.angles[0],-15,25);
   seq=[Ff(.18,ready,recipient,'','Approach for '+diveName),
    Ff(.38,checked,clear,'','Opponent moves clear; no dive'),
    Ff(.59,loc.a==='ring'?A(175,depth,'guard'):step,clear,'','Lower beneath ropes'),
    Ff(.80,loc.a==='floor'?lower:loc.a==='apron'?A(213,depth,'halfKneel'):safe,clear,'','Step down without attacking')];
   Object.assign(finishA,safe);Object.assign(finishD,arenaZone(clear)===loc.d?clear:d0);dur=1750;
  }else{
   // Keep the actual dive silhouette and carry its momentum towards the
   // ringside barricade after the defender vacates the original target.
   const peak=(/suicide/.test(moveId)?13:29)*height;
   const crash=A(306,depth,crashPose,0,tilt*side);
   const recovery=A(300,depth,sell,0,tilt*side*.35);
   const launch=A(apron?213:150,depth,'ropeCrouch',0,lean*side);launch.face=back?-side:side;
   for(let i=1;i<=4;i++)launch.angles[i]=P[fly][i];
   const airborne=(offset,z,pose,rot)=>at(offset,depth,pose,back?-side:side,z,rot);
   seq=[Ff(.16,ready,recipient,'','Approach for '+diveName),
    Ff(.34,launch,recipient,'','Plant for '+diveName),
    Ff(.50,airborne(220,peak*.82,fly,spin*.35),clear,'','Defender steps aside'),
    Ff(.64,airborne(264,peak,fly,spin*.68),clear,'','Missed dive trajectory'),
    Ff(.75,airborne(291,6,hit,spin),clear,'','Target is clear'),
    {...Ff(.85,crash,clear,'','Barricade impact','d'),aerialImpact:{kind:'landing',victim:'a',power}},
    Ff(.94,recovery,clear,'','Attacker sells crash on floor','d')];
   Object.assign(finishA,recovery);Object.assign(finishD,clear);dur=2000;
  }
 }else if(blocked||counter){
  const actor=rev?'d':'a',receiver=rev?'a':'d';
  const aa=fromA==='ring'&&loc.a==='floor'?rigAt('ring',0,'guard'):copy(start.a),dd=copy(start.d);
  const av=prep(aa,'crouch'),dv=prep(dd,'grab');
  seq=[Ff(.22,av,dv,'','Attempt checked'),Ff(.52,prep(aa,rev?'sell':'guard'),prep(dd,rev?'elbow':'guard'),'','Block / reversal',actor),Ff(.78,prep(finishA,rev?'sell':'guard'),prep(finishD,rev?'guard':'sell'),'','Separate without landed attempt',actor)];
 }else if(id==='outside_toss'||id==='os_ropes_backdrop'){
  const y=depth,back=id==='os_ropes_backdrop',landing=throwLanding(side,y,back?side:-side,anim.statures?.d);
  const floor=landing.r,airDepth=mix(y,landing.y,.56),airOffset=mix(247,landing.o,.45);
  if(back){
   const runner=(o,p,z=0,rot=0)=>at(o,y,p,side,z,rot);
   seq=[Ff(.15,A(172,y,'guard'),runner(84,'run'),'','Wait beside ropes for charging opponent'),Ff(.32,A(177,y,'crouch'),runner(152,'run'),'','Duck beneath charge'),Ff(.47,A(183,y,'lift'),runner(190,'tuck',22,110),'body','Back body drop over shoulders'),Ff(.61,A(179,y,'lift'),runner(213,'inverted',34,180),'','Rotate above top rope'),Ff(.73,A(174,y,'guard'),at(airOffset,airDepth,'fall',side,23,100*side),'','Arc clear of apron'),Ff(.86,A(163,y,'guard'),floor,'','Backdrop floor landing')];dur=1950;
  }else{
   seq=[Ff(.18,A(151,y,'grab'),D(184,y,'guard'),'upper-body','Drive opponent towards ropes'),Ff(.37,A(176,y,'grab'),D(195,y,'crouch',3),'upper-body','Load opponent against top strand'),Ff(.53,A(184,y,'lift'),D(211,y,'tuck',24,25),'upper-body','Heave over top rope'),Ff(.70,A(188,y,'spread'),at(airOffset,airDepth,'fall',-side,21,65*side),'','Let go clear of apron'),Ff(.84,A(170,y,'guard'),floor,'','Landing on ringside floor')];dur=1850;
  }
  Object.assign(finishA,seq.at(-1).a);Object.assign(finishD,seq.at(-1).d);
 }else if(id==='roll_inside'||id==='os_count_tease'||(!isOutside&&loc.a==='ring'&&loc.d==='ring')){
  const y=depth,tease=id==='os_count_tease';
  const returning=(which,t)=>{
   const r=which==='a'?start.a:start.d,zone=arenaZone(r),face=-side;
   if(zone==='ring')return prep(r,'guard');
   const o=t===0?246:t===1?213:t===2?186:151;
   return at(o,y+(which==='a'?-12:10),t===3?'halfKneel':t===0?'crouch':'tuck',face,t===1?3:0);
  };
  seq=[Ff(.18,returning('a',0),returning('d',0),'','Approach apron'),
   Ff(.38,returning('a',tease?2:1),returning('d',0),'','First wrestler under bottom rope'),
   Ff(.58,returning('a',3),returning('d',1),'','Second wrestler climbs onto apron'),
   Ff(.77,returning('a',3),returning('d',2),'','Both clear bottom rope'),
   Ff(.91,prep(finishA,'halfKneel'),prep(finishD,'halfKneel'),'','Rise on canvas')];
  dur=1900;
  if(!isOutside){
   // Continue the real following in-ring move, not replace it.
   seq=seq.map(q=>({...q,t:q.t*.52}));seq.push(...old.map(q=>({...q,a:copy(q.a),d:copy(q.d),t:.52+q.t*.48})));anim.seq=[start,...seq];anim.outsideEnd=true;anim.duration=anim.desc.duration+1250;return anim;
  }
 }else if(n.family==='dive'){
  const apron=/apron_senton|cannonball/.test(id),asai=id==='dv_asai',back=id==='dv_moonsault'||asai,spec=flightSpecs[id],launch=apron||asai?213:150;
  const [flight,spin,impact,land,standing,height]=spec,poses=airSilhouettes[id]||[flight,flight,impact],peak=(/suicide/.test(id)?13:29)*height;
  const victim=D(270,depth,downPose(start.d)?'flat':'guard');
  const plant=A(launch,depth,asai?'ropeCrouch':apron?'ropeCrouch':'crouch',asai?13:apron?5:0);
  if(back)plant.face=-plant.face;
  const lift=A(mix(launch,220,.54),depth,poses[0],Math.max(8,peak*.66),spin*.19);
  const arc=A(220,depth,poses[1],peak,spin*.55);
  const extend=A(242,depth,poses[2],Math.max(8,peak*.57),spin*.82);
  if(back){lift.face=-lift.face;arc.face=-arc.face;}
  seq=[Ff(.18,A(apron||asai?213:85,depth,apron||asai?'ropeBalance':'run',asai?5:0),victim,'','Approach launch point'),
   Ff(.38,plant,victim,'',asai?'Compress rope for Asai moonsault':apron?'Plant feet on apron':'Plant for dive'),
   Ff(.47,lift,victim,'','Push off into flight'),
   Ff(.56,arc,victim,'','Clear ropes in flight'),
   Ff(.65,extend,victim,'','Extend toward ringside opponent'),
   Ff(.73,A(258,depth,impact,7,spin),D(270,depth,'fall',2),'body','Collide at ringside'),
   {...Ff(.9,A(257,depth-8,land),D(286,depth+8,'flat'),'','Floor landing'),aerialImpact:{kind:'landing',victim:'d',power:id==='dv_suicide'?.82:.94}}];
  Object.assign(finishA,seq.at(-1).a);Object.assign(finishD,seq.at(-1).d);dur=1800;
 }else if(/barricade/.test(id)){
  const spear=id==='os_barricade_spear',owner=rev?'d':'a',pusher=rev?D:A,target=rev?A:D;
  const pairAt=(t,p,q,g,stage)=>Ff(t,rev?q:p,rev?p:q,g,stage,owner);
  seq=[pairAt(.20,pusher(249,depth-8,spear?'run':'grab'),target(275,depth+4,'guard'),'','Line up at barricade'),
   pairAt(.48,pusher(270,depth-3,spear?'pin':'grab',spear?4:0),target(295,depth+5,'fall',3),spear?'body':'upper-body','Drive into barricade'),
   pairAt(.72,pusher(spear?310:272,depth,'kneel'),target(spear?331:312,depth+7,'flat'),'','Barricade impact'),
   pairAt(.89,pusher(spear?310:270,depth,spear?'sideDown':'guard'),target(spear?331:310,depth+7,'sideDown'),'','Recoil from rail')];
  Object.assign(finishA,seq.at(-1).a);Object.assign(finishD,seq.at(-1).d);dur=1800;
 }else if(id==='os_steps'){
  const y=414;
  seq=[Ff(.20,A(263,365,'grab'),D(239,382,'guard'),'upper-body','Steer toward ring steps'),Ff(.35,A(255,382,'wrist'),D(239,394,'run'),'wrist','Turn and send opponent toward steps'),Ff(.49,A(251,391,'chop'),D(225,y,'fall',4),'upper-body','Drive into steps'),Ff(.74,A(260,392,'guard'),D(235,433,'flat'),'','Impact beside steps'),Ff(.90,A(266,387,'guard'),D(235,433,'sideDown'),'','Recover beside steps')];Object.assign(finishA,seq.at(-1).a);Object.assign(finishD,seq.at(-1).d);dur=1750;
 }else if(id==='os_post'||id==='os_post_leg'){
  const y=413,leg=id.endsWith('_leg');
  seq=[Ff(.2,A(260,365,'grab'),D(239,384,'guard'),'upper-body','Position at corner post'),...(leg?[Ff(.34,A(248,393,'crouch'),D(232,405,'seated'),'','Release upper body and reach for leg')]:[]),Ff(.48,A(leg?244:polishShapes.os_post[0],leg?402:polishShapes.os_post[1],leg?'crouch':'headlock'),D(leg?220:polishShapes.os_post[2],leg?y:polishShapes.os_post[3],leg?'seated':'sell'),leg?'leg':'head','Drive against ring post'),Ff(.73,A(248,421,leg?'kneel':'guard'),D(237,430,leg?'seated':'sideDown'),leg?'leg':'','Recoil beside post')];Object.assign(finishA,seq.at(-1).a);Object.assign(finishD,seq.at(-1).d);dur=1700;
 }else if(id.startsWith('os_apron_')||id==='os_ropes_choke'){
  const y=depth,ddt=id.endsWith('ddt'),slam=id.endsWith('slam'),knee=id.endsWith('knee'),choke=id==='os_ropes_choke',apronD=loc.d==='apron';
  const target=D(apronD?213:245,y+12,knee?'prone':'crouch');
  seq=[Ff(.22,A(213,y-(slam?14:12),ddt?'headlock':slam?'crouch':choke?'headlock':'guard'),target,ddt?'front-facelock':slam?'upper-body':'','Set at apron edge'),
   ...(id==='os_apron_kick'?[Ff(.38,A(213,y-6,'kick'),D(apronD?213:242,y+9,'crouch'),'','Prepare kick at apron')]:[]),Ff(.49,knee?A(polishShapes.os_apron_knee[0],y+polishShapes.os_apron_knee[1],polishShapes.os_apron_knee[5],polishShapes.os_apron_knee[2]):A(213,y-4,ddt?'bridge':slam?'lift':choke?'headlock':id.endsWith('kick')?'kick':'elbow'),knee?D(apronD?polishShapes.os_apron_knee[3]:242,y+polishShapes.os_apron_knee[4],polishShapes.os_apron_knee[6]):D(apronD?213:242,y+9,ddt?'inverted':slam?'flat':choke?'crouch':'sell',slam?19:ddt?9:0),ddt?'front-facelock':slam?'upper-body':choke?'head':'strike','Apron contact'),
   ...(slam?[Ff(.59,A(213,y-4,'carry'),D(apronD?213:242,y+9,'flat',12),'','Release into apron landing')]:[]),Ff(.77,A(213,y-12,ddt?'kneel':'guard'),D(apronD?213:257,y+14,ddt||slam||knee?'flat':'sell'),'','Recoil at edge')];
  if(ddt){
   // Align the held head without shifting the attacker off the apron.
   const k=seq[1],p=copy(k.a);p.x-=side*2;p.y+=4;
   if(arenaZone(p)===arenaZone(k.a))k.a=p;
   seq.splice(2,0,Ff(.62,copy(k.a),{...copy(k.d),z:5},'','Release facelock into landing'));
  }
  if(loc.a==='apron')Object.assign(finishA,seq.at(-1).a);if(apronD)Object.assign(finishD,seq.at(-1).d);dur=1700;
 }else if(id==='os_floor_piledriver'||id==='os_ramp_suplex'){
  const a=loc.area==='ramp'?arenaRoot(473,88,'crouch',1):A(253,depth-6,'crouch'),d=loc.area==='ramp'?arenaRoot(492,100,'tuck',-1):D(269,depth,'tuck'),piled=id.includes('piledriver');
  const lift=prep(d,'inverted');lift.z=26;
  seq=[Ff(.2,a,d,'front-facelock','Secure floor lift'),Ff(.48,prep(a,'lift'),lift,piled?'rear-waist':'front-facelock','Raise opponent'),Ff(.67,prep(a,piled?'seated':'bridge'),prep(d,'flat'),'','Hard floor landing'),Ff(.85,prep(a,'kneel'),prep(d,'sideDown'),'','Recover on floor')];Object.assign(finishA,seq.at(-1).a);Object.assign(finishD,seq.at(-1).d);dur=1800;
 }else if(id==='os_crowd_brawl'){
  seq=[Ff(.2,A(contactPolish2.crowd[0],depth+contactPolish2.crowd[1],'grab'),D(contactPolish2.crowd[2],depth+contactPolish2.crowd[3],'guard'),'upper-body','Move towards crowd'),Ff(.5,A(320,depth,'punch'),D(345,depth+6,'sell'),'strike','Exchange beyond barrier'),Ff(.64,A(330,depth+5,'guard'),D(349,depth-4,'guard'),'','Retract and prepare return strike','d'),Ff(.78,A(330,depth+5,'sell'),D(349,depth-4,'punch'),'strike','Return strike','d')];Object.assign(finishA,seq.at(-1).a);Object.assign(finishD,seq.at(-1).d);
 }else{
  const pose=id==='os_floor_chop'?'chop':id==='os_headbutt'?'headbutt':'elbow';
  seq=[Ff(.20,prep(a0,'crouch'),d0,'','Close on floor'),Ff(.52,prep(a0,pose),prep(d0,'sell'),'strike','Ringside strike'),Ff(.80,prep(a0,'guard'),prep(d0,'sell'),'','Ringside reaction')];
 }
 // Honour the engine destination; preserve the final specific pose when
 // it is on the required surface, rather than snapping to a fixed spot.
 // Before an ordinary floor exchange, show a participant leaving the
 // ring low through the ropes. Route floor-to-floor side changes via the
 // front aisle so a wrestler cannot cut straight across the canvas.
 const approach=[];
 const regular=!blocked&&!counter&&n.family!=='dive'&&!['outside_toss','os_ropes_backdrop','floor_regroup','roll_inside','os_count_tease','apron_stand'].includes(id)&&n.zone==='outside';
 if(regular){
  const crossNeeded=(key)=>arenaZone(start[key])==='ring'&&loc[key]!=='ring';
  if(crossNeeded('a')||crossNeeded('d')){
   const p=(key,stage)=>crossNeeded(key)?at(stage===0?184:stage===1?213:248,depth+(key==='a'?-12:12),stage===2?'halfKneel':'tuck',side,stage===1?2:0):copy(start[key]);
   approach.push(Ff(.07,p('a',0),p('d',0),'','Lower beneath ropes'),Ff(.16,p('a',1),p('d',1),'','Cross apron'),Ff(.26,p('a',2),p('d',2),'','Step down to floor'));

  }
 }
 // Steps occupy the front-left apron. Move around their footprint before
 // the next setup, rather than interpolating a down pose across the floor.
 // Keep the next move's actual contact key intact.
 const previous=approach.at(-1)||start,first=seq[0];
 const floorTravel=['a','d'].some(k=>arenaZone(previous[k])==='floor'&&Math.hypot(first[k].x-previous[k].x,first[k].y-previous[k].y)>13);
 if(floorTravel&&first){
  const walkKeys=['a','d'];
  const routes={},recover={};
  for(const k of walkKeys){
   const r=previous[k],q=first[k],v=arenaWorld(q);
   recover[k]=copy(r);
   if(arenaZone(r)!=='floor'||Math.hypot(q.x-r.x,q.y-r.y)<=13){routes[k]=[];continue;}
   const dest=arenaZone(q)==='floor'?copy(q):arenaRoot(v.x<485?245:725,clamp(v.y,155,432),'guard',r.face);
   recover[k]=R(r.x,r.y,0,matPose(r)?'plantHand':'guard',r.face);
   const route=ringsideRoute(r,dest);
   // A non-floor endpoint is still reached by the original authored
   // crossing. Do not invent a shortcut through the apron.
   routes[k]=route||[];
  }
  const path=[{...Ff(0,recover.a,recover.d,'','Recover footing'),travel:false}];
  // A downed wrestler must finish standing before the first walking
  // segment; otherwise gait eligibility rejects that entire segment.
  if(walkKeys.some(k=>routes[k].length&&matPose(previous[k]))){
   const ready=k=>routes[k].length?R(recover[k].x,recover[k].y,0,'guard',recover[k].face):copy(recover[k]);
   path.push(Ff(0,ready('a'),ready('d'),'','Stand before walking'));
  }
  const length=Math.max(...walkKeys.map(k=>routes[k].length));
  for(let i=0;i<length;i++){
   const prev=path.at(-1),p={};
   for(const k of walkKeys){
    const q=routes[k][i];if(!q){p[k]=copy(prev[k]);continue;}
    const dx=q.x-prev[k].x,dy=q.y-prev[k].y,face=Math.abs(dx)>Math.abs(dy)*.3?Math.sign(dx):prev[k].face;
    p[k]=R(q.x,q.y,0,'guard',face);
   }
   path.push({...Ff(0,p.a,p.d,'','Ringside footwork'),travel:true});
  }
  // Add real time in proportion to the distance travelled, including a
  // recovery beat for the wrestler who was knocked down by the steps.
  let time=0,prev=previous;
  const timed=path.map((q,i)=>{const distance=Math.max(...walkKeys.map(k=>Math.hypot(q[k].x-prev[k].x,q[k].y-prev[k].y)));time+=i===0?280:q.stage==='Stand before walking'?230:Math.max(140,distance/.10);prev=q;return {...q,ms:time};});
  const oldLead=approach.length?650:0,total=dur+oldLead+time;
  seq=[...approach.map(q=>({...q,t:q.t/(approach.at(-1).t||1)*oldLead/total})),...timed.map(q=>({...q,t:(oldLead+q.ms)/total})),...seq.map(q=>({...q,t:(oldLead+time+q.t*dur)/total}))];dur=total;
 }else if(approach.length){const end=approach.at(-1).t;seq=[...approach,...seq.map(q=>({...q,t:end+q.t*(1-end)}))];dur+=650;}
 const last=seq.at(-1);
 for(const [key,sideKey,target] of [['a',lead,finishA],['d',other,finishD]]){
  const q=last[key],zone=loc[key];
  if(arenaZone(q)===zone&&!(counter&&ringsideFailureSpecs[moveId]))Object.assign(target,copy(q));
  else if(arenaZone(target)!==zone)Object.assign(target,rigAt(zone,key==='a'?0:1));
  if((event?.down===sideKey||(!event&&n.down===(rev?(key==='a'?'d':'a'):key)))&&!(diveFailureSpecs[moveId]&&rev&&matPose(target))){
   // Preserve the fitted diagonal floor silhouette through the destination
   // keyframe; resetting rotation here would put the body back on the apron.
   if(!((id==='outside_toss'||id==='os_ropes_backdrop')&&key==='d'&&matPose(target)))Object.assign(target,endPose(target,'flat'));
  }
 }
 seq.push(Ff(1,finishA,finishD,phys?.grip||'','Actual destination',rev?'d':'a'));
 anim.seq=[start,...seq];anim.duration=dur;anim.outsideEnd=true;
 // The final event-aware rebuild used to discard the handover stretch.
 // Reapply it to the actual opening path, before impact cues are built.
 if(anim.liveHandover)stretchHandover(anim);
 return anim;
}
// The drawn ropes are at z=5,13,21 above the same projected canvas.
 // Pick the actual rope or corner, then keep the support point there
 // throughout balance and loading. z denotes sole/body clearance.
function perchPose(site,pose='ropeBalance',second=false,z=site.spring?13:21){
 const x=485+site.side*(205-(second?19:4)),y=site.y+(site.spring?0:(site.y>282?-1:1)*(second?19:5));
 return arenaRoot(x,y,pose,-site.side,z);
}
function topSite(a,d,spring=false){
 const p=arenaWorld(a),q=arenaWorld(d),high=a.z>=9? p : d.z>=9?q:p;
 const side=high.x<485?-1:1;
 return {side,y:spring?clamp(high.y,205,360):high.y>282?413:151,spring};
}
// MA8: technique-specific silhouettes along the existing flight path.
// Rotations are expressed relative to the authored take-off direction;
// the collision, support, and final physical destination keys are fixed.
const airSilhouettes={
 ar_headbutt:['spread','headbutt','headbutt'],
 ar_frog:['spread','frogFold','frogExtend'],
 ar_moonsault:['spread','tuck','frogExtend'],
 ar_senton:['seated','tuck','flat'],
 ar_knee:['run','knee','knee'],
 ar_clothesline:['spread','lariatArm','chop'],
 ar_axe:['overhead','overhead','grab'],
 ar_fist:['spread','punch','punch'],
 ar_legdrop:['tuck','seated','seated'],
 ar_shooting_star:['spread','tuck','pin'],
 ar_swanton:['spread','tuck','flat'],
 ar_corkscrew:['tuck','tuck','pin'],
 ar_450:['spread','tuck','pin'],
 ar_stomp:['tuck','kneel','bootPlant'],
 ar_elbow_point:['spread','elbow','elbow'],
 ar_missile_low:['tuck','doublekick','doublekick'],
 ar_splash:['spread','spread','flat'],
 ar_cross_arm:['spread','flat','pin'],
 sb_dropkick:['tuck','doublekick','doublekick'],
 sb_moonsault:['spread','tuck','frogExtend'],
 sb_elbow:['spread','elbow','elbow'],
 sb_cutter:['spread','headlock','fall'],
 sb_arm_drag:['spread','wrist','kneel'],
 sb_clothesline:['spread','lariatArm','chop'],
 dv_suicide:['spread','flat','pin'],
 dv_plancha:['spread','flat','flat'],
 dv_tope_con_hilo:['spread','tuck','flat'],
 dv_moonsault:['spread','tuck','flat'],
 dv_apron_senton:['seated','tuck','flat'],
 dv_cannonball:['tuck','tuck','seated'],
 dv_crossbody:['spread','flat','pin'],
 dv_asai:['spread','tuck','flat'],
 dv_somersault:['spread','tuck','pin']
};
function aerialFlightDetail(id,seq,launchLabel,peakLabel,descentLabel){
 const poses=airSilhouettes[id];if(!poses)return seq;
 const indices=[launchLabel,peakLabel,descentLabel].map(label=>seq.findIndex(k=>k.stage===label));
 // Only free flight keys may be adjusted. Keep impact, rope support and
 // held opponent poses intact; a blocked attempt never enters this path.
 for(let i=0;i<indices.length;i++){
  const index=indices[i],k=seq[index];
  if(!k||k.contact||k.aerialImpact||k.a.z<5)continue;
  seq[index]={...k,a:{...copy(k.a),angles:P[poses[i]].slice()}};
 }
 const i=indices[1],peak=seq[i],end=seq[indices[2]];
 if(!peak||!end||end.t-peak.t<.09||peak.a.z<12||peak.contact||end.contact)return seq;
 // Open out of the tuck before a rotating dive finishes its turn. The
 // extra key follows the same arc and never introduces another landing.
 const spin=flightSpecs[id]?.[1]||0;
 if(id==='ar_frog'){
   // Keep the compact fold at the apex, then visibly extend into the splash.
   const u=.52,a=interp(peak.a,end.a,u);
   a.angles=P.frogExtend.slice();
   seq.splice(i+1,0,{...peak,t:mix(peak.t,end.t,u),a,d:interp(peak.d,end.d,u),stage:'Extend from frog fold into splash'});
  }else if(Math.abs(spin)>=160){
   // A moonsault opens earlier; a 450 holds its tuck longer.
   const u=id==='ar_moonsault'?.39:id==='ar_450'?.76:.58,at=mix(peak.t,end.t,u),a=interp(peak.a,end.a,u);
   a.angles=P[poses[2]].slice();a.z=mix(peak.a.z,end.a.z,u);
   const stage='Open out of rotation before descent';
   seq.splice(i+1,0,{...peak,t:at,a,d:interp(peak.d,end.d,u),stage});
  }
  return seq;
}
function topChoreo(anim,event=null,lead=anim.lead){
 const n=anim.to;if(!n||anim.officiating)return anim;
 const id=n.id,orig=A[n.counterOf||n.blockOf]||n,source=anim.seq[0],a=source.a,d=source.d;
 const superMove=orig.family==='superplex',spring=orig.family==='springboard'||/springboard/.test(id),flight=orig.family==='aerial'||orig.family==='springboard'||['aerial_attack','aerial_counter','springboard_strike','springboard_evaded','missile_dropkick','high_crossbody','lc_rope_walk','lc_handspring'].includes(id);
 const climb=['top_climb','top_follow','springboard_rise'].includes(id),abort=['top_rope_hesitation','springboard_feint'].includes(id),miss=n.reverse||['aerial_counter','springboard_evaded'].includes(id),blocked=!!n.blockOf;
 if(!(climb||abort||flight||superMove))return anim;
 const old=anim.topSource||anim.seq.slice(1);anim.topSource=old;
 const site=topSite(a,d,spring),face=-site.side,other=lead==='w'?'f':'w';
 // Preserve which corner the source is actually on. Front and rear
 // turnbuckle supports extend inwards from their drawn posts.
 const perch=(pose,second=false,z=site.spring?13:21)=>perchPose(site,pose,second,z);
 const mat=(r,pose='guard')=>{const p=arenaWorld(r);return arenaRoot(clamp(p.x,300,670),clamp(p.y,178,390),pose,r.face);};
 const base=perch('ropeBalance'),base2=perch('ropeBrace',true);
 const px=arenaWorld(base),approach=(pose='guard',offset=30)=>arenaRoot(px.x+face*offset,clamp(px.y+(site.y<282?22:-22),170,394),pose,face);
 const target=arenaZone(d)==='ring'&&d.z<5?mat(d,'flat'):arenaRoot(485+site.side*28,280,'flat',-face);
 // Allow space for a dive when the recipient is too close to the post.
 if(Math.hypot(target.x-base.x,target.y-base.y)<33){target.x=base.x+face*53;target.y=clamp(base.y+(site.y<282?29:-29),-44,37);}
 const Ff=(t,a,d,c,label,owner='a',impact=null)=>({...F(t,a,d,c,label),owner,...(impact?{aerialImpact:impact}:{})});
 const at=(r,pose,z=0,rot=0)=>R(r.x,r.y,z,pose,r.face,rot);
 const pointBetween=(p,q,t,pose,z,rot=0,facing=face)=>R(mix(p.x,q.x,t),mix(p.y,q.y,t),z,pose,facing,rot);
 let seq=[],duration=1800;
 const failure=aerialFailure(n);
 if(id==='missile_dropkick'){
  const [fly,spin,hit,land,standing,height]=flightSpecs.sb_dropkick,recipient=at(target,downPose(d)?'plantHand':'halfKneel'),landing=R(target.x-face*11,target.y-3,0,land,face);
  const jump=(t,pose,z,rot=0)=>pointBetween(base,landing,t,pose,z,rot,face),peak=40*height;
  seq=[Ff(.14,perch('ropeBalance'),recipient,'','Balance on top rope for missile dropkick'),Ff(.29,perch('ropeCrouch'),at(target,'guard'),'','Load both legs'),
   Ff(.43,jump(.24,fly,peak*.82,spin*.22),at(target,'guard'),'','Leap forward'),Ff(.59,jump(.59,'tuck',peak,spin*.62),at(target,'guard'),'','Chamber both boots midair'),
   Ff(.73,jump(.88,hit,10,spin),at(target,'sell'),'strike','Extend both boots'),Ff(.84,landing,at(target,'flat'),'','Missile dropkick landing','a',{kind:'landing',victim:'d',power:.94}),Ff(1,at(landing,'sideDown'),at(target,'flat'),'','Recover from dropkick')];duration=1950;
 }else if(id==='lc_rope_walk'){
  const v=at(target,'guard'),land=R(target.x-face*5,target.y-3,0,'pin',face),walk=copy(base),walk2=copy(base);
  const world=arenaWorld(base),toward=site.y<282?1:-1;Object.assign(walk,arenaRoot(world.x,clamp(world.y+toward*36,172,390),'ropeBalance',face,21));Object.assign(walk2,arenaRoot(world.x,clamp(world.y+toward*74,172,390),'ropeBalance',face,21));
  seq=[Ff(.14,perch('climbStep',false,5),v,'','Climb to lower rope'),Ff(.29,perch('climbPull',false,13),v,'','Climb to top rope'),Ff(.42,base,v,'','Balance on top strand'),Ff(.54,walk,v,'','Walk along top strand'),Ff(.64,walk2,v,'','Plant for crossbody'),Ff(.76,pointBetween(walk2,land,.56,'spread',30,25),v,'','Launch crossbody'),Ff(.89,land,at(target,'flat'),'','Rope-walk crossbody landing','a',{kind:'landing',victim:'d',power:.55}),Ff(1,land,at(target,'flat'),'','Recover on canvas')];duration=2450;
 }else if(id==='lc_handspring'){
  const v=at(target,'guard'),land=R(target.x-face*10,target.y-2,0,'guard',face),brace=approach('plantHand',13),invert=copy(brace);invert.angles=P.inverted.slice();invert.z=8;invert.rot=20*face;
  const hit=R(target.x-face*8,target.y-2,0,'elbow',face);
  seq=[Ff(.14,approach('run',64),v,'','Run towards ropes'),Ff(.32,brace,v,'','Plant hands beside rope'),Ff(.46,invert,v,'','Handspring onto rope'),Ff(.59,pointBetween(brace,land,.45,'tuck',12,45*face),v,'','Spring backwards'),Ff(.73,hit,at(target,'sell'),'strike','Back elbow connects'),Ff(.87,land,at(target,'flat'),'','Opponent lands','a',{kind:'landing',victim:'d',power:.55}),Ff(1,land,at(target,'flat'),'','Return to stance')];duration=1900;
 }else if(id==='springboard_rise'){
  const v=at(target,'flat'),v0=downPose(d)?v:at(target,'sell');
   seq=[Ff(.14,R(target.x-face*15,target.y-2,0,downPose(d)?'guard':'chop',face),v0,downPose(d)?'':'strike',downPose(d)?'Leave opponent grounded':'Send opponent down'),
    Ff(.30,approach('ropeBrace',12),v,'','Grip side rope'),
    Ff(.49,perch('climbStep',false,5),v,'','Step onto bottom strand'),
    Ff(.68,perch('climbPull',false,13),v,'','Transfer weight onto middle strand'),
    Ff(.86,perch('ropeCrouch',false,13),v,'','Compress middle rope'),
    Ff(1,perch('ropeBalance',false,13),v,'','Ready for springboard')];duration=2050;
 }else if(id==='springboard_feint'){
  const v=at(target,'guard'),step=perch('climbStep',false,5);
   const drawn=R(clamp(target.x-face*14,-95,95),clamp(target.y+6,-56,39),0,'guard',-face);
   seq=[Ff(.18,perch('ropeBrace',false,13),v,'','Touch middle rope and threaten launch'),
    Ff(.36,perch('ropeCrouch',false,13),drawn,'','Draw opponent towards springboard'),
    Ff(.54,step,drawn,'','Withdraw without leaving the rope'),
    Ff(.78,approach('halfKneel',23),drawn,'','Step back down'),Ff(1,approach('guard',34),drawn,'','Feint complete; no attack')];duration=1550;
 }else if(id==='top_rope_hesitation'){
  const v=at(target,'sideDown'),clear=R(clamp(target.x-face*24,-96,96),clamp(target.y+(target.y>0?-23:23),-56,39),0,'guard',-face);
   seq=[Ff(.14,perch('ropeBalance'),v,'','Balance on top rope'),
    Ff(.30,perch('ropeCrouch'),at(clear,'sideDown'),'','Hesitate as target rolls away'),
    Ff(.48,perch('ropeBrace'),at(clear,'plantHand'),'','Abandon launch'),
    Ff(.65,perch('climbPull',false,13),at(clear,'halfKneel'),'','Step down to middle rope'),
    Ff(.82,perch('climbStep',false,5),clear,'','Step down to lower rope'),Ff(1,approach('guard',34),clear,'','Both on canvas')];duration=1850;
 }else if(id==='aerial_attack'){
  const victim=at(target,'flat'),land=R(target.x-face*5,target.y-3,0,'elbow',face);
   seq=[Ff(.14,perch('celebrate'),victim,'','Raise elbow from top rope'),
    Ff(.30,perch('ropeCrouch'),victim,'','Load legs'),
    Ff(.46,pointBetween(base,land,.30,'elbow',37,15),victim,'','Leap elbow first'),
    Ff(.64,pointBetween(base,land,.70,'elbow',26,28),victim,'','Lead with bent elbow'),
    Ff(.76,pointBetween(base,land,.91,'elbow',8,18),victim,'','Descend towards chest'),
    Ff(.86,land,victim,'','Diving elbow landing','a',{kind:'landing',victim:'d',power:.94}),
    Ff(1,at(land,'sideDown'),victim,'','Roll off after elbow')];duration=1900;
 }else if(id==='aerial_counter'){
  const v=at(target,'flat'),dy=target.y>0?-28:28,clear=R(clamp(target.x-face*25,-95,95),clamp(target.y+dy,-56,39),0,'sideDown',-face);
   const land=R(target.x-face*5,target.y-3,0,'sideDown',face,18*face);
   seq=[Ff(.14,perch('celebrate'),v,'','Prepare diving elbow'),
    Ff(.30,perch('ropeCrouch'),v,'','Load legs'),
    Ff(.45,pointBetween(base,land,.27,'elbow',36,15),clear,'','Defender begins rolling away'),
    Ff(.64,pointBetween(base,land,.69,'elbow',24,25),clear,'','Elbow dive misses target'),
    Ff(.85,land,at(clear,'halfKneel'),'','Elbow crashes onto empty canvas','d',{kind:'landing',victim:'a',power:.86}),
    Ff(1,at(land,'ribGuard'),at(clear,'guard'),'','Defender regains control','d')];duration=1900;
 }else if(id==='springboard_strike'){
  const victim=at(target,'halfKneel'),land=R(target.x-face*6,target.y-3,0,'pin',face);
   seq=[Ff(.15,perch('ropeBalance'),victim,'','Balance on middle rope'),
    Ff(.30,perch('ropeCrouch'),victim,'','Compress rope for crossbody'),
    Ff(.46,pointBetween(base,land,.31,'spread',30,18),at(target,'guard'),'','Spring forward'),
    Ff(.64,pointBetween(base,land,.68,'flat',24,0),at(target,'guard'),'','Extend across opponent'),
    Ff(.77,pointBetween(base,land,.91,'pin',8,0),at(target,'fall'),'','Crossbody carries opponent down'),
    Ff(.86,land,at(target,'flat'),'','Crossbody landing','a',{kind:'landing',victim:'d',power:.94}),
    Ff(1,land,at(target,'flat'),'','Both grounded after crossbody')];duration=1750;
 }else if(id==='springboard_evaded'){
  const v=at(target,'halfKneel'),dy=target.y>0?-30:30,clear=R(clamp(target.x-face*28,-96,96),clamp(target.y+dy,-56,39),0,'guard',-face);
   const land=R(target.x-face*6,target.y-3,0,'prone',face,-12*face);
   seq=[Ff(.15,perch('ropeBalance'),v,'','Balance for springboard crossbody'),
    Ff(.30,perch('ropeCrouch'),v,'','Compress middle rope'),
    Ff(.46,pointBetween(base,land,.31,'spread',30,18),clear,'','Defender sidesteps launch'),
    Ff(.64,pointBetween(base,land,.68,'flat',24,0),clear,'','Crossbody misses'),
    Ff(.85,land,clear,'','Attacker lands chest first','d',{kind:'landing',victim:'a',power:.86}),
    Ff(1,at(land,'prone'),clear,'','Defender takes control','d')];duration=1750;
 }else if(id==='high_crossbody'){
  const v=at(target,'halfKneel'),land=R(target.x-face*6,target.y-3,0,'pin',face);
   seq=[Ff(.14,perch('ropeBalance'),v,'','Balance on top rope'),
    Ff(.29,perch('ropeCrouch'),v,'','Load legs for high crossbody'),
    Ff(.44,pointBetween(base,land,.24,'spread',43,20),at(target,'guard'),'','Launch high above canvas'),
    Ff(.61,pointBetween(base,land,.59,'flat',40,0),at(target,'guard'),'','Extend body horizontally'),
    Ff(.75,pointBetween(base,land,.87,'pin',12,0),at(target,'fall'),'','Carry opponent to canvas'),
    Ff(.86,land,at(target,'flat'),'','High crossbody landing','a',{kind:'landing',victim:'d',power:.94}),
    Ff(1,land,at(target,'flat'),'','Recover on canvas')];duration=2050;
 }else if(failure&&blocked){
  const [ready]=failure,spec=flightSpecs[orig.id],back=spec[1]<-100;
  // Preserve the intended move's upper-body preparation, but keep the
  // supported legs and upright torso of the rope crouch.
  const checked=perch('ropeCrouch');checked.face=back?-face:face;
  checked.angles[0]=clamp(P[ready][0],-15,25);
  for(let i=1;i<=4;i++)checked.angles[i]=P[ready][i];
  const clear=R(clamp(target.x-face*22,-95,95),clamp(target.y+18,-58,43),0,'guard',-face);
  const v0=downPose(d)?at(target,'sideDown'):at(target,'guard');
  const v1=downPose(d)?at(clear,'plantHand'):at(clear,'guard');
  const step=perch('climbStep',false,5);
  seq=[Ff(.16,checked,v0,'','Prepare '+(orig.name||orig.id)),
   Ff(.36,perch('ropeBrace'),v1,'','Opponent moves clear; abandon launch'),
   Ff(.57,site.spring?step:perch('climbPull',false,13),at(clear,'halfKneel'),'',
    site.spring?'Lower from springboard':'Step down to middle rope'),
   Ff(.79,site.spring?approach('halfKneel',23):step,clear,'','Step off rope'),
   Ff(1,approach('guard',34),clear,'','Both standing; no attack')];duration=site.spring?1550:1750;
 }else if(failure&&miss){
  const [,crashPose,tilt,sell,power]=failure,[fly,spin,hit,land,standing,height]=flightSpecs[orig.id],back=spin<-100;
  const load=perch('ropeCrouch');load.face=back?-face:face;
  const recipient=standing?at(target,'guard'):at(target,'flat');
  const dy=target.y>0?-30:30;
  const evade=R(clamp(target.x-face*28,-96,96),clamp(target.y+dy,-56,39),0,standing?'guard':'sideDown',-face);
  const crash=R(target.x-face*(standing?11:5),target.y-3,0,crashPose,face,tilt*face);
  const recover=R(crash.x,crash.y,0,sell,face,tilt*face*.35);
  const endD=at(evade,standing?'guard':'halfKneel');
  const jump=(t,pose,z,rot=0)=>pointBetween(base,crash,t,pose,z,rot,back?-face:face);
  const peak=(site.spring?29:40)*height;
  seq=[Ff(.14,perch('ropeBalance'),recipient,'','Balance before '+(orig.name||orig.id)),
   Ff(.29,load,recipient,'',site.spring?'Load springboard':'Bend knees for take-off'),
   Ff(.43,jump(.24,fly,peak*.82,spin*.22),standing?at(evade,'run'):at(evade,'sideDown'),'','Launch; defender moves'),
   Ff(.59,jump(.59,orig.id==='ar_frog'?'frogFold':fly,peak,spin*.62),evade,'','Missed flight trajectory'),
   Ff(.73,jump(.88,hit,standing?10:6,spin),evade,'','Target is clear'),
   Ff(.84,crash,endD,'','Attacker crashes onto empty canvas','d',{kind:'landing',victim:'a',power}),
   Ff(1,recover,endD,'','Attacker sells missed landing','d')];
  aerialFlightDetail(orig.id,seq,'Launch; defender moves','Missed flight trajectory','Target is clear');duration=1900;
 }else if(id==='top_follow'){
  // The opponent climbs first; follow their ascent with staggered footing.
  // If already perched, do not bring them back down to repeat the climb.
  const v=perch('ropeBrace',true),high=d.z>=17,lower=d.z>=9;
  const first=high?v:lower?perch('climbPull',true,13):approach('ropeBrace',7);
  const mid=high?v:lower?v:perch('climbStep',true,5);
  const next=high||lower?v:perch('climbPull',true,13);
  seq=[Ff(.12,approach('run',47),first,'','Follow opponent into occupied corner'),Ff(.28,approach('ropeBrace',20),mid,'','Reach for ropes behind opponent'),Ff(.43,perch('climbStep',false,5),next,'','Follow onto bottom rope'),Ff(.60,perch('climbPull',false,13),v,'','Climb as opponent braces above'),Ff(.76,perch('ropeCrouch'),v,'','Plant feet beside opponent'),Ff(.90,perch('ropeBrace'),v,'upper-body','Reach toward perched opponent'),Ff(1,perch('ropeBrace'),v,'','Both balanced on turnbuckles')];duration=2300;
 }else if(climb){
  const follow=false,v=at(target,'flat');
  const v0=follow?approach('sell',7):downPose(d)?at(target,'flat'):at(target,'sell'),v1=follow?perch('climbStep',true,5):v,v2=follow?perch('climbPull',true,13):v;
  seq=[Ff(.15,follow?approach('grab',32):R(target.x-face*15,target.y-2,0,downPose(d)?'guard':'chop',face),v0,follow||downPose(d)?'':'strike',follow?'Approach occupied turnbuckle':downPose(d)?'Leave opponent grounded':'Knock opponent down'),
   Ff(.32,approach('ropeBrace',12),v1,'','Grip ropes at corner'),
   Ff(.48,perch('climbStep',false,5),v2,'','Step on bottom rope'),
   Ff(.65,perch('climbPull',false,13),v,'','Pull up to middle rope'),
   Ff(.83,perch('ropeCrouch'),v,'','Plant boots and balance'),
   Ff(1,perch('ropeBalance'),v,'','Set launch position')];duration=2200;
  if(spring){seq[0].stage='Send opponent down';seq[3].stage='Plant on middle rope';seq[4].stage='Compress rope for springboard';}
 }else if(superMove&&blocked&&superFailureSpecs[orig.id]){
  const [load,,,,grip]=superSpecs[orig.id];
  const checked=perch('ropeCrouch'),brace=perch('ropeBrace',true);
  for(let i=1;i<=4;i++)checked.angles[i]=P[load][i];
  // Both competitors descend after the contested attempt; the engine
  // records standing, rather than a successful avalanche throw.
  const standA=approach('guard',34),standD=approach('guard',60);
  seq=[Ff(.17,checked,brace,'','Prepare '+orig.name),
   Ff(.38,perch('ropeBrace'),brace,'','Defender hooks rope and refuses lift'),
   Ff(.60,perch('climbPull',false,13),perch('climbStep',true,5),'','Release contested hold'),
   Ff(.79,perch('climbStep',false,5),standD,'','Both climb down'),
   Ff(1,standA,standD,'','No throw; both standing')];duration=1750;
 }else if(abort||blocked){
  const opponentOnTop=superMove,standD=opponentOnTop?approach('guard',51):at(target,'guard');
  seq=[Ff(.17,perch('ropeCrouch'),opponentOnTop?perch('ropeBrace',true):at(target,'sideDown'),'','Check the launch'),
   Ff(.38,perch('ropeBrace'),opponentOnTop?perch('ropeBrace',true):at(target,'halfKneel'),'','Opponent moves clear; no attack'),
   Ff(.62,perch('climbPull',false,13),opponentOnTop?perch('climbStep',true,5):standD,'','Step down to middle rope'),
   Ff(.79,perch('climbStep',false,5),standD,'','Step off lower rope'),
   Ff(1,approach('guard',34),standD,'','Back on canvas')];duration=1750;
 }else if(superMove){
  const [load,flip,land,spin,grip]=superSpecs[orig.id],p=perch('grab'),q=perch('ropeBrace',true);
  if(grip==='leg'&&['sp_hurricanrana','sp_powerbomb'].includes(orig.id)){const v=contactPolish2.leg;q.angles[0]=v[0];for(let i=0;i<4;i++)q.angles[i+5]=v[i+1];}
  const landing=arenaRoot(485+site.side*34,site.y<282?253:320,'flat',face),landingD=R(landing.x+face*16,landing.y+5,0,'flat',-face);
  if(miss){
   const [crashPose,tilt,sell,power]=superFailureSpecs[orig.id],guard=approach('guard',28),crash=at(landing,crashPose,0,tilt*face);
   const recover=at(landing,sell,0,tilt*face*.35);
   // Maintain the same contested grip and counter contact geometry while
   // distinguishing the attempted load and the attacker's fall.
   const loadPose=perch('ropeCrouch');for(let i=1;i<=4;i++)loadPose.angles[i]=P[load][i];
   seq=[Ff(.12,loadPose,q,'','Prepare '+orig.name),
    Ff(.18,p,q,grip,'Contest grip on top rope'),
    ...(['sp_hurricanrana','sp_powerbomb'].includes(orig.id)?[Ff(.26,perch('ropeCrouch'),perch('ropeBrace',true),'','Defender loosens leg grip','d')]:[]),
    {...Ff(.38,perch('sell'),perch('punch',true),'strike','Opponent punches free','d'),contactClip:'escape'},
    Ff(.57,pointBetween(p,landing,.48,flip==='inverted'?'tuck':'fall',29,clamp(spin*.28+75,-90,130)),perch('ropeBrace',true),'','Attacker falls from turnbuckle','d'),
    Ff(.76,crash,perch('climbStep',true,5),'','Attacker crashes on canvas','d',{kind:'landing',victim:'a',power}),
    Ff(1,recover,guard,'','Defender regains control','d')];duration=1900;
  }else{
   // Delay the lifted wrestler's inward travel until the lifter leaves
   // the turnbuckle. Keep the pair together without shifting the planted
   // wrestler off the corner or extending the global contact solver.
   const [loadTravel,loadHeight,flightTravel,flightHeight]=({sp_avalanche_german:[.18,32,.50,32],sp_hurricanrana:[.14,35,.55,35],sp_powerbomb:[.06,35,.55,38],sp_spider:[.18,29,.55,38],sp_super_ddt:[.14,26,.55,32],sp_super_arm_drag:[.22,35,.50,38]})[id]||[.25,35,.55,38];
   const lift=pointBetween(q,landingD,loadTravel,flip,loadHeight,spin*.3,-face),mid=pointBetween(p,landing,.42,load,30,spin*.38);
   const loaded=perch(load);if(id==='sp_superplex'){const v=contactPolish2.super;loaded.angles[0]=v[0];lift.x+=face*v[1];lift.y+=v[2];}if(id==='sp_super_arm_drag'){const v=contactPolish2.arm;loaded.angles[0]=v[0];lift.x+=face*v[1];lift.y+=v[2];}
   seq=[Ff(.16,p,q,grip,'Secure grip on turnbuckle'),
    Ff(.34,loaded,lift,grip,'Load elevated opponent'),
    Ff(.55,mid,pointBetween(q,landingD,flightTravel,flip,flightHeight,spin*.7,-face),grip,'Both leave turnbuckle'),
    Ff(.71,pointBetween(p,landing,.83,land,13,spin*.85),pointBetween(q,landingD,.88,'fall',15,spin,-face),'','Rotate towards mat'),
    Ff(.84,at(landing,land),landingD,'','Avalanche landing','a',{kind:'landing',victim:'d',power:.98}),
    Ff(1,at(landing,land),landingD,'','Both recover on mat')];duration=2200;
  }
 }else{
  const aliases={aerial_attack:'ar_elbow_point',aerial_counter:'ar_frog',springboard_strike:'ar_cross_arm',springboard_evaded:'sb_moonsault',missile_dropkick:'sb_dropkick',high_crossbody:'ar_cross_arm'};
  const spec=flightSpecs[orig.id]||flightSpecs[aliases[id]]||flightSpecs.ar_frog;
  const [fly,spin,hit,land,standing,height]=spec,backflip=spin< -100;
  const recipient=standing&&!miss?at(target,downPose(d)?'plantHand':'halfKneel'):at(target,'flat');
  const evade=R(clamp(target.x-face*28,-96,96),clamp(target.y+22,-58,43),0,'sideDown',-face);
  const endD=miss?at(evade,'halfKneel'):at(target,'flat');
  const landing=R(target.x-face*(standing?11:5),target.y-3,0,miss?'flat':land,face);
  const jump=(t,pose,z,rot=0)=>pointBetween(base,landing,t,pose,z,rot,backflip?-face:face);
  const heightPeak=(site.spring?29:40)*height,load=perch('ropeCrouch');
  if(backflip)load.face=-face;
  const contact=standing&&!miss&&/dropkick|missile|clothesline|axe|elbow/.test(orig.id)?'strike':'';
  seq=[Ff(.14,perch(orig.id==='ar_elbow_point'?'celebrate':'ropeBalance'),recipient,'','Balance before launch'),
   Ff(.29,load,miss?at(target,'sideDown'):standing?at(target,'guard'):recipient,'',site.spring?'Load springboard':'Bend knees for take-off'),
   Ff(.43,jump(.24,fly,heightPeak*.82,spin*.22),miss?evade:standing?at(target,'guard'):recipient,'','Launch'),
   Ff(.59,jump(.59,orig.id==='ar_frog'?'frogFold':fly,heightPeak,spin*.62),miss?evade:standing?at(target,'guard'):recipient,'','Airborne rotation'),
   Ff(.73,jump(.88,orig.id==='ar_frog'?'frogExtend':hit,standing&&!miss?10:6,spin),miss?evade:standing?at(target,'sell'):recipient,miss?'':contact,miss?'Opponent rolls clear':'Approach impact'),
   Ff(.84,landing,endD,'',miss?'Missed dive — attacker lands alone':'Aerial landing',miss?'d':'a',{kind:'landing',victim:miss?'a':'d',power:miss?.86:.94}),
   Ff(1,landing,endD,'',miss?'Defender recovers':'Hold landing pose',miss?'d':'a')];
  aerialFlightDetail(orig.id,seq,'Launch','Airborne rotation',miss?'Opponent rolls clear':'Approach impact');duration=1900;
 }
 // Authoritative physical locations win over preview defaults. In
 // particular a reversal changes the downed side, not who attempted it.
 const end=seq.at(-1),loc=event?.physical?.locations;
 if(loc){
  for(const [key,sideKey] of [['a',lead],['d',other]]){
   if(loc[sideKey]==='top'&&end[key].z<9)end[key]=perch('ropeBalance',key==='d');
   else if(loc[sideKey]==='ring'&&end[key].z>2)end[key]=mat(end[key],event.down===sideKey?'flat':'guard');
   if(loc[sideKey]==='ring'&&event.down===sideKey&&!matPose(end[key]))end[key]=mat(end[key],'flat');
  }
 }
 anim.seq=[source,...seq];anim.duration=duration;anim.topEnd=true;return anim;
}
// Match only explicitly authored support beats. Do not manufacture a
// handhold during an impact, flight, opponent grip or unrelated climb.
function environmentSupportKey(anim,key){
 if(!key||key.contact||anim.officiating)return null;
 const stage=key.stage||'',id=anim.to?.id||'';
 if(/balcony|gallery|ladder|cage|wall bars/i.test(stage))return null;
 if(/hands on apron|brace hands on apron|lean on apron|step up while opponent braces/i.test(stage))return {kind:'apron',sides:/lean on apron/i.test(stage)?['a']:['a','d']};
 if(/defender rises with rope support|release hold and show hands/i.test(stage)&&id==='rope_break')return {kind:'rope',level:5,sides:['d']};
 if(/grip (?:(?:side|top) )?rope|grip ropes|reach for ropes|touch middle rope|climb (?:to|as)|step (?:on|onto|down to) (?:the )?(?:bottom|lower|middle|top) (?:rope|strand)|pull up to middle rope|transfer weight onto middle strand|hooks rope and refuses lift/i.test(stage)){
  const level=/middle/i.test(stage)?13:/top rope|top strand/i.test(stage)?21:/bottom|lower/i.test(stage)?5:null;
  return {kind:'rope',level,sides:anim.topEnd&&/follow|opponent|both/i.test(stage)?['a','d']:['a']};
 }
 return null;
}
function environmentSupportAt(anim,a,b,p){
 const x=environmentSupportKey(anim,a),y=environmentSupportKey(anim,b);
 if(!x&&!y)return null;
 const same=x&&y&&x.kind===y.kind&&x.level===y.level&&x.sides.join()===y.sides.join();
 if(same)return {...x,weight:1};
 const chosen=p<.5?x:y;
 return chosen?{...chosen,weight:ease(Math.abs(2*p-1))}:null;
}
// The same projected boundaries as the actual scene painter. Select the
// closest point on the relevant surface, not the actor's root position.
function environmentSegments(kind,level){
 const z=kind==='apron'?0:level;
 return [
  ['left',point(280,151,z),point(280,413,z)],
  ['right',point(690,151,z),point(690,413,z)],
  ['back',point(280,151,z),point(690,151,z)],
  ['front',point(280,413,z),point(690,413,z)]
 ];
}
function surfaceProjection(p,segment){
 const [key,a,b]=segment,dx=b[0]-a[0],dy=b[1]-a[1];
 const focus=clamp(((p.x-a[0])*dx+(p.y-a[1])*dy)/Math.max(.001,dx*dx+dy*dy));
 const target=V(a[0]+dx*focus,a[1]+dy*focus);
 return {key,focus,target,distance:Math.hypot(p.x-target.x,p.y-target.y)};
}
function applyEnvironmentSupport(f,a,d){
 const support=f.environmentSupport;if(!support||support.weight<=0||f.contact)return null;
 let best=null;
 for(const side of support.sides){
  const sk=side==='a'?a:d,r=sk.r,w=arenaWorld(r);
  const near=Math.min(Math.abs(w.x-280),Math.abs(w.x-690),Math.abs(w.y-151),Math.abs(w.y-413));
  if(near>46||r.z>21.5||Math.abs(r.rot)>28||support.kind==='apron'&&r.z>5)continue;
  if(matPose(r)&&!(support.kind==='rope'&&support.level===5))continue;
  const level=support.kind==='apron'?0:support.level??(r.z>=9?21:r.z>=4?13:21);
  const levels=support.kind==='apron'?[0]:support.level===5?[5]:[level,...[21,13,5].filter(z=>z!==level)];
  const candidates=sk.arms.flatMap(arm=>levels.flatMap(z=>environmentSegments(support.kind,z).flatMap(segment=>{
   const hand=surfaceProjection(arm[2],segment),shoulder=surfaceProjection(arm[0],segment);
   // Prefer the authored hand position, but test the nearest reachable
   // point to the shoulder when that position is outside the arm arc.
   return [hand,shoulder].map(c=>({...c,arm,level:z,distance:Math.hypot(arm[2].x-c.target.x,arm[2].y-c.target.y),penalty:z===level?0:4}));
  }))).sort((x,y)=>x.distance+x.penalty-y.distance-y.penalty);
  for(const c of candidates){
   const arm=c.arm,lengths=limbLengths(arm),reach=lengths[0]+lengths[1],dist=Math.hypot(arm[0].x-c.target.x,arm[0].y-c.target.y);
   if(c.distance>27*poseStature(r)||dist>=reach-.05)continue;
   const saved=arm.slice(),plane=supportError(sk),weight=support.weight*ease(clamp((reach-dist)/(reach*.06)));
   if(weight<=0)continue;
   const err=aimLimb(arm,c.target,...lengths,weight,Math.PI);
   if(err>=c.distance-1e-7||supportError(sk)>plane+1e-7){arm[1]=saved[1];arm[2]=saved[2];continue;}
   if(!best||err<best.error)best={kind:support.kind,key:c.key,focus:c.focus,level:c.level,weight,error:err};
   break;
  }
 }
 return best;
}
function environmentFrame(anim,frame,resolved,progress){
 const out={rope:null,post:null,rail:null,steps:0,mat:null};
 if(!anim||!frame||!resolved)return out;
 const n=anim.to||{},id=n.counterOf||n.blockOf||n.id||'',clip=anim.desc?.clip||'',stage=frame.stage||'',elapsed=clamp(progress)*anim.duration;
 const points=[resolved.a,resolved.d],near=(sk)=>{const p=arenaWorld(sk.r);const choices=[{key:'left',d:Math.abs(p.x-280),focus:(p.y-151)/262,sign:1},{key:'right',d:Math.abs(p.x-690),focus:(p.y-151)/262,sign:-1},{key:'back',d:Math.abs(p.y-151),focus:(p.x-280)/410,sign:-1},{key:'front',d:Math.abs(p.y-413),focus:(p.x-280)/410,sign:1}];return choices.sort((a,b)=>a.d-b.d)[0];};
 const damp=(age,life)=>age<0||age>life?0:Math.exp(-age/(life*.30))*Math.cos(age*.027);
 const nearest=points.map(sk=>({sk,...near(sk)})).sort((a,b)=>a.d-b.d)[0];
 const ropeAction=/rope|springboard|climb|turnbuckle|apron|rebound|whip/.test(id+' '+clip+' '+stage.toLowerCase())||points.some(sk=>sk.r.z>=5&&sk.r.z<=21&&near(sk).d<12);
 if(ropeAction&&nearest.d<65){
  const p=nearest.sk.r,level=p.z>=17?21:p.z>=9?13:/crawl|break|choke|bottom|slide|beneath/i.test(id+' '+stage)?5:21;
  const force=clamp(1-nearest.d/65)*(/grip|plant|balance|step|climb/i.test(stage)?2.2:5.5);
  out.rope={key:nearest.key,focus:clamp(nearest.focus,.08,.92),level,amount:nearest.sign*force};
 }
 // A supported hand supplies a more reliable rope focus than the
 // nearest wrestler's pelvis. Keep deflection small for static support.
 const held=resolved.environmentSupport;
 if(held?.kind==='rope'&&held.error<3){
  out.rope={key:held.key,focus:clamp(held.focus,.02,.98),level:held.level,amount:(held.key==='left'||held.key==='front'?1:-1)*held.weight*1.5};
 }
 if(!n.blockOf){
  for(const q of anim.seq){
   const label=(q.stage||'').toLowerCase(),age=elapsed-q.t*anim.duration,w=damp(age,520);
   if(!w)continue;
   const owner=q.owner||'a',victim=owner==='d'?'a':'d',sk=skeleton(q[victim]),p=arenaWorld(sk.r);
   // The drive is preparation; only the explicit contact frame shakes
   // the rail or steps. Avoid double pulses from approach and landing.
   if(label==='barricade impact'&&(/barricade|floor_counter|^dv_/.test(id)||clip.startsWith('ringsideFailure:'))){
    const left=p.x<485,railX=left?181:798,key=left?'left':'right';
    const segment=[key,point(railX,135,3),point(railX,480,3)];
    const hit=[sk.head,sk.shoulder,sk.hip].map(v=>surfaceProjection(v,segment)).sort((a,b)=>a.distance-b.distance)[0];
    out.rail={key,focus:clamp(hit.focus,.08,.92),amount:(left?1:-1)*8*w};
   }else if(label==='impact beside steps'&&id==='os_steps')out.steps=3*w;
   else if((label==='drive against ring post'&&/^os_post/.test(id))||label==='turnbuckle impact'||(label==='corner action'&&/^cn_(?:face_buckle|splash|stinger|avalanche|dropkick|cannonball|hip_attack|clothesline|forearm|knee)$/.test(id))){
    out.post={key:(p.x<485?'left':'right')+'-'+(p.y<282?'back':'front'),amount:2.4*w};
   }else{
    const isLoad=/^(load (opposite ropes|side rope|springboard)|hit side rope|approach first rope|run to far rope|sprint back to rope|compress (middle rope|rope for crossbody|rope for springboard)|neck over top rope|slingshot into bottom rope|dropkick against middle rope|pressure across middle rope|trap arms in ropes)$/.test(label);
    if(!isLoad)continue;
    const runner=label==='load side rope'?'d':/neck over|slingshot|dropkick against|pressure across|trap arms/.test(label)?victim:owner;
    const e=near(skeleton(q[runner]));if(e.d>40)continue;
    const level=/bottom/.test(label)?5:/middle|springboard/.test(label)?13:21;
    out.rope={key:e.key,focus:clamp(e.focus,.08,.92),level,amount:e.sign*6*w};
   }
  }
 }
 for(const c of anim.impacts||impactCues(anim,n)){
  if(c.kind!=='landing')continue;
  const age=elapsed-c.t*anim.duration,w=damp(age,420);if(!w)continue;
  const sk=resolved[c.victim];if(sk&&arenaZone(sk.r)==='ring'&&sk.r.z<3)out.mat={x:sk.ground.x,y:sk.ground.y,amount:2.5*c.power*w,phase:age/420,power:c.power};
 }
 return out;
}
function build(from,to,lead='w'){
 const desc=descriptor(to),src=state(from),end=state(to),reversed=!!to.reverse;
 // In the edge preview, retain the preceding authored leg-hold posture
 // rather than starting with an upright wrestler holding a distant leg.
 // Live handover still substitutes the actual preceding frame.
 if(from&&from.zone==='mat'&&G.GRIP_ENTRY[from.id]==='ground-leg'){
  const previous=build(null,from,lead),held=previous?.seq.at(-1);
  if(held?.contact==='ground-leg'&&(held.owner||'a')==='a'){
   src.a=copy(held.a);src.d=copy(held.d);
  }
 }
 let frames=desc&&core(desc.clip,desc.grip);
 if(desc?.attempt){const attempted=core(desc.attempt,desc.grip)||[];const setup=attempted.find(f=>f.t<=.34);if(setup&&frames){frames=[{...setup,t:.22,stage:'Attempt begins'},...frames.filter(f=>f.t>.23)];}}
 if(frames&&reversed)frames=frames.map(f=>({...f,owner:f.owner||(f.stage==='Attempt begins'?'a':'d')}));
 if(!frames)return null;
 if(reversed){const tmp=end.a;end.a=end.d;end.d=tmp;}
 const pin=pinKind(to);
 if(pin){
  if(to.id==='near_kickout'&&from?.id==='cover'&&!reversed){
   const held=coverChoreo(src.a,src.d,false).at(-1);
   return {from,to,lead,reversed,desc,seq:[F(0,copy(held.a),copy(held.d),'leg','Previous cover held'),...heldCoverKickout(held.a,held.d)],duration:2250,
    officiating:{kind:'pin',owner:'a',counts:2,begin:.18,end:.48,escape:true}};
  }
  if(to.id==='early_cover'||to.id==='cover'){
   const victim=downPose(src.d)?src.d:R(21,7,0,'flat',-1),early=to.id==='early_cover';
   return {from,to,lead,reversed,desc,seq:[F(0,src.a,src.d,G.GRIP_ENTRY[from?.id]||'','Previous state'),...coverChoreo(src.a,victim,early)],duration:early?1800:1450,
    officiating:{kind:'pin',owner:'a',counts:early?1:0,begin:early?.46:.69,end:.72,escape:early}};
  }
  // Keep the individual entry choreography (schoolboy, crucifix, etc.).
  // Its last meaningful cover becomes the held count before separation.
  const owner=reversed?'d':'a',hold=frames.at(-1),pa=reversed?hold.d:hold.a,pd=reversed?hold.a:hold.d;
  const setup=to.id==='near_kickout'?[]:frames.filter(f=>f.t<.8).map(f=>({...f,t:f.t*.43}));
  let phases;
  if(to.id==='near_kickout'||to.id==='counter_rollup'||pin==='cover'||(pin==='early'&&to.id!=='rs_cover_rest')){
   const pair=pinFrames(pa,pd,pin==='cover'?'hold':'escape');
   const begin=to.id==='near_kickout'?0:.36;
   phases=pair.map(f=>({...f,t:begin+f.t*(1-begin),a:reversed?f.d:f.a,d:reversed?f.a:f.d,owner}));
  }else{
   // Preserve the distinct roll-up posture while the referee counts.
   const contact=hold.contact||'leg',tail=pinFrames(hold.a,hold.d,'escape',contact);
   phases=[{...hold,t:.43,owner,stage:'Shoulders down'}, {...hold,t:.68,owner,stage:'Cover held'},
    ...(['rs_cover_rest','pn_victory_roll','pn_backslide','pn_schoolboy'].includes(to.id)?[{...hold,t:.74,a:copy(hold.a),d:{...copy(hold.d),rot:hold.d.rot+8},contact:'',owner,stage:'Release cover as shoulder rises'}]:[]),{...tail[2],t:.84,owner},{...tail[3],t:1,owner}];
  }
  const seq=[F(0,src.a,src.d,G.GRIP_ENTRY[from?.id]||'','Previous state'),...setup,...phases];
  return {from,to,lead,reversed,desc,seq,duration:pin==='cover'?1450:2250,
   officiating:{kind:'pin',owner,counts:pin==='cover'?0:pin==='early'?1:2,begin:to.id==='near_kickout'?.18:.46,end:to.id==='near_kickout'?.48:.72,escape:pin!=='cover'}};
 }
 // Runtime block outcomes never display a landed version of the attempted move.
 const last=frames.at(-1),covered=['standing_switch','ch_dragon_screw','sx_german','sx_german_release'].includes(to.id)||/^(coverage|ropeCoverage|comboCoverage|defence):/.test(desc.clip)||['militaryPress','gorillaPress','ddt','snapDDT','neckbreaker','rollingNeckbreaker','headlock','frontFacelock','waist','goBehind','headlockTakeover','armdrag','hipthrow','chainHipToss','hurricanrana','taunt','crowdPose','cleanBreak','cornerBreak','ropeBreak'].includes(desc.clip);
 if(covered){const keep=(r,fallback,down)=>down?(matPose(r)&&r.z<=2?copy(r):atPose(r,'flat')):r.z<=2?copy(r):fallback;
  const downA=reversed?to.down==='d':to.down==='a',downD=reversed?to.down==='a':to.down==='d';
  end.a=keep(last.a,end.a,downA);end.d=keep(last.d,end.d,downD);
 }
 const held=desc.clip.startsWith('defence:')&&to.blockOf&&['submission','rest'].includes(defenceType(to));
 const seq=[F(0,src.a,src.d,G.GRIP_ENTRY[from?.id]||'','Previous state'),...frames,{...F(1,end.a,end.d,held||to.id==='collar_snap'?last.contact:G.GRIP_ENTRY[to.id]||'',held?'Hold remains locked':'Destination state'),owner:reversed?'d':'a'}];
 return topChoreo(outsideChoreo(groundChoreo({from,to,lead,reversed,desc,seq,duration:desc.duration,coverageEnd:covered})));
}
function interp(a,b,t){return{x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),rot:mix(a.rot,b.rot,t),face:t<.5?a.face:b.face,angles:a.angles.map((v,i)=>mix(v,b.angles[i],t))}}
// Impact cues are derived from authored contact/landing keyframes, not
// from the engine event's arrival time. Never make a blocked move land.
// MA3: identity-specific broadcast choreography. Never move roots, alter
// authored contact poses or invent an impact. The gesture is inserted only
// at a free, supported setup; otherwise use the existing setup's cadence.
const FINISHER_GESTURES={
 mara:0,rex:1,lyra:2,brick:3,juno:4,sol:5,dee:6,kit:7,
 dax:3,val:1,nico:5,cal:6,imani:4,otis:7,kira:2,ezra:0,
 red:1,roxy:5,silas:6,night:7,rev:3,malik:4,dean:0,rocco:1,
 nova:4,ace:5,magnus:3,tori:2
};
const FINISHER_BEATS=[
 {name:'Deliberate point',arms:[-30,-15,112,2],ms:420},
 {name:'Clench and raise fists',arms:[-112,-67,112,67],ms:390},
 {name:'One arm raised',arms:[-158,8,43,55],ms:310},
 {name:'Spread arms',arms:[-125,5,125,-5],ms:480},
 {name:'Set the wrists',arms:[-67,-99,67,99],ms:290},
 {name:'Call to the crowd',arms:[-55,-45,158,-9],ms:440},
 {name:'Draw elbows in',arms:[-33,-115,33,115],ms:260},
 {name:'Sharp salute',arms:[-130,-72,42,45],ms:340}
];
function finisherIdentity(worker){
 let hash=2166136261;
 for(const ch of String(worker?.id||worker?.finisher||'unknown'))hash=Math.imul(hash^ch.charCodeAt(0),16777619)>>>0;
 const beat=FINISHER_BEATS[FINISHER_GESTURES[worker?.id]??hash%FINISHER_BEATS.length];
 return {...beat,ms:beat.ms+((hash>>>8)%5)*25};
}
function finisherChoreo(anim,worker,{submission=false,exhausted=false,signatureRank=null}={}){
 if(!anim?.seq||anim.seq.length<2||!(anim.duration>0)||anim.officiating||anim.finisherBeat||anim.signatureBeat)return anim;
 const signature=Number.isInteger(signatureRank)&&signatureRank>=0;
 const identity=finisherIdentity(worker),beat=signature?{...identity,ms:Math.round(identity.ms*(signatureRank===0?.52:.37))}:identity;
 const old=anim.seq,D=anim.duration,cues=anim.impacts||[];
 const firstImpact=cues.length?Math.min(...cues.map(c=>c.t)):1;
 const free=k=>!k.contact&&!k.ropeContact&&!k.aerialImpact&&k.a.z<=1&&arenaZone(k.a)==='ring'&&!matPose(k.a)&&Math.abs(k.a.rot)<15&&Math.abs(k.a.angles[0])<30;
 const perch=k=>!k.contact&&!k.aerialImpact&&k.a.z>=17&&k.a.z<=24&&/balance|perch|plant/i.test(k.stage||'')&&arenaZone(k.a)==='ring';
 // Prefer a real rope perch for aerial finishers. For other moves prefer
 // the actual displayed opening pose; never break a grip to perform a taunt.
 let i=anim.topEnd?old.findIndex(k=>k.t<Math.min(.45,firstImpact)&&perch(k)):-1;
 const perched=i>=0;
 if(i<0)i=old.findIndex(k=>k.t<Math.min(.3,firstImpact)&&free(k));
 const gesture=i>=0&&i<old.length-1;
 const beforeImpact=old.findIndex(k=>k.t>=firstImpact);
 const index=gesture?i:Math.max(0,Math.min(1,old.length-2,beforeImpact<0?old.length-2:beforeImpact-1)),extra=gesture?beat.ms:Math.round(beat.ms*.55);
 const baseTime=old[index].t*D,tail=submission?0:signature?(cues.length?(signatureRank===0?180:100):0):exhausted?360:520,total=D+extra+tail;
 // Existing poses and all impact times stay in their original order.
 const shifted=t=>(t*D+(t>old[index].t?extra:0))/total;
 const seq=[];
 old.forEach((k,j)=>{
  seq.push({...k,t:shifted(k.t)});
  if(j!==index) return;
  const plain={...k,a:copy(k.a),d:copy(k.d)};delete plain.aerialImpact;
  if(gesture){
   const a=copy(k.a),amount=signature?(perched?.18:.44):(perched?.30:.76);
   for(let p=1;p<=4;p++)a.angles[p]=mix(a.angles[p],beat.arms[p-1],amount);
   seq.push({...plain,a,t:(baseTime+extra*.48)/total,stage:beat.name});
  }
  seq.push({...plain,t:(baseTime+extra)/total,stage:gesture?(signature?'Ready for trademark move':'Ready for finisher'):'Hold the setup'});
 });
 if(tail){
  const end=seq.at(-1),hold={...end,a:copy(end.a),d:copy(end.d),t:1,stage:signature?'Trademark move reaction':exhausted?'Both wrestlers sell the finish':'Opponent sells the finisher'};
  delete hold.aerialImpact;seq.push(hold);
 }
 anim.seq=seq;anim.duration=total;
 anim.impacts=cues.map(c=>({...c,t:shifted(c.t),power:Math.min(1,c.power*(signature?1.07:1.18)+(signature?.02:.05))}));
 anim[signature?'signatureBeat':'finisherBeat']={gesture:gesture?beat.name:'Measured setup',anticipation:(baseTime+extra)/total,impact:anim.impacts.length?anim.impacts.reduce((a,b)=>b.power>=a.power?b:a).t:(submission?1:Math.min(.85,(D+extra)/total)),submission};
 return anim;
}
// MA4: the attacking worker must actually own this move. A counter,
// block, botch, miss or escape is not a successful trademark execution.
// Non-offensive signatures (e.g. arguing with the referee) stay unaltered.
function signatureRank(worker,profile,n,e={}){
 if(!n||!worker||n.id!==e.id||n.counterOf||n.blockOf||n.reverse||!n.family||
    ['rest','heel','pin'].includes(n.family)||n.nearfall||n.zone==='outside'||
    ['aerialResolution','grappleResolution','strikeResolution','contactResolution'].some(k=>e[k]&&e[k]!=='landed'))return -1;
 return (profile?.signature||[]).indexOf(n.id);
}
function signatureChoreo(anim,worker,profile,n,e){
 const rank=signatureRank(worker,profile,n,e);
 if(rank<0||!anim||anim.officiating||anim.outsideEnd)return anim;
 // Lower-key setup and reaction than the terminal move, and preserve the
 // original end pose so the next graph action still starts legally.
 return finisherChoreo(anim,worker,{submission:n.family==='submission',signatureRank:rank});
}
function impactCues(anim,n,e={}){
 if(anim.topEnd||/^(diveFailure|ringsideFailure):/.test(anim.desc.clip)||n?.family==='dive'&&anim.seq.some(q=>q.aerialImpact))return anim.seq.filter(q=>q.aerialImpact).map(q=>({...q.aerialImpact,t:q.t,owner:q.owner||'a'}));
 if(!n||n.blockOf||anim.officiating||n.family==='submission'||n.family==='rest'||n.family==='pin'||['aerialResolution','grappleResolution','strikeResolution','contactResolution'].some(k=>e[k]&&e[k]!=='landed'))return [];
 if(n.counterOf&&A[n.counterOf]?.family==='ground'&&/rolls clear/.test(n.lines?.[0]||''))return [];
 const out=[],seq=anim.seq,heavy=/suplex|power|aerial|dive|neck|slam|bomb|piledriver|spinebuster|superplex/.test((n.family||'')+' '+n.id),ground=/ground|stomp|senton|splash|drop/.test((n.family||'')+' '+n.id);
 for(let i=1;i<seq.length-1;i++){
  const q=seq[i],p=seq[i-1],owner=q.owner||'a',victim=owner==='d'?'a':'d',r=q[victim],before=p[victim];
  if(q.stage==='Attempt begins')continue;
  if(anim.coverageEnd&&/gutbuster impact|drop across knee/i.test(q.stage)){out.push({t:q.t,owner,victim,kind:'landing',power:.8});continue;}
  if(q.contact==='strike'){
   out.push({t:q.t,owner,victim,kind:'strike',power:heavy?.8:ground?.57:/lariat|clothesline|boot|superkick|knee|spear/.test(n.id)?.69:.36});continue;
  }
  const label=/landing|impact|land behind|drive to mat|drop onto|drop to mat|both land|fall backwards|throw past|opponent down|mat landing/i.test(q.stage);
  const fall=before.z>=6&&r.z<=2&&Math.abs(r.angles[0])>=48;
  const bodyDrop=ground&&p[owner].z>=6&&q[owner].z<=2&&Math.abs(r.angles[0])>=48;
  if((fall||bodyDrop||(label&&Math.abs(r.angles[0])>=48))&&(heavy||ground||n.zone==='mat'||n.zone==='outside')&&!q.contact){
   out.push({t:q.t,owner,victim,kind:'landing',power:heavy?.94:ground?.72:.55});
  }
 }
 // Some clips use a body contact for a splash landing. Do not add a
 // duplicate cue to the same continuous impact.
 for(let i=1;i<seq.length-1;i++){const q=seq[i],p=seq[i-1],owner=q.owner||'a',victim=owner==='d'?'a':'d';
  if(q.contact==='body'&&/impact|landing/i.test(q.stage)&&p[owner].z>=5&&q[owner].z<=2&&!out.some(c=>Math.abs(c.t-q.t)<.12))out.push({t:q.t,owner,victim,kind:'landing',power:.85});
 }
 return out.sort((a,b)=>a.t-b.t).filter((c,i,all)=>i===0||c.t-all[i-1].t>.09);
}
// MA5: a single broadcast profile for real, authored collisions. A heavy
// missed dive can still hit the canvas, but never becomes a successful strike.
function majorImpactProfile(c,tier='ordinary',failed=false){
 if(!c||!Number.isFinite(c.power)||!Number.isFinite(c.t)||c.t<=0||c.t>=1||
    !['strike','landing'].includes(c.kind)||!['a','d'].includes(c.victim))return null;
 const landing=c.kind==='landing',power=clamp(c.power),major=power>=(landing?.78:.65);
 if(!major&&tier==='ordinary')return null;
 if(failed&&!landing)return null;
 if(!major&&power<.5)return null;
 const headline=tier==='finisher'&&!failed,signature=tier==='signature'&&!failed;
 const strength=clamp(power*(headline?1.12:signature?1.04:1));
 return {strength,holdMs:(landing?96:70)+strength*(headline?38:signature?23:17),
  sellScale:(landing?1.22:1.14)+(headline?.14:signature?.06:0),
  camera:(headline?.76:signature?.42:landing?.31:.23)*strength,
  shake:Math.min(3.1,(landing?2.5:1.55)*strength*(headline?1.25:1)),
  shakeMs:landing?210:145,fxMs:landing?410:305,
  crowdMs:headline?1700:signature?1450:landing?1400:1100,
  crowdPower:Math.min(1,strength+(headline?.09:signature?.05:0)),
  anticipationMs:headline?380:signature?240:landing?180:120,
  sound:landing?'ring_landing':'ring_strike',failed:!!failed};
}
function prepareMajorImpacts(anim,event={}){
 if(!anim||!anim.impacts?.length)return anim;
 const tier=anim.finisherBeat?'finisher':anim.signatureBeat?'signature':'ordinary';
 const failed=['aerialResolution','grappleResolution','strikeResolution','contactResolution'].some(k=>event[k]&&event[k]!=='landed')||/^(aerialFailure|diveFailure|ringsideFailure):/.test(anim.desc?.clip||'');
 anim.impacts=anim.impacts.map(c=>{
  const broadcast=majorImpactProfile(c,tier,failed);
  return broadcast?{...c,broadcast}:c;
 });
 return anim;
}
function impactBroadcast(anim,u,reduced=false){
 const result={focus:0,shake:[0,0],crowd:null};
 if(!anim||!(anim.duration>0)||!Number.isFinite(u))return result;
 let strongest=0;
 for(const c of anim.impacts||[]){
  const p=c.broadcast;if(!p)continue;
  const onset=cuePlaybackTime(anim,c.t),age=(u-onset)*anim.duration;
  if(age<0&&age>=-p.anticipationMs){
   const v=(age+p.anticipationMs)/p.anticipationMs;
   if(!reduced)result.focus=Math.max(result.focus,p.camera*.45*v);
   if(!result.crowd&&!p.failed)result.crowd={kind:'tension',power:.55*p.strength,at:onset-p.anticipationMs/anim.duration,span:p.anticipationMs};
  }else if(age>=0&&age<p.crowdMs){
   if(!reduced)result.focus=Math.max(result.focus,p.camera*Math.max(0,1-age/(p.crowdMs*.57)));
   if(!result.crowd||result.crowd.at<onset)result.crowd={kind:'impact',power:p.crowdPower,at:onset,span:p.crowdMs};
   if(!reduced&&age<p.shakeMs){
    const x=age/p.shakeMs,gain=p.shake*(1-x)**2;
    if(gain>strongest){strongest=gain;result.shake=[Math.sin(x*Math.PI*4)*gain,Math.cos(x*Math.PI*5)*gain*.55];}
   }
  }
 }
 return result;
}
// Visual-only condition profile. A worked body part is not a real
// injury; both can affect selling, but injury is the stronger signal.
function sellingProfile(condition){
 if(!condition)return null;
 const stamina=Number(condition.stamina),damage=Number(condition.damage);
 const fatigue=Number.isFinite(stamina)?clamp((68-stamina)/68):0;
 const hurt=condition.hurt?1:clamp(((Number.isFinite(damage)?damage:0)-2)/7);
 const part=String(condition.part||'').toLowerCase(),right=/right/.test(part);
 const region=/knee|ankle|leg|foot/.test(part)?'leg':/neck|head|jaw|nose|face/.test(part)?'head':/shoulder|arm|wrist|elbow|hand/.test(part)?'arm':/back|spine/.test(part)?'back':/rib|gut|body|chest|abdomen|stomach/.test(part)?'body':'general';
 return {fatigue,hurt,region,side:right?1:0};
}
function relativeAngle(a,b){return Math.atan2(Math.sin((a-b)*deg),Math.cos((a-b)*deg))/deg;}
function clutchPose(r,profile,weight){
 const {region,side}=profile;if(weight<=0||region==='general')return;
 const sk=skeleton(r),hand=region==='arm'||region==='leg'?1-side:side,arm=sk.arms[hand],index=hand?3:1;
 const toward=(p,q,t)=>V(mix(p.x,q.x,t),mix(p.y,q.y,t));
 const target=region==='head'?toward(sk.head,sk.shoulder,.3):region==='arm'?toward(sk.arms[side][0],sk.arms[side][1],.3):region==='leg'?toward(sk.legs[side][0],sk.legs[side][1],.55):region==='back'?toward(sk.hip,sk.shoulder,.2):toward(sk.hip,sk.shoulder,.55);
 const prev=Math.hypot(arm[2].x-target.x,arm[2].y-target.y);
 aimLimb(arm,target,...limbLengths(arm),clamp(weight),Math.PI*.7);
 if(Math.hypot(arm[2].x-target.x,arm[2].y-target.y)>=prev)return;
 const local=(p,q)=>{const dx=q.x-p.x,dy=q.y-p.y,c=Math.cos(r.rot*deg),s=Math.sin(r.rot*deg);return Math.atan2((dx*c+dy*s)*r.face,-dx*s+dy*c)/deg;};
 const shoulder=local(arm[0],arm[1]),elbow=relativeAngle(local(arm[1],arm[2]),shoulder);
 r.angles[index]+=relativeAngle(shoulder,r.angles[index]);r.angles[index+1]+=relativeAngle(elbow,r.angles[index+1]);
}
function fatiguePose(r,condition,weight,phase=0,walking=false){
 const q=sellingProfile(condition);
 if(!q||weight<=0||r.z>2||Math.abs(r.angles[0])>37||Math.abs(r.rot)>25)return;
 const {fatigue,hurt,region,side}=q,w=clamp(weight),leg=side?7:5,sign=side?1:-1;
 if(fatigue<=0&&hurt<=0)return;
 const effort=w*(fatigue*.8+hurt*.35);
 r.angles[0]+=w*(fatigue*13+hurt*(region==='back'?19:region==='body'?13:5))+Math.sin(phase)*1.5*fatigue*w;
 // The injured leg takes shorter, less flexed steps. The other leg
 // compensates; travel speed and simulation stamina are never changed.
 if(region==='leg'&&hurt){
  const k=1-.48*hurt*w;
  if(walking){r.angles[leg]*=k;r.angles[leg+1]*=k;r.angles[0]+=Math.sin(phase)*5*hurt*w;}
  else{r.angles[leg]+=sign*10*hurt*w;r.angles[leg+1]-=sign*16*hurt*w;}
 }
 if(!walking){r.angles[5]-=5*effort;r.angles[6]+=8*effort;r.angles[7]+=5*effort;r.angles[8]-=8*effort;}
 if(region==='arm'&&hurt){const index=side?3:1;r.angles[index]*=1-.35*hurt*w;r.angles[index+1]*=1-.25*hurt*w;}
 if(hurt)clutchPose(r,q,hurt*w*(walking?.4:.88));
}
// Finite, damped two-phase spring response. Compression is followed by
// a much smaller counter-recoil; both join at zero velocity. Sampling
// absolute cue age keeps scrubbing, pause and playback speed deterministic.
function landingSpring(age,life,delay=0){
 if(age<=delay||age>=life||life<=delay)return 0;
 const p=(age-delay)/(life-delay);
 if(p<.55)return 1.35*Math.exp(-1.3*p)*Math.sin(Math.PI*p/.55)**2;
 return -.18*Math.sin(Math.PI*(p-.55)/.45)**2;
}
// Acute selling follows the actual landed move, not the most damaged
// body part from the match condition snapshot. Unknown attacks retain the
// generic reaction rather than guessing a target.
function acuteSellRegion(anim,c){
 // A counter may land a different attack than the attempted move.
 const id=String(anim.to?.id||anim.desc?.clip||'').toLowerCase();
 if(anim.to?.counterOf)return c.kind==='landing'?'back':'general';
 if(/leg_kick|knee_stomp|ankle_stomp|calf_kick|thigh_kick|leg_stomp|dragon_screw|shin_kick/.test(id))return 'leg';
 if(/arm_stomp|arm_elbow|arm_kick|shoulder_stomp|wrist_stomp|armbreaker/.test(id))return 'arm';
 if(/back_rake|lower_back|backbreaker/.test(id))return 'back';
 if(/body_shot|body_kick|gut|rib|abdominal|atomic_drop|chop|corner_shoulders|shoulder_thrust|spear/.test(id))return 'body';
 if(/headbutt|superkick|jaw|face|enzuigiri|neckbreaker|ddt|piledriver|brainbuster|uppercut|forearm|elbow|lariat|clothesline|open_slap|big_boot|head_kick/.test(id))return 'head';
 return c.kind==='landing'?'back':'general';
}
// A finite secondary balance check follows a heavier standing impact.
// Keep the root trajectory and cue timestamps; the knees and free arms
// sell loss and recovery of balance, not an uncommanded travelling step.
function staggerSell(r,age,life,power,edge,region,condition){
 if(!standingPlant(r)||power<.5)return;
 const u=age/life;
 if(u<=.16||u>=1)return;
 const t=(u-.16)/.84,amount=Math.sin(Math.PI*t)**2*power*edge;
 const sway=Math.sin(2*Math.PI*t)*amount;
 const leg=region==='leg',sign=condition?.region==='leg'&&condition.side===1?-1:1;
 const bend=(leg?18:11)*amount;
 r.angles[0]+=sway*(leg?7:5)*sign;
 r.angles[5]-=bend*.4*(leg&&sign<0?.55:1);
 r.angles[6]+=bend*(leg&&sign<0?.55:1);
 r.angles[7]+=bend*.4*(leg&&sign>0?.55:1);
 r.angles[8]-=bend*(leg&&sign>0?.55:1);
 r.angles[1]-=5*sway;r.angles[3]-=5*sway;
}
function applyReaction(anim,f,t){
 // A locked grip, pin or airborne pose is never changed by selling.
 if(f.contact||anim.officiating)return f;
 const edge=clamp(t/.18)*clamp((1-t)/.1),condition=anim.condition;
 for(const side of ['a','d']){
  const r=f[side];
  if(condition&&t>.62)fatiguePose(r,condition[side],ease(clamp((t-.62)/.22))*clamp((1-t)/.08),t*12);
 }
 for(const c of anim.impacts||[]){
  const q=sellingProfile(condition?.[c.victim]),age=(t-c.t)*anim.duration;
  const region=acuteSellRegion(anim,c),extra=q?Math.min(.65,q.fatigue*.35+q.hurt*.3):0;
  const life=(c.kind==='strike'&&c.power>=.5?490:380)*(1+extra)*(c.broadcast?.sellScale||1);
  if(age<0||age>life)continue;
  const r=f[c.victim],envelope=Math.sin(Math.PI*clamp(age/life))*c.power*edge*(1+extra*.35);
  if(c.kind==='landing'&&r.z<2&&Math.abs(r.angles[0])>=48){
   // Legs compress first; shoulders and elbows trail the landing.
   // The small signed rebound conveys weight without lifting the root
   // off the support surface or changing the authored collision cue.
   const gain=c.power*edge*(1+extra*.35)*(c.broadcast?1.10:1),legs=landingSpring(age,life)*gain,arms=landingSpring(age,life,35)*gain;
   r.angles[5]+=18*legs;r.angles[6]+=29*legs;r.angles[7]-=13*legs;r.angles[8]-=23*legs;
   r.angles[1]-=13*arms;r.angles[3]+=13*arms;
   r.angles[2]+=7*arms;r.angles[4]-=7*arms;
  }else if(c.kind==='strike'&&r.z<2&&Math.abs(r.angles[0])<75){
   // Head blows rock the head/upper body back; body blows fold the
   // torso; limb strikes favour protective movement over generic recoil.
   const upright=standingPlant(r),bend=region==='body'?23:region==='head'?-13:region==='back'?17:region==='leg'?9:13;
   r.angles[0]+= (upright?bend:13)*envelope;
   r.angles[1]-=(region==='body'?8:15)*envelope;r.angles[3]+=(region==='body'?8:15)*envelope;
   if(upright){
    staggerSell(r,age,life,c.power,edge,region,q);
    if(region!=='general'){
     const side=q?.region===region?q.side:0;
     // A delayed protective clutch follows recoil, even for a fresh
     // wrestler. No new injury or damage is written to the match.
     const guard=Math.sin(Math.PI*clamp((age/life-.18)/.82))**2*c.power*edge;
     clutchPose(r,{region,side},guard*.68);
    }
   }
   if(q&&extra>0&&Math.abs(r.rot)<25&&Math.abs(r.angles[0])<37){
    // A stagger is expressed through stance and torso, not by dragging
    // the wrestler across the mat or changing the move's endpoint.
    r.angles[5]-=7*envelope*extra;r.angles[6]+=12*envelope*extra;
    r.angles[7]+=7*envelope*extra;r.angles[8]-=12*envelope*extra;
    if(q.hurt>0)clutchPose(r,q,q.hurt*envelope*.65);
   }
  }
 }
 return f;
}
// Spend a little longer in the authored down pose on a free recovery
// span, then catch up to the exact standing key. Do not retime the bout,
// modify roots, delay impacts or change any grip or aerial trajectory.
// A deliberate mat recovery should pass through a supported push-up
// or a one-knee base, rather than blending straight from flat to upright.
// Restrict this to named recovery beats; rolls, bridges and acrobatics
// retain their own authored silhouettes.
function recoveryAction(anim,f,a,b,r,lag){
 if(anim.officiating||a.contact||b.contact||r<=0||r>=1||
    anim.impacts?.some(c=>c.t>=a.t&&c.t<=b.t))return;
 if(!/plant hand and rise|rise through one knee|one knee underneath|refuse to stay down|defender rises before mount|stand before walking|defender rises with rope support/i.test(b.stage||''))return;
 if((b.t-a.t)*anim.duration<200)return;
 for(const k of ['a','d']){
  const u=a[k],v=b[k],pose=f[k];
  if(!downPose(u)||v.z>.5||Math.abs(v.angles[0])>=35||Math.abs(v.rot)>15||
     u.face!==v.face||arenaZone(u)!==arenaZone(v)||Math.hypot(u.x-v.x,u.y-v.y)>18)continue;
  const condition=sellingProfile(anim.condition?.[k]);
  const delay=condition?Math.min(.22,.12*condition.fatigue+.08*condition.hurt+(condition.region==='leg'||condition.region==='back'?.04*condition.hurt:0)):0;
  const t=clamp(r-delay*Math.sin(Math.PI*r)**2);
  // Lower the shoulders into arm reach with deeply flexed knees,
  // rather than asking a standing-height arm to touch the canvas.
  const post={...u,angles:[68,-28,-40,18,85,-80,130,75,-125],rot:0};
  const upright=Math.abs(v.angles[0])<16&&!matPose(v),pivot=.34;
  const knee={...u,angles:P.halfKneel.slice(),rot:0};
  if(t<pivot)pose.angles=interpStaggered(u,post,t/pivot,lag).angles;
  else if(upright&&t<.70)pose.angles=interpStaggered(post,knee,(t-pivot)/(.70-pivot),lag).angles;
  else pose.angles=interpStaggered(upright?knee:post,v,(t-(upright?.70:pivot))/(1-(upright?.70:pivot)),lag).angles;
  // Only the push-up portion requests a floor post. Roots, duration,
  // elevation and destination remain exactly as authored.
  const weight=Math.sin(Math.PI*clamp(t/.68))**2;
  if(weight>.01){f.recoveryPost??={};f.recoveryPost[k]=weight;}
 }
}
function sellRecovery(anim,f,a,b,r,lag){
 if(!anim.condition||anim.officiating||a.contact||b.contact||r<=0||r>=1)return;
 if(anim.impacts?.some(c=>c.t>=a.t&&c.t<=b.t))return;
 for(const side of ['a','d']){
  const from=a[side],to=b[side],q=sellingProfile(anim.condition[side]);
  if(!q||!downPose(from)||to.z>0.5||Math.abs(to.angles[0])>=37||Math.abs(to.rot)>=25||arenaZone(from)!==arenaZone(to))continue;
  const delay=Math.min(.28,.13*q.fatigue+.1*q.hurt+(q.region==='leg'||q.region==='back'?.055*q.hurt:0));
  if(delay<=0)continue;
  const slow=clamp(r-delay*Math.sin(Math.PI*r)**2);
  const pose=f[side];pose.angles=interpStaggered(from,to,slow,lag).angles;
  // Late recovery: protect a damaged limb as the wrestler finds their
  // feet. Vanish exactly at the destination so the next move can begin.
  const guard=ease(clamp((r-.55)/.25))*Math.sin(Math.PI*r)**2*q.hurt;
  if(guard>0&&Math.abs(pose.angles[0])<35&&Math.abs(pose.rot)<15&&pose.z<.5){
   if(q.region==='leg'||q.region==='back'){
    pose.angles[5]-=5*guard;pose.angles[6]+=9*guard;
    pose.angles[7]+=5*guard;pose.angles[8]-=9*guard;
   }
   if(q.region!=='general')clutchPose(pose,q,guard*.75);
  }
 }
}
// Overlapping action: hips and legs lead each key, the torso follows, then
// shoulders and elbows trail slightly and overshoot before settling. Every
// joint still starts on key A and lands exactly on key B, so authored poses
// and contact keys are unchanged; only the in-between timing differs.
// Angle order: torso, lShoulder, lElbow, rShoulder, rElbow, lHip, lKnee, rHip, rKnee.
const JOINT_LAG=[.08,.14,.22,.14,.22,0,.04,0,.04],JOINT_OVERSHOOT=[0,.05,.08,.05,.08,0,0,0,0];
function jointEase(r,lag,over){const x=clamp((r-lag)/(1-lag));return ease(x)+over*Math.sin(Math.PI*x)*x*x;}
function interpStaggered(a,b,r,scale){const p=ease(r);return{x:mix(a.x,b.x,p),y:mix(a.y,b.y,p),z:mix(a.z,b.z,p),rot:mix(a.rot,b.rot,p),face:p<.5?a.face:b.face,angles:a.angles.map((v,i)=>mix(v,b.angles[i],jointEase(r,JOINT_LAG[i]*scale,JOINT_OVERSHOOT[i]*scale)))}}
// Free grounded live handovers use a continuous lag curve rather than
// a stationary first fraction of the span followed by a catch-up. Keep
// authored root motion, joint endpoints, facing and cue timing untouched.
function blendHandoverPose(a,b,r,pose){
 if(!standingPlant(a)||!standingPlant(b)||a.face!==b.face||r<=0||r>=1)return;
 pose.angles=a.angles.map((v,i)=>{
  const u=clamp(r-2*JOINT_LAG[i]*r*(1-r)*(1-r));
  return mix(v,b.angles[i],ease(u));
 });
}
// Contact constraints blend continuously between poses. The impact
// itself is a discrete authored-key cue, independent of that blend.
function contactAt(anim,a,b,p){
 const same=a.contact===b.contact&&(a.owner||'a')===(b.owner||'a')&&(a.contact!=='strike'||(a.contactClip||anim.desc.clip)===(b.contactClip||anim.desc.clip));
 const q=p<.5?a:b;
 return {q,same,strength:same?mix(a.strength??1,b.strength??1,p):Math.abs(2*p-1)*(q.strength??1)};
}
// Grounded anticipation and follow-through between authored keys only.
// Do not bend a locked grip, aerial trajectory, or blocked attempt.
// Use roster mass only as a visual modifier. Missing profiles retain the
// neutral rig, and the authored root, elevation and key times are untouched.
function massScale(kg){return Number.isFinite(kg)&&kg>0?clamp(Math.sqrt(kg/85),.78,1.42):1;}
function visualLoad(anim,owner){
 const other=owner==='a'?'d':'a',a=anim.bodyMasses?.[owner],d=anim.bodyMasses?.[other];
 return Number.isFinite(a)&&a>0&&Number.isFinite(d)&&d>0?clamp(Math.sqrt(d/a),.75,1.40):1;
}
function weightAction(anim,f,a,b,r){
 if(anim.officiating||anim.to?.blockOf||!anim.impacts?.length||r<=0||r>=1)return f;
 const before=anim.impacts.find(c=>c.t===b.t),after=anim.impacts.find(c=>c.t===a.t);
 const lift=!before&&!after&&!a.contact&&/lift|hoist|load|scoop|launch/i.test(b.stage||'')&&anim.impacts.find(c=>c.kind==='landing'&&c.t>b.t);
 const cue=before||after||lift;if(!cue||cue.power<.5)return f;
 const owner=lift?(b.owner||'a'):cue.owner,pose=f[owner];
 if(!pose||pose.z>2||Math.abs(pose.angles[0])>30||Math.abs(pose.rot)>18||arenaZone(pose)!=='ring')return f;
 if((a.contact&&a.contact!=='strike')||(b.contact&&b.contact!=='strike'&&!lift))return f;
 const effort=lift?visualLoad(anim,owner):massScale(anim.bodyMasses?.[owner]);
 const amount=Math.sin(Math.PI*r)**2*cue.power*(f.contact?1-clamp(f.strength):1)*effort;
 const anticipate=!!(before||lift);
 pose.angles[0]+=(anticipate?-10:7)*amount;
 pose.angles[5]-=9*amount;pose.angles[6]+=14*amount;
 pose.angles[7]+=9*amount;pose.angles[8]-=14*amount;
 return f;
}
// During a sustained rising lift, the carrier flexes the legs and
// counter-leans against the projected load. Do not invent a lift, change
// its height, or apply this overlay to a falling/landing performer.
function liftLoadAction(anim,f,a,b,r){
 if(!anim.bodyMasses||anim.officiating||anim.to?.blockOf||r<=0||r>=1||
    !['upper-body','body-clinch','rear-waist','front-facelock','body','leg'].includes(f.contact)||
    (f.strength??1)<.65||anim.impacts?.some(c=>c.t>=a.t&&c.t<=b.t))return f;
 const owner=f.owner==='d'?'d':'a',other=owner==='a'?'d':'a',p=f[owner],q=f[other];
 if(!Number.isFinite(anim.bodyMasses[owner])||!Number.isFinite(anim.bodyMasses[other])||
    p.z>.5||q.z<5||b[other].z-a[other].z<3||
    Math.abs(p.angles[0])>30||Math.abs(p.rot)>15||arenaZone(p)!=='ring'||arenaZone(q)!=='ring'||matPose(p))return f;
 const actor=skeleton(p),victim=skeleton(q);
 const feetX=(actor.legs[0][2].x+actor.legs[1][2].x)*.5;
 // Approximate the combined centre of mass in the rendered plane.
 // Counter-lean only a few degrees, with flexion absorbing the load.
 const load=visualLoad(anim,owner),ratio=clamp(anim.bodyMasses[other]/Math.max(1,anim.bodyMasses[owner]+anim.bodyMasses[other]),.2,.75);
 const offset=((victim.hip.x+victim.shoulder.x)*.5-feetX)*ratio;
 const envelope=Math.sin(Math.PI*r)**2*ease(clamp((q.z-5)/8))*ease(clamp(((f.strength??1)-.65)/.35));
 if(envelope<=0)return f;
 const before=contactSolve(actor,victim,f.contact,f.contactClip||anim.desc.clip,1,f.grip);
 const bend=7*load*envelope,lean=clamp(-offset*p.face*.32,-6,6)*envelope;
 // Keep the free overlay only if the same locked grip is still reachable
 // and neither body penetrates its support plane. Smaller candidates first
 // are unnecessary: choose the strongest valid visual correction.
 for(const scale of [1,.5]){
  const candidate={...p,angles:p.angles.slice()},j=candidate.angles;
  j[0]+=lean*scale;j[5]-=bend*.5*scale;j[6]+=bend*scale;j[7]+=bend*.5*scale;j[8]-=bend*scale;
  const ca=skeleton(candidate),cv=skeleton(q);
  const err=contactSolve(ca,cv,f.contact,f.contactClip||anim.desc.clip,1,f.grip);
  if(err>before+1e-7||supportError(ca)>supportError(actor)+1e-7||supportError(cv)>supportError(victim)+1e-7)continue;
  f[owner]=candidate;break;
 }
 return f;
}
// Select anatomical limbs once at acquisition, not after each root
// correction or at every frame. The same key run gives the same result
// when scrubbing, seeking, pausing or playing at any speed.
const gripSelections=new WeakMap();
function gripFor(anim,index){
 const seq=anim.seq,q=seq[index],type=q.contact,owner=q.owner||'a';
 if(!type||type==='strike'||(q.strength??1)<=0)return null;
 while(index>0&&seq[index-1].contact===type&&(seq[index-1].owner||'a')===owner&&(seq[index-1].strength??1)>0)index--;
 const start=seq[index];
 if(index===0&&start.grip?.type===type)return start.grip;
 let cache=gripSelections.get(anim);
 if(!cache||cache.statures!==anim.statures){cache={statures:anim.statures,keys:new Map()};gripSelections.set(anim,cache);}
 if(cache.keys.has(start))return cache.keys.get(start);
 const a=skeleton(sizedPose(start.a,anim.statures?.a)),d=skeleton(sizedPose(start.d,anim.statures?.d));
 const actor=owner==='d'?d:a,victim=owner==='d'?a:d;
 const p=contactPoints(actor,victim,type,start.contactClip||anim.desc.clip);
 const targetArm=victim.arms.findIndex(l=>l[2]===p.target),targetLeg=victim.legs.findIndex(l=>l[1]===p.target);
 const grip={type,arm:actor.arms.indexOf(p.arm),targetArm,targetLeg};
 // Retain the defending hand for the lifetime of this grip, including
 // handovers. Choosing the nearest hand every frame causes hand swapping.
 if(['upper-body','head','front-facelock','wrist','arm','ground-head','ground-arm','ground-leg','ground-back','leg'].includes(type)){
  const target=type==='upper-body'?p.arm[0]:p.arm[1];
  const free=victim.arms.filter((arm,i)=>i!==targetArm);
  if(free.length)grip.replyArm=victim.arms.indexOf(free.reduce((a,b)=>Math.hypot(a[0].x-target.x,a[0].y-target.y)<=Math.hypot(b[0].x-target.x,b[0].y-target.y)?a:b));
 }
 cache.keys.set(start,grip);return grip;
}
// Distance-driven gait shared by presentation routes and free graph motion.
// A stance foot sweeps backwards at the same horizontal speed as the
// advancing root; the other ankle follows a lifted recovery arc. Solve the
// two equal-length leg bones analytically, rather than swinging hip presets.
// Pure distance phase is deterministic when seeking or changing playback speed.
function gaitLeg(phase,offset,span,height,lift,direction,bendSign){
 const t=((phase/(Math.PI*2)+offset)%1+1)%1;
 const stance=t<.5,u=stance?t*2:(t-.5)*2;
 const x=direction*span*(stance?1-2*u:-1+2*ease(u));
 const y=height-(stance?0:lift*Math.sin(Math.PI*u)**2);
 const d=clamp(Math.hypot(x,y),.1,15.99);
 const knee=bendSign*2*Math.acos(d/16)/deg;
 const hip=Math.atan2(x,y)/deg-knee*.5;
 return {hip,knee,recovery:stance?0:Math.sin(Math.PI*u)**2};
}
function gaitAngles(r,phase,weight,running=false,travelDirection=1,depthRatio=0,guarded=false,stature=1,kg,motion){
 const size=poseStature({stature}),horizontal=Math.sqrt(Math.max(0,1-clamp(depthRatio)**2));
 const span=motionStride(running,motion)*.25*horizontal/size;
 const height=Math.sqrt(Math.max(1,15.7**2-span**2));
 const mass=massScale(kg),lift=(running?5:3.6)*(1+.15*clamp(depthRatio))/Math.sqrt(mass)*(motion?.lift||1);
 const l=gaitLeg(phase,0,span,height,lift,travelDirection,1),q=gaitLeg(phase,.5,span,height,lift,travelDirection,-1);
 const swing=-travelDirection*Math.cos(phase)*(.55+.45*horizontal);
 const arm=(running?31:19)/Math.sqrt(mass)*(motion?.swing||1),base=(guarded?34:running?24:12)+(guarded?(motion?.guard||0):0),bend=guarded?57:running?49:16;
 const targets={0:(running?19:5)*travelDirection*(.8+.2*mass)+Math.sin(phase*2)*(running?2.5:1.5)/mass*(motion?.energy||1)+(motion?.bias||0)*.5,
  1:-base+arm*swing,2:-bend-(running?13:7)*l.recovery,
  3:base-arm*swing,4:bend+(running?13:7)*q.recovery,
  5:l.hip,6:l.knee,7:q.hip,8:q.knee};
 for(const [i,a] of Object.entries(targets))r.angles[i]=mix(r.angles[i],a,weight);
}
// Add steps only to free upright travelling spans, never to contact,
// impacts, deliberate aerial motion or authored selling.
function graphLocomotion(anim,f,a,b,r,p){
 if(anim.officiating||anim.to?.blockOf||a.contact||b.contact||r<=0||r>=1)return;
 if(anim.impacts?.some(c=>c.t>=a.t&&c.t<=b.t))return;
 const stage=(a.stage+' '+b.stage).toLowerCase();
 if(/impact|landing|throw|slam|lift|hoist|dive|aerial|tumble|fall|recoil|sell|stagger|roll|climb|apron|top rope|count|cover|submission/.test(stage))return;
 for(const side of ['a','d']){
  const u=a[side],v=b[side],pose=f[side];
  const travel=b.travel&&arenaZone(u)==='floor'&&arenaZone(v)==='floor'&&u.z<1&&v.z<1&&Math.abs(u.angles[0])<35&&Math.abs(v.angles[0])<35;
  const explicitRun=b.runSide===side&&standingPlant(u)&&standingPlant(v);
  if(!travel&&!explicitRun&&(!standingPlant(u)||!standingPlant(v)||u.face!==v.face))continue;
  const dx=v.x-u.x,dy=v.y-u.y,distance=Math.hypot(dx,dy);
  if(distance<6)continue;
  const span=(b.t-a.t)*anim.duration;
  const running=explicitRun||!travel&&(/run|charge|sprint|rebound/.test(stage)||distance/Math.max(span,1)>.115);
  const phase=(distance*p/motionStride(running,anim.motions?.[side]))*Math.PI*2;
  const ramp=Math.min(1,distance*p/5,distance*(1-p)/5);
  if(explicitRun&&u.face!==v.face){
   const turn=Math.min(.25,150/Math.max(1,span)),q=clamp(r/turn);
   pose.face=q<.5?u.face:v.face;pose.turn=Math.max(.3,Math.abs(2*q-1));
  }
  const direction=Math.abs(dx)>Math.abs(dy)*.35&&dx*pose.face<0?-1:1;
  gaitAngles(pose,phase,ramp*ramp*(3-2*ramp),running,direction,Math.abs(dy)/distance,!explicitRun,anim.statures?.[side],anim.bodyMasses?.[side],anim.motions?.[side]);
 }
}
// Motion warping for a free opening approach into a grounded hold/strike.
// Arrive just before the authored setup key, then settle into its exact
// stance. Never retime the key, hit cue, or a protected surface transition.
function approachWarp(anim,f,a,b,r,index){
 if(index!==1||!anim.liveHandover||!anim.to||anim.officiating||anim.to.blockOf||anim.to.counterOf||anim.to.reverse||
    anim.outsideEnd||anim.topEnd||anim.groundEnd||a.contact||!b.contact||r<=0||r>=1||
    anim.impacts?.some(c=>c.t>=a.t&&c.t<b.t))return;
 if(/rope|corner|turnbuckle|apron|springboard|outside|floor|dive|aerial|top_|crowd|taunt|stall|climb/.test(anim.to.id+' '+anim.desc.clip))return;
 if(!['a','d'].every(k=>standingPlant(a[k])&&standingPlant(b[k])&&a[k].face===b[k].face))return;
 const span=(b.t-a.t)*anim.duration;
 const distance=Math.max(...['a','d'].map(k=>Math.hypot(b[k].x-a[k].x,b[k].y-a[k].y)));
 // Only substantial approaches with time for at least one readable step.
 if(distance<15||span<220)return;
 // Retain the original travel at either endpoint. A mild advance is
 // blended in and out; no teleport, change of path, or new event.
 const normal=ease(r),arrival=.86,travel=ease(clamp(r/arrival)),advance=mix(normal,travel,.78);
 for(const k of ['a','d']){
  const u=a[k],v=b[k],pose=f[k],dx=v.x-u.x,dy=v.y-u.y,dist=Math.hypot(dx,dy);
  if(dist<8)continue;
  pose.x=mix(u.x,v.x,advance);pose.y=mix(u.y,v.y,advance);
  const running=dist/Math.max(1,span*arrival)>.115,dir=Math.abs(dx)>Math.abs(dy)*.35&&dx*u.face<0?-1:1;
  const stride=motionStride(running,anim.motions?.[k]),phase=dist*advance/stride*Math.PI*2;
  // Fade feet back to the authored setup as contact is established.
  // The arms stay entirely authored so the grip acquisition is unchanged.
  const ramp=ease(clamp(dist*advance/4))*ease(clamp((1-r)/.34));
  const gait={...pose,angles:pose.angles.slice()};
  gaitAngles(gait,phase,ramp,running,dir,Math.abs(dy)/dist,true,anim.statures?.[k],anim.bodyMasses?.[k],anim.motions?.[k]);
  for(const j of [5,6,7,8])pose.angles[j]=gait.angles[j];
 }
}
// Translate safe open-ring clips as a pair, preserving their contact
// geometry and real handover. Held exchanges inherit the previous
// location, while free exchanges gradually travel across the canvas.
function stageRingExchange(anim,index=0){
 const n=anim.to,start=anim.seq[0];
 if(!n||anim.officiating||anim.outsideEnd||anim.topEnd||anim.groundEnd||n.zone!=='standing'||!start)return;
 if(/rope|corner|turnbuckle|apron|springboard|outside|floor|dive|aerial|top_|crowd|taunt|stall/.test(n.id+' '+anim.desc.clip))return;
 if(!standingPlant(start.a)||!standingPlant(start.d))return;
 const keys=anim.seq.slice(1),all=keys.flatMap(q=>[q.a,q.d]);
 if(!all.length||all.some(q=>arenaZone(q)!=='ring'||Math.abs(q.x)>76||q.y< -43||q.y>30||q.z>6))return;
 const first=keys[0],cx=(start.a.x+start.d.x)/2,cy=(start.a.y+start.d.y)/2;
 const bx=(first.a.x+first.d.x)/2,by=(first.a.y+first.d.y)/2;
 const free=!start.contact&&!first.contact;
 const targetX=Math.sin(index*.57)*29,targetY=Math.sin(index*.41+1.2)*27;
 const dx=clamp(cx-bx+(free?clamp(targetX-cx,-12,12):0),-85-Math.min(...all.map(q=>q.x)),85-Math.max(...all.map(q=>q.x)));
 const dy=clamp(cy-by+(free?clamp(targetY-cy,-13,13):0),-46-Math.min(...all.map(q=>q.y)),31-Math.max(...all.map(q=>q.y)));
 if(Math.abs(dx)+Math.abs(dy)<.5)return;
 anim.seq=[start,...keys.map(q=>({...q,a:{...copy(q.a),x:q.a.x+dx,y:q.a.y+dy},d:{...copy(q.d),x:q.d.x+dx,y:q.d.y+dy}}))];
 gripSelections.delete(anim);
}
// A botch is not a landed graph action. Its visual-only clip starts from
// the actual held pose and finishes at the engine's reset surface.
// The balcony stunt is a separate presentation sequence, not a graph
// move. Each narrated phase carries the same venue geometry and poses.
function balconyClip(previous,side,phase,scene=null){
 const start=F(0,copy(previous.a),copy(previous.d),'','Previous position');
 const a=start.a,d=start.d,aw=arenaWorld(a),dw=arenaWorld(d);
 const flank=scene?.flank||(arenaZone(d)==='floor'?Math.sign(dw.x-485):arenaZone(a)==='floor'?Math.sign(aw.x-485):Math.sign((aw.x+dw.x)/2-485))||1;
 const site={flank,depth:322,height:48};
 const at=(o,y,p,z=0,rot=0,face=-flank)=>arenaRoot(485+flank*o,y,p,face,z,rot);
 const deck=at(340,322,'guard',48),base=at(365,303,'guard',0,0,flank);
 const target=at(260,350,'guard',0,0,flank);
 const clear=at(250,376,'guard',0,0,flank);
 let seq=[],duration=1850,impacts=[];
 if(phase==='approach'){
  const route=(r,k,i)=>{
   const w=arenaWorld(r),zone=arenaZone(r),y=clamp(w.y,175,400),dir=flank;
   const o=k==='a'?365:260,dy=k==='a'?303:350;
   if(i===0)return zone==='ring'?at(174,y,'guard',0,0,dir):copy(r);
   if(i===1)return zone==='ring'?at(205,y,'tuck',1,0,dir):copy(r);
   if(i===2)return zone==='ring'?at(242,y,'halfKneel',0,0,dir):copy(r);
   if(i===3){const opposite=Math.sign(w.x-485)!==flank&&zone==='floor';return opposite?arenaRoot(w.x,455,'run',dir):at(250,dy,'guard',0,0,dir);}
   if(i===4){const opposite=Math.sign(w.x-485)!==flank&&zone==='floor';return opposite?at(250,455,'run',0,0,dir):at(o,dy,'guard',0,0,dir);}
   return k==='a'?base:target;
  };
  seq=[.12,.24,.36,.57,.78,1].map((t,i)=>({...F(t,route(a,'a',i),route(d,'d',i),'',i<3?'Leave the ring towards the aisle':'Move towards the balcony'),travel:i>=3}));
  duration=3100;
 }else if(phase==='climb'){
  seq=[F(.18,base,target,'','Reach the balcony access'),F(.37,at(365,303,'climbPull',15,0,flank),target,'','Climb to the gallery'),F(.58,at(365,303,'climbStep',32,0,flank),target,'','Climb to the gallery'),F(.75,at(358,316,'halfKneel',48),target,'','Step onto the balcony'),F(.90,deck,target,'','Reach the balcony rail'),F(1,deck,target,'','Balance on the balcony')];
  duration=2500;
 }else{
  const failed=phase!=='landed',landing=at(failed?305:265,failed?350:354,'flat',0,flank*62);
  const victim=failed?clear:at(265,354,'flat',0,-flank*55,flank);
  const after=failed?landing:at(285,365,'halfKneel');
  seq=[F(.15,deck,target,'','Balance at balcony rail'),F(.32,at(329,322,'ropeCrouch',52),target,'','Commit to balcony jump'),F(.49,at(315,335,'spread',59,-flank*15),failed?clear:target,'','Leave balcony above aisle'),F(.65,at(failed?308:286,345,'fall',30,flank*38),failed?clear:target,'',failed?'Fall short of opponent':'Descend towards opponent'),F(.80,landing,victim,'',failed?'Botched balcony landing':'Balcony dive impact'),F(1,after,victim,'',failed?'Attacker stays down; opponent clear':'Recover on the floor')];
  impacts=[{t:.80,kind:'landing',victim:failed?'a':'d',owner:failed?'d':'a',power:.90}];duration=2200;
 }
 return {from:null,to:{id:'visual_balcony',zone:'outside',family:'balcony'},lead:side,desc:{clip:'balcony:'+phase},seq:[start,...seq],duration,impacts,balcony:{...site,phase}};
}
function botchClip(previous,id,side,outside){
 if(id==='balcony')return balconyClip(previous,side,'botched');
 const n=G.A[id],start=F(0,copy(previous.a),copy(previous.d),'','Previous position');
 const a=start.a,d=start.d,aw=arenaWorld(a),dw=arenaWorld(d);
 const sign=aw.x<485?-1:1,dir=a.face||1;
 const floorSide=arenaZone(d)==='floor'?(dw.x<485?-1:1):sign;
 const floorY=clamp(Math.max(aw.y,dw.y),345,405);
 const floor=(offset,dy,pose,z=0,rot=0)=>arenaRoot(485+floorSide*offset,floorY+dy,pose,floorSide,z,rot);
 const ring=(r,pose,dx=0,dy=0,z=0,rot=0)=>R(clamp(r.x+dx,-88,88),clamp(r.y+dy,-51,35),z,pose,r.face,rot);
 const aerial=/^ar_|^dv_|^sp_|balcony/.test(id),dive=/^dv_|balcony/.test(id),superplex=/^sp_/.test(id);
 let seq,impact=.77;
 if(dive){
  const victim=floor(280,-22,'guard'),clear=floor(277,32,'guard');
  const launch=arenaZone(a)==='floor'?floor(253,-10,'crouch'):R(a.x,a.y,Math.max(a.z,0),'ropeCrouch',dir);
  const land=floor(294,4,'sideDown',0,floorSide*60);
  seq=[F(.23,launch,victim,'','Set for attempted dive'),F(.43,floor(223,-7,'tuck',28,floorSide*65),clear,'','Mistimed launch'),F(.61,floor(268,0,'fall',19,floorSide*85),clear,'','Lose control in flight'),F(impact,land,clear,'','Botched dive lands on floor'),F(1,land,clear,'','Recover after mistake')];
 }else if(aerial){
  const clear=ring(d,'guard',-dir*8,18),land=ring(a,'sideDown',dir*14,7);
  const spin=id==='ar_450'?220:id==='ar_shooting_star'?-195:superplex?105:45;
  seq=[F(.20, R(a.x,a.y,a.z,'ropeCrouch',dir),d,'','Unsteady footing'),F(.43,ring(a,'tuck',dir*6,1,26,spin*.55),clear,'','Mistimed aerial launch'),F(.62,ring(a,'fall',dir*12,5,11,spin),clear,'','Lose balance in flight'),F(impact,land,clear,'','Botched aerial landing'),F(1,land,clear,'','Attacker stays down')];
 }else{
  const at=(r,pose,dx=0,dy=0,z=0,rot=0)=>outside?floor(r===a?265:288,dy,pose,z,rot):ring(r,pose,dx,dy,z,rot);
  const clear=at(d,'guard',dir*8,20),land=at(a,'sideDown',-dir*7,-4);
  seq=[F(.22,at(a,'crouch',0,-8),at(d,'grab',0,2),'','Attempt setup'),F(.44,at(a,'lift',0,-6),at(d,'guard',0,4),'','Grip or footing gives way'),F(.61,at(a,'fall',-dir*5,-5,5,dir*23),clear,'','Attacker loses balance'),F(impact,land,clear,'','Botched move landing'),F(1,land,clear,'','Recover after mistake')];
 }
 return {from:null,to:{id:'visual_botch',zone:outside?'outside':'mat',family:'botch'},lead:side,desc:{clip:'botch:'+id},seq:[start,...seq],duration:1850,impacts:[{t:impact,kind:'landing',victim:'a',owner:'d',power:.69}]};
}
// MA9: only sustained holds receive a resistance beat. It never changes
// the selected controlling hand, the trapped limb, or either root.
function holdResistance(anim,f,a,b,r){
 const type=f.contact,id=anim.to?.counterOf||anim.to?.blockOf||anim.to?.id||'',clip=anim.desc?.clip||'';
 const hold=anim.terminalSubmission||anim.to?.family==='submission'||anim.to?.family==='rest'||
  /^(sm_|rs_)/.test(id)||/^(coverage|individual):(?:sm_|rs_)/.test(clip)||
  ['mat_hold','target_hold','submission_set'].includes(id);
 if(!hold||anim.officiating||!f.grip||f.strength<.65||!type||type==='strike'||
    !['ground-head','ground-arm','ground-leg','ground-back','head','arm','leg','wrist','upper-body','front-facelock'].includes(type)||
    a.contact!==b.contact||(a.owner||'a')!==(b.owner||'a')||r<=0||r>=1)return;
 const actor=f.owner==='d'?f.d:f.a,victim=f.owner==='d'?f.a:f.d;
 if(actor.z>2||victim.z>2||arenaZone(actor)!=='ring'||arenaZone(victim)!=='ring')return;
 // Alternate strain and relaxation; the clip stays deterministic when
 // paused or scrubbed. The actual hold/escape outcome remains unchanged.
 const envelope=Math.sin(Math.PI*r)**2;
 const phase=.5+.5*Math.sin((a.t+(b.t-a.t)*r)*Math.PI*5);
 f.holdResistance={weight:envelope*(.58+.42*phase),kind:/leg/.test(type)?'leg':/arm|wrist/.test(type)?'arm':'upper'};
}
function at(anim,t){
 let i=1;while(i<anim.seq.length-1&&t>anim.seq[i].t)i++;
 const a=anim.seq[i-1],b=anim.seq[i],r=clamp((t-a.t)/(b.t-a.t)),p=ease(r),{q,strength,same}=contactAt(anim,a,b,p);
 // Held grips keep limbs nearly locked so hands stay on the opponent.
 const lag=same&&a.contact&&a.contact!=='strike'?.35:1;
 const key=r>=1?b:a;
 const f={a:interpStaggered(a.a,b.a,r,lag),d:interpStaggered(a.d,b.d,r,lag),contact:q.contact,owner:q.owner||'a',strength,stage:key.stage,contactClip:q.contactClip||anim.desc.clip};
 // Turn round through a narrow profile (about 170ms) instead of mirroring in
 // one frame; face itself still switches at the midpoint.
 for(const k of ['a','d'])if(a[k].face!==b[k].face){const half=Math.min(.5,85/Math.max(1,(b.t-a.t)*(anim.duration||1500))),off=Math.abs(p-.5);if(off<half)f[k].turn=Math.max(.3,off/half);}
 // Only the first free span of an actual handover is eligible; avoid
 // protected grips, failed attempts, officiating and authored impacts.
 if(anim.liveHandover&&i===1&&!anim.officiating&&!anim.to?.blockOf&&!a.contact&&!b.contact&&!anim.impacts?.some(c=>c.t>=a.t&&c.t<=b.t)){
  blendHandoverPose(a.a,b.a,r,f.a);blendHandoverPose(a.d,b.d,r,f.d);
 }
 // Finish the failed aerial rotation without rewinding an entire flip.
 if(/^(aerialFailure|diveFailure):/.test(anim.desc.clip)&&a.stage==='Target is clear'&&b.aerialImpact){
  const delta=((b.a.rot-a.a.rot+540)%360+360)%360-180;
  f.a.rot=r>=1?b.a.rot:((a.a.rot+delta*p+540)%360+360)%360-180;
 }
 // Plant only a foot grounded at nearly the same point in both keys.
 sellRecovery(anim,f,a,b,r,lag);
 recoveryAction(anim,f,a,b,r,lag);
 graphLocomotion(anim,f,a,b,r,p);
 approachWarp(anim,f,a,b,r,i);
 // Attach identity-specific proportions before reaction/IK and plant
 // targets. Never mutate the shared authored keyframes.
 if(anim.statures){f.a=sizedPose(f.a,anim.statures.a);f.d=sizedPose(f.d,anim.statures.d);}
 if(anim.bodyWidths){
  for(const side of ['a','d'])if(Number.isFinite(anim.bodyWidths[side]))f[side].bodyWidth=clamp(anim.bodyWidths[side],8,20);
 }
 const sizedKey=k=>anim.statures?{...k,a:sizedPose(k.a,anim.statures.a),d:sizedPose(k.d,anim.statures.d)}:k;
 if(anim.ropeContact){
  f.ropeContact=anim.ropeContact;
  f.ropeWeight=ease(clamp(t/.52));
 }
 f.plants=plantedTargets(sizedKey(a),sizedKey(b),p);
 if(!f.contact)f.environmentSupport=environmentSupportAt(anim,a,b,p);
 if(f.contact&&f.contact!=='strike'&&f.strength>0)f.grip=gripFor(anim,q===a?i-1:i);
 holdResistance(anim,f,a,b,r);
 return applyReaction(anim,liftLoadAction(anim,weightAction(anim,f,a,b,r),a,b,r),t);
}
// Hit-stop: freeze the pose briefly on each strong impact. The clip's total
// duration is unchanged (motion between impacts is played slightly faster),
// so engine scheduling built on rigDuration is unaffected.
function hitStopPlan(anim){
 // Cache per impacts array: impacts are attached after build().
 if(anim._stopsFor===anim.impacts&&anim._stops!==undefined)return anim._stops;anim._stopsFor=anim.impacts;
 const imp=(anim.impacts||[]).filter(c=>c.power>.35&&c.t>0&&c.t<1).sort((x,y)=>x.t-y.t);
 if(!imp.length||!(anim.duration>0))return anim._stops=null;
 let holds=imp.map(c=>Math.min(c.broadcast ? .1 : .08,(c.broadcast?.holdMs||(55+55*c.power))/anim.duration));const H=holds.reduce((s,h)=>s+h,0);if(H>.2)holds=holds.map(h=>h*.2/H);
 const s=1-holds.reduce((x,h)=>x+h,0),stops=[];let raw=0,out=0;
 imp.forEach((c,k)=>{raw+=(c.t-out)*s;out=c.t;stops.push({t:c.t,raw,hold:holds[k],power:c.power,kind:c.kind});raw+=holds[k];});
 return anim._stops={s,stops};
}
function hitStopTime(anim,u){
 const plan=hitStopPlan(anim);if(!plan)return u;
 let raw=0,out=0;
 for(const st of plan.stops){if(u<st.raw)return out+(u-raw)/plan.s;if(u<st.raw+st.hold)return st.t;raw=st.raw+st.hold;out=st.t;}
 return Math.min(1,out+(u-raw)/plan.s);
}
// Map authored cue time to the raw playback clock, including cues
// without a freeze. All consumers see the same impact onset.
function cuePlaybackTime(anim,t){
 const plan=hitStopPlan(anim);if(!plan)return t;
 let raw=0,out=0;
 for(const st of plan.stops){
  if(t<=st.t)return raw+(t-out)*plan.s;
  raw=st.raw+st.hold;out=st.t;
 }
 return Math.min(1,raw+(t-out)*plan.s);
}
// Active hold at raw progress u, for camera shake: {power, kind, age 0..1} or null.
function hitStopActive(anim,u){
 const plan=hitStopPlan(anim);if(!plan)return null;
 for(const st of plan.stops)if(u>=st.raw&&u<st.raw+st.hold)return{power:st.power,kind:st.kind,age:(u-st.raw)/st.hold};
 return null;
}
const deg=Math.PI/180;
const V=(x,y)=>({x,y});const addV=(a,b)=>V(a.x+b.x,a.y+b.y);
const seg=(angle,len,up=false)=>V(Math.sin(angle*deg)*len,Math.cos(angle*deg)*len*(up?-1:1));
function poseStature(r){return Number.isFinite(r?.stature)?clamp(r.stature,.90,1.12):1;}
function sizedPose(r,stature){return Number.isFinite(stature)?{...r,stature:poseStature({stature})}:r;}
function limbLengths(l){return [Math.hypot(l[1].x-l[0].x,l[1].y-l[0].y),Math.hypot(l[2].x-l[1].x,l[2].y-l[1].y)];}
function skeleton(r){
 const size=poseStature(r);
 const [torso,ls,le,rs,re,lh,lk,rh,rk]=r.angles;const o=V(240+r.x,146+r.y-Math.max(0,r.z));
 const trans=p=>{let x=p.x*r.face*(r.turn??1)*size,y=p.y*size;const t=r.rot*deg;return V(o.x+x*Math.cos(t)-y*Math.sin(t),o.y+x*Math.sin(t)+y*Math.cos(t))};
 const hip=V(0,0),shoulder=seg(torso,13,true),head=addV(shoulder,seg(torso,8,true));
 const arm=(sign,s,e)=>{const start=addV(shoulder,V(sign*5,0)),elbow=addV(start,seg(s,8)),hand=addV(elbow,seg(s+e,7));return [start,elbow,hand].map(trans)};
 const leg=(sign,h,k)=>{const start=V(sign*3,0),knee=addV(start,seg(h,8)),foot=addV(knee,seg(h+k,8));return [start,knee,foot].map(trans)};
 const s={hip:trans(hip),shoulder:trans(shoulder),head:trans(head),arms:[arm(-1,ls,le),arm(1,rs,re)],legs:[leg(-1,lh,lk),leg(1,rh,rk)],ground:V(240+r.x,146+r.y),r};
 // The authored z is clearance above the local support plane. Anchor the
 // lowest part of the articulated body rather than guessing pelvis height.
 // This works for standing, kneeling, bridging, prone and inverted poses.
 const delta=s.ground.y-Math.max(0,r.z)-supportBottom(s);
 for(const p of [s.hip,s.shoulder,s.head,...s.arms.flat(),...s.legs.flat()])p.y+=delta;
 return s;
}
function supportBottom(s){
 return Math.max(s.head.y+6.5,s.shoulder.y+7,s.hip.y+6,
  ...s.arms.flat().map(p=>p.y+2.5),...s.legs.flat().map(p=>p.y+3));
}
function nearestHand(s,target){return s.arms.reduce((a,b)=>Math.hypot(a[0].x-target.x,a[0].y-target.y)<Math.hypot(b[0].x-target.x,b[0].y-target.y)?a:b)}
// Presentation handovers use the existing two-bone solver, without
// changing the skeleton's limb lengths or the simulation's positions.
function presentationHandContact(a,b,weight=1){
 if(!a||!b)return null;
 const u=a.arms[1],v=b.arms[1],ra=limbLengths(u).reduce((n,x)=>n+x,0),rb=limbLengths(v).reduce((n,x)=>n+x,0);
 const dx=v[0].x-u[0].x,dy=v[0].y-u[0].y,d=Math.hypot(dx,dy);
 if(d>ra+rb-.1)return null;
 const lo=Math.max(0,d-rb+.05),hi=Math.min(d,ra-.05),along=clamp(d*.5,lo,hi),t=d>1e-6?along/d:.5;
 const target=V(u[0].x+dx*t,u[0].y+dy*t);
 for(const arm of [u,v]){const h=arm[2],w=clamp(weight,0,1);solveArm(arm,V(mix(h.x,target.x,w),mix(h.y,target.y,w)));}
 return {x:(u[2].x+v[2].x)/2,y:(u[2].y+v[2].y)/2,residual:Math.hypot(u[2].x-v[2].x,u[2].y-v[2].y)};
}
// Open-hand barrier contact uses the same bounded two-bone solve,
// but aims at the opposing wrestler's shoulder rather than their hand.
function presentationArmTarget(s,target,weight=1){
 if(!s||!target)return null;
 const arm=s.arms[1],h=arm[2],w=clamp(weight,0,1);
 return solveArm(arm,V(mix(h.x,target.x,w),mix(h.y,target.y,w)));
}
// The shared three-person clips use the visible bones, not centre-to-centre
// distance. Preserve segment lengths and only adjust the performer during
// the authored engagement window. Rigid contact uses the actual elbow,
// forearm or shoulder; reaching limbs use the two-bone solver.
function presentationTandemContact(source,opponent,feature,targetName,weight=1){
 const w=clamp(weight,0,1);
 const target=targetName==='head'?opponent.head:targetName==='hip'?opponent.hip:
  targetName.startsWith('wrist')?opponent.arms[Number(targetName.at(-1))][2]:
  targetName.startsWith('chest')?V(mix(opponent.arms[Number(targetName.at(-1))][0].x,opponent.hip.x,.35),mix(opponent.arms[Number(targetName.at(-1))][0].y,opponent.hip.y,.35)):
  opponent.arms[Number(targetName.at(-1))][0];
 const limb=s=>feature==='boot'?s.legs[1]:s.arms[1];
 const endpoint=s=>feature==='shoulder'?s.arms[1][0]:feature==='forearm'?V((s.arms[1][1].x+s.arms[1][2].x)/2,(s.arms[1][1].y+s.arms[1][2].y)/2):limb(s)[2];
 const flexible=feature==='hand'||feature==='boot',anchor=flexible?limb(source)[0]:endpoint(source);
 const dx=target.x-anchor.x,dy=target.y-anchor.y,d=Math.hypot(dx,dy);
 // A two-bone chain has a minimum radius as well as a maximum.
 // Keep a margin at both ends so the contact never requires an
 // impossible fully folded or fully extended joint.
 const [l1,l2]=flexible?limbLengths(limb(source)):[0,0];
 const reach=(l1+l2)*.83,minReach=flexible?Math.abs(l1-l2)+(l1+l2)*.10:0;
 const radial=clamp(d,minReach,reach);
 const original=endpoint(source),fx=original.x-anchor.x,fy=original.y-anchor.y,fd=Math.hypot(fx,fy);
 const ux=d>1e-9?dx/d:fd>1e-9?fx/fd:source.r.face,uy=d>1e-9?dy/d:fd>1e-9?fy/fd:0;
 const correction=(d-radial)*w,shift=Math.abs(correction);
 const r={...source.r,x:source.r.x+ux*correction,y:source.r.y+uy*correction};
 const pose=skeleton(r);
 if(flexible){const l=limb(pose),h=l[2];solveArm(l,V(mix(h.x,target.x,w),mix(h.y,target.y,w)));}
 const p=endpoint(pose);
 return {pose,residual:Math.hypot(p.x-target.x,p.y-target.y),shift};
}
function solveArm(arm,target){
 const [l1,l2]=limbLengths(arm);
 const a=arm[0],dx=target.x-a.x,dy=target.y-a.y,raw=Math.hypot(dx,dy),fallback=l1||1,d=clamp(raw,Math.max(.001,Math.abs(l1-l2)),l1+l2),
  ux=raw>1e-6?dx/raw:(arm[1].x-a.x)/fallback,uy=raw>1e-6?dy/raw:(arm[1].y-a.y)/fallback,
  along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
 const end=V(a.x+ux*d,a.y+uy*d),bend=(arm[1].x-a.x)*(-uy)+(arm[1].y-a.y)*ux>=0?1:-1;
 arm[1]=V(a.x+ux*along-uy*height*bend,a.y+uy*along+ux*height*bend);arm[2]=end;return Math.hypot(end.x-target.x,end.y-target.y);
}
// Two-bone endpoint solve. Retain the authored bend direction and blend
// joint angles, not positions, so both segment lengths remain exact.
function aimLimb(limb,target,l1,l2,weight=1,maxTurn=Math.PI){
 const [a,j,k]=limb,dx=target.x-a.x,dy=target.y-a.y,raw=Math.hypot(dx,dy);
 const fallback=Math.hypot(j.x-a.x,j.y-a.y)||1,d=clamp(raw,Math.max(.001,Math.abs(l1-l2)),l1+l2);
 const ux=raw>1e-6?dx/raw:(j.x-a.x)/fallback,uy=raw>1e-6?dy/raw:(j.y-a.y)/fallback;
 const along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
 const end=V(a.x+ux*d,a.y+uy*d),bend=(j.x-a.x)*(-uy)+(j.y-a.y)*ux>=0?1:-1;
 const joint=V(a.x+ux*along-uy*height*bend,a.y+uy*along+ux*height*bend);
 const angle=(u,v)=>Math.atan2(v.y-u.y,v.x-u.x),delta=(u,v)=>Math.atan2(Math.sin(v-u),Math.cos(v-u));
 const h0=angle(a,j),h1=angle(j,k),d0=delta(h0,angle(a,joint)),d1=delta(h1,angle(joint,end));
 const blend=Math.min(weight,maxTurn/Math.max(1e-9,Math.abs(d0),Math.abs(d1)));
 const q0=h0+d0*blend,q1=h1+d1*blend;
 limb[1]=V(a.x+l1*Math.cos(q0),a.y+l1*Math.sin(q0));
 limb[2]=V(limb[1].x+l2*Math.cos(q1),limb[1].y+l2*Math.sin(q1));
 return Math.hypot(limb[2].x-target.x,limb[2].y-target.y);
}
function standingPlant(r){return r.z<.5&&Math.abs(r.rot)<15&&Math.abs(r.angles[0])<35&&!matPose(r)&&arenaZone(r)==='ring';}
function plantedTargets(a,b,p){
 const result={};
 for(const side of ['a','d']){
  const u=a[side],v=b[side];
  if(!standingPlant(u)||!standingPlant(v)||u.face!==v.face||Math.abs(u.y-v.y)>1.5||Math.abs(u.x-v.x)>5)continue;
  const s=skeleton(u),t=skeleton(v);
  const targets=s.legs.map((l,i)=>{const x=l[2],y=t.legs[i][2];return Math.abs(x.y+3-s.ground.y)<.65&&Math.abs(y.y+3-t.ground.y)<.65&&Math.abs(x.x-y.x)<=2.5?V(mix(x.x,y.x,p),mix(x.y,y.y,p)):null;});
  if(targets.some(Boolean))result[side]=targets;
 }
 return result;
}
function cloneRig(s){return {...s,arms:s.arms.map(l=>l.map(p=>({...p}))),legs:s.legs.map(l=>l.map(p=>({...p})))};}
function supportError(s){return Math.abs(supportBottom(s)-(s.ground.y-Math.max(0,s.r.z)));}
function strikeAim(a,d,clip,weight){
 const p=contactPoints(a,d,'strike',clip),arm=a.arms.find(l=>l[2]===p.end),leg=a.legs.find(l=>l[2]===p.end),limb=arm||leg;
 const old=Math.hypot(p.end.x-p.target.x,p.end.y-p.target.y);
 // Knees, elbows and headbutts retain their authored striking joint.
 if(!limb||weight<=.4||old<=1)return old;
 if(leg&&a.r.z<.5&&Math.abs(limb[2].y+3-a.ground.y)<.65&&Math.abs(p.target.y+3-a.ground.y)>1.5)return old;
 const prev=limb.slice(),support=supportError(a);
 aimLimb(limb,p.target,...limbLengths(limb),weight*clamp((old-1)/3)*clamp((weight-.4)/.6),Math.PI*.38);
 const err=Math.hypot(limb[2].x-p.target.x,limb[2].y-p.target.y);
 if(err>=old-.02||supportError(a)>support+1e-7){limb[1]=prev[1];limb[2]=prev[2];return old;}
 return err;
}
function renderedContact(a,d,type,clip,grip){
 if(!type)return null;const p=contactPoints(a,d,type,clip,grip),end=p.strike?p.end:p.arm[2];
 return Math.hypot(end.x-p.target.x,end.y-p.target.y);
}
function plantFeet(a,d,f,clip,residual){
 if(!f.plants)return residual;
 const actor=f.owner==='d'?d:a,victim=f.owner==='d'?a:d;
 for(const side of ['a','d']){
  const s=side==='a'?a:d,targets=f.plants[side];if(!targets||!standingPlant(s.r))continue;
  for(let i=0;i<2;i++){
   const target=targets[i],l=s.legs[i];if(!target||Math.abs(target.y+3-s.ground.y)>1.5||Math.abs(l[2].y+3-s.ground.y)>1.5)continue;
   // Do not plant a striking leg or the leg being held.
   if(f.contact==='strike'&&s===actor&&l.includes(contactPoints(actor,victim,f.contact,clip).end))continue;
   if(s===victim&&f.contact&&/leg/.test(f.contact))continue;
   const before=Math.hypot(l[2].x-target.x,l[2].y-target.y);if(before<.15||before>6)continue;
   const prev=l.slice(),support=supportError(s),previousContact=renderedContact(actor,victim,f.contact,clip,f.grip);
   const err=aimLimb(l,target,...limbLengths(l),1,Math.PI*.22);
   const next=renderedContact(actor,victim,f.contact,clip,f.grip);
   if(err>before-.05||supportError(s)>support+1e-7||(residual!==null&&next>Math.min(residual,previousContact)+1e-7)){l[1]=prev[1];l[2]=prev[2];}
   else if(residual!==null)residual=next;
  }
 }
 return residual;
}
function contactPoints(a,d,type,clip='',grip=null){
 if(type==='strike'){
  const move=clip.toLowerCase().split(':').at(-1);
  // Namespaced choreography must use the same anatomical contact as the
  // original clips. Select the striking joint, never an arbitrary hand.
  const knee=/knee/.test(move)&&!/stomp|low_blow_tease/.test(move),headbutt=/headbutt/.test(move),elbow=/elbow|forearm|groundstrike|corner_strikes/.test(move)||["probe_strike","cheap_shot"].includes(move),
    foot=/kick|missile|stomp|boot|enzuigiri|low_blow_tease/.test(move)&&!knee,
    low=/bodyshot|gut|rib|shoulders/.test(move)||knee,
    high=/headbutt|elbow|forearm|lariat|clothesline|missile|uppercut|kick|boot/.test(move);
  const target=/knee_stomp|low_blow_tease|leg_kick/.test(move)?d.legs[0][1]:/arm_stomp|arm_elbows/.test(move)?d.arms[0][1]:/eye|thumb|rake|throat|palm|open_slap|enzuigiri/.test(move)?d.head:/body_kick|side_kick/.test(move)?d.hip:low?d.hip:high?d.head:d.shoulder;
  // Only the new dedicated clips override the generic target rules.
  const named=clip.startsWith('coverage:')?move:'';
  const stomp=Object.prototype.hasOwnProperty.call(stompProfiles,clip)||/^gd_(?:knee_|arm_|rib_)?stomp$/.test(move);
  const specificTarget=stomp?stompTarget(d,move):['shouldertackle','lariat','standingdropkick','runningdropkick'].includes(move)?d.shoulder:move==='os_apron_knee'?V((d.hip.x+d.shoulder.x)/2,(d.hip.y+d.shoulder.y)/2):["probe_strike","cheap_shot"].includes(named)?d.head:["short_arm_lariat","corner_charge"].includes(named)?d.shoulder:["body_shot","rib_knee","gd_back_rake","gd_lower_back_knee"].includes(named)?d.hip: /^(st_knee_strike|gd_ground_pound|gd_fist_drop|__none__)$/.test(named)?d.head:/^(st_lariat_standing|rn_lariat)$/.test(named)?d.shoulder:target;
  const limbs=stomp?[a.legs[1][2]]:move==='shouldertackle'?[a.shoulder]:knee?a.legs.map(l=>l[1]):headbutt?[a.head]:elbow?a.arms.map(l=>l[1]):foot?feet(a):a.arms.map(l=>l[2]);
  const end=limbs.reduce((p,q)=>Math.hypot(p.x-specificTarget.x,p.y-specificTarget.y)<=Math.hypot(q.x-specificTarget.x,q.y-specificTarget.y)?p:q);
  return{target:specificTarget,end,strike:true};
 }
 const lock=grip?.type===type?grip:null;
 let target;
 if(type==='wrist'||type==='arm'||type==='ground-arm')target=(d.arms[lock?.targetArm]||nearestHand(d,a.shoulder))[2];
 else if(type==='head'||type==='front-facelock'||type==='ground-head')target=d.head;
 else if(type==='leg'||type==='ground-leg')target=(d.legs[lock?.targetLeg]||d.legs.reduce((p,q)=>Math.hypot(p[1].x-a.shoulder.x,p[1].y-a.shoulder.y)<=Math.hypot(q[1].x-a.shoulder.x,q[1].y-a.shoulder.y)?p:q))[1];
 else if(type==='rear-waist'||type==='body-clinch'||type==='ground-back'||type==='body')target=d.hip;
 else target=d.shoulder;
 const arm=a.arms[lock?.arm]||nearestHand(a,target);return{target,end:arm[0],arm,strike:false};
}
function feet(a){return a.legs.map(l=>l[2])}
function contactSolve(a,d,type,clip='',weight=1,grip=null){
 if(!type)return null;const p=contactPoints(a,d,type,clip,grip);
 if(p.strike)return Math.hypot(p.end.x-p.target.x,p.end.y-p.target.y);
 const old=p.arm.map(q=>({...q})),[l1,l2]=limbLengths(old);solveArm(p.arm,p.target);
 // Release and acquire grips progressively, preserving the two bone
 // lengths by blending the actual joint angles instead of joint positions.
 if(weight<1){
  const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
  const blend=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*weight;
  const first=blend(angle(old[0],old[1]),angle(p.arm[0],p.arm[1])),second=blend(angle(old[1],old[2]),angle(p.arm[1],p.arm[2]));
  p.arm[1]=V(old[0].x+l1*Math.cos(first),old[0].y+l1*Math.sin(first));
  p.arm[2]=V(p.arm[1].x+l2*Math.cos(second),p.arm[1].y+l2*Math.sin(second));
 }
 // The supporting hand of a clinch joins and releases progressively.
 // Fade near reach limits as well as on grip strength; never snap the
 // secondary arm at an arbitrary threshold or pull either root.
 if(weight>.35&&['upper-body','body-clinch','rear-waist'].includes(type)){
  const free=a.arms.find(q=>q!==p.arm),target=V(p.target.x+(free[0].x<p.target.x?-4:4),p.target.y+2);
  const dist=Math.hypot(free[0].x-target.x,free[0].y-target.y);
  const size=poseStature(a.r),influence=ease(clamp((weight-.35)/.65))*ease(clamp((dist/size-1)/2))*ease(clamp((15-dist/size)/3));
  if(influence>0){
   const before=Math.hypot(free[2].x-target.x,free[2].y-target.y),support=supportError(a),saved=free.slice();
   const after=aimLimb(free,target,...limbLengths(free),influence,Math.PI);
   // The primary hand is untouched. Reject a secondary reach that
   // worsens mat support or does not actually close the contact gap.
   if(after>before+1e-7||supportError(a)>support+1e-7){free[1]=saved[1];free[2]=saved[2];}
  }
 }
 return Math.hypot(p.arm[2].x-p.target.x,p.arm[2].y-p.target.y);
}
// A paired pose is a visual constraint, not a second move or a new game
// outcome. Apply only after the primary contact and planted feet settle.
function pairedGrip(f,clip,a,d,residual){
 const type=f.contact,grip=f.grip,weight=f.strength??1;
 if(!grip||!type||type==='strike'||weight<=.25||residual==null||residual>3)return;
 const actor=f.owner==='d'?d:a,victim=f.owner==='d'?a:d;
 const p=contactPoints(actor,victim,type,clip,grip);
 if(!p.arm)return;
 const influence=ease(clamp((weight-.25)/.75))*ease(clamp((3-residual)/2));
 if(influence<=0)return;
 // Preserve the primary contact and floor support. Reach fades before
 // extension runs out, so an impossible secondary grip never drags a root.
 const tryHand=(body,arm,target,amount)=>{
  if(!arm||arm===p.arm)return;
  const lengths=limbLengths(arm),reach=lengths[0]+lengths[1],dist=Math.hypot(target.x-arm[0].x,target.y-arm[0].y);
  const w=amount*ease(clamp((reach-dist)/(reach*.20)))*ease(clamp((dist-Math.abs(lengths[0]-lengths[1]))/(reach*.12)));
  if(w<=0)return;
  const before=Math.hypot(arm[2].x-target.x,arm[2].y-target.y),saved=arm.slice(),support=supportError(body);
  const err=aimLimb(arm,target,...lengths,w,Math.PI);
  if(err>=before-1e-7||supportError(body)>support+1e-7||renderedContact(actor,victim,type,clip,grip)>residual+1e-7){
   arm[1]=saved[1];arm[2]=saved[2];
  }
 };
 // Collar-and-elbow lock-ups are mutual; in held wrist/head control,
 // the defender braces against the controlling arm rather than punching
 // the other wrestler. Restrict to actual standing hold choreography.
 const move=clip.split(':').at(-1);
 const mutual=type==='upper-body'&&move==='lock';
 const brace=['head','front-facelock','wrist','arm'].includes(type)&&/^(headlock|frontFacelock|wrist|wringer|hammer)$/.test(move);
 if((mutual||brace)&&uprightPair(actor,victim)&&actor.r.face!==victim.r.face&&Number.isInteger(grip.replyArm)){
  const arm=victim.arms[grip.replyArm];
  // A controlled wrist must stay exactly where the primary hand holds it.
  if(arm&&(p.target!==arm[2]&&p.target!==arm[1])){
   const target=mutual?p.arm[0]:p.arm[1];
   tryHand(victim,arm,target,influence*(mutual?.90:.68));
  }
 }
 // A grounded or standing submission victim can brace with a free hand.
 // The same support/primary-contact acceptance test applies. In leg
 // holds the hand tries to post near the controlling elbow, never
 // relocates the trapped leg or pulls the body across the mat.
 if(f.holdResistance&&Number.isInteger(grip.replyArm)){
  const arm=victim.arms[grip.replyArm];
  if(arm&&p.target!==arm[2]&&p.target!==arm[1]){
   const target=f.holdResistance.kind==='leg'?p.arm[2]:p.arm[1];
   tryHand(victim,arm,target,influence*.82*f.holdResistance.weight);
  }
 }
 // Once a victim is visibly lifted, let the free hand support the other
 // end of the body. No new vertical motion, no change to impact/release,
 // and no requirement that an unreachable support point be manufactured.
 if(actor.r.z<2&&victim.r.z>=6&&!matPose(actor.r)&&['upper-body','body-clinch','rear-waist','front-facelock'].includes(type)){
  const free=actor.arms.find(l=>l!==p.arm);
  const target=type==='upper-body'||type==='front-facelock'?victim.hip:victim.shoulder;
  tryHand(actor,free,target,influence*.90*ease(clamp((victim.r.z-6)/6)));
 }
}
function uprightPair(a,d){
 return a.r.z<2&&d.r.z<2&&a.hip.y-a.shoulder.y>9&&d.hip.y-d.shoulder.y>9&&Math.abs(a.hip.y-d.hip.y)<9;
}
function bodyGap(a,d){return Math.abs(a.hip.x-d.hip.x);}
// Use painted torso width where available, with a conservative stature
// fallback. The tighter contact envelope preserves intentional clinches;
// unprofiled standard rigs retain the original separation exactly.
function bodySeparation(a,d,base,contact=''){
 if(matPose(a.r)||matPose(d.r))return base;
 const width=r=>Number.isFinite(r.bodyWidth)?clamp(r.bodyWidth,8,20):12*poseStature(r);
 const combined=(width(a.r)+width(d.r))/2;
 return clamp(base+(combined-12)*(contact?contact==='strike'?.35:.20:.75),base-2,base+5);
}
function limitRoot(r,original,dx,dy){
 if(original.z>=5&&original.z<=21&&Math.abs(original.rot)<1){const p=arenaWorld(original);if(Math.abs(Math.abs(p.x-485)-205)<9){r.x=original.x;r.y=original.y;return;}}
 const zone=arenaZone(original),candidate=copy(original);candidate.x=clamp(original.x+dx,-224,224);candidate.y=clamp(original.y+dy,-125,110);
 if(arenaZone(candidate)!==zone){
  // Project a correction only within the original surface, not through ropes.
  let lo=0,hi=1;for(let i=0;i<12;i++){const t=(lo+hi)/2,q={...original,x:mix(original.x,candidate.x,t),y:mix(original.y,candidate.y,t)};if(arenaZone(q)===zone)lo=t;else hi=t;}
  candidate.x=mix(original.x,candidate.x,lo);candidate.y=mix(original.y,candidate.y,lo);
 }
 r.x=candidate.x;r.y=candidate.y;
}
// A short final correction for an engaged, anatomically locked grip.
// Work from the actual hand error after IK, not shoulder-to-target
// distance. Keep the previous solution unless all constraints improve.
function refineGrip(f,clip,a,d,residual){
 const best={a,d,residual},weight=f.strength??1;
 if(!f.grip||f.contact==='strike'||weight<=.85||residual<=2)return best;
 const reverse=f.owner==='d',actor=reverse?d:a,victim=reverse?a:d;
 const ou=reverse?f.d:f.a,ov=reverse?f.a:f.d;
 const p=contactPoints(actor,victim,f.contact,clip,f.grip);
 const dx=p.target.x-p.arm[2].x,dy=p.target.y-p.arm[2].y,dist=Math.hypot(dx,dy);
 if(dist<=2)return best;
 const step=Math.min(4,dist)*ease(clamp((weight-.85)/.15))/dist;
 const grounded=matPose(ov),maxU=grounded?21:18,maxV=grounded?10:18;
 const supports=[supportError(a),supportError(d)];
 const plants=(aa,dd)=>['a','d'].flatMap(side=>(f.plants?.[side]||[]).map((q,i)=>q?Math.hypot((side==='a'?aa:dd).legs[i][2].x-q.x,(side==='a'?aa:dd).legs[i][2].y-q.y):0));
 const before=plants(a,d);
 for(const share of grounded?[1,.85]:[1,.5,0]){
  const u=copy(actor.r),v=copy(victim.r);
  limitRoot(u,ou,clamp(u.x-ou.x+dx*step*share,-maxU,maxU),clamp(u.y-ou.y+dy*step*share,-13,13));
  limitRoot(v,ov,clamp(v.x-ov.x-dx*step*(1-share),-maxV,maxV),clamp(v.y-ov.y-dy*step*(1-share),grounded?-7:-13,grounded?7:13));
  const aa=skeleton(reverse?v:u),dd=skeleton(reverse?u:v);
  if(uprightPair(aa,dd)&&bodyGap(aa,dd)<bodySeparation(aa,dd,10,f.contact)-.01)continue;
  const err=contactSolve(reverse?dd:aa,reverse?aa:dd,f.contact,clip,weight,f.grip);
  if(err>=best.residual-.02||supportError(aa)>supports[0]+1e-7||supportError(dd)>supports[1]+1e-7||plants(aa,dd).some((v,i)=>v>before[i]+1e-7))continue;
  best.a=aa;best.d=dd;best.residual=err;
 }
 return best;
}
// Reach the canvas with one free hand during a named recovery beat.
// Never change the support plane or move a wrestler's root to force it.
function applyRecoveryPost(f,a,d){
 if(!f.recoveryPost||f.contact)return null;
 const result={};
 for(const k of ['a','d']){
  const sk=k==='a'?a:d,weight=f.recoveryPost[k];
  if(!weight||sk.r.z>.5||Math.abs(sk.r.rot)>18)continue;
  const y=sk.ground.y-2.5;
  const candidates=sk.arms.map(arm=>{
   const lengths=limbLengths(arm),reach=lengths[0]+lengths[1],dy=y-arm[0].y;
   const dx=Math.sqrt(Math.max(0,(reach-.1)**2-dy*dy));
   const target=V(clamp(arm[2].x,arm[0].x-dx,arm[0].x+dx),y);
   return{arm,lengths,reach,dy,target,gap:Math.hypot(arm[2].x-target.x,arm[2].y-target.y)};
  }).sort((x,y)=>x.gap-y.gap);
  for(const c of candidates){
   if(Math.abs(c.dy)>=c.reach-.1||c.gap>18*poseStature(sk.r))continue;
   const saved=c.arm.slice(),plane=supportError(sk);
   const error=aimLimb(c.arm,c.target,...c.lengths,weight,Math.PI);
   if(error>c.gap+1e-7||supportError(sk)>plane+1e-7){c.arm[1]=saved[1];c.arm[2]=saved[2];continue;}
   result[k]={error,weight};break;
  }
 }
 return Object.keys(result).length?result:null;
}
function resolveFrame(f,clip=''){
 clip=f.contactClip||clip;
 let ar=copy(f.a),dr=copy(f.d),a=skeleton(ar),d=skeleton(dr);
 const weight=f.strength??1,reverse=f.owner==='d',actor=()=>reverse?d:a,victim=()=>reverse?a:d;
 const raw=f.contact?contactSolve(skeleton(actor().r),skeleton(victim().r),f.contact,clip,1,f.grip):null;
 const u=reverse?dr:ar,v=reverse?ar:dr,ou=reverse?f.d:f.a,ov=reverse?f.a:f.d;
 // Bounded separation only for upright grounded bodies at the same depth.
 // Do not force space between legitimate mat holds, lifts or airborne moves.
 const separate=(min)=>{
  min=bodySeparation(a,d,min,f.contact);
  if(!uprightPair(a,d)||bodyGap(a,d)>=min)return;
  const dir=a.hip.x===d.hip.x?(ar.face===1?-1:1):Math.sign(a.hip.x-d.hip.x),need=(min-bodyGap(a,d))/2;
  limitRoot(ar,f.a,clamp(ar.x-f.a.x+dir*need,-12,12),ar.y-f.a.y);
  limitRoot(dr,f.d,clamp(dr.x-f.d.x-dir*need,-12,12),dr.y-f.d.y);
  a=skeleton(ar);d=skeleton(dr);
 };
 if(!f.contact){
  separate(12);plantFeet(a,d,f,clip,null);
  if(f.ropeContact){
   const single=f.ropeContact==='footBreak',body=single?d:a;
   const ropeY=point(485,151,single?5:13)[1];
   for(const leg of single?[body.legs[1]]:body.legs){
    const target=V(leg[0].x-body.r.face*7,ropeY);
    aimLimb(leg,target,...limbLengths(leg),f.ropeWeight);
   }
  }
  const environmentSupport=applyEnvironmentSupport(f,a,d);
  const recoveryPost=environmentSupport?null:applyRecoveryPost(f,a,d);
  return{a,d,environmentSupport,recoveryPost,raw:null,residual:null,shift:Math.max(Math.hypot(ar.x-f.a.x,ar.y-f.a.y),Math.hypot(dr.x-f.d.x,dr.y-f.d.y))};}
 const p=contactPoints(actor(),victim(),f.contact,clip,f.grip),dx=p.target.x-p.end.x,dy=p.target.y-p.end.y,len=Math.hypot(dx,dy);
 const need=Math.max(0,len-(p.strike?1:14.5*poseStature(actor().r)));
 const cap=p.strike?12:15;
 const x=clamp(dx/(len||1)*need,-cap*2,cap*2)*weight,y=clamp(dy/(len||1)*need,-12,12)*weight;
 // More balanced root adjustment than pulling one performer the entire
 // distance. Vertical correction changes depth, never aerial clearance.
 limitRoot(u,ou,x*.55,y*.55);limitRoot(v,ov,-x*.45,-y*.45);
 a=skeleton(ar);d=skeleton(dr);
 separate(10);
 // Only refine a contact that is actually engaged. Keep the best
 // physically bounded candidate; do not drag a grounded opponent
 // across the mat or change aerial clearance to manufacture a hit.
 let residual=contactSolve(actor(),victim(),f.contact,clip,weight,f.grip);
 if(weight>.85&&residual>3){
  let best={ar:copy(ar),dr:copy(dr),a,d,residual};
  const baseU=copy(u),baseV=copy(v),grounded=matPose(ov),maxU=grounded?21:18,maxV=grounded?10:18;
  const initial=contactPoints(skeleton(baseU),skeleton(baseV),f.contact,clip,f.grip),dx=initial.target.x-initial.end.x,dy=initial.target.y-initial.end.y,dist=Math.hypot(dx,dy)||1;
  const need=Math.max(0,dist-(initial.strike?1:14.5*poseStature(baseU)));
  // Try alternative load distributions, including a deeper stance.
  // The original solution is always retained if none is better.
  for(const share of grounded?[.85,.65,1]:[.5,.75,.25]){
   for(const scale of [1,1.35]){
    const U=copy(baseU),V=copy(baseV),cx=dx/dist*need*scale,cy=dy/dist*need*scale;
    limitRoot(U,ou,clamp(baseU.x-ou.x+cx*share,-maxU,maxU),clamp(baseU.y-ou.y+cy*share,-13,13));
    limitRoot(V,ov,clamp(baseV.x-ov.x-cx*(1-share),-maxV,maxV),clamp(baseV.y-ov.y-cy*(1-share),grounded?-7:-13,grounded?7:13));
    const aa=skeleton(reverse?V:U),dd=skeleton(reverse?U:V);
    if(uprightPair(aa,dd)&&bodyGap(aa,dd)<bodySeparation(aa,dd,10,f.contact)-.01)continue;
    const actor=reverse?dd:aa,victim=reverse?aa:dd,err=contactSolve(actor,victim,f.contact,clip,weight,f.grip);
    if(err<best.residual-.05&&supportBottom(actor)<=actor.ground.y-Math.max(0,actor.r.z)+1.5){best={ar:reverse?V:U,dr:reverse?U:V,a:aa,d:dd,residual:err};}
   }
  }
  ar=best.ar;dr=best.dr;a=best.a;d=best.d;residual=best.residual;
 }
 // Retain the existing solver as fallback. Try a limb-first strike
 // on both the corrected and less-shifted roots; accept only if the
 // anatomical contact, support plane and planted feet do not worsen.
 if(f.contact==='strike'&&weight>.4){
  const shift=(x,y)=>Math.max(Math.hypot(x.r.x-f.a.x,x.r.y-f.a.y),Math.hypot(y.r.x-f.d.x,y.r.y-f.d.y));
  const plantError=(x,y)=>['a','d'].flatMap(side=>(f.plants?.[side]||[]).map((q,i)=>q?Math.hypot((side==='a'?x:y).legs[i][2].x-q.x,(side==='a'?x:y).legs[i][2].y-q.y):0));
  let best={a,d,residual,shift:shift(a,d)};
  const supports=[supportError(a),supportError(d)],plants=plantError(a,d);
  for(const scale of [1,.5,0]){
   let aa,dd;
   if(scale===1){aa=cloneRig(a);dd=cloneRig(d);}
   else{const x=copy(f.a),y=copy(f.d);limitRoot(x,f.a,(ar.x-f.a.x)*scale,(ar.y-f.a.y)*scale);limitRoot(y,f.d,(dr.x-f.d.x)*scale,(dr.y-f.d.y)*scale);aa=skeleton(x);dd=skeleton(y);}
   if(uprightPair(aa,dd)&&bodyGap(aa,dd)<bodySeparation(aa,dd,10,f.contact)-.01)continue;
   const ac=reverse?dd:aa,vi=reverse?aa:dd,initial=contactPoints(ac,vi,'strike',clip);
   if(!ac.arms.some(l=>l[2]===initial.end)&&!ac.legs.some(l=>l[2]===initial.end))continue;
   strikeAim(ac,vi,clip,weight);
   if(supportError(aa)>supports[0]+1e-7||supportError(dd)>supports[1]+1e-7||plantError(aa,dd).some((v,i)=>v>plants[i]+1e-7))continue;
   const err=renderedContact(ac,vi,'strike',clip),s=shift(aa,dd);
   if(err<best.residual-.02||(err<=best.residual+1e-7&&s<best.shift-.05))best={a:aa,d:dd,residual:err,shift:s};
  }
  a=best.a;d=best.d;residual=best.residual;ar=a.r;dr=d.r;
 }
 const refined=refineGrip(f,clip,a,d,residual);
 a=refined.a;d=refined.d;residual=refined.residual;ar=a.r;dr=d.r;
 residual=plantFeet(a,d,f,clip,residual);
 pairedGrip(f,clip,a,d,residual);
 return{a,d,raw,residual,shift:Math.max(Math.hypot(ar.x-f.a.x,ar.y-f.a.y),Math.hypot(dr.x-f.d.x,dr.y-f.d.y))};
}
// Stateless, deterministic particles. Their origin is sampled once from
// the resolved authored impact, not dragged along with the reacting body.
const impactFXCache=new WeakMap();
function impactFXOrigin(anim,c){
 let cache=impactFXCache.get(anim);if(!cache){cache=new Map();impactFXCache.set(anim,cache);}
 if(cache.has(c))return cache.get(c);
 const f=at(anim,c.t),r=resolveFrame(f,anim.desc.clip),victim=r[c.victim],actor=r[c.owner];
 if(!victim||!actor)return null;
 let spot=victim.ground;
 if(c.kind==='strike'){
  const p=contactPoints(actor,victim,'strike',f.contactClip||anim.desc.clip);
  spot=p.target;
 }
 const origin={x:spot.x,y:spot.y,dir:Math.sign(victim.hip.x-actor.hip.x)||actor.r.face||1,zone:arenaZone(victim.r),z:victim.r.z};
 cache.set(c,origin);return origin;
}
function impactFX(anim,rawProgress,reduced=false){
 if(!anim||!Number.isFinite(rawProgress)||rawProgress<0||rawProgress>=1)return [];
 const out=[];
 for(const c of anim.impacts||[]){
  const age=(rawProgress-cuePlaybackTime(anim,c.t))*anim.duration,life=c.broadcast?.fxMs||(c.kind==='landing'?330:280);
  if(age<0||age>=life)continue;
  const o=impactFXOrigin(anim,c);if(!o)continue;
  const p=age/life,alpha=c.power*(1-p);
  if(c.kind==='landing'){
   if(o.zone==='ring'&&o.z<3)out.push({kind:'ripple',x:o.x,y:o.y,rx:8+(reduced?0:23*p)*c.power,ry:2+(reduced?0:6*p),alpha:alpha*(reduced?.12:.38),phase:p});
   continue;
  }
  // The original short impact tick remains for weak strikes and for
  // reduced motion. Sweat is reserved for meaningful landed strikes.
  out.push({kind:'tick',x:o.x,y:o.y,zone:o.zone,alpha:alpha*(reduced?.23:.6),span:4+(reduced?0:4*p)});
  if(reduced||c.power<.5)continue;
  const n=c.power>.75?6:4,seed=Math.round(c.t*100000)+Math.round(o.x*17)+Math.round(o.y*31);
  for(let i=0;i<n;i++){
   const a=spectatorRandom(seed,i),b=spectatorRandom(seed,i+13),vx=o.dir*(5+13*a)*c.power,vy=-4-11*b;
   out.push({kind:'sweat',x:o.x+vx*p,y:o.y+vy*p+10*p*p,zone:o.zone,alpha:alpha*(.4+.4*b),size:i===0&&c.power>.75?2:1});
  }
 }
 return out;
}
function paintImpactFX(effects,layer){
 const selected=effects.filter(e=>layer==='mat'?e.kind==='ripple':e.kind!=='ripple'&&(layer==='ring'?e.zone==='ring':e.zone!=='ring'));
 if(!selected.length)return;
 ctx.save();
 if(layer==='mat'){
  // The canvas ripple is clipped to the actual mat, never the apron.
  const corners=[point(280,151),point(690,151),point(690,413),point(280,413)];
  ctx.beginPath();corners.forEach((q,i)=>i?ctx.lineTo(...q):ctx.moveTo(...q));ctx.closePath();ctx.clip();
 }
 for(const e of selected){
  ctx.globalAlpha=e.alpha;
  if(e.kind==='sweat'){rect(e.x,e.y,e.size,1,'#e2e9e7');}
  else if(e.kind==='tick'){
   line(e.x-e.span,e.y-1,e.x-e.span-2,e.y-3,'#eee0ba');
   line(e.x+e.span,e.y+1,e.x+e.span+2,e.y+3,'#eee0ba');
  }else{
   // Broken concentric pixel arcs read as a short mat compression wave.
   for(let i=0;i<12;i++){
    if(i===2||i===8)continue;
    const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
    line(e.x+e.rx*Math.cos(a),e.y+e.ry*Math.sin(a),e.x+e.rx*Math.cos(b),e.y+e.ry*Math.sin(b),'#d9cfb6');
   }
  }
 }
 ctx.restore();
}
function drawLimb(pts,color,width){
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];
  line(a.x,a.y,b.x,b.y,'#24222a',width+2);line(a.x,a.y,b.x,b.y,color,width);
  if(width>=4)line(a.x-.8,a.y-.5,b.x-.8,b.y-.5,shade(color,15),1);
 }
 ellipse(pts[1].x,pts[1].y,width*.36,width*.36,color);
}
function torsoPanel(a,b,aw,bw,color){
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
 poly([[a.x+nx*aw/2,a.y+ny*aw/2],[b.x+nx*bw/2,b.y+ny*bw/2],[b.x-nx*bw/2,b.y-ny*bw/2],[a.x-nx*aw/2,a.y-ny*aw/2]],color);
}
// Build once at portrait arrival; drawImage is one operation per wrestler
// per frame, with no portrait sampling or pixel loops in the animation.
function makePortraitHead(pixels){
 if(!Array.isArray(pixels)||![36*40,20*22].includes(pixels.length)||pixels.some(p=>!Number.isInteger(p)||p< -1||p>0xffffff)||pixels.filter(p=>p>=0).length<Math.ceil(pixels.length*.29))return null;
 // Accept the previous texture size during a cached shell/frame update.
 const legacy=pixels.length===20*22,w=legacy?20:36,h=legacy?22:40;
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d');if(!g)return null;
 const out=g.createImageData(w,h);
 for(let i=0;i<pixels.length;i++){const p=pixels[i];if(p<0)continue;const j=i*4;out.data[j]=p>>16;out.data[j+1]=(p>>8)&255;out.data[j+2]=p&255;out.data[j+3]=255;}
 g.putImageData(out,0,0);return c;
}
// Front portrait pixels cannot simply be mirrored to show a rear head.
// Keep the known hairstyle/mask and sample a crown swatch once, at load,
// for people whose portrait provides the only reliable hair colour.
// Long styles extend to the shoulders/back, not just the nape.
const rearHairLengths={long:21,waves:15,braids:23,ponytail:22};
function rearHairLength(style,profile){
 const base=rearHairLengths[style];if(!base)return 0;
 const sampled=Number.isFinite(profile?.length)?profile.length:0;
 return Math.max(base,Math.min(26,sampled));
}
// Explicit rear-view corrections from the 200-wrestler visual review.
// Scoped to the reviewed age; other ages and passed identities are untouched.
// Ash Carter was flagged without a note and is deliberately not guessed.
const REVIEWED_REAR_HEADS=Object.freeze({
 "lyra|young":{"cover":"hair"},
 "juno|young":{"style":"shoulder"},
 "nico|young":{"cover":"full-mask"},
 "otis|middle":{"style":"shoulder"},
 "rocco|middle":{"style":"bald"},
 "nova|young":{"style":"shoulder"},
 "faye|middle":{"style":"jaw"},
 "miro|young":{"style":"jaw"},
 "aisha|middle":{"style":"shoulder"},
 "anya|young":{"style":"shoulder","hair":"#211d26"},
 "ivo|middle":{"hair":"#211d24"},
 "rina|young":{"hair":"#70418c"},
 "priya|middle":{"style":"shoulder"},
 "cass|young":{"style":"jaw"},
 "sylvia|middle":{"style":"shoulder"},
 "kofi|young":{"hair":"#211e23"},
 "nikita|young":{"hair":"#a63338"},
 "jett|young":{"style":"shoulder"},
 "marisol|young":{"style":"shoulder"},
 "gideon|middle":{"style":"bald"},
 "vera|young":{"style":"shoulder"},
 "ari|young":{"style":"jaw"},
 "leandro|young":{"style":"shoulder","hair":"#211d24"},
 "kellan|young":{"hair":"#d5ae67"},
 "sasha|young":{"style":"shoulder"},
 "noelle|middle":{"style":"shoulder"},
 "elodie|middle":{"hair":"#a63338"},
 "cleo|young":{"style":"shoulder"},
 "academy-004|young":{"hair":"#b86635"},
 "academy-006|young":{"cover":"hijab","coverColor":"#704588"},
 "academy-008|young":{"hair":"#a58751"},
 "academy-009|young":{"hair":"#a58751"},
 "academy-012|young":{"style":"jaw"},
 "academy-028|young":{"style":"shoulder","hair":"#d5ae67"},
 "academy-032|young":{"hair":"#397c53"},
 "academy-033|young":{"hair":"#b86635"},
 "academy-034|young":{"style":"jaw"},
 "academy-041|young":{"tips":"#d5ae67"},
 "academy-042|young":{"hair":"#926a48"},
 "academy-044|young":{"style":"shoulder"},
 "academy-049|young":{"hair":"#926a48"},
 "academy-055|young":{"hair":"#b86635"},
 "academy-060|young":{"hair":"#926a48"},
 "academy-068|young":{"style":"shoulder"},
 "academy-070|young":{"style":"jaw"},
 "academy-072|young":{"hair":"#d5ae67"},
 "academy-073|young":{"style":"shoulder"},
 "academy-077|young":{"hair":"#b86635"},
 "academy-078|young":{"style":"shoulder"},
 "academy-079|young":{"hair":"#926a48"},
 "academy-082|young":{"style":"jaw"},
 "academy-083|young":{"hair":"#d5ae67"},
 "academy-090|young":{"style":"jaw"},
 "academy-093|young":{"hair":"#a58751"},
 "academy-096|young":{"style":"jaw"},
 "academy-098|young":{"style":"jaw"},
 "academy-100|young":{"height":4},
 "academy-104|young":{"style":"jaw","hair":"#d5ae67"},
 "academy-108|young":{"style":"jaw"},
 "academy-116|young":{"style":"jaw"}
});
function portraitRearProfile(pixels,look,profile=null){
 const inferred=inferPortraitRearProfile(pixels,look,profile);
 const reviewed=REVIEWED_REAR_HEADS[look?.id+'|'+look?.ageBand];
 if(!reviewed)return inferred;
 const result={...inferred,...reviewed};
 if(look?.explicitHairColor)delete result.hair;
 return result;
}
function inferPortraitRearProfile(pixels,look,profile=null){
 const known=look?.authoredHair===true,styleKnown=look?.authoredHairStyle??known,valid=profile&&/^#[0-9a-f]{6}$/i.test(profile.hair||'');
 if(look?.hairStyle==='bald'&&styleKnown)return {style:'bald'};
 if(profile?.style==='bald'&&!styleKnown)return {style:'bald'};
 const result={};
 // The authored swatch is a verified identity, not a disposable default.
 // A weak or contradictory portrait sample must not replace it. Compare
 // against the age-adjusted swatch so genuine age shading is permitted.
 const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const verified=look?.verifiedHairColor??known;
 if(valid&&!look?.explicitHairColor){
  const c=rgb(profile.hair),fallback=/^#[0-9a-f]{6}$/i.test(look?.hair||'')?rgb(look.hair):null;
  const confidence=profile.confidence;
  const compatible=fallback&&Math.hypot(...c.map((v,i)=>v-fallback[i]))<=70;
  if(verified){
   if(confidence==='high'&&compatible)result.hair=profile.hair;
  }else if(confidence==='high'||confidence==='medium'&&profile.maskSupported===true){
   // An unverified default is not evidence of the actual portrait colour.
   result.hair=profile.hair;
  }
 }
 // Preserve authored hairstyles. Infer loose long hair only from
 // coherent portrait hair below both sides of the face.
 if(profile?.lengthConfidence==='high'&&Number.isFinite(profile.length)&&profile.length>=15){
  if(!styleKnown)result.style='long';
  if(!styleKnown||rearHairLengths[look?.hairStyle])result.length=Math.min(26,profile.length);
 }
 return Object.keys(result).length?result:null;
}
// Presentation-only direction: use the actual resolved floor depth, not
// the left/right mirror flag. Flat grounded bumps retain their authored
// face-up appearance rather than turning the victim's face into hair.
function actionHeadView(s,target,previous='front'){
 if(!target)return 'front';
 if(s.r.z<=2&&matPose(s.r))return 'front';
 const dx=target.x-s.ground.x,dy=s.ground.y-target.y;
 const threshold=Math.max(3,Math.min(10,Math.abs(dx)*.18));
 if(dy>threshold)return 'back';
 if(dy< -threshold||Math.abs(dy)<threshold*.45)return 'front';
 return previous;
}
function paintRearHead(s,look=null,side='w',manager=false){
 const skin=look?.skin||(manager?'#c59a77':side==='w'?'#c99976':'#b47c5c');
 const tones=skinLighting(skin),hair=look?.rearProfile?.hair||look?.hair||(side==='w'?'#443026':'#27242a');
 const rear=look?.rearProfile||{},style=rear.style||look?.hairStyle||'crop',mask=rear.cover==='hair'?false:look?.mask,gear=look?.base||(side==='w'?'#b99447':'#4f769e'),edge='#24222a';
 const theta=Math.atan2(s.head.x-s.shoulder.x,-(s.head.y-s.shoulder.y)),p=look?.physique;
 ctx.save();ctx.translate(Math.round(s.head.x),Math.round(s.head.y));ctx.rotate(theta);ctx.scale(s.r.face*(p?.headWidth||16)/16,(p?.headHeight||18)/18);
 ellipse(0,0,6,7.1,edge);ellipse(0,.6,5.1,6.1,tones.base);
 ellipse(-5,0,1.15,1.8,tones.shadow);ellipse(5,0,1.15,1.8,tones.mid);
 if(rear.cover==='hijab'){
  const fabric=rear.coverColor;
  poly([[-5,-6],[-7,-2],[-7,5],[-9,12],[0,15],[9,12],[7,5],[7,-2],[5,-6],[0,-8]],edge);
  poly([[-4.5,-5.5],[-6,-2],[-6,5],[-8,11],[0,14],[8,11],[6,5],[6,-2],[4.5,-5.5],[0,-7]],fabric);
  line(-4,-3,-3,10,shade(fabric,23),.8);line(4,-3,5,10,shade(fabric,-23),.8);
  ctx.restore();return;
 }else if(rear.cover==='full-mask'){
  ellipse(0,0,6,7.1,edge);ellipse(0,0,5.7,6.8,gear);
  line(0,-6,0,5,shade(gear,-28),.8);ctx.restore();return;
 }else if(style==='jaw'||style==='shoulder'){
  const bottom=style==='jaw'?6.5:13,w=style==='jaw'?6:7;
  ellipse(0,-1.8,w,6,hair);
  poly([[-w,-3],[-w,bottom-2],[-w*.65,bottom],[w*.65,bottom],[w,bottom-2],[w,-3]],hair);
  line(-4,-3,-4,bottom-1,shade(hair,22),.7);line(1,-4,2,bottom-1,shade(hair,-24),.7);
  ctx.restore();return;
 }else if(mask){
  ellipse(0,-.7,5.3,5.9,gear);line(0,-6,0,4,shade(gear,-28),.8);
  line(-2,1,2,1,look?.trim||shade(gear,28),.7);line(-2,3,2,3,look?.trim||shade(gear,28),.7);
 }else if(style!=='bald'){
  const buzz=style==='buzz',curl=['afro','curly'].includes(style);
  ellipse(0,-1.7,curl?6:5.3,curl?6:5.1,hair);
  poly([[-5,-2],[5,-2],[4,2],[2,3],[-2,3],[-4,2]],hair);
  if(buzz){line(-3,-3,3,-3,shade(hair,22),.7);}
  else{line(-3,-4,2,-5,shade(hair,25),.75);line(-2,-1,3,-2,shade(hair,13),.7);}
  if(['mohawk','topknot','spikes'].includes(style)){rect(-1.5,-9,3,5,hair);if(style==='topknot')ellipse(0,-8,3,2.4,hair);}
  if(rear.height){ellipse(0,-5,5.1,4.5+rear.height*.55,hair);line(-2,-9,2,-8,shade(hair,22),.7);}
  if(rear.tips){line(-4,-5,-2,-6,rear.tips,1.4);line(0,-6,2,-5,rear.tips,1.4);line(3,-4,4,-3,rear.tips,1.3);}

 }else ellipse(-1,-2,3.4,3.5,tones.mid);
 line(-2,5,2,5,tones.shadow,.65);
 // Paint the hair AFTER the scalp/neck, otherwise skin shows through.
 const length=rearHairLength(style,look?.rearProfile),hi=shade(hair,23),low=shade(hair,-24);
 if(length){
  const top=mask?4:-5;
  if(style==='long'||style==='waves'){
   const w=style==='waves'?6.8:7.1;
   const shape=[[-5.5,top],[-w,2],[-w-.5,9],[-w, length*.78],[-w*.66,length-1],[-w*.26,length],[0,length-.7],[w*.32,length],[w*.78,length-1],[w+.3,length*.76],[w+.6,9],[w,2],[5.5,top]];
   poly(shape.map(([x,y])=>[x*1.05,y]),edge);poly(shape,hair);
   if(!mask)ellipse(0,-1.8,5.7,5.4,hair);
   for(const [i,x] of [-5,-3,0,3,5].entries()){
    if(style==='waves'){line(x,top+3,x+(i%2?1:-1),7,i%2?hi:low,.7);line(x+(i%2?1:-1),7,x,12,i%2?hi:low,.7);line(x,12,x+(i%2?-1:1),length-2,i%2?hi:low,.7);}
    else line(x,top+3,x*.83,length-2,i%2?hi:low,.65);
   }
  }else if(style==='ponytail'){
   poly([[-2.5,2],[2.5,2],[4.1,9],[3.3,length*.74],[.5,length],[-2.4,length-1],[-3.4,9]],edge);
   poly([[-2,3],[2,3],[3.4,9],[2.7,length*.74],[.5,length-.8],[-1.8,length-1.5],[-2.8,9]],hair);
   line(-1,7,-.7,length-2,hi,.8);line(2,8,1.3,length-3,low,.7);
   rect(-2.6,2,5.2,2,look?.trim||'#727079');
  }else{
   for(const [i,x] of [-4,-1.4,1.4,4].entries()){
    const y=length-(i===0||i===3?1:0);
    line(x,top+2,x*1.25,y,edge,3.5);line(x,top+2,x*1.25,y-1,hair,2.6);
    for(let t=5;t<y-1;t+=3){const u=x*(1+.25*t/y);line(u-1,t,u+1,t+1,hi,.65);line(u+1,t+1,u-1,t+2,low,.65);}
   }
  }
 }
 ctx.restore();
}
function paintPortraitHead(s,look){
 if(!look?.portraitHead)return false;
 const theta=Math.atan2(s.head.x-s.shoulder.x,-(s.head.y-s.shoulder.y));
 ctx.save();ctx.translate(Math.round(s.head.x),Math.round(s.head.y));ctx.rotate(theta);ctx.scale(s.r.face,1);
 const legacy=look.portraitHead.width===20;
 const w=(look.physique?.headWidth||16)*(legacy?1:1.25),h=(look.physique?.headHeight||18)*(legacy?1:1.32);
 // The crown and long hair extend around the fixed head joint. Lift the
 // texture slightly so the lower jaw remains over the animated neck.
 ctx.drawImage(look.portraitHead,-w/2,-h*.57,w,h);ctx.restore();
 return true;
}
// Relative lighting keeps shadow/highlight contrast proportional to the
// actual sampled complexion, rather than subtracting a fixed RGB amount.
function skinLighting(hex){
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const mixTo=(target,t)=>'#'+rgb.map((c,i)=>Math.round(c+(target[i]-c)*t).toString(16).padStart(2,'0')).join('');
 return {base:hex,shadow:mixTo([0,0,0],.19),deep:mixTo([0,0,0],.32),light:mixTo([255,226,195],.20),mid:mixTo([255,226,195],.085)};
}
// Paint tapered, rounded muscle groups along the existing bones. Widths
// are visual only; the solver still owns every joint and contact point.
function contourSegment(a,b,width,kind,tones,far=false,bulk=1){
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
 if(len<.01){ellipse(a.x,a.y,width*.5,width*.5,far?tones.shadow:tones.base);return;}
 const nx=-dy/len,ny=dx/len;
 const point=(t,w)=>V(a.x+dx*t+nx*w,a.y+dy*t+ny*w);
 const upper=kind==='upper',r=width*.5;
 const profile=upper?[[0,.77],[.26,1.04*bulk],[.56,1.0*bulk],[.83,.81],[1,.68]]:[[0,.79],[.30,.94],[.61,.77],[1,.59]];
 const shape=(offset=0)=>[...profile.map(([t,k])=>point(t,r*k+offset)),...profile.slice().reverse().map(([t,k])=>point(t,-r*k-offset))].map(p=>[p.x,p.y]);
 poly(shape(.65),'#24222a');poly(shape(),far?tones.shadow:tones.base);
 // A lit plane and a narrow shaded plane follow the bone, not the
 // screen axes. Keep them inside the contour even on thin forearms.
 const lit=far?tones.base:tones.light,dark=far?tones.deep:tones.shadow;
 const weight=lightPlaneWeight(nx,ny);
 const band=(side,color,amount)=>{
  const q=[[.13,.46],[.34,.78],[.64,.63],[.87,.35]];
  poly([...q.map(([t,k])=>point(t,side*r*k)),...q.slice().reverse().map(([t,k])=>point(t,side*r*k*amount))].map(p=>[p.x,p.y]),color);
 };
 band(1,blendLightColour(dark,lit,weight),.38);band(-1,blendLightColour(lit,dark,weight),.38);
}
function skinLimb(pts,width,tones,far,bulk){
 contourSegment(pts[0],pts[1],width,'upper',tones,far,bulk);
 contourSegment(pts[1],pts[2],width*.94,'lower',tones,far,1);
 ellipse(pts[1].x,pts[1].y,width*.32,width*.30,far?tones.shadow:tones.mid);
}
function torsoAnatomy(s,p,tones,covered,cut,gear){
 const dx=s.shoulder.x-s.hip.x,dy=s.shoulder.y-s.hip.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
 const point=(t,across)=>V(s.hip.x+dx*t+nx*across,s.hip.y+dy*t+ny*across);
 const patch=(pts,color)=>poly(pts.map(([t,x])=>{const q=point(t,x);return [q.x,q.y]}),color);
 const w=p.waist*.5,ch=p.shoulder*.5,sign=nx<0?-1:1;
 const naked=!covered&&cut!=='singlet'&&cut!=='twoPiece';
 if(s.r.actorView==='back'&&naked){
  for(const d of [-1,1])patch([[.88,d*ch*.17],[.91,d*ch*.76],[.60,d*ch*.57],[.42,d*w*.23]],d===sign?tones.shadow:tones.mid);
  patch([[.89,-.55],[.89,.55],[.37,.35],[.37,-.35]],tones.shadow);return;
 }
 // Side planes lend volume to the ribcage under skin or close-fitting gear.
 if(cut==='singlet'){
  patch([[.43,sign*w*.78],[.68,sign*ch*.82],[.93,sign*ch*.84],[.93,sign*ch*.50],[.64,sign*w*.37]],shade(gear,-16));
  patch([[.53,-sign*w*.55],[.88,-sign*ch*.76],[.92,-sign*ch*.42],[.66,-sign*w*.25]],shade(gear,12));
  return;
 }
 if(!naked)return;
 patch([[.43,sign*w*.78],[.69,sign*ch*.86],[.93,sign*ch*.88],[.88,sign*ch*.53],[.62,sign*w*.43]],tones.shadow);
 const strong=p.type==='power'||p.type==='athletic';
 // Separate the pectoral planes; narrower and softer on lean/stocky
 // bodies. Never draw anatomy over covered chests or garment trim.
 for(const d of [-1,1]){
  patch([[.88,d*ch*.12],[.91,d*ch*.72],[.72,d*ch*.69],[.67,d*ch*.19]],d===sign?tones.mid:tones.light);
  if(strong)patch([[.68,d*ch*.16],[.69,d*ch*.66],[.64,d*ch*.48],[.63,d*ch*.15]],tones.shadow);
 }
 if(strong){for(const d of [-1,1])patch([[.58,d*w*.12],[.60,d*w*.51],[.48,d*w*.48],[.46,d*w*.15]],tones.mid);}
}
// One official identity and uniform for the presentation rig and the
// specialised officiating gestures. The face is original pixel artwork,
// not a borrowed wrestler portrait. No simulation or contact changes.
const REF_SKIN=skinLighting('#c79673');
const REF_TROUSERS={base:'#343a46',shadow:'#252a34',deep:'#1b2029',light:'#555e6b',mid:'#414957'};
const REF_SHIRT={base:'#e2e3df',shadow:'#a5adb2',deep:'#747e88',light:'#f5f5ef',mid:'#cbd0d1'};
function refereeSignalPose(v){
 const {x,y,face=1,view='front',kind='watch',count=0,slap=0,check=false}=v;
 const hip=check?-7:-13,shoulder=check?-16:-26,lean=check?5:0;
 const down=kind==='down',p=(a,b)=>down?V(x+face*(10+b),y-2-a):V(x+face*a,y+b);
 let ex=lean+9,ey=hip-2,hx=lean+12,hy=hip-1;
 if(kind==='pin'&&count){const swing=slap<.55?slap/.55:Math.max(0,1-(slap-.55)/.45);ex=lean+8;ey=shoulder-6+Math.round(13*swing);hx=lean+14;hy=Math.round(-22+21*swing);}
 else if(kind==='submission'||kind==='tap'){ex=lean+9;ey=shoulder+3;hx=lean+15;hy=kind==='tap'?-23:-8;}
 else if(kind==='escape'||kind==='break'||kind==='floorCount'){ex=lean+9;ey=shoulder-5;hx=lean+14;hy=shoulder-13;}
 else if(kind==='dq_warning'){ex=lean+10;ey=shoulder-3;hx=lean+17;hy=shoulder-11;}
 else if(kind==='dq_verdict'||kind==='submission_stop'||kind==='submission_verbal'){ex=lean+11;ey=shoulder-7;hx=lean+17;hy=shoulder-15;}
 return {hip:p(0,hip),shoulder:p(lean,shoulder),head:p(lean,shoulder-9),
  arms:[['dq_verdict','submission_stop','submission_verbal'].includes(kind)?[p(lean-5,shoulder+2),p(lean-11,shoulder-7),p(lean-17,shoulder-15)]:[p(lean-5,shoulder+2),p(check?-8:-7,hip-5),p(check?-10:-9,hip-1)],[p(lean+5,shoulder+2),p(ex,ey),p(hx,hy)]],
  legs:check?[[p(-2,hip),p(-9,-3),p(-15,-1)],[p(3,hip),p(9,-2),p(2,-1)]]:[[p(-3,hip),p(-5,-7),p(-5,-1)],[p(3,hip),p(5,-7),p(5,-1)]],
  ground:V(x,y),r:{face,refView:view}};
}
function refereeHead(s,staticHair=false){
 const theta=Math.atan2(s.head.x-s.shoulder.x,-(s.head.y-s.shoulder.y));
 ctx.save();ctx.translate(s.head.x,s.head.y);ctx.rotate(theta);ctx.scale(s.r.face,1);
 const spikes=()=>{if(!staticHair)return;poly([[-6,-7],[-8,-14],[-4,-11],[-4,-17],[-1,-12],[1,-18],[3,-12],[6,-16],[5,-10],[8,-13],[6,-6]],'#302b30');for(let i=0;i<4;i++)line(-5+i*3,-9,-6+i*3,-13-i%2*2,'#6a5c51',.8);};
 // Rear head: no eyes, nose or mouth. The ears and exposed nape
 // preserve the same identity and silhouette as the front artwork.
 if(s.r.refView==='back'){
  poly([[-6,-6],[-4,-9],[3,-9],[6,-6],[6,1],[4,6],[1,8],[-3,7],[-6,3]],'#29272c');
  ellipse(-5,0,1.5,2.1,REF_SKIN.shadow);ellipse(5,0,1.4,2.1,REF_SKIN.base);
  poly([[-4,1],[4,1],[4,4],[2,7],[-2,7],[-4,4]],REF_SKIN.base);
  poly([[-6,-5],[-4,-9],[3,-10],[6,-7],[5,1],[3,4],[-3,4],[-5,1]],'#302b30');
  poly([[-4,-6],[-2,-8],[3,-8],[4,-5],[2,-2],[-3,-1]],'#40373a');
  line(-4,-6,2,-8,'#6a5c51',.8);line(-3,-3,2,-5,'#51463f',.7);line(-2,3,2,3,'#24222a',.8);
  line(-2,6,2,6,REF_SKIN.shadow,.7);spikes();ctx.restore();return;
 }
 // Shaped jaw, ears, swept dark hair, brows, eyes, nose and mouth.
 poly([[-6,-6],[-4,-9],[3,-9],[6,-6],[6,1],[4,6],[1,8],[-3,7],[-6,3]],'#29272c');
 poly([[-5,-5],[-3,-7],[3,-7],[5,-4],[5,2],[3,5],[1,7],[-3,6],[-5,2]],REF_SKIN.base);
 ellipse(-5,0,1.3,2,REF_SKIN.shadow);ellipse(5,0,1.2,1.8,REF_SKIN.base);
 poly([[-4,-4],[-2,-5],[2,-5],[3,-2],[1,1],[-3,1]],REF_SKIN.light);
 poly([[4,-3],[5,1],[3,5],[0,6],[2,2]],REF_SKIN.shadow);
 poly([[-6,-4],[-6,-7],[-3,-10],[3,-10],[6,-7],[5,-3],[2,-6],[-2,-5],[-5,-2]],'#302b30');
 line(-4,-7,2,-9,'#6a5c51',.8);line(-2,-7,3,-8,'#51463f',.7);
 line(-3,-2,-1,-2,'#563b32',.8);line(1,-2,3,-2,'#563b32',.8);
 line(-3,-.5,-1,-.5,'#f0ded0',.8);line(1,-.5,3,-.5,'#f0ded0',.8);
 rect(-2,-1,1,1,'#352a28');rect(2,-1,1,1,'#352a28');
 line(0,0,1,2,REF_SKIN.shadow,.8);line(-1,4,2,4,'#704a3c',.75);
 spikes();ctx.restore();
}
// Seams and folds follow bones, not screen axes.
function clothFrame(a,b){
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
 return (t,n=0)=>V(a.x+dx*t+nx*n,a.y+dy*t+ny*n);
}
function clothMark(frame,t0,n0,t1,n1,color,width=.65){
 const a=frame(t0,n0),b=frame(t1,n1);line(a.x,a.y,b.x,b.y,color,width);
}
function clothTones(base,material='matte'){
 const contrast=material==='leather'?30:material==='satin'?25:15;
 return {base,shadow:shade(base,-contrast),deep:shade(base,-contrast-12),light:shade(base,contrast),mid:shade(base,Math.round(contrast*.45))};
}
function bootDetails(knee,foot,width,base,trim,kind,far,face){
 const f=clothFrame(knee,foot),r=width*.5,c=far?shade(trim,-26):trim;
 clothMark(f,.38,-r*.66,.91,-r*.66,shade(base,25),.7);
 if(kind==='stripe')clothMark(f,.51,r*.30,.91,r*.30,c,1);
 else if(kind==='buckle'){clothMark(f,.59,-r*.55,.59,r*.55,c,1);clothMark(f,.76,-r*.55,.76,r*.55,c,.8);}
 else for(const t of [.55,.68,.81])clothMark(f,t,-r*.36,t+.035,r*.36,shade(base,far?30:58),.65);
 clothMark(f,.95,-r*.62,.95,r*.62,shade(base,35),.7);
 clothMark(f,1,-1.5*face,1,2.8*face,shade(base,-25),.7);
}
function wrestlingCloth(s,p,gear,trim,cut,covered,details){
 const f=clothFrame(s.hip,s.shoulder),w=p.waist*.5,ch=p.shoulder*.5,hip=p.hip*.5,t=clothTones(gear,details.material);
 for(const side of [-1,1]){
  clothMark(f,.06,side*hip*.7,.26,side*w*.74,t.shadow,.8);
  clothMark(f,.10,side*hip*.48,.25,side*w*.51,t.light,.6);
 }
 clothMark(f,.31,-w*.68,.31,w*.68,shade(trim,-25),.65);
 if(cut==='singlet'){
  for(const side of [-1,1]){
   clothMark(f,.43,side*w*.69,.89,side*ch*.76,shade(trim,-15),.8);
   clothMark(f,.49,side*w*.41,.76,side*ch*.43,t.light,.65);
  }
  clothMark(f,.91,-ch*.42,.91,ch*.42,t.shadow,.75);
 }else if(covered||cut==='twoPiece'){
  clothMark(f,.62,-w*.70,.62,w*.70,t.shadow,.75);
  clothMark(f,.76,-ch*.62,.86,-ch*.70,t.light,.7);
  clothMark(f,.76,ch*.62,.86,ch*.70,t.shadow,.7);
 }
}
// Corner managers use the same articulated contour and lighting tools as
// wrestlers. Their clothes are drawn in body-local coordinates and their
// ground anchor remains fixed when applying individual visual stature.
// Ground shadows use the resolved skeleton, not the sprite's airborne origin.
// A few nested ellipses keep the soft edge cheap at both canvas resolutions.
function contactShadowSpec(s,look=null){
 const ground=s.ground,z=Math.max(0,s.r?.z||0),air=clamp(z/30);
 const feet=s.legs.map(l=>l[2]),body=[s.hip,s.shoulder,s.head];
 const span=Math.max(...body.map(p=>p.x))-Math.min(...body.map(p=>p.x));
 const rise=Math.max(...body.map(p=>p.y))-Math.min(...body.map(p=>p.y));
 const flat=clamp((span-rise*.45-2)/15),low=clamp((25-rise)/20);
 const build=clamp(look?.build||((look?.physique?.hip||9.5)/9.5),.78,1.42);
 const footX=(feet[0].x+feet[1].x)/2,bodyX=(s.hip.x+s.shoulder.x+s.head.x)/3;
 const bodyWeight=Math.max(flat,low*.55)*(1-air);
 const groundedX=mix(footX,bodyX,bodyWeight);
 const x=mix(clamp(groundedX,ground.x-22,ground.x+22),ground.x,air);
 const spread=clamp(Math.abs(feet[0].x-feet[1].x)*.26,0,5);
 return {x,y:ground.y+1.5,rx:8*build+spread*(1-flat)+flat*(8+span*.18)+air*4,
  ry:3.1+low*1.1+flat*1.4+air*1.8,alpha:(.30+flat*.10+low*.035)*(1-air*.63),air,flat};
}
function paintContactShadow(s,look=null){
 const q=contactShadowSpec(s,look);
 ctx.save();
 // Ring shadows cannot paint over the vertical apron or outside the mat.
 if(arenaZone({x:s.ground.x-240,y:s.ground.y-146})==='ring'){
  ctx.beginPath();[point(280,151),point(690,151),point(690,413),point(280,413)].forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.clip();
 }
 const ink='#111522';
 for(const [scale,weight] of [[1.28,.18],[1,.29],[.76,.42],[.49,.32]]){
  ctx.globalAlpha=q.alpha*weight;ellipse(q.x,q.y,q.rx*scale,q.ry*scale,ink);
 }
 // Small foot contacts make planted stances heavier without following
 // raised boots or adding a hard shadow to a prone body.
 if(q.air<.08&&q.flat<.55){
  ctx.globalAlpha=.10*(1-q.flat)*(1-q.air);
  for(const leg of s.legs){const f=leg[2];if(Math.abs(f.y+3-s.ground.y)<4)ellipse(f.x,s.ground.y+.5,3.2,1.4,ink);}
 }
 ctx.restore();
}
// Restrained shadows from the overhead rig: only projected onto the mat,
// beneath the ropes and every participant.
// Static venue lighting in world coordinates, before actors and incident
// overlays. Venue colours are intentionally low saturation.
const arenaLightProfiles={
 warehouse:{ambient:.28,edge:.18,key:.14,tint:'255,230,193',fill:'159,180,191'},
 club:{ambient:.30,edge:.16,key:.12,tint:'236,222,255',fill:'175,168,210'},
 ballroom:{ambient:.24,edge:.13,key:.15,tint:'255,239,209',fill:'179,190,206'},
 arena:{ambient:.20,edge:.09,key:.19,tint:'241,249,255',fill:'196,218,234'}
};
function arenaLightProfile(match){
 const base=arenaLightProfiles[venueProfile(match).kind]||arenaLightProfiles.ballroom;
 const reach=clamp(Number(match?.p?.reach??57)/100);
 return {...base,key:base.key*(.85+reach*.25),edge:base.edge*(1.12-reach*.20)};
}
// The centre spill keeps the aisle readable; the far seats and sides
// recede. Applied before the platform so it never darkens the canvas.
function paintArenaAmbient(match){
 const p=arenaLightProfile(match);
 ctx.save();ctx.translate(240,132);ctx.scale(1,.76);
 const g=ctx.createRadialGradient(0,0,40,0,0,265);
 g.addColorStop(0,'rgba(10,14,25,.015)');
 g.addColorStop(.52,'rgba(10,14,25,'+(p.ambient*.42)+')');
 g.addColorStop(1,'rgba(10,14,25,'+p.ambient+')');
 ctx.fillStyle=g;ctx.fillRect(-240,-132/.76,W,H/.76);
 ctx.restore();
}
// Elliptical overhead pool and cool fill. The gradient lives on the mat
// plane, not the camera or viewport; ropes and wrestlers stay crisp.
function paintMatLighting(match){
 const p=arenaLightProfile(match);
 ctx.save();ctx.beginPath();
 [point(280,151),point(690,151),point(690,413),point(280,413)].forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
 ctx.closePath();ctx.clip();
 ctx.translate(232,139);ctx.scale(1,.48);
 const pool=ctx.createRadialGradient(0,0,8,0,0,174);
 pool.addColorStop(0,'rgba('+p.tint+','+p.key+')');
 pool.addColorStop(.46,'rgba('+p.tint+','+(p.key*.42)+')');
 pool.addColorStop(.72,'rgba('+p.fill+',.035)');
 pool.addColorStop(1,'rgba(17,23,36,'+p.edge+')');
 ctx.fillStyle=pool;ctx.fillRect(-232,-139/.48,W,H/.48);
 ctx.restore();
}
// Stable key direction: from above and camera-left. Blend the two
// contour planes continuously so rotating limbs never flicker.
function lightPlaneWeight(nx,ny){return clamp(.5+(-.55*nx-.83*ny)*.5);}
function blendLightColour(a,b,t){
 if(a===b)return a;
 if(!/^#[0-9a-f]{6}$/i.test(a)||!/^#[0-9a-f]{6}$/i.test(b))return t<.5?a:b;
 return '#'+[1,3,5].map(i=>Math.round(mix(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),t)).toString(16).padStart(2,'0')).join('');
}
// A broadcast monitor, not damaged VHS. Cache the stationary texture
// at the native backing resolution; there is no per-frame pixel readback,
// random noise, scanline animation, or geometric distortion.
let crtTexture=null,crtGlow=null,crtEnabled=true;
function setCRT(on){crtEnabled=on!==false;canvas.classList?.toggle('crt-active',crtEnabled);if(!crtEnabled){crtTexture=null;crtGlow=null;}}
function crtOn(){return crtEnabled;}
function buildCRTTexture(width,height,light){
 const surface=document.createElement('canvas');surface.width=width;surface.height=height;
 const g=surface.getContext('2d');if(!g)return null;
 const scale=width/W;
 // Barely visible warm phosphor bias and soft edge falloff.
 g.fillStyle='rgba(231,208,177,.045)';g.fillRect(0,0,width,height);
 g.save();g.translate(width*.5,height*.5);g.scale(1,height/width);
 const edge=g.createRadialGradient(0,0,width*.27,0,0,width*.70);
 edge.addColorStop(0,'rgba(7,11,22,0)');
 edge.addColorStop(.63,'rgba(7,11,22,.055)');
 edge.addColorStop(1,'rgba(7,11,22,'+(light?.22:.28)+')');
 g.fillStyle=edge;g.fillRect(-width*.5,-width*.5,width,width);g.restore();
 // Static scanlines: low contrast and sparse enough to preserve sprites.
 const step=Math.max(2,Math.round(3*scale)),lineHeight=Math.max(1,Math.round(scale*.8));
 g.fillStyle=light?'rgba(9,13,23,.14)':'rgba(9,13,23,.18)';
 for(let y=step-1;y<height;y+=step)g.fillRect(0,y,width,lineHeight);
 // Seeded fine grain is baked once, not regenerated on animation frames.
 let seed=0x4f464649;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const count=light?1400:3000,grain=Math.max(1,Math.round(scale*.6));
 for(let i=0;i<count;i++){
  const x=Math.floor(random()*width),y=Math.floor(random()*height),white=random()>.5;
  g.fillStyle=white?'rgba(255,245,228,.12)':'rgba(8,11,20,.12)';
  g.fillRect(x,y,grain,grain);
 }
 return {surface,width,height,light};
}
function paintCRT(){
 if(!crtEnabled)return;
 const width=canvas.width,height=canvas.height;
 if(!(width>0&&height>0))return;
 const light=!!window.matchMedia?.('(pointer: coarse), (prefers-reduced-motion: reduce), (max-width: 700px)').matches||width<600;
 if(!crtTexture||crtTexture.width!==width||crtTexture.height!==height||crtTexture.light!==light)
  crtTexture=buildCRTTexture(width,height,light);
 ctx.save();ctx.setTransform(1,0,0,1,0,0);
 // The faint, quarter-resolution screen-blended copy is a cheap phosphor
 // halo. Keep it off touch/reduced-motion devices and leave blacks intact.
 if(!light){
  if(!crtGlow){const surface=document.createElement('canvas');crtGlow={surface,g:surface.getContext('2d')};}
  const {surface,g}=crtGlow;
  const gw=Math.max(1,Math.round(width/4)),gh=Math.max(1,Math.round(height/4));
  if(surface.width!==gw||surface.height!==gh){surface.width=gw;surface.height=gh;}
  if(g){
   g.imageSmoothingEnabled=true;g.clearRect(0,0,gw,gh);g.drawImage(canvas,0,0,gw,gh);
   ctx.imageSmoothingEnabled=true;ctx.globalCompositeOperation='screen';ctx.globalAlpha=.055;
   ctx.drawImage(surface,0,0,width,height);
  }
 }
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.imageSmoothingEnabled=false;
 if(crtTexture)ctx.drawImage(crtTexture.surface,0,0);
 ctx.restore();
}
function paintRingShadows(){
 ctx.save();
 ctx.beginPath();[point(280,151),point(690,151),point(690,413),point(280,413)].forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.clip();
 const edges=[[286,157,684,157],[286,407,684,407],[286,157,286,407],[684,157,684,407]];
 for(const [x1,y1,x2,y2] of edges){
  const a=point(x1,y1),b=point(x2,y2);
  ctx.globalAlpha=.045;line(...a,...b,'#101621',4);
  ctx.globalAlpha=.055;line(...a,...b,'#101621',1);
 }
 for(const x of [280,690])for(const y of [151,413]){
  const p=point(x+(x===280?5:-5),y+(y===151?5:-5));
  ctx.globalAlpha=.12;ellipse(p[0],p[1],6,3,'#101621');
 }
 ctx.restore();
}
function manager(s,look,options={}){
 const p=look.physique||{shoulder:11,waist:10,hip:9.5,arm:4,leg:5,stature:1},cut=look.attire?.cut||'open',base=look.base||'#4b5968',trim=look.trim||'#d5cfc4';
 const jacket=clothTones(base,cut==='leather'?'leather':'matte'),skin=skinLighting(look.skin||'#c59a77'),trousers=clothTones('#34343c');
 const between=(a,b,t)=>V(mix(a.x,b.x,t),mix(a.y,b.y,t));
 if(options.shadow!==false)paintContactShadow(s,look);
 ctx.save();ctx.translate(s.ground.x,s.ground.y);ctx.scale(1,p.stature||1);ctx.translate(-s.ground.x,-s.ground.y);
 const leg=(l,far)=>{
  skinLimb(l,p.leg,trousers,far,1);
  const f=clothFrame(l[0],l[1]),g=clothFrame(l[1],l[2]);
  clothMark(f,.15,-p.leg*.18,.84,-p.leg*.16,trousers.light,.65);
  clothMark(g,.12,-p.leg*.15,.88,-p.leg*.15,trousers.mid,.65);
  const end=g(1),toe=g(1,2.6*s.r.face),heel=g(1,-1.8*s.r.face);
  line(heel.x,heel.y,toe.x,toe.y,'#1b1e28',p.leg*.87);
  line(end.x,end.y,toe.x,toe.y,'#686470',1.1);
 };
 const arm=(a,far)=>{
  const vest=cut==='vest'||cut==='checkVest',sleeve=vest?clothTones(cut==='vest'?'#ded5ce':trim):jacket;
  skinLimb(a,p.arm,sleeve,far,1);
  const f=clothFrame(a[1],a[2]),cuff=between(a[1],a[2],.85);
  clothMark(f,.14,-p.arm*.2,.72,-p.arm*.2,sleeve.light,.65);
  clothMark(f,.79,-p.arm*.36,.79,p.arm*.36,cut==='leather'?jacket.deep:'#d3c9b8',.7);
  ellipse(a[2].x,a[2].y,p.arm*.48,p.arm*.45,'#25232a');
  ellipse(a[2].x,a[2].y,p.arm*.36,p.arm*.34,far?skin.shadow:skin.base);
 };
 leg(s.legs[0],true);arm(s.arms[0],true);
 const f=clothFrame(s.hip,s.shoulder),w=p.waist*.5,ch=p.shoulder*.5;
 const patch=(arr,c)=>poly(arr.map(([t,n])=>{const q=f(t,n);return[q.x,q.y]}),c);
 torsoPanel(s.hip,s.shoulder,p.waist+1.5,p.shoulder+1.7,'#25232a');
 torsoPanel(s.hip,s.shoulder,p.waist,p.shoulder,base);
 patch([[.08,w*.88],[.94,ch*.91],[.94,ch*.53],[.30,w*.59]],jacket.shadow);
 patch([[.15,-w*.79],[.92,-ch*.88],[.92,-ch*.58],[.35,-w*.49]],jacket.light);
 const closed=cut==='mandarin'||cut==='shirt'||cut==='leather'||cut==='plaid';
 if(s.r.actorView==='back'){
  clothMark(f,.93,-ch*.38,.93,ch*.38,jacket.deep,.9);
  clothMark(f,.12,0,.86,0,jacket.shadow,.7);
  for(const d of [-1,1])clothMark(f,.79,d*w*.31,.94,d*ch*.82,jacket.light,.65);
 }else if(cut==='roll'){
  patch([[.94,-ch*.46],[.94,ch*.46],[.61,w*.30],[.61,-w*.30]],trim);
  clothMark(f,.85,-ch*.36,.85,ch*.36,shade(trim,-24),.75);
  clothMark(f,.73,-w*.27,.73,w*.27,shade(trim,22),.65);
 }else if(!closed){
  const inner=cut==='tie'||cut==='vest'?'#ddd3c8':cut==='checkVest'?trim:trim;
  patch([[.99,-ch*.47],[.99,ch*.47],[.19,w*.16],[.19,-w*.16]],inner);
  if(cut==='tie'||cut==='vest'){patch([[.92,-.8],[.92,.8],[.81,1.1],[.43,.6],[.37,0],[.43,-.6],[.81,-1.1]],trim);}
  if(cut==='scarf'){patch([[.98,-ch*.48],[.83,ch*.38],[.60,w*.18],[.72,-w*.32]],trim);clothMark(f,.78,-w*.2,.85,w*.3,shade(trim,35),.7);}
  for(const d of [-1,1]){patch([[.98,d*ch*.48],[.78,d*ch*.82],[.63,d*w*.40],[.24,d*w*.18],[.78,d*ch*.35]],shade(base,18));clothMark(f,.27,d*w*.20,.8,d*ch*.38,jacket.deep,.7);}
 }else{
  clothMark(f,.10,0,.94,0,jacket.deep,.9);
  if(cut==='mandarin'){clothMark(f,.94,-ch*.42,.94,ch*.42,trim,.9);const q=f(.80,0);ellipse(q.x,q.y,.75,.75,trim);}
  else if(cut==='leather'){clothMark(f,.15,w*.18,.90,-ch*.33,shade(trim,30),.9);}
  else{for(const d of [-1,1])clothMark(f,.94,d*ch*.40,.77,d*w*.13,jacket.deep,.9);}
 }
 if(cut==='checkVest'||cut==='plaid'){
  for(const t of [.16,.31,.46,.61])clothMark(f,t,-w*.65,t,w*.65,shade(base,-28),.65);
  for(const d of [-1,1])clothMark(f,.12,d*w*.45,.69,d*ch*.44,shade(base,28),.65);
 }
 if(s.r.actorView!=='back'&&cut!=='leather')for(const t of [.22,.37]){const q=f(t,.4);ellipse(q.x,q.y,.55,.55,jacket.deep);}
 if(s.r.actorView!=='back'&&(look.attire?.accessory==='chain'||look.attire?.accessory==='gold'))clothMark(f,.92,-ch*.30,.79,0,'#c9a563',.85);
 leg(s.legs[1],false);arm(s.arms[1],false);
 contourSegment(s.shoulder,s.head,4.5,'lower',skin,false,1);
 if(s.r.actorView==='back')paintRearHead(s,look,'w',true);
 else if(!paintPortraitHead(s,look)){
  const angle=Math.atan2(s.head.x-s.shoulder.x,-(s.head.y-s.shoulder.y));
  ctx.save();ctx.translate(s.head.x,s.head.y);ctx.rotate(angle);ctx.scale(s.r.face,1);
  ellipse(0,0,6.1,7.2,'#2d292d');ellipse(0,.5,5.1,6.2,skin.base);
  ellipse(-1.2,-1.3,3.5,3.1,skin.light);rect(-5,-6,10,3,look.hair||'#40332d');
  rect(-3,-1,2,1,'#29242a');rect(2,-1,2,1,'#29242a');line(-1,3,2,3,skin.shadow,.8);
  if(look.attire?.accessory==='glasses'){line(-4,-1,4,-1,'#313039',1.3);}
  ctx.restore();
 }
 ctx.restore();
}
function referee(s,options={}){
 const between=(a,b,t)=>V(mix(a.x,b.x,t),mix(a.y,b.y,t));
 if(options.shadow!==false)paintContactShadow(s);
 const leg=(l,far)=>{
  skinLimb(l,5.4,REF_TROUSERS,far,1);
  const trouser=clothFrame(l[0],l[1]);clothMark(trouser,.18,-1,.8,-1,far?'#333943':'#626b78',.65);
  const crease=clothFrame(l[1],l[2]);clothMark(crease,.12,-.8,.84,-.8,'#505966',.7);
  const k=l[1],f=l[2],dx=f.x-k.x,dy=f.y-k.y,len=Math.hypot(dx,dy)||1,nx=-dy/len*s.r.face,ny=dx/len*s.r.face;
  line(f.x-nx*2,f.y-ny*2,f.x+nx*3,f.y+ny*3,'#1b2029',5);
  line(f.x,f.y,f.x+nx*2,f.y+ny*2,'#606775',2);
  clothMark(crease,.82,-1.1,.82,1.1,'#87909a',.65);
 };
 const arm=(a,far)=>{
  skinLimb(a,4.2,REF_SKIN,far,1);
  const cuff=between(a[0],a[1],.48);
  contourSegment(a[0],cuff,5.3,'upper',REF_SHIRT,far,1);
  const sleeve=clothFrame(a[0],a[1]);clothMark(sleeve,.44,-2,.44,2,'#353941',1.1);clothMark(sleeve,.35,-1.5,.35,1.5,REF_SHIRT.light,.7);
  ellipse(a[2].x,a[2].y,2.3,2.1,'#29272c');ellipse(a[2].x,a[2].y,1.7,1.5,far?REF_SKIN.shadow:REF_SKIN.base);
 };
 leg(s.legs[0],true);arm(s.arms[0],true);
 const h=s.hip,b=s.shoulder,dx=b.x-h.x,dy=b.y-h.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
 const p=(t,a)=>V(h.x+dx*t+nx*a,h.y+dy*t+ny*a);
 const patch=(arr,c)=>poly(arr.map(([t,a])=>{const q=p(t,a);return[q.x,q.y]}),c);
 torsoPanel(h,b,11,15,'#252832');torsoPanel(h,b,9,13,REF_SHIRT.base);
 for(const stripe of [-1,0,1])patch([[.09,stripe*2.7-.65],[.95,stripe*3.7-.85],[.95,stripe*3.7+.85],[.09,stripe*2.7+.65]],'#343943');
 patch([[.08,3.8],[.92,5.7],[.92,4.6],[.08,2.8]],'#929ca5');
 patch([[0,-4.5],[.11,-4.6],[.11,4.6],[0,4.5]],'#222831');
 if(s.r.refView==='back')patch([[.99,-3.2],[.89,-2.2],[.89,2.2],[.99,3.2],[.97,0]],'#262b32');
 else patch([[.99,-2.7],[.81,0],[.99,2.7],[.99,1.2],[.89,0],[.99,-1.2]],'#262b32');
 const shirtFrame=clothFrame(h,b);
 clothMark(shirtFrame,.16,-3.2,.84,-4.6,'#f3f2eb',.65);
 clothMark(shirtFrame,.13,-2.8,.13,2.8,'#777f87',.65);
 if(s.r.refView!=='back'){
  patch([[.70,-4.8],[.82,-4.9],[.82,-3.2],[.70,-3.2]],'#c1c5c4');
  patch([[.73,-4.6],[.79,-4.7],[.79,-3.4],[.73,-3.4]],'#676f79');
 }
 leg(s.legs[1],false);arm(s.arms[1],false);
 contourSegment(s.shoulder,s.head,4.8,'lower',REF_SKIN,false,1);
 refereeHead(s,options.staticHair===true);
}
// Paint-only contours: all anchors are supplied by the existing IK rig.
function wrestlerBone(a,b,width,kind,tones,far=false,bulk=1){
 const f=clothFrame(a,b),r=width*.5;
 const profiles={
  bicep:[[0,.74],[.16,1],[.38,1.06*bulk],[.60,.96*bulk],[.82,.76],[1,.64]],
  forearm:[[0,.70],[.22,.91],[.47,.83],[.75,.61],[1,.53]],
  thigh:[[0,.87],[.22,1.08*bulk],[.45,1.03*bulk],[.72,.84],[1,.65]],
  calf:[[0,.67],[.20,.90],[.43,.95],[.69,.73],[1,.53]],
  boot:[[0,.86],[.24,.96],[.58,.80],[1,.72]]
 };
 const profile=profiles[kind],patch=(q,c)=>poly(q.map(([t,n])=>{const v=f(t,n*r);return [v.x,v.y]}),c);
 const outline=extra=>[...profile.map(([t,k])=>[t,k+extra]),...profile.slice().reverse().map(([t,k])=>[t,-k-extra])];
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
 const light=lightPlaneWeight(-dy/len,dx/len),lit=far?tones.base:tones.light,dark=far?tones.deep:tones.shadow;
 patch(outline(.48/Math.max(r,1)),'#24222a');
 patch(outline(0),far?tones.shadow:tones.base);
 for(const side of [-1,1]){
  const plane=side===1?blendLightColour(dark,lit,light):blendLightColour(lit,dark,light),q=profile.slice(1,-1);
  patch([...q.map(([t,k])=>[t,side*k*.82]),...q.slice().reverse().map(([t,k])=>[t,side*k*.22])],plane);
 }
}
// AM1: derive the visible joint from the final (including IK-corrected)
// bone directions, not the authored angles. Keep all contact anchors intact.
// A rounded, directional bridge hides the circular hinge effect while flexion
// compresses the inner side and leaves a lit outer joint surface.
function wrestlerJoint(limb,r,tones,far,kind='elbow'){
 const [a,v,b]=limb,unit=(x,y)=>{const n=Math.hypot(x,y)||1;return V(x/n,y/n)};
 const u=unit(v.x-a.x,v.y-a.y),w=unit(b.x-v.x,b.y-v.y);
 const dot=clamp(u.x*w.x+u.y*w.y,-1,1),bend=(1-dot)*.5;
 const cross=u.x*w.y-u.y*w.x;
 // Use the incoming direction at a fully folded joint, where the bisector
 // degenerates. All widths remain within the original joint radius.
 const sum=V(u.x+w.x,u.y+w.y),axis=Math.hypot(sum.x,sum.y)>.15?unit(sum.x,sum.y):u;
 const n=V(-axis.y,axis.x),outer=cross>=0?-1:1;
 const length=r*(1-.20*bend),width=r*(.84+.12*bend);
 const pt=(t,k)=>[v.x+axis.x*t*length+n.x*k*width,v.y+axis.y*t*length+n.y*k*width];
 const shape=[[-1,0],[-.72,-.70],[0,-1],[.72,-.70],[1,0],[.72,.70],[0,1],[-.72,.70]];
 poly(shape.map(([t,k])=>pt(t,k)),'#24222a');
 poly(shape.map(([t,k])=>pt(t*.83,k*.79)),far?tones.shadow:tones.base);
 const highlight=lightPlaneWeight(n.x*outer,n.y*outer);
 poly([pt(-.50,outer*.25),pt(-.27,outer*.69),pt(.30,outer*.69),pt(.58,outer*.19),pt(.10,0)],far?tones.base:blendLightColour(tones.mid,tones.light,highlight));
 if(bend>.15){
  const inner=-outer;
  poly([pt(-.33,inner*.49),pt(.03,inner*.78),pt(.43,inner*.45),pt(.08,inner*.22)],far?tones.deep:tones.shadow);
 }
 if(kind==='knee'&&!far){
  // A small pad face follows the joint, rather than a screen-aligned dot.
  poly([pt(-.53,-.36),pt(-.53,.36),pt(.12,.47),pt(.38,0),pt(.12,-.47)],tones.mid);
 }
}
function wrestlerShoulder(s,limb,r,tones,far){
 const [a,b]=limb,f=clothFrame(a,b);
 // Deltoid joins the torso and upper arm; the cap remains centred at the
 // existing shoulder anchor and follows the arm when raised or extended.
 const patch=(q,c)=>poly(q.map(([t,k])=>{const p=f(t,k*r);return [p.x,p.y]}),c);
 const q=[[-.14,-.43],[.02,-.86],[.20,-.86],[.40,-.47],[.44,0],[.40,.47],[.20,.86],[.02,.86],[-.14,.43]];
 patch(q,'#24222a');
 patch(q.map(([t,k])=>[.13+(t-.13)*.84,k*.78]),far?tones.shadow:tones.base);
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,light=lightPlaneWeight(-dy/len,dx/len);
 patch([[.02,-.39],[.15,-.64],[.30,-.41],[.32,.03],[.10,.11]],far?tones.base:blendLightColour(tones.mid,tones.light,light));
}
function wrestlerHand(elbow,hand,arm,tones,far,glove,trim){
 const f=clothFrame(elbow,hand),length=Math.hypot(hand.x-elbow.x,hand.y-elbow.y)||1,r=arm*.5,scale=r/length,colors=glove?clothTones(trim,'leather'):tones;
 const patch=(q,c)=>poly(q.map(([t,n])=>{const v=f(1+t*scale,n*r);return [v.x,v.y]}),c);
 const shape=[[-.73,-.53],[-.40,-.92],[.25,-.96],[.68,-.63],[.72,.47],[.38,.85],[-.23,.94],[-.40,1.10],[-.72,.55]];
 patch(shape.map(([t,n])=>[t*1.15,n*1.13]),'#24222a');
 patch(shape,far?colors.shadow:colors.base);
 patch([[-.38,-.72],[.23,-.72],[.48,-.38],[-.10,-.26]],far?colors.base:colors.light);
 patch([[-.22,.28],[.48,.22],[.37,.64],[-.27,.68]],colors.shadow);
}
function wrestlerTorso(s,p,tones,gear,trim,cut,covered,details){
 const f=clothFrame(s.hip,s.shoulder),back=s.r.actorView==='back',stock=p.type==='stocky',power=p.type==='power',strong=power||p.type==='athletic';
 const profile=[[0,p.hip*.48],[.15,p.hip*.52],[.34,p.waist*.5],[.53,p.waist*(stock?.54:.52)],[.72,p.shoulder*(stock?.45:.47)],[.89,p.shoulder*.51],[1,p.shoulder*.44]];
 const width=t=>{let i=0;while(i<profile.length-2&&t>profile[i+1][0])i++;const [a,x]=profile[i],[b,y]=profile[i+1];return mix(x,y,clamp((t-a)/(b-a)));};
 const patch=(q,c)=>poly(q.map(([t,n])=>{const v=f(t,n);return [v.x,v.y]}),c);
 const region=(lo,hi,c,extra=0)=>{const ts=[lo,...profile.filter(([t])=>t>lo&&t<hi).map(([t])=>t),hi];patch([...ts.map(t=>[t,width(t)+extra]),...ts.slice().reverse().map(t=>[t,-width(t)-extra])],c);};
 const local=(q,c)=>patch(q.map(([t,n])=>[t,n*width(t)]),c);
 const fabric=clothTones(gear,details.material),dx=s.shoulder.x-s.hip.x,dy=s.shoulder.y-s.hip.y,len=Math.hypot(dx,dy)||1,light=lightPlaneWeight(-dy/len,dx/len);
 region(0,1,'#24222a',.75);region(0,1,tones.base);
 const plane=(lo,hi,tone)=>{for(const side of [-1,1])local([[lo,side*.92],[mix(lo,hi,.38),side*.95],[hi,side*.86],[hi,side*.46],[mix(lo,hi,.40),side*.51],[lo,side*.65]],side===1?blendLightColour(tone.shadow,tone.light,light):blendLightColour(tone.light,tone.shadow,light));};
 const singlet=cut==='singlet',top=covered||cut==='twoPiece';
 if(singlet){region(0,1,fabric.base);plane(.06,.94,fabric);}
 else{
  plane(.37,.98,tones);
  if(!top){
   for(const side of [-1,1]){
    const lit=side===1?blendLightColour(tones.mid,tones.light,light):blendLightColour(tones.light,tones.mid,light);
    if(back){
     local([[.93,side*.12],[.93,side*.78],[.69,side*.68],[.52,side*.23]],lit);
     local([[.69,side*.70],[.48,side*.82],[.39,side*.35],[.55,side*.32]],tones.shadow);
    }else{
     local([[.91,side*.10],[.90,side*.80],[.74,side*.74],[.68,side*.21]],lit);
     local([[.69,side*.18],[.74,side*.73],[.65,side*.57],[.63,side*.19]],tones.shadow);
     if(strong){
      local([[.60,side*.12],[.61,side*.48],[.51,side*.45],[.49,side*.12]],tones.mid);
      if(power)local([[.47,side*.12],[.48,side*.44],[.39,side*.40],[.38,side*.13]],tones.mid);
     }else if(stock)local([[.58,side*.64],[.50,side*.77],[.39,side*.57],[.43,side*.24]],tones.mid);
    }
   }
   if(back)local([[.93,-.06],[.93,.06],[.43,.05],[.43,-.05]],tones.shadow);
  }else{
   region(.58,1,fabric.base);plane(.61,.96,fabric);region(.58,.65,fabric.shadow);region(.88,.96,trim);
  }
  region(0,.35,fabric.base);plane(.04,.31,fabric);region(.32,.41,trim);
 }
 if(singlet)for(const side of [-1,1])local([[.49,side*.73],[.91,side*.75],[.98,side*.49],[.92,side*.45],[.52,side*.58]],trim);
 wrestlingCloth(s,p,gear,trim,cut,covered,details);
}
function wrestler(s,side,look=null,name=null,options={}){
 const gear=look?.base||(side==='w'?'#b99447':'#4f769e'),skin=look?.skin||(side==='w'?'#c99976':'#b47c5c'),hair=look?.hair||(side==='w'?'#443026':'#27242a'),edge='#24222a';
 const build=clamp(look?.build||1,.78,1.42),p=look?.physique||wrestlerPhysique({}, {kg:85}),width=p.hip,leg=p.leg,arm=p.arm,covered=look?.covered===true||(!look?.portraitPath&&look?.presentation==='female'),cut=look?.attire?.cut||(covered?'twoPiece':'trunks'),full=covered||cut==='singlet'||cut==='twoPiece',trim=look?.trim||shade(gear,38),wristStyle=look?.attire?.wrist||'band';
 const tones=skinLighting(skin),details=look?.attire?.details||gearDetails(look?.id);
 const between=(a,b,t)=>V(mix(a.x,b.x,t),mix(a.y,b.y,t));
 const torso=(a,b,c,w)=>line(a.x,a.y,b.x,b.y,c,w);
 if(options.shadow!==false)paintContactShadow(s,look);
 const waist=between(s.hip,s.shoulder,.33),chest=between(s.hip,s.shoulder,.55),shoulderWidth=p.shoulder,waistWidth=p.waist;
 const drawLeg=(l,far)=>{
  const knee=l[1],foot=l[2],boot=shade(gear,far?-38:-22),fabric=clothTones(gear,details.material);
  const bulk=p.type==='power'||p.type==='stocky'?1.14:p.type==='lean'?.92:1;
  const legTones=cut==='tights'?fabric:tones;
  wrestlerBone(l[0],knee,leg*1.10,'thigh',legTones,far,bulk);
  wrestlerBone(knee,foot,leg*.93,'calf',legTones,far,1);
  if(cut==='tights'){const f=clothFrame(l[0],knee);clothMark(f,.18,leg*.28,.84,leg*.21,far?shade(trim,-25):trim,1);clothMark(f,.21,-leg*.24,.82,-leg*.20,fabric.light,.65);}
  else if(cut==='trunks'||cut==='singlet'||cut==='twoPiece'){
   const f=clothFrame(l[0],knee);wrestlerBone(l[0],between(l[0],knee,.23),leg,'thigh',fabric,far,1);
   clothMark(f,.23,-leg*.32,.23,leg*.32,far?shade(trim,-24):trim,.65);
  }
  const pad=clothTones(shade(gear,-10),details.material),kf=clothFrame(l[0],knee);
  wrestlerJoint(l,leg*.49,pad,far,'knee');
  if(details.pad==='panel')clothMark(kf,.98,-leg*.26,.98,leg*.26,far?shade(trim,-35):trim,.8);
  const cuff=between(knee,foot,.34),bt=clothTones(boot,'leather');
  wrestlerBone(cuff,foot,leg,'boot',bt,far,1);
  const bf=clothFrame(cuff,foot);clothMark(bf,.06,-leg*.40,.06,leg*.40,far?shade(trim,-28):trim,1.15);
  const dx=foot.x-knee.x,dy=foot.y-knee.y,len=Math.hypot(dx,dy)||1,nx=-dy/len*s.r.face,ny=dx/len*s.r.face,ux=dx/len,uy=dy/len;
  const shoe=(q,c)=>poly(q.map(([a,b])=>[foot.x+nx*a+ux*b,foot.y+ny*a+uy*b]),c),w=leg*.5;
  shoe([[-w,-1.5],[-w-.5,.9],[-w*.58,1.7],[w+1.8,1.7],[w+2.4,.7],[w+1.5,-.9],[w*.2,-1.7]],edge);
  shoe([[-w+.3,-1],[-w+.25,.65],[w+1.55,.65],[w+1.8,.1],[w+1,-.7],[0,-1.35]],far?bt.shadow:bt.base);
  shoe([[.1,-1],[w+1,-.6],[w+1.35,0],[.2,0]],far?bt.base:bt.light);
  bootDetails(knee,foot,leg,boot,trim,details.boot,far,s.r.face);
 };
 const drawArm=(a,far)=>{
  const hand=a[2],elbow=a[1],wrist=between(elbow,hand,.70);
  const bulk=p.type==='power'?1.20:p.type==='stocky'?1.10:p.type==='lean'?.91:1;
  wrestlerBone(a[0],elbow,arm*1.10,'bicep',tones,far,bulk);
  wrestlerShoulder(s,a,arm*.54,tones,far);
  wrestlerBone(elbow,hand,arm*.94,'forearm',tones,far,1);
  wrestlerJoint(a,arm*.36,tones,far);
  const taped=wristStyle==='tape'||wristStyle==='leftTape'&&far,glove=wristStyle==='gloves';
  const cuff=taped?'#e3dfd4':wristStyle==='wrap'?'#292630':far?shade(gear,-25):trim;
  wrestlerBone(wrist,hand,arm*.77,'boot',clothTones(cuff),far,1);
  const wf=clothFrame(wrist,hand),wr=arm*.32;
  if(taped||wristStyle==='wrap'){for(const t of [.23,.55,.79])clothMark(wf,t,-wr,t+.05,wr,taped?'#a9a69c':'#66616a',.65);}
  else clothMark(wf,.20,-wr,.20,wr,far?shade(trim,-38):shade(trim,28),.7);
  wrestlerHand(elbow,hand,arm,tones,far,glove,trim);
 };
 drawLeg(s.legs[0],true);drawArm(s.arms[0],true);
 wrestlerTorso(s,p,tones,gear,trim,cut,covered,details);
 const pattern=look?.attire?.pattern;
 if(pattern&&pattern!=='seam'&&s.r.actorView!=='back'){
  const a=full?between(s.hip,s.shoulder,.65):between(s.hip,s.shoulder,.20),dx=s.shoulder.x-s.hip.x,dy=s.shoulder.y-s.hip.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len,span=(full?shoulderWidth:waistWidth)*.32;
  if(pattern==='motif')ellipse(a.x,a.y,1.4,1.4,trim);
  else if(pattern==='stripe')torso(V(a.x-nx*span,a.y-ny*span),V(a.x+nx*span,a.y+ny*span),trim,1);
  else if(pattern==='diagonal')torso(V(a.x-nx*span-dx*.08,a.y-ny*span-dy*.08),V(a.x+nx*span+dx*.08,a.y+ny*span+dy*.08),trim,1);
 }
 drawLeg(s.legs[1],false);drawArm(s.arms[1],false);
 contourSegment(s.shoulder,s.head,p.neck,'lower',tones,false,1);
 // Draw face, hair and mask in the head's local coordinate system, so
 // these features rotate with the wrestler rather than the camera.
 if(s.r.actorView==='back')paintRearHead(s,look,side);
 else if(!paintPortraitHead(s,look)){
 const theta=Math.atan2(s.head.x-s.shoulder.x,-(s.head.y-s.shoulder.y));
 ctx.save();ctx.translate(Math.round(s.head.x),Math.round(s.head.y));ctx.rotate(theta);ctx.scale(s.r.face,1);
 const style=look?.hairStyle||'crop';
 if(['long','waves','braids','ponytail'].includes(style)){
  rect(-6,-4,3,12,hair);if(style==='long'||style==='waves')rect(3,-4,3,10,hair);
 }
 ellipse(0,0,5.5,6.5,edge);ellipse(0,0,4.5,5.5,skin);rect(-3,-4,4,2,tones.light);
 if(style!=='bald'){
  rect(-4,-5,8,style==='buzz'?1:3,hair);rect(-5,-3,2,4,hair);
  if(['mohawk','topknot','spikes'].includes(style))rect(style==='topknot'?-4:-1,-9,3,5,hair);
  if(['afro','curly'].includes(style)){ellipse(-1,-5,5.5,3.5,hair);rect(-6,-3,2,5,hair);}
  if(style==='swept')rect(-5,-7,7,3,hair);
 }
 if(look?.mask){rect(-4,-3,8,6,gear);rect(1,-2,3,1,'#e5e2d5');}
 else{rect(2,-1,1,1,edge);if(look?.beard&&look.beard!=='none'){const b=look.beard;rect(b==='goatee'?-1:-3,b==='moustache'?2:3,b==='goatee'?3:6,b==='full'?3:1,b==='shadow'?shade(skin,-30):hair);}}
 ctx.restore();
 }
 if(options.talk){const hand=s.arms[1][2];rect(hand.x-1,hand.y-6,2,7,'#171b23');rect(hand.x-2,hand.y-7,4,3,'#c3c5c5');}
}
function presentationFrame(x,y,pose,face,step=0,z=0,gait=null,stature){
 const names={stand:'neutral',guard:'guard',grapple:'grab',strike:'punch',kick:'kick',lift:'lift',celebrate:'celebrate',talk:'neutral',aerial:'spread',dropkick:'doublekick',sell:'sell',top:'crouch',down:'flat',kneel:'kneel',run:'run'};
 const authored=pose.startsWith('tag:')?pose.slice(4):null;
 const r=R(x-240,y-146,z,authored&&P[authored]?authored:names[pose]||'neutral',face);
 if(gait&&gait.weight>0){
  // One cycle per travelled stride, with alternating recovery knees and
  // arm swing. Fade into the actual stance at either end of the path.
  gaitAngles(r,gait.phase,gait.weight,pose==='run',gait.direction??1,gait.depthRatio??0,pose==='guard',stature,gait.kg,gait.motion);
 }else if(step){r.angles[5]=step*9;r.angles[6]=Math.max(0,-step)*9;r.angles[7]=-step*9;r.angles[8]=-Math.max(0,step)*9;r.angles[1]=-17-step*7;r.angles[3]=17-step*7;}
 // Restrict individual idle mannerisms to plain, free standing guards.
 // Authored entrance props, stunts, officiating and gestures win.
 if(gait?.motion&&gait.weight<=0&&pose==='guard'&&z===0){
  const m=gait.motion,amount=ease(clamp(gait.idleWeight??0)),pulse=Math.sin((gait.idlePhase||0)+m.phase);
  r.angles[0]+=(m.bias+pulse*1.8*m.energy)*amount;
  r.angles[1]-=(m.guard+pulse*3*m.energy)*amount;
  r.angles[3]+=(m.guard-pulse*3*m.energy)*amount;
  r.angles[2]-=m.guard*.45*amount;r.angles[4]+=m.guard*.45*amount;
 }
 // Distinct post-match gestures use the same skeleton and sprite painter.
 const gesture=Math.max(0,Math.min(1,gait?.gesture??1)),wave=Math.sin(gesture*Math.PI*4);
 const arm=(i,a,b)=>{r.angles[i]=a;r.angles[i+1]=b;};
 switch(pose){
  // Transport stunts use the same articulated wrestler, not a replacement sprite.
  case 'scooterRide':r.angles[0]=-4;arm(1,-18,-10);arm(3,112,-28);r.angles[5]=-7;r.angles[6]=7;r.angles[7]=8;r.angles[8]=-8;break;
  case 'bikeRide':r.angles[0]=9;arm(1,-93,8);arm(3,93,-8);r.angles[5]=-17;r.angles[6]=22;r.angles[7]=28;r.angles[8]=-24;break;
  case 'palletRide':r.angles[0]=8;arm(1,-100,-12);arm(3,100,12);r.angles[5]=-22;r.angles[6]=25;r.angles[7]=18;r.angles[8]=-22;break;
  case 'ponyRide':r.angles[0]=5;arm(1,75,-30);arm(3,80,-30);r.angles[5]=-40;r.angles[6]=48;r.angles[7]=40;r.angles[8]=-48;break;
  case 'litterRide':r.angles[0]=-10;arm(1,-18,-65);arm(3,142,-12);r.angles[5]=75;r.angles[6]=-75;r.angles[7]=82;r.angles[8]=-82;break;
  case 'transportPush':r.angles[0]=15;arm(1,65,-12);arm(3,75,-18);break;
  // Entrance stunts: feet and hands use the same articulated rig as match moves.
  case 'ropeMount':r.angles[0]=9;arm(1,145,22);arm(3,158,10);r.angles[5]=-35;r.angles[6]=55;r.angles[7]=35;r.angles[8]=-55;break;
  case 'ropeSlide':r.angles[0]=-5;arm(1,148,20);arm(3,163,8);r.angles[5]=-18;r.angles[6]=30;r.angles[7]=19;r.angles[8]=-28;break;
  case 'ropeCheck':r.angles[0]=17;arm(1,75,22);arm(3,138,-30);r.angles[5]=-15;r.angles[6]=24;r.angles[7]=18;r.angles[8]=-24;break;
  case 'abseilStep':{
   const stride=Math.sin(gesture*Math.PI*22);
   r.angles[0]=-28;arm(1,70,20);arm(3,125,-20);
   r.angles[5]=-52+stride*19;r.angles[6]=65-stride*16;r.angles[7]=-40-stride*19;r.angles[8]=52+stride*16;break;}
  case 'climbWave':r.angles[0]=-10;arm(1,135,12);arm(3,155+wave*18,-15);r.angles[5]=-45;r.angles[6]=62;r.angles[7]=40;r.angles[8]=-58;break;
  case 'climbStuck':r.angles[0]=8;arm(1,155,12);arm(3,140+wave*14,-15);r.angles[5]=-42;r.angles[6]=66;r.angles[7]=38;r.angles[8]=-57;break;
  case 'wallReach':case 'wallTraverse':{
   const stride=Math.sin(gesture*Math.PI*20);
   r.angles[0]=0;arm(1,-146+stride*22,-10);arm(3,146+stride*22,10);
   r.angles[5]=-35-stride*14;r.angles[6]=62;r.angles[7]=35-stride*14;r.angles[8]=-62;break;}
  case 'ladderClimb':{
   const stride=Math.sin(gesture*Math.PI*24);
   r.angles[0]=10;arm(1,-130+stride*18,-15);arm(3,130+stride*18,15);
   r.angles[5]=-30+stride*24;r.angles[6]=60;r.angles[7]=30+stride*24;r.angles[8]=-60;break;}
  case 'climbDrop':r.angles[0]=4;arm(1,-95,-20);arm(3,95,20);r.angles[5]=-25;r.angles[6]=38;r.angles[7]=25;r.angles[8]=-38;break;
  case 'climbLand':r.angles[0]=25;arm(1,-60,-30);arm(3,60,30);r.angles[5]=-50;r.angles[6]=85;r.angles[7]=50;r.angles[8]=-85;break;
  case 'entranceRoll':{
   const t=Math.max(0,Math.min(1,(gesture-.65)/.09));
   r.rot=360*t*r.face;r.angles[0]=35;arm(1,-50,-80);arm(3,50,80);
   r.angles[5]=-75;r.angles[6]=130;r.angles[7]=75;r.angles[8]=-130;break;}
  case 'smokeCough':r.angles[0]=28;arm(1,135,-62);arm(3,-58,-36);r.angles[5]=-20;r.angles[6]=32;r.angles[7]=14;r.angles[8]=-22;break;
  case 'ropeCaught':r.angles[0]=13;arm(1,-96,-15);arm(3,104,15);r.angles[5]=-8;r.angles[6]=12;r.angles[7]=93;r.angles[8]=-70;break;
  case 'whistleCall':arm(3,145,-60);arm(1,-30,-15);break;
  case 'groupBow':r.angles[0]=55;arm(1,-12,10);arm(3,15,-10);r.angles[5]=-10;r.angles[7]=10;break;
  case 'seatedCrowd':r.angles[0]=5;r.angles[5]=-65;r.angles[6]=85;r.angles[7]=65;r.angles[8]=-85;break;
  case 'congaDance':{const bounce=Math.sin(gesture*Math.PI*32+(gait?.phase||0)*.4);r.angles[0]=bounce*8;arm(1,78,15);arm(3,82,-15);r.angles[5]=-30+bounce*30;r.angles[6]=30-bounce*15;r.angles[7]=30+bounce*30;r.angles[8]=-30-bounce*15;break;}
  case 'choirSing':r.angles[0]=wave*3;arm(1,55,38);arm(3,72,-38);break;
  case 'chainCarry':arm(3,38,-24);arm(1,-14,-9);break;
  case 'chainTug':r.angles[0]=-22;arm(1,-65,-25);arm(3,90,-15);r.angles[5]=-35;r.angles[6]=35;r.angles[7]=35;r.angles[8]=-35;break;
  case 'badgerWaddle':{const t=Math.sin((gait?.phase||0)*.7);r.angles[0]=t*9;arm(1,-40,-12);arm(3,40,12);r.angles[5]=-28+t*17;r.angles[7]=28+t*17;r.angles[6]=25;r.angles[8]=-25;break;}
  case 'maskLift':r.angles[0]=-5;arm(1,-148,-30);arm(3,148,30);break;
  case 'maskStuck':r.angles[0]=Math.sin(gesture*Math.PI*16)*10;arm(1,-142,-25);arm(3,142,25);break;
  case 'coatTurn':r.angles[0]=wave*12;arm(1,-104,-40);arm(3,104,40);break;
  case 'coatStuck':r.angles[0]=12;arm(1,62,34);arm(3,98,-34);break;
  case 'salute':arm(3,150,-50);arm(1,-10,-5);break;
  case 'waistbandFix':r.angles[0]=15;arm(1,-20,-48);arm(3,20,48);r.angles[5]=-15;r.angles[7]=15;break;
  case 'propCarry':arm(3,35,-30);arm(1,-15,-8);break;
  case 'propSpeak':arm(3,145,-64);arm(1,-10,-15);break;
  case 'propListen':arm(3,160,-45);arm(1,-15,-8);r.angles[0]=-7;break;
  case 'propSearch':r.angles[0]=22;arm(1,-57,-24);arm(3,70,-25);break;
  case 'propRead':r.angles[0]=12;arm(1,62,42);arm(3,64,-42);break;
  case 'propTear':r.angles[0]=6;arm(1,-65-wave*18,-30);arm(3,65+wave*18,30);break;
  case 'propScatter':arm(1,-150,-12);arm(3,150,12);break;
  case 'propDrink':r.angles[0]=-8;arm(1,36,-30);arm(3,152,-60);r.angles[5]=-58;r.angles[7]=58;r.angles[6]=75;r.angles[8]=-75;break;
  case 'coatShed':arm(1,-125-wave*12,-25);arm(3,125+wave*12,25);r.angles[0]=wave*8;break;
  case 'stiffMarch':{const t=Math.sin(gait?.phase||gesture*30);r.angles[0]=0;arm(1,-12,0);arm(3,12,0);r.angles[5]=-18+t*28;r.angles[6]=5;r.angles[7]=18-t*28;r.angles[8]=-5;break;}
  case 'shoulderRoll':r.angles[0]=wave*9;arm(1,-30-wave*28,-20);arm(3,30+wave*28,20);break;
  case 'propTwist':r.angles[0]=8;arm(1,72+wave*12,30);arm(3,92-wave*16,-36);break;
  case 'propMeasure':arm(1,-85,0);arm(3,85,0);break;
  case 'propHeavy':r.angles[0]=12;arm(1,60,40);arm(3,60,-40);break;
  case 'propShoulder':r.angles[0]=-6;arm(3,135,-38);arm(1,-10,0);break;
  case 'propPat':r.angles[0]=15;arm(3,70+wave*15,-20);break;
  case 'propDip':r.angles[0]=72;arm(1,35,25);arm(3,40,-25);r.angles[5]=-55;r.angles[6]=85;r.angles[7]=55;r.angles[8]=-85;break;
  case 'trainWalk':{const t=Math.sin(gait?.phase||gesture*30);arm(1,45+t*35,75);arm(3,45-t*35,-75);break;}
  case 'chairBound':r.angles[0]=-12;arm(1,-22,35);arm(3,22,-35);r.angles[5]=-65;r.angles[6]=80;r.angles[7]=65;r.angles[8]=-80;break;
  case 'skipBounce':{const t=Math.sin(gesture*Math.PI*22);arm(1,-55,20);arm(3,55,-20);r.angles[5]=-12;r.angles[7]=12;r.angles[6]=16+Math.abs(t)*25;r.angles[8]=-16-Math.abs(t)*25;r.z+=Math.abs(t)*7;break;}
  case 'scoreBridge':r.rot=90*face;r.angles[0]=-35;arm(1,-150,-20);arm(3,150,20);r.angles[5]=-70;r.angles[6]=115;r.angles[7]=-70;r.angles[8]=115;break;
  case 'tagSaveReach':r.angles[0]=42;arm(3,52,-15);arm(1,-25,-25);r.angles[5]=-30;r.angles[6]=35;r.angles[7]=24;r.angles[8]=-20;break;
  case 'tagCheapReach':r.angles[0]=22;arm(3,94,-8);arm(1,-20,-20);r.angles[5]=-20;r.angles[6]=25;r.angles[7]=12;r.angles[8]=-12;break;
  case 'tagBarrier':r.angles[0]=12;arm(3,93,-22);arm(1,-32,-20);r.angles[5]=-22;r.angles[6]=18;r.angles[7]=28;r.angles[8]=-16;break;
  case 'tagChecked':r.angles[0]=-15;arm(3,70,35);arm(1,-74,-35);r.angles[5]=-25;r.angles[6]=25;r.angles[7]=18;r.angles[8]=-12;break;
  case 'tagDismiss':r.angles[0]=-8;arm(3,145,-35);arm(1,-14,-10);break;
  case 'tagLunge':r.angles[0]=30;arm(3,102,-8);arm(1,-54,-35);r.angles[5]=48;r.angles[6]=-42;r.angles[7]=-47;r.angles[8]=25;break;
  case 'offer':arm(3,87,0);arm(1,-12,-8);break;
  case 'raisehand':arm(3,156,-6);break;
  case 'clap':arm(1,48+wave*13,35);arm(3,105-wave*13,-34);break;
  case 'wave':arm(3,155+wave*13,-18);break;
  case 'beckon':arm(3,110+wave*12,-55);break;
  case 'point':arm(3,94,0);break;
  case 'separate':arm(1,-93,-5);arm(3,93,5);break;
  case 'openhands':arm(1,-57,-48);arm(3,57,48);break;
  case 'hurt':r.angles[0]=20;arm(1,50,58);arm(3,-38,-55);r.angles[5]=16;r.angles[7]=-10;break;
  case 'turn':arm(3,12,-12);break;
  case 'taunt':arm(1,-125,-25);arm(3,92,-35);break;
  case 'micRespect':case 'micGloat':case 'micProtest':case 'micChallenge':case 'talk':
   arm(3,122,-25);
   if(pose==='micRespect')arm(1,-54,-20);
   if(pose==='micGloat')arm(1,-145,15);
   if(pose==='micProtest')arm(1,55,30);
   if(pose==='micChallenge')arm(1,-91,-5);
   break;
 }
 return skeleton(sizedPose(r,stature));
}
function bridgePose(from,to,t){
 const p=interp(from,to,ease(clamp(t)));
 // Position belongs to the current path, not the previous pose.
 p.x=to.x;p.y=to.y;return skeleton(sizedPose(p,to.stature));
}
function handoverStart(anim,previous,swap){
 anim.liveHandover=true;
 const start=anim.seq[0];
 start.a=copy(swap?previous.d:previous.a);start.d=copy(swap?previous.a:previous.d);
 start.contact=previous.contact||'';start.strength=previous.strength??1;
 start.owner=swap?((previous.owner||'a')==='a'?'d':'a'):(previous.owner||'a');
 start.contactClip=previous.contactClip;
 start.grip=start.strength>0&&previous.grip?.type===start.contact?previous.grip:null;
 gripSelections.delete(anim);
 if(anim.officiating&&['early_cover','cover'].includes(anim.to?.id)&&downPose(start.d)){anim.seq=[start,...coverChoreo(start.a,start.d,anim.to.id==='early_cover')];}
 if(anim.officiating&&anim.to?.id==='near_kickout'&&anim.from?.id==='cover'&&!anim.reversed&&start.contact==='leg'&&downPose(start.d)){anim.seq=[start,...heldCoverKickout(start.a,start.d)];}
 if(!anim.officiating&&anim.to){anim.duration=anim.desc.duration;anim.outsideEnd=false;anim.topEnd=false;groundChoreo(anim);outsideChoreo(anim);topChoreo(anim);}
 stretchHandover(anim);
}
// A long opening span (from the ropes, floor or corner) gets time to cover the
// distance instead of gliding across the ring at the clip's authored speed.
// Later keys keep their absolute timing; they just start later.
const HANDOVER_SPEED=.35,HANDOVER_MAX=950;
function stretchHandover(anim){
 const s0=anim.seq[0],s1=anim.seq[1],D=anim.duration;if(!s1||!(D>0))return;
 const dist=Math.max(...['a','d'].map(k=>Math.hypot(s0[k].x-s1[k].x,s0[k].y-s1[k].y,(s0[k].z||0)-(s1[k].z||0))));
 const span=(s1.t-s0.t)*D,need=Math.min(dist/HANDOVER_SPEED,HANDOVER_MAX);if(need<=span)return;
 const extra=need-span,N=D+extra,remap=t=>t<=s0.t?t:(t*D+extra)/N;
 anim.seq=anim.seq.map((f,i)=>i?{...f,t:remap(f.t)}:f);
 if(anim.officiating)anim.officiating={...anim.officiating,begin:remap(anim.officiating.begin),end:remap(anim.officiating.end)};
 anim.duration=N;anim.handoverStretch=Math.round(extra);
}
let anim=null,progress=0,playing=false,last=0;
// The workshop is inspector-only. All mutations are confined to a clone
// of the composed sequence, never core poses, graph nodes or saved games.
let editorOriginal=null,editorHistory=[],editorFuture=[],editorIndex=0,editorExported=null;
const editorClone=o=>JSON.parse(JSON.stringify(o));
const editorFields=[['x','Root X',-320,320],['y','Root Y',-140,140],['z','Height',0,100],['rot','Rotation',-720,720],['face','Facing',-1,1],
 ...['Torso','Left shoulder','Left elbow','Right shoulder','Right elbow','Left hip','Left knee','Right hip','Right knee'].map((name,i)=>[i,name,-360,360])];
const editorOpen=()=>$('poseEditor')?.open;
function editorDraftState(){
 if(!anim||!editorOriginal)return 'No clip selected.';
 const current=JSON.stringify(anim.seq);
 if(current===JSON.stringify(editorOriginal))return 'Original composed clip.';
 if(current===editorExported)return 'Draft JSON prepared · copy it before switching clips.';
 return 'Draft edited · export before switching clips.';
}
function editorResetForClip(){
 if(!$('poseEditor'))return;
 editorOriginal=anim?editorClone(anim.seq):null;editorHistory=[];editorFuture=[];editorIndex=0;editorExported=null;
 if(anim)anim.seq=editorClone(anim.seq);
 $('editExportLabel').hidden=true;$('editJSON').value='';
 editorSync();
}
function editorSync(){
 if(!$('poseEditor'))return;
 const keys=$('editKey'),seq=anim?.seq||[],has=seq.length>0;
 editorIndex=clamp(editorIndex,0,Math.max(0,seq.length-1));
 keys.replaceChildren();
 seq.forEach((q,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=(i+1)+' · '+(q.t*100).toFixed(1)+'% · '+(q.stage||'Key');keys.append(o);});
 keys.value=String(editorIndex);
 for(const id of ['editKey','editActor','editExport','editReset'])$(id).disabled=!has;
 $('editPrevious').disabled=!has||editorIndex===0;$('editNext').disabled=!has||editorIndex===seq.length-1;
 $('editUndo').disabled=!editorHistory.length;$('editRedo').disabled=!editorFuture.length;
 $('editFrameBack').disabled=!has;$('editFrameForward').disabled=!has;
 $('editDraftState').textContent=editorDraftState();
 $('editInsert').disabled=!has||!!anim?.officiating;
 $('editDelete').disabled=!has||!!anim?.officiating||editorIndex===0||editorIndex===seq.length-1||!!seq[editorIndex]?.aerialImpact;
 $('editTime').disabled=$('editDelete').disabled;
 const fields=$('editFields');fields.replaceChildren();
 if(!has){$('editReadout').textContent='Select a mapped move.';return;}
 const key=seq[editorIndex],side=$('editActor').value,pose=key[side];
 $('editTime').value=(key.t*100).toFixed(3);
 for(const [prop,name,min,max] of editorFields){
  const label=document.createElement('label'),input=document.createElement('input');label.textContent=name;input.type='number';input.min=min;input.max=max;input.step=prop==='face'?2:1;
  input.value=String(typeof prop==='number'?pose.angles[prop]:pose[prop]);
  input.addEventListener('change',()=>{
   if(input.value.trim()===''||!Number.isFinite(Number(input.value))){editorSync();return;}
   editorRemember();let v=clamp(Number(input.value),min,max);if(prop==='face')v=v<0?-1:1;
   const p=anim.seq[editorIndex][side];if(typeof prop==='number')p.angles[prop]=v;else p[prop]=v;
   editorRefresh(true);
  });label.append(input);fields.append(label);
 }
}
function editorRemember(){
 if(!anim)return;
 editorFuture=[];editorHistory.push({seq:editorClone(anim.seq),index:editorIndex});
 if(editorHistory.length>40)editorHistory.shift();
}
function inspectorPauseAt(t){
 if(!anim)return;
 progress=clamp(t);playing=false;last=0;$('pause').textContent='Resume';requestDraw();
}
function editorSeek(){if(anim)inspectorPauseAt(anim.seq[editorIndex].t);}
function editorStep(dir){if(anim)inspectorPauseAt(progress+dir*(1000/30)/Math.max(1,anim.duration));}
function editorRefresh(seek=false){
 if(!anim)return;
 gripSelections.delete(anim);anim.impacts=impactCues(anim,anim.to);
 $('editExportLabel').hidden=true;$('editJSON').value='';
 editorSync();if(seek)editorSeek();else requestDraw();
}
function wireEditor(){
 if(!$('poseEditor'))return;
 $('poseEditor').addEventListener('toggle',()=>{if(editorOpen()){editorSync();inspectorPauseAt(progress);}requestDraw();});
 $('editKey').onchange=()=>{editorIndex=Number($('editKey').value);editorSync();editorSeek();};
 $('editActor').onchange=()=>{editorSync();requestDraw();};
 $('editFrameBack').onclick=()=>editorStep(-1);
 $('editFrameForward').onclick=()=>editorStep(1);
 $('editPrevious').onclick=()=>{editorIndex=Math.max(0,editorIndex-1);editorSync();editorSeek();};
 $('editNext').onclick=()=>{editorIndex=Math.min(anim.seq.length-1,editorIndex+1);editorSync();editorSeek();};
 $('editTime').onchange=()=>{
  if(!anim||$('editTime').disabled)return;
  const v=$('editTime').value;if(!v.trim()||!Number.isFinite(Number(v))){editorSync();return;}
  const seq=anim.seq,i=editorIndex,lo=seq[i-1].t+.001,hi=seq[i+1].t-.001;
  if(lo>hi){editorSync();return;}
  editorRemember();seq[i].t=clamp(Number(v)/100,lo,hi);editorRefresh(true);
 };
 $('editInsert').onclick=()=>{
  if(!anim||anim.officiating)return;
  const t=clamp(progress),seq=anim.seq;
  if(t<.001||t>.999||seq.some(q=>Math.abs(q.t-t)<.001)){ $('editReadout').textContent='Move the playhead between existing keys first.';return;}
  const f=at(anim,t),p={t,a:copy(f.a),d:copy(f.d),contact:f.contact,owner:f.owner,strength:f.strength,contactClip:f.contactClip,stage:'Draft key'};
  editorRemember();editorIndex=seq.findIndex(q=>q.t>t);seq.splice(editorIndex,0,p);editorRefresh(true);
 };
 $('editDelete').onclick=()=>{if(!anim||$('editDelete').disabled)return;editorRemember();anim.seq.splice(editorIndex,1);editorIndex=Math.max(0,editorIndex-1);editorRefresh(true);};
 $('editUndo').onclick=()=>{if(!anim||!editorHistory.length)return;editorFuture.push({seq:editorClone(anim.seq),index:editorIndex});const old=editorHistory.pop();anim.seq=old.seq;editorIndex=old.index;editorRefresh(true);};
 $('editRedo').onclick=()=>{if(!anim||!editorFuture.length)return;editorHistory.push({seq:editorClone(anim.seq),index:editorIndex});const next=editorFuture.pop();anim.seq=next.seq;editorIndex=next.index;editorRefresh(true);};
 $('editReset').onclick=()=>{if(!anim||!editorOriginal)return;editorRemember();anim.seq=editorClone(editorOriginal);editorIndex=0;editorRefresh(true);};
 $('editExport').onclick=()=>{
  if(!anim)return;
  $('editJSON').value=JSON.stringify({format:'office-composed-animation-draft-v1',from:anim.from?.id||null,to:anim.to?.id||null,lead:anim.lead,clip:anim.desc.clip,duration:anim.duration,officiating:anim.officiating||null,seq:anim.seq},null,2);
  editorExported=JSON.stringify(anim.seq);$('editDraftState').textContent=editorDraftState();
  $('editExportLabel').hidden=false;$('editJSON').focus();$('editJSON').select();
 };
 for(const id of ['editSkeleton','editContact','editRaw'])$(id).onchange=requestDraw;
}
function paintEditorOverlay(f,resolved,clip){
 if(!editorOpen())return;
 const actor=$('editActor').value,raw=skeleton(f[actor]),shown=resolved[actor];
 ctx.save();ctx.lineWidth=1;
 const path=(p,q,color)=>{ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();};
 const dot=(p,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,2.5,0,Math.PI*2);ctx.fill();};
 const bones=(sk,color)=>{
  path(sk.hip,sk.shoulder,color);path(sk.shoulder,sk.head,color);
  for(const limb of [...sk.arms,...sk.legs]){path(limb[0],limb[1],color);path(limb[1],limb[2],color);limb.forEach(p=>dot(p,color));}
  dot(sk.hip,color);dot(sk.shoulder,color);dot(sk.head,color);
 };
 if($('editRaw').checked)bones(raw,'#f098ba');
 if($('editSkeleton').checked)bones(shown,'#80efff');
 if($('editContact').checked&&f.contact){
  const a=f.owner==='d'?resolved.d:resolved.a,d=f.owner==='d'?resolved.a:resolved.d;
  const p=contactPoints(a,d,f.contact,f.contactClip||clip,f.grip),end=p.strike?p.end:p.arm[2];
  path(end,p.target,'#ffcf68');dot(end,'#ffcf68');dot(p.target,'#ff785e');
 }
 ctx.restore();
 $('editReadout').textContent='Cyan: solved skeleton · Pink: raw pose · Gold/red: contact gap. '+(f.contact?'Residual '+Number(resolved.residual).toFixed(2)+' px · root correction '+Number(resolved.shift).toFixed(2)+' px.':'No active contact.');
}
function fillSelect(el,values,preferred){el.replaceChildren();for(const n of values){const o=document.createElement('option');o.value=n.id;o.textContent=title(n)+' · '+n.id;el.append(o)}if(values.some(n=>n.id===preferred))el.value=preferred}
function match(n,q){return (n.id+' '+title(n)).toLowerCase().includes(q)}
function refreshSources(){const q=$('filter').value.trim().toLowerCase(),edge=$('mode').value==='edge',old=$('from').value;let list=edge?nodes.filter(n=>n.next.length&&(!q||match(n,q)||n.next.some(([id])=>match(A[id],q)))):nodes;fillSelect($('from'),list,old||'lockup');$('from').disabled=!edge;refreshTargets()}
function refreshTargets(){const q=$('filter').value.trim().toLowerCase(),edge=$('mode').value==='edge',from=A[$('from').value],old=$('to').value;let list=edge?(from?.next||[]).map(([id])=>A[id]):nodes;if(q){const filtered=list.filter(n=>match(n,q));if(filtered.length||!edge)list=filtered}fillSelect($('to'),list,old||'sx_vertical');select()}
function select(){requestDraw();const edge=$('mode').value==='edge',from=edge?A[$('from').value]:null,to=A[$('to').value];playing=false;progress=0;last=0;
 anim=to&&(!edge||from?.next.some(([id])=>id===to.id))?build(from,to,$('lead').value):null;if(anim)anim.impacts=impactCues(anim,to);editorResetForClip();$('pause').textContent='Pause';$('play').disabled=!anim;$('pause').disabled=!anim;$('scrub').disabled=!anim;
 if(!to){$('clipName').textContent='No matching nodes';$('kind').textContent='Change the filter';$('state').textContent='';$('line').textContent='';return}
 $('clipName').textContent=(from?title(from)+' → ':'')+title(to);
 const lead=$('lead').value==='w'?'Gold':'Blue',defender=lead==='Gold'?'Blue':'Gold';$('line').textContent=to.lines[0].replaceAll('{A}',lead).replaceAll('{D}',defender).replaceAll('{W}','Gold').replaceAll('{F}','Blue');
 $('kind').textContent=anim?(anim.desc.custom?'CUSTOM CLIP':'SHARED PROCEDURAL CLIP')+' · '+anim.desc.clip+(anim.desc.attempt?' · attempted '+anim.desc.attempt:''):'UNMAPPED — no animation';
 $('state').textContent=(from?'Source: '+from.id+' / '+from.zone+'\n':'Neutral preview\n')+'Destination: '+to.id+' / '+to.zone+'\nControl '+(to.reverse?'reverses':'retained')+' · down: '+(to.down||'none')+(to.blockOf?' · block of '+to.blockOf:to.counterOf?' · counter of '+to.counterOf:'');
 $('duration').textContent=anim?(anim.duration/1000).toFixed(2)+' s':'—';$('scrub').value='0';
}
function advance(d){const el=$('to');if(!el.options.length)return;el.selectedIndex=(el.selectedIndex+d+el.options.length)%el.options.length;select()}
if(!live&&!auditOnly){$('filter').oninput=refreshSources;$('mode').onchange=refreshSources;$('from').onchange=refreshTargets;$('to').onchange=select;$('lead').onchange=select;$('prev').onclick=()=>advance(-1);$('next').onclick=()=>advance(1);
$('play').onclick=()=>{if(anim){progress=0;playing=true;last=0;$('pause').textContent='Pause';requestDraw();}};$('pause').onclick=()=>{if(!anim)return;if(!playing&&progress>=1)progress=0;playing=!playing;last=0;$('pause').textContent=playing?'Pause':'Resume';requestDraw();};$('scrub').oninput=()=>inspectorPauseAt(Number($('scrub').value)/1000);
}
function showAuditReview(items,listId='auditReview'){
 const list=$(listId);if(!list)return;
 list.replaceChildren();
 if(!items.length){list.textContent='No sampled edge exceeded the 2 px review threshold.';return;}
 for(const item of items){
  const btn=document.createElement('button');btn.type='button';
  btn.textContent=title(A[item.from])+' → '+title(A[item.to])+' · '+item.residual.toFixed(1)+' px at '+Math.round(item.t*100)+'% · '+item.category;
  btn.title=item.from+' → '+item.to+' · '+item.contact;
  btn.onclick=()=>{
   if(anim&&editorOriginal&&JSON.stringify(anim.seq)!==JSON.stringify(editorOriginal)&&JSON.stringify(anim.seq)!==editorExported){$('auditNotice').textContent='Export or reset the current draft before opening another edge.';return;}
   $('auditNotice').textContent='Showing the sampled baseline frame (not a live-match outcome).';
   $('filter').value='';$('mode').value='edge';$('lead').value='w';refreshSources();
   $('from').value=item.from;refreshTargets();$('to').value=item.to;select();
   $('poseEditor').open=true;inspectorPauseAt(item.t);
   $('scrub').focus();$('arena').scrollIntoView({block:'nearest'});
  };list.append(btn);
 }
}
// MA11: compare actual authored keyframe motion, not descriptor names.
// Ignore descriptive labels, nominal clip duration and absolute origin;
// exact matches are review candidates, not proof of duplicate visuals.
function motionFingerprint(clip){
 const keys=clip.seq.slice(1),origin=keys[0]?.a;if(!origin)return null;
 const pose=p=>[p.x-origin.x,p.y-origin.y,p.z,p.face,p.rot,...p.angles].map(v=>Math.round(v*100)/100);
 return JSON.stringify(keys.map(k=>[Math.round(k.t*10000),k.contact,k.owner||'a',pose(k.a),pose(k.d)]));
}
function* auditSteps(){
 let custom=0,shared=0,edges=0,covered=0,invalid=0,contactSamples=0,contactReview=0,rawReview=0,contactEdges=0,maxShift=0,missing=[];
 const contactBreakdown={},engaged=new Map(),transitions=new Map(),fingerprints=new Map();
 const comparable=new Set(['strike','running','suplex','power','neck','aerial','springboard','dive','submission','rest','ground','corner','superplex','rope','outside','lucha']);
 const retain=(map,item)=>{const key=item.to,old=map.get(key);if(!old||old.residual<item.residual)map.set(key,item);};
 for(const n of nodes){
  const d=descriptor(n),clip=build(null,n);
  if(clip){
   if(d.custom)custom++;else shared++;
   if(!n.blockOf&&!n.counterOf&&!n.reverse&&comparable.has(n.family)){
    const sig=motionFingerprint(clip);
    if(sig){const key=n.family+':'+sig,group=fingerprints.get(key)||[];group.push(n.id);fingerprints.set(key,group);}
   }
  }else missing.push(n.id);
  for(const [id] of n.next){
   edges++;const b=build(n,A[id]);if(!b)continue;covered++;let edgeReview=false;
   for(const t of [0,.25,.5,.75,1]){
    const f=at(b,t);
    if([f.a,f.d].some(r=>![r.x,r.y,r.z,r.rot,...r.angles].every(Number.isFinite)))invalid++;
    const resolved=resolveFrame(f,b.desc.clip);
    if([resolved.a,resolved.d].some(sk=>![sk.hip,sk.shoulder,sk.head,...sk.arms.flat(),...sk.legs.flat()].every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))))invalid++;
    if(!f.contact)continue;
    contactSamples++;
    const active=(f.strength??1)>.85,category=(f.contact==='strike'?'strike':'grip')+(active?'Engaged':'Transition'),group=contactBreakdown[category]||(contactBreakdown[category]={samples:0,review:0});
    group.samples++;
    if(resolved.raw>2)rawReview++;
    maxShift=Math.max(maxShift,resolved.shift);
    if(resolved.residual>2){
     group.review++;contactReview++;edgeReview=true;
     retain(active?engaged:transitions,{from:n.id,to:id,t,residual:resolved.residual,contact:f.contact,category});
    }
   }
   if(edgeReview)contactEdges++;
  }
  yield;
 }
 const top=map=>[...map.values()].sort((a,b)=>b.residual-a.residual||a.to.localeCompare(b.to)).slice(0,12);
 const engagedReview=top(engaged),transitionReview=top(transitions),duplicateMotion=[...fingerprints.values()].filter(g=>g.length>1).sort((a,b)=>b.length-a.length||a[0].localeCompare(b[0]));
 if(!auditOnly){
  showAuditReview(engagedReview);showAuditReview(transitionReview,'auditTransitions');
  const duplicates=$('auditDuplicates');if(duplicates)duplicates.textContent=duplicateMotion.length?duplicateMotion.map(g=>g.join(' / ')).join('\n'):'No exact matching motion fingerprints within the audited move families.';
  $('nodeCount').textContent=nodes.length;$('edgeCount').textContent=edges;$('customCount').textContent=custom;$('sharedCount').textContent=shared;$('coveredCount').textContent=covered;$('missingCount').textContent=edges-covered;
  const breakdown=Object.entries(contactBreakdown).map(([k,v])=>k+': '+v.review+'/'+v.samples+' over 2 px').join('; ');
  $('coverageText').textContent=custom+' custom-node mappings, '+shared+' shared-node mappings. '+covered+' of '+edges+' authored edges compose a clip. '+invalid+' non-finite sampled poses. '+contactReview+' of '+contactSamples+' sampled contact poses exceed 2 px after bounded correction (before correction: '+rawReview+'; '+contactEdges+' edges need review). '+breakdown+'. '+duplicateMotion.length+' exact motion groups for review. '+(missing.length?'Unmapped nodes: '+missing.join(', '):'No unmapped graph nodes.')+' Visual quality is not assessed by this check.';
 }
 return{nodes:nodes.length,edges,custom,shared,covered,invalid,contactSamples,contactReview,rawReview,contactEdges,maxShift,missing,contactBreakdown,engagedReview,transitionReview,duplicateMotion};
}
// Keep the synchronous diagnostic API available for explicit automated
// checks, but don't block the inspector on 32,000+ samples during startup.
function audit(){const job=auditSteps();let result;do{result=job.next();}while(!result.done);return result.value;}
function auditInBatches(){
 const job=auditSteps();$('coverageText').textContent='Checking graph coverage in the background…';
 function batch(){try{const end=performance.now()+6;let result;do{result=job.next();if(result.done)return;}while(performance.now()<end);setTimeout(batch,0);}catch(e){fail(e);}}
 setTimeout(batch,0);
}
window.RingAnimationLab={descriptor,build,at,hitStopTime,hitStopActive,hitStopPlan,cuePlaybackTime,impactFX,paintImpactFX,audit,skeleton,contactSolve,resolveFrame,wrestler,manager,referee,contactShadowSpec,paintContactShadow,paintRingShadows,paintArenaAmbient,paintMatLighting,paintCRT,setCRT,crtOn,refereeSignalPose,makePortraitHead,paintPortraitHead,portraitRearProfile,actionHeadView,stageRingExchange,botchClip,balconyClip,presentationFrame,presentationHandContact,presentationArmTarget,presentationTandemContact,bridgePose,handoverStart,pinKind,pinFrames,impactCues,majorImpactProfile,prepareMajorImpacts,impactBroadcast,finisherChoreo,signatureRank,signatureChoreo,fatiguePose,matPose,outsideChoreo,topChoreo,arenaZone,environmentFrame,R,neutral};
let drawRequest=null;
function requestDraw(){if(!document.hidden&&drawRequest===null)drawRequest=requestAnimationFrame(draw);}
function draw(now){
 drawRequest=null;if(document.hidden)return;
 if(playing&&anim){if(last)progress+=Math.min(80,now-last)*Number($('speed').value)/anim.duration;last=now;if(progress>=1){if($('loop').checked)progress=0;else{progress=1;playing=false;$('pause').textContent='Resume'}}}
 const poseProgress=anim&&!(editorOpen()&&!playing)?hitStopTime(anim,progress):progress;
 const f=anim?at(anim,poseProgress):neutral(),resolved=resolveFrame(f,anim?.desc.clip),{a,d,residual:err}=resolved;backdrop(now,null,softenEnvironment(environmentFrame(anim,f,resolved,poseProgress)));
 const fx=impactFX(anim,progress,!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);paintImpactFX(fx,'mat');
 a.r={...a.r,actorView:actionHeadView(a,d.ground)};d.r={...d.r,actorView:actionHeadView(d,a.ground)};
 const lead=anim?.lead||'w';const arr=[{s:a,side:lead},{s:d,side:other(lead)}].sort((a,b)=>a.s.ground.y-b.s.ground.y);
 const inside=q=>arenaZone(q.s.r)==='ring';
 for(const q of arr)paintContactShadow(q.s);
 for(const q of arr.filter(inside))wrestler(q.s,q.side,null,null,{shadow:false});paintImpactFX(fx,'ring');frontRopes();for(const q of arr.filter(q=>!inside(q)))wrestler(q.s,q.side,null,null,{shadow:false});paintImpactFX(fx,'outside');
 paintCRT();
 if(anim)paintEditorOverlay(f,resolved,anim.desc.clip);
 if(anim){$('stage').textContent=f.stage;$('elapsed').textContent=(anim.duration*progress/1000).toFixed(2)+' s';$('scrub').value=String(Math.round(progress*1000));$('contact').textContent=f.contact?'Contact target: '+f.contact+' · '+(f.contact==='strike'?'nearest limb distance ':'reach residual ')+err.toFixed(1)+' px (raw '+resolved.raw.toFixed(1)+')'+(err>2?' — review':''):'No active contact constraint';}
 if(playing)requestDraw();
}
// Shared scene painter for the four-person tag broadcast. Kept well away from the
// export list so renderer additions on main never conflict with it.
Object.assign(window.RingAnimationLab,{scene(match){M=match;audience=seating(M);},backdrop,frontRopes});
if(auditOnly)return window.RingAnimationLab;
setCRT(new URLSearchParams(window.location.search).get('crt')!=='0');
if(live){window.OfficeRingLabLive(window.RingAnimationLab,fail);return;}
document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden){if(drawRequest!==null)cancelAnimationFrame(drawRequest);drawRequest=null;}else requestDraw();});
const crtToggle=$('crt');if(crtToggle){crtToggle.checked=crtOn();crtToggle.addEventListener('change',()=>{setCRT(crtToggle.checked);window.parent.postMessage({type:'ring-crt',on:crtOn()},'*');requestDraw();});}
wireEditor();refreshSources();requestDraw();requestAnimationFrame(auditInBatches);
};

})();
