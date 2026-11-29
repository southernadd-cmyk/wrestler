/* Loaded only by the tagteams branch's entry points. */
window.OfficePreviewNamespace='tagteams';
window.OfficeFeatures=Object.assign(window.OfficeFeatures||{},{tagTeams:true});
window.addEventListener('DOMContentLoaded',()=>{
 document.title='The Office — Tag teams test build';
 const logo=document.querySelector('#app .logo');
 if(logo){const label=document.createElement('span');label.className='tt-build-label';label.textContent='TAG TEAMS · PLAYABLE PREVIEW';logo.append(label);}
 const strap=document.querySelector('.poster-strap');if(strap)strap.textContent='Tag teams test build · Playable matches';
});
