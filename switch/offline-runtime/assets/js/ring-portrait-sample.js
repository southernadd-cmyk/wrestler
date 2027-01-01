/* Shared extraction of the exact displayed portrait for ring appearances. */
(function(root){'use strict';
function sampleSkinPixels(data,path=''){
 const m=/\/(\d{2})-(\d)-(\d)\.webp$/.exec(path);
 const [sheet,col,row]=m?m.slice(1).map(Number):[];
 const group=Math.floor(col/3)*3;
 const guides={
  '2-3-6':[[35,56,55,74],[49,39,57,51],[31,48,45,56]], // Kofi: neck, unpainted cheek
  '2-6-2':[[31,32,52,53],[29,53,48,64],[8,65,20,77]], // Aisha: cheek and shoulder
  '1-6-0':[[22,49,51,66]], // Lyra: exposed mouth and chin
  '4-3-4':[[26,27,54,52]] // Mina: face inside head covering
 };
 const regions=guides[sheet+'-'+group+'-'+row]||[[23,22,51,53],[26,53,48,69]];
 const pixels=[];
 for(const [x0,y0,x1,y1] of regions)for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  const i=(y*72+x)*4,[r,g,b,a]=data.subarray(i,i+4),l=.299*r+.587*g+.114*b;
  // Ignore near-black outlines, neutral hair, cool paint and saturated red.
  if(a<210||l<25||r<g+3||r<b+4||g<b-12||r-g>Math.max(70,r*.56)||g-b>Math.max(57,r*.46))continue;
  pixels.push({r,g,b,l});
 }
 if(pixels.length<24)return null;
 pixels.sort((a,b)=>a.l-b.l);
 // Exclude deepest shadows and bright isolated glints. Use the upper
 // middle of the actual tonal distribution, preserving darker complexions.
 const lo=Math.floor(pixels.length*.52),hi=Math.max(lo+1,Math.ceil(pixels.length*.79));
 const mid=pixels.slice(lo,hi),n=mid.length;
 const hex=['r','g','b'].map(k=>Math.round(mid.reduce((s,p)=>s+p[k],0)/n).toString(16).padStart(2,'0')).join('');
 return '#'+hex;
}
const HEAD_W=36,HEAD_H=40;
// The three ages in each group retain their composition. These six
// deliberately different silhouettes are traced from the source artwork,
// in the 72x90 sampling coordinate space. Other cells use the general mask.
const HEAD_GUIDES=[
 // Coordinates follow the actual hair and jaw, not the jacket/neckline.
 [1,3,0,[[12,25],[13,15],[19,7],[29,2],[42,2],[51,7],[57,17],[59,29],[62,34],[60,43],[55,48],[51,57],[44,65],[35,68],[26,64],[20,57],[17,48],[12,43],[10,35]]],
 [1,0,0,[[5,76],[9,56],[10,32],[14,18],[21,9],[30,3],[43,3],[55,10],[63,24],[65,44],[69,65],[69,80],[61,79],[56,66],[48,61],[44,66],[36,69],[29,65],[22,60],[17,70],[14,81],[2,81]]],
 [1,6,0,[[2,81],[8,63],[10,32],[14,17],[23,8],[36,2],[48,4],[59,12],[64,25],[65,45],[68,62],[71,81],[58,81],[53,67],[46,71],[36,74],[27,71],[20,67],[16,81]]],
 [3,0,1,[[2,65],[7,47],[8,29],[14,15],[25,5],[39,0],[55,0],[70,3],[71,15],[65,23],[63,33],[61,41],[54,49],[50,56],[40,63],[29,60],[21,54],[14,48],[11,58],[7,69]]],
 [2,3,6,[[8,26],[10,12],[20,4],[34,1],[49,1],[62,7],[66,15],[60,24],[57,32],[60,39],[56,49],[48,56],[39,61],[30,58],[23,51],[17,43],[12,36]]],
 [1,6,2,[[3,67],[8,49],[9,27],[14,13],[24,6],[34,2],[47,2],[58,9],[64,22],[65,43],[70,60],[70,68],[61,72],[52,59],[45,64],[36,69],[27,65],[20,59],[13,73],[3,76]]],
 [2,6,2,[[2,57],[7,35],[13,18],[23,7],[35,2],[48,3],[61,9],[66,21],[65,31],[63,43],[56,51],[48,59],[38,64],[29,58],[22,52],[17,62],[9,70],[2,72]]],
 [1,0,1,[[10,26],[12,14],[20,6],[31,1],[43,1],[54,8],[60,19],[61,34],[63,39],[58,48],[53,57],[43,66],[35,69],[26,65],[18,56],[14,48],[10,36]]],
 [4,3,4,[[5,68],[7,47],[8,23],[15,12],[27,4],[40,2],[54,8],[61,20],[63,35],[60,45],[55,54],[50,61],[52,71],[44,78],[25,79],[13,75]]],
 [4,6,4,[[5,34],[7,17],[15,7],[24,2],[39,1],[53,5],[65,14],[63,24],[60,31],[62,39],[55,48],[48,55],[37,60],[28,56],[21,48],[13,43]]]
];
function headGuide(path){
 const m=/\/(\d{2})-(\d)-(\d)\.webp$/.exec(path||'');if(!m)return null;
 const [sheet,column,row]=m.slice(1).map(Number);
 return HEAD_GUIDES.find(([s,c,y])=>sheet===s&&row===y&&column>=c&&column<c+3)?.[3]||null;
}
function insideHeadPolygon(x,y,points){
 let inside=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [a,b]=points[i],[c,d]=points[j];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
 }
 return inside;
}
function portraitHeadPixels(data,path=''){
 const W=72,H=82,guide=headGuide(path);
 const pixel=(x,y)=>{const i=(y*72+x)*4;return [data[i],data[i+1],data[i+2],data[i+3]];};
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 // Wider crown and sides than the former oval; taper at the neck without
 // suppressing longer hair along the sides. The face itself is protected.
 const shape=[[0,26],[7,31],[17,34],[30,34],[44,32],[55,30],[64,27],[71,22],[81,0]];
 function halfWidth(y){for(let i=1;i<shape.length;i++)if(y<=shape[i][0]){const [a,b]=shape[i-1],[c,d]=shape[i];return b+(d-b)*(y-a)/(c-a);}return 0;}
 const mask=new Uint8Array(W*H),removable=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x,p=pixel(x,y);
  if(p[3]<160)continue;
  const core=x>=20&&x<=52&&y>=17&&y<=54;
  const envelope=guide?insideHeadPolygon(x+.5,y+.5,guide):Math.abs(x-35.5)<=halfWidth(y);
  if(!envelope)continue;
  mask[i]=1;
  if(guide||core)continue;
  // Background is removed only if it is connected to an outer edge.
  // Match the row's side samples, not a global dark-colour key, so black
  // hair and face paint within the head are not indiscriminately removed.
  const left=pixel(1,y),right=pixel(70,y),nearLeft=pixel(4,y),nearRight=pixel(67,y);
  const match=(edge,near)=>edge[3]>=160&&near[3]>=160&&distance(edge,near)<15&&distance(p,edge)<23;
  if(match(left,nearLeft)||match(right,nearRight))removable[i]=1;
 }
 if(!guide){
  const queue=[];
  const adjacent=(i,fn)=>{const x=i%W,y=Math.floor(i/W);if(x>0)fn(i-1);if(x<W-1)fn(i+1);if(y>0)fn(i-W);if(y<H-1)fn(i+W);};
  const remove=i=>{if(mask[i]&&removable[i]){mask[i]=0;queue.push(i);}};
  for(let i=0;i<mask.length;i++)if(mask[i]&&removable[i]){
   let boundary=i%W===0||i%W===W-1||i<W||i>=W*(H-1);
   adjacent(i,j=>{if(!mask[j])boundary=true;});if(boundary)remove(i);
  }
  for(let k=0;k<queue.length;k++)adjacent(queue[k],remove);
  // Keep only the component connected to the central face. Detached
  // bits of portrait framing must not appear as floating head pixels.
  const seen=new Uint8Array(mask.length),connected=[];
  for(let y=24;y<=44;y++)for(let x=27;x<=45;x++){const i=y*W+x;if(mask[i]&&!seen[i]){seen[i]=1;connected.push(i);}}
  for(let k=0;k<connected.length;k++)adjacent(connected[k],j=>{if(mask[j]&&!seen[j]){seen[j]=1;connected.push(j);}});
  mask.set(seen);
 }
 const head=[];
 for(let j=0;j<HEAD_H;j++)for(let i=0;i<HEAD_W;i++){
  const x0=Math.floor(i*W/HEAD_W),x1=Math.ceil((i+1)*W/HEAD_W),y0=Math.floor(j*H/HEAD_H),y1=Math.ceil((j+1)*H/HEAD_H);
  let n=0,total=0,sums=[0,0,0];
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   total++;if(!mask[y*W+x])continue;
   const p=pixel(x,y);n++;for(let k=0;k<3;k++)sums[k]+=p[k];
  }
  if(n<Math.max(1,total*.42)){head.push(-1);continue;}
  const rgb=sums.map(c=>Math.round(c/n));head.push((rgb[0]<<16)|(rgb[1]<<8)|rgb[2]);
 }
 return head.filter(v=>v>=0).length>=420?head:null;
}
// Clothing is visible only in the lower part of these bust portraits.
// Sample outer shoulders for the main garment, central lower cloth for
// trim. Reject skin-like and border-matching pixels; never invent a swatch
// when there is insufficient evidence.
function portraitCloth(data,skin){
 const pixel=(x,y)=>Array.from(data.subarray((y*72+x)*4,(y*72+x)*4+4));
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 const s=skin?[1,3,5].map(i=>parseInt(skin.slice(i,i+2),16)):null;
 const hex=c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
 const bins=new Map();
 for(let y=76;y<89;y++)for(let x=5;x<67;x++){
  const p=pixel(x,y),[r,g,b,a]=p;
  if(a<200||Math.max(r,g,b)<19)continue;
  if(s&&dist(p,s)<52)continue;
  if(r>g*1.13&&g>b*1.08&&r-g<94&&g-b<73&&(!s||dist(p,s)<85))continue;
  const e=pixel(x<36?1:70,y);if(e[3]>=200&&dist(p,e)<13)continue;
  const shoulder=x<24||x>48,weight=shoulder?2:1,key=[r,g,b].map(v=>Math.round(v/24)).join(',');
  const q=bins.get(key)||{n:0,w:0,r:0,g:0,b:0};q.n++;q.w+=weight;q.r+=r*weight;q.g+=g*weight;q.b+=b*weight;bins.set(key,q);
 }
 const colors=[...bins.values()].map(q=>({n:q.n,w:q.w,c:[q.r/q.w,q.g/q.w,q.b/q.w]}));
 const clusters=colors.map(q=>{const close=colors.filter(v=>dist(q.c,v.c)<39),w=close.reduce((n,v)=>n+v.w,0),n=close.reduce((n,v)=>n+v.n,0);return {w,n,c:[0,1,2].map(k=>close.reduce((n,v)=>n+v.c[k]*v.w,0)/w)};}).sort((a,b)=>b.w-a.w);
 const main=clusters[0];if(!main||main.n<30)return null;
 const trim=clusters.find(q=>q.n>=14&&q.w>=main.w*.15&&dist(q.c,main.c)>65);
 return {base:hex(main.c),trim:trim?hex(trim.c):null};
}
// Extract hair directly from the same 72x90 age portrait as the face.

