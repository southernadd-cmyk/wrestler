'use strict';
// Original 128 BPM entrance anthem. No external recordings or sampled songs.
const fs=require('node:fs');
const SR=44100,beat=60/128,N=Math.ceil(SR*63),L=new Float32Array(N),R=new Float32Array(N);
let seed=81073;const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;};
const tau=2*Math.PI,freq=n=>440*2**((n-69)/12),cache=new Map();
function sample(kind,n,d,muted=false){
 const key=[kind,n,d,muted].join(':');if(cache.has(key))return cache.get(key);
 const a=new Float32Array(Math.ceil(SR*d)),f=freq(n);let low=0,prev=0,ph=0;
 for(let i=0;i<a.length;i++){
  const t=i/SR,x=t*f*tau,attack=Math.min(1,t/.008),release=Math.min(1,(d-t)/.045);let y=0;
  if(kind==='guitar'){
   const e=attack*release*Math.exp(-t*(muted?9:1.9));
   const raw=Math.sin(x)+.46*Math.sin(2*x+.2)+.35*Math.sin(3*x)+.21*Math.sin(5*x)+.13*Math.sin(7*x)+.07*Math.sin(11*x)+noise()*.13*Math.exp(-t*70);
   const z=Math.tanh(raw*2.1*e);low+=(z-low)*.26;y=(low*.9+.1*z)*release;
  }else if(kind==='bass'){
   y=Math.tanh((Math.sin(x)+.36*Math.sin(x*2)+.16*Math.sin(x*3))*1.2)*attack*release*Math.exp(-t*2.2);
  }else if(kind==='lead'){
   const v=x+.10*Math.sin(t*tau*5.6);y=(Math.sin(v)+.38*Math.sin(v*2)+.18*Math.sin(v*3)+.12*Math.sin(v*5))*attack*release*Math.exp(-t*.9)*.7;
  }else if(kind==='kick'){
   ph+=tau*(44+125*Math.exp(-t*43))/SR;y=Math.sin(ph)*Math.exp(-t*15)+noise()*.17*Math.exp(-t*100);
  }else if(kind==='snare'){
   const z=noise();low+=(z-low)*.14;y=((z-low)*.82+Math.sin(t*tau*177)*.42)*Math.exp(-t*16)*Math.min(1,t/.0015);
  }else if(kind==='hat'||kind==='crash'){
   const z=noise();low+=(z-low)*.09;y=(z-low+(.15*Math.sin(x*12.731)+.12*Math.sin(x*17.21)))*Math.exp(-t*(kind==='hat'?48:4.4));
  }
  a[i]=y;
 }
 cache.set(key,a);return a;
}
function hit(kind,n,t,d,g,pan=0,muted=false){const a=sample(kind,n,d,muted),start=Math.round(t*SR),l=g*Math.sqrt((1-pan)/2),r=g*Math.sqrt((1+pan)/2);for(let i=0;i<a.length&&start+i<N;i++){L[start+i]+=a[i]*l;R[start+i]+=a[i]*r;}}
const chords=[40,43,38,45],hook=[[64,67,69,67],[62,64,67,64],[62,66,69,66],[64,67,71,69]];
function power(root,t,d,g,muted){for(const [p,delay] of [[-.72,0],[.72,.012]]){hit('guitar',root,t+delay,d,g,p,muted);hit('guitar',root+7,t+delay+.004,d,g*.74,p,muted);hit('guitar',root+12,t+delay+.009,d,g*.38,p,muted);}}
for(let bar=0;bar<32;bar++){
 const t=bar*4*beat,root=chords[bar%4],quiet=(bar>=4&&bar<11)||(bar>=14&&bar<18),chorus=(bar>=11&&bar<14)||bar>=22,breakdown=bar>=18&&bar<22;
 const gain=quiet?.56:breakdown?.67:1;
 if(bar%4===0)hit('crash',49,t,1.4,.16*gain,-.3);
 for(let j=0;j<8;j++){
  const b=t+j*beat/2;
  if(!breakdown||j%2===0)hit('hat',67,b,.095,.09*gain*(j%2?.7:1),j%2?.30:-.25);
  if([0,4,6].includes(j)||(chorus&&j===3))hit('kick',36,b,.29,.31*gain);
  if(j===2||j===6)hit('snare',38,b,.25,.27*gain);
  if(bar%4===3&&j===7)hit('snare',38,b,.19,.18*gain);
  const bassnote=j===7?root+7:root;
  hit('bass',bassnote,b,.22,.18*gain,0);
  if(chorus){if(j===0||j===3||j===4||j===6)power(root,b,j===0?.53:.31,.135*gain,false);}
  else if(breakdown){if(j===0||j===4)power(root,b,.54,.17*gain,false);}
  else power(root,b,.20,.12*gain,j!==0&&j!==4);
 }
 if(chorus||bar<4){for(let j=0;j<4;j++){const n=hook[bar%4][j],at=t+j*beat;hit('lead',n,at,.40,.15*gain,-.05);hit('lead',n+12,at+.016,.38,.043*gain,.35);}}
}
const end=32*4*beat;power(40,end,2.75,.19,false);hit('bass',40,end,2.5,.23);hit('kick',36,end,.35,.36);hit('crash',49,end,2.8,.25);hit('lead',64,end,2.65,.16);
// Short stereo room reflections, then gentle limiting and fade-out.
const delays=[Math.round(.073*SR),Math.round(.113*SR)];
for(let i=N-1;i>=delays[1];i--){L[i]+=.10*R[i-delays[0]]+.055*L[i-delays[1]];R[i]+=.10*L[i-delays[0]]+.055*R[i-delays[1]];}
const buf=Buffer.alloc(44+N*4);buf.write('RIFF',0);buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(2,22);buf.writeUInt32LE(SR,24);buf.writeUInt32LE(SR*4,28);buf.writeUInt16LE(4,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(N*4,40);
for(let i=0;i<N;i++){const t=i/SR,fade=Math.min(1,(63-t)/.75);buf.writeInt16LE(Math.round(Math.tanh(L[i]*1.4)*.87*32767*fade),44+i*4);buf.writeInt16LE(Math.round(Math.tanh(R[i]*1.4)*.87*32767*fade),46+i*4);}
fs.writeFileSync(process.argv[2]||'indy-anthem.wav',buf);
