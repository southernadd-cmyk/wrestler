'use strict';
// Ringfax Phase 1 — actual career fixture, pure teletext and deterministic fan voices.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {engine}=require('./_world.cjs');
const {root}=engine(1337);
const {OfficeGame:G,OfficeRingfax:R}=root;
assert.ok(R,'Ringfax module is loaded through the same script list as the browser');
G.fresh();
const s=G.S;
const original=JSON.stringify(s),seed=s.seed;
function grid(page){
 assert.equal(R.press('go',page,s),true);
 const v=R.screen(s);
 assert.equal(v.rows.length,25,'40x25 teletext row count for '+page);
 for(const [i,row] of v.rows.entries())assert.equal(row.text.length,40,'row '+i+' should have exactly 40 cells on page '+page);
 return v;
}
for(const p of [100,101,102,103,104,200,201,300,301,302,500,501])grid(p);
const openingPages=[100,101,102,103,104,200,201,300,301,302];
for(const number of openingPages){
 assert.equal(grid(number).subpages,1,'opening-week page '+number+' must fit one teletext page');
 assert.ok(R.build(s)[number].lines.length<=17,'no overflowing opening story on page '+number);
}
const edition=R.build(s);
assert.equal(s.promoters.length,4,'fixture has four promotions for genuine source data');
const editorialTitles={
 101:'LATEST HEADLINE',102:'SEASON OUTLOOK',103:'THE GRAPEVINE',
 104:'FROM THE ROAD',200:'AFTER THE BELL',201:'THE CRITIC',
 300:'ONES TO WATCH',301:'THE LONG VIEW',302:'TITLE TALK'
};
for(const [page,title] of Object.entries(editorialTitles)){
 assert.equal(edition[page].title,title,'page '+page+' is an editorial feature');
 assert.ok(edition[page].lines.some(row=>row.text.trim()),'page '+page+' is substantive');
}
// RF7: regular bylines and contrasting editorial lenses.
const staff=R.journalists();
assert.equal(staff.length,6);
assert.equal(new Set(staff.map(j=>j.name)).size,6);
assert.equal(new Set(staff.map(j=>j.bias)).size,6);
for(const [p,name] of [[101,'ELEANOR WARD'],[103,'MICK HARGREAVES'],[104,'JO PRICE'],[201,'MARTIN VALE'],[300,'RUTH ELLIS'],[301,'LEAH MORGAN']]){
 assert.ok(edition[p].lines.some(l=>l.text.includes(name)),'recurring byline on page '+p);
}
const fullEdition=Object.values(edition).filter(p=>p.number!==777).flatMap(p=>p.lines)
 .map(r=>r.text.trim()).join('\n');
for(const duplicate of [
 'CHAMPIONS - THE ENTIRE CIRCUIT','RECENT COMPLETED MATCHES',
 'RECORDED MATCH RATINGS','CARD LADDER /','THE CIRCUIT CARD LEADERS',
 'BOOKINGS AND OPPORTUNITIES','THE FOUR PROMOTIONS'
]){
 assert.ok(!fullEdition.includes(duplicate),
  'Ringfax should not duplicate the Office management screen '+duplicate);
}
assert.ok(grid(100).rows.some(row=>row.text.includes('102 OUTLOOK')),
 'week-one index labels page 102 as an outlook');
assert.ok(edition[102].lines.some(row=>row.text.includes('THE BIG QUESTION')),
 'season outlook provides editorial questions rather than a titles table');
assert.ok(edition[300].lines.some(row=>row.text.includes('EDITORS PICKS')),
 'watchlist is editorial, not the Card Ladder');
assert.ok(!edition[300].lines.some(row=>/^\d\.\s/.test(row.text)),
 'watchlist must not display ranking positions');
assert.ok(edition[302].lines.some(row=>row.text.includes('PRESSURE')),
 'title page discusses stakes instead of listing every champion');
assert.ok(edition[302].lines.length<=17,'title opinion column fits one subpage');
for(const x of [200,201,300,302]){
 const source=edition[x].lines.map(row=>row.text).join(' ');
 assert.ok(!source.includes('stars'),'editorial page '+x+' must not copy match grades');
}
const forum=edition[500].lines.map(row=>row.text.trim()).filter(Boolean).join('|');
const mail=edition[501].lines.map(row=>row.text.trim()).filter(Boolean).join('|');
assert.ok(forum.includes('BALCONYSEAT')&&forum.includes('KAYFABEKEV'),
 'Fanzone contains distinct opening-week forum contributors');
assert.ok(!mail.includes('BALCONYSEAT')&&!mail.includes('KAYFABEKEV'),
 'letters are not just a repeat of the forum');
assert.ok(mail.includes('GRAPPLEGRAN')&&mail.includes('TICKETSTUB'),
 'letters retain the different written correspondence');
const freshSnapshot=JSON.stringify(s);
// Week two uses current, actual circuit news and never reprints the preview.
const weekTwo=JSON.parse(JSON.stringify(s));
weekTwo.week=2;
const oldHolder=weekTwo.territory.titles.dock.men.holder;
const challenger=Object.keys(weekTwo.territory.cards.dock).find(id=>
 id!==oldHolder&&root.OfficeData.divisionOf(id)==='men');
