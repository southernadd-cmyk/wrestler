'use strict';
// Phase G3: Ringfax covers the tag scene on page 303, in builds that run tag teams only.
const assert=require('node:assert/strict');
const {engine}=require('./_world.cjs');
const text=p=>(p.subpages?p.subpages.flat():p.lines).map(l=>l.text).join('\n');
const answer=G=>{for(const m of G.S.inbox.filter(m=>m.kind==='decision'&&!m.answer))G.answer(m.id,m.options.at(-1).id);};

// Without tag teams, Ringfax is exactly as it was.
{
 const {root:r}=engine(43);r.OfficeGame.fresh();
 const pages=r.OfficeRingfax.build(r.OfficeGame.S);
 assert.equal(pages[303],undefined,'no tag page in the live game');
 assert.ok(!text(pages[100]).includes('303'),'and no index link to one');
 console.log('PASS live Ringfax unchanged: no tag page, no index link');
}

// With tag teams: champions, the launch tournament, results, formations and splits.
{
 const {root:r}=engine(43,null,{features:{tagTeams:true}});const G=r.OfficeGame,TT=r.OfficeTagTeams;G.fresh();
 let pages=r.OfficeRingfax.build(G.S);
 assert.ok(text(pages[100]).includes('303 TAG TEAMS'),'the index links the tag page');
 let page=text(pages[303]);
 assert.ok(/THE CHAMPIONS/.test(page)&&/DOCKSIDE/.test(page)&&/GRAND UNION/.test(page),'every promotion is listed');
 assert.ok(/Tournament semi-finals/.test(page),'a launch tournament under way is shown');
 for(let w=0;w<6;w++){answer(G);G.endWeek();}
 // A rival team splits, so the page has something on the move.
 const rival=G.S.tagTeams.teams.find(t=>t.owner!=='player'&&t.status==='active');TT.split(G.S,rival.id,rival.owner);
 pages=r.OfficeRingfax.build(G.S);page=text(pages[303]);
 const crown=r.OfficeTagCircuit.title(G.S,'crown');assert.ok(crown,'North Crown has champions');
 const champs=G.S.tagTeams.teams.find(t=>t.id===crown.holder).name;
 assert.ok(page.includes(champs),'the new North Crown champions are named');
 assert.ok(/LATEST TAG RESULTS/.test(page)&&/ bt /.test(page),'tag results are reported');
 assert.ok(page.includes(rival.name+': split'),'a split is reported');
 for(const l of (pages[303].subpages||[pages[303].lines]).flat())assert.ok(l.text.length<=40,'teletext width: '+l.text);
 assert.ok(pages[303].subpages.every(p=>p.length<=17),'each subpage fits the screen');
 console.log('PASS Ringfax 303: champions at all four promotions, the launch tournament, results and splits, within the teletext grid');
}
