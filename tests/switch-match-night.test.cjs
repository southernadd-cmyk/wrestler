'use strict';
// Switch catch-up S1: the Switch match night says what the desktop panel shows. A real structured
// bout is played through the engine and the Switch's own status and full-time report functions
// read it: the clock against the match length, the phase, the live rating, a queued big spot,
// progress on the agreed structure, and at full time the statistics, the structure assessment,
// the sequence debrief and every called move against what was performed.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {script}=require('./_source.cjs');
const cut=script.indexOf('/* THE OFFICE — interface v3');
const root={addEventListener(){}};
vm.runInNewContext(script.slice(0,cut),{window:root,Date,Math,JSON,console});
const {OfficeData:D,OfficeMatch:E,OfficeSheets:S,OfficeRoom:Room}=root;
const app=fs.readFileSync(path.join(__dirname,'../switch/app.js'),'utf8').replace(/\r\n/g,'\n');

// The Switch functions under test, lifted from app.js as written.
function lift(name){
 const at=app.search(new RegExp('^(function '+name+'\\(|const '+name+'=)','m'));
 assert.ok(at>=0,'switch/app.js defines '+name);
 let i=app.indexOf('{',at),depth=0;
 for(;i<app.length;i++){if(app[i]==='{')depth++;else if(app[i]==='}'&&--depth===0)break;}
 return app.slice(at,i+1)+(app.startsWith('const',at)?';':'');
}
const names=['PHASE_NAME','livePhase','liveRating','bigSpotText','layoutProgress','nextObjective','clockText','matchStatus','ringStatus','momentumText','ratingText','fullTimeReport'];
const sw={};
vm.runInNewContext(names.map(lift).join('\n')+'\n'+names.filter(n=>n!=='PHASE_NAME').map(n=>'out.'+n+'='+n+';').join('\n'),{X:E,OfficeSheets:S,out:sw,Math,Number,String,Array});

const clone=v=>JSON.parse(JSON.stringify(v));
const w=D.TALENT.find(x=>x.style==='Spectacle'),f=D.FOES[0],p=D.PROMOS[0];
const structure=S.STRUCTURES.catalogue()[0].id;
const c={id:'s1-switch',wid:w.id,rid:f.id,pid:p.id,slot:'main',finish:'win_clean',minutes:12,eventAbs:100,purse:400};
const st=Room.begin(c,w,f,p,{structure:{id:structure,lead:'w'},structurePlanning:true});
st.queue=[];Room.act(st,'plan_story');Room.act(st,'board_ok');Room.act(st,'review_ok');Room.act(st,'talk_none');
assert.equal(st.stage,'done');
const M=E.create({w:{...w,fatigue:5,flags:{}},f,p,slot:'main',minutes:st.sheet.minutes,finish:c.finish,feudHeat:25,
 plan:{game:st.sheet.game,leash:'script',talk:'none'},seed:9101,preparation:{},flags:{},sheet:clone(st.sheet),structureExecution:true});
const take=()=>{if(M.decision&&!M.queue.length)E.resolve(M,M.decision.options[0].id);return E.next(M);};

// Live: part-way through the bout.
for(let n=0;n<9000&&!M.done&&M.t<M.len*.4;n++)take();
assert.ok(!M.done&&M.stage==='live','the bout is live');
const live=sw.ringStatus(M);
assert.ok(live.startsWith(E.fmt(M.t)+' of '+E.fmt(M.len)),'the clock is read against the match length: '+live);
assert.ok(live.includes(sw.livePhase(M)),'the phase is read');
assert.ok(sw.livePhase(M)!=='In progress','a structured bout names its dramatic phase: '+sw.livePhase(M));
assert.ok(M.qN>0&&live.includes('Running at '),'the live rating is read once the bout has been rated: '+live);
assert.ok(!live.includes('Big spot queued'),'no big spot is announced before one is called');
M.bigSpotRequest={expires:M.t+90};
assert.ok(sw.ringStatus(M).includes('Big spot queued: the wrestlers are looking for a legal opening'),'a queued big spot is spoken');
delete M.bigSpotRequest;
const full=sw.matchStatus(M);
assert.match(full,/Agreed structure: \d+ of \d+ objectives witnessed\./,'the read-out gives progress on the agreed structure');
assert.match(full,/(Due now|Next on the plan): .+ for .+(called move|called in the ring)/,'and the next objective: '+full);

// Full time: the report saved with the result.
for(let n=0;n<9000&&!M.done;n++)take();
assert.ok(M.done&&M.final,'the bout finishes');
const report=sw.fullTimeReport(M,{...M.final},E.structureReport(M));
const stats=report.stats.join('\n'),plan=report.plan.join('\n');
assert.match(stats,/Crowd at the bell: \d+\. Loudest: \d+\./);
assert.match(stats,/Big spots landed: \d+ of \d+\. Near falls: \d+\./);
assert.match(stats,/Layout followed: \d+ of \d+ objectives\. Calls heard: \d+ of \d+\./);
assert.match(stats,/Plan adherence: /);assert.match(stats,/Structural coherence: \d+ of \d+ witnessed/);assert.match(stats,/Execution quality: /);
const objectives=E.structureReport(M).objectives;
assert.equal(report.plan.filter(x=>/Called: .*Performed: /.test(x)).length,objectives.length,'every objective is reported called against performed');
assert.ok(!/undefined|NaN|\[object/.test(stats+plan),'the report reads cleanly');
if(E.structureReport(M).sequences?.length)assert.match(plan,/Sequence, .+: .+\. Agreed: .+\. Witnessed: /,'each negotiated sequence is debriefed');
assert.equal(JSON.stringify(JSON.parse(JSON.stringify(report))),JSON.stringify(report),'the report is plain data that saves with the result');

// Night report and inbox sections are wired in the Switch.
assert.match(lift('endWeek'),/OfficeNightReport\.build\(before,s\(\),res/,'the end of the week files the night report');
assert.match(lift('settleMatch'),/switchNight=\{abs:G\.abs\(\),before:window\.OfficeNightReport\?\.capture\(s\(\)\)/,'the before-state is taken ahead of the first result');
assert.match(lift('message'),/m\.sections/,'inbox messages offer their report sections');
console.log('PASS Switch match night: status "'+live.slice(0,60)+'…", '+report.stats.length+' statistics lines, '+report.plan.length+' planned-against-performed lines');