assert.ok(challenger,'the test fixture provides a second male wrestler');
weekTwo.territory.titles.dock.men.holder=challenger;
weekTwo.territory.lastResults={
 week:2,matches:[{pid:'dock',div:'men',a:oldHolder,b:challenger,
  winner:challenger,title:true,stars:3.5}]
};
weekTwo.territory.titleLog??=[];
weekTwo.territory.titleLog.unshift({
 week:2,how:'match',pid:'dock',div:'men',from:oldHolder,to:challenger
});
weekTwo.territory.business??={};
weekTwo.territory.business.dock={buzz:49};
const weekTwoBefore=JSON.stringify(weekTwo);
const weekTwoNews=R.build(weekTwo);
assert.equal(weekTwoNews[102].title,'CIRCUIT NEWS',
 'page 102 becomes live news from week two onward');
assert.ok(weekTwoNews[102].lines.some(row=>row.text.includes('TITLE CHANGES')),
 'verified title change produces news commentary');
assert.ok(weekTwoNews[102].lines.some(row=>row.text.includes('THIS WEEK IN THE RING')),
 'confirmed result underpins the newsroom story');
assert.ok(weekTwoNews[102].lines.some(row=>row.text.includes('PROMOTION BUZZ')),
 'buzz is covered editorially without reproducing numeric standings');
assert.ok(weekTwoNews[102].lines.length<=17,'weekly edition fits one page');
assert.equal(JSON.stringify(weekTwo),weekTwoBefore,'week two editorial cannot change state');
// RF8: all venues get reports, with rotating editorial title coverage.
{
 const venues=root.OfficeData.PROMOS,divisions=root.OfficeData.DIVISION_ORDER;
 const focused=new Set();
 for(let week=1;week<=venues.length;week++){
  const sample=JSON.parse(JSON.stringify(weekTwo));sample.week=week;
  const before=JSON.stringify(sample),coverage=R.circuitCoverage(sample),pages=R.build(sample);
  assert.equal(coverage.reports.length,venues.length);
  focused.add(coverage.focus.pid);
  assert.deepEqual(Array.from(coverage.focus.titles,t=>t.div),Array.from(divisions));
  for(const race of coverage.focus.titles)
   assert.equal(race.holder,sample.territory.titles[coverage.focus.pid][race.div].holder);
  assert.ok(pages[302].lines.some(l=>l.text.includes('WOMENS TITLE')));
  assert.ok(pages[302].lines.some(l=>l.text.includes('MENS TITLE')));
  assert.ok(pages[302].lines.length<=17);
  assert.ok(pages[100].lines.some(l=>l.text.includes('105 RIVAL STABLES')));
  assert.equal(pages[105].subpages.length,sample.territory.teams.length);
  assert.ok(pages[105].subpages.every(rows=>rows.length<=17));
  if(week>1){
   assert.equal(pages[104].subpages.length,venues.length);
   assert.ok(pages[104].subpages.every(rows=>rows.length<=17));
   if(week!==2)assert.ok(coverage.reports.every(p=>!p.bouts.length),'old results do not leak into regional news');
  }
  assert.equal(JSON.stringify(sample),before);
 }
 assert.equal(focused.size,venues.length,'every promotion receives a title feature in the rotation');
 const coverage=R.circuitCoverage(weekTwo);
 assert.equal(coverage.reports.find(p=>p.pid==='dock').bouts[0].winner,challenger);
 const fixture=JSON.parse(JSON.stringify(weekTwo));
 fixture.territory.teams=[{id:'test-rival',name:'Test Rival',manager:'Test Manager',roster:[challenger,oldHolder]}];
 const team=R.circuitCoverage(fixture).rivals[0];
 assert.equal(team.wins.length,1);
 assert.equal(team.losses.length,1);
}
const noReport=JSON.parse(JSON.stringify(weekTwo));
delete noReport.territory.lastResults;
noReport.territory.titleLog=[];
assert.equal(R.build(noReport)[102].title,'CIRCUIT NEWS',
 'news page is not a stale season preview in quiet weeks');
assert.ok(R.build(noReport)[102].lines.some(r=>r.text.includes('No new verified circuit results')),
 'do not invent match results during quiet weeks');
assert.equal(JSON.stringify(s),freshSnapshot,'reading the edition remains read-only');

