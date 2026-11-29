'use strict';
// Singles parity check: run the same seeded long careers in two checkouts and
// compare their complete audit results. Use it to prove a change (for example
// tag-team work with the switch off) leaves singles careers exactly as on main.
//   node tools/compare-careers.cjs <baseline-checkout> [candidate-checkout]
const path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const SCENARIOS=[[13,'lean',2],[27,'balanced',2],[41,'world',3]];
if(process.argv[2]==='--run'){
 const {run}=require(path.join(process.argv[3],'tools/long-career-audit.cjs'));
 const out={};
 for(const [seed,policy,seasons] of SCENARIOS)out[seed+'/'+policy]=crypto.createHash('sha256').update(JSON.stringify(run(seed,{policy,seasons}))).digest('hex');
 process.stdout.write(JSON.stringify(out));
 return;
}
const [base,cand=path.join(__dirname,'..')]=process.argv.slice(2);
if(!base){console.error('usage: node tools/compare-careers.cjs <baseline-checkout> [candidate-checkout]');process.exit(2);}
const runIn=dir=>new Promise((ok,fail)=>cp.execFile(process.execPath,[__filename,'--run',path.resolve(dir)],{maxBuffer:1<<20},(e,so,se)=>e?fail(new Error(se||e.message)):ok(JSON.parse(so))));
Promise.all([runIn(base),runIn(cand)]).then(([a,b])=>{
 let same=true;
 for(const k of Object.keys(a)){const ok=a[k]===b[k];same&&=ok;console.log((ok?'SAME ':'DIFF ')+k);}
 if(!same){console.log('FAIL singles careers differ from the baseline');process.exit(1);}
 console.log('PASS '+Object.keys(a).length+' seeded careers identical to the baseline');
}).catch(e=>{console.error(e.message);process.exit(1);});
