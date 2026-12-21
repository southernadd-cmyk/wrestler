'use strict';
// FB05: visual summaries are presentations of existing state. The weekly bill, reserve gauge,
// first-week strip and Switch speech must agree with the detailed figures and never mutate a career.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {engine}=require('./_world.cjs');
const ui=fs.readFileSync(path.join(__dirname,'../assets/js/ui.js'),'utf8').replace(/\r\n/g,'\n');
const sw=fs.readFileSync(path.join(__dirname,'../switch/app.js'),'utf8').replace(/\r\n/g,'\n');
const fn=(src,name)=>{const m=src.match(new RegExp('^function '+name+'\\([^\\n]*\\n?[\\s\\S]*?^}','m'));assert.ok(m,name+' is present');return m[0];};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=html=>html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();

const {root}=engine(27),G=root.OfficeGame;
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/first-week.js'),'utf8'),{window:root});
G.fresh();
const plural=(n,a,b)=>n===1?a:(b||a+'s');

// 1. weeklyBudget agrees with the detailed cost functions and is read-only.
{
 const before=JSON.stringify(G.S),b=G.weeklyBudget();
 assert.equal(JSON.stringify(G.S),before,'reading the weekly budget does not change the career');
 assert.equal(b.cash,G.S.cash);
 assert.equal(b.wages,G.wages());assert.equal(b.overhead,G.overhead());assert.equal(b.training,G.trainingBill());
 assert.equal(b.total,b.wages+b.overhead+b.training);
 assert.equal(b.runway,Math.floor(b.cash/b.total));
 const id=G.S.free.map(w=>w.id).find(x=>G.signingForecast(x)?.affordable);
 assert.equal(G.sign(id),null);
 const signed=G.weeklyBudget();
 assert.equal(signed.wages,G.W(id).wage,'the signed wage appears in the bill');
 assert.equal(signed.total,G.wages()+G.overhead()+G.trainingBill());
 // Zero and negative cash: nothing is covered, and the gauge says so.
 const cash=G.S.cash;
 G.S.cash=0;assert.deepEqual([G.weeklyBudget().runway,G.weeklyBudget().risk],[0,'critical']);
 G.S.cash=-300;assert.deepEqual([G.weeklyBudget().runway,G.weeklyBudget().risk],[0,'critical']);
 G.S.cash=signed.total*3;assert.deepEqual([G.weeklyBudget().runway,G.weeklyBudget().risk],[3,'limited']);
 G.S.cash=signed.total*4;assert.equal(G.weeklyBudget().risk,'buffer');
 G.S.cash=cash;
}

// 2. The shared visuals write every amount in text; graphics are hidden from assistive tech.
const visuals=vm.runInNewContext(['BUDGET_PARTS','costBar','runwayGauge','firstWeekStrip'].map(n=>n==='BUDGET_PARTS'?ui.match(/^const BUDGET_PARTS=.*$/m)[0]:fn(ui,n)).join('\n')+'\n({costBar,runwayGauge,firstWeekStrip})',
 {money:G.money,esc,plural,window:root});
{
 const b=G.weeklyBudget(),bar=visuals.costBar(b),t=text(bar);
 for(const [label,v] of [['Wages',b.wages],['Overheads',b.overhead],['Training and coach',b.training]])assert.match(t,new RegExp(label+' '+G.money(v).replace(/[£,]/g,m=>'\\'+m)));
 assert.match(bar,/class="cost-bar" aria-hidden="true"/);
 assert.doesNotMatch(bar,/cb-training" style/,'a zero cost draws no segment but keeps its key');
 const gauge=visuals.runwayGauge(1,'tight','of costs covered after the fee');
 assert.match(text(gauge),/1 full week of costs covered after the fee/);
 assert.equal((gauge.match(/<i class="on">/g)||[]).length,1);
 assert.match(gauge,/runway-cells" aria-hidden="true"/);
 const many=visuals.runwayGauge(11,'buffer','x');
 assert.equal((many.match(/<i class="on">/g)||[]).length,8);assert.match(many,/<em>\+<\/em>/);assert.match(text(many),/11 full weeks/);
 assert.match(text(visuals.runwayGauge(0,'critical','x')),/0 full weeks/);
}

// 3. The first-week strip mirrors Dennis's checklist and never writes to the save.
{
 const O=root.OfficeOnboarding;assert.ok(O?.progress,'first-week checklist is available');
 const s=JSON.parse(JSON.stringify(G.S));delete s.firstWeek;
 const before=JSON.stringify(s),strip=visuals.firstWeekStrip(s);
 assert.equal(JSON.stringify(s),before,'rendering the strip does not create firstWeek');
 const p=O.progress(JSON.parse(before));
 assert.match(text(strip),new RegExp('First week: '+p.done+' of '+p.total+' done'));
 assert.equal((strip.match(/<i class="on">/g)||[]).length,p.done);
 assert.match(text(strip),new RegExp('Next on Dennis’s checklist: '+p.steps.find(x=>!x.done).title));
 assert.match(strip,/data-firstweek="open"/);
 const done={...s,firstWeek:{signed:true,booked:true,read:true,trained:true,match:true}};
 assert.match(text(visuals.firstWeekStrip(done)),/5 of 5 done.*Checklist complete/);
 assert.equal(visuals.firstWeekStrip({...s,week:2}),'','the strip leaves the desk after the first week');
}

// 4. Switch Edition speaks the same bill and reserve in one short sentence.
{
 const speak=vm.runInNewContext(fn(sw,'budgetSummary')+'\nbudgetSummary',{G,money:G.money,plural});
 const b=G.weeklyBudget(),line=speak();
 assert.equal(line,'Bank '+G.money(b.cash)+'. Weekly bill '+G.money(b.total)+': wages '+G.money(b.wages)+', overheads '+G.money(b.overhead)+
  ', training and coach '+G.money(b.training)+'. The bank covers '+b.runway+' full '+plural(b.runway,'week')+' of costs with no match income.');
 assert.match(sw,/function finances\(\)\{screen\('Finances and objectives',budgetSummary\(\)/,'finances screen uses the summary');
}
console.log('PASS FB05: weekly bill and reserve agree with detailed costs, text-labelled visuals, read-only first-week strip, Switch speech');
