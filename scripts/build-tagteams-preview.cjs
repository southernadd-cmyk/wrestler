'use strict';
// Separate static artifact for the tagteams branch; never deploys GitHub Pages.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.join(__dirname,'..');
function run(...args){const r=cp.spawnSync(process.execPath,args,{cwd:root,stdio:'inherit'});if(r.status!==0)process.exit(r.status||1);}
for(const p of ['assets/js/tag-teams.js','assets/js/tag-teams-ui.js','assets/js/tag-circuit.js','assets/js/tag-circuit-ui.js','assets/js/tag-match.js','assets/js/tag-bookings.js','assets/js/tag-after-bell.js','assets/js/tag-feedback.js','assets/js/tag-grievances.js','assets/js/tag-match-ui.js','assets/js/ring-portrait-sample.js','assets/js/tagteams-preview.js','assets/js/career.js','assets/js/ui.js','tests/tag-teams.test.cjs'])run('--check',p);
run('tests/tag-teams.test.cjs');
run('tests/tag-circuit.test.cjs');
run('tests/tag-match.test.cjs');
run('tests/tag-parity.test.cjs');
run('tests/tag-engine.test.cjs');
run('tests/tag-offers.test.cjs');
run('tests/tag-plan.test.cjs');
run('tests/tag-promo.test.cjs');
run('tests/tag-commentary.test.cjs');
run('tests/tag-after-bell.test.cjs');
run('tests/tag-beta.test.cjs');
run('tests/tag-relationships.test.cjs');
run('tests/tag-feedback.test.cjs');
run('tests/tag-grievances.test.cjs');
run('tests/tag-launch.test.cjs');
run('tests/tag-rivals.test.cjs');
run('tests/tag-balance.test.cjs');
run('tests/tag-ringfax.test.cjs');
run('tests/save-integrity.test.cjs');
const out=path.join(root,'tagteams-preview');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out);
for(const p of ['index.html','favicon.ico','assets','switch','ring-animation-lab.html','beta-vision-preview.html','tools']){
 if(fs.existsSync(path.join(root,p)))fs.cpSync(path.join(root,p),path.join(out,p),{recursive:true});
}
// The repository's entry pages are the live pages: tag modules are loaded but
// switched off. Only this packaged copy opts in, gets its own save namespace and
// title, and loads the browser-only tag screens. Tag matches play on BETA-VISION,
// which loads its own renderer inside its isolated frame.
function inject(p,edits){
 const file=path.join(out,p);let html=fs.readFileSync(file,'utf8');
 for(const [anchor,add,where] of edits){
  if(html.split(anchor).length!==2)throw Error(p+': expected exactly one '+JSON.stringify(anchor));
  html=html.replace(anchor,where==='before'?add+anchor:anchor+add);
 }
 fs.writeFileSync(file,html);
}
const nl=fs.readFileSync(path.join(out,'index.html'),'utf8').includes('\r\n')?'\r\n':'\n';
const lines=xs=>xs.map(x=>x+nl).join('');
inject('index.html',[
 // The preview flag must run before the deferred tag modules check it.
 ['<title>The Office — Wrestling Management</title>',nl+lines(['<meta name="robots" content="noindex,nofollow">','<script src="assets/js/tagteams-preview.js"></script>']).trimEnd(),'after'],
 ['</head>',lines(['<link rel="stylesheet" href="assets/css/tag-teams.css">','<link rel="stylesheet" href="assets/css/tag-match.css">']),'before'],
 ['<script src="assets/js/ui.js',lines(['tag-match-ui.js','tag-circuit-ui.js','tag-teams-ui.js'].map(f=>'<script src="assets/js/'+f+'" defer></script>')),'before']
]);
inject('switch/index.html',[["<script>window.OfficeCareerEdition='switch';</script>",nl+'<script src="assets/js/tagteams-preview.js"></script>','after']]);
for(const [p,need] of [['index.html',['tagteams-preview.js','tag-teams-ui.js','tag-match-ui.js','noindex']],['switch/index.html',['tagteams-preview.js']]]){
 const html=fs.readFileSync(path.join(out,p),'utf8');
 for(const n of need)if(!html.includes(n))throw Error(p+' preview injection missing '+n);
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