// Compare each crown pixel with the local background and complexion.

// Prefer a coherent foreground cluster over border or isolated pixels.

function samplePortraitHair(data,skin,head=null){

 if(!/^#[0-9a-f]{6}$/i.test(skin||''))return null;

 const complexion=[1,3,5].map(i=>parseInt(skin.slice(i,i+2),16));

 const pixel=(x,y)=>Array.from(data.subarray((y*72+x)*4,(y*72+x)*4+4));

 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

 const bins=new Map();let foreground=0,skinCount=0;
 const masked=Array.isArray(head)&&head.length===HEAD_W*HEAD_H;

 for(let y=4;y<31;y++)for(let x=23;x<49;x++){

  const c=pixel(x,y);if(c[3]<220)continue;
  // The visible front head is the authority: reject colours removed by
  // its silhouette mask, including the portrait backdrop and framing.
  if(masked){
   const v=head[Math.min(HEAD_H-1,Math.floor(y*HEAD_H/82))*HEAD_W+Math.floor(x*HEAD_W/72)];
   if(!Number.isInteger(v)||v<0||dist(c,[v>>16&255,v>>8&255,v&255])>55)continue;
  }

  const edges=[pixel(1,y),pixel(70,y),pixel(4,y),pixel(67,y)];

  if(edges.some(e=>e[3]>=220&&dist(c,e)<30))continue;

  const skinLike=dist(c,complexion)<44||[.60,.75,.90,1.12].some(k=>dist(c,complexion.map(v=>Math.min(255,v*k)))<24);

  foreground++;if(skinLike){skinCount++;continue;}

  const l=(c[0]+c[1]+c[2])/3;

  if(l<8||l>248)continue;

  const key=c.slice(0,3).map(v=>Math.floor(v/24)).join(',');

  const b=bins.get(key)||{n:0,w:0,sum:[0,0,0],rows:new Set(),cols:new Set()};

  const weight=(x>=28&&x<44?1.4:1)*(y<23?1.3:1);

  b.n++;b.w+=weight;b.rows.add(y);b.cols.add(x);for(let i=0;i<3;i++)b.sum[i]+=c[i]*weight;bins.set(key,b);

 }

 if(foreground>=90&&skinCount/foreground>.86)return {style:'bald'};

 const ranked=[...bins.values()].sort((a,b)=>b.w-a.w),best=ranked[0];

 if(!best||best.n<24||best.rows.size<5||best.cols.size<6)return null;

 const center=best.sum.map(v=>v/best.w),cluster=ranked.filter(b=>dist(center,b.sum.map(v=>v/b.w))<44);

 const weight=cluster.reduce((n,b)=>n+b.w,0),count=cluster.reduce((n,b)=>n+b.n,0);

 if(count<Math.max(35,foreground*.17))return null;

 const rgb=center.map((v,i)=>Math.round(cluster.reduce((n,b)=>n+b.sum[i],0)/weight));

 const hair='#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('');

 const confidence=count>=Math.max(95,foreground*.38)&&best.rows.size>=9&&best.cols.size>=10?'high':'medium';

 return {hair,confidence,maskSupported:masked};

}
// Use the already background-masked head, not the lower clothing swatch.
// Require hair-coloured strands on both sides connected to the crown;
// a beard, short fringe or isolated shoulder pixel cannot qualify.
function sampleHairLength(head,hair,skin){
 if(!Array.isArray(head)||head.length!==HEAD_W*HEAD_H||!hair?.hair||hair.confidence!=='high'||!/^#[0-9a-f]{6}$/i.test(skin||''))return null;
 const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const c=rgb(hair.hair),face=rgb(skin),dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 const shades=[.65,.82,1,1.15,1.3].map(k=>c.map(v=>Math.min(255,v*k)));
 const matching=(x,y)=>{
  const v=head[y*HEAD_W+x];if(v<0||!Number.isFinite(v))return false;
  const p=[v>>16&255,v>>8&255,v&255];
  return dist(p,face)>38&&shades.some(col=>dist(p,col)<36);
 };
 const trace=(lo,hi)=>{
  let first=-1,last=-1,rows=0,gap=0;
  for(let y=7;y<HEAD_H-1;y++){
   let n=0;for(let x=lo;x<=hi;x++)if(matching(x,y))n++;
   if(n>=2){if(first<0)first=y;last=y;rows++;gap=0;}
   else if(++gap>2){if(last>=0)break;gap=0;}
  }
  return {first,last,rows};
 };
 const left=trace(3,11),right=trace(24,32),bottom=Math.min(left.last,right.last);
 if(bottom<31||left.first>14||right.first>14||left.rows<18||right.rows<18)return null;
 return {length:Math.round(15+(bottom-31)*.8),lengthConfidence:'high'};
}
function samplePortrait(img,path){
 const c=document.createElement('canvas');c.width=72;c.height=90;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;g.drawImage(img,0,0,72,90);
 const data=g.getImageData(0,0,72,90).data;
 const skin=sampleSkinPixels(data,path);
 const head=portraitHeadPixels(data,path),hair=samplePortraitHair(data,skin,head),length=sampleHairLength(head,hair,skin);
 return {skin,head,cloth:portraitCloth(data,skin),hair:hair&&length?{...hair,...length}:hair};
}
root.OfficeRingPortraitSample={samplePortrait,sampleSkinPixels,portraitHeadPixels,portraitCloth,samplePortraitHair,sampleHairLength};
})(typeof window!=='undefined'?window:globalThis);
