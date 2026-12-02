'use strict';
// Fixed-seed rating calibration: ordinary cards across all promotions and
// deliberately favourable, trained main-event pairings. No forced star quotas.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const lab=require('../tools/graph-lab/core.js'),root={};
for(const file of ['data.js','roster-registry.js','technique-registry.js','technique-backgrounds.js','match-catalog.js','graph-narration.js','match-graph.js','match-commentary.js','match-engine.js','sheets.js'])
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/js',file),'utf8'),{window:root,console,Math,Date,JSON},{filename:file});
root.OfficeRosterV4.enableProfiles();
const D=root.OfficeData,M=root.OfficeMatch,roster=lab.roster(D);
const elite=[...roster].sort((a,b)=>(b.ring+b.psych+b.safe)-(a.ring+a.psych+a.safe)).slice(0,12);
const plans=['technical','story','brawl','spots','safe'];
function sample(strong){
 const pool=strong?elite:roster,rows=[];
 for(const plan of plans)for(let i=0;i<(strong?40:100);i++){
  const w=pool[i%pool.length],f=pool[(i*7+19)%pool.length];
  const o=lab.makeOptions(D,{wid:w.id,rid:f.id===w.id?pool[(i+1)%pool.length].id:f.id,plan,seed:61001+i*53,slot:strong?'main':i%2?'main':'mid',finish:['win_clean','lose_clean','win_dirty','lose_protected'][i%4],promotion:D.PROMOS[Math.floor(i/4)%D.PROMOS.length].id});
  if(strong){o.feudHeat=65;o.preparation={ring:4,psych:4,safe:3,mic:3};o.blowoff=true;}
  const m=lab.runMatch(root,o),stars=m.final.stars;
  assert.ok(Number.isFinite(stars)&&stars>=0&&stars<=5&&Number.isInteger(stars*4));
  rows.push({plan,stars});
 }
 return rows;
}
const stats=rows=>({n:rows.length,mean:rows.reduce((s,r)=>s+r.stars,0)/rows.length,four:rows.filter(r=>r.stars>=4).length,five:rows.filter(r=>r.stars===5).length});
const ordinary=sample(false),strong=sample(true),a=stats(ordinary),b=stats(strong);
const byPlan=Object.fromEntries(plans.map(p=>[p,stats(ordinary.filter(r=>r.plan===p))]));
assert.ok(a.mean>=2.7&&a.mean<=3.2,'ordinary mean should stay near three stars');
assert.ok(a.four/a.n<=.15&&a.four/a.n>=.015,'four stars should be unusual but attainable');
assert.ok(a.five/a.n<=.02,'ordinary classics must be rare');
assert.ok(b.five>0&&b.mean>a.mean+.7,'excellent prepared wrestlers can still earn classics');
const active=plans.filter(p=>p!=='safe').map(p=>byPlan[p].mean);
assert.ok(Math.max(...active)-Math.min(...active)<.5,'no dominant active plan across promotions');
assert.ok(byPlan.safe.mean<Math.min(...active),'safe is a meaningful tradeoff');
// Controlled fixtures: duration alone, a repeated false finish and a double
// count-out cannot inflate the rating. Sustained audience response matters.
const m=M.create(lab.makeOptions(D,{wid:roster[0].id,rid:roster[1].id,seed:92}));
Object.assign(m,{qN:100,qSum:6000,bonus:0,crowd:65,crowdPeak:90,crowdSum:6500,nearfalls:2});
const part=k=>M._starParts(m).find(p=>p[0]===k)?.[2]||0;
const before=M._stars(m,true),nf=part('nearfalls'),crowd=part('crowd');
m.minutes=25;m.nearfalls=8;m.outcome='double';
assert.equal(M._stars(m,true),before);assert.equal(part('nearfalls'),nf);
m.crowdSum=8500;assert.ok(part('crowd')>crowd);
m.outcome='nc';assert.ok(M._stars(m,true)<=1.5);
m.outcome='dq';assert.ok(M._stars(m,true)<=2.5);
console.log('PASS star calibration '+JSON.stringify({ordinary:a,elite:b,byPlan}));
