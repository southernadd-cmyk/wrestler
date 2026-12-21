'use strict';
// FB05b: Dennis's recommendations side by side. Rendering is read-only, every indicator has a
// text value, and unscouted ratings appear only as the visible scouting range, never exactly.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {engine}=require('./_world.cjs');
const ui=fs.readFileSync(path.join(__dirname,'../assets/js/ui.js'),'utf8').replace(/\r\n/g,'\n');
const sw=fs.readFileSync(path.join(__dirname,'../switch/app.js'),'utf8').replace(/\r\n/g,'\n');
const fn=(src,name)=>{const m=src.match(new RegExp('^function '+name+'\\([^\\n]*\\n?[\\s\\S]*?^}','m'));assert.ok(m,name+' is present');return m[0];};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=html=>html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const plural=(n,a,b)=>n===1?a:(b||a+'s');

const {root}=engine(31),G=root.OfficeGame,D=root.OfficeData;
G.fresh();
const desk=vm.runInNewContext(['runwayGauge','recommendedSigningPanel','recruitRating','recruitCompare'].map(n=>fn(ui,n)).join('\n')+'\n({recommendedSigningPanel,recruitCompare})',
 {G,money:G.money,esc,plural});
const speak=vm.runInNewContext(fn(sw,'recruitHint')+'\nrecruitHint',{G,money:G.money});

// 1. Helper: two strongest, two weakest, distinct, from visible bands, in a stable order.
const options=G.signingRecommendations();
assert.equal(options.length,3);
for(const {w} of options){
 const p=G.recruitStrengths(w),keys=[...p.strongest,...p.weakest].map(r=>r.key);
 assert.equal(p.strongest.length,2);assert.equal(p.weakest.length,2);
 assert.equal(new Set(keys).size,4,'strengths and weaknesses never repeat an attribute');
 for(const r of [...p.strongest,...p.weakest]){
  assert.ok(D.SCOUT_ATTRIBUTES.includes(r.key));
  assert.deepEqual({lo:r.lo,hi:r.hi,exact:r.exact},{...G.scoutBand(w,r.key)},'value is the visible scouting band');
 }
 const mid=r=>(r.lo+r.hi)/2;
 assert.ok(mid(p.strongest[1])>=mid(p.weakest[1]),'strongest ranks at or above weakest');
}

// 2. Rendering is read-only (no save or RNG change) and deterministic.
const before=JSON.stringify(G.S);
const html=desk.recommendedSigningPanel(options,true,options[0].w.id);
assert.equal(JSON.stringify(G.S),before,'rendering the comparison does not change the career');
assert.equal(desk.recommendedSigningPanel(options,true,options[0].w.id),html,'deterministic');
const spoken=options.map(({w,f,label})=>speak(w,f,label));
assert.equal(JSON.stringify(G.S),before,'speaking the comparison does not change the career');

// 3. Every column writes fee, wage, weeks covered and ratings as text; gauges are decorative.
assert.equal((html.match(/class="recruit-col"/g)||[]).length,3);
assert.match(html,/role="group" aria-label="Strengths and weaknesses/);
assert.match(html,/runway-cells" aria-hidden="true"/);
const cols=html.split('class="recruit-col"').slice(1);
options.forEach(({w,f},i)=>{
 const t=text(cols[i]);
 assert.ok(t.includes('Fee '+G.money(f.fee))&&t.includes('Wage '+G.money(w.wage)+' /wk'),'fee and wage in text');
 assert.match(t,new RegExp(f.runway+' full '+plural(f.runway,'week')+' covered'));
 assert.match(t,/Strongest .* Weakest /);
});

// 4. No exact rating leaks for an unscouted recruit: estimated skills show only lo–hi.
const unscouted=options.map(x=>x.w).find(w=>['ring','psych','safe','mic'].some(k=>!G.scoutBand(w,k).exact));
assert.ok(unscouted,'a recommended recruit has unscouted skills');
const col=cols[options.findIndex(x=>x.w===unscouted)],line=spoken[options.findIndex(x=>x.w===unscouted)];
for(const r of [...G.recruitStrengths(unscouted).strongest,...G.recruitStrengths(unscouted).weakest]){
 if(r.exact)continue;
 assert.ok(col.includes('<b>'+r.lo+'–'+r.hi+'</b> <small>est.</small>'),r.key+' shown as an estimated range');
 assert.ok(line.includes(r.label.replace(' / ',' or ')+' '+r.lo+' to '+r.hi),r.key+' spoken as a range');
}
// Moving a hidden rating inside its band changes nothing the player can see or hear.
const key=['ring','psych','safe','mic'].find(k=>!G.scoutBand(unscouted,k).exact),band=G.scoutBand(unscouted,key),real=unscouted[key];
const views=[];
for(const v of [band.lo,band.hi]){unscouted[key]=v;views.push([desk.recruitCompare(options),speak(unscouted,options.find(x=>x.w===unscouted).f,'x')]);}
unscouted[key]=real;
assert.deepEqual(views[0],views[1],'hidden value inside one band does not alter display, ranking or speech');
// Scouted skills are shown exactly, as the scouting report already does.
unscouted.scoutedSkills=[...(unscouted.scoutedSkills||[]),key];
assert.ok(G.recruitStrengths(unscouted).strongest.concat(G.recruitStrengths(unscouted).weakest).every(r=>r.key!==key||r.exact));
unscouted.scoutedSkills.pop();

// 5. Empty market: no comparison. Switch adds no new choices or scan stops.
assert.equal(desk.recruitCompare([]),'');
assert.doesNotMatch(desk.recommendedSigningPanel([],false,null),/recruit-compare/);
assert.equal((sw.match(/recruitHint\(w,f,label\)\),scanLabel:w\.name\+', '\+w\.style\}/g)||[]).length,2,'Switch reuses the existing recruit choices and scan labels');
assert.match(spoken[0],/^Longest cash reserve\. .* weeks covered\. Strongest: .+\. Weakest: .+\.$/);
console.log('PASS FB05b: read-only side-by-side recruit comparison, text values, scouting ranges only, Switch speech without new stops');
