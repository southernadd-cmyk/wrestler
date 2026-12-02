'use strict';
// Switch catch-up S5: the circuit. The desktop's world screens, read as text on the Switch. A career
// is played for twenty weeks, then the Switch's own helpers, lifted from switch/app.js, read every
// promotion record, booking sheet, championship lineage, rival stable wrestler, rivalry, the awards,
// the Hall of Fame, all-time records and circuit news. Every line must read cleanly.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {play}=require('./_world.cjs');
let root;const {problems}=play(7,20,r=>{root=r;});
assert.deepEqual(problems,[],'the career plays cleanly');
const G=root.OfficeGame,D=root.OfficeData,st=G.S;
const app=fs.readFileSync(path.join(__dirname,'../switch/app.js'),'utf8').replace(/\r\n/g,'\n');
function lift(name){
 const at=app.search(new RegExp('^function '+name+'\\(','m'));assert.ok(at>=0,'switch/app.js defines '+name);
 let i=app.indexOf('){',at)+1,d=0;for(;i<app.length;i++){if(app[i]==='{')d++;else if(app[i]==='}'&&--d===0)break;}
 return app.slice(at,i+1);
}
const names=['ratingText','periodText','personName','promoName','beltName','stars','promoterStanding','businessText','promotionText','dateLines','championRows','lineageLines','allTimeLines','awardLines','hallLines','newsLines','sheetSections','rivalryLines','approachText'];
const sw={},plural=app.match(/^const plural=.*$/m)[0];
vm.runInNewContext(plural+'\n'+names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n'),{
 out:sw,G,D,X:root.OfficeMatch,OfficeMemory:root.OfficeMemory,OfficeTerritory:root.OfficeTerritory,OfficeApproaches:root.OfficeApproaches,window:root,s:()=>st,money:G.money,Math,Number,Object,Array,String,isFinite});
const bad=/undefined|NaN|null|\[object|<[a-z]/;
const clean=(lines,what)=>{for(const t of [].concat(lines)){assert.equal(typeof t,'string',what);assert.ok(!bad.test(t),what+' reads cleanly: '+t);}};

// Promotions: record, dates, champions, lineages, records and booking sheet.
let reigns=0,sheets=0;
for(const p of st.promoters){
 const text=sw.promotionText(p);clean(text,'promotion '+p.id);
 assert.match(text,new RegExp('^'+p.name+'\\. '));assert.match(text,/(Booking|Needs reputation \d+|Not returning calls|Will not book you for \d+ weeks?)\./);
 clean(sw.dateLines(p.id),'dates');
 const champs=sw.championRows(p.id);assert.equal(champs.length,D.DIVISION_ORDER.length,'one row per division');for(const c of champs)clean(c.label,'champion');
 for(const div of D.DIVISION_ORDER){const l=sw.lineageLines(p.id,div);clean(l,'lineage');reigns+=G.titleLineage(st,p.id,div).reigns.length;}
 clean(sw.allTimeLines({pid:p.id}),'promotion records');
 const x=sw.sheetSections(p.id);if(x){sheets++;for(const k of ['blurb','card','board','lobby','ended'])clean(x[k],'sheet '+k);}
}
assert.ok(reigns>=2,'championship reigns to read ('+reigns+')');
assert.ok(sheets>=1,'booking sheets to read');
// All-time circuit records, awards, the Hall of Fame and news.
const records=sw.allTimeLines();clean(records,'records');assert.equal(records.length,G.allTimeRecords(st,{}).metrics.length+1,'one line per record');
clean(sw.awardLines(),'awards');clean(sw.hallLines(),'hall');assert.ok(sw.hallLines()[0].includes('Only confirmed results count.'));
const news=sw.newsLines();clean(news,'news');assert.ok(news.length>=1,'circuit news after twenty weeks');
// Rival stables: every wrestler reads, and the approach is offered only when the desktop would allow it.
const stables=root.OfficeApproaches.stables();assert.ok(stables.length>=2,'rival stables');
let viewed=0;
for(const t of stables)for(const w of t.wrestlers){viewed++;const v=root.OfficeApproaches.view(w.id),act=sw.approachText(v);clean(act.why,'approach');
 const allowed=st.roster.length<5&&st.focus>=1&&st.cash>=v.fee&&!v.cooldown&&v.mood!=='Settled';assert.equal(act.can,allowed,'approach gate for '+w.id);}
assert.ok(viewed>=6,'rival wrestlers ('+viewed+')');
// Rivalries.
const feuds=Object.values(st.feuds||{}).filter(f=>f.heat>0||f.closed);
for(const f of feuds){const l=sw.rivalryLines(f);clean(l,'rivalry');assert.match(l[0],/Heat \d+\. (Finished|Ready for the blow-off|Building)\./);}
// Wiring: reachable from More, menus short, approaches confirmed first.
assert.match(lift('more'),/a\('circuit','The circuit',\(\)=>circuit\(/);
for(const f of ['circuit','promotionRecord','bookingSheet','honours']){const n=(lift(f).match(/\ba\('[a-z]+'/g)||[]).length;assert.ok(n<=5,f+' offers at most five choices before Back ('+n+')');}
assert.match(lift('rivalWrestler'),/act\.can\?\[a\('approach',[^\n]*confirm\(/,'an approach is confirmed before it is made');
console.log('PASS Switch world: '+st.promoters.length+' promotions, '+reigns+' reigns, '+sheets+' sheets, '+viewed+' rival wrestlers, '+feuds.length+' rivalries, '+news.length+' news lines');
