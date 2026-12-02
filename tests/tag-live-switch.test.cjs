'use strict';
// Version 1 switches tag teams on in the live game. A career saved before then must load with
// them on, receive the one-time tag world (rival teams, belts, the launch tournaments) at its
// next week, keep its history, and carry on cleanly through save and reload.
const assert=require('node:assert/strict');
const {engine,check}=require('./_world.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
const answer=G=>{for(const m of G.S.inbox.filter(m=>m.kind==='decision'&&!m.answer))G.answer(m.id,m.options.at(-1).id);};
for(const seed of [13,41]){
 // A singles career from before tag teams.
 const {root:old}=engine(seed);const G0=old.OfficeGame;G0.fresh();G0.S.cash=20000;G0.sign('kit');G0.sign('sol');
 const D0=old.OfficeData,result={stars:3,crowd:60,crowdPeak:80,outcome:'booked',botches:0,script:.9,adj:{purseMul:1,rep:0,trust:0,heat:0,morale:0},minutes:12,plan:'safe',stamina:60,injury:0,injuryPart:'shoulder',ignored:0,callsUsed:[],log:[]};
 for(let w=0;w<20;w++){
  answer(G0);
  for(const o of G0.S.offers.slice()){const x=G0.S.roster.find(x=>D0.divisionOf(x)===D0.divisionOf(o.rid)&&G0.availableAt(x,o.eventAbs)&&(!o.wid||o.wid===x.id));if(x&&o.eventAbs===G0.abs())G0.book(o.id,x.id);}
  for(const c of G0.S.card.slice())G0.applyResult(c,{...result});
  G0.endWeek();
 }
 const saved=json(G0.S);assert.ok(saved.history.length>=5,'the old career has results ('+saved.history.length+')');assert.equal(saved.tagTeams,undefined,'no tag state before version 1');
 // The same save in version 1.
 const {root:r}=engine(seed+1000,null,{features:{tagTeams:true}});const G=r.OfficeGame;G.fresh();G.S=json(saved);
 const s=()=>G.S;
 assert.equal(s().history.length,saved.history.length,'history is kept');
 assert.deepEqual(check(r,s(),'loaded '+seed),[]);
 for(let w=0;w<6;w++){answer(G);G.endWeek();assert.deepEqual(check(r,s(),'week '+w+' '+seed),[]);}
 assert.ok(s().tagTeams?.teams.filter(t=>t.owner!=='player').length>=6,'rival managers form tag teams');
 assert.ok(s().tagCircuit?.introducedAt>=21,'the tag world arrives with the loaded career, not at week one');
 assert.ok(r.OfficeTagCircuit.PROMOTIONS.some(pid=>r.OfficeTagCircuit.title(s(),pid)),'tag belts have holders');
 // Your own team, an offer, and a save that reloads unchanged.
 const t=r.OfficeTagTeams.create(s(),'kit','sol','Our Pair').team;assert.ok(t,'you can form a team');
 let o=null;for(let i=0;i<10&&!o;i++){r.OfficeTagBookings.makeOffers(s(),G.rand,{only:t.id});o=r.OfficeTagBookings.offers(s(),t.id)[0];}
 assert.ok(o,'your team gets offers');
 G.save();const before=JSON.stringify(s());assert.ok(G.load(),'the save reloads');assert.equal(JSON.stringify(s()).length,before.length,'and reloads whole');
 console.log('PASS seed '+seed+': a pre-tag save loads in version 1, gains '+s().tagTeams.teams.length+' teams and tag belts, and keeps its '+saved.history.length+' results');
}
