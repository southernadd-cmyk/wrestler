'use strict';
// Switch catch-up S4: people. The desktop's locker room, wrestler profile and records, read as
// text on the Switch. A career is played for twenty weeks, then the Switch's own helpers, lifted
// from switch/app.js, read every wrestler in the stable and their opponents: skills and gains,
// character, the full career record, reigns, timeline, repeated opponents, the locker room,
// relationships, memories and ambitions. Every line must read cleanly.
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
const names=['ratingText','periodText','personName','promoName','beltName','temperamentText','skillLines','recordLines','reignLines','timelineText','timelineLines','affiliationLines','opponentRows','meetingRows','feudRows','bondRows','memoryLines','tagTeamText','ambitionLines','contractText','titleText','rankingLines','lockerSections','profileText'];
const sw={},plural=app.match(/^const plural=.*$/m)[0];
vm.runInNewContext(plural+'\n'+names.map(lift).join('\n')+'\n'+names.map(n=>'out.'+n+'='+n+';').join('\n'),{
 out:sw,G,D,X:root.OfficeMatch,OfficeMemory:root.OfficeMemory,OfficeTerritory:root.OfficeTerritory,window:root,s:()=>st,money:G.money,Math,Number,Object,Array,String,isFinite});
const bad=/undefined|NaN|null|\[object|<[a-z]/;
const clean=(lines,what)=>{for(const t of [].concat(lines)){assert.equal(typeof t,'string',what);assert.ok(!bad.test(t),what+' reads cleanly: '+t);}};

assert.ok(st.roster.length>=2,'a stable to read');
let opponents=new Set(),linked=0;
for(const w of st.roster){
 clean(sw.profileText(w),'profile '+w.id);
 const skills=sw.skillLines(w);clean(skills,'skills '+w.id);
 assert.match(skills[0],/^In the ring: ring \d+/);assert.ok(skills.some(l=>/^Character: ego \d+, professionalism \d+\. /.test(l)),'character and temperament');
 assert.ok(skills.some(l=>l.startsWith('Finisher: ')),'finisher');
 const record=sw.recordLines(w.id),r=G.careerRecord(st,w.id);clean(record,'record '+w.id);
 assert.match(record[0],new RegExp('^'+r.matches+' recorded match'));
 if(r.bestMatch)assert.ok(record.some(l=>l.startsWith('Best match: ')),'the best match');
 assert.equal(record.filter(l=>D.PROMOS.some(p=>l.startsWith(p.name+': '))).length,Object.keys(r.promotions||{}).length,'one line per promotion');
 clean(sw.reignLines(w.id),'reigns');clean(sw.timelineLines(w.id),'timeline');clean(sw.affiliationLines(w.id),'stables');
 assert.ok(sw.timelineLines(w.id).every(l=>/^Season \d+ week \d+: /.test(l)),'dated timeline');
 for(const x of [...sw.opponentRows(w.id),...sw.bondRows(w.id),...sw.feudRows(w.id,true)]){clean(x.label,'row');assert.ok(x.id,'a person to open');opponents.add(x.id);linked++;}
 clean(sw.memoryLines(w.id),'memory');assert.match(sw.memoryLines(w.id)[0],/^Trust in your judgement: \d+ out of 100\./);
 clean(sw.ambitionLines(w),'ambition');clean(sw.tagTeamText(w.id)||'','tag');
 for(const h of sw.meetingRows(w.id))assert.ok(h.wid===w.id||h.rid===w.id||h.members?.w?.includes(w.id)||h.members?.f?.includes(w.id));
}
assert.ok(linked>=5,'people to open from the profiles ('+linked+')');
// Anyone else on the circuit: contract, titles and rankings.
let others=0;
for(const id of opponents){if(st.roster.some(w=>w.id===id))continue;others++;
 clean(sw.contractText(id),'contract');clean(sw.titleText(id),'titles');clean(sw.rankingLines(id),'rankings');clean(sw.recordLines(id),'opponent record');
 assert.match(sw.contractText(id),/^(Contracted to |Free agent|Retired|Independent)/);
}
assert.ok(others>=3,'other wrestlers have records ('+others+')');
// The locker room: seven sections, each with lines or an empty note.
const sections=sw.lockerSections();
assert.equal(sections.map(x=>x.id).join(),['decisions','disputes','retention','arrangements','pairs','impressions','reports'].join());
for(const x of sections){clean(x.lines,'locker '+x.id);clean(x.empty,'empty');}
assert.ok(sections.find(x=>x.id==='pairs').lines.length>=1,'working relationships are read');
// Every timeline event kind has words.
for(const kind of ['ownership','title-reign','title-ended','award','hall-of-fame','academy','first-bout','first-win','first-reign','first-title-win','rating','previous-best','matches','return','breakthrough','star-return','stage','retired'])
 assert.notEqual(sw.timelineText({kind,name:'X',pid:'pulse',div:'heavy',wonBy:'pinfall',endedBy:'pinfall',label:'Award',season:1,reasons:['a'],threshold:4,stars:4,matches:10,absence:6,stage:'veteran',age:40}),'Career milestone.',kind);
assert.equal(sw.periodText(17),'season 2 week 1');
// Wiring: reachable from the stable, the profile and a match report; menus stay short.
assert.match(lift('stable'),/a\('locker','Locker room',\(\)=>lockerRoom\(here\)\)/);
const prof=lift('profile');
for(const id of ['skills','relations','history','train','meeting','contract'])assert.match(prof,new RegExp("a\\('"+id+"'"));
assert.match(lift('matchReport'),/a\('opponent','Opponent record: '/);
assert.match(lift('person'),/if\(w\)profile\(w,ret\);else wrestlerRecord\(id,ret\);/,'your own wrestlers open their profile, anyone else their record');
assert.match(lift('person'),/if\(team\)\{teamRecord\(id,ret\);return;\}/,'teams route before wrestler lookup');
for(const f of ['careerRecord','wrestlerRecord','relationships']){const n=(lift(f).match(/\ba\('[a-z]+'/g)||[]).length;assert.ok(n<=5,f+' offers at most five choices before Back ('+n+')');}
assert.match(lift('lockerRoom'),/paged\('Locker room',sections,0,open,ret/,'the locker room pages three sections at a time');
assert.ok(!/workerHistory/.test(app),'the old one-page history is gone');
console.log('PASS Switch people: '+st.roster.length+' profiles, '+others+' other records, '+sections.length+' locker-room sections, '+linked+' linked people');

 // SW02: exercise real navigation functions with a mixed tag/singles history.
 {
  const records={home:{id:'home',name:'Home Team',owner:'player',status:'active',members:['a','b'],record:{wins:1,matches:1}},away:{id:'away',name:'Away Team',owner:'rival',status:'active',members:['c','d'],record:{losses:1,matches:1}}};
  const workers=Object.fromEntries(['a','b','c','d'].map(id=>[id,{id,name:'Wrestler '+id}]));
  const tag={cid:'tag1',format:'tag',teamIds:['home','away'],members:{w:['a','b'],f:['c','d']},wid:'a',rid:'c',name:'Home Team',foe:'Away Team',stars:4};
  const single={cid:'single1',wid:'a',rid:'c'};
  const state={history:[tag,single]},calls=[],choices=[];
  let view=null;
  const ctx={s:()=>state,window:{OfficeTagTeams:{get:(s,id)=>records[id]},OfficeTagCircuit:{PROMOTIONS:[]}},
   G:{W:id=>['a','b'].includes(id)?workers[id]:null,F:id=>workers[id]},D:{findWrestler:id=>workers[id]},
   a:(id,label,run)=>({id,label,run}),back:run=>({id:'back',run}),screen:(title,body,options)=>{view={title,body,options};},
   profile:(w,ret)=>{calls.push(['profile',w.id]);ret();},wrestlerRecord:(id,ret)=>{calls.push(['record',id]);ret();},
   paged:(title,rows,page,open,ret,describe)=>{view={title,rows,open,ret,describe};},
   matchReport:()=>{},ratingText:n=>n+' stars',beltName:()=>'',out:{}};
  const functions=['personName','meetingRows','person','teamRecord','matchParticipantRows','peopleList'];
  vm.runInNewContext(functions.map(lift).join('\n')+'\n'+functions.map(n=>'out.'+n+'='+n+';').join('\n'),ctx);
  const api=ctx.out,ret=()=>calls.push(['back']);
  assert.equal(api.personName('away'),'Away Team');
  for(const id of ['home','away','b','d'])assert.deepEqual(Array.from(api.meetingRows(id),h=>h.cid),['tag1']);
  assert.deepEqual(Array.from(api.meetingRows('a'),h=>h.cid),['tag1','single1']);
  assert.deepEqual(Array.from(api.matchParticipantRows(tag),x=>x.id),['home','a','b','away','c','d']);
  api.person('away',ret);assert.equal(view.title,'Away Team');assert.match(view.body,/Read only/);
  assert.deepEqual(Array.from(view.options,x=>x.id),['members','scout','matches','back']);
  const teamBack=view.options.find(x=>x.id==='back').run;
  view.options.find(x=>x.id==='members').run();assert.equal(view.title,'Team members');
  const list=view;list.open(list.rows[1],()=>{view=list;});assert.equal(view.title,'Team members');
  assert.deepEqual(calls.pop(),['record','d']);list.ret();assert.equal(view.title,'Away Team');teamBack();
  assert.deepEqual(calls.pop(),['back']);
  api.person('a',ret);assert.deepEqual(calls.splice(0),[['profile','a'],['back']]);
  assert.equal(JSON.stringify(state.history),JSON.stringify([tag,single]),'record browsing does not change match history');
  console.log('PASS SW02 team records, all four participants, read-only navigation and parent return');
 }

 // SW03: practice menu reads engine eligibility, schedules both slots through
 // the existing engine API, and does not manufacture an immediate benefit.
 {
  const team={id:'tt-1',owner:'player',status:'active',name:'Pair',members:['one','two']};
  const state={};let chosen=null,blocked=false,view,saveCount=0,backCount=0;
  const DRILLS={timing:{name:'Tag timing and handovers',hint:'Chemistry +2; fatigue +3 each.'},trust:{name:'Communication and safe saves',hint:'Trust +2 each; fatigue +1 each.'}};
  const changes=[];
  const TT={get:()=>team,DRILLS,practiceStatus:()=>({chosen,reasons:blocked?['One needs recovery.']:[],members:[{name:'One',fatigue:blocked?65:10},{name:'Two',fatigue:12}],last:null}),setPractice:(s,id,key)=>{assert.equal(s,state);assert.equal(id,team.id);changes.push(key);chosen=key==='none'?null:key;return {team};}};
  const ctx={s:()=>state,TT,G:{save:()=>saveCount++},a:(id,label,run,hint)=>({id,label,run,hint}),back:run=>({id:'back',run}),screen:(title,body,options)=>{view={title,body,options};},tagName:id=>id};
  const practice=vm.runInNewContext(lift('tagPractice')+'\ntagPractice',ctx),ret=()=>backCount++;
  practice(team.id,ret);assert.match(view.body,/both weekly Dennis sessions/);assert.match(view.body,/after the week/);
  assert.equal(changes.length,0);assert.equal(saveCount,0);
  view.options.find(x=>x.id==='timing').run();assert.equal(chosen,'timing');assert.equal(saveCount,1);assert.match(view.body,/Scheduled: Tag timing/);
  blocked=true;practice(team.id,ret);assert.deepEqual(Array.from(view.options,x=>x.id),['cancel-drill','back']);assert.match(view.body,/needs recovery/);
  view.options.find(x=>x.id==='cancel-drill').run();assert.equal(chosen,null);assert.equal(saveCount,2);
  view.options.find(x=>x.id==='back').run();assert.equal(backCount,1);
  team.owner='rival';practice(team.id,ret);assert.equal(backCount,2);assert.deepEqual(changes,['timing','none']);
  console.log('PASS SW03 paired practice choices, availability, cancellation and ownership guard');
 }
