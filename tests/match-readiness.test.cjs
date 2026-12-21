'use strict';
// FB05c match readiness: a read-only checklist with a text reason for every status.
// Runs on the real career engine. The check must never change the career, draw from
// the RNG or combine the facts into a score, and the rehearsal timing must match
// when Dennis's sessions actually run (end of the week, after the show).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {script}=require('./_source.cjs');
const cut=script.indexOf('/* THE OFFICE — interface v3');
const store=new Map(),root={addEventListener(){}};
let draws=0;const math=Object.create(Math);math.random=()=>{draws++;return Math.random();};
vm.runInNewContext(script.slice(0,cut),{window:root,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},Date,Math:math,JSON,console});
const {OfficeGame:G,OfficeMatchReadiness:R,OfficeData:D}=root;
assert.ok(R&&R.check&&R.spoken,'readiness module is installed after career.js');
assert.equal(G.REHEARSAL_WEEKS,2,'career exports the rehearsal window the module reads');

G.fresh();const s=G.S;s.cash=99999;s.rep=55;G.sign('rex');s.inbox=[];s.offers=[];
const w=s.roster[0],rid=D.FOES[0].id,now=G.abs();
const booking=(when)=>({id:'fb05c-'+when,wid:w.id,rid,pid:D.PROMOS[0].id,slot:'opener',finish:'win_clean',minutes:10,eventAbs:when,purse:100});
const item=(r,id)=>r.items.find(x=>x.id===id);
const readOnly=(fn)=>{const before=JSON.stringify(s),d=draws;const out=fn();assert.equal(JSON.stringify(s),before,'readiness check leaves the career untouched');assert.equal(draws,d,'readiness check draws no random numbers');return out;};

