/* Promotion-specific tag pyramids, title holders, real circuit cards and results. */
(function(root){'use strict';
 // Off unless a build opts in (window.OfficeFeatures.tagTeams). Every career hook
 // reaches these modules through optional calls, so an unregistered module is inert.
 if(!root.OfficeFeatures?.tagTeams)return;
 const C=root.OfficeTagCircuit,D=root.OfficeData;
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const period=n=>'S'+(Math.floor((n-1)/16)+1)+' W'+(((n-1)%16)+1);
 const members=(s,ids)=>ids.map(id=>C.worker(s,id)?.name||id).join(' & ');
 const records=(s,ids)=>(ids||[]).map(id=>root.OfficeUI?.promoPresentation?.recordLink('w',id,C.worker(s,id)?.name||id)||esc(C.worker(s,id)?.name||id)).join(' &amp; ');
 const teamName=t=>t.owned?'<button class="row-pick" data-go="tagteams" data-id="'+esc(t.id)+'">'+esc(t.name)+'</button>':esc(t.name);
 const link=(pid,label)=>'<button class="btn sm" data-go="tagpyramid" data-id="'+esc(pid)+'">'+esc(label)+'</button>';
 function stableTeams(s,id){
  const teams=(s.tagTeams?.teams||[]).filter(t=>t.owner===id&&t.status!=='split');
  return teams.length?'<p class="tt-read"><b>Tag teams:</b> '+teams.map(t=>esc(t.name)+' ('+records(s,t.members)+')').join('; ')+'</p>':'';
 }
 function rivals(s,face){
  const rows=(s.tagTeams?.teams||[]).filter(t=>t.owner!=='player'&&t.status!=='split');
  return '<section class="tt-circuit-teams"><h2>On the tag circuit</h2><p>Dockside and Pulse Underground run open tag divisions. '+link('dock','Dockside tag pyramid')+' '+link('pulse','Pulse tag pyramid')+'</p>'+
   '<div class="well"><table class="grid"><thead><tr><th>Team</th><th>Stable</th><th>Partners</th><th>Record</th></tr></thead><tbody>'+rows.map(t=>{
    const stable=s.territory.teams.find(x=>x.id===t.owner),titles=C.PROMOTIONS.filter(pid=>C.title(s,pid)?.holder===t.id);
    return '<tr><td class="wrap"><b>'+esc(t.name)+'</b>'+titles.map(pid=>'<small class="tt-circuit-title">'+esc(C.belt(pid).short)+' holders</small>').join('')+'</td><td class="wrap">'+esc(stable?.name||t.owner)+'</td><td class="wrap">'+records(s,t.members)+(t.status==='paused'?' · On hold':'')+'</td><td class="n">'+(t.record.wins||0)+' W · '+(t.record.losses||0)+' L</td></tr>';
   }).join('')+'</tbody></table></div><p class="tt-read">Rival managers form partnerships from their own rosters. Their tag matches are simulated as the circuit advances.</p></section>';
 }
 function bookingSheet(s,pid){
  if(!C.enabled(pid))return '';
  const week=(s.season-1)*16+s.week+1;
  const matches=[...(s.tagBookings?.fixtures||[]).filter(c=>c.status==='signed'&&c.week===week&&c.pid===pid),...C.forecast(s).filter(m=>m.pid===pid)];
  return '<section class="tt-booking-sheet"><h3 class="section-h">Tag card · '+period((s.season-1)*16+s.week+1)+'</h3>'+
   (matches.length?'<ul class="cons">'+matches.map(m=>'<li><b>'+esc(m.aName)+'</b> v <b>'+esc(m.bName)+'</b><small>'+records(s,m.aMembers)+' v '+records(s,m.bMembers)+'</small><small>'+m.minutes+' minutes'+(m.title?' · Tag Team Championship':' · Open tag division')+'</small></li>').join('')+'</ul>':'<p>No tag bout is booked: the available teams have injuries, singles commitments or existing programme dates.</p>')+'</section>';
 }
 // A launch tournament: the four seeds, the semi-finals and the final.
 function bracket(s,pid){
  const tn=s.tagCircuit?.tournaments?.[pid];if(!tn||tn.status==='pending'&&!tn.seeds)return C.LAUNCH?.has(pid)&&!C.title(s,pid)?'<p class="tt-read">The first champions will be crowned in a four-team tournament once four teams are ready.</p>':'';
  const name=id=>esc(s.tagTeams.teams.find(t=>t.id===id)?.name||'To be decided'),win=(id,w)=>w===id?' <b class="tag">Through</b>':'';
  const how=(round,slot)=>tn.log?.find(l=>l.round===round&&(round==='final'||l.slot===slot))?.how;
  const semis=(tn.semis||[]).map((p,i)=>'<li>'+name(p[0])+win(p[0],tn.winners?.[i])+' v '+name(p[1])+win(p[1],tn.winners?.[i])+(how('semis',i)==='walkover'?' <small>(walkover)</small>':'')+'</li>').join('');
  const fin=tn.final?'<li>'+name(tn.final[0])+win(tn.final[0],tn.champion)+' v '+name(tn.final[1])+win(tn.final[1],tn.champion)+(how('final')==='walkover'?' <small>(walkover)</small>':'')+'</li>':'<li class="dim">Winners of the semi-finals</li>';
  return '<section class="well tt-bracket"><h3>'+(tn.status==='done'?'Launch tournament':'Launch tournament · '+(tn.status==='semis'?'semi-finals':'final')+' '+period(tn.week))+'</h3>'+
   '<h4>Semi-finals</h4><ul class="cons">'+semis+'</ul><h4>Final</h4><ul class="cons">'+fin+'</ul>'+(tn.status==='done'?'<p class="tt-read">'+name(tn.champion)+' became the first champions.</p>':'')+'</section>';
 }
 function pyramid(s,pid,face){
  pid=C.enabled(pid)?pid:C.PROMOTIONS[0];
  const p=D.PROMOS.find(x=>x.id===pid),rows=C.rank(s,pid),held=C.title(s,pid),champ=rows.find(t=>t.id===held?.holder),belt=C.belt(pid);
  const tabs='<div class="row" role="group" aria-label="Tag promotion">'+D.PROMOS.map(p=>'<button class="btn sm '+(pid===p.id?'go':'')+'" data-go="'+(C.enabled(p.id)?'tagpyramid':'pyramid')+'" data-id="'+esc(C.enabled(p.id)?p.id:p.id+':men')+'" aria-pressed="'+(pid===p.id)+'">'+esc(p.name)+'</button>').join('')+'</div>'+
   '<div class="row tt-division-tabs" role="group" aria-label="Division">'+D.DIVISION_ORDER.map(div=>'<button class="btn sm" data-go="pyramid" data-id="'+pid+':'+div+'">'+esc(D.DIVISIONS[div].name)+' division</button>').join('')+'<button class="btn sm go" aria-pressed="true">Open tag division</button></div>';
  const hero='<div class="belt-hero well"><img class="belt-img" src="'+belt.img+'" alt="'+esc(belt.name)+' belt"><div><small class="dim">'+esc(belt.name)+'</small><b>'+(champ?teamName(champ):'Vacant')+'</b>'+(champ?'<small>'+records(s,champ.members)+'</small><small>'+held.defences+' defences · Since '+period(held.since)+'</small>':'<small>Awaiting an eligible team.</small>')+'</div></div>';
  const entry=t=>'<span class="pent '+(t.owned?'mine':'')+' '+(t.champion?'champ':'')+'"><b>'+teamName(t)+(t.champion?' <span class="tag">Champions</span>':'')+'</b><small>'+records(s,t.members)+'</small><small>'+esc(t.owned?'Your stable':t.stable)+' · '+Math.round(t.score)+' pts · '+t.wins+' W / '+t.losses+' L'+(t.status==='paused'?' · On hold':'')+'</small></span>';
  const tiers=D.SLOT_ORDER.slice().reverse().map(slot=>'<div class="tier '+(slot==='main'?'apex':'')+'" data-card-tier="'+slot+'"><strong>'+esc(D.SLOTS[slot].name)+'</strong><div class="entries">'+(rows.filter(t=>t.slot===slot).map(entry).join('')||'<span class="dim">Vacant</span>')+'</div></div>').join('');
  const results=(s.tagCircuit?.results||[]).filter(m=>m.pid===pid).slice(0,8);
  const resultList=results.length?'<ul class="cons">'+results.map(m=>'<li><b>'+esc(m.aName)+' v '+esc(m.bName)+'</b><small>'+period(m.week)+' · '+(m.winner?esc(m.winner===m.a?m.aName:m.bName)+' won by '+esc(m.finish):'No decision')+' · '+m.stars+' stars'+(m.titleChanged?' · New champions':m.title?' · Title defence':'')+'</small></li>').join('')+'</ul>':'<p>Tag results appear after the circuit advances.</p>';
  const history=(s.tagCircuit?.titleLog||[]).filter(h=>h.pid===pid).slice(0,8);
  const lineage='<details class="tt-title-history"><summary>Championship history</summary><ul class="cons">'+history.map(h=>'<li>'+period(h.week)+' · '+(h.to?'<b>'+esc(h.name)+'</b><small>'+records(s,h.members)+'</small>':'Vacant')+' · '+esc(h.how)+'</li>').join('')+'</ul></details>';
  const future='<details class="tt-belt-designs"><summary>Tag championship belt designs</summary><div class="tt-belt-gallery">'+D.PROMOS.map(p=>'<figure><img loading="lazy" src="'+C.belt(p.id).img+'" alt="'+esc(C.belt(p.id).name)+' belt"><figcaption>'+esc(p.name)+(C.enabled(p.id)?' · Active division':' · Not running tags yet')+'</figcaption></figure>').join('')+'</div></details>';
  return {name:p.name,left:tabs+hero+'<div class="well tiers">'+tiers+'</div>'+bracket(s,pid)+'<p class="tt-read">Each promotion keeps its own tag standings. Results here move a team through the pyramid; singles rankings stay separate. Accept player tag bookings from Offers or the Tag teams screen.</p>',right:bookingSheet(s,pid)+'<h3 class="section-h">Recent tag results</h3>'+resultList+lineage+future};
 }
 root.OfficeTagCircuitUI={rivals,pyramid,bookingSheet,stableTeams};
})(typeof window!=='undefined'?window:globalThis);
