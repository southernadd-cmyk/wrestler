'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const model=fs.readFileSync(path.join(__dirname,'../assets/js/tag-teams.js'),'utf8');
const root={OfficeFeatures:{tagTeams:true}};vm.runInNewContext(model,{window:root});
const T=root.OfficeTagTeams;
const fixture=()=>({season:1,week:1,cash:2250,roster:[
 {id:'a',name:'A',short:'A',division:'men',injury:3},
 {id:'b',name:'B',short:'B',division:'women'},
 {id:'c',name:'C',short:'C'},{id:'d',name:'D',short:'D'},{id:'e',name:'E',short:'E'}
]});
{
 const s=fixture(),a=T.create(s,'a','b','The First Bell').team;
 assert.ok(a,'any distinct same-stable pair can form, including an injured or mixed pair');
 assert.equal(s.cash,2250,'forming a team adds no unannounced charge');
 assert.equal(T.create(s,'a','a').error,'Choose two different wrestlers.');
 assert.ok(T.create(s,'a','c').error);
 assert.ok(T.create(s,'a','outside').error);
 const second=T.create(s,'c','d','Second').team;assert.ok(second);
 T.pause(s,a.id);assert.ok(T.create(s,'a','e').error,'paused membership is still occupied');
 const original=a.id;T.rename(s,a.id,'New name');assert.equal(a.id,original);
 T.resume(s,a.id);assert.equal(a.status,'active');
 a.record.matches=4;s.week=2;T.split(s,a.id);
 assert.equal(T.teamOf(s,'a'),null);
 const reunion=T.create(s,'b','a','New name').team;
 assert.equal(reunion.id,original);assert.equal(reunion.record.matches,4);
 assert.equal(reunion.spells.length,2);assert.ok(reunion.history.some(h=>h.kind==='reunion'));
 const copy=JSON.parse(JSON.stringify(s));T.reconcile(copy);T.reconcile(copy);
 assert.equal(copy.tagTeams.teams.length,2,'loading never duplicates teams');
 assert.equal(copy.tagTeams.teams[0].history.length,reunion.history.length);
 console.log('PASS arbitrary pairing, exclusivity, pause, rename, reunion and repeatable loading');
}
{
 const s=fixture(),t=T.create(s,'a','b').team;
 s.roster=s.roster.filter(w=>w.id!=='b');T.reconcile(s);
 assert.equal(t.status,'split');const n=t.history.length;T.reconcile(s);
 assert.equal(t.history.length,n,'an ownership departure is recorded once');
 const x=fixture();x.territory={teams:[{id:'rivals',roster:['x','y']}]};
 x.worldV4={contracts:{a:{owner:'player'},b:{owner:'player'},x:{owner:'ai',agencyId:'rivals'},y:{owner:'ai',agencyId:'rivals'}}};
 assert.ok(T.create(x,'a','x').error,'cannot join two stables');
 const ai=T.create(x,'x','y','Rival Pair','rivals').team;assert.ok(ai);
 assert.ok(T.rename(x,ai.id,'Hijacked').error,'player actions cannot edit rival teams');
 x.worldV4.contracts.x.owner='retired';T.reconcile(x);assert.equal(ai.status,'split');
 const bad=fixture();T.create(bad,'a','b');bad.tagTeams.teams.push({...bad.tagTeams.teams[0],id:'tt-2'});
 assert.throws(()=>T.reconcile(bad),/more than one/,'reject contradictory imported membership');
 console.log('PASS ownership, retirement, rival permissions and invalid imported membership');
}
{
 const {core}=require('./_source.cjs'),values=new Map();
 const store={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
 const boot=preview=>{
  const w={addEventListener(){},OfficeFeatures:{tagTeams:true},...(preview?{OfficePreviewNamespace:'tagteams'}:{})};
  vm.runInNewContext(core,{window:w,localStorage:store,Date,Math,JSON,console});return w;
 };
 const normal=boot(false);normal.OfficeGame.fresh();
 const main=values.get('the-office-v22');assert.ok(main);
 const prev=boot(true),G=prev.OfficeGame,P=prev.OfficeTagTeams;
 assert.equal(G.hasSave(),false,'preview does not discover the live-game save');
 assert.equal(G.load(),null,'preview does not fall back to old production keys');
 G.fresh();G.S.cash=10000;assert.equal(G.sign('kit'),null);assert.equal(G.sign('sol'),null);
 const team=P.create(G.S,'kit','sol','Preview Pair').team;assert.ok(team);assert.equal(G.save(),true);
 assert.ok(values.has('the-office-tagteams-v22'));
 const id=team.id;assert.ok(G.load());assert.equal(P.teamOf(G.S,'kit').id,id,'team persists in the actual career save');
 const exported=JSON.parse(JSON.stringify(G.S));assert.equal(G.importCareer(exported),true);
 assert.equal(P.teamOf(G.S,'sol').id,id,'portable career import retains membership');
 G.release('sol');assert.equal(P.get(G.S,id).status,'split','real release reconciles before saving');
 assert.equal(JSON.parse(values.get('the-office-tagteams-v22')).tagTeams.teams.find(t=>t.id===id).status,'split');
 assert.equal(values.get('the-office-v22'),main,'preview creation, load, import, release never write normal career');
 G.wipe();assert.equal(values.has('the-office-tagteams-v22'),false);assert.equal(values.get('the-office-v22'),main);
 console.log('PASS real career persistence, import, release and isolation from a live save on the same origin');
}
{
 const uiRoot={OfficeFeatures:{tagTeams:true},OfficeTagTeams:T,OfficeData:{findWrestler:()=>null}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/js/tag-teams-ui.js'),'utf8'),{window:uiRoot});
 const s=fixture();T.create(s,'a','b','<script>');const html=uiRoot.OfficeTagTeamsUI.view(s);
 assert.ok(html.includes('data-tt-form="create"'));assert.ok(html.includes('data-tt-form="rename"'));
 assert.ok(html.includes('data-tt-action="pause"'));assert.ok(!html.includes('<script>'));
 assert.ok(!html.includes('Preview:'),'obsolete preview copy removed');
 assert.ok(html.includes('tagteam-error'));
 const desk=uiRoot.OfficeTagTeamsUI.desk(s);
 assert.equal(desk.count,1);
 assert.ok(desk.left.includes('tt-team-list'),'compact team table');
 assert.ok(!desk.left.includes('data-tt-form="rename"'),'management controls belong in inspector');
 assert.ok(desk.right.includes('data-team-inspector="'+desk.selected+'"'));
 assert.ok(desk.right.includes('data-tt-form="rename"'));
 console.log('PASS team management desk exposes real operations, separates list and inspector and escapes content');
}
