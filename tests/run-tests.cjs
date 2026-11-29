'use strict';
// Deliberately small, explicit release gate. Historical experiments and
// lengthy research audits are never discovered or executed automatically.
const path=require('node:path'),{spawnSync}=require('node:child_process');
const suites=[
 ['Career finances','early-career-finances.test.cjs'],
 ['Booking','booking-office.test.cjs'],
 ['Match simulation','match-flow.test.cjs'],
 ['Match settlement','match-consequence-integrity.test.cjs'],
 ['Save and recovery','save-integrity.test.cjs'],
 ['Promo decisions','promo-flow.test.cjs'],
 ['Ring animation','ring-animation.test.cjs'],
 ['Switch startup','switch-first-launch.test.cjs'],
 ['Switch speech','switch-speech-repeat.test.cjs']
];
const failures=[];
for(const [label,file] of suites){
 const start=Date.now();
 console.log('\n== '+label+' ==');
 const r=spawnSync(process.execPath,[path.join(__dirname,file)],{stdio:'inherit',timeout:30000});
 if(r.error||r.status!==0){failures.push(label);if(r.error)console.error(r.error);}
 console.log(label+': '+((Date.now()-start)/1000).toFixed(1)+'s');
}
if(failures.length){console.error('Failed: '+failures.join(', '));process.exitCode=1;}
else console.log('PASS: all '+suites.length+' essential gameplay checks');
