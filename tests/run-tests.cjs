'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const failed=[];
for(const file of fs.readdirSync(__dirname).filter(x=>x.endsWith('.test.cjs')).sort()){
 console.log('\n== '+file+' ==');
 const r=cp.spawnSync(process.execPath,[path.join(__dirname,file)],{stdio:'inherit'});
 if(r.error)console.error(r.error);
 if(r.error||r.status!==0)failed.push(file);
}
if(failed.length){console.error('\nFailed test files ('+failed.length+'): '+failed.join(', '));process.exitCode=1;}
