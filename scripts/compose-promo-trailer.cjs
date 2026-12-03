'use strict';
// 30-second silent promotional edit. Only real captures and original artwork.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const out=path.resolve('promo-output'),W=1920,H=1080,M=48,G=24,phi=(1+Math.sqrt(5))/2;
const left=Math.round((W-2*M-G)/phi),right=W-2*M-G-left;
const imageH=Math.round(left*9/16), imageY=280;
const cards=[
 ['cover','00-cover','THE OFFICE','WRESTLING MANAGEMENT','The matches are scripted. The people aren’t.',4],
 ['scouting','02-scouting','SCOUT THE TERRITORY','SIGN THE RIGHT TALENT','Build your own stable. Negotiate bookings and fees.',4],
 ['teams','05-tag-division','TWO’S COMPANY','TAG TEAMS & CHAMPIONSHIPS','Build chemistry. Climb the rankings.',4],
 ['ringfax','04-ringfax','RINGFAX','NEWS FROM THE TERRITORY','Follow wrestling’s latest stories and rivalries.',4],
 ['match','06-beta-vision','BETA-VISION','ANIMATED MATCH NIGHT','Work the match. Make live ringside decisions.',10],
 ['end','00-cover','PLAYTESTERS WANTED','FREE BROWSER GAME','No download required. Try v1.0 today.',4]
];
const ff=(...args)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});
(async()=>{
 const b=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 const page=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});
 for(const [name,asset,title,subtitle,copy] of cards){
 const html=`<!doctype html><meta charset="utf-8"><style>
 *{box-sizing:border-box}body{margin:0;width:1920px;height:1080px;padding:48px;background:#f1dfb0;color:#142459;font-family:"DejaVu Sans",sans-serif}
 header{height:204px;background:#142459;color:#ffdc35;padding:18px 28px;border:5px solid #141722}
 header small{font-size:26px;letter-spacing:4px;color:#fff2c9;font-weight:bold}h1{font-size:76px;line-height:1.12;margin:5px 0 0;font-style:italic;font-weight:900;text-shadow:4px 4px #b82d25}
 .asset{position:absolute;left:48px;top:${imageY}px;width:${left}px;height:${imageH}px;object-fit:contain;background:#11192e;outline:6px solid #142459}
 aside{position:absolute;left:${M+left+G}px;top:${imageY}px;width:${right}px;height:${imageH}px;background:#ffd43d;border:5px solid #142459;padding:28px;display:flex;flex-direction:column;justify-content:center}
 h2{font-size:54px;line-height:1.06;font-style:italic;margin:0 0 30px;font-weight:900}p{font-size:37px;line-height:1.22;font-weight:bold;margin:0}
 footer{position:absolute;left:48px;right:48px;bottom:48px;background:#ba2923;color:#fff2c7;padding:14px 22px;font-size:32px;font-weight:900;border:5px solid #151722}
 </style><header><small>THE OFFICE &nbsp; / &nbsp; PUBLIC BETA v1.0</small><h1>${title}</h1></header><img class="asset" src="${asset}.png"><aside><h2>${subtitle}</h2><p>${copy}</p></aside><footer>southernadd-cmyk.github.io/wrestler/</footer>`;
 const htmlPath=path.join(out,'card-'+name+'.html');fs.writeFileSync(htmlPath,html);
 await page.goto('http://127.0.0.1:8765/promo-output/card-'+name+'.html');
 await page.evaluate(async()=>{await document.fonts.ready;await document.querySelector('img').decode()});
 const overflow=await page.locator('aside').evaluate(e=>e.scrollHeight>e.clientHeight||e.scrollWidth>e.clientWidth);
 if(overflow)throw Error('Trailer card overflow: '+name);
 await page.screenshot({path:path.join(out,'card-'+name+'.png')});
 }
 }finally{await b.close();}
 const clips=[];
 for(const [name,asset,title,subtitle,copy,duration] of cards){
 const img=path.join(out,'card-'+name+'.png'),clip=path.join(out,'clip-'+name+'.mp4');
 if(name==='match'){
  // Last ten seconds are recorded only after real match action was verified.
  ff('-loop','1','-framerate','30','-i',img,'-sseof','-10','-i',path.join(out,'beta-vision-raw.webm'),'-filter_complex',`[1:v]scale=${left}:${imageH}:force_original_aspect_ratio=decrease,pad=${left}:${imageH}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30[v];[0:v][v]overlay=${M}:${imageY}:shortest=0,format=yuv420p[out]`,'-map','[out]','-t',String(duration),'-an','-c:v','libx264','-preset','fast','-crf','20',clip);
 }else ff('-loop','1','-framerate','30','-i',img,'-t',String(duration),'-an','-vf','format=yuv420p','-c:v','libx264','-preset','fast','-crf','20',clip);
 clips.push(clip);
 }
 const list=path.join(out,'concat.txt');fs.writeFileSync(list,clips.map(x=>"file '"+x.replaceAll("'","'\\''")+"'").join('\n')+'\n');
 ff('-f','concat','-safe','0','-i',list,'-c','copy','-movflags','+faststart',path.join(out,'the-office-30s-trailer.mp4'));
 const seconds=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',path.join(out,'the-office-30s-trailer.mp4')],{encoding:'utf8'}));
 if(Math.abs(seconds-30)>0.5)throw Error('Unexpected trailer duration '+seconds);
 console.log('Created '+seconds+' second trailer using real gameplay.');
})().catch(e=>{console.error(e);process.exitCode=1;});
