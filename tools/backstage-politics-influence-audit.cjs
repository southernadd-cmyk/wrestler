'use strict';
// BP4: compare existing career behavior with the sole new decision disabled
// versus enabled. Observational, not a new blanket regression workflow.
const {run}=require('./backstage-politics-career-audit.cjs');
const anchor='const mediator=bpMediator(s,a.id,v.id);';
function before(source){
 if(!source.includes(anchor))throw Error('BP4 baseline anchor missing');
 return source.replace(anchor,'const mediator=null;');
}
function compare(seeds=[13,27,41,91],weeks=48){
 return seeds.map(seed=>({baseline:run(seed,weeks,before),candidate:run(seed,weeks)}));
}
if(require.main===module)console.log(JSON.stringify(compare(),null,2));
module.exports={compare};
