'use strict';
// BP0: run the shipped relationship module with controlled weekly inputs.
// Diagnostic only: do not turn existing defects into regression expectations.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/js/relationships.js'),'utf8');
function fixture(ego=80,loyal=50,pro=65){
 const a={id:'a',name:'A',short:'A',ego,loyal,pro,morale:50,fatigue:0},b={id:'b',name:'B',short:'B',ego:45,loyal:80,pro:80,morale:50,fatigue:0},c={id:'c',name:'C',short:'C',ego:40,loyal:80,pro:80,morale:50,fatigue:0};
 const S={season:1,week:1,roster:[a,b,c],history:[],card:[],free:[],inbox:[],cash:1000};let id=0;
 const G={S,W:id=>S.roster.find(x=>x.id===id),F:()=>null,abs:()=>S.week,clamp:n=>Math.min(100,Math.max(0,n)),save(){},registerResultStage(){},reportError(where,e){throw Error(where+': '+e.message)},msg(m){S.inbox.unshift({...m,id:'m'+ ++id,answer:null})},answer(){},endWeek(){S.week++}};
 const root={OfficeGame:G,OfficeData:{SLOTS:{mid:{rank:1},main:{rank:3}}},OfficeMemory:{remember(){}}};
 vm.runInNewContext(source,{window:root});
 const B=root.OfficeBonds;
 function step(work=[]){for(const [wid,slot] of work)S.history.unshift({season:S.season,week:S.week,wid,slot});G.endWeek();}
 function decisions(){return S.inbox.filter(m=>m.kind==='decision');}
 return {G,S,B,a,b,c,step,decisions};
}
function baseline(){
 const travel=fixture();for(let i=0;i<16;i++)travel.step([['a','mid'],['b','mid']]);
 const jealousy=fixture();for(let i=0;i<16;i++)jealousy.step([['b','main']]);
 const mediation=fixture(80,50,80);mediation.B.shift('a','b',-40,'test','Controlled grievance','seed');mediation.step();
 const first=mediation.decisions().find(m=>m.dtype==='bond_grudge');if(!first)throw Error('expected grudge');
 mediation.G.answer(first.id,'sit');const resolvedScore=mediation.B.score('a','b');
 mediation.B.shift('a','b',-60,'test','New grievance after mediation','second');for(let i=0;i<6;i++)mediation.step();
 const repeat=mediation.decisions().filter(m=>m.dtype==='bond_grudge').length;
 const two=fixture();two.B.shift('a','b',-50,'test','First grievance','one');two.B.shift('a','c',-50,'test','Second grievance','two');two.step();two.step();two.step();
 return {
  sharedTravel:{weeks:16,score:travel.B.score('a','b'),decisions:travel.decisions().map(m=>m.dtype)},
  repeatedExclusion:{weeks:16,score:jealousy.B.score('a','b'),reverse:jealousy.B.score('b','a'),decisions:jealousy.decisions().map(m=>m.dtype),fatigue:jealousy.b.fatigue},
  renewedGrievance:{scoreAfterMediation:resolvedScore,scoreAfterNewGrievance:mediation.B.score('a','b'),grudgeDecisions:repeat},
  simultaneousGrievances:{ab:two.B.score('a','b'),ac:two.B.score('a','c'),trackedAgainst:Object.values(two.S.bonds.grudges).map(g=>g.against),trackedKeys:Object.keys(two.S.bonds.grudges)}
 };
}
if(require.main===module)console.log(JSON.stringify(baseline(),null,2));
module.exports={baseline};
