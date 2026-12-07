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
 function mouths(c){
  const sp=speakers(c),reserved=root.OfficeTagBookings.reserved(G.S,c.week);
  return (root.OfficeMouthpiece?.candidates({id:c.id,rid:sp.theirs,eventAbs:c.week},person(sp.ours))||[])
   .filter(m=>!m.refuse&&(m.id===sp.partner||!reserved.includes(m.id)));
 }
 const bankIds=(c,selection='')=>[...new Set([...c.participants,...(selection.startsWith('mouthpiece:')?[selection.slice('mouthpiece:'.length)]:[])])].map(id=>{const w=person(id);return root.OfficePromoIdentity?.bankId?.(w)||id;});
 const voiceFor=w=>root.OfficeRoom?.VOICE?.[w.id]||({aggressive:'gruff',showman:'grand',traditional:'stoic',cold:'precise',loyal:'earnest'})[w.personality]||'stoic';
 const brief=w=>({id:w.id,name:w.name,short:w.short,mic:mic(w),ego:w.ego||50,voice:voiceFor(w)});
 const relationship=(s,id,a,b)=>root.OfficeTagTeams?.portrait?.(s,id,b)||{mode:'new',matches:0,trust:60,commitment:65,chemistry:35,bond:0};
 const pick=(list,seed)=>list[Math.floor(hash(seed)*list.length)%list.length];
 // Only completed bouts between these exact teams are public rivalry evidence.
 // Capture the facts once; later save loads must not consult changing history.
 function publicContext(s,c){
  const rows=(s.tagCircuit?.results||[]).filter(r=>r.id!==c.id&&r.week<=c.week&&((r.a===c.a&&r.b===c.b)||(r.a===c.b&&r.b===c.a)));
  const last=rows[0],wins=rows.filter(r=>r.winner===c.a).length,losses=rows.filter(r=>r.winner===c.b).length;
  const record=rows.length?c.aName+' v '+c.bName+': '+wins+' wins, '+losses+' defeats, '+(rows.length-wins-losses)+' undecided (recorded meetings: '+rows.length+').':null;
  const scorer=last?.scorer&&[...c.aMembers,...c.bMembers].includes(last.scorer)?person(last.scorer)?.short:null;
  const h=s.history?.find(h=>h.cid===last?.id),story=root.OfficeTagAfter?.storyOf(s,h);
  const latest=last?(last.winner===c.a?c.aName+' won their last meeting.':last.winner===c.b?c.bName+' won their last meeting.':'Their last meeting ended without a winner.')+(scorer?' '+scorer+' scored the deciding fall.':'')+(story?' '+story.text:''):null;
  return {record,latest,match:last?.id||null,meetings:rows.length,title:!!c.title};
 }
 function planContext(c,w){
  return {finish:c.finish,route:c.plan?.finishRoute||null,finisher:c.plan?.finisher||null,signed:!!c.plan,speaker:w.id,move:w.finisher||null};
 }
 // A public vow cannot rewrite the signed booking. The final match receipt,
 // not the plan or the promo score, decides whether it was fulfilled.
 function reconciliation(st,r){
  const q=st.team?.planContext,type=r?.promise?.type;
  if(!q||!['win','finisher','clean','nocheat','counter'].includes(type))return null;
  const base={type,status:'conditional',reason:'Only witnessed wrestling can fulfil the public promise. The booking is unchanged.'};
  const conflict=reason=>({...base,status:'conflict',reason});
  if(type==='win'&&q.finish?.startsWith('lose'))return conflict('The team is booked to lose. The public prediction does not change the contract.');
  if(type==='clean'&&q.finish&&!['win_clean','lose_clean'].includes(q.finish))return conflict('The booked result is not a clean finish. The contract stays fixed.');
  if(type==='nocheat'&&['win_dirty','lose_dq'].includes(q.finish))return conflict('The booked result calls for the team to cheat. The public promise conflicts with that instruction.');
  if(type==='finisher'){
   if(q.finish!=='win_clean'||!q.move)return conflict('The announced personal finishing move conflicts with the booked result or available repertoire.');
   if(q.finisher&&q.finisher!==q.speaker)return conflict('The other partner is assigned the deciding fall. The announced wrestler is not the agreed scorer.');
   if(q.route&&q.route!=='finisher'&&q.route!=='reversal_finisher')return {...base,reason:'The agreed finishing route is different. The named move must still be witnessed; do not rewrite the finish.'};
   return {...base,status:q.signed&&q.finisher===q.speaker&&['finisher','reversal_finisher'].includes(q.route)?'aligned':'conditional',reason:'The named wrestler must actually deliver the announced winning move. A team victory alone is not enough.'};
  }
  if(type==='counter')return {...base,reason:'The announced wrestler must deliver a relevant legal counter; a partner’s move is not proof of that personal promise.'};
  return base;
 }
 function begin(s,id,{banks=[],format="faceoff",answerer=null}={}){
  const c=fixture(s,id);if(!c)throw Error('That tag match is no longer signed.');
  if(format==='signing'&&!c.title&&c.tag!=='Blow-off')throw Error('A contract signing requires a title match or blow-off.');
  const sp=speakers(c);
  if(['interview','solo','vignette','grilling'].includes(format)&&answerer!=null){
   if(!c.aMembers.includes(answerer))throw Error('That wrestler is not in this booked team.');
   if(answerer===sp.partner)[sp.ours,sp.partner]=[sp.partner,sp.ours];
  }
  if(format==='ambush'){
   sp.ours=c.plan?.starter||c.aMembers[0];sp.partner=c.aMembers.find(id=>id!==sp.ours);
   sp.theirs=root.OfficeTagBookings.planFor(s,c.id).rival.starter;sp.theirPartner=c.bMembers.find(id=>id!==sp.theirs);
  }
  const w=person(sp.ours),f=person(sp.theirs),p=G.P(c.pid);
  // A singles-shaped contract for the duel, named for its staging.
  const contract={id:c.id+':promo',pid:c.pid,wid:w.id,rid:f.id,finish:c.finish,slot:c.slot,eventAbs:c.week,
   blowoff:c.tag==='Blow-off',title:c.title?{pid:c.pid,div:'tags'}:null,feudHeat:G.feud(c.a,c.b)?.heat||0,promoFormat:format,tagTeamPromo:true};
  const mouth=format==='mouthpiece'?mouths(c).find(m=>m.id===answerer):null;
  if(format==='mouthpiece'&&!mouth)throw Error('That mouthpiece is unavailable for this booking.');
  const standalone=['solo','vignette','ambush','grilling'].includes(format);
  const mate=brief(person(sp.partner)),q=format==='grilling'?interviewTopic(s,c,w.id,mate.short):null;
  const teamGrill=q?{topic:q.topic,match:q.match||null,question:q.question,answer:interviewAnswers({team:{question:q,wp:mate,speaker:brief(w)}})[0].line}:null;
  const st=format==='signing'?root.OfficeSigning.begin(contract,w,f,p):standalone?root.OfficeSegments.begin(format,contract,w,f,p,{banks,teamGrill}):Mic().begin(contract,w,f,G.feud(w.id,f.id)||null,null,p,{mouth,mouthProfile:mouth?person(mouth.id):null,directed:true,formats:true,dialogue:true,authored:true,banks,
   composition:true,semantic:true,fuzzy:true,fuzzyEmotion:true,fuzzyPacing:true,fuzzyAudience:true,fuzzyBalance:true});
  st.team={format,teamId:c.a,rivalId:c.b,fixture:c.id,teams:{w:c.aName,f:c.bName},speaker:brief(w),wp:brief(person(sp.partner)),fp:brief(person(sp.theirPartner)),
   theirSpeaker:brief(f),relations:{wp:relationship(s,c.a,w.id,sp.partner),fp:relationship(s,c.b,f.id,sp.theirPartner)},chosen:['interview','solo','vignette','grilling'].includes(format)?null:c.plan?.speaker||null,interjections:[],swing:0,used:[]};
  st.team.publicContext=publicContext(s,c);st.team.planContext=planContext(c,w);
  // Do not feed team results into a singles rivalry case: those predicates
  // describe personal falls and personal disputes. Use a team-scoped public
  // record opening, leaving the underlying dialogue engine intact.
  if(!standalone&&format!=='signing'&&format!=='interview'&&st.team.publicContext.latest){
   const prompt=st.team.publicContext.latest+' What do you have to say for '+c.aName+' tonight?';
   st.log[0].line=prompt;
   if(st.openingQuestion)st.openingQuestion={...st.openingQuestion,kind:'record',prompt};
  }
  if(format==='signing'){
   st.log.push({side:'stage',who:null,text:c.aName+' and '+c.bName+' are represented at the table. '+st.team.wp.short+' and '+st.team.fp.short+' stand behind their respective spokespeople.',kind:'stage'});
  }
  if(format==='interview'){
   const q=interviewTopic(s,c,w.id,st.team.wp.short);
   st.team.question={...q,answered:false,follow:null,opening:st.log.splice(0)};
   Mic().say(st,'host',q.question,'speech',0);
  }
  return st;
 }
 // Interview topics come from the latest completed match and its public record.
 function interviewTopic(s,c,answerer,mate){
  const latest=s.tagCircuit?.results?.find(row=>row.player&&row.a===c.a&&(!Number.isFinite(row.week)||row.week<=c.week));
  const history=s.history?.find(h=>h.cid===latest?.id),raw=history?.after;
  const pending=s.tagBookings?.after?.[latest?.id];
  const after=raw?.terminal===false||pending&&pending.stage!=='done'?null:raw;
  const short=id=>person(id)?.short||id;
  const event=latest?.events?.findLast(e=>e.id==='tag_refused'&&e.side==='w'&&e.from!==e.to&&c.aMembers.includes(e.from)&&c.aMembers.includes(e.to));
  const refused=event?.to===answerer;
  if(event){
   const response=after?.refusal?.from===event.from&&after?.refusal?.to===event.to?after.response:null;
   if(response==='hear')return {topic:'trust',refused,match:latest.id,question:short(event.to)+' acknowledged the refused tag after the match. Has the trust between you returned?'};
   if(response==='back'||response==='backstage')return {topic:'trust',refused,match:latest.id,question:'Your manager '+(response==='back'?'backed '+short(event.from)+' publicly':'took the argument backstage')+' after the refused tag. Where do you stand now?'};
   return {topic:'refusal',refused,match:latest.id,question:refused?'You turned away when '+mate+' reached for you. Why should they reach again?':'You reached for '+mate+' and they turned away. What happens when you need the tag tonight?'};
  }
  if(latest?.titleChanged&&latest.winner===c.a)return {topic:'titleWon',match:latest.id,question:'You left your last match with the tag belts. How does that change the way you work together?'};
  if(latest?.titleChanged&&latest.winner===latest.b)return {topic:'titleLost',match:latest.id,question:'You lost the tag belts in your last match. How do you regroup as partners?'};
  const targetId=after?.demand?.target||after?.mic?.target||(after?.story?.kind==='challenge'?latest?.b:null);
  if(targetId){
   const target=s.tagTeams?.teams?.find(t=>t.id===targetId)?.name|| (targetId===latest.b?latest.bName:null);
   if(target){
    const challenger=after?.demand?.speaker||after?.mic?.talker||after?.talker,who=challenger?short(challenger):'Your team',d=after?.demand;
    const result=d?d.ok===false?' The crowd did not back the demand.':d.booking?.status==='unavailable'?' The crowd backed it, but the promoter could not arrange it.':d.booking?' The promoter identified a suitable date or offer.':'':'';
    const question=who+(d?.id==='micSlot'?' asked for higher billing against ':' called out ')+target+' after the last match.'+result+' '+(after?.follow?.type==='partner'&&after.follow.choice==='partner_ack'?'You acknowledged the disagreement. Where do you stand now?':after?.follow?.type==='partner'&&after.follow.choice==='partner_private'?'You took the discussion backstage. Are you both behind the demand?':after?.mic?.partnerReaction?.stance==='disagree'?'Your partner publicly disagreed. Where do you stand now?':after?.mic?.partnerReaction?.stance==='guarded'?'Your partner sounded cautious. Are you both behind that demand?':'Are you both behind that demand?');
    return {topic:'challenge',match:latest.id,target,challenger,question,demand:d?{id:d.id,ok:d.ok,status:d.booking?.status||null}:null};
   }
  }
  const saver=c.aMembers.filter(id=>Number(latest?.condition?.[id]?.saves)>0).sort((a,b)=>latest.condition[b].saves-latest.condition[a].saves)[0];
  if(saver)return {topic:'save',match:latest.id,saver,question:short(saver)+' broke up a count in your last match. How important was that moment to your partnership?'};
  if(latest?.winner===latest?.b&&latest?.winner&&c.aMembers.includes(latest.loser))return {topic:'fall',match:latest.id,fallen:latest.loser,question:short(latest.loser)+' took the fall last time. How do you make sure that defeat does not come between you?'};
  if(latest?.title&&latest.winner===c.a)return {topic:'titleRetained',match:latest.id,question:'You won your last tag title match together. What will you take from that performance?'};
  if(latest?.winner===c.a)return {topic:'win',match:latest.id,scorer:latest.scorer||null,question:latest.scorer&&c.aMembers.includes(latest.scorer)?short(latest.scorer)+' scored the deciding fall last time. What did each of you contribute to the win?':'You won your last match together. What worked well for the partnership?'};
  if(latest?.winner===latest?.b&&latest?.winner)return {topic:'loss',match:latest.id,question:'Your last match ended in defeat. What needs to change when you work together tonight?'};
  if(latest?.winner===null)return {topic:'draw',match:latest.id,question:'Your last match ended without a winner. What will you change as a team tonight?'};
  return {topic:'firstTag',question:'Your corner gets crowded fast. How will the two of you know when to make that first tag?'};
 }
 // Reviewed topic families; never select a random singles argument as a partner's reply.
 const TOPICS={
  crowd:['the crowd','The crowd can make a difference, but there are still two of us to deal with.','Listen to the crowd, but I need you watching our corner too.'],
  pace:['the pace','That is where the fresh partner makes the difference.','That pace sounds fine until I am stuck waiting for a tag.'],
  endurance:['lasting the match','That is why we share the work instead of trying to do it alone.','Do not talk about lasting the match and then leave me on the apron.'],
  study:['preparation','Preparation matters for both of us.','You have your read of them. Leave room for mine.'],
  strategy:['the tactics','We have to make those tactics work as a pair.','That is your plan. I still need to know where I fit.'],
  terms:['the rules','Four wrestlers, one referee. That is the contest we have in front of us.','Fine, but do not speak for me on every detail.'],
  rules:['the rules','We both have to keep an eye on what happens in the ring.','I can watch my own corner. Leave that part to me.'],
  respect:['respect','Giving them credit does not mean we are stepping aside.','You can give them credit. I have my own opinion.'],
  experience:['experience','Experience matters even more when you have a partner relying on you.','Experience is no use if you stop listening to your partner.'],
  status:['our place on the card','We are a team, not just a name on the card.','There are two names on that card. Remember mine.'],
  talking:['the talking','There is only so much a microphone can settle.','That is enough talking for me. I would rather get to the ring.'],
  agreement:['that point','We can work with that as a team.','You have made your point. I am not adding anything to it.'],
  end:['the finish','It is the work of both partners that gets us to the last count.','There is a long way to the last count. Do not forget your partner.'],
  shared_effort:['working together','Exactly. Neither of us does this alone.','Working together means listening to me as well.'],
  effort:['the work','We both have to put the work in.','I know what work I have to do. Do not take it for granted.']
 };
 const TOPIC_ALIAS={audience:'crowd',cheers:'crowd',endurance_self:'endurance',progress:'status',legitimacy:'status',ground:'strategy',takedown:'strategy',strike:'strategy',air:'strategy',charge:'strategy',early:'pace',count:'end',proof:'study',home:'crowd'};
 function topicFor(entry,side){
  const claim=entry?.semantic?.claim;
  if(!entry||entry.side!==side||PROMISE.test(entry.line||''))return null;
  // "contextual-variant" protects the original authored wording from
  // replacement, not a separate teammate's reply to its actual subject.
  const protection=entry.dialogueSlot?.protected;
  if(protection&&protection!=='contextual-variant')return null;
  if(claim){const key=TOPIC_ALIAS[claim]||claim;if(TOPICS[key])return key;}
  // Many authored lines have a reviewed dialogue slot but no semantic tag,
  // especially the spokesperson's opening. Use a narrow thematic read of
  // what was actually said, never attach a reply to an unspoken claim.
  const slot=entry.dialogueSlot;
  if(slot?.stage==='open'&&side==='w'){
   const key={people:'crowd',hometown:'crowd',proof:'study',numbers:'study'}[slot.action];if(key)return key;
  }
  const line=entry.line||'';
  if(/\b(?:crowd|fans|audience|cheering|cheers)\b/i.test(line))return 'crowd';
  if(/\b(?:pace|tempo|speed|quick|slow)\b/i.test(line))return 'pace';
  if(/\b(?:stamina|tired|exhausted|last the distance)\b/i.test(line))return 'endurance';
  if(/\b(?:prepared|preparation|studied|scouted|training)\b/i.test(line))return 'study';
  if(/\b(?:respect|credit)\b/i.test(line))return 'respect';
  if(/\b(?:experience|years in the ring)\b/i.test(line))return 'experience';
  if(/\b(?:team|partner|together|both of us)\b/i.test(line))return 'shared_effort';
  return null;
 }
 // Full topical speech in established voice families. A bank line is eligible
 // only if its reviewed claim is the same and its wording is team-safe.
 const VOICE_TOPICS={
  gruff:{pace:'Fresh legs. Short tags. No standing about.',strategy:'Two jobs. One plan. Keep it simple.',crowd:'They can shout. We still have a job.',endurance:'When one of us is spent, the other gets in.',status:'Two names. Not one. Remember that.'},
  stoic:{pace:'Keep the tags regular. It has worked before.',strategy:'We each know our job in there.',crowd:'A crowd helps. The corner matters more.',endurance:'Share the minutes. There is no medal for staying in too long.',status:'The card can wait. We have a match.'},
  precise:{pace:'A fresh partner changes the tempo. That is the point of the exchange.',strategy:'The plan needs two coordinated parts, not two separate matches.',crowd:'Their reaction is useful feedback. It does not replace the tag signal.',endurance:'Managing two wrestlers’ stamina is the advantage of this format.',status:'Our position on the card is a measure of both our work.'},
  eager:{pace:'That is the bit I love! A fresh tag and straight back into it.',strategy:'Yes! Let me take my part of it and we can put it together.',crowd:'Listen to them! That makes the work in our corner worth it.',endurance:'That is why I want my partner right there when I run out of steam.',status:'Both our names on the card! That is the good bit.'},
  earnest:{pace:'I want to give my partner a proper chance to catch their breath.',strategy:'We have to make space for what each of us does well.',crowd:'It means a lot to have people behind both of us.',endurance:'I do not want my partner carrying more than their share.',status:'Whatever the card says, I am proud to be here beside my partner.'},
  grand:{pace:'A change of partner is a change of act. Let the next act begin.',strategy:'A duet, not two solos. That is the arrangement.',crowd:'An audience deserves the whole performance, not half a cast.',endurance:'Even a leading performer needs an interval. Enter the other star.',status:'A billing with two names is still a billing. Make room for both.'},
  sermon:{pace:'There is a time to labour and a time to pass the burden.',strategy:'Let each do their part, and the whole may stand.',crowd:'Let them make their noise. Our duty remains in the corner.',endurance:'No one carries the burden alone. That is the lesson.',status:'Let neither name be raised above the other without cause.'},
  slippery:{pace:'Why wear yourself out when the fresh one is right there?',strategy:'Two people working the same angle. Makes life easier, doesn’t it?',crowd:'Lovely noise. Even better when both of us get a piece of it.',endurance:'No sense doing two jobs when there are two of us.',status:'Two names on the poster, two shares of the credit. Fair enough.'}
 };
 const voiceDelivery=(who,topic,friction,base,seed)=>{
  const voice=who.voice||voiceFor(person(who.id)||who), subject=TOPICS[topic]?.[0]||'this';
  if(!friction&&VOICE_TOPICS[voice]?.[topic])return VOICE_TOPICS[voice][topic];
  const endings={gruff:['That is all.','Keep it simple.'],stoic:['That is enough said.','We can leave it there.'],precise:['That is the distinction.','That is the point.'],eager:['That is what matters to me!','That is the bit I care about.'],earnest:['I mean that.','That matters to me.'],grand:['Let the record show it.','There is the heart of the matter.'],sermon:['That is the lesson.','Remember that.'],slippery:['Make of that what you like.','Seems fair enough to me.']};
  return base+' '+pick(endings[voice]||endings.stoic,seed+'|'+subject);
 };
 function ownTeamLine(st,who,topic,stage,side){
  const id=root.OfficePromoIdentity?.bankId?.(person(who.id))||who.id;
  const bank=st.authoredDialogue?.banks?.find(b=>b?.owner===id);
  if(!bank)return null;
  const rows=(bank.rows||[]).filter(r=>{
   const line=r[5],claim=root.OfficePromoSemantics?.fromBank?.(r[0],line,st.authoredDialogue?.futureClaims)?.claim;
   return r[1]===stage&&r[3]===(side==='wp'?'w':'f')&&typeof line==='string'&&(TOPIC_ALIAS[claim]||claim)===topic&&
    /\b(?:we|our|us)\b/i.test(line)&&/\b(?:team|partner|together|both)\b/i.test(line)&&
    !/\{|\b(?:I|my|me|mine|you|your)\b/i.test(line)&&!PROMISE.test(line)&&!st.team.used.includes(id+':'+r[0]);
  });
  if(!rows.length)return null;
  const r=pick(rows,st.seed+'|'+who.id+'|'+topic+'|'+st.round);
  st.team.used.push(id+':'+r[0]);return {id:r[0],line:r[5]};
 }
 // These are partnership-specific replies to known topics, not biographies
 // selected at random. Unclassified remarks still get no interruption.
 const PARTNERSHIP_REPLIES={
  established:{pace:'We know each other’s timing. A glance at the corner is enough.',strategy:'We have worked together enough to know when to change the plan without a word.',endurance:'We can tell when the other needs a breather before the crowd can.',shared_effort:'It is second nature now. One of us starts it and the other knows where to be.'},
  new:{pace:'We are still learning when the other wants the tag. Keep it simple tonight.',strategy:'We need to agree the basics before trying anything clever together.',shared_effort:'We have not had long to learn each other’s habits. That is the work in front of us.'},
  reunited:{pace:'We know the timing from before. We have to find that rhythm again.',strategy:'We know how we used to work. This time we have to make it work for both of us.',shared_effort:'We have worked together before. Being back together is only the beginning.'},
  uneasy:{pace:'I want the tag signal to be clear. I am not guessing at the corner.',strategy:'I need my part of the plan spelled out before we go in.',shared_effort:'I want us to share the work properly. That means both of us getting heard.'},
  strained:{pace:'I am not spending the whole match waiting for a tag that never comes.',strategy:'Do not decide my part of the match for me.',shared_effort:'You can talk about working together. I want to see my share of it.'}
 };
 function partnershipReply(mode,topic,friction){
  if(friction&&mode!=='strained')return null;
  return PARTNERSHIP_REPLIES[mode]?.[topic]||null;
 }
 function interject(st,side,stage,from=0){
  const who=st.team[side];if(!who||who.id===st.speaker?.id)return;
  const speaker=side==='wp'?st.team.speaker:st.team.theirSpeaker,main=side==='wp'?'w':'f';
  let index=-1,topic=null;
  for(let i=st.log.length-1;i>=from;i--)if(st.log[i].side===main){
   const candidate=topicFor(st.log[i],main);
   if(candidate){index=i;topic=candidate;break;}
  }
  if(index<0)return;
  if(!topic||st.team.interjections.some(x=>x.replyTo===index&&x.side===side))return;
  const rel=st.team.relations?.[side]||{},mode=rel.mode||'new';
  const slot=Math.floor(hash(st.seed+'|slot|'+side)*3);
  const spoken=st.team.interjections.some(x=>x.side===side),lastChance=Mic().ROUNDS[st.round]?.id==='close';
  if(st.round-1!==slot&&!(lastChance&&!spoken)&&hash(st.seed+'|again|'+side+'|'+st.round)>=(mode==='established'?.55:mode==='new'?.18:mode==='strained'?.5:.35))return;
  const snubbed=side==='wp'&&st.team.chosen&&who.ego>=75&&who.mic>speaker.mic;
  const friction=mode==='strained'||bond(who.id,speaker.id)<=-20||(rel.trust??60)<30||snubbed;
  const poor=friction||who.mic<speaker.mic-15;
  if(poor&&!friction&&hash(st.seed+'|quiet|'+side+'|'+st.round)<.65)return;
  const [,back,over]=TOPICS[topic],voice=who.voice||voiceFor(person(who.id)||who);
  const teamLine=partnershipReply(mode,topic,friction);
  const own=!friction&&!teamLine&&ownTeamLine(st,who,topic,stage,side);
  const text=teamLine?voiceDelivery(who,'partnership-'+topic,friction,teamLine,st.seed+'|'+side+'|'+st.round):own?.line||voiceDelivery(who,topic,friction,friction?over:back,st.seed+'|'+side+'|'+st.round),key=side+':'+topic+':'+(friction?'over':'back');
  if(st.team.used.includes(key)||PROMISE.test(text))return;
  st.team.used.push(key);
  const sign=side==='wp'?1:-1,swing=poor?-3*sign:(2+Math.round(who.mic/40)+(mode==='established'?1:0))*sign;
  const actual=partnerSwing(st,swing);
  Mic().say(st,side,text,poor?'uneven':'strong',actual);
  st.team.interjections.push({side,id:who.id,round:st.round,backed:!poor,swing:actual,own:!!own&&!teamLine,...(own&&!teamLine?{authoredId:own.id}:{}),topic,replyTo:index,voice,partnership:mode});
 }
 // A face-off is a four-person segment, not two singles promos. If no
 // topical reply has occurred, give one willing partner their own brief
 // turn before the closing words. This is a new subject, not a fabricated
 // response to an unclassified or protected line.
 function teamFloor(st){
  if(st.team.format!=='faceoff'||Mic().ROUNDS[st.round]?.id!=='close'||st.team.interjections.length)return;
  const candidates=['wp','fp'].map(side=>({side,who:st.team[side],rel:st.team.relations?.[side]||{},speaker:side==='wp'?st.team.speaker:st.team.theirSpeaker}))
   .filter(x=>x.who&&x.who.id!==st.speaker?.id&&(x.who.mic>=35||x.rel.mode==='strained'));
  if(!candidates.length)return;
  const {side,who,rel,speaker}=candidates.sort((a,b)=>(b.who.mic+hash(st.seed+'|floor|'+b.side)*30)-(a.who.mic+hash(st.seed+'|floor|'+a.side)*30))[0];
  const mode=rel.mode||'new',friction=mode==='strained'||(rel.trust??60)<30||bond(who.id,speaker.id)<=-20||(side==='wp'&&st.team.chosen&&who.ego>=75&&who.mic>speaker.mic);
  const topic='shared_effort',base=partnershipReply(mode,topic,friction)||TOPICS[topic][friction?2:1];
  const line=voiceDelivery(who,topic,friction,base,st.seed+'|floor|'+side),poor=friction||who.mic<40;
  const cue=st.log.length;
  Mic().say(st,'stage',who.short+' takes a moment to speak about the partnership.','stage',0);
  const swing=partnerSwing(st,(side==='wp'?1:-1)*(poor?-2:2+Math.round(who.mic/40)));
  Mic().say(st,side,line,poor?'uneven':'strong',swing);
  st.team.interjections.push({side,id:who.id,round:st.round,backed:!poor,swing,topic,replyTo:cue,source:'team-floor',voice:who.voice,partnership:mode});
 }
 function interviewAnswers(st){
  const q=st.team.question,mate=st.team.wp.short,me=st.team.speaker.id;
  const pair=(label,line,privateLabel='Keep it between partners',privateLine='That conversation belongs in our dressing room. Judge us by what happens in the ring.')=>[{id:'answer-direct',label,line},{id:'answer-private',label:privateLabel,line:privateLine}];
  if(q.topic==='refusal')return pair(q.refused?'Own the refusal':'Say what it cost you',q.refused?'I pulled my hand back. That was on me. '+mate+' shouldn’t have to look twice.':'I had to go back into the middle on my own. Next time I want to feel a hand, not fresh air.');
  if(q.topic==='trust')return pair('Address the trust between you',q.refused?'Words after a match are one thing. '+mate+' needs to see me there when the hand comes out.':'It is what happens at that corner that matters now. I want to see that hand there when I reach for it.','Leave the issue in the dressing room');
  if(q.topic==='titleWon')return pair('Talk about defending together','The belts belong to both of us. We have to keep doing the things that got us here.','Keep the defence plan private');
  if(q.topic==='titleLost')return pair('Talk about rebuilding','The belts are gone, but there are still two of us. We need to work out what went wrong together.','Keep the defeat behind closed doors');
  if(q.topic==='challenge'&&q.demand?.id==='micSlot')return pair('Address the billing request','There are two names on our part of the card. We have to earn the higher billing together.','Keep the negotiations private');
  if(q.topic==='challenge'&&q.demand?.ok===false)return pair('Address the rejected demand','The crowd did not get behind that request. We have to make our case in the ring first.','Leave the demand there');
  if(q.topic==='challenge')return pair('Address the challenge',me===q.challenger?'I called out '+q.target+'. I need '+mate+' beside me if we get that match.':(q.challenger?mate+' said it out there. ':'We made our challenge. ')+'If '+q.target+' want that match, we need to discuss it together.','Leave the challenge open','The promoter has the final say. We will deal with tonight first.');
  if(q.topic==='save')return pair('Give credit for the save',me===q.saver?'I saw the count and got there. That is my job when '+mate+' is in trouble.':mate+' got there before the count. That is the difference between wrestling alone and having a partner.','Keep the teamwork private');
  if(q.topic==='fall')return pair('Address the defeat',me===q.fallen?'I took the fall. We have to look at the whole match, not just the last three seconds.':mate+' took the fall, but I was part of that match too. We have to look at it together.','Keep the review private');
  if(q.topic==='titleRetained')return pair('Discuss the title match','We both put in the work last time. We need to keep earning that result together.');
  if(q.topic==='win')return pair('Review the win',me===q.scorer?'I got the decision, but '+mate+' did their share.':q.scorer?mate+' got the decision, but it took work from both of us.':'We shared the work and got the result together.');
  if(q.topic==='loss')return pair('Review the defeat','We need to look at how we shared the work, not just blame one another.');
  if(q.topic==='draw')return pair('Review the unfinished business','Neither team got the decision. We need to make better use of our chances together.');
  return pair('Explain the signal','Watch the hand on the top rope. When '+mate+' opens it, we’ve got a change. No shouting across the ring.','Keep the signal secret','With the other team listening? They can find out when the fresh wrestler comes through the ropes.');
 }
 // The other partner gets an actual question and the manager chooses whether
 // to pursue the disagreement, agree, or bring the interview back to the match.
 const FOLLOW={
  refusal:['What do you say to that?','The missed tag mattered. I want us to get it right next time.','I heard the explanation. It does not undo being left in there.'],
  trust:['Do you feel the same way about the trust between you?','Trust comes from what we do at the corner, not what we say here.','I am not ready to say everything is all right.'],
  titleWon:['How do you see your part in the title defence?','We earned those belts as a pair. That is how we have to defend them.','I want my share of the responsibility, not just my name beside the belt.'],
  titleLost:['Do you agree with that account of the defeat?','We can review the defeat without turning on each other.','We need to talk about what went wrong before we call it a fresh start.'],
  challenge:['Are you behind your partner’s challenge?','If that booking comes, we can prepare for it together.','I want us to discuss the next match before speaking for both of us.'],
  save:['What did that save mean to you?','That is what the corner is for. The two of us depend on each other.','I do not want one moment to hide what else happened in that match.'],
  fall:['How do you see your own part in the loss?','The fall is on the record. The work belongs to both of us.','I have my own view of why it went wrong.'],
  titleRetained:['What do you take from that title match?','Both of us contributed to the result.','We still have things to improve as partners.'],
  win:['What was your contribution to that win?','We each had a part in it. That is what makes a team.','The win was good, but I want us to share the work more evenly.'],
  loss:['What would you change about the last match?','We can learn from it together.','We have not agreed on what went wrong yet.'],
  draw:['How will you make the difference this time?','We need to make our chances count together.','I want us to agree the plan before we go out.'],
  firstTag:['And what will you look for in the corner?','An open hand and a clear route. We need to read each other.','A signal only works if my partner actually looks towards me.']
 };
 function startFollow(st,q){
  const who=st.team.wp,rel=st.team.relations?.wp||{};
  const mode=rel.mode||'new',friction=mode==='strained'||bond(who.id,st.team.speaker.id)<=-20||(rel.trust??60)<30||((who.ego||50)>=75&&who.mic>st.team.speaker.mic),guarded=!friction&&(mode==='uneasy'||mode==='reunited');
  const [question,back,over]=FOLLOW[q.topic]||FOLLOW.firstTag;
  Mic().say(st,'host',who.short+', '+question.charAt(0).toLowerCase()+question.slice(1),'speech',0);
  const nuance={
   established:{firstTag:'We have worked together long enough to know when that change is needed.',challenge:'We know how to prepare together if that date comes.'},
   new:{firstTag:'We are still learning to read each other. I want to get the simple exchanges right.'},
   reunited:{firstTag:'We used to know each other’s signals. We need to find them again.',trust:'We came back together, but trust is something we have to rebuild.'},
   uneasy:{firstTag:'I want a clear signal. I am not going to guess what my partner means.',challenge:'I would rather discuss the booking together before we get ahead of ourselves.'}
  };
  const line=voiceDelivery(who,'interview-'+q.topic,friction,friction?over:nuance[mode]?.[q.topic]||back,st.seed+'|follow');
  const swing=partnerSwing(st,friction?-3:guarded?0:2);
  Mic().say(st,'wp',line,friction?'uneven':'speech',swing);
  q.follow={pending:true,partner:who.id,stance:friction?'disagree':guarded?'guarded':'support',line,partnership:mode,swing};
 }
 function followOptions(st){
  const f=st.team.question.follow,mate=st.team.wp.short;
  return [{tags:['Safe','Crowd ▲'],id:'follow-ack',label:f.stance==='disagree'?'Acknowledge the disagreement':f.stance==='guarded'?'Acknowledge the hesitation':'Back '+mate,line:f.stance==='disagree'?'I hear that. We have something to work on together.':f.stance==='guarded'?'Fair enough. We can work on that together.':'That is why I wanted both of us here.'},
   {id:'follow-clarify',tags:['Steady','Crowd ▲'],label:'Clarify your own position',line:f.stance==='disagree'?'We do not see every part of it the same way. We still have a match to work.':f.stance==='guarded'?'I understand the hesitation. We can settle the details before we go out.':'We agree on the important part. There are details we can keep between us.'},
   {id:'follow-close',tags:f.stance==='support'?['Safe']:['Risky','Crowd ▼'],label:'Move on to tonight',line:'We have said enough about that for now. There is a match in front of us.'}];
 }
 function releaseOpening(st,q){if(q.opening){st.log.push(...q.opening);delete q.opening;}}
 // An explicit handoff is a short extra exchange, not a replacement of the
 // signed spokesperson or a new duel round. Keep all choices in the save.
 function partnerOffer(st){
  if(st.stage!=='live'||st.type||!['faceoff','callout','address','interview','mouthpiece'].includes(st.team?.format)||!st.round||st.team.partnerDecision||!st.team.wp||st.speaker?.id===st.team.wp.id)return null;
  const index=st.log.findLastIndex(e=>e.side==='w');if(index<0)return null;
  const prior=st.team.interjections.find(x=>x.side==='wp'&&x.replyTo===index);
  if(prior)return {index,prior,label:prior.backed?'Acknowledge '+st.team.wp.short+'’s support':'Address '+st.team.wp.short+'’s objection',hint:prior.backed?'Share the credit before returning to the exchange.':'Resolve or contain the disagreement in public.'};
  return {index,topic:topicFor(st.log[index],'w')||'shared_effort',label:'Hand the microphone to '+st.team.wp.short,hint:'Give your partner a brief reply. Their microphone ability, ego and relationship shape the response.'};
 }
 function partnerResponseOptions(st){
  const d=st.team.partnerDecision;if(!d?.pending)return [];
  return [
   {id:'partner-ack',label:d.backed?'Share the credit':'Acknowledge the objection',hint:d.backed?'Reinforce the partnership.':'Take the tension out of the exchange.',tags:['Safe','Credibility']},
   {id:'partner-clarify',label:'Clarify the team’s position',hint:'Keep your own point but make room for the partner’s view.',tags:['Steady']},
   {id:'partner-close',label:'Take the microphone back',hint:'Return to the opponent without resolving the issue.',tags:[d.backed?'Safe':'Risky']}
  ];
 }
 function partnerSwing(st,swing){
  const before=st.meter;st.meter=clamp(before+swing,-60,60);st.team.swing+=st.meter-before;return st.meter-before;
 }
 function handoff(st,offer){
  const who=st.team.wp,rel=st.team.relations?.wp||{},mode=rel.mode||'new',speaker=st.team.speaker;
  let receipt=offer.prior;
  if(!receipt){
   const friction=mode==='strained'||(rel.trust??60)<30||bond(who.id,speaker.id)<=-20||(st.team.chosen&&who.ego>=75&&who.mic>speaker.mic);
   const weak=!friction&&who.mic<40,topic=offer.topic;
   const [,back,over]=TOPICS[topic],base=friction?over:partnershipReply(mode,topic,false)||back;
   const text=voiceDelivery(who,topic,friction,base,st.seed+'|handoff');
   const swing=partnerSwing(st,friction?-3:weak?-1:2+Math.round(who.mic/40)+(mode==='established'?1:0));
   Mic().say(st,'stage',speaker.short+' passes the microphone to '+who.short+'.','stage',0);
   Mic().say(st,'wp',text,friction||weak?'uneven':'strong',swing);
   receipt={side:'wp',id:who.id,round:st.round,backed:!friction&&!weak,swing,topic,replyTo:offer.index,voice:who.voice,partnership:mode,explicit:true};
   st.team.interjections.push(receipt);
  }
  st.team.partnerDecision={pending:true,partner:who.id,round:st.round,replyTo:receipt.replyTo,topic:receipt.topic,backed:receipt.backed,kind:offer.prior?'response':'handoff',initialSwing:receipt.swing};
  return st;
 }
 function respondToPartner(st,id){
  const d=st.team.partnerDecision,o=partnerResponseOptions(st).find(x=>x.id===id);if(!o)return false;
  const line=id==='partner-ack'?(d.backed?'That is the work we share. Credit belongs to both of us.':'I hear that. We have to work on it together.'):id==='partner-clarify'?'There are details we see differently. Let us keep the focus on the match.':'We have said enough about that. Back to the match.';
  const swing=partnerSwing(st,id==='partner-ack'?2:id==='partner-clarify'?1:d.backed?0:-2);
  Mic().say(st,'w',line,swing<0?'uneven':'speech',swing);
  d.pending=false;d.answer=id;d.responseSwing=swing;d.resolution=id==='partner-close'?(d.backed?'closed':'unresolved'):id==='partner-ack'?'acknowledged':'clarified';return st;
 }
 // At the table, a partner can cool or escalate the situation. The existing
 // signing engine still owns the actual signature, brawl roll and settlement.
 function signingOptions(st){
  const d=st.team.signingReaction;if(!d?.pending)return [];
  return [
   {id:'signing-calm',label:'Keep '+st.team.wp.short+' back',hint:'Keep the signing professional and reduce tension.',tags:['Tension ▼']},
   {id:'signing-speak',label:'Let '+st.team.wp.short+' respond',hint:d.friction?'The partner is irritated. Their response may escalate the scene.':'The partner can reinforce the team’s point.',tags:[d.friction?'Tension ▲▲':'Promo ▲']},
   {id:'signing-ignore',label:'Concentrate on the contract',hint:'Leave the partner’s reaction alone and proceed to the signature.',tags:['Steady']}
  ];
 }
 function chooseSigning(st,id){
  const d=st.team.signingReaction,who=st.team.wp;
  if(d?.pending){
   if(!signingOptions(st).some(o=>o.id===id))return false;
   const t=id==='signing-calm'?-2:id==='signing-speak'?(d.friction?2:0):d.friction?1:0,q=id==='signing-speak'?(d.friction?-1:4):id==='signing-calm'?2:0;
   const line=id==='signing-calm'?'Let the contract do the talking. We have a match to work.':id==='signing-speak'?(d.friction?'I have heard enough of that. There are two of us at this table.':'We are both here for the same reason. We are ready for the match.'):'Let them finish the paperwork.';
   const actual=Math.max(0,st.tension+t)-st.tension;st.tension+=actual;st.quality+=q;st.log.push({side:id==='signing-speak'?'wp':'w',who:id==='signing-speak'?who.short:st.w.short,text:line,kind:'speech'});
   d.pending=false;d.answer=id;d.tensionDelta=actual;d.qualityDelta=q;return true;
  }
  const before=st.round,ok=root.OfficeSigning.choose(st,id);
  if(ok&&before===1&&st.stage==='live'&&!d){
   const rel=st.team.relations?.wp||{},friction=rel.mode==='strained'||(rel.trust??60)<30||who.ego>=75&&st.tension>=3;
   st.team.signingReaction={pending:true,partner:who.id,friction};
   st.log.push({side:'stage',who:null,text:who.short+(friction?' steps towards the table, visibly irritated.':' watches the exchange and waits for a cue.'),kind:'stage'});
  }
  return ok;
 }
 function choose(st,id){
  const q=st.team?.question;
  if(q&&!q.answered){
   const answer=interviewAnswers(st).find(o=>o.id===id);if(!answer)return false;
   Mic().say(st,'w',answer.line,'speech',0);
   q.answered=id;
   if(id==='answer-direct')startFollow(st,q);else releaseOpening(st,q);
   return st;
  }
  if(q?.follow?.pending){const a=followOptions(st).find(o=>o.id===id);if(!a)return false;const f=q.follow,swing=partnerSwing(st,id==='follow-ack'?2:id==='follow-clarify'?1:f.stance==='support'?0:-2);Mic().say(st,'w',a.line,swing<0?'uneven':'speech',swing);f.pending=false;f.answer=id;f.responseSwing=swing;f.resolution=id==='follow-close'&&f.stance!=='support'?'unresolved':id==='follow-ack'?'acknowledged':id==='follow-clarify'?'clarified':'closed';releaseOpening(st,q);return st;}
  if(st.team?.format==='signing')return chooseSigning(st,id);
  if(st.type)return root.OfficeSegments.choose(st,id);
  if(st.team.partnerDecision?.pending)return respondToPartner(st,id);
  if(id==='partner-handoff'){const offer=partnerOffer(st);return offer?handoff(st,offer):false;}
  if(!Mic().choices(st).some(o=>o.id===id))return false;
  const round=Mic().ROUNDS[st.round]?.id,from=st.log.length;
  Mic().choose(st,id);
  // Partners speak between rounds; the final word belongs to the spokesperson.
  if(st.stage!=='done'&&round){interject(st,'wp',round,from);interject(st,'fp',round,from);teamFloor(st);}
  return st;
 }
 function result(st){
  const r=st.team?.format==='signing'?root.OfficeSigning.result(st):st.type?root.OfficeSegments.result(st):Mic().result(st);if(!r)return null;
  const q=st.team.question;
  const hooks={
   refusal:['The missed hand came up in the interview. Watch that corner when the first tag comes.','They kept the refused tag behind closed doors. Their next exchange will speak for them.'],
   trust:['They spoke about rebuilding trust. Watch how they react when the next tag is needed.','They are keeping the trust question backstage. Watch the corner.'],
   titleWon:['They spoke about defending the tag belts together.','They kept their championship plans to themselves.'],
   titleLost:['They spoke about regrouping after losing the belts.','They kept the title defeat behind closed doors.'],
   challenge:['The public challenge came up in the interview. Tonight they have a match to concentrate on.','They left the public challenge open.'],
   save:['The last match’s save came up in the interview. Watch for the partner breaking up the count.','They kept their teamwork plans to themselves.'],
   fall:['They addressed the last defeat together. Watch how they handle pressure in this match.','They kept the review of their defeat private.'],
   titleRetained:['They talked about their last tag title match together.','They kept their title match review private.'],
   win:['They discussed how both partners contributed to the last win.','They kept their review of the win private.'],
   loss:['They discussed how to recover from the last defeat.','They kept their review of the defeat private.'],
   draw:['They discussed how to build on their last undecided match.','They kept their review of the last match private.'],
   firstTag:['Watch for that open hand on the top rope. They told us that is their signal.','They kept their tag signal to themselves in the interview. Watch the apron.']
  };
  const baseHook=q?.answered?(hooks[q.topic]||hooks.firstTag)[q.answered==='answer-direct'?0:1]:r.hook;
  const hook=q?.follow?.resolution==='unresolved'?baseHook+' Their disagreement was left unresolved.':q?.follow?.stance==='disagree'?baseHook+' The partners disagreed but addressed it.':q?.follow?.stance==='guarded'?baseHook+' The second partner was cautious about it.':baseHook;
  return {...r,hook,reconciliation:reconciliation(st,r),team:{publicContext:st.team.publicContext||null,speaker:st.team.speaker.id,partner:st.team.wp?.id||null,theirSpeaker:st.team.theirSpeaker.id,
   theirPartner:st.team.fp?.id||null,...(q?.answered?{interview:{topic:q.topic,answer:q.answered,match:q.match||null,...(q.follow?{follow:{...q.follow}}:{})}}:{}),...(st.teamGrill?{grilling:{topic:st.teamGrill.topic,match:st.teamGrill.match,answer:st.picks[0]||null}}:{}),...(st.team.signingReaction?{signingReaction:{...st.team.signingReaction}}:{}),interjections:st.team.interjections.map(x=>({...x})),partnerDecision:st.team.partnerDecision?{...st.team.partnerDecision}:null,swing:st.team.swing}};
 }
 function advice(c){
  const sp=speakers(c),w=person(sp.ours),mate=person(sp.partner),f=person(sp.theirs);
  const read=root.OfficeSegments.advice({feudHeat:G.feud(c.a,c.b)?.heat||0},w,f);
  return read+' '+(mic(mate)>mic(w)+10?mate.short+' is the stronger microphone option ('+mic(mate)+' vs '+mic(w)+'). Consider an individual segment.':w.short+' is the agreed or preferred team voice. '+mate.short+' can take an individual segment without changing the team agreement.');
 }
 function menu(c){
  const sp=speakers(c),f=person(sp.theirs),p=G.P(c.pid),contract={tagTeamPromo:true,feudHeat:G.feud(c.a,c.b)?.heat||0};
  const shared=(type,id,opponent=f)=>root.OfficeSegments.menu(contract,person(id),opponent,p).find(o=>o.id===type);
  const soloRows=type=>[sp.ours,sp.partner].map((id,i)=>{
   const o=shared(type,id);
   return {...o,id:i?type+':'+id:type,label:o.label+' · '+person(id).name,hint:o.hint+(i?' Individual segment only; the agreed team spokesperson is unchanged.':'')};
  });
  const starter=c.plan?.starter||c.aMembers[0],rival=root.OfficeTagBookings.planFor(G.S,c.id).rival.starter;
  const ambush=shared('ambush',starter,person(rival));
  return [
   {id:'faceoff',label:'Face-off in the ring',hint:'Both teams trade words in front of the crowd.',tags:['Two teams','Mic ▲▲']},
   ...[sp.ours,sp.partner].map(id=>({id:'interview:'+id,label:'Team interview · '+person(id).name,hint:id===sp.ours?'Your spokesperson takes the interviewer’s questions.':'Hand the questions to your partner. Their microphone skill counts.',tags:['Mic '+mic(person(id)),'Partner response']})),
   ...soloRows('grilling'),
   {id:'callout',label:'In-ring call-out',hint:'Call the booked opponents down from the entrance and give them the chance to answer.',tags:['Opponent can answer','Live mic']},
   {id:'address',label:'Address the crowd',hint:'Speak directly to the hall while the opponents listen at ringside.',tags:['Live mic','Crowd response']},
   ...mouths(c).map(m=>({id:'mouthpiece:'+m.id,label:'Mouthpiece · '+m.name,hint:'Speak on behalf of '+person(sp.ours).short+'. '+(m.ego||'Their promises still belong to the team.'),tags:['Delegated mic','Team promise']})),
   ...(c.title||c.tag==='Blow-off'?[{id:'signing',label:'Contract signing',hint:'Send the two spokespeople to the table. A provocation could start a fight.',tags:['Tension','Fight risk']}]:[]),
   {...ambush,label:'Backstage ambush',hint:ambush.hint+' '+person(starter).short+' confronts '+person(rival).short+'.'},
   ...soloRows('solo'),
   ...soloRows('vignette')
  ];
 }
 function view(st){
  if(st.team?.question&&!st.team.question.answered)return {stage:st.stage,name:'A question for '+st.team.speaker.short,help:'Choose how to answer for the team.',meterWord:Mic().meterWord(st.meter),options:interviewAnswers(st),log:st.log};
  if(st.team?.question?.follow?.pending)return {stage:st.stage,name:'Respond to '+st.team.wp.short,help:'Your partner has answered. Choose how to respond.',meterWord:Mic().meterWord(st.meter),options:followOptions(st),log:st.log};
  const signing=st.team?.format==='signing';
  if(!st.type&&!signing){const v=Mic().view(st),d=st.team.partnerDecision,offer=partnerOffer(st);return {...v,publicContext:st.team.publicContext||null,reconciliation:reconciliation(st,v.result),partnerDecision:d||null,...(d?.pending?{name:'Respond to '+st.team.wp.short,help:'Decide how the team responds before returning to the argument.',round:null,options:partnerResponseOptions(st)}:offer?{options:[...v.options,{id:'partner-handoff',label:offer.label,hint:offer.hint,tags:[offer.prior?'Steady':'Risky','Partner response']}]}:{})};}
  const v=signing?root.OfficeSigning.view(st):root.OfficeSegments.view(st);
  return {...v,publicContext:st.team.publicContext||null,reconciliation:reconciliation(st,v.result),...(signing&&st.team.signingReaction?.pending?{heading:'Your partner at the table',help:'Respond before signing the contract.',options:signingOptions(st)}:{}),name:signing&&st.team.signingReaction?.pending?'Your partner at the table':v.heading||v.name,meterLabel:signing?'Tension':v.meter.label,meterWord:signing?v.tensionWord:v.meter.word,log:v.log.map(e=>({speaker:e.who,side:e.side,line:e.text}))};
 }
 root.OfficeTagPromo={speakers,bankIds,menu,advice,publicContext,reconciliation,begin,choose,result,interject,view,choices:st=>view(st).options};
})(typeof window!=='undefined'?window:globalThis);
