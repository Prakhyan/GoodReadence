// Verify the publication boundary and compatibility after grouping runtime assets.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const release=JSON.parse(fs.readFileSync('release.json'));
assert.equal(JSON.parse(fs.readFileSync('package.json')).version,release.version);
const routes=JSON.parse(fs.readFileSync('vercel.json')).rewrites.filter(r=>/^\/app\/(scripts|styles)\//.test(r.destination));
assert.equal(routes.length,50);
const worker=fs.readFileSync('audio-cache.js','utf8');
for(const route of routes){assert(fs.existsSync('.'+route.destination),route.destination);assert(!fs.existsSync('.'+route.source),route.source+' should be grouped under app/');assert(fs.existsSync('dist'+route.destination),route.destination+' missing from publication');assert(worker.includes(JSON.stringify(route.source)+':'+JSON.stringify(route.destination)),'Offline legacy alias missing: '+route.source)}
for(const name of ['docs','scripts','.local','research','Backups','START HERE.html','README.md','SECURITY.md'])assert(!fs.existsSync(path.join('dist',name)),'Private/project material published: '+name);
for(const name of ['index.html','library.html','faq.html','contact.html','updates.html']){
 const html=fs.readFileSync(name,'utf8'),scripts=[...html.matchAll(/<script\b[^>]*src="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(scripts).size,scripts.length,'Duplicate scripts in '+name);
 for(const url of scripts)if(!/^https?:/.test(url))assert(fs.existsSync(url.replace(/^\//,'').split('?')[0]),url);
}
for(const file of ['README.md','docs/README.md','docs/PROJECT-MAP.md','docs/GETTING-STARTED.md','CONTRIBUTING.md','SECURITY.md']){
 for(const m of fs.readFileSync(file,'utf8').matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)){
  const url=m[1];if(/^(https?:|#|mailto:)/.test(url))continue;
  assert(fs.existsSync(path.resolve(path.dirname(file),decodeURIComponent(url.split('#')[0]))),'Broken guide link: '+file+' → '+url);
 }
}
console.log('PASS grouped runtime assets, 50 online/offline legacy mappings, publication exclusions, no duplicate scripts and working project-guide links.');
