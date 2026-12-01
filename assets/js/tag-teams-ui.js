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
 function view(s,face=()=> ''){
  const teams=T.list(s),past=T.list(s,'player',true).filter(t=>t.status==='split');
  const free=s.roster.filter(w=>!T.teamOf(s,w.id));
  const options='<option value="">Choose a wrestler</option>'+free.map(w=>'<option value="'+esc(w.id)+'">'+esc(w.name)+(w.injury?' — injured':'')+'</option>').join('');
  const formation=free.length>=2?'<form data-tt-form="create" class="tt-form"><div class="tt-picks"><label>First partner<select name="first" required>'+options+'</select></label><label>Second partner<select name="second" required>'+options+'</select></label></div><label>Team name <span class="dim">(optional)</span><input name="teamName" maxlength="42" placeholder="Use the partners’ names"></label><button class="btn go" type="submit">Form tag team</button></form>':
   '<p>'+(!s.roster.length?'Sign two wrestlers to form your first team.':free.length===1?'One wrestler is available. Sign another partner or end an existing partnership.':'Your wrestlers already belong to teams.')+'</p><button class="btn" data-go="scouting">Free agents</button>';
  const panel=t=>{
   const members=t.members.map(id=>person(s,id));
   return '<article class="tt-team"><div class="tt-team-head"><h3>'+esc(t.name)+'</h3><span>'+ (t.status==='paused'?'On hold':'Together')+'</span></div>'+
    '<div class="tt-partners">'+members.map(w=>'<div>'+face('wrestler',w.id,w.name,'portrait')+'<span><b>'+esc(w.name)+'</b><small>'+esc(w.style||'')+(w.injury?' · Injured':'')+'</small></span></div>').join('')+'</div>'+
    '<p class="tt-read">Formed '+period(t.formedAt)+'. '+(t.record.matches?t.record.matches+' tag '+(t.record.matches===1?'match':'matches')+' · '+t.record.wins+' W / '+(t.record.losses||0)+' L / '+(t.record.draws||0)+' D.':'Teamwork untested. No tag matches recorded.')+'</p>'+
    partnership(s,t,members)+
    (root.OfficeTagMatchUI?.bookingPanel(s,t.id)||'')+
    '<form data-tt-form="rename" data-team="'+esc(t.id)+'" class="tt-rename"><label>Team name<input name="teamName" value="'+esc(t.name)+'" maxlength="42" required></label><button class="btn" type="submit">Rename</button></form>'+
    '<div class="tt-actions"><button type="button" class="btn" data-tt-action="'+(t.status==='paused'?'resume':'pause')+'" data-team="'+esc(t.id)+'">'+(t.status==='paused'?'Resume partnership':'Put on hold')+'</button><button type="button" class="btn red" data-tt-action="split" data-team="'+esc(t.id)+'">Split team</button></div>'+
    '<details><summary>Partnership history</summary><ul class="tt-history">'+t.history.slice().reverse().map(h=>'<li><span>'+period(h.at)+'</span> '+esc(h.text)+'</li>').join('')+'</ul></details></article>';
  };
  return '<div class="tt-intro"><p>Build a partnership from any two unteamed wrestlers in your stable. Both keep their individual contracts and can still take singles bookings.</p><p class="tt-preview-note">Preview: rival tag bookings, promotion ladders and championships are running. Accept a tag booking for next week, then play it from this screen or Continue. Partner saves, double-teams and apron cheap shots are in; team chemistry and team training are still in development.</p></div>'+
   '<p id="tagteam-feedback" class="tt-feedback" role="status" aria-live="polite"></p><p id="tagteam-error" role="alert" hidden></p>'+
   '<div class="tt-layout"><section aria-labelledby="tt-your-teams"><h2 id="tt-your-teams">Your teams</h2><div class="tt-teams">'+(teams.length?teams.map(panel).join(''):'<p>No teams formed yet.</p>')+'</div></section>'+
   '<section class="tt-create" aria-labelledby="tt-form-title"><h2 id="tt-form-title">Form a team</h2>'+formation+'<p class="tt-read">Putting a team on hold keeps both members registered. Splitting frees them to choose new partners and preserves the old team’s history.</p></section></div>'+
   (past.length?'<details class="tt-past"><summary>Past partnerships ('+past.length+')</summary>'+past.map(t=>'<article><h3>'+esc(t.name)+'</h3><p>'+t.members.map(id=>esc(person(s,id).name)).join(' &amp; ')+' · '+esc(t.reason)+'</p></article>').join('')+'</details>':'')+(root.OfficeTagCircuitUI?.rivals(s,face)||'');
 }
 function complete(result,message){
  const error=document.getElementById('tagteam-error');
  if(result.error){if(error){error.hidden=false;error.textContent=result.error;}return;}
  const saved=root.OfficeGame.save();root.OfficeUI.go('tagteams');
  const out=document.getElementById('tagteam-feedback');
  if(out)out.textContent=saved?message:'Team updated for this session. The career could not be saved; use Settings & saves to export it.';
 }
 // A wrestler's tag history for their profile: the team they are in now (with the
 // partnership's chemistry and trust), the belts they have held, and past partnerships.
 function profile(s,id){
  if(!s?.tagTeams)return '';
  const teams=s.tagTeams.teams.filter(t=>t.members.includes(id));if(!teams.length)return '';
  const now=teams.find(t=>t.status==='active'||t.status==='paused'),past=teams.filter(t=>t!==now);
  const partner=t=>person(s,t.members.find(m=>m!==id));
  const belts=(s.tagCircuit?.titleLog||[]).filter(h=>h.to&&h.members?.includes(id));
  const R=now&&T.rel?.(now);
  return '<h3 class="section-h">Tag teams</h3>'+
   (now?'<p><b>'+esc(now.name)+'</b> with '+esc(partner(now).name)+(now.status==='paused'?' (on hold)':'')+' · '+now.record.wins+' W / '+(now.record.losses||0)+' L'+
    (R?'<br><small class="dim">Chemistry '+R.chemistry+' · trust in '+esc(partner(now).short||partner(now).name)+' '+R.trust[id]+' · commitment '+R.commitment[id]+'</small>':'')+'</p>':'<p class="dim">Not in a tag team at the moment.</p>')+
   (belts.length?'<p>Tag champions: '+belts.map(h=>esc(root.OfficeTagCircuit?.belt(h.pid)?.name||h.pid)+' ('+period(h.week)+')').join(', ')+'</p>':'')+
   (past.length?'<p class="dim">Past partnerships: '+past.map(t=>esc(t.name)+' with '+esc(partner(t).name)+' ('+t.record.wins+' W / '+(t.record.losses||0)+' L'+(t.reason?'; '+esc(t.reason.replace(/\.$/,'')):'')+')').join(' · ')+'</p>':'');
 }
 root.OfficeTagTeamsUI={view,profile};
 if(typeof document==='undefined')return;
 document.addEventListener('submit',e=>{
  const form=e.target.closest('form[data-tt-form]');if(!form||!form.closest('#view'))return;
  e.preventDefault();
  const s=root.OfficeGame.S;if(!s)return;
  const f=form.elements,result=form.dataset.ttForm==='create'?
   T.create(s,f.first.value,f.second.value,f.teamName.value):T.rename(s,form.dataset.team,f.teamName.value);
  // A new partnership gets a first look from the tag promoters, as a team would on
  // arrival; later offers come in the normal weekly round.
  if(form.dataset.ttForm==='create'&&result?.team)root.OfficeTagBookings?.makeOffers(s,root.OfficeGame.rand,{only:result.team.id});
  complete(result,form.dataset.ttForm==='create'?'Partnership formed.':'Team name updated.');
 });
 document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-tt-grievance]');if(!b||b.disabled)return;
  const s=root.OfficeGame.S;if(!s)return;e.preventDefault();
  const r=root.OfficeTagGrievances?.address(s,b.dataset.team,b.dataset.ttGrievance);
  if(r)complete(r,r.text||'');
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
  complete(result,action==='pause'?'Partnership put on hold.':action==='resume'?'Partnership resumed.':'Partnership ended. History retained.');
 });
})(typeof window!=='undefined'?window:globalThis);
