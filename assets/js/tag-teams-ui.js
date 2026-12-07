/* TT1 team-management screen. All membership decisions use the shared career model. */
(function(root){'use strict';
 // Off unless a build opts in (window.OfficeFeatures.tagTeams). Every career hook
 // reaches these modules through optional calls, so an unregistered module is inert.
 if(!root.OfficeFeatures?.tagTeams)return;
 const T=root.OfficeTagTeams;
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const person=(s,id)=>(s.roster||[]).find(w=>w.id===id)||root.OfficeData?.findWrestler?.(id)||{id,name:id,short:id};
 const period=n=>'S'+(Math.floor((n-1)/16)+1)+' W'+(((n-1)%16)+1);
 // The partnership: chemistry in the ring, each partner's trust in the other, and how much
 // each still wants the team, with what moved them most recently.
 function partnership(s,t,members){
  const R=root.OfficeTagTeams.rel?.(t);if(!R)return '';
  const [x,y]=members,sh=w=>esc(w.short||w.name),word=n=>n>=75?'high':n>=55?'good':n>=35?'shaky':'low';
  const bar=(label,n)=>'<div><dt>'+label+'</dt><dd><meter min="0" max="100" low="35" high="55" optimum="80" value="'+n+'" aria-label="'+esc(label.replace(/<[^>]+>/g,''))+' '+n+'"></meter> <b>'+n+'</b> <small>'+word(n)+'</small></dd></div>';
  const moved=r=>Object.entries(r.moved||{}).map(([k,v])=>k==='chemistry'?'chemistry '+(v>0?'+':'')+v:Object.entries(v).map(([id,d])=>(k==='trust'?'trust':'commitment')+' '+(d>0?'+':'')+d+' ('+esc(members.find(w=>w.id===id)?.short||id)+')').join(', ')).join(', ');
  const g=t.grievance,gl=g&&['open','crisis','promised','cooling'].includes(g.status)?'<p class="tt-grievance'+(g.status==='crisis'?' bad':'')+'" role="status"><b>'+(g.status==='crisis'?'Crisis':g.status==='promised'?'Promise made':g.status==='cooling'?'Cooling off':'Grievance')+':</b> '+
   esc((members.find(w=>w.id===g.member)?.short||g.member)+(g.status==='crisis'?' has stopped listening and may refuse tags. Deal with it here.':g.status==='promised'?' is waiting for what you promised.':g.status==='cooling'?' and their partner are taking time apart.':' has a grievance. Answer them in your inbox.'))+'</p>':'';
  // A crisis is answered here, with the same four answers the grievance offered.
  const ga=g?.status==='crisis'?'<div class="tt-actions tt-crisis">'+[['talk','Talk it through (one meeting)'],['promise',g.promiseKind==='singles'?'Promise them a main event':'Promise a title match'],['pause','Put the team on hold'],['split','Split them']]
   .map(([id,label])=>'<button type="button" class="btn'+(id==='split'?' red':'')+'" data-tt-grievance="'+id+'" data-team="'+esc(t.id)+'">'+esc(label)+'</button>').join('')+'</div>':'';
  return gl+ga+'<dl class="tt-rel">'+bar('Chemistry',R.chemistry)+bar(sh(x)+' trusts '+sh(y),R.trust[x.id])+bar(sh(y)+' trusts '+sh(x),R.trust[y.id])+
   bar(sh(x)+'’s commitment',R.commitment[x.id])+bar(sh(y)+'’s commitment',R.commitment[y.id])+'</dl>'+
   (R.reasons.length?'<details class="tt-why"><summary>What changed it</summary><ul class="tt-history">'+R.reasons.map(r=>'<li><span>'+period(r.at)+'</span> '+esc(r.text)+' <small>'+moved(r)+'</small></li>').join('')+'</ul></details>':'');
 }
 // Formation is a local draft, never a change to the roster until confirmed.
 const rating=(w,key)=>Number.isFinite(w?.[key])?Math.round(w[key]):'—';
 const availableText=(s,w)=>{
  const parts=[],now=(s.season-1)*16+s.week;
  if(w.injury)parts.push('Injured ('+w.injury+' wk)');
  if(w.program?.type==='camp'&&w.program.left>0)parts.push('In camp ('+w.program.left+' wk)');
  if((s.card||[]).some(c=>c.wid===w.id)||(s.tagBookings?.fixtures||[]).some(c=>c.status==='signed'&&c.week===now&&c.participants?.includes(w.id)))parts.push('Booked this week');
  const dates=(s.futureBookings||[]).filter(c=>c.wid===w.id&&c.eventAbs>now).map(c=>c.eventAbs);
  dates.push(...(s.tagBookings?.fixtures||[]).filter(c=>c.status==='signed'&&c.week>now&&c.participants?.includes(w.id)).map(c=>c.week));
  if(dates.length)parts.push('Next booking '+period(Math.min(...dates)));
  if(!parts.length)return 'Free this week';
  return parts.join(' · ');
 };
 const fields=[['Style','style'],['Ringcraft','ring'],['Psychology','psych'],['Safety','safe'],['Mic','mic'],['Drawing power','heat'],['Fatigue','fatigue'],['Morale','morale'],['Availability','availability']];
 function formationComparison(s,ids){
  const pair=ids.map(id=>s.roster.find(w=>w.id===id&&!T.teamOf(s,w.id))).filter(Boolean);
  if(pair.length<2)return '<p class="dim">Select '+(pair.length?'one more wrestler':'two wrestlers')+' to compare their attributes and planned team identity.</p>';
  const identity=root.OfficeTagMatch?.teamIdentity(pair);
  const past=T.list(s,'player',true).find(t=>t.status==='split'&&t.members.every(id=>ids.includes(id)));
  const value=(w,key)=>key==='style'?esc(w.style||'Unknown'):key==='availability'?esc(availableText(s,w)):esc(rating(w,key));
  return '<section class="tt-compare" aria-label="Compare partners"><h3 class="section-h">Compare partners</h3><div class="well"><table class="grid tt-compare-grid"><thead><tr><th scope="col">Attribute</th>'+pair.map(w=>'<th scope="col">'+esc(w.short||w.name)+'</th>').join('')+'</tr></thead><tbody>'+fields.map(([label,key])=>'<tr><th scope="row">'+label+'</th>'+pair.map(w=>'<td>'+value(w,key)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
   (identity?'<dl class="kv tt-identity-preview"><dt>Team identity</dt><dd><b>'+esc(identity.name)+'</b></dd><dt>Preferred rhythm</dt><dd>'+esc(({quick:'Quick tags',normal:'Normal',long:'Long stints'})[identity.rhythm]||identity.rhythm)+'</dd><dt>Tactical focus</dt><dd>'+esc(identity.focus)+'</dd></dl>':'')+
   (past?'<p><b>Reunion:</b> their existing partnership history and record will be retained.</p>':'<p class="dim">Chemistry and trademark moves develop through matches. Style alone does not guarantee a successful partnership.</p>')+'</section>';
 }
 function formationPanel(s,free,face){
  if(free.length<2)return '<p>'+(!s.roster.length?'Sign two wrestlers to form your first team.':free.length===1?'One wrestler is available. Sign another partner or end an existing partnership.':'Your wrestlers already belong to teams.')+'</p><button class="btn" data-go="scouting">Free agents</button>';
  const rows=free.map(w=>'<button type="button" class="tt-candidate" data-tt-pick="'+esc(w.id)+'" aria-pressed="false">'+face('wrestler',w.id,w.name,'portrait')+'<span class="tt-candidate-info"><b>'+esc(w.name)+'</b><small>'+esc(w.style||'Unknown style')+' · Ring '+rating(w,'ring')+' · Mic '+rating(w,'mic')+'</small><small>'+esc(availableText(s,w))+'</small></span><span class="tt-pick-state">Select</span></button>').join('');
  return '<form data-tt-form="create" class="tt-form tt-formation-form"><p class="dim">Select two unteamed wrestlers. Injury or an existing singles booking does not prevent formation, but may delay a tag match.</p><div class="tt-candidates well" role="group" aria-label="Choose two partners">'+rows+'</div><div class="row tt-selection-tools"><b data-tt-selection role="status" aria-live="polite">0 of 2 selected</b><button type="button" class="btn sm" data-tt-clear disabled>Clear selection</button></div><input type="hidden" name="first" value=""><input type="hidden" name="second" value=""><div data-tt-comparison>'+formationComparison(s,[])+'</div><label>Team name <span class="dim">(optional)</span><input name="teamName" maxlength="42" placeholder="Use the partners’ names"></label><button class="btn go" type="submit" disabled>Form tag team</button></form>';
 }
 function syncFormation(form,s,ids){
  form.elements.first.value=ids[0]||'';form.elements.second.value=ids[1]||'';
  for(const b of form.querySelectorAll('[data-tt-pick]')){
   const index=ids.indexOf(b.dataset.ttPick),on=index>=0;
   b.setAttribute('aria-pressed',String(on));b.disabled=ids.length===2&&!on;
   b.querySelector('.tt-pick-state').textContent=on?'Partner '+(index+1):'Select';
  }
  form.querySelector('[data-tt-selection]').textContent=ids.length+' of 2 selected';
  form.querySelector('[data-tt-clear]').disabled=!ids.length;
  form.querySelector('[data-tt-comparison]').innerHTML=formationComparison(s,ids);
  form.querySelector('[type="submit"]').disabled=ids.length!==2;
 }
 // One read-only dossier used by the team desk, offers and match planning.
 function scoutPanel(s,id,compareId=null,{compact=false}={}){
  const B=root.OfficeTagBookings,q=B?.scout(s,id),v=compareId&&B?.scout(s,compareId);if(!q)return '';
  const name=id=>root.OfficeTagCircuit?.worker(s,id)?.name||id;
  const value=x=>x==null?'Not recorded':esc(x);
  const rows=[['Recent form (latest first)','form'],['Results in sample','sample'],['Detailed bouts','detailed'],['Average stars','average'],['Evidence','confidence']];
  const metrics=[['Legal tags','tags'],['Hot tags','hotTags'],['Cutoffs made','cutoffsMade'],['Double-team moves','tandems'],['Partner saves','saves'],['Refused tags','refusals'],['Illegal interference','interference']];
  const tables='<div class="well"><table class="grid"><thead><tr><th scope="col">Recent evidence</th><th scope="col">'+esc(q.name)+'</th>'+(v?'<th scope="col">'+esc(v.name)+'</th>':'')+'</tr></thead><tbody>'+rows.map(([l,k])=>'<tr><th scope="row">'+esc(l)+'</th><td>'+value(q[k]|| (q[k]===0?0:null))+'</td>'+(v?'<td>'+value(v[k]|| (v[k]===0?0:null))+'</td>':'')+'</tr>').join('')+(q.detailed||v?.detailed?metrics.map(([l,k])=>'<tr><th scope="row">'+esc(l)+' / bout</th><td>'+value(q.rates[k])+'</td>'+(v?'<td>'+value(v.rates[k])+'</td>':'')+'</tr>').join(''):'')+'</tbody></table></div>';
  const findings=q.marks.length?'<ul class="notes">'+q.marks.map(m=>'<li data-scout-kind="'+esc(m.kind)+'">'+esc(m.text)+'</li>').join('')+'</ul>':'<p class="dim">No witnessed tactical pattern yet. Results alone cannot establish their tag rhythm or chemistry.</p>';
  const falls=q.detailed?'<h4>Recorded fall performers</h4><ul class="notes">'+Object.values(q.scored).map(x=>'<li>'+esc(x.name)+' · '+x.scored+' scored / '+x.took+' taken</li>').join('')+'</ul>':'';
  const recent=q.observations.length?'<details'+(compact?'':' open')+'><summary>Recent matches ('+q.sample+')</summary><ul class="notes">'+q.observations.map(o=>'<li>'+esc(period(o.week))+' · '+esc(o.result)+' v <button class="record-link" data-go="tagteams" data-id="'+esc(o.opponentId)+'">'+esc(o.opponent)+'</button> · '+esc(o.finish||'Unknown finish')+' · '+value(o.stars)+' stars'+(o.pair?'<small>Legal at bell: '+esc(name(o.pair.own))+' v '+esc(name(o.pair.opponent))+'</small>':'')+(o.contacts.length?'<small>Witnessed tags: '+esc(o.contacts.map(e=>name(e.from)+' → '+name(e.to)).join('; '))+'</small>':'')+(o.signature.length?'<small>Witnessed trademark: '+esc(o.signature.join(', '))+'</small>':'')+'<small>'+ (o.detail?'Detailed match evidence':'Public result only')+'</small></li>').join('')+'</ul></details>':'<p class="dim">No recent results available.</p>';
  return '<section class="tt-scout" data-tag-scout="'+esc(id)+'" aria-label="Tag scouting dossier"><h3 class="section-h">'+(v?'Opposition comparison':'Scouting dossier')+'</h3><p class="dim">Last eight available completed matches; tactical averages use detailed bouts only. AI circuit summaries do not establish individual moves or chemistry.</p>'+tables+findings+falls+(q.signatures.length?'<p><b>Witnessed trademarks:</b> '+esc(q.signatures.join(', '))+'</p>':'')+recent+'</section>';
 }
 function practicePanel(s,only=null){
  const teams=T.list(s).filter(t=>!only||t.id===only);
  if(!teams.length)return '<p class="dim">Form a team before arranging paired training.</p>';
  return '<section aria-label="Team practice"><h3 class="section-h">Team practice with Dennis</h3><p class="dim">One paired drill uses both weekly Dennis slots, alongside individual training. Benefits apply after completing the week, not immediately. No extra fee. Practice never counts as a witnessed match or establishes a trademark.</p>'+teams.map(t=>{
   const p=T.practiceStatus(s,t),last=p.last;
   return '<article class="well" data-team-practice="'+esc(t.id)+'">'+(only?'':'<h4>'+esc(t.name)+'</h4>')+'<p>'+p.members.map(w=>esc(w.name)+' · fatigue '+esc(w.fatigue)).join(' &amp; ')+'</p><p>'+esc(p.chosen?'Scheduled: '+T.DRILLS[p.chosen].name:'No paired drill scheduled')+'</p>'+(p.reasons.length?'<p class="bad">'+esc(p.reasons.join(' '))+'</p>':'')+
   Object.entries(T.DRILLS).map(([key,d])=>'<div class="row"><div><b>'+esc(d.name)+'</b><small class="dim"> '+esc(d.hint)+'</small></div><button class="btn sm" data-team-drill="'+key+'" data-team="'+esc(t.id)+'" '+(p.reasons.length||p.chosen===key?'disabled':'')+'>'+ (p.chosen===key?'Scheduled':'Schedule')+'</button></div>').join('')+(p.chosen?'<button class="btn sm" data-team-drill="none" data-team="'+esc(t.id)+'">Cancel paired session</button>':'')+
   (last?'<p class="dim">Last practice · '+period(last.week)+' · '+esc(last.name)+' · '+esc(last.status)+(last.reason?' — '+esc(last.reason):' · Chemistry +'+last.chemistry+' · Trust '+Object.values(last.trust||{}).map(n=>'+'+n).join(' / '))+'</p>':'')+'<p data-practice-message role="status"></p></article>';
  }).join('')+'</section>';
 }
 // Compact master/detail desk. Only the inspected team gets full management controls.
 function desk(s,face=()=> '',id=null){
  const teams=T.list(s),past=T.list(s,'player',true).filter(t=>t.status==='split'),rival=(s.tagTeams?.teams||[]).find(t=>t.id===id&&(t.owner!=='player'||t.status==='split')),selected=rival||teams.find(t=>t.id===id)||teams[0]||null;
  const C=root.OfficeTagCircuit,B=root.OfficeTagBookings;
  const free=s.roster.filter(w=>!T.teamOf(s,w.id));
  const formation=formationPanel(s,free,face);
  const champions=t=>(C?.PROMOTIONS||[]).filter(pid=>C.title(s,pid)?.holder===t.id);
  const rec=t=>t.record.wins+' W / '+(t.record.losses||0)+' L / '+(t.record.draws||0)+' D';
  const status=t=>t.grievance?.status==='crisis'?'<span class="bad">Crisis</span>':t.status==='paused'?'<span class="dim">On hold</span>':t.grievance?.status==='open'?'<span class="tag hot">Grievance</span>':'<span class="good">Together</span>';
  const next=t=>{
   const dates=(s.tagBookings?.fixtures||[]).filter(c=>c.a===t.id&&c.status==='signed').sort((a,b)=>a.week-b.week);
   return root.OfficeTagAfter?.waiting(s)?.some(c=>c.a===t.id)?'After the bell':dates.length?'Signed '+period(dates[0].week):(B?.offers(s,t.id)||[]).length?'Offer available':'No booking';
  };
  const summary=t=>'<b>'+esc(t.name)+'</b><small>'+t.members.map(id=>esc(person(s,id).short||person(s,id).name)).join(' &amp; ')+'</small>'+champions(t).map(pid=>'<small class="tt-circuit-title">'+esc(C.belt(pid).short)+'</small>').join('');
  const rows=teams.map(t=>'<tr class="pick" data-selected="'+(selected?.id===t.id)+'"><td class="wrap"><button class="row-pick" data-go="tagteams" data-id="'+esc(t.id)+'" aria-pressed="'+(selected?.id===t.id)+'">'+summary(t)+'</button></td><td class="n">'+T.rel(t).chemistry+'</td><td class="wrap">'+esc(rec(t))+'</td><td class="wrap">'+status(t)+'<small>'+esc(next(t))+'</small></td></tr>').join('');
  const table=teams.length?'<div class="well"><table class="grid tt-team-list"><thead><tr><th>Team / partners</th><th class="n">Chem.</th><th>Record</th><th>Status / dates</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="empty">No teams formed yet. Choose two wrestlers below.</div>';
  const cards=teams.map(t=>'<button class="phone-card" data-go="tagteams" data-id="'+esc(t.id)+'"><span>'+summary(t)+'</span><span class="phone-card-line"><span>Chemistry '+T.rel(t).chemistry+' · '+esc(rec(t))+'</span>'+status(t)+'</span><small>'+esc(next(t))+'</small></button>').join('');
  const history=past.length?'<details class="tt-past"><summary>Past partnerships ('+past.length+')</summary><div class="well"><table class="grid"><thead><tr><th>Team</th><th>Record</th><th>Reason</th></tr></thead><tbody>'+past.map(t=>'<tr><td class="wrap"><b>'+esc(t.name)+'</b><small>'+t.members.map(id=>esc(person(s,id).name)).join(' &amp; ')+'</small></td><td class="wrap">'+esc(rec(t))+'</td><td class="wrap">'+esc(t.reason||'Partnership ended')+'</td></tr>').join('')+'</tbody></table></div></details>':'';
  const feedback=suffix=>'<p id="tagteam-feedback'+suffix+'" data-team-feedback class="tt-feedback" role="status" aria-live="polite"></p><p id="tagteam-error'+suffix+'" data-team-error role="alert" hidden></p>';
  const left=feedback('')+(cards?'<div class="phone-table">'+table+'</div><div class="phone-only"><div class="phone-card-list">'+cards+'</div></div>':table)+
   '<details class="tt-formation"'+(!teams.length?' open':'')+'><summary><b>Form a team</b> · '+free.length+' available</summary><div>'+formation+'<p class="tt-read">Both wrestlers keep their individual contracts and can still take singles bookings.</p></div></details>'+history+
   '<details class="tt-rival-fold"><summary>Rival teams and tag circuit</summary>'+(root.OfficeTagCircuitUI?.rivals(s,face)||'')+'</details>';
  let right=feedback('-detail')+'<div class="empty">Select a team to review its partnership and bookings.</div>';
  if(rival){
   const t=rival,owner=s.territory.teams.find(x=>x.id===t.owner),availability=B?.teamAvailability(s,t.id);
   const members=t.members.map(id=>C.worker(s,id)||person(s,id));
   const link=w=>root.OfficeUI?.promoPresentation?.recordLink('w',w.id,w.name)||esc(w.name);
   right=feedback('-detail')+'<article class="tt-team tt-inspector" data-rival-team-inspector="'+esc(t.id)+'"><div class="tt-team-head"><h3>'+esc(t.name)+'</h3><span class="dim">'+(t.status==='split'?'Former partnership':'Rival team')+' · Read only</span></div>'+
    '<p>Stable: '+esc(owner?.name||t.owner)+'</p><div class="tt-partners well">'+members.map(w=>'<div>'+face('wrestler',w.id,w.name,'portrait')+'<span>'+link(w)+'<small>'+esc(w.style||'')+'</small></span></div>').join('')+'</div>'+
    '<dl class="kv"><dt>Record</dt><dd>'+esc(rec(t))+' · '+t.record.matches+' matches</dd><dt>Status</dt><dd>'+esc(t.status==='active'?'Together':t.status==='paused'?'On hold':'Partnership ended')+'</dd>'+'</dl>'+
    '<h3 class="section-h">Availability this week</h3><p data-rival-ready class="'+(availability?.ready?'good':'bad')+'">'+(availability?.ready?'Both partners available':'Team unavailable')+'</p><ul class="cons">'+(availability?.members||[]).map(w=>'<li>'+esc(w.name)+' · '+esc(w.reasons.join('; ')||'Available')+'</li>').join('')+'</ul><p class="dim">Availability is a current-week snapshot, not a promise of a future booking.</p>'+
    scoutPanel(s,t.id,teams[0]?.id)+'<h3 class="section-h">Tag circuit</h3>'+C.PROMOTIONS.map(pid=>'<button class="btn sm" data-go="tagpyramid" data-id="'+esc(pid)+'">'+esc(root.OfficeData.PROMOS.find(p=>p.id===pid)?.name||pid)+(C.title(s,pid)?.holder===t.id?' · Champions':'')+'</button>').join(' ')+'</article>';
  }else if(selected){
   const t=selected,members=t.members.map(id=>person(s,id)),identity=B?.profile(s,t.id)?.tactics;
   const belts=champions(t).map(pid=>{const b=C.belt(pid),h=C.title(s,pid);return '<button class="belt-row mine" data-go="tagpyramid" data-id="'+esc(pid)+'"><img class="belt-img" src="'+esc(b.img)+'" alt=""><span><b>'+esc(b.name)+'</b><small>'+h.defences+' defences · Since '+period(h.since)+'</small></span></button>';}).join('');
   right=feedback('-detail')+'<article class="tt-team tt-inspector" data-team-inspector="'+esc(t.id)+'"><div class="tt-team-head"><h3>'+esc(t.name)+'</h3>'+status(t)+'</div>'+
    '<div class="tt-partners well">'+members.map(w=>'<div>'+face('wrestler',w.id,w.name,'portrait')+'<span><button class="row-pick" data-openw="'+esc(w.id)+'"><b>'+esc(w.name)+'</b></button><small>'+esc(w.style||'')+(w.injury?' · Injured':'')+'</small></span></div>').join('')+'</div>'+
    '<dl class="kv"><dt>Formed</dt><dd>'+period(t.formedAt)+'</dd><dt>Record</dt><dd>'+esc(rec(t))+' · '+t.record.matches+' matches</dd>'+(identity?'<dt>Team identity</dt><dd>'+esc(identity.name)+'</dd><dt>Preferred rhythm</dt><dd>'+esc(({quick:'Quick tags',normal:'Normal',long:'Long stints'})[identity.rhythm]||identity.rhythm)+'</dd><dt>Trademark</dt><dd>'+esc(identity.signature?identity.signature.move.replace(/^a /,'')+' ('+identity.signature.bouts+' bouts)':'Not established')+'</dd>':'')+'</dl>'+
    (belts?'<h3 class="section-h">Championships</h3><div class="belt-list">'+belts+'</div>':'')+
    '<h3 class="section-h">Partnership</h3>'+partnership(s,t,members)+practicePanel(s,t.id)+
    scoutPanel(s,t.id)+(root.OfficeTagMatchUI?.bookingPanel(s,t.id)||'')+
    '<h3 class="section-h">Manage partnership</h3><form data-tt-form="rename" data-team="'+esc(t.id)+'" class="tt-rename"><label>Team name<input name="teamName" value="'+esc(t.name)+'" maxlength="42" required></label><button class="btn" type="submit">Rename</button></form>'+
    '<div class="tt-actions"><button type="button" class="btn" data-tt-action="'+(t.status==='paused'?'resume':'pause')+'" data-team="'+esc(t.id)+'">'+(t.status==='paused'?'Resume partnership':'Put on hold')+'</button><button type="button" class="btn red" data-tt-action="split" data-team="'+esc(t.id)+'">Split team</button></div>'+
    '<details><summary>Partnership history</summary><ul class="tt-history">'+t.history.slice().reverse().map(h=>'<li><span>'+period(h.at)+'</span> '+esc(h.text)+'</li>').join('')+'</ul></details></article>';
  }
  return {left,right,selected:selected?.id||null,count:teams.length};
 }
 function view(s,face=()=> '',id=null){const v=desk(s,face,id);return v.left+v.right;}
 function complete(result,message,id=null){
  if(result.error){for(const error of document.querySelectorAll('[data-team-error]')){error.hidden=false;error.textContent=result.error;}return;}
  const saved=root.OfficeGame.save(),team=result.team||T.get(root.OfficeGame.S,id);
  root.OfficeUI.go('tagteams',team&&team.status!=='split'?team.id:null);
  for(const out of document.querySelectorAll('[data-team-feedback]'))out.textContent=saved?message:'Team updated for this session. The career could not be saved; use Settings & saves to export it.';
 }
 // A wrestler's tag history for their profile: the team they are in now (with the
 // partnership's chemistry and trust), the belts they have held, and past partnerships.
 function profile(s,id){
  if(!s?.tagTeams)return '';
  const teams=s.tagTeams.teams.filter(t=>t.members.includes(id));if(!teams.length)return '';
  const now=teams.find(t=>t.status==='active'||t.status==='paused'),past=teams.filter(t=>t!==now);
  const partner=t=>person(s,t.members.find(m=>m!==id));
  const record=w=>root.OfficeUI?.promoPresentation?.recordLink('w',w.id,w.name)||esc(w.name);
  const label=t=>t.status!=='split'?'<button class="record-link" data-go="tagteams" data-id="'+esc(t.id)+'">'+esc(t.name)+'</button>':esc(t.name);
  const held=now?(root.OfficeTagCircuit?.PROMOTIONS||[]).filter(pid=>root.OfficeTagCircuit.title(s,pid)?.holder===now.id):[];
  const belts=(s.tagCircuit?.titleLog||[]).filter(h=>h.to&&h.members?.includes(id));
  const R=now&&T.rel?.(now);
  return '<h3 class="section-h">Tag teams</h3>'+
   (now?'<p><b>'+label(now)+'</b> with '+record(partner(now))+(now.status==='paused'?' (on hold)':'')+' · '+now.record.wins+' W / '+(now.record.losses||0)+' L'+
    (R?'<br><small class="dim">Chemistry '+R.chemistry+' · trust in '+esc(partner(now).short||partner(now).name)+' '+R.trust[id]+' · commitment '+R.commitment[id]+'</small>':'')+'</p>':'<p class="dim">Not in a tag team at the moment.</p>')+
   (held.length?'<p><b>Current tag championships:</b> '+held.map(pid=>'<button class="record-link" data-go="tagpyramid" data-id="'+esc(pid)+'">'+esc(root.OfficeTagCircuit.belt(pid).name)+'</button>').join(' · ')+'</p>':'')+
   (belts.length?'<p>Tag championship history: '+belts.map(h=>esc(root.OfficeTagCircuit?.belt(h.pid)?.name||h.pid)+' ('+period(h.week)+')').join(', ')+'</p>':'')+
   (past.length?'<p class="dim">Past partnerships: '+past.map(t=>esc(t.name)+' with '+record(partner(t))+' ('+t.record.wins+' W / '+(t.record.losses||0)+' L'+(t.reason?'; '+esc(t.reason.replace(/\.$/,'')):'')+')').join(' · ')+'</p>':'');
 }
 root.OfficeTagTeamsUI={view,desk,profile,formationComparison,scoutPanel,practicePanel};
 if(typeof document==='undefined')return;
 document.addEventListener('click',e=>{const b=e.target.closest('button[data-team-drill]');if(!b||b.disabled)return;const s=root.OfficeGame.S;if(!s)return;const result=T.setPractice(s,b.dataset.team,b.dataset.teamDrill),host=b.closest('[data-team-practice]');if(result.error){host.querySelector('[data-practice-message]').textContent=result.error;return;}const saved=root.OfficeGame.save();root.OfficeUI?.refreshTraining?.();if(host.isConnected){const section=host.closest('section');const temp=document.createElement('div');temp.innerHTML=practicePanel(s,section.querySelectorAll('[data-team-practice]').length===1?b.dataset.team:null);section.replaceWith(temp.firstElementChild);}const out=document.querySelector('[data-team-practice="'+b.dataset.team+'"] [data-practice-message]');if(out)out.textContent=saved?'Training updated.':'Save failed — export the career.';});
 document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-tt-pick],button[data-tt-clear]');if(!b||b.disabled)return;
  const form=b.closest('form[data-tt-form="create"]'),s=root.OfficeGame.S;if(!form||!s)return;
  const ids=[form.elements.first.value,form.elements.second.value].filter(Boolean);
  if(b.hasAttribute('data-tt-clear')){syncFormation(form,s,[]);return;}
  const id=b.dataset.ttPick,index=ids.indexOf(id);
  if(index>=0)ids.splice(index,1);else if(ids.length<2)ids.push(id);
  syncFormation(form,s,ids);
 });
 document.addEventListener('submit',e=>{
  const form=e.target.closest('form[data-tt-form]');if(!form||!form.closest('#view'))return;
  e.preventDefault();
  const s=root.OfficeGame.S;if(!s)return;
  const f=form.elements,result=form.dataset.ttForm==='create'?
   T.create(s,f.first.value,f.second.value,f.teamName.value):T.rename(s,form.dataset.team,f.teamName.value);
  // A new partnership gets a first look from the tag promoters, as a team would on
  // arrival; later offers come in the normal weekly round.
  if(form.dataset.ttForm==='create'&&result?.team)root.OfficeTagBookings?.makeOffers(s,root.OfficeGame.rand,{only:result.team.id});
  complete(result,form.dataset.ttForm==='create'?'Partnership formed.':'Team name updated.',form.dataset.team);
 });
 document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-tt-grievance]');if(!b||b.disabled)return;
  const s=root.OfficeGame.S;if(!s)return;e.preventDefault();
  const r=root.OfficeTagGrievances?.address(s,b.dataset.team,b.dataset.ttGrievance);
  if(r)complete(r,r.text||'',b.dataset.team);
 });
 document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-tt-action]');if(!b||b.disabled)return;
  const action=b.dataset.ttAction,s=root.OfficeGame.S;if(!s)return;e.preventDefault();
  const modal=document.getElementById('modal');
  if(action==='close'){modal.close();return;}
  const t=T.get(s,b.dataset.team);if(!t||t.owner!=='player')return;
  if(action==='split'){
   modal.classList.remove('negotiation-dialog');delete modal.dataset.talkoid;
   modal.innerHTML='<header class="tbar"><h2 id="office-dialog-title">Split '+esc(t.name)+'?</h2></header><div class="dlg"><p>Both wrestlers remain in your stable. Their partnership ends and both can form new teams. The team’s history is kept.</p></div><div class="foot"><button class="btn" data-tt-action="close">Keep together</button><button class="btn red" data-tt-action="confirm-split" data-team="'+esc(t.id)+'">Split team</button></div>';
   if(!modal.open)modal.showModal();return;
  }
  const method={pause:T.pause,resume:T.resume,'confirm-split':T.split}[action];if(!method)return;
  const result=method(s,t.id);if(action==='confirm-split')modal.close();
  complete(result,action==='pause'?'Partnership put on hold.':action==='resume'?'Partnership resumed.':'Partnership ended. History retained.',t.id);
 });
})(typeof window!=='undefined'?window:globalThis);