const index=grid(100);
assert.ok(index.rows.slice(1,5).some(x=>x.text.includes('RINGFAX')),'model retains a readable RINGFAX text equivalent');
assert.ok(R.view(s).includes('class="rf-logo-svg"'),'masthead uses a scalable custom pixel logo');
assert.ok(R.view(s).includes('shape-rendering="crispEdges"'),'logo uses crisp pixel edges, not Unicode font blocks');
assert.match(R.view(s),/rf-logo-svg[^>]*>\s*<path fill="#ffed00" d="M[\d ]+h1v1h-1z/,'pixel paths are present in the masthead');
assert.ok(index.rows.slice(1,5).every(x=>!x.text.includes('█')),'masthead does not use oversized fallback glyphs');
assert.ok(index.rows.slice(1,5).every(x=>x.background==='blue'),'mosaic logo has a blue field');
assert.equal(index.rows[23].segments?.length,4,'four in-grid Fastext controls');
assert.equal(index.rows[23].segments.reduce((n,x)=>n+x.text.length,0),40,'Fastext is exactly forty cells');
assert.ok(R.view(s).includes('rf-index-half'),'index rows provide individual column links');
assert.ok(R.view(s).includes('rf-mosaic'),'block headings render as text cells');
assert.equal(JSON.stringify(s),original,'opening and reading the teletext cannot mutate career state');
assert.equal(s.seed,seed,'Ringfax cannot consume the main career RNG');
// The original opening letters were 20 rows and broke TICKETSTUB's final
// sentence onto a nearly empty second page. All four now stay together.
// RF2: the editorial desk is edition-scoped, deterministic and read-only.
{
 const fixture=JSON.parse(JSON.stringify(weekTwo));
 const RF=R, same=fixture.territory.lastResults.matches[0];
 fixture.territory.lastResults.matches.push({...same});
 fixture.history=[{cid:'old',season:1,week:1,name:'Old wrestler',foe:'Old opponent',stars:5},
  {cid:'future',season:1,week:3,name:'Future wrestler',foe:'Future opponent',stars:5}];
 const before=JSON.stringify(fixture);
 const desk=RF.editorialDesk(fixture);
 assert.equal(desk.lead.kind,'title','a title change outranks ordinary match quality');
 assert.equal(desk.events.filter(e=>e.kind==='circuit').length,1,'duplicate circuit results produce one candidate');
 assert.ok(desk.events.some(e=>e.id==='player:old'),'last week remains eligible for one edition');
 assert.ok(!desk.events.some(e=>e.id==='player:future'),'future history must never appear in news');
 assert.deepEqual(RF.editorialDesk(fixture),desk,'reopening Ringfax does not reroll editorial selection');
 assert.equal(JSON.stringify(fixture),before,'editorial shortlist is read-only');
 assert.ok(RF.build(fixture)[101].lines.some(row=>row.text.includes('NEW CHAMPION')));
 fixture.week=5;
 assert.equal(RF.editorialDesk(fixture).lead,null,'expired results do not become fresh headlines');
 assert.ok(RF.build(fixture)[101].lines.some(row=>row.text.includes('NO NEW VERIFIED HEADLINE')));
}

const openingLetters=grid(501);
assert.equal(openingLetters.subpages,1,'week-one readers letters must fit on one page');
assert.equal(R.build(s)[501].subpages.length,1,'single editorial page, not 17-row slicing');
assert.ok(R.build(s)[501].lines.length<=17,'week-one letters stay within the content budget');
for(const handle of ['GRAPPLEGRAN','HEELTURN78','MATWORKMICK','TICKETSTUB']){
 assert.equal(openingLetters.rows.filter(r=>r.text.includes('FROM: '+handle)).length,1,
  'the entire opening letter from '+handle+' stays in view');
}
assert.ok(openingLetters.rows.some(r=>r.text.includes('Earn our ticket money')),
 'the last letter is not orphaned on a second subpage');
assert.ok(!R.view(s).includes('class="rf-sub-nav"'),
 'single-page readers letters show no previous or next controls');
assert.ok(!R.view(s).includes('class="rf-hold"'),
 'single-page readers letters show no pointless Hold control');
assert.ok(!openingLetters.rows[24].text.includes('HOLD')&&!openingLetters.rows[24].text.includes('SUBPAGES'),
 'single-page teletext status line does not advertise nonexistent subpages');
for(const key of ['ArrowLeft','ArrowRight',' '])
 assert.equal(R.key(key,s),false,'single-page '+key+' does not navigate or hold');
assert.equal(R.screen(s).sub,0,'single-page navigation cannot change the subpage');
const empty=grid(500);
assert.match(empty.rows.map(x=>x.text).join(' '),/OPENING WEEK/i,'opening-week fan opinions appear before the first match');
assert.match(empty.rows.map(x=>x.text).join(' '),/BALCONYSEAT|KAYFABEKEV/,'Fanzone uses distinct readers from the Letters page');
assert.doesNotMatch(empty.rows.map(x=>x.text).join(' '),/WINNER:/,'opening-week letters do not invent match results');

s.cash=99999;
assert.equal(G.sign('rex'),null);
const c={id:'ringfax-p1-fixture',pid:'dock',wid:'rex',rid:'silas',
 slot:'mid',finish:'lose_clean',purse:250,eventAbs:G.abs()};
const fin={stars:3.5,crowd:70,crowdPeak:75,outcome:'booked',botches:0,
 script:.85,adj:{purseMul:1,rep:0,trust:0,heat:0,morale:0},
 minutes:12,plan:'safe',stamina:60,injury:0,ignored:0,callsUsed:[],log:[]};
// RF9: forecasts are recorded before the actual result, never from the finish.
{
 const left=JSON.parse(JSON.stringify(s)),right=JSON.parse(JSON.stringify(s));
 assert.ok(R.publishPrediction(left,c));
 assert.ok(R.publishPrediction(right,{...c,finish:'win_clean'}));
 assert.deepEqual(left.ringfaxFans.predictions,right.ringfaxFans.predictions,'private finish cannot influence the reader vote');
 assert.equal(left.ringfaxFans.predictions[0].picks.length,8);
 const frozen=JSON.stringify(left);
 assert.equal(R.publishPrediction(left,c),false);
 R.build(left);
 assert.equal(JSON.stringify(left),frozen);
 assert.equal(left.seed,s.seed,'prediction does not consume career RNG');
 const pages=R.build(left);
 assert.ok(pages[504].lines.some(l=>l.text.includes('READER POLL')));
 assert.ok(pages[503].lines.some(l=>l.text.includes('PREDICTION LEAGUE')));
 assert.ok(pages[504].subpages.every(rows=>rows.length<=17));
 const voided=JSON.parse(frozen);
 R.prepareFans(voided);
 assert.ok(R.voidPrediction(voided,c.id));
 assert.ok(R.predictionLeague(voided).every(f=>f.played===0));
 assert.equal(R.voidPrediction(voided,c.id),false);
 const dq=JSON.parse(frozen);
 R.prepareFans(dq);
 const result={cid:c.id,pid:c.pid,wid:c.wid,rid:c.rid,season:s.season,week:s.week,finish:'win_clean',outcome:'dq'};
 assert.ok(R.settlePrediction(dq,result));
 assert.equal(dq.ringfaxFans.predictions[0].winner,c.rid,'actual DQ trumps booked result');
 assert.equal(R.settlePrediction(dq,result),false);
 const nc=JSON.parse(frozen);
 R.prepareFans(nc);
 assert.ok(R.settlePrediction(nc,{...result,outcome:'nc'}));
 assert.equal(nc.ringfaxFans.predictions[0].status,'void');
 assert.ok(R.predictionLeague(nc).every(f=>f.played===0));
}
assert.ok(R.publishPrediction(s,c));
s.card.push(c);G.applyResult(c,fin);
{
 const record=s.ringfaxFans.predictions.find(p=>p.cid===c.id);
 assert.equal(record.status,'settled');
 assert.equal(record.winner,c.rid);
 assert.equal(R.predictionLeague(s).reduce((n,f)=>n+f.played,0),8);
 assert.equal(R.predictionLeague(s).reduce((n,f)=>n+f.correct,0),record.picks.filter(p=>p.pick===c.rid).length);
 assert.equal(R.publishPrediction(s,c),false,'finished fixtures cannot be predicted');
 const restored=JSON.parse(JSON.stringify(s));R.prepareFans(restored);
 assert.equal(JSON.stringify(R.predictionLeague(restored)),JSON.stringify(R.predictionLeague(s)));
 assert.ok(R.build(s)[503].subpages.every(rows=>rows.length<=17));
}
const h=s.history.find(x=>x.cid===c.id);
assert.ok(h,'the fixture must be a genuinely settled career result');
// RF10: dated snapshots, rather than reconstructing the past from today's save.
{
 const fixture=JSON.parse(JSON.stringify(s));
 const now=(fixture.season-1)*16+fixture.week;
 const before=JSON.stringify(fixture);
 assert.ok(R.build(fixture)[506].lines.some(r=>r.text.includes('ARCHIVE IS EMPTY')));
 assert.equal(JSON.stringify(fixture),before,'reading does not publish an edition');
 R.advanceFans(fixture);
 assert.equal(fixture.ringfaxFans.archive.length,1);
 assert.equal(fixture.ringfaxFans.archive[0].week,now);
 const first=JSON.stringify(fixture.ringfaxFans.archive[0]);
 const snapshot=JSON.stringify(fixture);
 assert.equal(R.archiveEdition(fixture,now),false,'an edition cannot be overwritten');
 assert.equal(JSON.stringify(fixture),snapshot);
 const loaded=JSON.parse(snapshot);R.prepareFans(loaded);
 assert.equal(JSON.stringify(loaded.ringfaxFans.archive[0]),first);
 loaded.week++;loaded.history=[];delete loaded.territory.lastResults;
 R.advanceFans(loaded);
 assert.equal(loaded.ringfaxFans.archive.length,2);
 assert.equal(JSON.stringify(loaded.ringfaxFans.archive[1]),first,'old edition remains unchanged');
 const state=JSON.stringify(loaded),pages=R.build(loaded);
 for(const id of [506,507,508,509]){
  assert.ok(pages[id].subpages.length);
  assert.ok(pages[id].subpages.every(rows=>rows.length<=17));
 }
 assert.ok(pages[506].subpages.some(rows=>rows[0].text.includes('S1 W1')));
 assert.ok(pages[509].subpages[0].some(r=>r.text.includes('THEN AND NOW')));
 assert.equal(JSON.stringify(loaded),state,'archive browsing stays read-only');
 assert.equal(loaded.seed,fixture.seed);
 // RF11: archive reads are held by default; remote and keys agree.
 assert.ok(R.press('go',506,loaded));
 assert.ok(R.screen(loaded).rows[24].text.includes('HOLD'));
 assert.ok(R.view(loaded).includes('class="rf-archive-jumps"'));
 assert.ok(R.key('End',loaded));
 assert.equal(R.screen(loaded).sub,R.screen(loaded).subpages-1);
 assert.ok(R.key('Home',loaded));
 assert.equal(R.screen(loaded).sub,0);
 for(const page of [104,105,503,504,506,507,508,509]){
  for(const [i,key] of ['F1','F2','F3','F4'].entries()){
   assert.ok(R.press('go',page,loaded));
   const link=R.screen(loaded).rows[23].segments[i];
   assert.equal(link.text.length,10,'Fastext uses ten cells per shortcut');
   assert.ok(R.key(key,loaded));
   assert.equal(R.screen(loaded).page,link.page,'keyboard matches displayed link');
  }
 }
 assert.ok(R.key('Escape',loaded));
 assert.equal(R.screen(loaded).page,100);
 const bounded=JSON.parse(snapshot);
 for(let i=2;i<=35;i++){
  bounded.season=Math.floor((i-1)/16)+1;bounded.week=(i-1)%16+1;
  assert.ok(R.archiveEdition(bounded,i));
 }
 assert.equal(bounded.ringfaxFans.archive.length,32);
 assert.equal(bounded.ringfaxFans.archive[0].week,35);
 assert.equal(bounded.ringfaxFans.archive.at(-1).week,4);
}
// RF3: stable reader profiles, evolving allegiances, and bounded weekly processing.
{
 const fixture=JSON.parse(JSON.stringify(s));
 const initial=R.fanProfiles(fixture);
 assert.equal(initial.length,8);
 assert.equal(new Set(initial.map(f=>f.id)).size,8);
 assert.equal(new Set(initial.map(f=>f.taste)).size,8);
 assert.ok(initial.every(f=>f.home),'every reader has a home promotion');
 const seed=fixture.seed;
 R.advanceFans(fixture);
 const readers=R.fanProfiles(fixture);
 const home=readers.filter(f=>f.home===h.pid);
 assert.ok(home.length>0);
 assert.ok(home.every(f=>f.favourite===h.rid&&f.support===3),'actual winner earns home fans');
 const saved=JSON.stringify(fixture);
 R.advanceFans(fixture);
 assert.equal(JSON.stringify(fixture),saved,'weekly processing cannot repeat');
 assert.equal(fixture.seed,seed,'reader choices use no career RNG');
 const loaded=JSON.parse(saved);
 R.prepareFans(loaded);
 assert.deepEqual(R.fanProfiles(loaded),readers,'save round trip retains reader identity and allegiance');
 const readOnly=JSON.stringify(loaded);
 const reactions=R.voices(h,8,loaded);
 assert.ok(reactions.some(f=>f.quote.includes(h.foe)&&f.quote.includes('following')));
 R.build(loaded);
 assert.equal(JSON.stringify(loaded),readOnly,'reading fan views does not change their history');
 loaded.week++;
 loaded.history=[{...h,cid:'rf3-follow-up',week:loaded.week}];
 R.advanceFans(loaded);
 assert.ok(R.fanProfiles(loaded).filter(f=>f.home===h.pid).every(f=>f.support===5),'repeat wins build a following');
 const legacy=JSON.parse(saved);delete legacy.ringfaxFans;
 R.prepareFans(legacy);
 assert.deepEqual(R.fanProfiles(legacy),initial,'older saves get the same default reader identities');
}

// RF4: opinions disagree about the same observable match, not private plans.
{
 const clean={...h,finish:'win_clean',outcome:'booked',stars:4,crowd:25};
 const dirty={...clean,finish:'win_dirty',crowd:85};
 const dq={...clean,finish:'win_clean',outcome:'dq',crowd:85};
 const nc={...clean,outcome:'nc'};
 const by=(m,kind)=>R.voices(m,8).find(f=>f.kind===kind).quote;
 assert.equal(R.fanMatchFacts(dq).winner,h.foe,'actual DQ overrides the planned winner');
 assert.equal(R.fanMatchFacts(nc).winner,null,'no contest has no winner');
 assert.equal(R.fanMatchFacts(dirty).finish,'dirty');
 assert.match(by(dirty,'traditional'),/dirty/);
 assert.match(by(dirty,'heel'),/villain/);
 assert.match(by(clean,'contrarian'),/quiet crowd/);
 assert.match(by({...clean,stars:2,crowd:85},'contrarian'),/listen to that crowd/);
 assert.notEqual(by(clean,'spectacle'),by({...clean,crowd:85},'spectacle'));
 const incident={...clean,after:{story:{v:1,cid:h.cid,kind:'attack'}}};
 assert.match(by(incident,'technical'),/post-match row/);
 assert.match(by(incident,'heel'),/after the bell/);
 assert.equal(R.fanMatchFacts({...incident,after:{story:{v:1,cid:'other',kind:'attack'}}}).angle,null);
 assert.equal(R.fanMatchFacts({...clean,outcome:undefined}).winner,null,'unsettled booking cannot supply a winner');
 const privateChange={...clean,bookedFinish:'lose_clean',contractHonoured:false,notes:['Private dispute'],morale:0};
 assert.deepEqual(R.voices(privateChange,8),R.voices(clean,8),'private plans and notes cannot leak to fans');
 assert.deepEqual(R.voices(dirty,8),R.voices(dirty,8),'event-based copy remains deterministic');
}

// RF5: publication and replies are career records, not render-time invention.
{
 const sample=JSON.parse(JSON.stringify(s));
 const empty=R.build(sample)[502];
 assert.ok(empty.lines.some(l=>l.text.includes('No published correspondence')));
 const before=JSON.stringify(sample);
 R.build(sample);
 assert.equal(JSON.stringify(sample),before);
 R.advanceFans(sample);
 const first=sample.ringfaxFans.threads[0];
 assert.ok(first&&first.sourceId==='player:'+h.cid);
 assert.equal(first.comments.length,2);
 assert.ok(first.comments.every(f=>f.replyToId===null&&f.sourceId===first.sourceId));
 const published=JSON.stringify(sample);
 R.advanceFans(sample);
 assert.equal(JSON.stringify(sample),published,'no duplicate weekly correspondence');
 const restored=JSON.parse(published);
 R.prepareFans(restored);
 restored.week++;
 restored.history=[];
 R.advanceFans(restored);
 const continued=restored.ringfaxFans.threads.find(t=>t.id===first.id);
 assert.equal(continued.comments.length,3,'a later edition replies even without a new player bout');
 const reply=continued.comments[2];
 assert.ok(continued.comments.slice(0,2).some(f=>f.id===reply.replyToId&&f.name!==reply.name));
 assert.equal(reply.sourceId,first.sourceId);
 assert.equal(reply.week,first.week+1);
 const page=R.build(restored)[502];
 assert.ok(page.lines.some(l=>l.text.includes('REPLY')));
 assert.ok(page.subpages.every(rows=>rows.length<=17));
 assert.ok(R.build(restored)[100].lines.some(l=>l.text.includes('502 THE ARGUMENT')));
 R.press('go',500,restored);
 R.key('F3',restored);
 assert.equal(R.screen(restored).page,502,'fan Fastext and keyboard lead to arguments');
 assert.ok(R.screen(restored).rows.every(l=>l.text.length===40));
 const final=JSON.stringify(restored);
 R.advanceFans(restored);R.build(restored);
 assert.equal(JSON.stringify(restored),final);
 R.press('go',100,s);
}

{
 const controversial={...h,finish:'win_dirty',outcome:'booked',stars:4,crowd:85};
 assert.match(R.criticOpinion(controversial,'critic'),/disappointed/);
 assert.match(R.criticOpinion(controversial,'counter'),/reaction/);
 const quiet={...h,finish:'win_clean',outcome:'booked',stars:4,crowd:20};
 assert.match(R.criticOpinion(quiet,'critic'),/deserves credit/);
 assert.match(R.criticOpinion(quiet,'counter'),/quiet crowd/);
 assert.equal(R.criticOpinion({...quiet,notes:['private'],contractHonoured:false},'critic'),R.criticOpinion(quiet,'critic'));
 const saved=JSON.stringify(s);
 const column=R.build(s)[201];
 assert.ok(column.lines.some(l=>l.text.includes('LEAH MORGAN / COUNTER-ARGUMENT')));
 assert.equal(JSON.stringify(s),saved,'editorial opinions do not change the game');
}
const prior=JSON.stringify(s),postSeed=s.seed;
const expected=JSON.stringify(R.voices(h,3));
assert.equal(JSON.stringify(R.voices(h,3)),expected,'fan voices are deterministic');
assert.equal(new Set(R.voices(h,3).map(f=>f.name)).size,3,'first fan page contains three distinct contributors');
assert.ok(R.voices(h,3).every(f=>f.sourceId===h.cid),'every fan letter is anchored in the actual result');

const news=grid(101);
assert.match(news.rows.map(x=>x.text).join(' '),/Rex|Silas/,'editorial headline refers to the actual participants');
const results=grid(200);
assert.match(results.rows.map(x=>x.text).join(' '),/CHEAP SEATS/,'post-match column reports fan reaction, not the results table');
let fan=grid(500);
assert.match(fan.rows.map(x=>x.text).join('\n'),/THE FANZONE/);
assert.match(fan.rows.map(x=>x.text).join('\n'),/GRAPPLE|HEELTURN|MATWORK|BALCONY|KAYFABE|TICKET|FRONTROW|BIGSPOT/);
assert.ok(R.view(s).includes('data-rf-action="digit"'));
assert.ok(R.view(s).includes('data-rf-action="jump"'),'players can enter a three-digit page directly');
assert.ok(R.view(s).includes('rf-page-grid'),'page directory remains visible');
assert.ok(R.view(s).includes('data-rf-value="500"'),'the Fanzone has a direct shortcut');
assert.equal(typeof R.fit,'function','the screen has a viewport font fitting hook');
assert.ok(R.view(s).includes('plain text'));
let letters=grid(501);
const letterStory=R.build(s)[501];
const postMatchForum=R.build(s)[500].lines.map(row=>row.text).join('\n');
const postMatchLetters=letterStory.lines.map(row=>row.text).join('\n');
for(const name of R.voices(h,8).slice(0,3).map(f=>f.name))
 assert.ok(!postMatchLetters.includes('FROM: '+name),
  'post-match letters should not repeat Fanzone author '+name);
assert.notEqual(postMatchForum,postMatchLetters,'post-match forums and mail have different content');

assert.ok(letters.subpages>=2,'five post-match letters can span complete subpages');
assert.equal(letterStory.subpages.length,letters.subpages,'custom subpage model matches the screen');
const contributorNames=R.voices(h,8).slice(3,8).map(f=>f.name);
for(const name of contributorNames){
 assert.ok(letterStory.subpages.some(rows=>rows.some(row=>row.text.includes('FROM: '+name))),
  'post-match letter from '+name+' must not disappear');
}
for(const [i,rows] of letterStory.subpages.entries()){
 assert.ok(rows.length<=17,'post-match subpage '+(i+1)+' stays within 17 lines');
 assert.equal(rows[0].text.trim(),'LETTERS TO RINGFAX','every subpage repeats the letters masthead');
 assert.ok(rows.slice(2).some(row=>row.text.startsWith('FROM: ')),
  'every subpage identifies the author instead of beginning with an orphaned paragraph');
}
assert.ok(R.view(s).includes('class="rf-sub-nav"'),
 'multipage letters show previous/next navigation');
assert.ok(R.view(s).includes('class="rf-hold"'),
 'multipage letters show Hold');
assert.ok(letters.rows[24].text.includes('SUBPAGES'),'multipage teletext has page navigation prompt');
R.press('right',null,s);
assert.equal(R.screen(s).sub,1,'right navigates to a genuine second letter page');
assert.equal(R.screen(s).rows[6].text.trim(),'LETTERS TO RINGFAX',
 'following subpage starts with a full letter heading');
assert.ok(R.view(s).includes('aria-pressed="true"'),
 'turning a subpage manually pauses automatic rotation');
R.press('left',null,s);
assert.equal(R.screen(s).sub,0,'left returns to the first subpage');
assert.ok(R.view(s).includes('data-record="w:rex"'),'a real wrestler profile link is provided');

grid(999);
assert.match(R.screen(s).rows.map(x=>x.text).join(' '),/PAGE NOT FOUND/);
R.press('go',100,s);
R.press('digit','2',s);R.press('digit','0',s);R.press('digit','0',s);
assert.equal(R.screen(s).page,200,'three-digit remote goes to a page');
R.key('F4',s);
assert.equal(R.screen(s).page,500,'F4 goes straight to the Fanzone');
assert.equal(JSON.stringify(s),prior,'teletext interaction must not write career state');
assert.equal(s.seed,postSeed,'teletext must not consume the career RNG');

// Integration contracts: keep desktop/mobile navigation and the static-hosted script ordering intact.
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const ui=fs.readFileSync(path.join(__dirname,'../assets/js/ui.js'),'utf8');
assert.ok(html.includes('assets/js/ringfax.js'));
assert.ok(html.includes('assets/css/ringfax.css'));
assert.ok(html.indexOf('assets/js/ringfax.js')<html.indexOf('assets/js/ui.js'),'module loads before UI');
assert.ok(ui.includes("['ringfax','Ringfax']"),'Ringfax appears in ordinary navigation');
assert.ok(ui.includes("ringfax:renderRingfax"),'Ringfax route has a real screen');
assert.ok(ui.includes('ringfax-page-rotated'),'subpage auto-rotation integrates with the route');

// Page 777 is explicitly discoverable from the 100 index, and P777 has a
// permanent return control alongside the familiar Ringfax page masthead.
R.press('go',100,s);
assert.ok(R.view(s).includes('class="rf-index-half" data-rf-action="go" data-rf-value="777"'),
 'page 100 contains a working quiz link');
assert.ok(R.screen(s).rows.some(row=>row.text.includes('777 RINGFAX QUIZ')),
 'the quiz is listed on the index teletext grid');
const quizBank=R.quizQuestions;
assert.equal(quizBank.length,12,'Bamboozle-style run has twelve questions');
for(const [i,q] of quizBank.entries()){
 assert.equal(q.a.length,4,'quiz question '+(i+1)+' has four colours');
 assert.equal(new Set(q.a).size,4,'each option must be different');
 assert.ok(Number.isInteger(q.correct)&&q.correct>=0&&q.correct<4,'one correct answer');
 assert.match(q.source,/^https:\/\//,'trivia question has a verifiable source');
}
const beforeQuiz=JSON.stringify(s),quizSeed=s.seed;
for(const d of ['7','7','7'])assert.ok(R.press('digit',d,s));
assert.equal(R.screen(s).page,777);
assert.equal(R.quizInfo().stage,'intro');
assert.equal(R.screen(s).subpages,1,'quiz intro fits one teletext page');
assert.ok(R.view(s).includes('rf-quiz-active'),'quiz page exposes answer controls');
assert.ok(R.view(s).includes('class="rf-bz-shared-header"'),
 'quiz has the same Ringfax header bands as the other pages');
assert.ok(R.view(s).includes('data-rf-value="100" aria-label="Return to Ringfax index page 100"'),
 'quiz has a persistent P100 return control');
assert.equal(R.view(s).split('class="rf-bz-choice rf-bz-').length-1,2,
 'intro offers Start and How to play without duplicate buttons');
assert.equal(R.key('Escape',s),true,'Escape returns to the Ringfax index');
assert.equal(R.screen(s).page,100);
assert.equal(R.press('go',777,s),true);
assert.equal(R.quizInfo().stage,'intro','returning to the quiz restarts the intro');
assert.equal(R.key('F2',s),true,'green button opens the rules');
assert.equal(R.quizInfo().stage,'rules');
assert.equal(R.key('F1',s),true,'red starts quiz from rules');
assert.equal(R.quizInfo().stage,'question');
assert.equal(R.view(s).split('class="rf-bz-choice rf-bz-').length-1,4,'four classic answer buttons are clickable');
assert.ok(R.view(s).includes('class="rf-bz-bubble"'),'question appears in a white speech bubble');
assert.ok(R.view(s).includes('class="rf-bz-mascot"'),'original yellow quiz mascot is rendered');
assert.ok(R.view(s).includes('PRESS THE COLOUR OF YOUR CHOICE'),'blue instruction strip is rendered');
assert.equal(R.screen(s).rows[23].segments.length,4);
assert.ok(R.screen(s).rows[23].segments.every(f=>f.action==='quiz-answer'));
const colouredAnswers=R.build(s)[777].lines.filter(row=>Number.isInteger(row.answerIndex));
assert.equal(colouredAnswers.length,4,'each question has four coloured answer lines');
for(const [i,colour] of ['red','green','yellow','cyan'].entries()){
 assert.equal(colouredAnswers[i].colour,colour,'answer '+(i+1)+' colour matches the Fastext button');
 assert.ok(colouredAnswers[i].text.startsWith(colour.toUpperCase()+': '),
  'answer line spells out its matching Fastext colour');
 assert.ok(R.view(s).includes('class="rf-bz-choice rf-bz-'+colour+'"'),
  'interactive answer is styled with a coloured teletext square');
}


// Wrong-answer detour, optional reveal and comeback.
assert.ok(R.press('quiz-answer',(quizBank[0].correct+1)%4,s));
assert.equal(R.quizInfo().stage,'wrong');
assert.equal(R.key('F2',s),true);
assert.equal(R.quizInfo().reveal,true);
assert.equal(R.key('F1',s),true);
assert.equal(R.quizInfo().index,0,'wrong answer restarts at checkpoint');
for(let i=0;i<quizBank.length;i++){
 const info=R.quizInfo();
 assert.equal(info.stage,'question','question '+(i+1)+' is active');
 assert.equal(info.index,i);
 const page=R.screen(s);
 assert.equal(page.subpages,1,'one question per complete teletext page');
 assert.ok(page.rows.every(row=>row.text.length===40),'question grid never overflows');
 if(i===5){
  assert.equal(info.checkpoint,4,'checkpoint after question four');
  R.press('quiz-answer',(quizBank[i].correct+1)%4,s);
  assert.equal(R.quizInfo().stage,'wrong');
  R.press('quiz-retry',null,s);
  assert.equal(R.quizInfo().index,4,'mid-run wrong answer returns to question five');
  R.press('quiz-answer',quizBank[4].correct,s);
  assert.equal(R.quizInfo().index,5);
 }
 assert.ok(R.press('quiz-answer',quizBank[i].correct,s));
}
assert.equal(R.quizInfo().stage,'won','all twelve correct answers win');
assert.equal(R.quizInfo().checkpoint,12);
assert.match(R.screen(s).rows.map(row=>row.text).join(' '),/QUIZ CHAMPION/);
assert.equal(R.screen(s).subpages,1);
assert.equal(JSON.stringify(s),beforeQuiz,'quiz cannot change any career property');
assert.equal(s.seed,quizSeed,'quiz consumes zero game RNG');
R.press('go',100,s);
R.press('go',777,s);
assert.equal(R.quizInfo().stage,'intro','re-entering the hidden page gives a fresh quiz');
R.press('go',100,s);

// RF12: exercise the actual career lifecycle across three seasons.
{
 const {play}=require('./_world.cjs');
 let checked=0,latestScores=null,largestArchive=0,fixtures=0,reloads=0;
 const {problems,stats}=play(3,48,root=>{
  const G=root.OfficeGame,R=root.OfficeRingfax;
  const previous=G.endWeek;
  G.endWeek=function(...args){
   const now=G.abs(),result=previous.apply(this,args),state=G.S,fan=state.ringfaxFans;
   const label='RF12 week '+now;
   assert.equal(fan.lastWeek,now,label+' advances fan state once');
   assert.equal(fan.archive[0].week,now,label+' archives the completed edition');
   assert.equal(new Set(fan.archive.map(e=>e.week)).size,fan.archive.length,label+' unique editions');
   assert.ok(fan.archive.length<=32);
   largestArchive=Math.max(largestArchive,fan.archive.length);
   assert.ok(fan.threads.length<=12&&fan.predictions.length<=32&&fan.publicRumours.length<=12);
   const scores=R.predictionLeague(state);
   for(const f of scores){
    const old=latestScores?.find(x=>x.name===f.name);
    assert.ok(f.correct<=f.played&&f.correct>=0&&f.played>=0);
    if(old)assert.ok(f.correct>=old.correct&&f.played>=old.played,label+' cumulative score never decreases');
   }
   latestScores=Array.from(scores);
   fixtures=Math.max(fixtures,...scores.map(f=>f.played));
   assert.ok(fan.predictions.filter(p=>p.status==='open').every(p=>p.eventAbs>now),label+' no expired poll');
   const snapshot=JSON.stringify(state),edition=R.build(state);
   for(const id of [100,101,102,103,104,105,200,201,300,301,302,500,501,502,503,504,506,507,508,509]){
    const page=edition[id];assert.ok(page,label+' missing page '+id);
    assert.ok(page.lines.every(r=>r.text.length===40),label+' row width '+id);
    if(page.subpages)assert.ok(page.subpages.every(rows=>rows.length<=17),label+' subpage overflow '+id);
   }
   assert.ok(edition[100].lines.length<=17,label+' index fits the raster');
   assert.equal(JSON.stringify(state),snapshot,label+' reading is pure');
   if(now%16===0){
    // Round trip the actual browser save, rather than reconstructing articles.
    const saved=JSON.stringify(state.ringfaxFans),loaded=JSON.parse(snapshot);
    R.prepareFans(loaded);
    assert.equal(JSON.stringify(loaded.ringfaxFans),saved,label+' all editorial records survive JSON round trip');
    reloads++;
   }
   checked++;return result;
  };
 });
 assert.deepEqual(problems,[],problems.join('\n'));
 assert.ok(stats.weeks===48,'three complete seasons simulated');
 assert.ok(checked>=48&&largestArchive===32&&fixtures>0&&reloads>=3,'season, archive and prediction paths exercised');
 console.log('PASS RF12: '+checked+' weekly settlements, '+stats.matches+' player matches, '+fixtures+' scored predictions per reader, '+reloads+' season-end JSON round trips, bounded archive '+largestArchive);
}
console.log('PASS Ringfax Phase 1 + secret quiz: read-only, 40x25 pages, actual results, deterministic Fanzone, remote and route');
