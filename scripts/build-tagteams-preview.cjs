'use strict';
// Separate static artifact for the tagteams branch; never deploys GitHub Pages.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.join(__dirname,'..');
function run(...args){const r=cp.spawnSync(process.execPath,args,{cwd:root,stdio:'inherit'});if(r.status!==0)process.exit(r.status||1);}
for(const p of ['assets/js/tag-teams.js','assets/js/tag-teams-ui.js','assets/js/tag-circuit.js','assets/js/tag-circuit-ui.js','assets/js/tag-match.js','assets/js/tag-bookings.js','assets/js/tag-match-ui.js','assets/js/ring-portrait-sample.js','assets/js/tagteams-preview.js','assets/js/career.js','assets/js/ui.js','tests/tag-teams.test.cjs'])run('--check',p);
run('tests/tag-teams.test.cjs');
run('tests/tag-circuit.test.cjs');
run('tests/tag-match.test.cjs');
run('tests/save-integrity.test.cjs');
const out=path.join(root,'tagteams-preview');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out);
for(const p of ['index.html','favicon.ico','assets','switch','ring-animation-lab.html','beta-vision-preview.html','tools']){
 if(fs.existsSync(path.join(root,p)))fs.cpSync(path.join(root,p),path.join(out,p),{recursive:true});
}
for(const p of ['index.html','switch/index.html','ring-animation-lab.html']){
 const html=fs.readFileSync(path.join(out,p),'utf8');
 const assets=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(x=>x[1].split('?')[0])
  .filter(p=>!/^https?:|^#|^data:/.test(p));
 for(const asset of assets){
  if(asset==='../')continue;
  const resolved=path.resolve(out,asset);
  if(!resolved.startsWith(out+path.sep)||!fs.existsSync(resolved))throw Error(p+' references a missing local asset: '+asset);
 }
}
fs.writeFileSync(path.join(out,'robots.txt'),'User-agent: *\nDisallow: /\n');
fs.writeFileSync(path.join(out,'preview-build.json'),JSON.stringify({
 branch:'tagteams',stage:'Playable tag matches',commit:process.env.RENDER_GIT_COMMIT||null,checks:'tag membership, circuit forecasts, four-worker reservations, legal tags, individual condition, seeded resume, once-only settlement and save integrity passed'
},null,2)+'\n');
console.log('PASS isolated tagteams preview packaged; local entry-point assets exist');
