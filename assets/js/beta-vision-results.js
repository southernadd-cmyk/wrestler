/* BV4: read-only result presentation. Flow analysis mirrors the career report;
   no career state, settlement or simulation is accessed here. */
(function(root){'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clock=t=>String(Math.floor(Math.max(0,t)/60)).padStart(2,'0')+':'+String(Math.floor(Math.max(0,t)%60)).padStart(2,'0');
function render(r){
 const {fin,w,f,booked,actual,winner,layout,sheet,objectives,sequences,structureName,phaseNames,callNames}=r;
 const Mx={fmt:clock,PHASES:phaseNames.map(name=>({name})),CALLS:callNames};
 const starsText=s=>Number(s).toFixed(2)+' ★';
const FLOW_MARK={big:['★','gold','Big move lands'],spot:['★','gold','Move lands'],nf:['◆','white','Near fall'],botch:['✗','blood','Mistake'],tired:['~','warn','Too tired to land it']};
const FLOW_GOOD=61,FLOW_POOR=50,FLOW_UP=8,FLOW_DOWN=-3;
function secs(s){const [m,x]=String(s).split(':').map(Number);return (m||0)*60+(x||0)}
function flowPhases(fin){
 const fl=fin.flow,ph=[];let g=null;
 fl.forEach(([t,c,m,p,q],i)=>{
  if(!g||g.p!==p){g={p,from:i?fl[i-1][0]:0,cIn:i?fl[i-1][1]:(fin.crowdStart??c),qs:0,n:0,mine:0,theirs:0};ph.push(g)}
  g.to=t;g.cOut=c;g.qs+=q;g.n++;if(m>10)g.mine++;else if(m<-10)g.theirs++;
 });
 for(const g of ph){
  // This chart bins ten-second flow by simulation clock; these are not
  // American story beats when an alternative Director is active.
  const neutral=['Opening exchanges','Early contest','Middle exchanges','Late contest','Finishing stretch'];
  g.q=Math.round(g.qs/g.n);g.d=g.cOut-g.cIn;g.name=fin.structure?(neutral[g.p]||'Match flow'):(Mx.PHASES[g.p]?.name||'');
  g.work=g.q>=FLOW_GOOD?'good':g.q<FLOW_POOR?'poor':'ok';g.tone=g.d>=FLOW_UP?'up':g.d<=FLOW_DOWN?'down':'flat';
  g.verdict=g.tone==='up'?(g.work==='poor'?'Noise over substance':g.work==='good'?'Clicked':'Got them going'):
   g.tone==='down'?(g.work==='poor'?'Fell apart':'Lost them'):(g.work==='good'?'Solid':g.work==='poor'?'Dragged':'Ticked over');
  g.score=g.d/6+(g.q-55)/6;
 }
 return ph;
}
// The biggest thirty-second swings in the crowd, kept apart so two moments never describe the same spot.
function flowMoments(fin){
 const fl=fin.flow,span=3,sw=[];
 for(let i=0;i+span<fl.length;i++)sw.push({t0:fl[i][0],t1:fl[i+span][0],d:fl[i+span][1]-fl[i][1]});
 const pick=(list,n)=>{const out=[];for(const s of list){if(out.length>=n)break;if(out.every(o=>Math.abs(o.t1-s.t1)>60&&o.eventIndex!==s.eventIndex))out.push(s)}return out};
 const log=(fin.log||[]).filter(l=>l&&typeof l.text==='string'&&l.text.length>12)
  .map((l,i)=>({...l,s:secs(l.t),index:i}));
 // Crowd announcements describe the reaction, not what produced it.
 // A report highlight must contain witnessed in-ring action from the match
 // tape. For older tapes without actionId, allow a concrete play-by-play move
 // but never substitute an unsupported generic crowd or colour line.
 const physical=/\b(?:hits?|lands?|connects?|catches?|counters?|reverses?|reversal|slams?|throws?|tosses?|drops?|drives?|plants?|strikes?|kicks?|punches?|elbows?|grabs?|traps?|locks? in|hooks?|rolls? up|dives?|flies|misses?|botches?|stumbles?|collapses?|escapes?|breaks? (?:free|the hold)|kicks? out|powers? out|takes? (?:down|over)|goes? (?:down|low)|puts? .* (?:down|through))\b/i;
 const isAction=l=>(l.kind==='play'||l.kind==='bad')&&
  (Boolean(l.actionId)||physical.test(l.text))&&l.who!=='runner';
 const explain=s=>{
  const near=log.filter(l=>l.s>=s.t0-20&&l.s<=s.t1+5);
  const actions=near.filter(isAction);
  if(!actions.length)return null;
  // Prefer a real named graph action or decisive spot over a filler play call.
  const event=actions.sort((a,b)=>
   (Number(Boolean(b.big))-Number(Boolean(a.big)))||
   (Number(Boolean(b.actionId))-Number(Boolean(a.actionId)))||
   b.s-a.s||b.index-a.index)[0];
  const reaction=near.find(l=>l.kind==='crowd'&&l.index>event.index&&
   l.s>=event.s&&l.s<=s.t1+5);
  return {...s,at:event.t,action:event.text,reaction:reaction?.text||'',eventIndex:event.index};
 };
 const rises=pick(sw.filter(s=>s.d>=5).map(explain).filter(Boolean).sort((a,b)=>b.d-a.d),3);
 const drops=pick(sw.filter(s=>s.d<=-4).map(explain).filter(Boolean).sort((a,b)=>a.d-b.d),2);
 return [...rises,...drops].sort((a,b)=>a.t1-b.t1);
}
function flowGraphic(fin,w,f,ph){
 const fl=fin.flow,len=fin.len||fl.at(-1)[0],X=t=>Math.round(Math.min(1,t/len)*10000)/100,start=fin.crowdStart??fl[0][1];
 const pts=[[0,start],...fl.map(r=>[r[0],r[1]])];
 const line=pts.map(([t,c])=>X(t)*10+','+(100-c)).join(' ');
 const area=`0,100 ${line} ${X(pts.at(-1)[0])*10},100`;
 const momPts=[[0,0],...fl.map(r=>[r[0],r[2]])];
 const mom=s=>`0,20 ${momPts.map(([t,m])=>X(t)*10+','+(20-s*Math.max(0,s*m)/100*19)).join(' ')} ${X(momPts.at(-1)[0])*10},20`;
 const bands=ph.map(g=>`<div class="mf-ph w-${g.work}" style="left:${X(g.from)}%;width:${Math.round((X(g.to)-X(g.from))*100)/100}%" title="${esc(g.name)}: ${esc(g.verdict)}. Work ${Math.round(g.q)}, crowd ${g.d>=0?'+':''}${g.d}."><b>${esc(g.name)}</b></div>`).join('');
 const seps=h=>ph.slice(1).map(g=>`<line class="mf-sep" x1="${X(g.from)*10}" x2="${X(g.from)*10}" y1="0" y2="${h}"/>`).join('');
 const marks=(fin.marks||[]).map(([t,k,yours])=>{
  if(k.startsWith('call:')){const c=Mx.CALLS[k.slice(5)];return `<i class="mf-call" style="left:${X(t)}%" title="${esc(Mx.fmt(t))} · You called: ${esc(c?.name||k.slice(5))}">▼</i>`}
  const m=FLOW_MARK[k];if(!m)return '';
  const c=(fl.find(r=>r[0]>=t)||fl.at(-1))[1];
  return `<i class="mf-mark k-${k}${yours?' you':' foe'}" style="left:${X(t)}%;top:${100-c}%" title="${esc(Mx.fmt(t))} · ${esc(m[2])} (${esc(yours?w.short:f.short)})">${m[0]}</i>`;
 }).join('');
 const peak=fl.reduce((a,r)=>r[1]>a[1]?r:a,[0,start]);
 const ticks=[0,.25,.5,.75,1].map(k=>`<span style="left:${k*100}%">${esc(Mx.fmt(Math.round(len*k/10)*10))}</span>`).join('');
 const aria=`Crowd from ${start} at the bell to ${fl.at(-1)[1]} at the finish, loudest ${peak[1]} at ${Mx.fmt(peak[0])}. `+ph.map(g=>`${g.name}: ${g.verdict.toLowerCase()}`).join('; ')+'.';
 return `<figure class="mflow" role="img" aria-label="${esc(aria)}">
  <div class="mf-row mf-phases" aria-hidden="true"><span class="mf-lab">Phase</span><div class="mf-track">${bands}</div></div>
  <div class="mf-row mf-crowd" aria-hidden="true"><span class="mf-lab">Crowd<small class="top">100</small><small class="mid">50</small><small class="bot">0</small></span><div class="mf-track"><svg viewBox="0 0 1000 100" preserveAspectRatio="none"><line class="mf-grid" x1="0" x2="1000" y1="15" y2="15"/><line class="mf-grid" x1="0" x2="1000" y1="50" y2="50"/>${seps(100)}<polygon class="mf-area" points="${area}"/><polyline class="mf-line" points="${line}"/></svg><i class="mf-peak" style="left:${X(peak[0])}%;top:${100-peak[1]}%" title="Loudest: ${peak[1]} at ${esc(Mx.fmt(peak[0]))}">${peak[1]}</i>${marks}</div></div>
  <div class="mf-row mf-mom" aria-hidden="true"><span class="mf-lab"><small class="you">${esc(w.short)}</small><small class="them">${esc(f.short)}</small></span><div class="mf-track"><svg viewBox="0 0 1000 40" preserveAspectRatio="none"><polygon class="mf-you" points="${mom(1)}"/><polygon class="mf-them" points="${mom(-1)}"/><line class="mf-mid" x1="0" x2="1000" y1="20" y2="20"/>${seps(40)}</svg></div></div>
  <div class="mf-row mf-x" aria-hidden="true"><span class="mf-lab"></span><div class="mf-track">${ticks}</div></div>
  <figcaption class="mf-key"><span><i class="k-line"></i>Crowd</span><span><i class="k-you"></i>${esc(w.short)} on top</span><span><i class="k-them"></i>${esc(f.short)} on top</span><span><b class="k-spot you">★</b>${esc(w.short)} lands one</span><span><b class="k-spot foe">★</b>${esc(f.short)} lands one</span><span><b class="k-nf">◆</b>Near fall</span><span><b class="k-botch">✗</b>Mistake</span><span><b class="k-call">▼</b>Your call</span><span><i class="k-good"></i>Good work</span><span><i class="k-poor"></i>Poor work</span></figcaption>
 </figure>`;
}
function flowReport(fin,w,f){
 if(!fin.flow||fin.flow.length<6)return '';
 const ph=flowPhases(fin),byScore=ph.slice().sort((a,b)=>b.score-a.score),best=byScore[0],worst=byScore.at(-1);
 const total=ph.reduce((t,g)=>t+g.n,0),you=ph.reduce((t,g)=>t+g.mine,0),them=ph.reduce((t,g)=>t+g.theirs,0);
 const stood=best.tone==='up'||best.work==='good';
 const head=`<p class="mf-head"><span>${stood?`Best: <b class="up">${esc(best.name)}</b> · ${esc(best.verdict.toLowerCase())}`:'No part of the match really took off'}</span>${worst!==best&&worst.score<0?`<span>Weakest: <b class="down">${esc(worst.name)}</b> · ${esc(worst.verdict.toLowerCase())}</span>`:''}<span>On top: ${esc(w.short)} ${Math.round(you/total*100)}% · ${esc(f.short)} ${Math.round(them/total*100)}%</span></p>`;
 const rows=ph.map(g=>`<tr class="t-${g.tone}"><th scope="row">${esc(g.name)}<small>${esc(Mx.fmt(g.from))}–${esc(Mx.fmt(g.to))}</small></th><td><span class="mf-bar w-${g.work}" role="img" aria-label="Work ${Math.round(g.q)} out of 100"><i style="width:${Math.max(4,Math.min(100,(g.q-30)/45*100))}%"></i></span> <small>${Math.round(g.q)}</small></td><td class="n">${g.cIn}→${g.cOut} <b class="chip ${g.tone}">${g.d>0?'+':''}${g.d}</b></td><td class="n">${g.mine===g.theirs?'Even':`${esc(g.mine>g.theirs?w.short:f.short)} ${Math.round(Math.max(g.mine,g.theirs)/g.n*100)}%`}</td><td class="v">${esc(g.verdict)}</td></tr>`).join('');
 const table=`<div class="well mf-table-wrap"><table class="grid mf-table"><thead><tr><th>Phase</th><th>Work</th><th class="n">Crowd</th><th class="n">On top</th><th>Verdict</th></tr></thead><tbody>${rows}</tbody></table></div>`;
 const mom=flowMoments(fin);
 const moments=mom.length?`<ol class="mf-moments well">${mom.map(m=>`<li class="${m.d>0?'up':'down'}"><span class="t">${esc(m.at)}</span><b class="chip ${m.d>0?'up':'down'}">${m.d>0?'+':''}${m.d}</b><span class="mf-highlight-event"><strong>${esc(m.action)}</strong>${m.reaction?'<small class="mf-highlight-reaction">'+esc(m.reaction)+'</small>':''}</span></li>`).join('')}</ol>`:'<p class="dim mf-no-moments">No crowd swing had a clear wrestling turning point in the commentary. The phase-by-phase report still shows how the match built.</p>';
 const parts=(fin.starParts||[]).filter(p=>Math.abs(p[2])>=.01),maxAbs=Math.max(.5,...parts.map(p=>Math.abs(p[2])));
 const breakdown=parts.length?`<div class="mf-parts well">${parts.map(([k,label,v])=>`<div class="mf-part ${v>=0?'pos':'neg'}"><span>${esc(label)}</span><span class="mf-pbar"><i style="${v>=0?'left':'right'}:50%;width:${Math.abs(v)/maxAbs*50}%"></i></span><b>${v>=0?'+':'−'}${Math.abs(v).toFixed(2)}</b></div>`).join('')}<div class="mf-part total"><span>Rating</span><span></span><b>${starsText(fin.stars)||'DUD'}</b></div></div>`:'';
 return `${head}${flowGraphic(fin,w,f,ph)}<div class="mf-cols"><div class="mf-phase-section"><h3 class="section-h">Phase by phase</h3>${table}</div><div class="mf-moments-section"><h3 class="section-h">Moments that moved the room</h3>${moments}</div>${breakdown?`<div class="mf-breakdown-section"><h3 class="section-h">Where the stars came from</h3>${breakdown}</div>`:''}</div>`;
}

 const fact=(k,v)=>'<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>';
 const signed=r.tag?.plan?(!r.tag.plan.signed?'Called live':layout.total?layout.done+'/'+layout.total+' called spots':'Agreed layout · no named spots'):layout?layout.done+'/'+layout.total+' '+(layout.unit||'beats'):fin.script==null?'Called live':Math.round(fin.script*100)+'%';
 const accepted=fin.callsUsed.length-fin.ignored;
 const verdict=fin.stars>=4.5?'An all-timer.':fin.stars>=4?'People will talk about that one.':fin.stars>=3?'A good night’s work.':fin.stars>=2?'Solid enough.':fin.stars>=1?'Forgettable.':'A disaster.';
 const section=(title,body)=>'<section class="win bv-report-section mf-win"><header class="tbar"><h3>'+esc(title)+'</h3></header><div class="bv-report-body">'+body+'</div></section>';
 const a=fin.structureAssessment;
 const assessment=a?'<div class="structure-assessment"><h4>Plan adherence, coherence and execution</h4><div class="structure-assessment-grid">'+
 fact('Named moves',a.planAdherence.witnessedCalls+' / '+a.planAdherence.namedCalls)+fact('Objectives witnessed',a.structuralCoherence.witnessed+' / '+a.structuralCoherence.total)+fact('Execution quality',starsText(a.executionQuality.stars))+
 '</div><p>'+esc(a.planAdherence.adaptedCalls+' adapted calls · '+a.planAdherence.openObjectives+' open objectives · '+a.structuralCoherence.missed+' missed · '+a.executionQuality.botches+' mistakes · psychology '+a.executionQuality.psychologyScore.toFixed(2)+' stars')+'</p><p class="dim">The rating is earned by the wrestling itself. No structure bonus.</p></div>':'';
 const rows=(items)=>'<ol class="structure-result-list">'+items.map(x=>'<li><b>'+esc(x.title)+'</b> · <span class="structure-status">'+esc(x.status)+'</span><small>'+esc(x.detail)+'</small>'+(x.note?'<small>'+esc(x.note)+'</small>':'')+'</li>').join('')+'</ol>';
 const tagPlan=r.tag?.plan;
 const tagAgreed=tagPlan?'<div data-tag-plan-report><p><b>'+esc(tagPlan.signed?'Agreed layout: '+tagPlan.layout:'Called in the ring')+'</b></p><p class="dim">The timeline shows elapsed phases. The objectives below are assessed from actual wrestling; they do not add stars or change the booked outcome.</p>'+
 (tagPlan.fallPlan?'<p data-tag-report-fall-plan><b>Planned falls:</b> '+esc(tagPlan.fallPatternLabel)+' · '+esc(tagPlan.fallMethodLabels.join(' / '))+'</p>':'')+
 (tagPlan.objectives?.length?'<h4>Match psychology · '+tagPlan.objectives.filter(x=>x.status==='witnessed').length+' / '+tagPlan.objectives.length+' witnessed</h4><div data-tag-objectives>'+rows(tagPlan.objectives.map(x=>({title:['Opening','Middle','Closing'][x.phase]+': '+x.label,status:({witnessed:'Witnessed',missed:'Missed','not-reached':'Phase not reached'})[x.status]||x.status,detail:x.evidence.length?'Witnessed at '+x.evidence.map(e=>clock(e.t)).join(' · '):x.explanation?.text||'No qualifying action in this phase'})))+'</div>':'')+'<h4>Called spots</h4>'+
 (tagPlan.spots.length?rows(tagPlan.spots.map(x=>({title:x.slot,status:x.delivered?'Delivered':'Not delivered',detail:x.label+(x.at?' · Landed at '+x.at:'')}))):'<p>No named spots agreed.</p>')+
 (tagPlan.sequences?.length?'<h4>Linked sequences</h4><div data-tag-sequences>'+rows(tagPlan.sequences.map(q=>({title:q.label+': '+q.moves.join(' → '),status:q.status==='delivered'?'Delivered':q.best+'/'+q.total+' steps witnessed',detail:q.reason})))+'</div>':'')+
 '<h4>Agreed finishing move / method</h4><table class="bv-report-table"><tbody><tr><th scope="row">Agreed</th><td data-tag-finish-planned>'+esc(tagPlan.finish.planned||'Left open')+'</td></tr><tr><th scope="row">Actual</th><td data-tag-finish-actual>'+esc(tagPlan.finish.actual)+'</td></tr><tr><th scope="row">Delivery</th><td data-tag-finish-delivery>'+esc(tagPlan.finish.delivered===null?'No specific method agreed':tagPlan.finish.delivered?'Delivered':'Not delivered')+'</td></tr><tr><th scope="row">Agreed fall performer</th><td>'+esc(tagPlan.fall.planned||'Left open')+(tagPlan.fall.planned?' · '+(tagPlan.fall.delivered?'Delivered':'Not delivered'):'')+'</td></tr><tr><th scope="row">Scored the fall</th><td>'+esc(tagPlan.fall.scorer||'No fall')+'</td></tr><tr><th scope="row">Took the fall</th><td>'+esc(tagPlan.fall.loser||'No fall')+'</td></tr></tbody></table></div>':'';
 const agreed=tagPlan?tagAgreed:objectives.length?rows(objectives):sheet?rows(sheet.beats):'<p>Called in the ring — no signed layout to assess.</p>';
 const layoutTimeline=layout?.beats?.length?'<h4>Final match layout</h4><div class="bv-final-timeline" role="list" aria-label="Final match layout">'+layout.beats.map(b=>'<div role="listitem" class="bv-final-beat"><span>'+esc(b.slot)+'</span><div class="bv-beat-track"><i class="s-'+esc(b.state)+'" style="left:'+Math.max(0,Math.min(100,Number(b.start)||0))+'%;width:'+Math.max(0,Math.min(100-(Number(b.start)||0),Number(b.width)||0))+'%"></i>'+(b.mark==null?'':'<em style="left:'+Math.max(0,Math.min(100,(Number(b.start)||0)+(Number(b.width)||0)*(Number(b.mark)||0)/100))+'%"></em>')+'</div><span>'+esc(b.state)+'</span></div>').join('')+'</div>':'';
 const changes=sheet?'<p>'+esc(sheet.premise||'Agreed running order')+' · Ringside changes: '+(sheet.calls?.length||0)+' · Renegotiated beats: '+(sheet.revisions?.length||0)+'</p>':'';
 const seq=sequences.length?'<h4>Negotiated sequences</h4>'+rows(sequences):'';
 const calls=(fin.ringsideEvidence||[]).map(e=>'<li>'+esc(callNames[e.id]?.name||e.id)+' — '+esc(e.accepted===true?'Accepted':e.accepted===false?'Not accepted':e.status||e.result||'Recorded')+'</li>').join('');

 const story=flowReport(fin,w,f);
 const fallback='<p>Crowd trace and rating contributions from the engine.</p><div class="mf-parts well">'+(fin.starParts||[]).map(p=>'<div class="mf-part"><span>'+esc(p[1])+'</span><span></span><b>'+esc(p[2].toFixed(2))+'</b></div>').join('')+'</div>';
 const row=(label,value)=>'<tr><th scope="row">'+esc(label)+'</th><td>'+esc(value)+'</td></tr>';
 const tab=(id,label,active=false)=>'<button type="button" class="btn" data-report-tab="'+id+'" aria-controls="bv-panel-'+id+'" aria-pressed="'+active+'">'+label+'</button>';
 const panel=(id,body,active=false)=>'<section class="bv-result-panel" id="bv-panel-'+id+'" aria-label="'+({overview:'Overview',performance:'Match performance',layout:'Agreed layout',commentary:'Commentary'}[id])+'"'+(active?'':' hidden')+'>'+body+'</section>';
 const summary='<div class="bv-result-summary"><div class="bv-summary-main"><div class="bv-result-match"><small>Final result</small><h3>'+esc(w.name||w.short)+' <span>v</span> '+esc(f.name||f.short)+'</h3><p>'+esc(winner?winner+' wins':'No winner')+' <span>· '+esc(r.duration)+'</span></p></div><div class="bv-result-rating"><small>Match rating</small><b>'+esc(starsText(fin.stars))+'</b><span>'+esc(verdict)+'</span></div></div><div class="bv-summary-finish"><span><small>Booked</small> '+esc(booked)+'</span><span><small>Actual</small> '+esc(actual)+'</span></div></div>';
 const tag=r.tag;
 const stipulation=tag?.stip?'<div data-tag-stipulation-report><p><b>'+esc(({nodq:'No disqualification',submission:'Submission only',anywhere:'Falls count anywhere',falls:'Two out of three falls'})[tag.stip]||tag.stip)+'</b></p>'+(tag.fallScore?'<p>Final falls: '+esc(tag.fallScore.w)+'–'+esc(tag.fallScore.f)+'</p><ol class="bv-report-list">'+(tag.fallLedger||[]).map(f=>'<li>'+esc(f.scorerName||f.scorer||f.side)+' scored on '+esc(f.loserName||f.loser||'opponent')+' · '+esc(f.method)+' · '+esc(clock(f.at))+' · '+esc(f.score.w)+'–'+esc(f.score.f)+'</li>').join('')+'</ol>':'')+(tag.finishLocation?'<p>Finish location: '+esc(tag.finishLocation)+'</p>':'')+'</div>':'';
 const tagCondition=tag?['w','f'].map(side=>{
  const team=tag.sides[side];
  return '<h4>'+esc(team.name)+'</h4><table class="bv-report-table"><tbody>'+team.members.map(p=>'<tr data-tag-report-worker="'+esc(p.id)+'" data-report-worker="'+esc(p.id)+'"><th scope="row">'+esc(p.name)+'</th><td>'+esc(clock(p.activeSeconds))+' legal · '+esc(p.stamina??'—')+' stamina'+(Number.isFinite(p.damage)?' · Damage '+esc(p.damage):'')+(Number.isFinite(p.fatigueGain)?' · Fatigue '+(p.fatigueGain>=0?'+':'')+esc(p.fatigueGain)+' (now '+esc(p.fatigue)+')':'')+(p.careerInjury>0?' · Career absence '+esc(p.careerInjury)+' week(s)':'')+(p.injury?' · Injury: '+esc(p.injuryPart||'reported'):'')+(p.id===tag.scorer?' · Scored the fall':p.id===tag.loser?' · Took the fall':'')+'</td></tr>').join('')+'</tbody></table>';
 }).join(''):'';
 const tagWork=tag?.performance?.sides?(()=>{const {w,f}=tag.performance.sides;
  const metrics=[['Legal tags','tags'],['Isolation endured','isolations'],['Cutoffs made','cutoffsMade'],['Hot tags','hotTags'],['Comebacks started','comebacks'],['Comebacks delivered','payoffs'],['Pressure rotations','rotations'],['Double-team moves','tandems'],['Different combinations','distinctTandems'],['Trademark moves','trademarks'],['Partner saves','saves'],['Refused tags','refusals'],['Illegal interference','interference'],...(tag.stip?[[ 'Legal interference','legalInterference']]:[])];
  return '<table class="bv-report-table"><thead><tr><th scope="col">Witnessed action</th><td>'+esc(w.name)+'</td><td>'+esc(f.name)+'</td></tr></thead><tbody>'+metrics.map(([label,key])=>'<tr><th scope="row">'+esc(label)+'</th><td data-tag-stat="'+key+'-w">'+esc(w[key]??0)+'</td><td data-tag-stat="'+key+'-f">'+esc(f[key]??0)+'</td></tr>').join('')+'</tbody></table>';
 })():'';
 const overview='<div class="bv-overview-grid">'+(stipulation?section('Match rules and result',stipulation):'')+section('Match summary','<table class="bv-report-table"><tbody>'+row('Layout performed',signed)+row('Calls accepted',accepted+' of '+fin.callsUsed.length)+row('Crowd — opening',fin.crowdStart)+row('Crowd — peak',fin.crowdPeak)+row('Crowd — finish',fin.crowd)+row('Big spots landed',fin.spotHits+' / '+fin.spots)+row('Near falls',fin.nearfalls)+row('Mistakes',fin.botches)+'</tbody></table>')+section('Wrestler condition',(tag?tagCondition:'<table class="bv-report-table"><tbody>'+row(w.short+' stamina',fin.evidence?.stamina?.w??fin.stamina)+row(f.short+' stamina',fin.evidence?.stamina?.f??'—')+row('Injury',fin.injury?(fin.injuryPart||'Reported'):'None reported')+'</tbody></table>')+(calls?'<h4>Ringside decisions</h4><ul class="bv-report-list">'+calls+'</ul>':''))+'<div id="bvCareerEffects" class="bv-career-effects"'+(r.career?'':' hidden')+'>'+(r.career?section('Career consequences','<p>Team purse paid: £'+esc(r.career.purse)+'</p>'+(r.career.titleChanged?'<p>New tag champions</p>':'')+'<ul class="bv-report-list">'+r.career.consequences.map(l=>'<li>'+esc(l.text)+'</li>').join('')+'</ul>'):'')+'</div></div>';
 return summary+'<div class="bv-report-tabs" role="group" aria-label="Result views">'+tab('overview','Overview',true)+tab('performance','Performance')+tab('layout','Match plan')+tab('commentary','Commentary')+'</div>'+
 '<div class="bv-result-content">'+panel('overview',overview,true)+
 panel('performance',(tagWork?section('Team performance',tagWork):'')+section('How the match went',story||fallback))+
 panel('layout',section(structureName?'Dramatic structure: '+structureName:'Agreed versus performed',assessment+changes+layoutTimeline+agreed+seq))+
 panel('commentary',section('Full commentary','<div class="bv-commentary-log"><ol class="fulllog">'+fin.log.map(l=>'<li><span class="t">'+esc(l.t)+'</span><span>'+esc(l.text)+'</span></li>').join('')+'</ol></div>'))+'</div>';

}
// Shared tab behaviour: no renderer-specific state or global IDs.
function wire(host){
 const tabs=[...host.querySelectorAll('[data-report-tab]')];
 for(const button of tabs)button.onclick=()=>{for(const tab of tabs){const selected=tab===button;tab.setAttribute('aria-pressed',String(selected));const panel=host.querySelector('#'+tab.getAttribute('aria-controls'));if(panel)panel.hidden=!selected;}const content=host.querySelector('.bv-result-content');if(content)content.scrollTop=0;};
}
root.OfficeBetaResults={render,wire};
})(window);
