/* THE OFFICE v2 — live match engine.
   A tick is ten seconds of match time. The engine produces commentary lines one at a time;
   the UI plays them back at a chosen speed and can interrupt with ringside calls.
   The contracted finish is fixed unless the manager deliberately breaks it. */
(function(root){'use strict';
const D=root.OfficeData;
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
// Governing rules apply to EVERY graph transition, not only the last move.
const STIP_NO_COUNTOUT=new Set(['nodq','submission','anywhere']);
const noCountout=M=>STIP_NO_COUNTOUT.has(M.o?.stip||M.stip);
const pinText=/\b(?:pin(?:fall|ned|ning)?|pin attempt|cover|cradle|small package|backslide|roll[- ]?up|kick(?:s|ed)? out|shoulder up|near.?fall)\b|ONE!|TWO!/i;
// v0.3.13 Crowd noise has a ceiling the way a room does: each gain shrinks as the place gets louder,
// so a hot crowd needs sustained good work to stay hot and a full 100 is a rare, earned night.
// Losses always land in full. Every change to the crowd during a match goes through here.
const CROWD_EASE=28,CROWD_FLOOR=.05;
function lift(M,d){
 if(d>0)d*=Math.max(CROWD_FLOOR,Math.min(1,(100-M.crowd)/CROWD_EASE));
 M.crowd=clamp(M.crowd+d);return M.crowd;
}
// Moments the post-match report pins to the match clock: [seconds, kind, 1 if it was your wrestler].
function mark(M,k,yours){(M.marks??=[]).push([M.t,k,yours?1:0])}
function mulberry(seed){let a=seed>>>0;const rng=()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296};rng.getState=()=>a;return rng}
const PHASES=[{id:'open',to:.14,name:'Feeling out'},{id:'shine',to:.32,name:'Early advantage'},{id:'heat',to:.56,name:'Sustained control'},{id:'comeback',to:.76,name:'Comeback'},{id:'stretch',to:1.01,name:'Finishing stretch'}];
const CROWD_MUL={open:.45,shine:.8,heat:.6,comeback:1.25,stretch:1.45};
const SPOT_MUL={open:.15,shine:.8,heat:.45,comeback:1.3,stretch:1.6};
const MOM_TARGET={open:0,shine:50,heat:-55,comeback:55,stretch:0};
const PARTS=['lower back','left knee','neck','shoulder','ribs','ankle'];
const the=n=>/’s |'s /.test(n)?n:'the '+n;
const THE=n=>the(n).toUpperCase();
const fmt=s=>{s=Math.max(0,Math.round(s));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};

const {HOPE,LINES,NEUTRAL,STRUCTURE_LABELS,fill,fresh,pick,rnd,say,structureAssessment,structureCommentary,vic,vicChat,vicRoll}=root.OfficeMatchCommentary.install({
  get D(){return D},
  get Graph(){return Graph},
  get constructionOf(){return constructionOf},
  get fmt(){return fmt},
  get noCountout(){return noCountout},
  get stars(){return stars}
});


/* THE OFFICE v2.6 — match psychology, ring position and connected sequences */
const Psy=(function installPsychology(){
 const PHASE_ENDS={
  story:[.14,.29,.60,.79,1.01],
  technical:[.20,.36,.61,.77,1.01],
  spots:[.10,.27,.49,.70,1.01],
  brawl:[.09,.24,.60,.78,1.01],
  safe:[.18,.34,.63,.81,1.01]
 };
 // The body part the player's wrestler works on, chosen from the opponent in the ring.
 function storyTarget(M){
  const sheet=M.o.sheet,part={arm:'shoulder',leg:'left knee',back:'lower back',ribs:'ribs'}[sheet?.finishTarget];
  if(sheet?.signed&&part&&['submission_defeat','injury_gives','sub_injured_limb'].includes(sheet.finishRoute))return part;
  return M.o.flags?.pushThrough?'lower back':M.f.style==='Technical'?'left knee':M.f.style==='Brawl'?'ribs':M.f.style==='Spectacle'?'lower back':M.f.sub?'left knee':'shoulder';}
 function make(M){
  const target=storyTarget(M);
  return {position:'standing',control:'neutral',down:null,target,phase:'',heatBeats:0,hopeSpots:0,focusHits:0,changes:0,beats:0,last:'',archetype:M.planId,recentBeats:[],matHolds:0};
 }
 function get(M){return M.story||(M.story=make(M))}
 function sync(M,side){const s=get(M);if(s.control!==side&&s.control!=='neutral')s.changes++;s.control=side;M.mom=side==='w'?Math.max(18,M.mom):side==='f'?Math.min(-18,M.mom):M.mom;}
 function line(M,words,kind='play',opt={}){say(M,fill(M,words),kind,opt)}
 function pair(M,words,kind='play'){for(const t of words)line(M,t,kind)}
 function take(M,choices){const s=get(M),pool=choices.filter(x=>!s.recentBeats.includes(x[0]));const choice=rnd(M,pool.length?pool:choices);s.last=choice[0];s.recentBeats.push(choice[0]);if(s.recentBeats.length>4)s.recentBeats.shift();return choice}
 function phase(M){
  const s=get(M),p=M.phase.id;s.phase=p;
  if(s.position==='outside'){pair(M,[noCountout(M)?'They return through the ropes by choice. There is no count-out in this stipulation.':'The referee is up to six. Both wrestlers scramble back beneath the bottom rope.']);s.position='standing';s.down=null}
  if(p==='open'){
   sync(M,'neutral');s.position='standing';s.down=null;
   line(M,M.planId==='brawl'?'No respectful lock-up here. Both rush forward throwing forearms.':M.planId==='technical'?'They begin with a cautious collar-and-elbow tie-up, testing balance and leverage.':'They circle, keeping their distance. The first lock-up will tell us plenty.');
  }else if(p==='shine'){
   sync(M,'w');s.position='mat';s.down='f';
   pair(M,M.planId==='brawl'?[ '{F} swings a wild right, but {W} ducks and drives {F} back with a shoulder tackle.','{W} stays on top with heavy forearms. {F} has to cover up.' ]:M.planId==='spots'?['{F} rushes in, but {W} leapfrogs and pivots into a dropkick.','{F} lands on the mat. {W} moves quickly to keep the advantage.']:['{F} reaches for control, but {W} slips behind and takes the wrist.','{W} takes {F} over with an arm drag. {F} backs away, reassessing.']);
  }else if(p==='heat'){
   sync(M,'f');s.position='mat';s.down='w';s.focusHits++;
   pair(M,[`{W} presses forward once too often. {F} catches the charge with a hard counter!`,`{F} immediately goes after {W}'s ${s.target}. {W} stays down, trying to protect it.`],'story');
  }else if(p==='comeback'){
   sync(M,'w');s.position='standing';s.down=null;
   pair(M,[`{F} lunges at the damaged ${s.target}. {W} sees it coming and sidesteps!`,`{W} fires back with two forearms. {F} staggers and the crowd comes alive.`],'crowd');
  }else{
   sync(M,'neutral');s.position='standing';s.down=null;
   pair(M,[`Both wrestlers struggle back to their feet. The early advantage means nothing now.`,`{W} and {F} stand opposite one another, breathing hard, each looking for the opening that ends it.`],'story');
  }
 }
 function recover(M){
  const s=get(M),A=s.control==='f'?M.f:M.w,Df=s.control==='f'?M.w:M.f;
  if(s.position==='outside'){
   pair(M,noCountout(M)?[`${A.short} rolls ${Df.short} back under the bottom rope. Neither is forced in by a count.`,`${A.short} follows inside and stays close.`]:[`The referee has reached six. ${A.short} rolls ${Df.short} back under the bottom rope.`,`The count is broken. They are back inside, and ${A.short} stays close.`]);
   s.position='standing';s.down=null;return true;
  }
  if(s.position==='mat'){
   const fallen=s.down==='w'?M.w:M.f;
   if(fallen){
    if(s.phase==='heat'&&s.down==='w'&&s.matHolds<1&&M.r()<.47){
      line(M,rnd(M,[`${M.f.short} stays on ${M.w.short} and leans into the damaged ${s.target}. ${M.w.short} struggles to turn over.`,`${M.f.short} traps ${M.w.short} on the mat, forcing them to carry weight on the injured ${s.target}.`]));
      s.matHolds++;s.focusHits++;return true;
    }
    s.matHolds=0;
    const phrase=take(M,[
     ['r1',`${fallen.short} rolls to one knee, using the ropes to get upright.`],
     ['r2',`${fallen.short} turns onto a shoulder and slowly pushes up off the canvas.`],
     ['r3',`${fallen.short} crawls away, then uses the middle rope to stand.`],
     ['r4',`${fallen.short} rolls sideways to escape the follow-up and rises cautiously.`],
     ['r5',`${fallen.short} takes a breath on one knee, then gets back to their feet.`],
     ['r6',`${fallen.short} braces against the canvas, staying down until the pressure eases, then rises.`],
     ['r7',`${fallen.short} staggers upright, still feeling the last attack.`]
    ])[1];
    line(M,phrase);s.position='standing';s.down=null;return true;
   }
  }
  if(s.position==='corner'){
   line(M,`${Df.short} braces in the corner. ${A.short} closes in, but ${Df.short} manages to step sideways and get clear.`);
   s.position='standing';return true;
  }
  return false;
 }
 function beat(M){
  const s=get(M),ph=M.phase?.id||'open';s.beats++;
  if(recover(M))return;
  let actions;
  if(ph==='open'){
   if(M.planId==='brawl')actions=[
    ['b1','{W} throws a forearm. {F} answers with one of their own. Neither gives ground.'],
    ['b2','{F} pushes {W} into the ropes. The referee gets between them and orders a break.'],
    ['b3','{W} ducks a swinging arm and takes {F} down with a shoulder tackle. {F} is straight back up.'],
    ['b4','{F} shoves {W} in the face. {W} shoves back. This is going to be physical.']];
   else actions=[
    ['o1','{W} takes a side headlock. {F} pushes towards the ropes and {W} releases cleanly.'],
    ['o2','{F} shoots in for a single leg; {W} sprawls, and they break apart.'],
    ['o3','A test of strength. {W} briefly gets the better leverage before {F} steps around and escapes.'],
    ['o4','{W} reaches for a wristlock. {F} rolls through and counters; both return to their feet.'],
    ['o5','{F} lands a shoulder tackle. {W} springs up, ready to go again.'],
    ['o6','A quick arm drag from {W}; {F} rolls through, and both stand off in the middle.']];
   line(M,take(M,actions)[1]);s.position='standing';return;
  }
  if(ph==='shine'){
   sync(M,'w');const v=take(M,[
    ['s1','{W} catches {F} coming off the ropes with an arm drag. {F} lands on the mat.','mat'],
    ['s2','{W} ducks a lariat and snaps {F} over with a hip toss. {F} rolls out of range.','standing'],
    ['s3','{W} whips {F} towards the corner. {F} takes the turnbuckle hard.','corner'],
    ['s4','{F} attempts a headlock. {W} turns it into a backslide, but {F} kicks free before one.','standing'],
    ['s5','{W} takes the wrist and works a short armbar. {F} makes the ropes and {W} releases on the referee’s call.','standing'],
    ['s6','{W} blocks a strike and lands a snap suplex. {F} is flat on their back.','mat']]);
   line(M,v[1]);s.position=v[2];s.down=v[2]==='mat'?'f':null;return;
  }
  if(ph==='heat'){
   sync(M,'f');s.heatBeats++;
   if(s.heatBeats>=3&&s.heatBeats%4===3){
    s.hopeSpots++;
    const v=take(M,[
     ['h1','{W} fights up with a pair of elbows — the crowd rises — but {F} catches the next shot and wrenches the injured '+s.target+'.'],
     ['h2','{W} finds a backslide! {F} kicks out at one, then drives a knee into the '+s.target+' before {W} can follow up.'],
     ['h3','{W} breaks free and reaches for the ropes. {F} yanks {W} back by the leg and cuts off the escape.'],
     ['h4','A brief surge from {W}: a forearm, a second — then {F} catches the third and sends {W} down again.']]);
    line(M,v[1],'story');s.position='mat';s.down='w';return;
   }
   const grip=s.target==='ribs'?'locks a body scissors around the ribs':s.target==='lower back'?'presses a knee against the lower back':s.target==='left knee'?'torques the left knee': 'twists the shoulder in a hammerlock';
   const v=take(M,[
    ['h5','{F} stamps on {W}’s '+s.target+' and takes a moment to listen to the boos.','mat'],
    ['h6','{W} tries to stand. {F} sweeps the legs and drives an elbow into the '+s.target+'.','mat'],
    ['h7','{F} drags {W} into the centre and '+grip+'. The referee asks whether {W} wants to submit.','mat'],
    ['h8','{F} gives {W} a hard Irish whip, then cuts off the rebound with a knee to the '+s.target+'.','mat'],
    ['h9','{W} reaches for the ropes. {F} releases the hold at four, then pulls {W} back into the ring.','standing'],
    ['h10','{F} traps {W} in the corner and drives in another short strike to the '+s.target+'.','corner']]);
   line(M,v[1]);s.focusHits++;s.position=v[2];s.down=v[2]==='mat'?'w':null;return;
  }
  if(ph==='comeback'){
   sync(M,'w');const v=take(M,[
    ['c1','{W} ducks a clothesline and catches {F} with a jawbreaker. {F} stumbles into the ropes.','standing'],
    ['c2','{F} charges in, but {W} moves aside and connects with a running lariat.','mat'],
    ['c3','{W} fights through the pain in the '+s.target+' and lands a DDT. {F} rolls onto a shoulder.','mat'],
    ['c4','{W} sends {F} across the ring and catches the rebound with a back body drop.','mat'],
    ['c5','{F} tries to grab the '+s.target+' again. {W} counters into a sharp neckbreaker!','mat'],
    ['c6','A quick exchange of forearms, then {W} finally knocks {F} down with a hard clothesline.','mat']]);
   line(M,v[1],M.crowd>=65?'crowd':'play');s.position=v[2];s.down=v[2]==='mat'?'f':null;return;
  }
  // The finishing stretch is a counter battle, not disconnected random moves.
  let attacker=s.control==='w'?M.w:s.control==='f'?M.f:(M.r()<.5?M.w:M.f);
  let defender=attacker===M.w?M.f:M.w;
  if(M.r()<.39){const t=attacker;attacker=defender;defender=t;
   line(M,`${defender.short} reaches for a big move. ${attacker.short} blocks it and turns the tables!`,'story');}
  sync(M,attacker===M.w?'w':'f');
  const v=take(M,[
   ['f1',`${attacker.short} catches ${defender.short} with a short-arm clothesline. ${defender.short} lands heavily.`,'mat'],
   ['f2',`${attacker.short} looks for the waistlock; ${defender.short} fights the grip, but ${attacker.short} manages a snap suplex.`,'mat'],
   ['f3',`${attacker.short} hoists ${defender.short} towards the corner, but ${defender.short} clings to the ropes. Both step back.`,'standing'],
   ['f4',`${attacker.short} attempts a backslide. ${defender.short} rolls a shoulder free before the count begins.`,'standing'],
   ['f5',`${attacker.short} hits a backbreaker. ${defender.short} rolls towards the ropes, buying a few seconds.`,'mat'],
   ['f6',`${attacker.short} drives forward with a forearm. ${defender.short} staggers, but does not go down.`,'standing']]);
  line(M,v[1]);s.position=v[2];s.down=v[2]==='mat'?(defender===M.w?'w':'f'):null;
 }
 function spotSetup(M,A,Df,move){
  const s=get(M),tope=/tope con hilo/.test(move),backdrop=/backdrop over the top rope to the floor/.test(move),
   outside=/floor|ramp|barricade|tope con hilo|over the top rope to the floor|apron/.test(move),
   top=/top rope|450 splash|shooting star|diving elbow/.test(move);
  if(s.position==='outside'&&(!outside||tope||backdrop)){
   line(M,noCountout(M)?`${A.short} and ${Df.short} choose to bring the fight back inside.`:`${A.short} and ${Df.short} climb back into the ring while the referee is counting.`);
   s.position='standing';s.down=null;
  }
  const side=A===M.w?'w':'f';
  if(s.control!=='neutral'&&s.control!==side){
   line(M,`${A.short} blocks ${Df.short}'s next strike and creates just enough space for the big move!`);
  }
  sync(M,side);
  if(tope){
   line(M,`${A.short} sends ${Df.short} over the ropes. ${Df.short} staggers upright on the floor.`);
   line(M,`${A.short} stays inside, rebounds off the opposite ropes and launches through the air!`);
   s.position='outside';s.down=null;
  }else if(backdrop){
   line(M,`${A.short} backs ${Df.short} against the ropes and hooks an arm, preparing a throw over the top.`);
   s.position='outside';s.down=null;
  }else if(outside){
   if(s.position==='outside')line(M,noCountout(M)?`${A.short} hauls ${Df.short} upright on the floor. They are under no count-out pressure.`:`${A.short} hauls ${Df.short} upright on the floor. The referee is still counting.`);
   else line(M,noCountout(M)?`${A.short} sends ${Df.short} over the ropes and follows. They can fight on the floor.`:`${A.short} sends ${Df.short} over the ropes to the floor and follows. The referee begins the count.`);
   if(/apron/.test(move))line(M,`${A.short} pulls ${Df.short} up onto the apron and takes hold of the head.`);
   else line(M,`${A.short} pulls ${Df.short} into position on the floor.`);
   s.position='outside';s.down=null;
  }else if(top){
   line(M,/superplex|top-rope German/.test(move)?`${A.short} hoists ${Df.short} onto the turnbuckle and climbs up after them.`:`${A.short} knocks ${Df.short} down and climbs the ropes, carefully finding a footing.`);
   s.position='top';s.down=Df===M.w?'w':'f';
  }else{
   line(M,`${A.short} pulls ${Df.short} upright and measures the distance for the next move.`);
   s.position='standing';s.down=null;
  }
  return outside;
 }
 function spotAfter(M,A,Df,outside,botch){
  const s=get(M);if(outside){s.position='outside';s.down=null}
  else{s.position='mat';s.down=botch?(A===M.w?'w':'f'):(Df===M.w?'w':'f')}
 }
 function nearfall(M){
  const s=get(M);
  const yoursFirst=!M.o.finish.startsWith('win');
  const yours=M.nearfalls%2===0?!yoursFirst:yoursFirst;
  const A=yours?M.w:M.f,Df=yours?M.f:M.w;
  if(s.position==='outside'){
   line(M,`${A.short} drags ${Df.short} back under the bottom rope. ${M.o.stip==='anywhere'?'The fall would have counted outside too.':M.o.stip==='submission'?'Only a submission can decide this match.':'A pin only counts inside the ring.'}`);
   s.position='standing';s.down=null;
  }
  if(s.position==='mat'&&s.down===(yours?'w':'f')){
   line(M,`${A.short} rolls away from ${Df.short}'s follow-up, then scrambles back to standing.`);
   s.position='standing';s.down=null;
  }
  if(s.control!==(yours?'w':'f')){
   line(M,`${Df.short} swings for a strike, but ${A.short} ducks and turns the opening into a counter!`);
  }
  sync(M,yours?'w':'f');
  const late=M.nearfallAt.length===0&&M.crowd>=67;
  const pop=3+M.crowd*.05*(late?1.4:1);
  if(late&&A.sub){
   line(M,`${A.short} catches the leg and drags ${Df.short} down, trapping them in a submission near the ropes.`,'play');
   line(M,`${Df.short} claws toward the bottom rope, inch by inch.`,'play');
   line(M,`${Df.short} catches the bottom rope! The referee orders a break and ${A.short} releases at four.`,'crowd');
   s.position='mat';s.down=Df===M.w?'w':'f';
  }else{
   const moves=D.MOVES[A.style]||D.MOVES.Story;
   const allowed=moves.filter(x=>!/sleeper|crab|cross armbar|hammerlock|backslide|small package|forearms in the corner|running shooting star|moonsault press/.test(x));
   const strike=rnd(M,allowed.length?allowed:moves);
   line(M,`${A.short} catches ${Df.short} with ${strike}. ${Df.short} lands hard on the canvas!`,'play');
   line(M,`${A.short} immediately hooks the far leg. The referee drops into position.`,'count');
   line(M,'ONE!','count');line(M,'TWO!','count');
   line(M,rnd(M,[`${Df.short} gets the shoulder up just before three!`,`TWO AND A HALF! ${Df.short} escapes at the last moment.`,`NO! ${Df.short} kicks out. The crowd cannot believe it.`]),'crowd');
   s.position='mat';s.down=Df===M.w?'w':'f';
  }
  M.nearfalls++;lift(M,pop);mark(M,'nf',yours);M.bonus+=late?8:4;
 }
 // A live scheduled kick-out may credit only the wrestler who actually
 // landed the immediately preceding in-ring knockdown. Never write an
 // imaginary strike, reversal or change of attacker to satisfy the clock.
 function earnedNearfall(M,source){
  const s=get(M),side=source?.side,other=side==='w'?'f':'w';
  if(!['w','f'].includes(side)||s.control!==side||
     s.position!=='mat'||s.down!==other)return false;
  const attacker=side==='w'?M.w:M.f,defender=other==='w'?M.w:M.f;
  const move=source.label||'knockdown';
  // Earned covers already require real recorded, mechanically eligible landings.
  s.coverNarrationCount=(s.coverNarrationCount||0)+1;
  const covers=[
   attacker.short+' stays close after the '+move+' and hooks '+defender.short+"'s far leg for the cover!",
   attacker.short+' follows the '+move+' with an immediate pin attempt on '+defender.short+'.',
   'After the '+move+', '+attacker.short+' presses '+defender.short+"'s shoulders down and hooks a leg.",
   attacker.short+' drops into a cover, keeping '+defender.short+' down after the '+move+'.',
   attacker.short+' hooks '+defender.short+"'s leg right after the "+move+' and waits for the count.',
   'The '+move+' left '+defender.short+' on the mat; '+attacker.short+' takes the cover.',
   attacker.short+' folds into a cover after the '+move+'. '+defender.short+' has to kick free.',
   attacker.short+' tries to keep '+defender.short+' pinned following the '+move+'.'
  ];
  line(M,covers[(s.coverNarrationCount-1)%covers.length],'count',
   {textureId:'earned-nearfall-cover'});
  line(M,'ONE!','count');line(M,'TWO!','count');
  // Keep exactly one original commentary RNG draw for the real kick-out.
  line(M,rnd(M,[
   defender.short+' lifts a shoulder before three!',
   'TWO AND A HALF! '+defender.short+' finds the escape!',
   'NO! '+defender.short+' kicks out at the last instant!',
   defender.short+' manages to lift a shoulder at two and a half!',
   'The count stops short of three! '+defender.short+' gets free!',
   'Shoulder up! '+defender.short+' survives the cover.',
   'A late kick-out from '+defender.short+' breaks the count!',
   'The referee signals two — '+defender.short+' has escaped!'
  ]),'crowd',{textureId:'earned-nearfall-kickout'});
  const late=M.nearfallAt.length===0&&M.crowd>=67;
  M.nearfalls++;lift(M,3+M.crowd*.05*(late?1.4:1));
  mark(M,'nf',side==='w');M.bonus+=late?8:4;
  return true;
 }
 return {PHASE_ENDS,make,get,storyTarget,phase,beat,recover,spotSetup,spotAfter,nearfall,earnedNearfall};
})();


const {brawlConditioning,Graph}=root.OfficeMatchGraph.install({
  get D(){return D},
  get Psy(){return Psy},
  get clamp(){return clamp},
  get fill(){return fill},
  get lift(){return lift},
  get mark(){return mark},
  get noCountout(){return noCountout},
  get phaseFor(){return phaseFor},
  get pinText(){return pinText},
  get referee(){return referee},
  get regularBigMoment(){return regularBigMoment},
  get say(){return say},
  get spot(){return spot},
  get structureCommentary(){return structureCommentary},
  get vic(){return vic}
});

// MP10: shared fuzzy psychology at the actual live decision boundaries.
// Versioned opt-in: existing matches and traditional layouts retain their
// original RNG and behaviour. These are preferences, not legal permissions.
let liveModel;
function livePsychology(M,side='w'){
 if(M.o?.livePsychologyVersion!==1||!root.OfficeSheets?.DIRECTOR?.active(M)||!['w','f'].includes(side)||!root.OfficePsychology)return null;
 const K=root.OfficePsychology,w=side==='w'?M.w:M.f;
 if(!liveModel){
  const family=(output,axis,values,weight)=>['low','medium','high'].map((grade,i)=>({id:output+'_'+axis+'_'+grade,output,value:values[i],weight,when:[axis+'.'+grade]}));
  liveModel=K.createModel({curves:{...K.workerCurves,consent:[35,60,85],stamina:[25,55,80],morale:[30,55,80]},outputs:['obedience','improvisation','frustration'],rules:[
   ...family('obedience','consent',[15,55,95],3),...family('obedience','professionalism',[25,60,90],2),
   ...family('obedience','ego',[85,55,25],1),...family('obedience','morale',[30,55,80],1),
   ...family('improvisation','ringPsychology',[15,55,90],3),...family('improvisation','stamina',[15,55,90],2),
   ...family('improvisation','professionalism',[30,60,85],1),
   ...family('frustration','ego',[15,50,90],2),...family('frustration','stamina',[85,50,15],2),
   ...family('frustration','consent',[90,50,10],2),...family('frustration','morale',[85,50,15],1),
   {id:'frustration_existing_resentment',output:'frustration',value:90,weight:2,when:['context.resentment']}
  ]});
 }
 const values={...K.workerInputs(w),consent:side==='w'?M.sheet.workerConsent:M.sheet.opponentConsent,
  stamina:side==='w'?M.wSt:M.fSt,morale:w.morale};
 const cues=side==='w'&&M.resent?{'context.resentment':1}:{};
 return {v:1,side,values,...liveModel.evaluate(values,cues)};
}
function liveObedienceDelta(M,id){
 const p=livePsychology(M);if(!p)return 0;
 const s=p.scores;
 // Tired wrestlers can prefer rest or an earlier safe finish without
 // treating fatigue as consent for a risky highlight. No new permissions.
 const condition=Number.isFinite(p.values.stamina)?(50-p.values.stamina)/10:0;
 const context=id==='slow'||id==='home'?Math.max(0,condition):
  id==='pickup'||id==='big'?-Math.max(0,condition):0;
 return Math.max(-12,Math.min(12,Math.round((s.obedience-50)*.18-(s.frustration-50)*.12+context)));
}
// The same physical baseline and fatigue deduction apply to both workers.
 // Manager preparation and a witnessed ambush remain side-specific.
 function startingStamina(worker,adjust=0){
  return clamp(100-(Number.isFinite(worker?.fatigue)?worker.fatigue:0)*.7+adjust);
 }
 // Gear and knock choices are presentation state, separate from new match injuries.
function gearPlan(o){
 const s=o.sheet,flags=s?.flags||{},choice=id=>s?.decided?.findLast(d=>d.situation===id)?.id,lines=s?.entrance||[];
 const gear=flags.gearChoice||(lines.some(l=>l.includes('spare gear, which is two sizes too small'))?'borrow_tight':lines.some(l=>l.includes('spare gear. It says'))?'borrow':choice('gear'));
 const knock=flags.knockChoice||choice('still_hurting')||choice('hurt');
 const brown={};for(const side of ['w','f'])if(lines.some(l=>l.startsWith(o[side].short+' comes out in the brown trunks')))brown[side]=true;
 return {gear:gear||null,contrast:flags.gearContrast||choice('same_gear')||null,knock:knock||null,part:flags.knockPart||(knock?'lower back':null),brown};
}
// Derive the visual prop from the signed, already-resolved entrance story.
 // Legacy sheets use their recorded narration; no second random roll.
 // A legacy sheet stores the exact resolved story, including every
 // substitution of the wrestler's short name. Match the canonical
 // catalogue at runtime (the room module loads after this script).
 // Explicit signed flags remain authoritative; never roll again.
 function authoredEntranceOutcome(o,side,line){
  const room=root.OfficeRoom,name=o[side]?.short;
  if(!room||typeof name!=='string'||!name||typeof line!=='string')return null;
  const events=[...Object.values(room.DAFT||{}),...Object.values(room.DAFT_OWN||{}),...Object.values(room.DAFT_MORE||{}).flat()];
  const results=new Set();
  for(const event of events)for(const ok of [true,false]){
   const template=ok?event?.yes:event?.no;
   if(typeof template==='string'&&template.replaceAll('{W}',()=>name)===line)results.add(ok);
  }
  return results.size===1?[...results][0]:null;
 }
 function selectedEntranceStories(o){
  const chosen={},flag=o.sheet?.flags?.entranceStunt;
  if(typeof flag?.line==='string'&&['w','f'].includes(flag.side)){
   chosen[flag.side]={line:flag.line,ok:typeof flag.ok==='boolean'?flag.ok:authoredEntranceOutcome(o,flag.side,flag.line)};
  }
  for(const line of o.sheet?.entrance||[]){
   const matches=['w','f'].filter(side=>!chosen[side]&&authoredEntranceOutcome(o,side,line)!==null);
   if(matches.length===1){const side=matches[0];chosen[side]={line,ok:authoredEntranceOutcome(o,side,line)};}
  }
  return chosen;
 }
 function entrancePropPlan(o){
  const result={},selected=selectedEntranceStories(o);
  const rules=[
   ['jury',/bingo jury|women from the bingo/],['clock',/clocking-in machine/],
   ['cards',/cue cards/],['clay_belt',/pottery class/],['bar_cart',/tiny bar|wheels the bar/],
   ['bell',/rings the brass bell/],['stone',/huge round stone|carries the stone/],
   ['masks',/little lucha masks|throws all thirty masks/],['mic',/takes the microphone/],
   ['pawns',/eight pawns/],['spanner',/with a spanner|tightens the last turnbuckle/],
   ['trainees',/five trainees|four trainees bump|blows the whistle/],['letter',/brown envelope/],
   ['dog',/Hammer|night watchman’s (?:dog|Alsatian)/],['umbrella',/under (?:a black|the) umbrella/],
   ['stopwatch',/steward times it|timekeeper.*splits|timekeeper calls forty-two/],
   ['pallet',/pallet truck/],['hymn',/parish hymn board/],['pony',/Shetland pony/],
   ['phone',/ringing phone/],['flint',/strikes flint|strikes the flint/],
   ['static',/Van de Graaff generator/],['invoice',/itemised invoice/],['padlock',/pick(?:s)? a padlock|pick the padlock/],
   ['bag',/kit bag|front doors from the car park/],['script',/tears a script|tear the script/],
   ['pencil',/carpet-tube pencil/],['tellies',/wall of twelve (?:rescued|old) tellies/],
   ['steps',/four trainees (?:carrying|with) the ring steps/],['compass',/compass bearing/],
   ['lamp',/standard lamp/],['double',/double in (?:matching )?silver lapels/],
   ['notice',/“Seized” notice/],['deck',/cut the deck|offers the deck/],
   ['cushion',/velvet cushion/],['children',/bowing children|Saturday class’s guard/],
   ['globe',/papier-mâché globe/],['whistle',/guard’s whistle|Last Train is delayed/],
   ['foam',/adds the catalyst/],['hi_vis',/in hi-vis/],['boxes',/wall of (?:stacked cardboard )?boxes/],
   ['choir',/community choir|Legion choir|three men from the Legion/],['witness',/witness from the bowls club/],
   ['deckchair',/strapped into a deckchair/],['clapper',/clapperboard/],['scales',/bathroom scales/],
   ['coat',/pinstripe coat|turn the coat inside out/],['skip_rope',/skips (?:rope|down the aisle)/],
   ['scorecards',/scorecards read|front row holds up nine/],['clipboard',/clipboard/],
   ['fairy',/fairy-light jacket|jacket of cyan fairy lights/],['timer',/sand timer/],['contract',/clause fourteen/],
   ['gavel',/“All rise”/],['hod',/old hod|walks out with the hod/],['notebook',/(?:little|small) black notebook/],
   ['stop_go',/stop-go board/],['flipchart',/flipchart/],['bugle',/Legion bugler/],
   ['carpet',/red carpet/],['crier',/town crier/],['chair',/folding chair/],
   ['ice',/bucket of ice/],['bmx',/nephew’s BMX/],['badger',/leisure centre badger/],
   ['conga',/leads a conga|starts a conga/],['flask',/tartan flask/],['pigeon',/racing pigeon/],
   ['standard',/Legion standard/],['measure',/builder’s tape|measures the ring/],
   ['inspection',/stands for inspection/],['intro_card',/introduced from a typed card|hands over a typed introduction/],
   ['banner',/niece’s homemade banner|burst through the banner/],['flapjacks',/flapjacks/],
   ['handbell',/behind a (?:tolling|ringing) handbell/],['ladder',/preaches from a stepladder|climbs a stepladder/],
   ['shirts',/lad flogs T-shirts|lad flogging T-shirts/],['litter',/on a litter/],
   ['chain',/holding a length of chain|with a chain/],['scooter',/mobility scooter/],
   ['diagram',/laminated diagram|attempts to show a slideshow/],['stickers',/hands out.*stickers/],
   ['watering',/blesses the front row with a watering can/]
  ];
  const classify=(line,side,ok)=>{
   const body=String(line).startsWith(o[side].short+' ')?String(line).slice(o[side].short.length+1):String(line);
   const r=rules.find(([,re])=>re.test(body));if(!r)return;
   const kind=r[0],failed=ok===false;
   const persist=kind==='dog'?/sits at ringside/.test(line):kind==='pigeon'?/lighting rig/.test(line):['stone','flipchart','timer','cushion'].includes(kind)||kind==='notice'&&!failed||kind==='badger'&&/stuck/.test(line);
   result[side]={kind,ok:ok??null,persist:!!persist,line};
  };
  for(const [side,story] of Object.entries(selected))classify(story.line,side,story.ok);
  for(const line of o.sheet?.entrance||[]){const side=['w','f'].find(s=>line.startsWith(o[s].short+' '));if(side&&!selected[side]&&!result[side])classify(line,side,null);}
  return result;
 }
// Choreography is derived from the signed story, never rerolled.
function entranceScriptPlan(o,props){
 const result={},selected=selectedEntranceStories(o);
 const special=[
  ['fire_doors',/fire doors as every car|walks in through the fire doors/],
  ['rope_descent',/slides down the PE climbing rope|swings a leg over the balcony rail/],
  ['sunrise',/caretaker eases the lights up|dimmer goes straight to full/],
  ['encore',/enters, bows(?: grandly)?,? and exits/],
  ['bell_intro',/steps through the curtain.*(?:ring of the bell|rings the bell)/],
  ['phone_torches',/sky of phone torches|calls for phone torches/],
  ['copy_walk',/perfect copy of the opponent’s entrance|copies the opponent’s entrance/],
  ['wall_bars',/along the wall bars/],
  ['silent_walk',/total silence under the full strip lights|asks for silence/],
  ['foghorn',/foghorn/],['human_steps',/big lads(?:’ backs| and backflips|.*staircase)|staircase of crouched big lads/],
  ['diagonal',/forty-one degrees/],['projector',/projector beam|single projector beam/],
  ['orange_torches',/orange-wrapped torches|rookies’ torches/],
  ['beat_lights',/flicks the lights bang on the beat|flickering lights/],
  ['count_steps',/counts each step|thirty-eight counted steps/],
  ['stars',/colander stars/],['abseil',/climbing wall/],
  ['statues',/freezes every ten steps|freezes mid-aisle/],
  ['blackout_torch',/clicks their fingers\. Off go the lights/],
  ['blackout',/hall plunged into darkness|clicks their fingers and the hall goes black/],
  ['smoke',/emerges through a wall of smoke/],
  ['brown_trunks',/comes out in the brown trunks/],
  ['handshakes',/shakes hands with the (?:entire )?front row/],
  ['icecream',/ice cream van parked|enters to the van’s chime/],
  ['crowd_entry',/stands up in row F|goes to stand up from row F/]
 ];
 const read=(side,line,ok)=>{
  const rule=special.find(([,re])=>re.test(line)),prop=props[side];
  if(!rule&&prop?.line!==line)return;
  const failed=ok===false||ok==null&&/turns out|instead|nothing|stuck|wrong|fails|will not|does not|goes off|comes off|snaps|jams|mishears|stalls|nobody calls|cannot|halfway.*(?:locks|stops)|flickers/.test(line);
  const kind=rule?.[0]||prop.kind;
  // Older sheets can lack the explicit success flag; these lighting
  // failure stories have unambiguous authored wording.
  const lightingFailure=kind==='blackout_torch'||kind==='smoke'&&/fire alarm/.test(line)||kind==='blackout'&&/come back on early/.test(line)||kind==='sunrise'&&/dimmer goes straight to full/.test(line)||kind==='projector'&&/road-safety cartoon/.test(line)||kind==='stars'&&/lamp tips over/.test(line)||kind==='orange_torches'&&/batteries die/.test(line)||kind==='beat_lights'&&/flickering lights/.test(line)||kind==='fairy'&&/only one sleeve/i.test(line);
  const costumeFailure=kind==='chain'&&/catches on the curtain rail/.test(line)||kind==='brown_trunks'&&/not been kind to the elastic/.test(line)||kind==='coat'&&/one sleeve sticks/i.test(line)||kind==='badger'&&/is stuck/.test(line)||kind==='hi_vis'&&/tripping/.test(line);
  const costumeSuccess=kind==='chain'&&/does nothing with it/.test(line);
  const handheldFailure=kind==='mic'&&/microphone was off/.test(line)||kind==='letter'&&/raffle bucket/.test(line)||kind==='phone'&&/keeps ringing/.test(line)||kind==='deck'&&/pockets the lot/.test(line)||kind==='script'&&/laminated/.test(line)||kind==='contract'&&/bouncy-castle/.test(line)||kind==='intro_card'&&/do not read this line aloud/.test(line)||kind==='clipboard'&&/eleven hazards/.test(line)||kind==='masks'&&/first four seconds/.test(line)||kind==='stickers'&&/Beleive/.test(line)||kind==='flapjacks'&&/rock hard/.test(line)||kind==='watering'&&/not pleased/.test(line)||kind==='flask'&&/It is soup/.test(line);
  const handheldSuccess=kind==='intro_card'&&/every figure exact/.test(line);
  result[side]={kind,ok:ok??(costumeSuccess||handheldSuccess||!(failed||lightingFailure||costumeFailure||handheldFailure||kind==='diagram'&&/holiday photos/.test(line))),line};
 };
 for(const [side,story] of Object.entries(selected))read(side,story.line,story.ok);
 for(const line of o.sheet?.entrance||[]){const side=['w','f'].find(s=>line.startsWith(o[s].short+' '));if(side&&!selected[side]&&!result[side])read(side,line,null);}
 return result;
}
// Existing fatigue and crowd changes are already settled by the promo engine.
// This plan carries their visible provenance without creating a second injury.
function promoContractPlan(o){
 const p=o.promo||{},a=p.ambush||{},decision=id=>o.sheet?.decided?.findLast(d=>d.situation===id)?.id;
 const attack=a.attack||p.path?.[1]?.id,opponentHurt=p.format==='ambush'&&Number(p.opponentHurt)>0;
 return {w: p.format==='ambush'?(a.selfHurt?'wrist':a.fought||p.brawl?'ribs':null):null,
  f:opponentHurt?(attack==='hold'?'arm':'ribs'):null,
  mind:p.format==='ambush'&&!opponentHurt&&attack==='stare',
  style:p.style||null,promise:p.promise?.type||null,
  scruples:decision('scruples')||null,protect:decision('protect')||null,
  job:decision('wont_job')||null,rehearsal:decision('car_park')||null};
}
function create(o){
 const gear=gearPlan(o);
 const r=mulberry(o.seed||Date.now());
 const w=o.w,f=o.f,p=o.p,plan=D.PLANS[o.plan.game]||D.PLANS.story,slot=D.SLOTS[o.slot]||D.SLOTS.mid;
 const ego=w.ego,talk=o.plan.talk||'none',leash=o.plan.leash||'script',prep=o.preparation||{};
 let comply=48+w.pro*.32+w.loyal*.12+w.morale*.1-ego*.3;
 if(leash==='script')comply+=ego>=75?2:14;
 if(Number.isFinite(o.memory?.trust))comply+=(o.memory.trust-60)*.24;
 if(o.sheet?.signed)comply+=(o.sheet.workerConsent-60)*.28;
 if(prep.psych)comply+=Math.min(6,prep.psych*1.3);if(talk==='money')comply+=15;if(talk==='fire')comply-=ego>=75?18:9;if(talk==='calm')comply+=4;
 comply=clamp(Math.round(comply),12,96);
 let crowd=22+w.heat*.27+(o.feudHeat||0)*.28+slot.crowd+p.reach*.06+(talk==='fire'?5:0)+(o.blowoff?8:0)+Math.min(3,(prep.mic||0)*.75)+(o.promo?.crowdShift||0);
 const fit=(p.likes===o.plan.game?2.5:0)+(D.STYLE_PLAN[w.style]===o.plan.game?3:0)+(D.STYLE_PLAN[f.style]===o.plan.game?1.5:0)+Math.min(4,(prep.ring||0)*.95)+Math.min(3,(prep.psych||0)*.6);
 let riskMul=plan.risk*(talk==='calm'?.7:talk==='fire'?1.2:1)*(o.flags?.pushThrough?1.4:1)*(1-Math.min(.22,(prep.safe||0)*.05));
 if(o.sheet?.signed)riskMul*=1+Math.max(0,60-o.sheet.opponentConsent)*.002;
 const minutes=o.minutes||slot.mins;
 const stretchStart=.78,nf=1+(minutes>=15?1:0)+(r()<.5?1:0);
 const nearfallAt=Array.from({length:nf},(_,i)=>stretchStart+(.95-stretchStart)*(i+.5)/nf);
 const reactions=talkReaction(w,talk);
 const M={v:1,r,w,f,p,o,plan,planId:o.plan.game,leash,talk,len:minutes*60,minutes,t:0,stage:'entrance',phase:null,
  crowd:clamp(Math.round(crowd),5,88),crowdStart:0,crowdPeak:0,crowdSum:0,lastCrowdBand:null,
  wSt:startingStamina(w,talk==='calm'?6:0),fSt:startingStamina(f,-(o.promo?.opponentHurt||0)),mom:0,comply,listen:clamp(comply+(leash==='free'?10:0),15,97),resent:leash==='script'&&ego>=75&&(o.memory?.trust??60)<78,
  fit,riskMul,mode:null,calls:3,callsUsed:[],ignored:0,offScript:null,scriptChecks:0,scriptHits:0,
  qSum:0,qN:0,bonus:0,spots:0,spotHits:0,botches:0,nearfalls:0,nearfallAt,
  injury:0,injuryPart:null,workingHurt:false,foeHurt:false,foeInjuryPart:null,stiff:false,shortened:false,
  offered:{},decision:null,outcome:'booked',refused:false,
  adj:{trust:0,heat:0,morale:0,rep:0,purseMul:1,otherTrust:0,loyal:0},
  queue:[],log:[],done:false,hints:{},reaction:reactions,prep:prep};
 M.lightingPlan=lightingPlan(o);
 M.ringPlan=ringPlan(o);
 M.gearPlan=gear;
 M.entranceProps=entrancePropPlan(o);
 M.entranceScripts=entranceScriptPlan(o,M.entranceProps);
 M.promoContract=promoContractPlan(o);
 M.story=Psy.make(M);
 if(gear.knock==='sell'&&!(o.sheet?.signed&&['arm','leg','back','ribs'].includes(o.sheet.finishTarget)&&['submission_defeat','injury_gives','sub_injured_limb'].includes(o.sheet.finishRoute)))M.story.target=gear.part==='left hamstring'?'left knee':gear.part;
 if(gear.knock==='around'||gear.knock==='rest')M.riskMul*=.7;
 if(o.sheet?.signed)M.sheet=JSON.parse(JSON.stringify(o.sheet));
 Graph.init(M);
 root.OfficeSheets?.DIRECTOR?.init(M);
 if(root.OfficeSheets?.DIRECTOR?.active(M))M.structureSpoken={};
 M.crowdStart=M.crowd;M.crowdPeak=M.crowd;
 return M;
}
function talkReaction(w,talk){
 const n=w.short;
 if(talk==='none')return null;
 if(talk==='calm')return w.morale<50||w.fatigue>40?`${n} breathes out. "Yeah. Steady. Got it."`:w.ego>=75?`${n} looks at you like you’ve said something obvious.`:`${n} nods. Focused.`;
 if(talk==='fire')return w.ego>=75?`${n} is already bouncing on the spot. This could go either way.`:w.morale<45?`${n} manages a half-smile. Something’s there.`:`${n} slaps the wall twice. Ready to go.`;
 if(talk==='money')return w.ego>=70?`${n}’s jaw tightens. "Understood." It isn’t.`:w.pro>=80?`${n} shrugs. "I always follow the layout."`:`${n} nods quickly and looks at the floor.`;
 return null;
}
function phaseFor(frac,M){const ends=Psy.PHASE_ENDS[M?.planId]||Psy.PHASE_ENDS.story;return PHASES.find((p,i)=>frac<ends[i])||PHASES[4]}
// The whole match's witnessed actions. A tag match archives each legal pairing's
// events (stamped with its segment) when the legal wrestlers change; a singles
// match has no archive, so this is exactly graph.events.
function matchEvents(M){const g=M.graph||{};return g.archive?.length?[...g.archive,...(g.events||[])]:(g.events||[]);}
// Grade observed, mechanically connected offence and actual dramatic payoffs.
// Never infer good wrestling from spot counts, named moves alone or the match plan.
function constructionOf(M){
 const g=M.graph||{},actions=matchEvents(M).filter(e=>Graph.A[e.id]&&e.preControl);
 let linkedPairs=0,threeBeatSequences=0,staleRepetitions=0,lastLinked=false;
 for(let i=0;i<actions.length;i++){
  const event=actions[i],prev=actions[i-1];
  const linked=!!(prev&&prev.control===event.preControl&&
   prev.preControl===prev.control&&event.preControl===event.control&&
   event.t>=prev.t&&event.t-prev.t<=30&&prev.seg===event.seg&&
   Graph.A[prev.id].next.some(([to])=>to===event.id));
  if(linked){linkedPairs++;if(lastLinked)threeBeatSequences++;}
  lastLinked=linked;
  if(actions.slice(Math.max(0,i-7),i).filter(x=>
   x.id===event.id&&x.preControl===event.preControl).length>=2)
   staleRepetitions++;
 }
 const history=g.history||[],pressureIndex=history.findIndex(x=>['cutoff','control','limb_work'].includes(x));
 const hopeIndex=history.findIndex((x,i)=>i>pressureIndex&&['hope','denial'].includes(x));
 const comeback=history.findIndex((x,i)=>i>hopeIndex&&['comeback','resurgence'].includes(x));
 // Tag bouts earn their comeback credit from the tag event tape instead
 // of a scheduled singles arc. Avoid double-counting the same story.
 const earnedComeback=!M.tagConstruction&&pressureIndex>=0&&hopeIndex>pressureIndex&&comeback>hopeIndex;
 const workedDamage=Number.isFinite(g.matchDamage)?g.matchDamage:(g.damage?.w||0)+(g.damage?.f||0);
 const focusedWork=workedDamage>=3;
 const opportunities=Math.max(1,actions.length-1);
 // Ratios make longer matches no more valuable than shorter, well-built ones.
 // A cap protects the five-star scale and keeps raw ringcraft decisive.
 let score=actions.length<5?0:
  Math.min(.22,linkedPairs/opportunities*.28+
   threeBeatSequences/Math.max(1,actions.length-2)*.18)+
  (focusedWork?.07:workedDamage>0?.03:0)+(earnedComeback?.08:0)-
  Math.min(.18,staleRepetitions*.025);
 score=Math.round(clamp(score,-.2,.37)*1000)/1000;
 return {linkedPairs,threeBeatSequences,staleRepetitions,focusedWork,
  workedDamage,earnedComeback,actions:actions.length,score};
}
// Credit landed, technically clean high-risk offence rather than granting
// unearned stars for a showy match plan or an unsuccessful/aborted attempt.
// One wrestler cannot inflate a rating by repeating the same spot ten times;
// the bounded score is proportional to ringcraft and safe execution.
// An archived tag action belongs to the wrestler who actually performed
// it, not to whichever partner happens to be legal at the bell.
function actionPerformer(M,e){
 const side=e.preControl;
 if(!['w','f'].includes(side))return null;
 const id=e.participants?.[side];
 if(id&&M.o?.teams){
  const team=M.o.teams[side==='w'?0:1];
  return team?.members.find(w=>w.id===id)||null;
 }
 return M[side];
}
function spectacularExecutionOf(M){
 let sum=0;const credited=new Set();
 for(const e of matchEvents(M)){
  const n=Graph.A[e.id];
  if(!n?.risk||n.reverse||n.blockOf||
     !['aerial','springboard','dive','lucha','corner','outside','superplex'].includes(n.family))
   continue;
  if(e.aerialResolution&&e.aerialResolution!=='landed')continue;
  if(e.grappleResolution&&e.grappleResolution!=='landed')continue;
  if(e.contactResolution&&e.contactResolution!=='landed')continue;
  const performer=actionPerformer(M,e);
  if(!performer)continue;
  const key=e.preControl+':'+e.id;
  if(credited.has(key))continue;
  credited.add(key);
  const craft=clamp(((performer.ring||60)+(performer.safe||60)-110)/70,0,1);
  const trained=performer.style==='Spectacle'?1.25:1;
  const planFit=M.planId==='spots'?1.2:1;
  sum+=(.05+.12*craft)*trained*planFit;
 }
 return Math.round(Math.min(.45,sum)*1000)/1000;
}
// Every match plan earns its quality through actual recent ring work.
// A successful plan has a distinct identity, never a guaranteed flat score.
// The last three minutes of events matter so a hot opening cannot carry a
// tired, repetitive finishing stretch. Unique landed moves only.
function earnedPlanQuality(M){
 const plan=M.planId;
 const caps={story:3.5,spots:4.25,technical:4,brawl:3.5,safe:1.5};
 if(!Object.prototype.hasOwnProperty.call(caps,plan))return 0;
 // The original graph also contains genuine, narrated core techniques
 // without catalogue-family labels. Include only hand-reviewed, physically
 // completed actions; not entry setups, pose/stall nodes or generic resets.
 const core={
  technical:['lockup','headlock','wristlock','arm_wringer','waistlock',
    'hammerlock','mat_takedown'],
  spots:['aerial_attack','springboard_strike','missile_dropkick','high_crossbody'],
  brawl:['clothesline','body_shot','stiff_forearm','floor_brawl',
    'corner_strikes','short_arm_lariat'],
  story:['hope_elbows','hope_cutoff','dramatic_rally','target_hold','target_strike'],
  safe:['wristlock','headlock','mat_hold','clean_break','target_hold','mat_takedown']
 };
 const seen=new Set(),start=M.t-180;let earned=0;
 const build=['cutoff','control','limb_work','hope','denial','comeback','resurgence',
  'nearfall','false_finish','escalation','submission_battle','fighting_spirit'];
 // This is the current pairing's contribution to each simulation tick,
 // not an end-of-match rating component. Prior work is already retained
 // in qSum; carrying it across a tag would reward a new pairing for
 // earlier work and also change the crowd-driven action policy.
 for(const e of M.graph?.events||[]){
  if(e.t<start||e.t>M.t||!['w','f'].includes(e.preControl))continue;
  const n=Graph.A[e.id];
  if(!n||(!n.family&&!core[plan].includes(e.id))||n.reverse||n.counterOf||n.blockOf||
     (e.aerialResolution&&e.aerialResolution!=='landed')||
     (e.grappleResolution&&e.grappleResolution!=='landed')||
     (e.strikeResolution&&e.strikeResolution!=='landed')||
     (e.contactResolution&&e.contactResolution!=='landed'))continue;
  const worker=actionPerformer(M,e),key=e.preControl+':'+e.id;
  if(!worker||seen.has(key))continue;
  let gain=0;
  switch(plan){
   case 'technical':
    if(['chain','submission','suplex','ground','rest','neck'].includes(n.family)||
       core.technical.includes(e.id))
     gain=(n.family?1.15:.65)*clamp(((worker.ring||0)-40)/50,.2,1);
    break;
   case 'spots':
    if((n.risk&&['aerial','springboard','dive','lucha','corner','outside','superplex'].includes(n.family))||
       core.spots.includes(e.id))
     gain=(n.family?2.8:1.1)*clamp(((worker.ring||0)+(worker.safe||0)-100)/60,0,1);
    break;
   case 'brawl':
    if(['strike','running','power','outside','corner','rope'].includes(n.family)||
       core.brawl.includes(e.id))
     gain=(n.family?1.05:.35)*clamp(((worker.ring||0)+(worker.psych||0)-85)/95,.25,1);
    break;
   case 'story':
    // An actual move must support a heat, hope, comeback or late pay-off.
    // Merely reaching the scheduled story arc earns nothing on its own.
    if(build.includes(e.arc))
     gain=(n.family?.9:.6)*clamp(((worker.psych||0)+(worker.ring||0)-85)/95,.25,1);
    break;
   case 'safe':
    // The deliberate low-ceiling plan values genuinely manageable work;
    // dangerous aerials and long, punishing high-cost moves cannot count.
    if(!n.risk&&(n.cost??0)<=2.2&&
       (['chain','rest','ground','pin','submission','strike','neck'].includes(n.family)||
        core.safe.includes(e.id)))
     gain=(n.family?.55:.3)*clamp(((worker.safe||0)-35)/55,.2,1);
    break;
  }
  if(gain>0){seen.add(key);earned+=gain;}
 }
 // 'Keep it safe' retains its existing -2 quality baseline: choosing it
 // still trades spectacle and ceiling for lower risk and stamina cost.
 const base=plan==='safe'?(M.plan?.qual??-2):0;
 return Math.round((base+Math.min(caps[plan],earned))*1000)/1000;
}
// The rating, itemised: what each part added to (or took off) the stars. stars() is their sum.
function starParts(M){
 if(!M.qN)return [];
 const avgCrowd=M.crowdSum>0?clamp(M.crowdSum/M.qN,0,100):M.crowd;
 // The sustained wrestling quality is decisive; crowd and false finishes
 // contribute modestly rather than turning routine good work into classics.
 const parts=[['work','The wrestling',2.55+(M.qSum/M.qN-60)*.095],['moments','Big moments',M.bonus/M.qN*.095],
  ['crowd','The crowd',(avgCrowd-65)*.004+(M.crowdPeak-65)*.002],['nearfalls','Near falls',Math.min(2,M.nearfalls)*clamp((avgCrowd-40)/45,0,1)*.08],['botches','Mistakes',-M.botches*.25]];
 if(M.shortened)parts.push(['short','Cut short',-.45]);
 if(M.sheetAdj)parts.push(['layout','The agreed layout',M.sheetAdj]);
 const execution=spectacularExecutionOf(M);
 if(execution)parts.push(['showcase','Clean high-risk execution',execution]);
 const construction=constructionOf(M);
 if(construction.score)parts.push(['psychology','Sequences and psychology',construction.score]);
 if(M.tagConstruction?.parts)parts.push(...M.tagConstruction.parts);
 return parts;
}
function stars(M,final=false){
 if(!M.qN)return 0;
 let s=starParts(M).reduce((t,p)=>t+p[2],0);
 if(M.outcome==='nc')s=Math.min(s,1.5);
 if(M.outcome==='dq')s=Math.min(s,2.5);
 if(!final){const frac=Math.min(1,M.t/M.len);s=s*(.6+.4*frac);}
 return clamp(Math.round(s*4)/4,0,5);
}

/* ---- the main loop ---- */
function next(M){
 while(!M.queue.length&&!M.decision&&!M.done)simulate(M);
 return M.queue.shift()||null;
}
function simulate(M){
 // A disqualification called during the match (the referee, or a run-in caught at ringside) ends it now.
 if(M.dqCall&&M.stage==='live'&&M.outcome==='booked'){M.outcome='dq';M.stage='finish';}
 if(M.stage==='entrance')return entrances(M);
 if(M.stage==='finish')return finish(M);
 if(M.stage==='over'){M.done=true;return}
 if(M.stage==='live'&&!M.crowdOpeningDone){M.crowdOpeningDone=true;if(crowdOpening(M))return;}
 if(M.stage==='live'&&lightingLive(M))return;
 tick(M);
}
// Signed backstage choices are staged incidents, not graph moves or
// additional competitors. No new RNG draw or change to the booked winner.
function crowdPlan(M){
 const s=M.o.sheet,flags={...s?.flags},decisions=s?.decided||[];
 // Older signed sheets already contain the player's choices.
 const choice=id=>decisions.findLast(d=>d.situation===id)?.id;
 if(!flags.crowdHeckler){
  const h=choice('heckler'),follow=choice('heckler_back');
  if(h==='use')flags.crowdHeckler=follow==='stare'?'stare':follow==='bump'?'bump':'work';
  else if(h==='move'||h==='ignore')flags.crowdHeckler=h;
 }
 if(choice('heckler_back')==='security')flags.crowdHecklerSecurity=true;
 // Old signed sheets cannot distinguish the two seeded Nan outcomes.
 // Preserve the ringside seat without inventing a hit or a heckle.
 if(!flags.crowdFamily){const f=choice('family');if(f)flags.crowdFamily=f==='nan'?'nan_seated':f;}
 if(!flags.crowdFilming)flags.crowdFilming=choice('filming');
 if(!flags.crowdLocalLad){
  const local=choice('local_lad'),move=choice('lad_move');
  if(local==='ringside')flags.crowdLocalLad='ringside';
  else if(local==='finish')flags.crowdLocalLad=move==='shove'?'shove':'point';
 }
 return flags;
}
function crowdBeat(M,role,beat,text,at=M.t,big=false){
 say(M,text,big?'crowd':'story',{at,big,pause:1,crowdIncident:{role,beat}});
}
function crowdReceipt(M,role,choice,actual=choice,at=M.t){(M.crowdIncidents??=[]).push({role,choice,actual,at});}
function crowdEntrances(M){
 const q=crowdPlan(M),f=q.crowdFamily,phone=q.crowdFilming;
 if(f){
  crowdBeat(M,'nan','show_sign',M.w.short+'’s nan is in the crowd with a handmade sign.',0);
  if(f==='wave')crowdBeat(M,'nan','family_wave',M.w.short+' waves to the family in the front row. Nan raises her sign.',0,true);
  if(f==='nan_tap'){
   crowdBeat(M,'nan','nan_approach',M.f.short+' steps over towards Nan by the timekeeper for the agreed bit of comedy.',0);
   crowdBeat(M,'nan','nan_tap','Nan gives '+M.f.short+' a theatrical little tap with the sign. The front row love it!',0,true);
  }
  if(f==='nan_heckle')crowdBeat(M,'nan','nan_heckle','Nan has spotted the promoter. She is heckling them by name, never mind the wrestlers!',0,true);
  crowdBeat(M,'nan','seat_sign','Nan settles back with her sign as the wrestlers prepare to start.',0);
  crowdReceipt(M,'nan',f);
 }
 if(phone){
  crowdBeat(M,'filmer','phone_on','Someone in row two has their phone up, filming the ring.',0);
  if(phone==='play')crowdBeat(M,'filmer','play_camera',M.w.short+' turns towards the phone and plays to the camera.',0,true);
  if(phone==='stop')crowdBeat(M,'filmer','phone_off','The steward asks the spectator to put the phone away. They do, for now.',0);
  crowdBeat(M,'filmer','seat_phone',phone==='stop'?'The spectator sits back down.':'The phone stays trained on the ring.',0);
  crowdReceipt(M,'filmer',phone);
 }
 if(q.crowdHeckler==='move'){
  crowdBeat(M,'heckler','move_back','Bobble Hat has been moved further back. He is still making himself heard.',0);
  crowdBeat(M,'heckler','exit','He settles in his new seat.',0);
  crowdReceipt(M,'heckler','move');
 }
}
function crowdOpening(M){
 const {crowdHeckler:h,crowdLocalLad:l,crowdFilming:phone,crowdHecklerSecurity:security}=crowdPlan(M);
 if(phone==='stop'){
  crowdBeat(M,'filmer','phone_second','He’s got a second phone! The spectator is filming again, from the second row.');
  crowdBeat(M,'filmer','seat_phone','The wrestlers carry on.');
 }
 if(h==='ignore'){
  crowdBeat(M,'heckler','heckle_only','Bobble Hat is on his feet giving them his opinion. Both wrestlers ignore him.');
  crowdBeat(M,'heckler','exit','He sits back down, still muttering.');
  crowdReceipt(M,'heckler','ignore');
 }
 if(h==='work'||h==='bump'){
  crowdBeat(M,'heckler','stand','The man in the bobble hat gets to his feet as '+M.w.short+' turns towards the front row.');
  if(h==='bump'){
   crowdBeat(M,'heckler','enter','The referee brings the cleared, rehearsed volunteer into the ring for the planned comedy spot.');
   crowdBeat(M,'heckler','bump',M.w.short+' gives a theatrical shove. Bobble Hat takes his rehearsed bump!',M.t,true);
   crowdBeat(M,'heckler','recover','He gets back to his feet. The referee checks he is all right.');
  }else crowdBeat(M,'heckler','work',M.w.short+' gestures back at the heckler. The front row laughs.',M.t,true);
  if(security)crowdBeat(M,'heckler','security','The promoter has stationed themselves beside Bobble Hat to keep him in his seat.');
  crowdBeat(M,'heckler','exit','The heckler returns to his seat. The wrestlers get back to business.');
  crowdReceipt(M,'heckler',h);
  if(security)crowdReceipt(M,'heckler','security');
 }
 if(l==='ringside'){
  crowdBeat(M,'local_lad','stand','The promoter’s local lad is introduced at ringside, with his own chair.');
  crowdBeat(M,'local_lad','exit','He sits down to watch, without getting involved.');
  crowdReceipt(M,'local_lad',l);
 }
 return M.queue.length>0;
}
function crowdFinish(M,step){
 const l=crowdPlan(M).crowdLocalLad;
 if(!['dropkick','missed','shove','point'].includes(l)||M.outcome!=='booked')return;
 // Clean or submission-only finishes cannot be credited to interference.
 const actual=(['win_clean','lose_clean'].includes(M.o.finish)||M.o.stip==='submission')&&l!=='point'?'point':l;
 const at=step().at;
 if(actual==='point'){
  crowdBeat(M,'local_lad','stand','The local lad gets to his feet at ringside.',at);
  crowdBeat(M,'local_lad','point','He points at '+M.f.short+' from outside the ropes. The crowd recognises him.',step().at,true);
 }else{
  crowdBeat(M,'local_lad','enter','The promoter’s rehearsed local lad steps into the ring for the agreed spot.',at);
  const text=actual==='dropkick'?'The local lad lands his rehearsed dropkick on '+M.f.short+'!':actual==='missed'?'The local lad misses his dropkick and lands on the mat. '+M.f.short+' steps clear.':'The local lad gives '+M.f.short+' the rehearsed shove.';
  crowdBeat(M,'local_lad',actual,text,step().at,true);
  if(actual==='dropkick'||actual==='missed')crowdBeat(M,'local_lad','land','The local lad lands on the canvas.',step().at);
  crowdBeat(M,'local_lad','recover','The local lad gets up and the referee clears the ring.',step().at);
 }
 crowdBeat(M,'local_lad','exit','The local lad returns to ringside. The wrestlers take the contracted finish.',step().at);
 crowdReceipt(M,'local_lad',l,actual,at);
}
function crowdAfter(M,step){
 if(crowdPlan(M).crowdHeckler!=='stare')return;
 const at=step().at;
 crowdBeat(M,'heckler','stand','After the bell, Bobble Hat gets to his feet again.',at);
 crowdBeat(M,'heckler','stare',M.w.short+' fixes him with a long stare. Bobble Hat finally falls silent.',step().at,true);
 crowdBeat(M,'heckler','exit','He sits back down. No contact, just a look.',step().at);
 crowdReceipt(M,'heckler','stare','stare',at);
}
// Resolve the signed presentation plan once; do not change graph or RNG.
function lightingPlan(o){
 const sheet=o.sheet,power=sheet?.flags?.arenaPower||sheet?.decided?.findLast(d=>d.situation==='power')?.id;
 const result={power:['on','torches','short'].includes(power)?power:null,w:null,f:null};
 for(const line of [...(sheet?.entrance||[]),...(sheet?.stunt?.line?[sheet.stunt.line]:[])]){
  const sides=['w','f'].filter(side=>o[side]?.short&&String(line).startsWith(o[side].short+' '));
  if(sides.length!==1)continue;
  if(/emerges through a wall of smoke\. So does the fire alarm/i.test(line))result[sides[0]]='smoke_alarm';
  else if(/emerges through a wall of smoke/i.test(line))result[sides[0]]='smoke';
  else if(/clicks their fingers and the hall goes black/i.test(line))result[sides[0]]='blackout';
  else if(/clicks their fingers\. Off go the lights/i.test(line))result[sides[0]]='torch';
 }
 return result;
}
function lightingSet(M,cue,text,at=M.t){
 M.lightingState=cue;
 say(M,text,'story',{at,pause:2,lightingCue:cue});
}
function lightingEntrance(M,side,text,kind,big=false){
 const cue=M.lightingPlan?.[side],prior=M.lightingState||'normal';
 if(cue)M.lightingState=cue;
 const story=M.entranceScripts?.[side]?.line;
 say(M,story?text+' '+story:text,kind,{at:0,big,...(cue?{lightingCue:cue}:{})});
 if(cue==='smoke')lightingSet(M,prior,'The entrance smoke drifts away as '+M[side].short+' reaches the ring.',0);
 if(cue==='smoke_alarm')lightingSet(M,prior,'The smoke has cleared and the alarm has been reset. The referee can finally get the match started.',0);
 if(cue==='blackout')lightingSet(M,prior,'The lights come back up. '+M[side].short+' is already in the ring.',0);
 if(cue==='torch')say(M,'The main lights have failed. The crew aim their torches at the ring.','story',{at:0,pause:2});
}
function lightingLive(M){
 if(M.lightingPlan?.power!=='on'||M.lightingState==='torch')return false;
 const progress=M.lightingProgress||0,thresholds=[.3,.34,.65,.69];
 if(progress>=thresholds.length||M.t<Math.ceil(M.len*thresholds[progress]/10)*10)return false;
 M.lightingProgress=progress+1;
 if(progress%2===0)lightingSet(M,'dim','The hall lights dip again. The ring is still visible; the wrestlers carry on.');
 else lightingSet(M,'normal','The lights come back to full strength. The crowd give the caretaker a cheer.');
 return true;
}
// Signed room outcomes, including legacy descriptions. No second gamble.
function ringPlan(o){
 const s=o.sheet,flags=s?.flags||{},choice=id=>s?.decided?.findLast(d=>d.situation===id)?.id,lines=s?.entrance||[];
 const corner=flags.softCorner||(lines.some(l=>l.startsWith('During the ring introductions the north-east corner gives way'))?'collapse':({avoid:'avoid',fix:'fixed',hold:'holds'})[choice('soft_corner')]);
 const rope=flags.topRope||({ground:'ground',carry_on:'carry_on',tighten:s?.limits?.ban?.includes('springboard')?'failed':'fixed'})[choice('ropes')];
 const bell=flags.ringBell||(lines.some(l=>l.includes('handle comes off')&&l.startsWith('The timekeeper strikes a saucepan'))?'broken_pan':lines.some(l=>l.startsWith('The timekeeper strikes a saucepan'))?'saucepan':choice('bell')==='shout'||lines.some(l=>l.startsWith('In the absence of a bell'))?'shout':null);
 const ref=flags.ringRef||choice('ref_question')||choice('ref_cover');
 return {corner:corner||null,rope:rope||null,bell:bell||null,ref:ref||null};
}
function ringBeat(M,kind,state,text){
 say(M,text,'story',{at:M.t,pause:2,ringCue:{kind,state}});
}
function ringIntroductions(M){
 const q=M.ringPlan||{};
 if(q.corner==='avoid')ringBeat(M,'corner','avoid','The road agent has marked the soft corner with a cone. Both wrestlers have been told to keep clear.');
 if(q.corner==='holds')ringBeat(M,'corner','holds','The crew check the soft corner one last time. It is holding.');
 if(q.corner==='collapse'){
  ringBeat(M,'corner','collapse','The north-east corner gives way during the introductions! Both wrestlers step back while the crew attend to it.');
  ringBeat(M,'corner','fixed','The damaged corner has been repaired and checked. Only now can the match start.');
 }
 if(q.corner==='fixed')ringBeat(M,'corner','fixed','The promoter has had the soft corner repaired. The ring has been checked.');
 if(['ground','failed','carry_on'].includes(q.rope))ringBeat(M,'rope',q.rope,q.rope==='carry_on'?'The top rope is visibly slack. They have been told about it, but the match goes ahead.':'The top rope is slack. The wrestlers have agreed to keep the action away from the ropes.');
 if(q.rope==='fixed')ringBeat(M,'rope','fixed','The top rope has been tightened. The referee checks its tension.');
 const descriptions={brief:'The stand-in referee has the finish written on his hand. He checks his notes before signalling.',trust:'The promoter’s nephew is officiating tonight, complete with his whistle.',three:'The stand-in holds up three fingers. He has been reminded how a fall is counted.',confused:'The stand-in rehearses the count on his fingers, gets to four and looks baffled. The wrestlers correct him before the bell.',steer:M.w.short+' gestures three fingers to the stand-in referee and talks him through the signals.',timekeeper:'The experienced timekeeper has put on the referee’s shirt. The nephew is at the bell desk instead.',mate:'The opponent’s experienced referee has arrived and is taking charge.'};
 if(descriptions[q.ref])ringBeat(M,'ref',q.ref,descriptions[q.ref]);
}
function gearIntroductions(M){
 const q=M.gearPlan||{},w=M.w.short,f=M.f.short;
 const knock={around:w+' is carrying a knock to the '+q.part+'. The wrestlers have agreed to work around it.',rest:w+' is still carrying that knock to the '+q.part+'. They are keeping the match on the ground.',sell:w+' is carrying a knock to the '+q.part+'. '+f+' knows which area they have agreed to work.',fine:w+' is carrying a knock to the '+q.part+' and has been told to walk it off.',again:w+' is still carrying the knock to the '+q.part+' from last time. No change to the plan.',strap:w+' has the sore '+q.part+' strapped up tonight.'};
 if(q.contrast)say(M,q.contrast==='tape'?'Red tape on '+w+'’s wrist is the only way to tell their gear apart.':M[q.contrast].short+' is wearing a spare set after both turned up in the same colour.','story',{at:0});
 if(knock[q.knock])say(M,knock[q.knock],'story',{at:0,pause:2});
}
function entrances(M){
 const fh=M.f.heat,wh=M.w.heat;
 if(M.lightingPlan?.power==='torches')lightingSet(M,'torch','The main lights are unreliable. The crew have set up the borrowed torches around the ring.',0);
 lightingEntrance(M,'f',`${M.f.name} comes out first. ${fh>=60?'Boos rain down.':'A smattering of jeers.'}`,'play');
 const pop=wh<30?'Polite applause. Not many know the name yet.':wh<55?'A decent reaction.':wh<75?`A big pop for ${M.w.short}.`:`The roof comes off for ${M.w.short}!`;
 lightingEntrance(M,'w',`Here comes ${M.w.name}. ${pop}`,wh>=75?'crowd':'play',wh>=75);
 if(M.lightingPlan?.power==='short')say(M,'The road agent has shortened the layout because the lights are unreliable. Get to the finish before they fail.','story',{at:0});
 // Identity is read-only presentation: no additional random draw, stat or finish change.
 if(M.o.identity?.stable&&M.o.identity?.manager)
  say(M,`${M.w.short} represents ${M.o.identity.stable}. ${M.o.identity.manager} is calling the shots tonight.`,'story',{at:0,who:'colour'});
 if(M.o.blowoff)say(M,'This is the end of the road for these two. Everyone here knows it.','story',{at:0});
 else if((M.o.feudHeat||0)>=35)say(M,'Bad blood here. These two have history.','story',{at:0});
 if(M.o.promo?.hook)say(M,M.o.promo.hook,'story',{at:0});
 const pc=M.promoContract||{};
 for(const side of ['w','f'])if(pc[side]&&(!M.o.teams||M[side].id===(side==='w'?M.o.promo?.team?.speaker:M.o.promo?.team?.theirSpeaker)||!M.o.promo?.team))say(M,M[side].short+' is still holding their '+pc[side]+' after the backstage confrontation.','story',{at:0,promoCue:{kind:'ambush_sell',side,part:pc[side]}});
 if(pc.mind&&(!M.o.teams||!M.o.promo?.team||M.w.id===M.o.promo.team.speaker&&M.f.id===M.o.promo.team.theirSpeaker))say(M,M.f.short+' keeps a wary eye on '+M.w.short+' after that warning backstage. No blow was struck.','story',{at:0,promoCue:{kind:'wary',side:'f'}});
 if(pc.style==='rally')say(M,M.w.short+' acknowledges the supporters who backed the earlier promo.','crowd',{at:0,promoCue:{kind:'rally',side:'w'}});
 if(pc.style==='challenge'||pc.style==='mindgames')say(M,M.w.short+' fixes their attention on the opponent after the exchange on the microphone.','story',{at:0,promoCue:{kind:'wary',side:'w'}});
 if(pc.style==='respect')say(M,M.w.short+' gives the opponent a brief nod before they start.','story',{at:0,promoCue:{kind:'respect',side:'w'}});
 if(pc.scruples==='they_first')say(M,'Road agent: '+M.f.short+' has been asked to take the first shortcut. We will see whether that happens.','story',{at:0,who:'runner'});
 if(pc.rehearsal==='yes'||pc.rehearsal==='corridor')say(M,'Road agent: they walked through the agreed finish backstage.','story',{at:0,who:'runner'});
 if(pc.protect==='comeback'||pc.job==='strong')say(M,'Road agent: a strong showing on the way to the agreed finish is part of tonight’s plan.','story',{at:0,who:'runner'});
 if(M.o.memory?.recall)say(M,M.o.memory.recall,'story',{at:0,who:'runner'});
 if(M.sheet?.signed)say(M,'Road agent: '+M.sheet.method+' match layout agreed. The finish is contracted; the action must be earned.','story',{at:0});
 if(root.OfficeSheets?.DIRECTOR?.active(M))say(M,'Tonight’s '+(STRUCTURE_LABELS[M.structureDirector.id]||'alternative')+' layout sets four intended objectives. They count only if actually performed.','story',{at:0,who:'runner'});
 const notes={
  grudge:'The talk is finished. These two have scores to settle, and neither wants to back down.',
  underdog:'There is a gulf in experience here, but a wrestling match is not won on paper.',
  chess:'Two technicians, one ring. This could come down to a single counter.',
  fight:'Neither wrestler is known for taking a backwards step.',
  showcase:'Keep an eye on the ropes tonight. A big risk could change everything.',
  fast:'The word from the dressing room is pace. Neither intends to stand still.',
  classic:'A straightforward contest on paper. The details will decide it.'
 };
 if(M.graph?.texture)say(M,notes[M.graph.texture],'story',{at:0,who:M.graph.texture==='fast'?'runner':'pbp'});
 if(M.reaction)say(M,M.reaction,'agent',{at:0,who:null});
 const prepared=Object.entries(M.prep).filter(([skill,v])=>v>=1.5).sort((a,b)=>b[1]-a[1])[0];
 if(prepared){const lines={ring:`Road agent: ${M.w.short}'s ring drills are evident in the opening exchanges.`,psych:`Road agent: ${M.w.short} looks composed after working on match psychology.`,safe:`Road agent: ${M.w.short} has drilled the safety sequences; they are less likely to go wrong.`,mic:`Road agent: ${M.w.short}'s recent promo work has warmed up this crowd.`};say(M,lines[prepared[0]],'agent',{at:0});}
 vic(M,M.crowd>=60?'hot':M.crowd<40?'cold':'warm',1,{at:0});
 crowdEntrances(M);
 ringIntroductions(M);
 gearIntroductions(M);
 const bell=M.ringPlan?.bell;
 const opening=bell==='saucepan'?'The timekeeper strikes the saucepan with a wooden spoon. We’re under way.':bell==='broken_pan'?'The timekeeper strikes the saucepan and its handle comes off. The referee signals to start.':bell==='shout'?'The front row shout “DING”! We’re under way.':`Ding ding. We’re under way at ${M.p.venue}.`;
 say(M,opening,'bell',{at:0,big:true});
 M.stage='live';
}
function tick(M){
 (M.crowdTrace??=[]).push([M.t,Math.round(M.crowd)]);
 M.t+=10;
 // Resolve the *specific* committed aerial attack before any scene/arc reset
 // or unrelated spot can change positions. Pending state survives JSON saves.
 const aerialResolved=Graph.resolveAerial(M);
 const grappleResolved=Graph.resolveGrapple(M);
 const strikeResolved=Graph.resolveStrike(M);
 const contactResolved=Graph.resolveContact(M);
 // Settle a genuine already-committed landing before releasing the
 // reservation. A new attempt cannot start at or beyond its deadline.
 if(bigSpotArbitrationEnabled(M)&&M.bigSpotRequest){
  M.bigSpotRequest.expires=bigSpotDeadline(M);
  witnessOrdinaryBigSpot(M);
  expireBigSpot(M);
 }
 const frac=M.t/M.len,ph=Graph.advance(M,frac),w=M.w,f=M.f,plan=M.plan;
 // Minor graph arcs update the label, but do not repeatedly roll the
 // producer's compliance/incidents checks within the same timed phase.
 const majorPhaseChange=!M.phase||M.phase.id!==ph.id;
 if(majorPhaseChange||M.phase.name!==ph.name){
  M.phase=ph;
  if(majorPhaseChange){onPhase(M);if(M.decision)return;}
 }
 // An outside exchange cannot continue indefinitely without a count-out.
 if(Psy.get(M).position==='outside'){
   const g=Graph.get(M);g.floorTicks=(g.floorTicks||0)+1;
   if(g.floorTicks>=5){say(M,fill(M,noCountout(M)?'{W} and {F} choose to go back through the ropes; there is no count to beat.':'The referee reaches eight. {W} and {F} scramble back through the ropes.'),'play');Psy.get(M).position='standing';Psy.get(M).down=null;Graph.resetPhysical(M);g.node=null;g.floorTicks=0;}
  }else Graph.get(M).floorTicks=0;
 // momentum
 const target=Psy.get(M).control==='w'?52:Psy.get(M).control==='f'?-52:0;M.mom+=(target-M.mom)*.23+(M.r()*16-8);M.mom=clamp(M.mom,-100,100);
 // stamina
 const mode=M.mode?.type;
 // A skilled, safe high-flyer can work a fast layout efficiently; an
 // untrained wrestler still pays the full Spot-fest stamina cost.
 const spotDrain=(worker)=>M.planId==='spots'?
  // Competent and safe workers conserve movement across a demanding
  // aerial layout. Untrained wrestlers (ring+safety <=120) still pay the
  // full 1.35 rate; even the best-trained retain a 0.96 rate and pay
  // every actual move's stamina cost.
  // No free stars or reduced botch probability: this only changes
  // sustained exertion, which has measurable late-match quality effects.
  clamp(plan.drain-Math.max(0,worker.ring+worker.safe-120)*.010,.96,plan.drain):plan.drain;
 // Only a previously narrated, saved rest lets a trained high-flyer
 // conserve movement between exchanges for up to 180 seconds. Neither
 // deliberate pickup nor explicit slow calls get an extra pacing discount.
 // Real aerial setup/move costs and their safety gates are untouched.
 const pacing=Graph.get(M).pacedRest;
 const paceFactor=(actor,side)=>{
  if(mode==='pickup'||mode==='slow')return 1;
  const earnedOutlast=Graph.get(M).pacedOutlast?.[side];
  const outlastFactor=earnedOutlast&&M.t<=earnedOutlast.until?
   1-(.48+.10*clamp(((actor.ring||0)+(actor.safe||0)-120)/60,0,1)):1;
  if(M.len<900)return outlastFactor;
  if(M.planId==='spots'&&actor.style==='Spectacle'&&pacing?.[side]&&
     M.t<=pacing[side].until){
   const skill=clamp(((actor.ring||0)+(actor.safe||0)-120)/60,0,1);
   return Math.min(outlastFactor,1-(skill>=.95?.82:.64)*skill);
  }
  const pacedBrawl=Graph.get(M).pacedBrawl?.[side];
  if(M.planId==='brawl'&&actor.style==='Brawl'&&
     pacedBrawl&&M.t<=pacedBrawl.until)
   return Math.min(outlastFactor,1-.45*brawlConditioning(actor));
  return outlastFactor;
 };
 // Skilled brawlers conserve movement, but actual action costs remain
 // unchanged. This reduction is never unlocked by choosing Brawl alone.
 const workDrain=worker=>M.planId==='brawl'&&M.len>=900&&worker.style==='Brawl'?
  clamp(plan.drain-Math.max(0,worker.ring+worker.safe+worker.psych-180)*.0032,.95,plan.drain):
  spotDrain(worker);
 const drain=.55*workDrain(w)*(mode==='pickup'?1.7:mode==='slow'?.3:1)*
  (1+w.fatigue/250)*(M.workingHurt?1.5:1)*paceFactor(w,'w');
 // MP13F.14: share the sustained exertion cost, at the tested quarter rate.
 // Move costs, individual recovery credits and safety checks remain separate.
 const sharedRoutineDebit=(drain+.5*workDrain(f)*paceFactor(f,'f'))/2;
 const routineDebit=sharedRoutineDebit*.25;
 M.wSt=clamp(M.wSt-routineDebit+(mode==='slow'?1.6:0));
 M.fSt=clamp(M.fSt-routineDebit+(mode==='slow'?1.2:0));
 // quality of this ten seconds
 const sk=(w.ring*plan.w.ring+w.psych*plan.w.psych)*(.55+.45*M.wSt/100);
 const sf=(f.ring*plan.w.ring+f.psych*plan.w.psych)*(.55+.45*M.fSt/100);
 let q=18+(sk*.55+sf*.45)*.6+M.fit+earnedPlanQuality(M)+(M.crowd-50)*.1+(M.talk==='fire'?2:0);
 if(M.leash==='free')q+=(M.r()*24-12)+(w.psych-62)*.18;else q+=M.r()*16-8;
 if(M.offScript==='showboat')q-=4;if(M.offScript==='audible')q+=(w.psych-65)/3;
 if(mode==='slow')q-=M.crowd<45?6:3;if(mode==='pickup')q+=M.wSt>45?3:-5;if(mode==='crowd')q-=3;
 if(M.workingHurt)q-=6;if(M.stiff==='protect')q-=4;
 if(M.wSt<25)q-=6;
 q=clamp(q,5,100);M.qSum+=q;M.qN++;
 // crowd
 let dc=(q-55)/22*CROWD_MUL[ph.id]*plan.crowd*(ph.id==='stretch'?plan.late:1);
 if(mode==='crowd')dc+=1.1*(w.mic/80);if(mode==='pickup')dc+=M.wSt>40?.6:-.4;if(mode==='slow')dc-=.5;
 if(M.offScript==='showboat')dc+=.4;
 lift(M,dc);
 // A room cannot hold a roar: the louder it is, the faster it settles without something new.
 M.crowd=clamp(M.crowd-(M.crowd-55)*.02-Math.max(0,M.crowd-84)*.025);
 // mode countdown
 if(M.mode){M.mode.ticks--;if(M.mode.ticks<=0)M.mode=null;}
 // the injured wrestler can make things worse
 if(M.workingHurt&&M.r()<.04&&M.injury<4){M.injury++;say(M,`${w.short} winces again. That’s getting worse.`,'agent');}
 // spots
 // When the active wrestler is spent, build recovery or a lower-risk graph
 // exchange instead of repeatedly scheduling an impossible high spot.
 const spotWorker=actors(M).A;
 const spotSt=spotWorker===M.w?M.wSt:M.fSt;
 const recoveryWeight=spotSt<28?0:spotSt<42?.4:1;
 // An agreed Outlasted finish requires the eventual winner to retain
 // stamina. Extra *unscripted* spectacular spots can otherwise spend that
 // wrestler's remaining reserves independently of the legal move pool.
 // Lower only this optional opportunity, never a manually called spot,
 // already committed flight, scripted signed-sheet beat or move-cost rule.
 const signedOutlast=M.o.sheet?.finishRoute==='outlasted'&&
  M.outcome==='booked'&&['win_clean','lose_clean'].includes(M.o.finish)&&
  M.len>=600;
 const outlastWinner=signedOutlast?
  (M.o.finish==='win_clean'?M.w:M.f):null;
 const outlastLoser=signedOutlast?
  (M.o.finish==='win_clean'?M.f:M.w):null;
 const loserSt=outlastLoser===M.w?M.wSt:M.fSt;
 const winnerSt=outlastWinner===M.w?M.wSt:M.fSt;
 const lead=winnerSt-loserSt;
 const electiveWinnerSpot=signedOutlast&&spotWorker===outlastWinner&&
  ((M.planId==='spots'&&frac>=.33&&frac<.97&&
    loserSt<64&&lead<23)||
   (frac>=.76&&frac<.98&&loserSt<38&&lead>=7));
 const optionalSpotFactor=electiveWinnerSpot?
  (M.planId==='spots'?.30:.43):1;
 // MP13F.18: pace unsolicited spectacles independently of stamina and manager calls.
 const autonomousSpotFactor=.25;
 const spotP=plan.spotRate*SPOT_MUL[ph.id]*(mode==='pickup'?1.6:mode==='slow'?.2:1)*
  (M.offScript==='showboat'?1.5:1)*recoveryWeight*optionalSpotFactor*autonomousSpotFactor;
 let spoke=aerialResolved||grappleResolved;
 // A requested spectacular spot waits for a physically legal setup. The
 // script never awards one merely because the manager pressed a button.
 if(M.bigSpotRequest&&!spoke){
  // Once exclusive priority ends, an actually ready agreed exchange
  // can take the graph opportunity; the manager's request stays live.
  const agreed=bigSpotArbitrationEnabled(M)&&!bigSpotPriority(M)?
   root.OfficeSheets?.DIRECTOR?.sequenceOffer(M,Psy.get(M)):null;
  if(!agreed||!Graph.isValid(M,agreed.id))spoke=tryPendingBigSpot(M);
 }
 // Once both workers contest the turnbuckles for a legal named move,
 // resolve that organic exchange before an unrelated scheduled spectacle.
 // Deferred nearfalls are still available on a later tick.
 const topContest=!spoke&&Graph.readyTopContest(M);
 const preparedFlight=!spoke&&!topContest&&Graph.readyNamedAerial(M);
 const preparedRun=!spoke&&!topContest&&!preparedFlight&&Graph.readyBrawlRebound(M);
 const preparedGrip=!spoke&&!topContest&&!preparedFlight&&!preparedRun&&Graph.readyTechnicalGrip(M);
 const preparedHope=!spoke&&!topContest&&!preparedFlight&&!preparedRun&&!preparedGrip&&Graph.readyStoryHope(M);
 const preparedSequence=!spoke&&(Graph.readyNegotiatedSequence(M,true)||Graph.readyTagFinish(M));
 const earnedCover=!spoke&&!topContest&&
  !preparedFlight&&!preparedRun&&!preparedGrip&&!preparedHope&&!preparedSequence&&
  M.o.stip!=='submission'&&M.nearfallAt.length&&
  frac>=M.nearfallAt[0]?Graph.earnedNearfallSource(M):null;
 // All plans must earn their scheduled pin from a genuinely landed,
 // still-live knockdown. A timer is only an opportunity, never a strike,
 // unsolicited control switch or imaginary physical relocation.
 // Submission-only stipulations preserve their non-pin escape sequence.
 if(!spoke&&!topContest&&!preparedFlight&&!preparedRun&&!preparedGrip&&!preparedHope&&!preparedSequence&&
    M.nearfallAt.length&&frac>=M.nearfallAt[0]&&
    (M.o.stip==='submission'||earnedCover)){
  if(M.o.stip==='submission'){
   M.nearfallAt.shift();Graph.nearfall(M);spoke=true;
  }else if(Graph.nearfall(M,earnedCover)){
   M.nearfallAt.shift();spoke=true;
  }
 }else if(!spoke&&!topContest&&!preparedFlight&&!preparedRun&&!preparedGrip&&!preparedHope&&!preparedSequence&&M.r()<spotP)spoke=Graph.special(M);
 // crowd bands
 crowdBand(M);
 // producer hints
 if(!M.hints.dead&&M.crowd<33&&frac>.3){M.hints.dead=1;say(M,`In your ear: they’re dying out here. Change something.`,'agent');}
 if(!M.hints.tired&&M.wSt<30){M.hints.tired=1;say(M,`In your ear: ${w.short} is blown up. Slow it down or take it home.`,'agent');}
 // incidents
 root.OfficeSheets?.advance(M);
 root.OfficeSheets?.DIRECTOR?.advance(M);
 structureCommentary(M);
 incidents(M,frac);
 if(M.decision)return;
 // play-by-play
 // During the last minute, a Story finish needs an actual physical
 // exchange rather than a long run of narration-only ticks. The ordinary
 // graph pool still decides what can be performed; it cannot bypass a
 // committed move, a defensive counter, positioning or the planned finish.
 const closingStory=!spoke&&M.planId==='story'&&M.len>=720&&
  M.len-M.t<=60&&M.len-M.t>=0;
 if(!spoke&&(topContest||preparedFlight||preparedRun||preparedGrip||
    preparedHope||preparedSequence||closingStory||M.r()<.64))Graph.step(M);
 // Count the *performed* big moment, not the request or a failed setup.
 if(M.bigSpotRequest)witnessOrdinaryBigSpot(M);
 if(M.bigSpotRequest&&M.t>=M.bigSpotRequest.expires)closePendingBigSpot(M);
 // An accepted request to get back on the layout is not proof of compliance.
 // Wait for a real, legal, landed graph action by our wrestler.
 if(M.layoutReturn){
  const request=M.layoutReturn;
  const action=Graph.get(M).events?.slice(request.from).find(e=>
   e.preControl==='w'&&e.id&&Graph.A[e.id]&&!e.blocked&&!e.botched);
  if(action){
   M.offScript=null;M.comply=clamp(M.comply+15);
   say(M,`${w.short} follows through with ${Graph.A[action.id].name||'a legal exchange'}. The layout is back on track.`,'agent',{who:'runner'});
   request.status='witnessed';request.action=action.id;request.atAction=action.t;
   M.layoutReturn=null;
  }else if(M.t-request.at>=90){
   say(M,'Road agent: The instruction was heard, but there is still no in-ring evidence of a return to the layout.','agent',{who:'runner'});
   request.status='unfulfilled';M.layoutReturn=null;
  }
 }
 // Record the result of completed calls from actual stamina, crowd and graph
 // history. This observer is read-only and does not award a move or rating.
 const activePace=M.ringsideEvidence?.findLast(e=>e.status==='pending'&&
  ['slow','pickup','crowd'].includes(e.id));
 if(activePace&&M.mode?.type!==activePace.id)settlePaceEvidence(M);
 if(!spoke&&M.t-(M.vicAt??-200)>=100&&vicRoll(M,'chat')<.3)vicChat(M);
 M.crowdSum+=M.crowd;M.crowdPeak=Math.max(M.crowdPeak,M.crowd);
 // v0.3.13 The match as the office reads it afterwards: every ten seconds, the crowd, who had the
 // upper hand, which part of the match it was and how good the work was.
 (M.flow??=[]).push([M.t,Math.round(M.crowd),Math.round(M.mom),PHASES.findIndex(x=>x.id===ph.id),Math.round(q)]);
 if(M.t>=M.len){M.stage='finish';}
}
function onPhase(M){
 const ph=M.phase,w=M.w;
 if(M.leash==='script'&&ph.id!=='open'){
  M.scriptChecks++;
  if(M.r()*100<M.comply+liveObedienceDelta(M,'layout')){M.scriptHits++;M.offScript=null;}
  else{
   M.offScript=w.ego>=65?'showboat':'audible';
   // Keep real layout disagreements in state, but make the agent report
   // transitions or a genuinely new reminder, not 20 identical alerts.
   if(M.lastOffScriptAnnounced!==M.offScript||M.t-(M.lastOffScriptAt??-9999)>=480){
    say(M,M.offScript==='showboat'?`${w.short} has gone off the layout, playing to the crowd instead of the plan.`:`${w.short} is calling audibles. This wasn’t the plan.`,'agent');
    M.lastOffScriptAnnounced=M.offScript;M.lastOffScriptAt=M.t;
   }
  }
 }
 if(ph.id==='heat'&&!M.offered.stiff&&M.f.ego>=68&&M.r()<(M.f.ego-55)/60){M.offered.stiff=1;decide(M,'stiff');return;}
 if(ph.id==='stretch'){
  if(M.o.flags?.dive){M.o.flags.dive=false;dive(M);}
  if(!M.offered.double&&M.o.finish.startsWith('lose')&&M.crowd>=82&&w.heat>=55&&M.outcome==='booked'){M.offered.double=1;if(M.r()<.5)decide(M,'double');}
 }
}
function incidents(M,frac){
 if(M.decision)return;
 if(M.p.tv&&!M.offered.time&&frac>=.45&&frac<.62){M.offered.time=1;if(M.r()<.45&&M.len-M.t>300)decide(M,'time');}
}
function crowdBand(M){
 const c=M.crowd,T=[35,55,70,85];let band=M.lastCrowdBand??T.filter(x=>c>=x).length;
 if(M.lastCrowdBand===null){M.lastCrowdBand=band;return}
 while(band<4&&c>=T[band]+2)band++;while(band>0&&c<T[band-1]-3)band--;
 if(band===M.lastCrowdBand)return;
 if(band>M.lastCrowdBand){
  const t=[null,`A murmur round ${M.p.venue}. They’re starting to pay attention.`,'The place is warming up now.','Loud now. They’re stamping their feet.','THIS PLACE IS COMING UNSTUCK!'][band];
  say(M,t,'crowd',{big:band>=3});
 }else if(band<M.lastCrowdBand){
  const t=['You could hear a pin drop. They’ve gone quiet.','The noise has dropped right off.','They’ve cooled a little.','Still loud, but not quite what it was.'][band];
  say(M,t,'crowd');
 }
 M.lastCrowdBand=band;
}
function actors(M){const c=M.story?.control;const yours=c==='w'?true:c==='f'?false:M.mom>=0;return yours?{A:M.w,D:M.f}:{A:M.f,D:M.w}}
function playByPlay(M){
 const {A,D:Df}=Psy.get(M).control==='w'?{A:M.w,D:M.f}:Psy.get(M).control==='f'?{A:M.f,D:M.w}:actors(M);
 const context=[];
 if(M.o.promo){
  if(M.o.promo.style==='challenge')context.push('Colour: That challenge from {W} before the match has raised the stakes.','The words at the microphone have given this one an edge.');
  if(M.o.promo.style==='rally')context.push('Listen to those supporters. {W} asked them to get involved, and they have.','Colour: {W} has made the crowd part of the contest.');
  if(M.o.promo.style==='mindgames')context.push('Colour: {F} still looks unsettled by that opening exchange on the microphone.','Those mind games have followed them out of the dressing room.');
  if(M.o.promo.style==='respect')context.push('There was respect on the microphone. There is no room for hesitation in the ring.','Colour: They said this was about wrestling. They are proving it.');
  // Segments that were not a back-and-forth leave their own mark on the commentary.
  if(M.o.promo.format==='ambush'&&(!M.o.teams||!M.o.promo.team||M.w.id===M.o.promo.team.speaker&&M.f.id===M.o.promo.team.theirSpeaker))context.push(M.o.promo.opponentHurt?'Colour: {F} is still feeling that attack backstage. Look at the way they are moving.':'Colour: {W} got in {F}’s face backstage without throwing a punch. {F} has not settled since.','We all saw what happened backstage before this one. That is still in the air.');
  if(M.o.promo.format==='vignette')context.push('Colour: That video package before the match has this crowd invested in {W}.');
  if(M.o.promo.format==='grilling')context.push('Colour: {W} faced some hard questions backstage tonight. This is the answer that counts.');
 }
 if((M.o.feudHeat||0)>=35)context.push('There is a lot of history under every exchange here.','Colour: {W} and {F} remember every previous meeting.','Neither wrestler has forgotten what happened last time.');
 if(M.wSt<35)context.push('Colour: {W} is running on fumes. This is the dangerous part.','{W} is working from instinct now. There is not much left in the tank.');
 if(M.crowd>75)context.push('The floor is shaking with the noise of the crowd.','Colour: Nobody in the building is sitting down for this.','You could feel that reaction at the back of the arena.');
 if(M.phase?.id==='stretch')context.push('Colour: Somebody has to take a chance now.','One good counter could settle this.','Road agent: They are on the last page of the match layout now.');
 if(context.length&&M.r()<.21&&(!M.lastContextTick||M.t-M.lastContextTick>=70)){
  M.lastContextTick=M.t;return say(M,fill(M,fresh(M,context)),'story');
 }
 if(Math.abs(M.mom)<12&&M.r()<.5)return say(M,fresh(M,NEUTRAL));
 let pool=LINES[M.phase.id];const ph=M.phase.id;
 if((ph==='shine'||ph==='comeback')&&A===M.f)pool=LINES.heat;
 if(ph==='heat'&&A===M.w)pool=HOPE;
 const line=fresh(M,pool);
 say(M,fill(M,line,{A:A.short,D:Df.short,move:pick(M,A),fin:the(A.finisher),part:rnd(M,PARTS)}));
}
function spot(M,big,forced){
 const {A,D:Df}=forced?{A:M.w,D:M.f}:actors(M);
 const yours=A===M.w,side=yours?'w':'f',st=yours?M.wSt:M.fSt;
 const g=Graph.get(M);
 if(st<28){
  M.lastExhaustedSpot??={};
  if(M.t-(M.lastExhaustedSpot[side]??-9999)>=160){
   say(M,`${A.short} cannot get their footing for the spectacular attack. ${Df.short} has room to recover.`,'agent',{who:'pbp'});
   M.lastExhaustedSpot[side]=M.t;
  }
  if(!M.mode||M.mode.type!=='slow')M.mode={type:'slow',ticks:3};
  lift(M,-(big?3:1));mark(M,'tired',yours);M.bonus-=big?6:2;
  return false;
 }
 const mapped=(D.SPOTS[A.style]||D.SPOTS.Story).map(move=>({
  move,id:Graph.SCRIPTED_SPOT_IDS[move]
 }));
 // Safe is a conservative match layout, not an override of the
 // normal move legality system. Every pre-authored scripted spectacle
 // is risk-tagged; exclude floor impacts, superplexes and flipping dives.
 // The plain diving elbow is permitted only to a sufficiently skilled
 // and safety-trained worker. Never add RNG or alter other plans.
 const safeScripted=M.planId==='safe';
 const candidates=mapped.filter(x=>
  (!safeScripted||(x.id==='ar_elbow_point'&&A.ring>=78&&
    A.safe>=75&&st>=38))&&Graph.canScriptedSpot(M,x.id,side));
 if(!candidates.length){
  if(forced)say(M,safeScripted?'Road agent: The Safe layout does not permit that dangerous high spot. Keep the legal exchange going.':`${A.short} cannot find a legal setup for the requested big move right now.`,'agent',{who:'pbp'});
  return false;
 }
 const chosen=rnd(M,candidates);
 if(!Graph.prepareScriptedSpot(M,chosen.id,side))return false;
 const outside=Graph.A[chosen.id].zone==='outside';
 const botchP=(.03+(100-A.safe)*.0018+(100-st)*.0015)*M.riskMul*(big?1.5:1)*(A.ring>=80?.8:1);
 const attempt={t:M.t,id:chosen.id,name:chosen.move,side,big:!!big,outcome:'pending'};
 (g.scriptedSpotAttempts??=[]).push(attempt);
 if(g.scriptedSpotAttempts.length>220)g.scriptedSpotAttempts.shift();
 M.spots++;
 if(big||M.r()<.35)say(M,big?`${A.short} commits to the high-risk move!`:`${A.short} goes for it!`,'play',{pause:1});
 if(M.r()<botchP){
  attempt.outcome='botched';M.botches++;M.bonus-=big?30:20;
  lift(M,-(big?9:6));mark(M,'botch',yours);
  say(M,`${chosen.move.charAt(0).toUpperCase()+chosen.move.slice(1)}… and it’s gone wrong. That looked nasty.`,'bad',{big:true,botchCue:{id:chosen.id,side,outside}});
  const hurtYours=yours?M.r()<.55:M.r()<.45;
  const injP=(.1+(100-A.safe)/350)*(big?1.4:1);
  if(M.r()<injP){
   if(hurtYours&&!M.injury){M.injury=1+(M.r()<.4?1:0)+(big&&M.r()<.4?1:0);M.injuryPart=rnd(M,PARTS);decide(M,'injury');}
   else if(!hurtYours&&!M.foeHurt){M.foeHurt=true;M.foeInjuryPart=rnd(M,PARTS);say(M,`${M.f.short} is holding the ${M.foeInjuryPart}. The referee leans in.`,'agent',{who:'pbp'});M.fSt=clamp(M.fSt-25);}
  }
  // A botch is an attempted manoeuvre, not a false landed action.
  Psy.spotAfter(M,A,Df,outside,true);Graph.resetPhysical(M,outside?'floor':'ring');g.node=null;
 }else{
  // The executed graph action owns its own named narration, effects,
  // movement and event record; do not count it as a second scripted spot.
  Graph.apply(M,chosen.id,{scriptedSpot:true,big});
  attempt.outcome='landed';M.spotHits++;
  const pop=(big?7:3)+M.r()*(big?7:4);
  lift(M,pop*M.plan.crowd);mark(M,big?'big':'spot',yours);M.bonus+=big?18:10;
  if(big)say(M,`${Df.short} is rocked by the impact. The front rows erupt!`,'crowd',{big:true});
 }
 if(yours)M.wSt=clamp(M.wSt-(big?7:4));
 else M.fSt=clamp(M.fSt-(big?7:4));
 return true;
}
function dive(M){
 // A special balcony stunt is not ordinary graph wrestling. It cannot
 // override a Safe layout, even when an old match flag requests one.
 if(M.planId==='safe')return;
 say(M,`${M.w.short} drives ${M.f.short} through the ropes. They spill towards the aisle, well away from the ring.`,'play',{pause:1,balconyCue:{phase:'approach',side:'w'}});
 say(M,`${M.w.short} is climbing… not the turnbuckle. The balcony.`,'play',{pause:2,big:true,balconyCue:{phase:'climb',side:'w'}});
 const botchP=(.12+(100-M.w.safe)*.004)*M.riskMul;
 M.spots++;
 if(M.r()<botchP){M.botches++;M.bonus-=35;lift(M,-4);mark(M,'botch',1);say(M,`${M.w.short} jumps… and comes up short. The front row scatters.`,'bad',{big:true,botchCue:{id:'balcony',side:'w',outside:true},balconyCue:{phase:'botched',side:'w'}});
  if(!M.injury&&M.r()<.55){M.injury=2+(M.r()<.4?1:0);M.injuryPart=rnd(M,PARTS);decide(M,'injury');}}
 else{M.spotHits++;M.bonus+=30;lift(M,16);mark(M,'big',1);M.adj.heat+=4;say(M,`${M.w.short} FLIES off the balcony and wipes out ${M.f.short}! Phones are out everywhere!`,'crowd',{big:true,balconyCue:{phase:'landed',side:'w'}});}
 Psy.get(M).position='outside';Psy.get(M).down=null;Graph.resetPhysical(M,'floor');
}
function nearfall(M){
 return Psy.nearfall(M);
 const yoursFirst=!M.o.finish.startsWith('win');
 const yours=M.nearfalls%2===0?!yoursFirst:yoursFirst;
 const A=yours?M.w:M.f,Df=yours?M.f:M.w;
 const late=M.nearfallAt.length===0&&M.crowd>=68;
 const pop=3+M.crowd*.05*(late?1.4:1);
 if(late&&A.sub){
  say(M,`${A.short} locks in ${the(A.finisher)}!`,'play',{big:true,pause:1});
  say(M,`${Df.short} is fading… reaching for the ropes…`,'play',{pause:2});
  lift(M,pop);
  say(M,`ROPE BREAK! ${Df.short} SURVIVES ${THE(A.finisher)}!`,'crowd',{big:true});
 }else{
  const move=late?`${the(A.finisher)}`:rnd(M,D.SPOTS[A.style]||D.SPOTS.Story).replace(/^a /,'a ');
  say(M,`${A.short} hits ${move}!`,'play',{big:true,pause:1});
  say(M,'Cover!','count',{pause:1});
  say(M,'ONE!','count',{pause:1,big:true});
  say(M,'TWO!','count',{pause:2,big:true});
  lift(M,pop);
  say(M,late?rnd(M,[`NO! ${Df.short} KICKED OUT OF ${THE(A.finisher)}!`,`HOW? ${Df.short} survived ${THE(A.finisher)}!`,`A SHOULDER UP! ${Df.short} escaped the finisher!`]):rnd(M,[`Kick out! ${Df.short} survives!`,`Two and a half! ${Df.short} kicks free!`,`The referee's hand almost hit three — ${Df.short} is still in this!`,`A last-second escape from ${Df.short}!`]),'crowd',{big:true});
 }
 M.nearfalls++;M.bonus+=late?8:4;
}

/* ---- ringside calls ---- */
// Preflight mirrors the *existing* forced-spot legal candidate pool.
 // No RNG, no physical relocation, and no new moves are introduced here.
// Technical and conservative workers have a valid big moment too: a real,
 // suitably impactful move from the ordinary, connected graph. A safe match
 // cannot use risky stunts merely because the manager demands excitement.
function regularBigMoment(M,id){
 const n=Graph.A[id];if(!n||n.reverse||n.counterOf||n.blockOf||
  n.nearfall||n.risk||M.t/Math.max(1,M.len)<.35)return false;
 const families=['suplex','power','neck','running','strike','ground','submission','chain'];
 if(!families.includes(n.family))return false;
 if(n.family==='submission')return (n.cost||0)>=1.8&&(n.crowd||0)>=3;
 if(n.family==='chain')return (n.cost||0)>=1.8&&(n.crowd||0)>=3;
 return (n.cost||0)>=2.2&&(n.crowd||0)>=2;
}
// Versioned reservation; old matches keep their original policy.
function bigSpotArbitrationEnabled(M){return [1,2,3].includes(M.o.bigSpotArbitrationVersion);}
function bigSpotLifetime(M){return [2,3].includes(M.o.bigSpotArbitrationVersion)?240:90;}
function bigSpotDeadline(M){
 const r=M.bigSpotRequest;
 return !r?null:bigSpotArbitrationEnabled(M)?
  Math.min(r.expires,r.at+bigSpotLifetime(M),Math.max(r.at,M.len-40)):r.expires;
}
function bigSpotPriority(M){
 const r=M.bigSpotRequest;
 return !!r&&(!bigSpotArbitrationEnabled(M)||M.t<Math.min(r.at+40,bigSpotDeadline(M)));
}
// Only an already legal ordinary highlight receives this preference.
// It is not a new offer, extra attempt or override of physical guards.
function bigSpotWeight(M){
 if(!M.bigSpotRequest)return 1;
 if(bigSpotPriority(M))return 10;
 return M.o.bigSpotArbitrationVersion===3?6:3;
}
function expireBigSpot(M){
 if(M.bigSpotRequest&&M.t>=bigSpotDeadline(M))
  closePendingBigSpot(M,'No legal big-spot opening before the request expired');
}
function witnessOrdinaryBigSpot(M){
 const pending=M.bigSpotRequest;if(!pending)return;
 const event=(M.graph?.events||[]).findLast(e=>
  e.t>pending.at&&(!bigSpotArbitrationEnabled(M)||e.t<=bigSpotDeadline(M))&&e.t/Math.max(1,M.len)>=.35&&
  e.preControl==='w'&&regularBigMoment(M,e.id)&&
  !e.botched&&!e.blocked);
 if(!event)return;
 const evidence=M.ringsideEvidence?.[pending.index];
 if(evidence){
  evidence.status='witnessed';evidence.atAction=event.t;
  evidence.action=event.id;evidence.kind='ordinary-graph';
 }
 M.bigSpotRequest=null;
 say(M,`Road agent: ${M.w.short} found a genuine big moment with ${Graph.A[event.id].name||'a legal attack'}.`,'agent',{who:'runner'});
}
function availableBigSpot(M){
 if(M.wSt<28)return false;
 const safe=M.planId==='safe';
 return (D.SPOTS[M.w.style]||D.SPOTS.Story).some(move=>{
  const id=Graph.SCRIPTED_SPOT_IDS[move];
  return (!safe||(id==='ar_elbow_point'&&M.w.ring>=78&&
   M.w.safe>=75&&M.wSt>=38))&&Graph.canScriptedSpot(M,id,'w');
 });
}
function settlePaceEvidence(M){
 const e=M.ringsideEvidence?.findLast(e=>e.status==='pending'&&
  ['slow','pickup','crowd'].includes(e.id));
 if(!e)return;
 const events=(M.graph?.events||[]).filter(x=>x.t>e.at&&Graph.A[x.id]);
 const offence=events.find(x=>x.preControl==='w'&&
  !Graph.A[x.id].reverse&&!Graph.A[x.id].blockOf&&
  Graph.A[x.id].family!=='rest'&&(Graph.A[x.id].cost||0)>0);
 const realRest=events.find(x=>x.preControl==='w'&&
  (x.id==='catch_breath'||Graph.A[x.id].family==='rest'));
 e.staminaDelta=Math.round(M.wSt-e.staminaStart);
 e.crowdDelta=Math.round(M.crowd-e.crowdStart);
 e.atEnd=M.t;
 if(e.id==='slow'){
  e.status='applied';if(realRest)e.action=realRest.id;
  if(M.stage==='live')say(M,realRest?
   `Road agent: A genuine breather helped ${M.w.short} manage the slower stretch.`:
   e.staminaDelta>0?`Road agent: The reduced tempo recovered ${M.w.short}'s stamina; no rest hold was performed.`:
   'Road agent: The tempo dropped, but there was no recorded rest hold or net stamina gain.','agent',{who:'runner'});
 }else if(e.id==='pickup'){
  e.status=offence?'witnessed':'no-offence';
  if(offence){e.action=offence.id;e.atAction=offence.t;}
  if(M.stage==='live')say(M,offence?
   `Road agent: ${M.w.short} answered the faster-pace call with performed offence.`:
   'Road agent: The pace was called, but no qualifying attack was performed during that stretch.','agent',{who:'runner'});
 }else{
  e.status=e.crowdDelta>0?'responded':'flat';
  if(M.stage==='live')say(M,e.crowdDelta>0?
   'The crowd is louder after that appeal, though the wrestling slowed.':
   'The crowd has not grown any louder after the appeal.','crowd');
 }
}
function closePendingBigSpot(M,reason='No physically legal opening before the finish'){
 const pending=M.bigSpotRequest;if(!pending)return;
 const evidence=M.ringsideEvidence?.[pending.index];
 if(evidence){evidence.status='unavailable';evidence.reason=reason;if(bigSpotArbitrationEnabled(M))evidence.atEnd=M.t;}
 M.calls=Math.min(3,M.calls+1); // Reserve only: no attempt means no spent call.
 const idx=M.callsUsed.lastIndexOf('big');if(idx>=0)M.callsUsed.splice(idx,1);
 M.bigSpotRequest=null;
 if(M.stage==='live')say(M,'Road agent: The high-spot opening never arrived. Your ringside call is returned.','agent',{who:'runner'});
}
function tryPendingBigSpot(M){
 const pending=M.bigSpotRequest;
 if(!pending||M.stage!=='live'||bigSpotArbitrationEnabled(M)&&M.t>=bigSpotDeadline(M)||!availableBigSpot(M))return false;
 const before=Graph.get(M).events.length;
 if(!spot(M,true,true))return false; // setup must still pass actual graph legality
 const event=Graph.get(M).events.slice(before).find(e=>e.scriptedSpot===true);
 const landed=!!event;
 const evidence=M.ringsideEvidence?.[pending.index];
 if(evidence){evidence.status=landed?'witnessed':'botched';evidence.atAction=M.t;
  if(event&&bigSpotArbitrationEnabled(M)){evidence.action=event.id;evidence.kind='scripted-graph';evidence.atAction=event.t;}
 }
 M.bigSpotRequest=null;
 return true;
}
const CALLS={
 slow:{name:'Slow it down',hint:'Ease the pace to recover energy; a rest hold is not guaranteed.'},
 pickup:{name:'Pick it up',hint:'Demand a faster spell; whether they find offence is tracked.'},
 big:{name:'Hit the big spot',hint:'Queue a major move from their own repertoire. A real attempt can still fail; unfulfilled calls are returned.'},
 crowd:{name:'Work the crowd',hint:'Appeal to the crowd; their actual response is tracked.'},
 home:{name:'Take it home',hint:'Request a shortened finish. Missed structure objectives are reported.'},
 sheet:{name:'Back to the layout',hint:'Pull an improvising worker back to the plan.'}
};
function canCall(M,id){
 if(M.done||M.stage!=='live'||M.decision||M.calls<=0)return false;
 if(id==='sheet')return !!M.offScript&&!M.layoutReturn&&!M.tagLayoutReturn;
 if(id==='big')return !M.bigSpotRequest&&M.len-M.t>45;
 if(id==='home')return M.len-M.t>45;
 return true;
}
function call(M,id){
 if(!canCall(M,id))return false;
 M.calls--;M.callsUsed.push(id);const w=M.w;mark(M,'call:'+id,1);
 say(M,M.o.identity?.manager?`${M.o.identity.manager} calls from ringside: “${CALLS[id].name}.”`:`You shout from ringside: “${CALLS[id].name}.”`,'you');
 const listen=M.listen+(id==='home'?20:0)+(id==='sheet'&&M.leash==='script'?10:0)+liveObedienceDelta(M,id);
 if(M.r()*100>listen){M.ignored++;say(M,rnd(M,[`${w.short} waves you away.`,`${w.short} doesn’t even look over.`,`${w.short} hears you. Does the opposite.`]),'bad');if(w.ego>=70)M.adj.morale-=1;return true}
 root.OfficeSheets?.intervention(M,id);
 if(['slow','pickup','crowd','home'].includes(id))settlePaceEvidence(M);
 if(id==='slow'){
  M.mode={type:'slow',ticks:6};
  (M.ringsideEvidence??=[]).push({id,at:M.t,status:'pending',
   staminaStart:M.wSt,crowdStart:M.crowd});
  say(M,`${w.short} agrees to ease the tempo. Whether a real rest hold occurs is up to the wrestling.`,'play',{who:'runner'});
 }
 if(id==='pickup'){
  M.mode={type:'pickup',ticks:6};
  (M.ringsideEvidence??=[]).push({id,at:M.t,status:'pending',
   staminaStart:M.wSt,crowdStart:M.crowd});
  say(M,`${w.short} hears the call to speed up. The next exchanges will show whether it pays off.`,'play',{who:'runner'});
 }
 if(id==='crowd'){
  M.mode={type:'crowd',ticks:5};
  (M.ringsideEvidence??=[]).push({id,at:M.t,status:'pending',
   staminaStart:M.wSt,crowdStart:M.crowd});
  say(M,`${w.short} turns to the crowd, arms out wide. Will they respond?`,'crowd');
 }
 if(id==='big'){
  const evidence={id,at:M.t,status:'pending'};
  const list=M.ringsideEvidence??(M.ringsideEvidence=[]);
  const index=list.push(evidence)-1;
  M.bigSpotRequest={index,at:M.t,expires:bigSpotArbitrationEnabled(M)?
   Math.min(M.t+bigSpotLifetime(M),Math.max(M.t,M.len-40)):Math.max(M.t,M.len-40)};
  // Tag calls must be resolved inside a normal engine step so the four-worker tape sees the action.
  if(M.o.teams||!tryPendingBigSpot(M)){
   if(M.wSt<28)M.mode={type:'slow',ticks:3};
   say(M,M.planId==='safe'?
    `Safe layout: ${w.short} will look for a legal high-impact move, not a dangerous stunt. The call returns if no opening appears.`:
    `${w.short} accepts the call and looks for a big moment from the legal match repertoire. It is queued, not guaranteed.`,'agent',{who:'runner'});
  }
 }
 if(id==='sheet'){
  const request={id,at:M.t,from:Graph.get(M).events.length,status:'pending'};
  (M.ringsideEvidence??=[]).push(request);
  if(M.o.teams)M.tagLayoutReturn={index:M.ringsideEvidence.length-1,at:M.t,actor:w.id};else M.layoutReturn=request;
  say(M,`${w.short} acknowledges the call. We will see whether the next exchanges follow the layout.`,'agent',{who:'runner'});
 }
 if(id==='home'){const originalLen=M.len;const frac=M.t/M.len;if(frac<.6){M.shortened=true;M.len=M.t+70;}else M.len=Math.min(M.len,M.t+40);
  (M.ringsideEvidence??=[]).push({id,at:M.t,status:'applied',oldLength:originalLen,newLength:M.len});
  M.nearfallAt=M.nearfallAt.filter(x=>x*M.len>M.t).slice(0,1);if(!M.nearfallAt.length&&M.len-M.t>30)M.nearfallAt=[(M.t+20)/M.len];
  if(bigSpotArbitrationEnabled(M)&&M.bigSpotRequest){
   M.bigSpotRequest.expires=bigSpotDeadline(M);expireBigSpot(M);
  }
  say(M,`${w.short} relays it to ${M.f.short}: take it home.`,'play',{who:'runner'})}
 return true;
}

/* ---- decisions: the match pauses until the manager chooses ---- */
function decide(M,id){
 const w=M.w,f=M.f,p=M.p;
 const defs={
  injury:{title:`${w.short} is hurt`,body:`${w.name} landed badly. That’s a real ${M.injuryPart} injury, not a sell. The referee is looking over at you.`,options:[
   {id:'home',label:'Take it home now',hint:'Finish as booked within the minute. A short match, but the injury stays as it is.'},
   {id:'work',label:'Work through it',hint:'Keep the match going. The crowd may rally behind it. It may get worse.'},
   {id:'stop',label:'Stop the match',hint:'No contest. Half the purse, an unhappy booker, a protected wrestler.'}]},
  stiff:{title:`${f.short} is getting stiff`,body:`Those shots from ${f.name} are landing for real. ${w.short} glances at you between blows.`,options:[
   {id:'protect',label:'Cover up and ride it out',hint:'Keep the peace. The match loses a little.'},
   {id:'fire',label:'Give it back',hint:'The crowd will love it. The booker won’t. Someone may get hurt.'},
   {id:'ref',label:'Have the referee warn them',hint:'Calms it down, and takes the heat out of the match.'}]},
  time:{title:`${p.voice}: cut it short`,body:`From the production truck: “TV’s running long. Lose four minutes or we lose the finish on air.”`,options:[
   {id:'cut',label:'Cut four minutes',hint:'The booker is grateful. Less time to build to the finish.'},
   {id:'keep',label:'Let them work',hint:'Full match. The booker is furious unless it’s worth it (four stars or more).'}]},
  double:{title:`The crowd want ${w.short}`,body:`${p.venue.charAt(0).toUpperCase()+p.venue.slice(1)} is on its feet chanting for ${w.name}. The contract says ${w.short} loses tonight. ${f.short} is about to go for the cover.`,options:[
   {id:'job',label:'Do the job',hint:`Finish as booked. ${p.name} will remember you did business.`},
   {id:'kick',label:'Kick out. Win it.',hint:`Huge for ${w.short}. You will probably never work for ${p.name} again, and they won’t pay you.`}]}
 };
 M.decision={id,...defs[id]};
 say(M,defs[id].title+'.','alert',{big:true});
}
// Retaliation is a deliberate escalation, but a well-conditioned,
// experienced and professional pairing can better control the exchange.
// Both wrestlers contribute; absent legacy ratings are neutral.
function stiffInjuryRisk(M){
 const unit=(v,fallback)=>clamp(Number.isFinite(v)?v:fallback)/100;
 const mean=(key,fallback)=>(unit(M.w[key],fallback)+unit(M.f[key],fallback))/2;
 const stamina=(unit(M.wSt,50)+unit(M.fSt,50))/2;
 const danger=.35*(1-mean('safe',50))+.20*(1-mean('ring',50))+
  .15*(1-mean('pro',50))+.20*(1-stamina)+.10*mean('fatigue',0);
 return clamp(.05+.20*danger,.05,.25);
}
function resolve(M,choice){
 const d=M.decision;if(!d)return;M.decision=null;const w=M.w,f=M.f;
 const opt=d.options.find(o=>o.id===choice)||d.options[0];
 say(M,M.o.identity?.manager?`${M.o.identity.manager} calls: “${opt.label}”`:`Your call: “${opt.label}”`,'you');
 if(d.id==='injury'){
  if(choice==='home'){if(M.len-M.t>60)M.shortened=true;M.len=Math.min(M.len,M.t+50);M.nearfallAt=[];say(M,`${w.short} nods through gritted teeth. Straight to the finish.`,'play',{who:'runner'})}
  if(choice==='work'){M.workingHurt=true;lift(M,5);M.adj.heat+=3;say(M,`${w.short} waves off the referee. The crowd start clapping. Brave, or daft.`,'crowd')}
  if(choice==='stop'){M.outcome='nc';M.adj.purseMul=.5;M.adj.trust-=6;M.adj.morale+=5;M.injury=Math.max(1,M.injury-1);M.stage='finish';}
 }
 if(d.id==='stiff'){
  if(choice==='protect'){M.stiff='protect';M.mode={type:'slow',ticks:3};M.wSt=clamp(M.wSt-8);say(M,`${w.short} covers up and rides out the storm.`)}
  if(choice==='fire'){M.stiff='fire';lift(M,9);M.bonus+=10;M.adj.trust-=4;M.adj.morale+=4;say(M,`${w.short} fires back for real! This is a fight now!`,'crowd',{big:true});
   if(M.r()<stiffInjuryRisk(M)){if(M.r()<.5&&!M.injury){M.injury=1;M.injuryPart='jaw';say(M,`${w.short} took one flush on the jaw. Wobbly.`,'bad')}else{M.foeHurt=true;M.foeInjuryPart??='nose';say(M,`${f.short} is bleeding from the nose. That was not planned.`,'bad')}}}
  if(choice==='ref'){M.stiff='ref';lift(M,-4);say(M,`The referee has a word with ${f.short}. Things settle down.`)}
 }
 if(d.id==='time'){
  if(choice==='cut'){M.len=Math.max(M.t+90,M.len-240);M.adj.trust+=4;M.nearfallAt=M.nearfallAt.filter(x=>x*M.len>M.t+20).slice(0,2);if(!M.nearfallAt.length)M.nearfallAt=[(M.len-30)/M.len];say(M,'The referee gets the signal. Four minutes come out of the match.')}
  if(choice==='keep'){M.timeDefied=true;say(M,`${M.p.voice} is shouting in your headset. You take it off.`)}
 }
 if(d.id==='double'){
  if(choice==='job'){M.adj.trust+=5;M.adj.heat+=2;say(M,'You stand still. Business is business.','play',{who:null})}
  if(choice==='kick'){
   if(w.pro>=85){M.refused=true;M.adj.morale-=2;say(M,`${w.short} hears you… and shakes the head. ${w.short} is doing the job.`,'agent',{big:true})}
   else{M.outcome='double';say(M,'You give the signal.','agent',{who:null})}
  }
 }
}

// MA1: authored presentation mappings for the current roster. These identify
// the technique behind the trademark name; they never run a graph action.
const NAMED_FINISH_MOVES=Object.freeze({
 mara:'nk_swinging_neckbreaker',
 rex:'pw_powerbomb',
 lyra:'ar_moonsault',
 brick:'pw_military_press',
 juno:'sm_ankle_lock',
 sol:'fr_flying_forearm',
 dee:'sx_fisherman',
 kit:'ar_frog',
 dax:'st_discus',
 val:'pw_gorilla_press',
 nico:'ar_450',
 cal:'sm_cobra',
 imani:'sm_fujiwara',
 otis:'nk_ddt',
 kira:'sx_german',
 ezra:'sm_crossface',
 red:'st_elbow_smash',
 roxy:'nk_russian_sweep',
 silas:'sm_crossface',
 night:'ar_450',
 rev:'pw_sidewalk',
 malik:'pw_spinebuster_running',
 dean:'sx_gutwrench',
 rocco:'ar_splash',
 nova:'sm_cross_armbreaker',
 ace:'ar_frog',
 magnus:'pw_scoop_powerslam',
 tori:'ar_missile_low',
 faye:'nk_inverted_ddt',
 bao:'sm_triangle',
 zara:'ar_shooting_star',
 miro:'nk_cutter',
 aisha:'pw_sitout',
 ellis:'sm_short_arm_scissors',
 anya:'ar_swanton',
 nolan:'pw_uranage',
 ivo:'sm_muffler',
 rina:'ar_corkscrew',
 priya:'nk_snap_ddt',
 nate:'pw_chokeslam',
 cass:'nk_stunner',
 jun:'sm_anaconda',
 sylvia:'st_spinning_backfist',
 kofi:'ar_cross_arm',
 mae:'nk_bulldog',
 theo:'sm_stf',
 soraya:'pw_military_press',
 milo:'ar_senton',
 winnie:'sm_cloverleaf',
 bronte:'pw_samoan_drop',
 gus:'st_uppercut',
 nikita:'pw_powerbomb',
 jett:'ar_knee',
 alina:'nk_facebuster',
 cedric:'nk_inverted_ddt',
 marisol:'sm_triangle',
 felix:'nk_jumping_neckbreaker',
 eira:'sm_kimura',
 gideon:'sm_stf',
 vera:'sm_arm_triangle',
 tomas:'nk_cutter',
 ari:'nk_cutter',
 tomasash:'st_spinning_backfist',
 kezia:'sm_boston',
 dev:'st_superkick',
 liya:'ar_shooting_star',
 emmett:'sm_boston',
 nadia:'ar_corkscrew',
 leandro:'ar_missile_low',
 iris:'sm_short_arm_scissors',
 kellan:'ar_corkscrew',
 ayla:'nk_snap_ddt',
 sasha:'ar_cross_arm',
 morgan:'nk_piledriver',
 noelle:'sm_sharpshooter',
 ash:'pw_sitout',
 zane:'pw_body_slam',
 elodie:'nk_jawbreaker',
 bashir:'st_ripcord',
 cleo:'sm_figure_four'
});
function namedFinishMove(worker,submission=!!worker?.sub,top=false){
 const valid=id=>{const n=Graph.A[id];return !!n&&!n.reverse&&!n.blockOf&&!n.counterOf&&!n.nearfall&&(submission?n.family==='submission':top?n.family==='aerial':!['submission','pin','rest'].includes(n.family));};
 const authored=NAMED_FINISH_MOVES[worker?.id];
 const fallback=submission?'sm_crossface':top||worker?.style==='Spectacle'?'ar_frog':worker?.style==='Brawl'?'pw_scoop_powerslam':'nk_cutter';
 return [authored,...(D.PROFILES[worker?.id]?.signature||[]),fallback].find(valid)||fallback;
}
function namedMoveCue(M,worker,outcome='landed',opt={}){
 const side=worker===M.w?'w':worker===M.f?'f':worker.id===M.w.id?'w':'f';
 return {kind:'finisher',side,...(M.o.teams?{workerId:worker.id,opponentId:(side==='w'?M.f:M.w).id}:{}),name:worker.finisher,moveId:namedFinishMove(worker,opt.submission??!!worker.sub,!!opt.top),outcome,...opt};
}
function decisive(M,A,Df,step,end){
 if(A.sub){
  say(M,`${A.short} locks in ${the(A.finisher)}!`,'play',{...step(),big:true,pause:1,namedMoveCue:namedMoveCue(M,A)});
  say(M,`${Df.short} reaches for the ropes…`,'play',{...step(),pause:2});
  say(M,`${Df.short} TAPS!`,'count',{...step(),big:true});
 }else{
  say(M,`${A.short} hits ${the(A.finisher)}!`,'play',{...step(),big:true,pause:1,namedMoveCue:namedMoveCue(M,A)});
  say(M,'The cover.','count',{...step(),pause:1});
  say(M,'ONE!','count',{...step(),big:true,pause:1});say(M,'TWO!','count',{...step(),big:true,pause:2});say(M,'THREE!','count',{...step(),big:true});
 }
 say(M,end,'bell',{...step(),big:true});
}
/* ---- v3.3 finish routes: 4–6 believable ways to deliver each booked result ---- */
function finishContext(M){
 const g=M.graph||{},p=Psy.get(M),ev=g.events||[];
 return {dmgW:g.damage?.w||0,dmgF:g.damage?.f||0,partW:g.targets?.w||p.target,partF:g.targets?.f||'ribs',
  wRev:ev.filter(e=>e.reverse&&e.preControl==='f').length,fRev:ev.filter(e=>e.reverse&&e.preControl==='w').length,
  heat:Math.max(M.o.feudHeat||0,0),tiredW:M.wSt<30,tiredF:M.fSt<30,gap:M.wSt-M.fSt};
}
/* ---- v0.3.22 the referee: cheap shots can be seen, warned and, for your wrestler, end the match ---- */
function dqHash(text){let h=2166136261;for(const ch of String(text)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return ((h>>>0)%10007)/10007;}
function noDQ(M){return ['nodq','anywhere'].includes(M.stip||M.o.stip)||['win_dq','lose_dq'].includes(M.o.finish)||M.outcome!=='booked';}
function referee(M,side){
 if(noDQ(M)||M.stage!=='live')return;
 const ref=M.ref??={w:0,f:0};
 // The referee does not see everything; the television promotions' officials see more. Hashed, so the
 // match's own random numbers are untouched.
 // After a warning the referee is watching that wrestler closely.
 const p=(side==='w'&&ref.w?.5:.2)+(['traditional','cold'].includes(M.p?.personality)?.08:0);
 if(dqHash((M.o.seed||0)+'|ref|'+side+'|'+M.t)>=p)return;
 if(side==='f'){if(!ref.f){ref.f=1;say(M,`The referee saw that one. ${M.f.short} gets a warning.`,'story',{who:'colour'});}return;}
 // A professional heeds the first warning; anybody else may not.
 if(!ref.w){ref.w=1;say(M,`The referee saw the cheap shot and warns ${M.w.short}. Next time, it is over.`,'bad',{big:true,pause:1,who:'colour'});mark(M,'warning',1);return;}
 if(M.w.pro>=78){if(ref.w===1){ref.w=2;say(M,`${M.w.short} nearly takes another liberty, then remembers the warning.`,'story',{who:'colour'});}return;}
 // Unscripted disobedience alone isn't a manager instruction to sacrifice
 // the booked finish. Only an explicit free leash / fired-up instruction can
 // turn repeated cheap shots into a referee DQ; an off-layout scripted worker
 // receives the last warning and pulls back. Caught run-ins are handled apart.
 if(!(M.leash==='free'||M.talk==='fire')){if(ref.w===1){ref.w=2;say(M,`A final warning for ${M.w.short}. The referee means it.`,'story',{who:'colour'});}return;}
 M.dqCall={why:'cheap',side:'w',at:M.t};
}
const count3=(M,step)=>{say(M,'ONE!','count',{...step(),big:true,pause:1});say(M,'TWO!','count',{...step(),big:true,pause:2});say(M,'THREE!','count',{...step(),big:true});};
// MF2: additional clean terminal methods are explicit signed alternatives.
// Do not alter the legacy seeded fallback distribution for unsigned or old sheets.
function cleanAlternatives(side){
 const win=side==='w',winner=(w,f)=>win?w:f;
 const inRing=M=>['w','f'].every(k=>M.graph?.physical?.locations?.[k]==='ring');
 const upright=M=>inRing(M)&&M.story?.position==='standing';
 const fresh=x=>win?!x.tiredW:!x.tiredF;
 const reversals=x=>win?x.wRev:x.fRev;
 const agile=(w,f)=>(D.PROFILES[winner(w,f).id]?.kg||85)<110;
 const technical=(w,f)=>winner(w,f).style==='Technical';
 const pin=(id,when,line,end)=>({id,plannedOnly:true,when,run(M,w,f,step){
  const A=winner(w,f),B=win?f:w;
  say(M,line(A,B),'play',{...step(),big:true,pause:1,finishCue:{kind:id,side}});
  count3(M,step);
  say(M,end(A,B),'bell',{...step(),big:true});
 }});
 return [
  pin('small_package',(x,M)=>upright(M)&&fresh(x),
   (A,B)=>A.short+' catches '+B.short+' coming forward and folds them into a small package!',
   A=>A.name+' wins with a clean small package.'),
  pin('backslide',(x,M)=>upright(M)&&fresh(x)&&reversals(x)>=1,
   (A,B)=>A.short+' slips behind '+B.short+', hooks both arms and pulls them into a backslide!',
   A=>A.name+' wins with the backslide.'),
  pin('crucifix_pin',(x,M,w,f)=>upright(M)&&fresh(x)&&agile(w,f),
   (A,B)=>A.short+' traps '+B.short+'’s arms, rolls through and holds both shoulders down in a crucifix!',
   A=>A.name+' wins with a clean crucifix pin.'),
  {id:'crossface_submission',plannedOnly:true,when:(x,M,w,f)=>inRing(M)&&fresh(x)&&technical(w,f),
   run(M,w,f,step){
    const A=winner(w,f),B=win?f:w;
    say(M,A.short+' takes '+B.short+' down, traps the arm and locks in a crossface!','play',{...step(),big:true,pause:2,finishCue:{kind:'crossface_submission',side}});
    say(M,B.short+' TAPS!','count',{...step(),big:true,finishCue:{kind:'submission_end',side}});
    say(M,A.name+' wins by submission.','bell',{...step(),big:true});
   }}
 ];
}
const FINISH_ROUTES={
 win_clean:[
  {id:'finisher',when:()=>true,run(M,w,f,step){
   say(M,`${f.short} reaches for the waistlock, but ${w.short} elbows free and turns into position!`,'play',{...step(),pause:1});
   say(M,`${w.short} pulls ${f.short} into position, then signals for ${the(w.finisher)}…`,'play',{...step(),pause:1});
   decisive(M,w,f,step,`${w.name} wins it clean.`);}},
  {id:'reversal_finisher',when:x=>x.wRev>=3,run(M,w,f,step){
   say(M,`${f.short} goes for ${the(f.finisher)}, but ${w.short} has seen it all night and slips out the back!`,'play',{...step(),pause:1,namedMoveCue:namedMoveCue(M,f,'escaped')});
   decisive(M,w,f,step,`${w.name} countered at the decisive moment and wins it clean.`);}},
  {id:'top_rope',when:(x,M,w)=>w.style==='Spectacle'&&!x.tiredW,run(M,w,f,step){
   say(M,`${w.short} drops ${f.short} with a kick and climbs to the top rope. The whole building stands.`,'play',{...step(),pause:1});
   say(M,`${w.short} flies and hits ${the(w.finisher)} from the top!`,'play',{...step(),big:true,pause:1,namedMoveCue:namedMoveCue(M,w,'landed',{top:true,submission:false})});
   say(M,'The cover.','count',{...step(),pause:1});count3(M,step);
   say(M,`${w.name} wins it clean from the top rope.`,'bell',{...step(),big:true});}},
  {id:'limb_finish',when:x=>x.dmgF>=4,run(M,w,f,step){
   say(M,`${w.short} goes back to the damaged ${M.graph?.targets?.f||'leg'} one more time. ${f.short} can barely stand.`,'play',{...step(),pause:1});
   decisive(M,w,f,step,`${w.name} wore ${f.short} down and wins it clean.`);}},
  {id:'strike_knockout',when:(x,M,w)=>w.style==='Brawl',run(M,w,f,step){
   say(M,`${w.short} and ${f.short} stand in the middle trading forearms. ${f.short}’s knees buckle first.`,'play',{...step(),pause:1});
   say(M,`${w.short} hits ${the(w.finisher)} before ${f.short} can fall!`,'play',{...step(),big:true,pause:1,namedMoveCue:namedMoveCue(M,w,'landed',{submission:false})});
   say(M,'The cover.','count',{...step(),pause:1});count3(M,step);
   say(M,`${w.name} wins it clean. That was a fight.`,'bell',{...step(),big:true});}},
  {id:'outlasted',when:x=>x.tiredF&&x.gap>=15,run(M,w,f,step){
   say(M,`${f.short} is out on their feet. ${w.short} still has something left.`,'play',{...step(),pause:1});
   decisive(M,w,f,step,`${w.name} outlasted ${f.short} and wins it clean.`);}}
 ],
 win_dirty:[
  {id:'tights',when:()=>true,run(M,w,f,step){
   say(M,`${f.short} has ${w.short} reeling, but a commotion at ringside draws the referee's attention!`,'play',{...step(),pause:1});
   say(M,`${w.short} catches ${f.short} with a sudden roll-up and grabs a fistful of tights while the referee is looking away!`,'play',{...step(),big:true,pause:1});
   say(M,'The referee turns back, sees shoulders down, and drops to count. The illegal grip goes unnoticed.','play',{...step(),pause:1});
   count3(M,step);say(M,`${w.short} steals it! ${M.crowd>=60?'The crowd let them have it.':'Scattered boos.'}`,'bell',{...step(),big:true});}},
  {id:'feet_on_ropes',when:()=>true,run(M,w,f,step){
   say(M,`${f.short} charges, and ${w.short} pulls them down into a cover near the ropes. The referee is checking the other side of the ring.`,'play',{...step(),pause:1});
   say(M,`${w.short} puts both feet on the ropes for extra leverage!`,'play',{...step(),ropeContact:'leveragePin',big:true,pause:1});
   say(M,'The referee turns back, sees shoulders down, and drops to count. Nobody sees the feet.','play',{...step(),pause:1});
   count3(M,step);say(M,`${w.short} steals it with the ropes! ${M.crowd>=60?'The crowd are furious.':'Boos ring out.'}`,'bell',{...step(),big:true});}},
  {id:'eye_poke',when:(x,M,w)=>['Brawl','Story'].includes(w.style),run(M,w,f,step){
   say(M,`${f.short} sets for ${the(f.finisher)}, but the referee is checking a turnbuckle pad.`,'play',{...step(),pause:1});
   say(M,`${w.short} jabs a thumb in the eye and rolls ${f.short} up!`,'play',{...step(),big:true,pause:1});
   say(M,'The referee turns back, sees shoulders down, and drops to count. The thumb was never seen.','play',{...step(),pause:1});
   count3(M,step);say(M,`${w.short} cheated and got away with it!`,'bell',{...step(),big:true});}},
  {id:'referee_bump',when:x=>x.heat>=40,run(M,w,f,step){
   say(M,`${w.short} ducks, and ${f.short} runs straight into the referee! The official is down.`,'play',{...step(),pause:1});
   say(M,`${w.short} pins ${f.short} and keeps holding the ropes for leverage while the referee crawls over.`,'play',{...step(),big:true,pause:1});
   say(M,'The referee turns back, sees shoulders down, and slowly makes the count.','play',{...step(),pause:1});
   count3(M,step);say(M,`${w.short} steals it in the chaos! ${f.short} cannot believe it.`,'bell',{...step(),big:true});}}
 ],
 lose_protected:[
  {id:'rope_rollup',when:()=>true,run(M,w,f,step){
   say(M,`${w.short} hits ${the(w.finisher)}!`,'play',{...step(),big:true,pause:1,namedMoveCue:namedMoveCue(M,w,'landed',{submission:false})});say(M,'Cover!','count',{...step(),pause:1});
   say(M,'ONE!','count',{...step(),big:true,pause:1});say(M,'TWO!','count',{...step(),big:true,pause:2});
   say(M,`${f.short}’s foot is on the rope!`,'crowd',{...step(),ropeContact:'footBreak',big:true,pause:1});
   say(M,M.graph?.damage?.w>=3?`${w.short} argues with the referee, momentarily forgetting the injured ${Psy.get(M).target}. ${f.short} rolls up from behind with a handful of tights!`:`${w.short} argues with the referee and turns away for a second. ${f.short} takes advantage with a roll-up and a fistful of tights!`,'play',{...step(),big:true,pause:1});
   say(M,'ONE! TWO! THREE!','count',{...step(),big:true});
   say(M,`${w.name} was robbed, and everyone saw it.`,'bell',{...step(),big:true});}},
  {id:'slow_count',when:()=>true,run(M,w,f,step){
   say(M,`${w.short} covers ${f.short}… ONE… TWO… the referee is slow, and ${f.short} kicks out!`,'crowd',{...step(),big:true,pause:1});
   say(M,`${w.short} gets up to argue about the count. ${f.short} grabs the leg and rolls ${w.short} into a schoolboy!`,'play',{...step(),big:true,pause:1});
   say(M,'ONE! TWO! THREE!','count',{...step(),big:true});
   say(M,`${w.name} had it won. Everyone in the building saw the slow count.`,'bell',{...step(),big:true});}},
  {id:'exhausted_cover',when:x=>x.tiredW,run(M,w,f,step){
   say(M,`${w.short} hits ${the(w.finisher)}! But ${w.short} is too exhausted to make the cover!`,'play',{...step(),big:true,pause:1,namedMoveCue:namedMoveCue(M,w,'landed',{submission:false,exhausted:true})});
   say(M,`Both are down. ${f.short} rolls over and drapes an arm across ${w.short}.`,'play',{...step(),pause:1});
   say(M,'ONE! TWO! THREE!','count',{...step(),big:true});
   say(M,`${w.name} did everything but make the cover.`,'bell',{...step(),big:true});}},
  {id:'injury_gives',when:x=>x.dmgW>=3,run(M,w,f,step){
   say(M,`${w.short} sets ${f.short} up for ${the(w.finisher)}, but the injured ${M.graph?.targets?.w||Psy.get(M).target} gives way!`,'bad',{...step(),big:true,pause:1,namedMoveCue:namedMoveCue(M,w,'failed')});
   say(M,`${f.short} sees it and rolls ${w.short} up!`,'play',{...step(),pause:1});
   say(M,'ONE! TWO! THREE!','count',{...step(),big:true});
   say(M,`${w.name} was beaten by the injury as much as by ${f.short}.`,'bell',{...step(),big:true});}}
 ],
 lose_clean:[
  {id:'duck_finisher',when:()=>true,run(M,w,f,step){
   say(M,M.graph?.damage?.w>=3?`${w.short} tries to plant on the battered ${Psy.get(M).target}, but hesitates just long enough for ${f.short} to duck the strike and catch ${w.short} off balance!`:`${w.short} lunges for another attack, but ${f.short} ducks beneath it and catches ${w.short} off balance!`,'play',{...step(),pause:1});
   decisive(M,f,w,step,`${f.name} wins, decisively. No excuses.`);}},
  {id:'finisher_reversed',when:x=>x.fRev>=3,run(M,w,f,step){
   say(M,`${w.short} sets up ${the(w.finisher)}, but ${f.short} has been reading it all night and reverses!`,'play',{...step(),big:true,pause:1,namedMoveCue:namedMoveCue(M,w,'escaped')});
   decisive(M,f,w,step,`${f.name} countered and wins, decisively.`);}},
  {id:'submission_defeat',when:x=>x.dmgW>=4,run(M,w,f,step){
   say(M,`${f.short} traps ${w.short}’s damaged ${M.graph?.targets?.w||Psy.get(M).target} and wrenches it back!`,'play',{...step(),big:true,pause:1});
   say(M,`${w.short} reaches for the ropes, but they are too far away…`,'play',{...step(),pause:2});
   say(M,`${w.short} TAPS!`,'count',{...step(),big:true});
   say(M,`${f.name} wins by submission. ${w.short} had nothing left.`,'bell',{...step(),big:true});}},
  {id:'outlasted',when:x=>x.tiredW&&x.gap<=-15,run(M,w,f,step){
   say(M,`${w.short} is out on their feet. ${f.short} still has something left.`,'play',{...step(),pause:1});
   decisive(M,f,w,step,`${f.name} outlasted ${w.short} and wins, decisively.`);}}
 ]
};
// v0.3.22 Booked disqualifications. Who wins is still the contract; the referee simply sees it this time.
FINISH_ROUTES.win_dq=[
 {id:'dq_chair_f',when:()=>true,run(M,w,f,step){
  say(M,`${f.short} is losing it. They slide out, pull a chair from under the ring and walk back in with it.`,'play',{...step(),pause:1});
  say(M,`The referee tries to take it. ${f.short} swings anyway, and ${w.short} is down.`,'play',{...step(),big:true,pause:1});
  say(M,'The bell! The referee has seen enough.','bell',{...step(),pause:1});
  say(M,`${f.name} is disqualified. ${w.name} wins.`,'bell',{...step(),big:true});}},
 {id:'dq_ref_shove_f',when:x=>x.heat>=25,run(M,w,f,step){
  say(M,`${w.short} has ${f.short} in trouble. ${f.short} shoves the referee out of the way to get at them.`,'play',{...step(),big:true,pause:1});
  say(M,'You cannot put hands on the official. The bell goes immediately.','bell',{...step(),pause:1});
  say(M,`${w.name} wins by disqualification. ${f.short} is still arguing.`,'bell',{...step(),big:true});}},
 {id:'dq_low_blow_f',when:(x,M,w,f)=>['Brawl','Story'].includes(f.style),run(M,w,f,step){
  say(M,`${f.short} sees the finish coming and goes low, right in front of the referee.`,'play',{...step(),big:true,pause:1});
  say(M,'The referee does not even have to think about it.','bell',{...step(),pause:1});
  say(M,`${f.name} is disqualified. ${w.short} wins, doubled over.`,'bell',{...step(),big:true});}}
];
FINISH_ROUTES.lose_dq=[
 {id:'dq_chair_w',when:()=>true,run(M,w,f,step){
  say(M,`${w.short} has had enough of ${f.short}. Out under the ropes, back with a chair.`,'play',{...step(),pause:1});
  say(M,`The referee is right there. ${w.short} swings it anyway.`,'play',{...step(),big:true,pause:1});
  say(M,'The bell! The referee had no choice.','bell',{...step(),pause:1});
  say(M,`${w.name} is disqualified. ${f.short} wins, but ${f.short} is the one on the floor.`,'bell',{...step(),big:true});}},
 {id:'dq_choke_w',when:x=>x.heat>=25||x.dmgW>=3,run(M,w,f,step){
  say(M,`${w.short} has ${f.short} choked over the bottom rope. The referee counts. One. Two. Three. Four.`,'play',{...step(),big:true,pause:1});
  say(M,`${w.short} will not let go at five.`,'bell',{...step(),pause:1});
  say(M,`${w.name} is disqualified. ${f.short} wins, if you can call it that.`,'bell',{...step(),big:true});}},
 {id:'dq_ref_shove_w',when:(x,M,w)=>w.ego>=65,run(M,w,f,step){
  say(M,`The referee steps in to break it up and ${w.short} shoves the official across the ring.`,'play',{...step(),big:true,pause:1});
  say(M,'The bell goes at once.','bell',{...step(),pause:1});
  say(M,`${w.name} is disqualified. ${f.short} wins.`,'bell',{...step(),big:true});}}
];
// MF3: planned terminal sequences. Each cue represents an actual narrated
// action, not an invented extra graph move. Keep old unsigned distributions.
function contestedAlternatives(side){
 const own=side==='w',actor=(w,f)=>own?w:f;
 const ready=(x,M)=>!(own?x.tiredW:x.tiredF)&&M.story?.position==='standing'&&['w','f'].every(k=>M.graph?.physical?.locations?.[k]==='ring');
 const cheeky=(x,M,w,f)=>ready(x,M)&&['Story','Brawl'].includes(actor(w,f).style);
 const route=(id,kind,when,setup,ending,{dirty=false,pin='schoolboy'}={})=>({
  id,plannedOnly:true,when,run(M,w,f,step){
   const A=actor(w,f),B=own?f:w;
   if(dirty)say(M,'The referee turns away to check the ropes.','play',{...step(),finishCue:{kind:'ref_distracted',side}});
   say(M,setup(A,B),'play',{...step(),big:true,pause:1,finishCue:{kind,side}});
   if(dirty)M.terminalDirty=side;
   say(M,pin==='leverage'?(A.short+' hooks both feet on the ropes while covering '+B.short+'!'):(A.short+' hooks '+B.short+' into a '+(pin==='small_package'?'small package':'schoolboy')+'!'),'play',{...step(),pause:1,finishCue:{kind:pin==='leverage'?'rope_leverage':pin,side}});
   count3(M,step);
   say(M,ending(A,B),'bell',{...step(),big:true});
  }
 });
 return own?[
  route('hidden_low_blow_w','hidden_low_blow',cheeky,(A,B)=>A.short+' catches '+B.short+' with a low blow behind the referee’s back!',A=>A.name+' steals it after the low blow.',{dirty:true}),
  route('fake_injury_w','fake_injury',cheeky,(A,B)=>A.short+' clutches their knee; '+B.short+' checks on them and takes a concealed cheap shot!',A=>A.name+' fooled everyone and steals the pin.',{dirty:true,pin:'small_package'}),
  route('hidden_choke_w','hidden_choke',cheeky,(A,B)=>A.short+' briefly chokes '+B.short+' while the referee is looking away!',A=>A.name+' gets away with it.',{dirty:true})
 ]:[
  route('hidden_low_blow_f','hidden_low_blow',cheeky,(A,B)=>A.short+' catches '+B.short+' with a low blow behind the referee’s back!',(A,B)=>B.name+' was robbed by the unseen low blow.',{dirty:true}),
  route('rope_leverage_f','rope_trap',ready,(A,B)=>A.short+' draws '+B.short+' towards the ropes and catches them off balance!',(A,B)=>B.name+' loses to illegal leverage the referee never saw.',{dirty:true,pin:'leverage'}),
  route('missed_charge_f','missed_charge',ready,(A,B)=>B.short+' charges into the corner, but '+A.short+' steps aside at the last second!',(A,B)=>B.name+' was one missed charge away from victory.'),
  route('showboat_f','showboat',ready,(A,B)=>B.short+' turns to celebrate too early; '+A.short+' slips behind them!',(A,B)=>B.name+' pays for taking their eye off the match.',{pin:'small_package'})
 ];
}
// MF4: booked disqualifications. The offender is the contracted loser;
// the referee's warning and verdict are separate from pin/tap officiating.
function dqAlternatives(side){
 const own=side==='w',offender=(w,f)=>own?w:f;
 const ready=(x,M)=>!['nodq','anywhere','submission'].includes(M.stip||M.o?.stip)&&M.story?.position==='standing'&&['w','f'].every(k=>M.graph?.physical?.locations?.[k]==='ring');
 const hot=(x,M)=>ready(x,M)&&x.heat>=25;
 const heel=(x,M,w,f)=>ready(x,M)&&['Story','Brawl'].includes(offender(w,f).style);
 const method=(id,kind,when,first,violation,warning=true)=>({
  id:id+'_'+side,plannedOnly:true,when,run(M,w,f,step){
   const A=offender(w,f),B=own?f:w;
   if(first)say(M,first(A,B),'play',{...step(),big:true,pause:1,finishCue:{kind:kind+'_setup',side}});
   if(warning){const countTo=kind==='dq_corner_break'||kind==='dq_rope_choke'?5:0;
    say(M,countTo?'The referee orders '+A.short+' to release: one, two, three, four, five!':'The referee orders '+A.short+' to stop. One final warning.','play',{...step(),pause:1,finishCue:{kind:'dq_warning',side,countTo}});
   }
   say(M,violation(A,B),'play',{...step(),big:true,pause:1,finishCue:{kind,side}});
   M.terminalDirty=side;
   say(M,'The referee waves the match off and signals for the bell!','play',{...step(),big:true,pause:1,finishCue:{kind:'dq_verdict',side}});
   say(M,A.name+' is disqualified. '+B.name+' wins by disqualification.','bell',{...step(),big:true});
  }
 });
 const both=[
  method('dq_repeat_punch','dq_repeat_punch',hot,(A,B)=>A.short+' catches '+B.short+' with a closed fist.',(A,B)=>A.short+' ignores the warning and keeps throwing closed-fist punches at '+B.short+'!'),
  method('dq_corner_break','dq_corner_break',hot,(A,B)=>A.short+' traps '+B.short+' in the corner and keeps attacking.',(A,B)=>A.short+' refuses the mandatory corner break, attacking even after the count of five!'),
  method('dq_eye_rake','dq_eye_rake',heel,null,(A,B)=>A.short+' rakes '+B.short+' across the eyes in full view of the referee!',false)
 ];
 return [...both,...(own?[
  method('dq_low_blow','dq_visible_low_blow',heel,null,(A,B)=>A.short+' deliberately goes low in full view of the referee!',false)
 ]:[
  method('dq_choke','dq_rope_choke',hot,(A,B)=>A.short+' drapes '+B.short+' across the ropes and chokes them.',(A,B)=>A.short+' will not release the illegal choke at five!')
 ])];
}
FINISH_ROUTES.win_clean.push(...cleanAlternatives('w'));
FINISH_ROUTES.lose_clean.push(...cleanAlternatives('f'));
FINISH_ROUTES.win_dirty.push(...contestedAlternatives('w'));
FINISH_ROUTES.lose_protected.push(...contestedAlternatives('f'));
FINISH_ROUTES.win_dq.push(...dqAlternatives('f'));
FINISH_ROUTES.lose_dq.push(...dqAlternatives('w'));
// Contracted route count includes both sides; two additional unbooked outcomes.
const FINISH_ROUTE_COUNT=Object.values(FINISH_ROUTES).reduce((n,l)=>n+l.length,0)+2;
// MF5: stipulation-specific catalogues live beside the ordinary catalogue.
// The planner and engine select from the same result-specific list.
function submissionAlternatives(key){
 const side=key.startsWith('win')?'w':'f',own=side==='w',winner=(w,f)=>own?w:f;
 const fresh=x=>!(own?x.tiredW:x.tiredF),damage=x=>own?x.dmgF:x.dmgW,reversals=x=>own?x.wRev:x.fRev;
 const inRing=M=>['w','f'].every(k=>M.graph?.physical?.locations?.[k]==='ring');
 const ready=(x,M)=>inRing(M)&&fresh(x);
 const heel=(x,M,w,f)=>ready(x,M)&&['Brawl','Story'].includes(winner(w,f).style);
 const hold=(id,move,when=()=>true,opt={})=>({id,when,run(M,w,f,step){
  const A=winner(w,f),B=own?f:w;
  const target=own?M.graph?.targets?.f:M.graph?.targets?.w;
  const targetHold={leg:'sm_ankle_lock',arm:'sm_armbar',neck:'sm_crossface',back:'sm_boston',ribs:'sm_boston'}[Graph.PART_OF[target]];
  const moveId=opt.named?namedFinishMove(A,true):opt.targeted?(targetHold||move):move;
  const title=opt.named?the(A.finisher):'the '+(Graph.A[moveId]?.name||'crossface');
  if(opt.cheat){
   say(M,'The referee turns away to check the ropes.','play',{...step(),finishCue:{kind:'ref_distracted',side}});
   if(opt.cheat==='strike')say(M,A.short+' catches '+B.short+' with an unseen low blow!','play',{...step(),big:true,finishCue:{kind:'hidden_low_blow',side}});
   M.terminalDirty=side;
  }
  if(opt.counter)say(M,A.short+' has been countering the pressure all match; now they catch the opening!','story',{...step()});
  const action=say(M,opt.rope?A.short+' locks in a hold and uses the ropes for illegal leverage!':A.short+' locks in '+title+' on '+B.short+'!','play',{...step(),big:true,pause:2,finishCue:{kind:opt.rope?'sub_rope_hold':'sub_hold',side,moveId},...(opt.named&&!opt.rope?{namedMoveCue:namedMoveCue(M,A,'landed',{submission:true})}:{})});
  if(action)action.stipCue={kind:'submission_selected',side,finish:true,moveId};
  const passout=opt.end==='passout',verbal=opt.end==='verbal';
  const result=passout?B.short+' refuses to submit. The referee checks their response and stops the match!':verbal?B.short+' shouts that they give up! The referee calls for the bell.':B.short+' TAPS!';
  const l=say(M,result,'count',{...step(),big:true,pause:1,finishCue:{kind:'sub_result',side,passout,verbal}});
  if(l)l.stipCue={kind:'submission_end',side,passout,verbal};
  say(M,A.name+(passout?' wins by referee stoppage.':' wins by submission.'),'bell',{...step(),big:true});
  M.finishReceipt={v:1,finisher:opt.named?side:null,route:id};
  if(M.graph?.outcome)M.graph.outcome.method=passout?'submission hold — referee stoppage':verbal?'verbal submission':'submission';
 }});
 if(key==='win_dirty')return [
  hold('sub_illegal_leverage','sm_crossface',()=>true,{cheat:'rope',rope:true}),
  hold('sub_cheap_shot_armbar','sm_armbar',heel,{cheat:'strike'}),
  hold('sub_cheap_shot_ankle','sm_ankle_lock',heel,{cheat:'strike',end:'verbal'})
 ];
 if(key==='lose_protected')return [
  hold('sub_sleeper_stoppage','sm_sleeper',()=>true,{end:'passout'}),
  hold('sub_injured_limb','sm_ankle_lock',(x,M)=>ready(x,M)&&damage(x)>=3,{targeted:true}),
  hold('sub_referee_stoppage','sm_crossface',(x,M)=>inRing(M)&&x.tiredW,{end:'passout'}),
  hold('sub_stolen_leverage','sm_crossface',ready,{cheat:'rope',rope:true})
 ];
 return [
  hold('sub_crossface','sm_crossface'),
  hold('sub_armbar','sm_armbar',ready),
  hold('sub_ankle_lock','sm_ankle_lock',ready),
  hold('sub_verbal_crab','sm_boston',ready,{end:'verbal'}),
  hold('sub_counter_armbar','sm_armbar',(x,M)=>ready(x,M)&&reversals(x)>=1,{counter:true}),
  hold('sub_named','sm_crossface',(x,M,w,f)=>inRing(M)&&!!winner(w,f).sub,{named:true})
 ];
}
// MF6: the selected no-DQ or anywhere route owns its terminal tape.
// Weapons are legal under these stipulations; "dirty" describes the story,
// not a referee violation. Actual cheap tactics still carry their own evidence.
function hardcoreAlternatives(stip,key){
 const side=key.startsWith('win')?'w':'f',own=side==='w',winner=(w,f)=>own?w:f;
 const fresh=x=>!(own?x.tiredW:x.tiredF);
 const ready=(x,M)=>fresh(x)&&(M.story?.position==='standing'||stip==='anywhere'&&M.story?.position==='outside');
 const risky=(x,M)=>ready(x,M)&&!['around','rest'].includes(M.gearPlan?.knock);
 const pin=(id,when,kind,setup,opt={})=>({id,when,run(M,w,f,step){
  const A=winner(w,f),B=own?f:w;
  const action=say(M,setup(A,B),'play',{...step(),big:true,pause:1,...(opt.cue?{finishCue:{kind:opt.cue,side}}:{})});
  if(action)action.stipCue=opt.cue?{kind:'hardcore_selected',side,finish:true}:{kind,side,finish:true,...(opt.location?{location:opt.location,action:opt.action}:{})};
  if(opt.dirty)M.terminalDirty=side;
  if(opt.cue&&opt.cue!=='small_package'&&opt.cue!=='schoolboy'){
   say(M,A.short+' catches '+B.short+' in a small package!','play',{...step(),big:true,finishCue:{kind:'small_package',side}});
  }
  if(!opt.cue){
   const cover=say(M,A.short+' holds both shoulders down.','play',{...step(),pause:1});
   if(cover)cover.stipCue={kind:'hardcore_cover',side};
  }
  count3(M,step);
  say(M,A.name+' wins by pinfall'+(opt.location?' '+({stage:'on the entrance stage',crowd:'in the crowd',ringside:'at ringside',bar:'by the bar',backstage:'backstage',merch:'at the merchandise stall',aisle:'in the aisle',ring:'in the ring'}[opt.location]||''):'')+'.','bell',{...step(),big:true});
  M.finishReceipt={v:1,finisher:null,route:id};
  if(M.graph?.outcome){M.graph.outcome.method='pinfall';if(opt.location){M.graph.outcome.finishLocation=opt.location;Graph.resetPhysical(M,opt.location==='ring'?'ring':'floor');}}
 }});
 const sub=(id)=>({id,when:ready,run(M,w,f,step){
  const A=winner(w,f),B=own?f:w;
  const action=say(M,A.short+' traps '+B.short+' in a crossface!','play',{...step(),big:true,pause:2,finishCue:{kind:'sub_hold',side,moveId:'sm_crossface'}});
  if(action)action.stipCue={kind:'hardcore_selected',side,finish:true};
  const tap=say(M,B.short+' TAPS!','count',{...step(),big:true});if(tap)tap.stipCue={kind:'submission_end',side};
  say(M,A.name+' wins by submission.','bell',{...step(),big:true});
  M.finishReceipt={v:1,finisher:null,route:id};if(M.graph?.outcome)M.graph.outcome.method='submission';
 }});
 if(stip==='nodq'){
  const chair=pin('nd_chair',()=>true,'chair_finish',(A,B)=>A.short+' drives '+B.short+' down onto a chair in the ring!');
  const table=pin('nd_table',()=>true,'table_finish',(A,B)=>A.short+' slams '+B.short+' through a table!');
  if(key==='win_clean')return [chair,pin('nd_table',risky,'table_finish',(A,B)=>A.short+' slams '+B.short+' through a table!'),sub('nd_crossface')];
  if(key==='lose_clean')return [table,pin('nd_chair',risky,'chair_finish',(A,B)=>A.short+' drives '+B.short+' down onto a chair in the ring!'),sub('nd_crossface')];
  if(key==='win_dirty')return [
   pin('nd_chair_reverse',()=>true,'chair_reverse',(A,B)=>B.short+' raises a chair, but '+A.short+' takes it away and strikes back!'),
   pin('nd_low_blow',ready,null,(A,B)=>A.short+' goes low. The referee cannot disqualify them!',{cue:'hidden_low_blow',dirty:true}),
   pin('nd_fake_injury',ready,null,(A,B)=>A.short+' feigns an injury, then catches '+B.short+' with a surprise cheap shot!',{cue:'fake_injury',dirty:true})
  ];
  return [
   pin('nd_chair_miss',()=>true,'chair_miss',(A,B)=>B.short+' swings the chair, misses, and '+A.short+' catches them in a roll-up!'),
   pin('nd_missed_charge',ready,null,(A,B)=>B.short+' misses a corner charge and crashes into the buckles!',{cue:'missed_charge'}),
   pin('nd_showboat',ready,null,(A,B)=>B.short+' celebrates too soon and '+A.short+' sneaks up behind them!',{cue:'showboat'})
  ];
 }
 const floor=(id,location,action,when,setup,opt={})=>pin(id,when,'anywhere_terminal',setup,{location,action,...opt});
 if(key==='win_clean')return [
  floor('fca_stage','stage','slam',()=>true,(A,B)=>A.short+' brings '+B.short+' down hard on the entrance stage!'),
  floor('fca_ringside','ringside','slam',ready,(A,B)=>A.short+' slams '+B.short+' onto the ringside floor!'),
  floor('fca_crowd','crowd','strike',ready,(A,B)=>A.short+' catches '+B.short+' with a decisive strike among the fans!')
 ];
 if(key==='lose_clean')return [
  floor('fca_bar','bar','slam',()=>true,(A,B)=>A.short+' slams '+B.short+' onto the floor by the bar!'),
  floor('fca_backstage','backstage','strike',ready,(A,B)=>A.short+' catches '+B.short+' with a decisive blow in the entrance passage!'),
  floor('fca_ring','ring','cradle',ready,(A,B)=>A.short+' catches '+B.short+' with a cradle in the ring!')
 ];
 if(key==='win_dirty')return [
  floor('fca_merch','merch','rollup',()=>true,(A,B)=>A.short+' shoves '+B.short+' into the merchandise stall and rolls them up!'),
  floor('fca_crowd_rollup','crowd','rollup',ready,(A,B)=>A.short+' takes advantage of the chaos among the fans and rolls '+B.short+' up!'),
  floor('fca_aisle_low','aisle','low',ready,(A,B)=>A.short+' goes low in the aisle and folds '+B.short+' into a cover!',{dirty:true})
 ];
 return [
  floor('fca_aisle_rollup','aisle','rollup',()=>true,(A,B)=>B.short+' argues with a fan in the aisle; '+A.short+' rolls them up!'),
  floor('fca_barricade_miss','ringside','miss',ready,(A,B)=>B.short+' misses a charge and crashes into the barricade; '+A.short+' takes the opening!'),
  floor('fca_bar_distraction','bar','rollup',ready,(A,B)=>B.short+' turns towards the commotion at the bar; '+A.short+' catches them from behind!')
 ];
}
const STIP_KEYS=['win_clean','win_dirty','lose_protected','lose_clean'];
const STIP_FINISH_ROUTES={
 submission:Object.fromEntries(STIP_KEYS.map(key=>[key,submissionAlternatives(key)])),
 nodq:Object.fromEntries(STIP_KEYS.map(key=>[key,hardcoreAlternatives('nodq',key)])),
 anywhere:Object.fromEntries(STIP_KEYS.map(key=>[key,hardcoreAlternatives('anywhere',key)]))
};
function finishRoutesFor(finish,stip){
 return STIP_FINISH_ROUTES[stip]?.[finish]||FINISH_ROUTES[finish]||FINISH_ROUTES.win_clean;
}
function totalFinishRouteCount(){
 return FINISH_ROUTE_COUNT+Object.values(STIP_FINISH_ROUTES).reduce((n,byResult)=>n+Object.values(byResult).reduce((m,l)=>m+l.length,0),0);
}
// Shared read-only evidence for live preparation and the final eligibility gate.
function tagFinishEvidence(M){
  const g=M.graph||{},pair={w:M.w.id,f:M.f.id},partOf={'lower back':'back','left knee':'leg',ankle:'leg',neck:'neck',shoulder:'arm',ribs:'ribs'};
  const events=[...(g.archive||[]).filter(e=>e.participants?.w===pair.w&&e.participants?.f===pair.f),...(g.events||[])];
  const successful=e=>!e.botched&&!e.blocked&&['aerialResolution','grappleResolution','strikeResolution','contactResolution'].every(k=>!e[k]||e[k]===(e.reverse?'counter':'landed'));
  const focus=side=>events.filter(e=>e.victim===side&&successful(e)&&Graph.A[e.id]?.focus&&e.part===g.targets?.[side]&&(!Graph.A[e.id].part||!partOf[e.part]||Graph.A[e.id].part===partOf[e.part]));
  const reversals=side=>events.filter(e=>e.reverse&&e.control===side&&e.preControl!==(side)&&['w','f'].includes(e.preControl)&&successful(e));
  const w=focus('w'),f=focus('f'),wr=reversals('w'),fr=reversals('f');
  const sum=rows=>rows.reduce((n,e)=>n+Graph.A[e.id].focus,0);
  const evidence={pair,partW:g.targets?.w,partF:g.targets?.f,damageW:sum(w),damageF:sum(f),reversalsW:wr.length,reversalsF:fr.length,
   moves:{wDamage:w.map(e=>({id:e.id,t:e.t})),fDamage:f.map(e=>({id:e.id,t:e.t})),wReversals:wr.map(e=>({id:e.id,t:e.t})),fReversals:fr.map(e=>({id:e.id,t:e.t}))}};

 return evidence;
}
function pickFinishRoute(M){
 const stip=M.stip||M.o.stip,list=finishRoutesFor(M.o.finish,stip),x=finishContext(M);
 if(M.o.tagPlan?.finishRoute)M.tagFinishEvidence=tagFinishEvidence(M);
 const specific=STIP_FINISH_ROUTES[stip]?.[M.o.finish]===list;
 const cautious=['around','rest'].includes(M.gearPlan?.knock),legal=r=>!(cautious&&r.id==='top_rope')&&r.when(x,M,M.w,M.f);
 const agreed=M.o.sheet?.finishRoute&&list.find(r=>r.id===M.o.sheet.finishRoute);
 // The agreed route is preferred only if its real in-ring preconditions hold.
 // Otherwise choose another legal route to the SAME contracted result.
 const tagStatic=r=>!M.o.tagPlan||!root.OfficeRoom?.finishRouteStatic||root.OfficeRoom.finishRouteStatic(r.id,M.w,M.f,{finish:M.o.finish,heat:x.heat,contract:{stip}});
 const tagEvidence=M.tagFinishEvidence,agreedContext=tagEvidence?{...x,dmgW:tagEvidence.damageW,dmgF:tagEvidence.damageF,wRev:tagEvidence.reversalsW,fRev:tagEvidence.reversalsF}:x;
 const cast=M.o.tagPlan,castFits=!cast||(!cast.finisher||cast.finisher===M.w.id)&&(!cast.finishOpponent||cast.finishOpponent===M.f.id);
 if(agreed&&castFits&&!(cautious&&agreed.id==='top_rope')&&tagStatic(agreed)&&agreed.when(agreedContext,M,M.w,M.f)){M.r();return agreed;}
 if(agreed)M.finishRouteFallbackFrom=agreed.id;
 if(specific){
  // Old stipulation sheets named ordinary finishes which used to be overridden.
  // Preserve the booked winner and choose only a method from the applicable catalogue.
  M.r();
  if(M.o.sheet?.finishRoute&&!agreed)M.finishRouteFallbackFrom=M.o.sheet.finishRoute;
  const named=!agreed&&list.find(r=>r.id==='sub_named'&&legal(r));
  return named||list.find(legal)||list[0];
 }
 let ok=list.filter(r=>!r.plannedOnly&&legal(r)&&tagStatic(r)&&(!cast||r!==agreed||!M.finishRouteFallbackFrom));
 // A default method may still be the only legal way to honour the result;
 // the separate cast and fallback receipts prevent credit for the agreement.
 if(!ok.length)ok=list.filter(r=>!r.plannedOnly&&legal(r)&&tagStatic(r));
 // Specific routes earn more weight than the default, so the match so far shapes the ending.
 const weights=ok.map((r,i)=>i===0&&ok.length>1?.6:1.2);
 let n=M.r()*weights.reduce((a,b)=>a+b,0);
 for(let i=0;i<ok.length;i++){n-=weights[i];if(n<0)return ok[i];}
 return ok[ok.length-1];
}
/* ---- the finish ---- */
function finish(M){
 // Snapshot the real closing tape BEFORE the scripted finish extends M.t.
 // No random draw, finish-route change or synthetic move is introduced.
 M.finishingRunway=Graph.closingRunway(M);
 Graph.finishCue(M);
 const w=M.w,f=M.f,o=M.o;let at=M.t;const step=(n=4)=>(at+=n,{at});
 // The microphone story is a real obligation, not flavour text.
 const promise=o.teams?null:o.promo?.promise?.type;
 if(promise==='win'){
  say(M,o.finish.startsWith('win')||M.outcome==='double'?w.short+' promised a victory before the bell. This is the moment to deliver it.':w.short+' promised a victory before the bell. The match is slipping away from that promise.','story',{...step()});
 }else if(promise==='finisher'){
  say(M,o.finish==='win_clean'?w.short+' told everyone exactly which finishing move to expect. Now the opponent knows what is coming.':w.short+' named the finishing move in that earlier promo, but the chance to use it is disappearing.','story',{...step()});
 }else if(promise==='clean'){
  say(M,['win_clean','lose_clean'].includes(o.finish)?'Both wrestlers promised a straight contest. The official is watching closely.':'A clean fight was promised on the microphone. That promise is now being tested.','story',{...step()});
 }
 if(Psy.get(M).position==='outside'&&o.stip!=='anywhere'){say(M,noCountout(M)?`${w.short} and ${f.short} bring the finish back inside by choice.`:`${w.short} and ${f.short} scramble back inside before the referee reaches ten.`,'play',{...step()});Psy.get(M).position='standing';}
 if(Psy.get(M).position==='mat'){say(M,'They fight back to their feet. Both know the next exchange can end it.','play',{...step()});Psy.get(M).position='standing';}
 Graph.resetPhysical(M);
 if(M.outcome==='nc'){
  say(M,'The referee waves it off. The doctor is in the ring.','bad',{...step(),big:true});
  say(M,'No contest.','bell',{...step(),big:true});
 }else if(M.outcome==='double'){
  if(o.stip==='falls')root.OfficeStips?.prepareFinalFalls(M,'w',step);
  if(f.sub||o.stip==='submission'){say(M,`${f.short} locks in ${f.sub?the(f.finisher):'a crossface'}!`,'play',{...step(),big:true,pause:1,...(f.sub?{namedMoveCue:namedMoveCue(M,f)}:{finishCue:{kind:'sub_hold',side:'f',moveId:'sm_crossface'}})});say(M,`${w.short} should be tapping now…`,'play',{...step(),pause:2});
   say(M,`${w.short} BREAKS THE HOLD! Nobody saw that coming!`,'crowd',{...step(),big:true,pause:1});}
  else{say(M,`${f.short} hits ${the(f.finisher)}! Cover!`,'play',{...step(),big:true,pause:1,namedMoveCue:namedMoveCue(M,f,'landed',{submission:false})});
   say(M,'ONE!','count',{...step(),big:true,pause:1});say(M,'TWO!','count',{...step(),big:true,pause:2});
   say(M,`${w.short} KICKS OUT! Nobody saw that coming!`,'crowd',{...step(),big:true,pause:1});}
  say(M,`${f.short} looks at the referee. The referee looks at the curtain.`,'agent',{...step(6),pause:1,who:'pbp'});
  say(M,`That was not the plan. ${M.p.name} will want a word.`,'agent',{...step(0)});
  if(o.stip==='submission'){
   const route=STIP_FINISH_ROUTES.submission.win_clean.find(r=>r.id===(w.sub?'sub_named':'sub_crossface'));
   M.finishRoute=route.id;if(M.graph?.outcome)M.graph.outcome.route=route.id;
   route.run(M,w,f,step);
  }else{
   decisive(M,w,f,step,`${w.name} has pulled off the upset!`);
   M.finishReceipt={v:1,finisher:'w',route:null};
  }
  if(o.stip==='falls')root.OfficeStips?.recordFinalFall(M,'w','off_script_finisher',step);
  say(M,`Chaos at ${M.p.venue}.`,'crowd',{...step(),big:true});
 }else if(M.outcome==='dq'){
  const k=M.dqCall||{why:'cheap'};M.finishRoute='dq_'+(k.why==='runin'?'runin':'cheap');
  if(M.graph?.outcome)M.graph.outcome.route=M.finishRoute;
  if(k.why==='runin')say(M,`The referee has seen ${k.who||'somebody'} come over the barrier, and that is that.`,'bad',{...step(),big:true,pause:1});
  else say(M,`${w.short} goes for one more cheap shot, and this time the referee is looking straight at it.`,'bad',{...step(),big:true,pause:1});
  say(M,'The referee calls for the bell!','bell',{...step(),pause:1});
  say(M,`${w.name} is disqualified. ${f.short} wins.`,'bell',{...step(),big:true});
  say(M,`That was not the finish anybody agreed. ${M.p.name} will want a word.`,'agent',{...step(2),who:'runner'});
  lift(M,-8);
 }else{
  // v3.3: twenty finish routes. The contract chooses who wins; the match so far chooses how.
  const route=pickFinishRoute(M);M.finishRoute=route.id;
  if(M.sheet)M.sheet.performedFinishRoute=route.id;
  if(M.finishRouteFallbackFrom){
   const beat=M.sheet?.nodes?.find(b=>b.id==='finish');
   if(beat&&beat.status==='achieved'){
    beat.status='adapted';
    beat.why='The agreed '+M.finishRouteFallbackFrom+' finish was not physically available; '+route.id+' delivered the contracted result instead.';
   }
   say(M,'Road agent: the agreed finish was not there. They call an audible and keep the contracted result.','agent',{...step(),who:'runner'});
  }
  if(M.graph?.outcome)M.graph.outcome.route=route.id;
  // Only credit the bridge when the chosen route is compatible with
  // the already witnessed last exchanges. Never claim the scripted finisher
  // itself was a previously executed physical-graph landing.
  if(M.finishingRunway&&['finisher','top_rope','limb_finish','strike_knockout','outlasted'].includes(route.id)){
   const evidence=M.finishingRunway,who=evidence.winner==='w'?w:f;
   const move=id=>Graph.A[id]?.name||id.replaceAll('_',' ');
   const story=evidence.status==='witnessed'?
    who.short+' genuinely countered the pressure, then worked through the '+
     move(evidence.setup.id)+' and connected with the '+move(evidence.impact.id)+'.':
    who.short+' connected the '+move(evidence.setup.id)+' with the '+
     move(evidence.impact.id)+'.';
   say(M,story+' Those real exchanges have brought the agreed finish into view.',
    'story',{...step(3),who:'colour',textureId:'causal-finish-runway'});
   evidence.spoken=true;
  }
  crowdFinish(M,step);
  const terminalStart=M.log.length;
  route.run(M,w,f,step);
  // Terminal choreography is separate from the physical action graph: retain
  // the actual emitted terminal tape, never fabricate landed graph events.
  const terminal=M.log.slice(terminalStart).filter(l=>l.finishCue||l.stipCue?.finish);
  if(terminal.length&&M.graph?.outcome){
   const side=M.graph.outcome.winner;
   M.graph.outcome.terminalCues=terminal.map(l=>({t:l.t,...(l.finishCue?{cue:{...l.finishCue}}:{}),...(l.stipCue?{stipCue:{...l.stipCue}}:{})}));
   if(route.id==='crossface_submission')M.graph.outcome.method='submission';
   else if(route.plannedOnly)M.graph.outcome.method=o.finish.endsWith('_dq')?'disqualification':'pinfall';
   M.graph.outcome.terminalSide=side;
  }
  const named=['finisher','reversal_finisher','top_rope','limb_finish','strike_knockout','outlasted','duck_finisher','finisher_reversed'].includes(route.id);
  M.finishReceipt??={v:1,finisher:named?(D.FINISHES[o.finish]?.win?'w':'f'):null,route:M.finishRoute||route.id};
  if(M.sheet)M.sheet.performedFinishRoute=M.finishRoute||route.id;
 }
 M.finishReceipt??={v:1,finisher:null,route:M.finishRoute||null};
 if(M.lightingState==='torch'||M.lightingState==='dim')lightingSet(M,'normal','After the bell, the venue crew bring up the house lights.',at);
 crowdAfter(M,step);
 M.t=at;M.stage='over';
 // The bell can interrupt an accepted order. Do not turn an unperformed
 // request into a successful call or invent a move at the result.
 if(M.bigSpotRequest)closePendingBigSpot(M);
 settlePaceEvidence(M);
 M.final=summary(M);
 const pc=M.promoContract||{},type=pc.promise;
 const kept=type&&!M.o.teams?root.OfficeOutcome?.promiseVerdict({finish:M.o.finish},M.final,type):null;
 if(typeof kept==='boolean'){
  const subject={win:'victory',finisher:'the named finishing move',clean:'a clean contest',nocheat:'no shortcuts',counter:'the announced counter'}[type]||'the public promise';
  say(M,M.w.short+' promised '+subject+'. '+(kept?'The match delivered it.':'The match did not deliver it.') ,'story',{...step(),who:'colour',promoCue:{kind:'promise_verdict',side:'w',kept}});
 }
 if(pc.scruples==='they_first'){
  const first=M.graph?.events?.find(e=>e.id==='cheap_shot'&&['w','f'].includes(e.preControl));
  say(M,'Road agent: '+(first?.preControl==='f'?M.f.short+' took the first shortcut, as discussed.':first?.preControl==='w'?M.w.short+' took the first shortcut instead.':'No first cheap shot was witnessed.'),'story',{...step(),who:'runner'});
 }
 if(M.final.structureAssessment){
  const a=M.final.structureAssessment,b=a.structuralCoherence,c=a.planAdherence;
  say(M,(STRUCTURE_LABELS[a.id]||'The planned structure')+': '+b.witnessed+' of '+b.total+' dramatic objectives witnessed; '+c.witnessedCalls+' of '+c.namedCalls+' named calls evidenced. The rating is earned by the wrestling itself.','story',{who:'colour',textureId:'structure-final'});
 }
 if(M.outcome!=='nc'&&M.outcome!=='double')vic(M,M.final.stars>=4?'great':M.final.stars>=2.5?'good':'poor',1,{...step(3)});
 say(M,`Final rating: ${starText(M.final.stars)}`,'rating',{...step(2),big:true});
}
function summary(M){
 root.OfficeSheets?.closeVows?.(M);
 root.OfficeSheets?.DIRECTOR?.finalize(M);
 const s=stars(M,true);
 // Final structure evidence is already settled above; a shortened match may
 // legitimately miss an agreed objective. Report its identity without credit.
 const ringsideEvidence=(M.ringsideEvidence||[]).map(e=>e.id==='home'?
  {...e,missedObjectives:(M.structureDirector?.objectives||[]).filter(o=>o.status==='missed').map(o=>o.id)}:{...e});
 return {stars:s,crowd:Math.round(M.crowd),crowdPeak:Math.round(M.crowdPeak),crowdStart:M.crowdStart,botches:M.botches,spots:M.spots,spotHits:M.spotHits,nearfalls:M.nearfalls,
  script:M.scriptChecks?M.scriptHits/M.scriptChecks:null,callsUsed:M.callsUsed.slice(),ignored:M.ignored,...(ringsideEvidence.length?{ringsideEvidence}:{}),injury:M.injury,injuryPart:M.injuryPart,
  outcome:M.outcome,finishRoute:M.finishRoute||null,crowdTrace:[...(M.crowdTrace||[]),[M.t,Math.round(M.crowd)]],flow:(M.flow||[]).slice(),marks:(M.marks||[]).slice(),starParts:starParts(M).map(([k,label,v])=>[k,label,Math.round(v*100)/100||0]),len:M.len,rehearsed:!!M.o.sheet?.rehearsed,roomNote:root.OfficeRoom?.verify(M)||null,roomBonus:M.o.sheet?.bonus||0,roomFx:M.o.sheet?.fx||null,roomThreads:M.o.sheet?.threads||null,roomThreadUsed:M.o.sheet?.threadUsed||null,roomRepStake:M.o.sheet?.repStake||0,refused:M.refused,shortened:M.shortened,timeDefied:!!M.timeDefied,stiff:M.stiff,foeHurt:M.foeHurt,foeInjuryPart:M.foeInjuryPart||null,workingHurt:M.workingHurt,
  resent:M.resent,promo:M.o.promo||null,...(M.crowdIncidents?.length?{crowdIncidents:M.crowdIncidents.map(x=>({...x}))}:{}),
  finishReceipt:M.finishReceipt?{...M.finishReceipt}:null,
  ...(M.stip==='falls'?{fallPlan:M.fallPlan||null,fallScore:{...M.stipScore},fallLedger:(M.fallLedger||[]).map(e=>({...e,score:{...e.score}}))}:{}),
  corners:{w:M.sheet?.corner?{job:M.sheet.corner.job,fired:!!M.sheet.corner.fired,ok:!!M.sheet.corner.ok,dq:!!M.sheet.corner.dq,hurtRef:!!M.sheet.corner.hurtRef,ejected:!!M.sheet.corner.ejected}:null,f:M.rivalCorner?{job:M.rivalCorner.job,fired:!!M.rivalCorner.fired,ok:!!M.rivalCorner.ok,ejected:!!M.rivalCorner.ejected}:null},
  promoSignals:{
   workerCounter:!!M.graph?.promoCounterPaid,
   workerFinisherSetup:!!M.graph?.events?.some(e=>e.id==='finish_tease'&&e.preControl==='w'),
   workerDirty:M.terminalDirty==='w'||!!M.graph?.events?.some(e=>e.id==='cheap_shot'&&e.preControl==='w'),
   opponentDirty:M.terminalDirty==='f'||!!M.graph?.events?.some(e=>e.id==='cheap_shot'&&e.preControl==='f')
  },
  evidence:evidenceOf(M),nearfallDrama:Graph.nearfallDrama(M),roomNegotiation:M.o.sheet?.negotiation||null,
  ...(root.OfficeSheets?.DIRECTOR?.active(M)?{structure:root.OfficeSheets.DIRECTOR.report(M),structureAssessment:structureAssessment(M),
   ...(Graph.motifSummary(M)?{matchMotif:Graph.motifSummary(M)}:{}),
   ...(Graph.sellingReport(M)?{matchSelling:Graph.sellingReport(M)}:{}),
   ...(M.finishingRunway?{finishingRunway:{...M.finishingRunway}}:{})}:{}),
  psychology:{archetype:M.planId,construction:constructionOf(M),controlChanges:Psy.get(M).changes,target:Psy.get(M).target,targetingBeats:Psy.get(M).focusHits,hopeSpots:Psy.get(M).hopeSpots,graph:{nodes:M.graph?.steps||0,arcs:M.graph?.history?.slice()||[],edges:M.graph?.transitions||0,damage:{...(M.graph?.damage||{w:0,f:0})},nearfallCount:M.graph?.nearfallCount||0,pattern:M.graph?.pattern||M.planId,texture:M.graph?.texture||'classic',restBeats:M.graph?.rests||0,exertion:Math.round(M.graph?.exertion||0),outcome:M.graph?.outcome||null,actions:M.graph?.events?.slice(-40).map(e=>e.id)||[]}},preparation:{note:Object.keys(M.prep).some(k=>M.prep[k]>=1.5)?`${M.w.short}'s preparation helped in the match: ${Object.entries(M.prep).filter(([,v])=>v>=1.5).map(([k])=>k).join(', ')}.`:null},adj:{...M.adj},minutes:Math.round(M.t/60),plan:M.planId,leash:M.leash,talk:M.talk,stamina:Math.round(M.wSt)};
}
// v0.3.12 What happened, as structured facts a rivalry can cite later: who reversed whom and which kind
// of attack, who cheated, who was spent at the bell, who was hurt, and what became of each agreed beat.
// Read-only: it draws no random numbers and changes nothing about the match.
function evidenceOf(M){
 const ev=M.graph?.events||[],len=Math.max(1,M.len||1);
 const out={len:Math.round(len),counters:{w:0,f:0},late:{w:0,f:0},families:{w:[],f:[]},dirty:{w:false,f:false},
  stamina:{w:Math.round(M.wSt),f:Math.round(M.fSt)},injured:{w:M.injury?(M.injuryPart||'body'):null,f:!!M.foeHurt},
  damage:{w:M.graph?.damage?.w||0,f:M.graph?.damage?.f||0},route:M.finishRoute||null,beats:null};
 for(const e of ev){
  const n=Graph.A[e.id];if(!n)continue;
  if(n.reverse&&e.control&&e.preControl&&e.control!==e.preControl){
   const by=e.control==='w'?'w':'f';out.counters[by]++;if(e.t/len>=.58)out.late[by]++;
   if(n.counterOf&&n.family&&!out.families[by].includes(n.family))out.families[by].push(n.family);
  }
  if(e.id==='cheap_shot'&&(e.preControl==='w'||e.preControl==='f'))out.dirty[e.preControl]=true;
 }
 if(['w','f'].includes(M.terminalDirty))out.dirty[M.terminalDirty]=true;
 const s=M.sheet?.signed?M.sheet:null;
 if(s)out.beats=s.nodes.map(b=>({id:b.id,status:b.status,expected:b.actions?.[0]||null,actual:b.actual||null,negotiated:!!b.negotiated}));
 return out;
}
function starText(s){const whole=Math.floor(s),frac=s-whole;return '★'.repeat(whole)+(frac===.25?'¼':frac===.5?'½':frac===.75?'¾':'')+(s===0?'DUD':'');}
function liveStars(M){return stars(M,false)}
function phaseName(M){return M.stage==='entrance'?'Entrances':M.stage==='live'?M.phase?.name||'Feeling out':M.stage==='finish'?'The finish':'Full time'}

root.OfficeMatch={namedFinishMove,storyTarget:M=>Psy.storyTarget(M),create,next,lift,call,canCall,bigSpotPriority,bigSpotDeadline,bigSpotWeight,livePsychology,liveObedienceDelta,resolve,CALLS,FINISH_ROUTES,FINISH_ROUTE_COUNT,STIP_FINISH_ROUTES,tagFinishEvidence,finishRoutesFor,totalFinishRouteCount,liveStars,starText,fmt,phaseName,PHASES,_stars:stars,_starParts:starParts,_construction:constructionOf,_earnedPlanQuality:earnedPlanQuality,GRAPH:Graph,scout:Graph.scout,structureReport:M=>root.OfficeSheets?.DIRECTOR?.report(M)||null,structureAssessment,note:(M,line,who)=>say(M,line,'story',who?{who}:{}),restore(M){M.r=mulberry(M.rState??M.o.seed);
 M.gearPlan??=gearPlan(M.o);M.ringPlan??=ringPlan(M.o);M.lightingPlan??=lightingPlan(M.o);
 // Rebuild derived entrance plans from the immutable signed sheet.
 // Old checkpoints may already contain the obsolete guessed outcome.
 // This changes presentation only, not RNG, match progress or decisions.
 if(M.o?.sheet&&root.OfficeRoom){M.entranceProps=entrancePropPlan(M.o);M.entranceScripts=entranceScriptPlan(M.o,M.entranceProps);}
 else{M.entranceProps??=entrancePropPlan(M.o);M.entranceScripts??=entranceScriptPlan(M.o,M.entranceProps);}
 M.promoContract??=promoContractPlan(M.o);
 // Reconnect the outstanding layout call to its ledger entry after JSON restoration.
 if(M.layoutReturn){const q=M.layoutReturn;const linked=M.ringsideEvidence?.findLast(e=>e.id==='sheet'&&e.at===q.at&&e.from===q.from);if(linked)M.layoutReturn=linked;else{(M.ringsideEvidence??=[]).push(q);}}
 if(root.OfficeSheets?.DIRECTOR?.active(M)&&!M.structureSpoken){
  M.structureSpoken=Object.fromEntries(M.structureDirector.objectives.filter(o=>o.status!=='pending').map(o=>[o.id,o.status]));
 }
 return M}};
})(typeof window!=='undefined'?window:globalThis);
