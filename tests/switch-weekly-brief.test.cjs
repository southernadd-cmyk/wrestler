'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const brief=require('../switch/weekly-brief.js');
const {engine}=require('./_world.cjs');
const KINDS={push:{name:'A push up the card'},money:{name:'Better money'}};
const args=(state,extra={})=>({state,now:5,office:{today:[],deadline:[],after:1000},budget:{runway:2},pending:[],ambitionKinds:KINDS,...extra});
const a={id:'a',short:'Ava',promise:{status:'open',deadline:6},fatigue:20};
const b={id:'b',short:'Bert',promise:{status:'kept',deadline:4},fatigue:65,training:'ring'};
const c={id:'c',short:'Cleo',fatigue:0};
const state={roster:[a,b,c],ambitions:{w:{a:{kind:'push',promise:{by:5}},b:{kind:'money',promise:null}}},tagTeams:{teams:[
 {id:'team1',name:'The Pair',owner:'player',status:'active',grievance:{member:'c',status:'promised',promise:{kind:'title',by:7}}},
 {id:'other',name:'Rivals',owner:'rival',status:'active',grievance:{status:'promised',promise:{kind:'title',by:3}}}
]}};
const before=JSON.stringify(state);
const result=brief.build(args(state,{pending:[{subject:'Still waiting: Better money',wageRequest:true,staleWage:false},{subject:'Old demand',wageRequest:true,staleWage:true}],office:{today:[{id:'o'}],deadline:[],after:-150}}));
assert.deepEqual(result.priorities.map(x=>x.id),['inbox','promises','finances'],'the three most consequential priorities come first');
assert.match(result.priorities[0].detail,/1 decision to answer.*1 outdated wage request.*Not new pay demands.*1 wage follow-up/);
assert.equal(result.promises.length,3,'only active player promises, not resolved or rival contracts');
assert.deepEqual(result.promises.map(x=>x.id),['ambition:a','feature:a','tag:team1']);
assert.match(result.priorities[1].detail,/Ava.*due this week/);
assert.match(result.priorities[2].detail,/£150/);
assert.equal(JSON.stringify(state),before,'pure view does not update career or promises');
assert.equal(brief.build(args({roster:[]})).priorities[0].id,'stable');
assert.deepEqual(brief.build(args({roster:[c]}, {office:{today:[{id:1}],deadline:[{id:2}],after:1000}})).priorities.map(x=>x.id),['bookings']);
assert.deepEqual(brief.build(args({roster:[b]})).priorities.map(x=>x.id),['recovery']);
assert.equal(brief.build(args({roster:[c]})).priorities[0].id,'ready');
assert.equal(brief.build(args({roster:[c]},{budget:{runway:0}})).priorities[0].id,'finances');
assert.equal(brief.promises({roster:[{...a,promise:{status:'broken',deadline:1}}]},5).length,0);
const e=engine(101),G=e.root.OfficeGame;G.fresh();
const live=G.S;const saved=JSON.stringify(live);
const actual=brief.build({state:live,now:G.abs(),office:G.officeBrief(),budget:G.weeklyBudget(),pending:G.pending(),ambitionKinds:e.root.OfficeAmbitions.KINDS});
assert.ok(actual.priorities.length<=3);
assert.equal(JSON.stringify(live),saved,'real career state has no writes from briefing');
const app=fs.readFileSync(path.join(__dirname,'../switch/app.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../switch/index.html'),'utf8');
assert.match(html,/switch\/weekly-brief\.js[^>]*><\/script><script src="switch\/app\.js"/);
assert.match(app,/a\('brief','Weekly briefing'/);
assert.match(app,/function weeklyBrief\(ret,restoreId=null\)/);
console.log('PASS weekly brief: ranking, actual promises and deadlines, wage reminders, open decisions, real career read-only, navigation wiring');
