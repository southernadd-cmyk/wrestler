'use strict';
// The original art and captured screens are placed unchanged in a computed phi layout.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const out=path.resolve('promo-output');
const phi=(1+Math.sqrt(5))/2, W=1600,H=2000,M=44,G=20;
const bodyW=W-2*M, bodyH=H-2*M-250-136-2*G;
const left=Math.round((bodyW-G)/phi),right=bodyW-G-left;
const upper=Math.round((bodyH-G)/phi),lower=bodyH-G-upper;
const inputs=['00-cover','02-scouting','03-rankings','04-ringfax','05-tag-division','06-beta-vision'];
for(const name of inputs)if(!fs.existsSync(path.join(out,name+'.png')))throw Error('Missing genuine asset: '+name);
const shot=(name,caption)=>'<figure><img src="'+name+'.png" alt="'+caption+'"><figcaption>'+caption+'</figcaption></figure>';
const html=`<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;background:#f5e7bc;font-family:"DejaVu Sans",Arial,sans-serif;color:#151722;width:${W}px;height:${H}px}
main{width:${W}px;height:${H}px;padding:${M}px;display:grid;grid-template-rows:250px ${bodyH}px 136px;gap:${G}px;background:radial-gradient(ellipse at 20% 20%,#fff4d5 0%,#ead9aa 100%);position:relative}
main:after{content:"";pointer-events:none;position:absolute;inset:14px;border:3px solid #202139}
header{background:#142459;color:#ffdc35;border:6px solid #131722;padding:12px 24px;position:relative;overflow:hidden}
.kicker{font-size:23px;letter-spacing:5px;font-weight:bold;color:#fff4ce;border-bottom:3px solid #d5bd85;padding-bottom:6px}
h1{font-family:"DejaVu Sans Condensed","Arial Black",sans-serif;font-weight:900;font-style:italic;font-size:115px;line-height:1;letter-spacing:-7px;margin:8px 0 0;text-shadow:5px 5px #b82d25}
.subtitle{font-size:36px;font-weight:900;letter-spacing:4px;color:#fff2bc}
.edition{position:absolute;right:25px;top:56px;background:#c52d25;color:#fff2bd;font-weight:900;font-style:italic;font-size:35px;padding:15px 24px;transform:rotate(-5deg);border:4px solid #ffe043;box-shadow:7px 7px #131722}
.body{display:grid;grid-template-columns:${left}px ${right}px;grid-template-rows:${upper}px ${lower}px;gap:${G}px}
.lead{display:flex;flex-direction:column;border:5px solid #151722;background:#fff0ca;overflow:hidden}
.cover{width:100%;height:auto;display:block;border-bottom:5px solid #151722}
.pitch{flex:1;padding:20px 26px;background:repeating-linear-gradient(0deg,#f3e1b3 0px,#f3e1b3 5px,#f4e3b7 6px);display:flex;flex-direction:column;justify-content:center}
.hook{font-family:"DejaVu Sans Condensed",sans-serif;font-weight:900;font-size:54px;line-height:1.02;letter-spacing:-1px;color:#15265a;margin:0 0 16px}
.pitch p{font-size:29px;font-weight:700;line-height:1.3;margin:0}
.tagline{color:#b32c27;font-size:25px;line-height:1.15;font-weight:900;text-transform:uppercase;margin-top:18px;letter-spacing:.2px}
.column{display:flex;flex-direction:column;gap:14px;min-height:0}
figure{margin:0;border:4px solid #121b39;background:#121b39;min-height:0;display:flex;flex-direction:column;justify-content:center;flex:1}
figure img{display:block;width:100%;height:100%;min-height:0;object-fit:contain;background:#11192e;flex:1}
figcaption{padding:7px 12px;line-height:1.1;font-weight:900;font-size:25px;background:#ffd43d;color:#142459;text-transform:uppercase;letter-spacing:.6px;border-top:3px solid #11192e}
.ribbon{background:#bb2c26;color:#fff0be;text-align:center;padding:16px 10px;font-size:30px;line-height:1.1;font-weight:900;font-style:italic;border:4px solid #151722;letter-spacing:1px}
.match{background:#142459;border:5px solid #142459;display:flex;flex-direction:column;min-height:0}
.match .matchhead{background:#b72a23;color:#fff1bc;font-size:35px;padding:9px 14px;font-weight:900;font-style:italic;letter-spacing:1px}
.match figure{border:0;flex:1}
footer{display:flex;flex-direction:column;justify-content:center;background:#c32b23;color:#fff0bc;border:5px solid #151722;padding:12px 24px}
footer strong{font-size:39px;font-weight:900;letter-spacing:1px;line-height:1.1}
footer span{font-size:31px;line-height:1.2;font-weight:bold;letter-spacing:.3px}
</style></head><body><main><header><div class="kicker">NEW RELEASE &nbsp; / &nbsp; INDEPENDENT BRITISH WRESTLING</div><h1>THE OFFICE</h1><div class="subtitle">WRESTLING MANAGEMENT</div><div class="edition">PUBLIC<br>BETA v1.0</div></header><div class="body"><section class="lead"><img class="cover" src="00-cover.png" alt="Original The Office promotional artwork"><div class="pitch"><h2 class="hook">MANAGE THE WRESTLERS,<br>NOT THE PROMOTION.</h2><p>Scout and sign talent. Negotiate bookings. Build tag teams. Navigate backstage politics and make live ringside decisions.</p><div class="tagline">The matches are scripted. The people aren't.</div></div></section><section class="column">${shot('02-scouting','Scout the territory')}${shot('03-rankings','Chase the championships')}<div class="ribbon">FREE TO PLAY<br>NO DOWNLOAD REQUIRED</div></section><section class="match"><div class="matchhead">BETA-VISION &nbsp; / &nbsp; MATCH NIGHT</div>${shot('06-beta-vision','Animated match preview')}</section><section class="column">${shot('04-ringfax','Ringfax wrestling news')}${shot('05-tag-division','Tag team divisions')}</section></div><footer><strong>PLAYTESTERS WANTED!</strong><span>southernadd-cmyk.github.io/wrestler/</span></footer></main></body></html>`;
fs.writeFileSync(path.join(out,'phi-magazine-ad.html'),html);
fs.writeFileSync(path.join(out,'phi-layout.json'),JSON.stringify({phi,canvas:[W,H],margin:M,gap:G,content:{width:bodyW,height:bodyH},columns:[left,right],rows:[upper,lower],ratio:{column:left/right,row:upper/lower},sourceAssets:inputs},null,2));
(async()=>{const b=await chromium.launch({headless:true,args:['--no-sandbox']});try{const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});await p.goto('http://127.0.0.1:8765/promo-output/phi-magazine-ad.html');await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});const bad=await p.evaluate(()=>[...document.querySelectorAll('header,.body,.lead,.column,.match,footer')].filter(el=>el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2).map(el=>el.className||el.tagName));if(bad.length)throw Error('Layout overflow: '+bad.join(', '));await p.screenshot({path:path.join(out,'the-office-phi-magazine-ad.png')});console.log('Rendered magazine advert with original artwork and genuine captures.');}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
