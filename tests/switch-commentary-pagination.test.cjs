'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../switch/app.js'),'utf8');
const start=source.indexOf('function commentaryGroups('),end=source.indexOf('function reportPages(',start);
assert.ok(start>=0&&end>start);
let shown,returned=0;
const ctx={innerWidth:1280,innerHeight:720,document:{body:{dataset:{}}},getComputedStyle:()=>({fontSize:'19px'}),screen:(title,body,choices,opts)=>{shown={title,body,choices,opts};},a:(id,label,run)=>({id,label,run}),back:run=>({id:'back',run})};
vm.createContext(ctx);vm.runInContext(source.slice(start,end),ctx);
const entries=Array.from({length:90},(_,i)=>'Vic: Entry '+(i+1)+'. The competitors exchange holds.');
const groups=(w,h,f=19,ui='')=>Array.from(ctx.commentaryGroups(entries,w,h,f,ui),row=>Array.from(row));
for(const [w,h,f,ui] of [[1280,720,19,''],[1920,1080,21,''],[853,426,19,''],[390,844,17,''],[1280,720,26,'larger']]){
 const pages=groups(w,h,f,ui);assert.deepEqual(pages.flat(),entries,'Every line appears once and in order');
 assert.ok(pages.every(p=>p.length>0&&p.length<=10));
 if(w>=1000&&!ui)assert.ok(pages.length<20,'A roomy screen should need far fewer than the original 30 pages');
 else assert.equal(pages.length,30,'Compact or enlarged text preserves three-entry pages');
}
const long=['A'.repeat(1600),...entries];const large=ctx.commentaryGroups(long,1280,720,19,'');
assert.equal(large[0][0],long[0]);assert.equal(large[0].length,1,'Never split or truncate a long entry');
ctx.matchCommentaryPages(entries,()=>returned++);
assert.equal(shown.title,'Match commentary');assert.equal(shown.opts.restoreId,null);
const seen=[];for(;;){seen.push(...shown.body.split('\n').filter(s=>!/^Page /.test(s)));const next=shown.choices.find(c=>c.id==='next');if(!next)break;next.run();if(shown.choices.some(c=>c.id==='next'))assert.equal(shown.opts.restoreId,'next');else assert.equal(shown.opts.restoreId,null);}
assert.deepEqual(seen,entries);
shown.choices.find(c=>c.id==='previous').run();assert.equal(shown.opts.restoreId,'previous');
shown.choices.find(c=>c.id==='back').run();assert.equal(returned,1);
console.log('Commentary: exact order, adaptive packing, compact fallbacks and safe paging passed.');