// Every status has a state word and a sentence; nothing is colour or score only.
function wellFormed(r){
 assert.equal(r.items.map(x=>x.id).join(),'injury,fatigue,rehearsal');
 for(const x of r.items){
  assert.ok(R.STATE[x.state],'state has a word: '+x.state);
  assert.ok(typeof x.reason==='string'&&x.reason.length>8&&/[.]$/.test(x.reason),'plain-language reason: '+x.reason);
  assert.ok(!/undefined|NaN|null|\[object/.test(x.reason),'reason reads cleanly: '+x.reason);
 }
 assert.ok(!('score' in r)&&!r.items.some(x=>'score' in x),'no combined readiness score');
}

// This week: training fatigue counts at the bell; a session booked now does not.
w.fatigue=48;w.injury=0;w.training='ring';w.intensity='standard';w.program=null;w.rehearsedAt=null;w.session=null;
s.card=[booking(now)];s.futureBookings=[];
let r=readOnly(()=>R.check(G,s,s.card[0],now));wellFormed(r);
const extra=G.matchPreparation(w).trainingFatigue;
assert.equal(extra,5,'standard intensity adds fatigue at the bell');
assert.equal(item(r,'injury').state,'ok');
assert.equal(item(r,'fatigue').state,'check');
assert.equal(item(r,'fatigue').bell,53);
assert.match(item(r,'fatigue').reason,/Fatigue 48 now, 53 at the bell/);
assert.match(item(r,'fatigue').reason,/Setting rest this week removes the 5/);
assert.equal(item(r,'fatigue').fix,'training');
assert.equal(item(r,'rehearsal').state,'none');
assert.match(item(r,'rehearsal').reason,/cannot help this match/);
assert.equal(item(r,'rehearsal').fix,undefined,'no fix offered that cannot work this week');
w.session='rehearse';
r=readOnly(()=>R.check(G,s,s.card[0],now));
assert.match(item(r,'rehearsal').reason,/after this week’s show/);
assert.equal(R.spoken(r),'Titan: tired, fatigue 53 at the bell (rest removes 5); not rehearsed.');

// Resting removes the training share, exactly as matchPreparation does.
w.training='rest';r=R.check(G,s,s.card[0],now);
assert.equal(item(r,'fatigue').bell,48);assert.equal(item(r,'fatigue').fix,null);
w.fatigue=20;r=R.check(G,s,s.card[0],now);
assert.equal(item(r,'fatigue').state,'ok');
w.rehearsedAt=now-1;r=R.check(G,s,s.card[0],now);
assert.equal(item(r,'rehearsal').state,'ok');
assert.equal(R.spoken(r),'Titan: fit, fresh and rehearsed.');

// Next week: a rehearsal booked now counts; one from two weeks ago has run out.
w.rehearsedAt=null;w.session=null;w.training='ring';
s.card=[];s.futureBookings=[booking(now+1)];
r=readOnly(()=>R.check(G,s,s.futureBookings[0],now+1));wellFormed(r);
assert.equal(item(r,'rehearsal').state,'none');assert.equal(item(r,'rehearsal').fix,'training');
assert.match(item(r,'rehearsal').reason,/would count for this match/);
w.session='rehearse';r=R.check(G,s,s.futureBookings[0],now+1);
assert.equal(item(r,'rehearsal').state,'ok');
w.session=null;w.rehearsedAt=now-2;r=R.check(G,s,s.futureBookings[0],now+1);
assert.equal(item(r,'rehearsal').state,'none','rehearsal window has passed by the date');
// An earlier singles booking uses the rehearsal first.
w.rehearsedAt=now;s.card=[booking(now)];r=R.check(G,s,s.futureBookings[0],now+1);
assert.equal(item(r,'rehearsal').state,'none');assert.match(item(r,'rehearsal').reason,/used by the earlier booking this week/);
s.card=[];
// Dennis fully booked.
w.rehearsedAt=null;s.roster.push({...w,id:'x1',session:'mic:proof'},{...w,id:'x2',session:'mic:people'});
r=R.check(G,s,s.futureBookings[0],now+1);assert.match(item(r,'rehearsal').reason,/Both of Dennis’s sessions/);
s.roster.splice(1);

// Injury: lost booking and its stated trust cost, or back in time.
w.injury=3;r=readOnly(()=>R.check(G,s,s.futureBookings[0],now+1));
assert.equal(item(r,'injury').state,'problem');assert.match(item(r,'injury').reason,/booking is lost and the promoter’s trust falls by 4/);
assert.match(item(r,'rehearsal').reason,/Injured wrestlers cannot rehearse/);
assert.match(R.spoken(r),/^Titan: injured; /);
w.injury=1;r=R.check(G,s,s.futureBookings[0],now+1);assert.equal(item(r,'injury').state,'check');
// The career's own rule: the stated trust cost is the one endWeek applies.
assert.ok(/w\.injury\|\|inCamp\(w\)\)\{const p=P\(c\.pid\);if\(p\)p\.trust=clamp\(p\.trust-4\)/.test(fs.readFileSync(path.join(__dirname,'..','assets/js/career.js'),'utf8')),'trust −4 matches the settlement rule');
w.injury=0;
assert.equal(R.check(G,s,{wid:'nobody'},now),null,'unknown wrestler gives no check');

// Desktop: the panel renders the state word, label and reason as text, with real buttons
// to the existing fixes and no decorative images or icons.
const ui=fs.readFileSync(path.join(__dirname,'..','assets/js/ui.js'),'utf8').replace(/\r\n/g,'\n');
const at=ui.indexOf('function readinessPanel('),end=ui.indexOf('\nfunction renderFixtures(',at);
assert.ok(at>0&&end>at,'readiness panel renderer is present');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
w.fatigue=60;w.training='ring';w.intensity='hard';s.card=[booking(now)];
const panel=vm.runInNewContext(ui.slice(at,end)+'\nreadinessPanel',{window:{OfficeMatchReadiness:R},G,S:()=>s,esc,weekLabel:x=>'W'+x});
const html=readOnly(()=>panel([{c:s.card[0],when:now,tag:false},{c:{wid:w.id},when:now,tag:true}],'Ready for the bell?','Note.'));
assert.match(html,/<section class="readiness-panel" aria-label="Ready for the bell\?"><h3 class="section-h">Ready for the bell\?<\/h3>/);
assert.equal((html.match(/<li /g)||[]).length,3,'tag fixtures are not checked; one singles block of three rows');
assert.match(html,/<b class="rd-state">Check<\/b><span class="rd-what">Fatigue<\/span><span class="rd-why">Very tired\. Fatigue 60 now, 75 at the bell/);
assert.match(html,/<button type="button" class="btn sm" data-readiness-train="rex">Training<\/button>/);
assert.ok(!/<img|<svg|<i[ >]|role="img"/.test(html),'no decorative graphics in the list');
assert.equal(panel([],'x'),'','nothing booked, nothing rendered');
assert.match(ui,/if\(d\.readinessTrain\)\{trainingSelected=d\.readinessTrain;trainingPane='development';return go\('training'\);\}/,'Training button opens that wrestler’s training');

// Both editions load the module straight after career.js; the Switch speaks it before the night.
for(const page of ['index.html','switch/index.html']){
 const html=fs.readFileSync(path.join(__dirname,'..',page),'utf8');
 assert.match(html,/career\.js[^\n]*<\/script>\r?\n<script src="assets\/js\/match-readiness\.js" defer><\/script>/,page+' loads readiness after career');
}
const app=fs.readFileSync(path.join(__dirname,'..','switch/app.js'),'utf8');
assert.match(app,/R\.spoken\(R\.check\(G,s\(\),c,G\.abs\(\)\)\)/);
assert.match(app,/' Ready check\. '\+ready\.join\(' '\)/);
console.log('PASS FB05c match readiness: read-only, reasoned statuses, honest rehearsal timing, desktop panel and Switch line.');
