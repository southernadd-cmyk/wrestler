/* Team promos: the singles promo duel between the two teams' spokespeople, staged
   face to face with all four wrestlers in the ring. Each partner may interject in
   their own voice; nobody but the spokesperson makes a promise. */
(function(root){'use strict';
 // Off unless a build opts in (window.OfficeFeatures.tagTeams).
 if(!root.OfficeFeatures?.tagTeams)return;
 const G=root.OfficeGame,Mic=()=>root.OfficeMic,Dlg=()=>root.OfficePromoDialogue,Banks=()=>root.OfficePromoBanks;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const hash=x=>{let h=2166136261;for(const c of String(x)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967296;};
 const person=id=>G.W(id)||G.F(id)||root.OfficeTagCircuit?.worker(G.S,id)||null;
 // The duel's own fallback for a wrestler with no recorded microphone skill.
 const mic=w=>Number.isFinite(w?.mic)?w.mic:Math.round((w?.psych||50)*.55+(w?.heat||50)*.45);
 const bond=(a,b)=>G.S?.bonds?.pairs?.[[a,b].sort().join('|')]?.score||0;
 // The same guard the segments use: an interjection never makes a public promise.
 const PROMISE=/\b(?:I will win|I'll win|I’ll win|we will win|we'll win|we’ll win|I guarantee|we guarantee|I'm going to win|I’m going to win|we're going to win|we’re going to win)\b|\bclean (?:fall|finish|win)\b/i;
 const fixture=(s,id)=>(s.tagBookings?.fixtures||[]).find(c=>c.id===id&&c.status==='signed');
 // Who speaks: the team meeting's choice, otherwise the better talker on each side.
 function speakers(c){
  const best=ids=>ids.slice().sort((a,b)=>mic(person(b))-mic(person(a))||a.localeCompare(b))[0];
  const ours=c.aMembers.includes(c.plan?.speaker)?c.plan.speaker:best(c.aMembers),theirs=best(c.bMembers);
  return {ours,partner:c.aMembers.find(x=>x!==ours),theirs,theirPartner:c.bMembers.find(x=>x!==theirs)};
 }
 // The dialogue banks to load: all four wrestlers' voices.
 const bankIds=c=>c.participants.map(id=>{const w=person(id);return root.OfficePromoIdentity?.bankId?.(w)||id;});
 const brief=w=>({id:w.id,name:w.name,short:w.short,mic:mic(w),ego:w.ego||50});
 function begin(s,id,{banks=[],format="faceoff",answerer=null}={}){
  const c=fixture(s,id);if(!c)throw Error('That tag match is no longer signed.');
  const sp=speakers(c);
  if(format==='interview'&&answerer===sp.partner)[sp.ours,sp.partner]=[sp.partner,sp.ours];
  if(format==='ambush'){
   sp.ours=c.plan?.starter||c.aMembers[0];sp.partner=c.aMembers.find(id=>id!==sp.ours);
   sp.theirs=root.OfficeTagBookings.planFor(s,c.id).rival.starter;sp.theirPartner=c.bMembers.find(id=>id!==sp.theirs);
  }
  const w=person(sp.ours),f=person(sp.theirs),p=G.P(c.pid);
  // A singles-shaped contract for the duel, named for its staging.
  const contract={id:c.id+':promo',pid:c.pid,wid:w.id,rid:f.id,finish:c.finish,slot:c.slot,eventAbs:c.week,
   blowoff:c.tag==='Blow-off',title:c.title?{pid:c.pid,div:'tags'}:null,feudHeat:G.feud(c.a,c.b)?.heat||0,promoFormat:format};
  const standalone=['solo','vignette','ambush'].includes(format);
  const st=format==='signing'?root.OfficeSigning.begin(contract,w,f,p):standalone?root.OfficeSegments.begin(format,contract,w,f,p,{banks}):Mic().begin(contract,w,f,G.feud(w.id,f.id)||null,null,p,{directed:true,formats:true,dialogue:true,authored:true,banks,
   composition:true,semantic:true,fuzzy:true,fuzzyEmotion:true,fuzzyPacing:true,fuzzyAudience:true,fuzzyBalance:true});
  st.team={format,teamId:c.a,rivalId:c.b,fixture:c.id,teams:{w:c.aName,f:c.bName},speaker:brief(w),wp:brief(person(sp.partner)),fp:brief(person(sp.theirPartner)),
   theirSpeaker:brief(f),chosen:format==='interview'?null:c.plan?.speaker||null,interjections:[],swing:0,used:[]};
  return st;
 }
 // Plain speech in the partner's own words when their bank has nothing for the moment.
 const BACKS={
  wp:['Everything {S} just said, I’m standing right next to.','You heard my partner. That goes for both of us.','{O}, you’re going to hear it twice.'],
  fp:['My partner speaks for both of us.','Nothing changes. You still have to get through two of us.','Say what you like. There are two of us in that ring.']
 };
 const OVER={
  wp:['{S}, you keep telling them how you see it. I have to stand on that apron and watch for the tag.','I want {O} looking at me when the bell goes. That goes for the partner hiding behind them, too.','Leave my end of the ring to me, {S}. I know who I’m watching.'],
  fp:['{S} can talk about the opening bell. I’m interested in who’s still standing at the end.','You can keep your eyes on {S}. See what that costs you when I tag in.','{S}, let them talk. They’ll have to come within reach soon enough.']
 };
 const fill=(t,st,side)=>{const s=side==='wp'?st.team.speaker:st.team.theirSpeaker,o=side==='wp'?st.team.theirSpeaker:st.team.speaker;
  return t.replace(/\{S\}/g,s.short).replace(/\{O\}/g,o.short);};
 // A line from the partner's own bank for this stage of the promo: their side of the
 // ring, no promise, no placeholder needing context, not already said. Bank lines are
 // written for one situation; an interjection only needs the partner's voice.
 function ownLine(st,side,who,stage){
  const banks=st.authoredDialogue?.banks||[],id=root.OfficePromoIdentity?.bankId?.(person(who.id))||who.id;
  const bank=banks.find(b=>b?.owner===id);if(!bank)return null;
  const want=side==='wp'?'w':'f';
  const rows=(bank.rows||[]).filter(r=>r[1]===stage&&r[3]===want&&typeof r[5]==='string'&&!/\{[A-Za-z_]+\}/.test(r[5])&&!PROMISE.test(r[5])&&!st.team.used.includes(id+':'+r[0]));
  if(!rows.length)return null;
  const r=rows[Math.floor(hash(st.seed+'|own|'+side+'|'+st.round)*rows.length)%rows.length];
  st.team.used.push(id+':'+r[0]);return r[5];
 }
 // Each partner speaks once between rounds, in a round chosen by the promo's seed, and
 // sometimes again. Backing the spokesperson nudges the room their way; a poor talker,
 // a bad bond or a big ego left off the microphone talks over them instead.
 function interject(st,side,stage){
  const who=st.team[side];if(!who)return;
  const slot=Math.floor(hash(st.seed+'|slot|'+side)*3);
  // The director may skip a round, so a partner who has not spoken takes the last chance before the close.
  const spoken=st.team.interjections.some(x=>x.side===side),lastChance=Mic().ROUNDS[st.round]?.id==='close';
  if(st.round-1!==slot&&!(lastChance&&!spoken)&&hash(st.seed+'|again|'+side+'|'+st.round)>=.35)return;
  const speaker=side==='wp'?st.team.speaker:st.team.theirSpeaker;
  const snubbed=side==='wp'&&st.team.chosen&&who.ego>=75&&who.mic>speaker.mic;
  const poor=who.mic<speaker.mic-15||bond(who.id,speaker.id)<=-20||snubbed;
  const sign=side==='wp'?1:-1,swing=poor?-3*sign:(2+Math.round(who.mic/40))*sign;
  const own=!poor&&ownLine(st,side,who,stage);
  let text=own;
  if(!text){
   const pool=(poor?OVER:BACKS)[side],list=pool.filter(x=>!st.team.used.includes('fallback:'+x));
   if(!list.length)return;
   const pick=list[Math.floor(hash(st.seed+'|line|'+side+'|'+st.round)*list.length)%list.length];
   st.team.used.push('fallback:'+pick);text=fill(pick,st,side);
  }
  st.meter=clamp(st.meter+swing,-60,60);st.team.swing+=swing;
  Mic().say(st,side,text,poor?'uneven':'strong',swing);
  st.team.interjections.push({side,id:who.id,round:st.round,backed:!poor,swing,own:!!own});
 }
 function choose(st,id){
  if(st.team?.format==='signing')return root.OfficeSigning.choose(st,id);
  if(st.type)return root.OfficeSegments.choose(st,id);
  const round=Mic().ROUNDS[st.round]?.id;
  Mic().choose(st,id);
  // Partners speak between rounds; the final word belongs to the spokesperson.
  if(st.stage!=='done'&&round){interject(st,'wp',round);interject(st,'fp',round);}
  return st;
 }
 function result(st){
  const r=st.team?.format==='signing'?root.OfficeSigning.result(st):st.type?root.OfficeSegments.result(st):Mic().result(st);if(!r)return null;
  return {...r,team:{speaker:st.team.speaker.id,partner:st.team.wp?.id||null,theirSpeaker:st.team.theirSpeaker.id,
   theirPartner:st.team.fp?.id||null,interjections:st.team.interjections.map(x=>({...x})),swing:st.team.swing}};
 }
 function menu(c){
  const sp=speakers(c);
  return [
   {id:'faceoff',label:'Face-off in the ring',hint:'Both teams trade words in front of the crowd.'},
   ...[sp.ours,sp.partner].map(id=>({id:'interview:'+id,label:'Team interview · '+person(id).name,hint:id===sp.ours?'Your spokesperson takes the interviewer’s questions.':'Hand the questions to your partner. Their microphone skill counts.'})),
   ...(c.title||c.tag==='Blow-off'?[{id:'signing',label:'Contract signing',hint:'Send the two spokespeople to the table. A provocation could start a fight.'}]:[]),
   {id:'ambush',label:'Backstage ambush',hint:'Your starting wrestler confronts the other team’s starter before the bell.'},
   {id:'solo',label:'Solo promo',hint:person(sp.ours).short+' gets the microphone alone.'},
   {id:'vignette',label:'Pre-taped vignette',hint:'Choose how to film your spokesperson’s piece for the hall.'}
  ];
 }
 function view(st){
  const signing=st.team?.format==='signing';
  if(!st.type&&!signing)return Mic().view(st);
  const v=signing?root.OfficeSigning.view(st):root.OfficeSegments.view(st);
  return {...v,name:v.heading||v.name,meterLabel:signing?'Tension':v.meter.label,meterWord:signing?v.tensionWord:v.meter.word,log:v.log.map(e=>({speaker:e.who,side:e.side,line:e.text}))};
 }
 root.OfficeTagPromo={speakers,bankIds,menu,begin,choose,result,interject,view,choices:st=>view(st).options};
})(typeof window!=='undefined'?window:globalThis);
