'use strict';
// Phase 4: the saved result and the screens must describe the same bout.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {engine}=require('./_world.cjs');
const {root}=engine(4204);
const {OfficeGame:G,OfficeData:D,OfficeStips:X}=root;
G.fresh();
const s=G.S;s.cash=99999;s.rep=60;
assert.equal(G.sign('rex'),null);
const c={id:'phase4-archive-1',wid:'rex',rid:'silas',pid:'crown',slot:'main',eventAbs:G.abs(),
 minutes:15,finish:'win_clean',purse:300,title:{pid:'crown',div:D.divisionOf('rex')},
 stip:'nodq',programme:{id:'sample-arc',step:1}};
// This is a genuine title bout fixture, not a stale title contract.
assert.equal(D.divisionOf(c.rid),c.title.div);
s.territory.cards[c.pid][c.rid]??={score:50,matches:0,wins:0};
s.territory.titles[c.pid][c.title.div]={holder:c.rid,since:G.abs(),defences:0};
assert.equal(root.OfficeTerritory.title(c.pid,c.title.div).holder,c.rid);
s.card.push(c);
const fin={stars:3.5,crowd:65,crowdPeak:70,outcome:'booked',botches:0,script:.85,
 adj:{purseMul:1,rep:0,trust:0,heat:0,morale:0},minutes:15,plan:'story',
 stamina:55,injury:0,ignored:0,callsUsed:[],log:[]};
G.applyResult(c,fin);
const h=s.history[0];
assert.equal(h.cid,c.id,'every result carries its actual contract ID');
assert.equal(h.title.pid,c.title.pid,'title stakes survive beyond the fixture');
assert.equal(h.title.div,c.title.div);
assert.equal(h.stip,'nodq','stipulation survives into the archive');
assert.equal(h.programme.id,c.programme.id,'programme survives into the archive');
assert.equal(h.programme.step,1);
assert.equal(h.outcome,'booked');
assert.equal(h.bookedFinish,'win_clean');

const ui=fs.readFileSync(path.join(__dirname,'../assets/js/ui.js'),'utf8');
const a=ui.indexOf('function finishTag(k){'),b=ui.indexOf('function starsText(s){',a);
assert.ok(a>0&&b>a,'archive UI has a central display helper');
const helpers=ui.slice(a,b);
const context={D,esc:x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 window:{OfficeStips:X}};
const tag=(obj)=>vm.runInNewContext(helpers+'\nrecordedFinishTag('+JSON.stringify(obj)+')',context);
assert.match(tag({finish:'win_clean',bookedFinish:'win_clean',outcome:'dq'}),/Unplanned DQ/,
 'unplanned DQ must not masquerade as the agreed clean win');
assert.doesNotMatch(tag({finish:'win_clean',outcome:'dq'}),/>Win clean</i);
assert.match(tag({finish:'win_clean',outcome:'nc'}),/No contest/);
assert.match(tag({finish:'win_clean',outcome:'double'}),/Finish broken/);
assert.match(tag({finish:'win_clean',outcome:'booked'}),new RegExp(D.FINISHES.win_clean.name));
const stakes=vm.runInNewContext(helpers+'\nboutStakes('+JSON.stringify(c)+')',context);
assert.match(stakes,/Title bout:/);
assert.match(stakes,/No disqualification|No DQ/i);
assert.match(stakes,/Programme chapter 2/);
assert.match(ui,/data-go="pyramid">Card ladder<\/button>/,
 'the inbox report must link to an existing route');
assert.doesNotMatch(ui,/data-go="territory"/);
// The shared resultAction helper now covers singles and archived tag results.
const action=ui.slice(ui.indexOf('function resultAction('),ui.indexOf('function renderResults('));
const renderAction=vm.runInNewContext(action+'\nresultAction',context);
assert.equal(renderAction({i:3}),'data-replay="3"');
assert.equal(renderAction({i:null,r:{id:'tag-report'}}),'data-tag-report="tag-report"');
const resultsUI=ui.slice(ui.indexOf('function renderResults('),ui.indexOf('function showHistoryReport('));
assert.match(resultsUI,/<button class="btn link" \$\{resultAction\(x\)\} aria-label=/,'desktop match history keeps a native labelled report button');
assert.match(resultsUI,/<button class="btn sm" \$\{resultAction\(x\)\}>Read match report<\/button>/,'phone match history keeps a native report button');
assert.match(ui,/if\(d\.replay!==undefined\|\|d\.tagReport\)/,'both report actions reach the shared handler');
console.log('PASS Phase 4: match identity, archive context, authoritative finish and inbox navigation');
