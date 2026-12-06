// Publish an explicit static artifact; project notes and build tools stay outside it.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.cwd(),output=path.resolve(root,'dist');
assert.equal(path.dirname(output),root,'Build output must remain directly inside this checkout');
if(fs.existsSync(output)){
 assert(!fs.lstatSync(output).isSymbolicLink(),'Build output cannot be a symlink');
 assert(fs.existsSync(path.join(output,'.goodreadence-build')),'Existing dist folder is not a GoodReadence build; move it before building');
 fs.rmSync(output,{recursive:true,force:true});
}
require('./editorial-layout.cjs').landing();require('./editorial-copy.cjs').writePages();require('./render-public-library.cjs');require('./generate-discoverability.cjs');
fs.mkdirSync(output);fs.writeFileSync(path.join(output,'.goodreadence-build'),'Generated static site. Recreate with npm run build:static.\n');
// Explicit names keep a locally saved backup or personal document out of builds.
const runtimeFiles=['app/scripts/marking-tools.js','app/styles/marking-tools.css','app/scripts/mobile-reader.js','app/styles/mobile-reader.css','app/scripts/workspace-tools.js','app/styles/workspace-tools.css','app/scripts/public-cover.js','app/styles/cloud-sync.css','app/styles/support-pages.css','app/scripts/support-pages.js','app/styles/restored-landing.css','app/scripts/product-facts.js','app/scripts/book-cover.js','app/scripts/document-tasks.js','app/scripts/document-worker.js','app/scripts/storage-care.js','app/scripts/editorial.js','app/styles/editorial.css','404.html','about.html','index.html','library.html','faq.html','updates.html','contact.html','privacy.html','cloud-callback.html','app/scripts/offline-install.js','app/styles/offline-install.css','offline-assets.json','app/styles/mobile-ux.css','app/scripts/import-feedback.js','app/scripts/appearance.js','audio-cache.js','app/scripts/cloud-callback.js','app/scripts/cloud-sync.js','app/scripts/device-transfer.js','app/scripts/freehand.js','app/scripts/library-sync.js','app/scripts/library.js','app/scripts/book-archive.js','app/scripts/book-download.js','app/scripts/book-pdf-worker.js','app/scripts/pdf-engine.js','app/scripts/portability-ui.js','app/scripts/portable-data.js','app/scripts/premium-upgrade.js','app/scripts/reader-addons.js','app/scripts/reader-core.js','app/scripts/reader-epub.js','app/scripts/reader-polish.js','app/scripts/reader-refinements.js','app/scripts/reading-comfort.js','app/scripts/update-manager.js','app/styles/discovery-pages.css','app/styles/discovery.css','app/styles/library.css','app/styles/portability.css','app/styles/premium-upgrade.css','app/styles/premium.css','app/styles/reader-polish.css','app/styles/reader-refinements.css','app/styles/reading-comfort.css','app/styles/site.css','app/styles/updates.css','brand-mark.svg','favicon.svg','icon-192.png','icon-512.png','apple-touch-icon.png','icon-maskable-512.png','cloud-config.json','manifest.webmanifest','release.json','robots.txt','sitemap.xml'];
require('node:child_process').execFileSync(process.execPath,['scripts/render-release-history.cjs'],{stdio:'inherit'});
require('node:child_process').execFileSync(process.execPath,['scripts/generate-offline-manifest.cjs'],{stdio:'inherit'});
for(const file of runtimeFiles){const target=path.join(output,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(root,file),target)}
for(const folder of ['features','cloud','assets','library','catalogue','vendor','ambience','textures'])fs.cpSync(path.join(root,folder),path.join(output,folder),{recursive:true});
// Keep complete book payloads out of both the website and future installed-app bundles.
fs.mkdirSync(path.join(output,'public-books'));
for(const book of JSON.parse(fs.readFileSync('public-books/catalog.json'))){const file=book.cover||book.fallbackCover;if(!file)continue;const target=path.join(output,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(file,target)}
for(const forbidden of ['docs','scripts','research','node_modules','server','library-data.json','catalogue-index.json','catalogue-approval.json','package.json','vercel.json'])assert(!fs.existsSync(path.join(output,forbidden)));
const shell=JSON.parse(fs.readFileSync('audio-cache.js','utf8').match(/const SHELL=(\[[\s\S]*?\]);/)[1]);
for(const file of shell)assert(fs.existsSync(path.join(output,file)),'Offline shell asset missing from publication: '+file);
function payloads(folder){return fs.readdirSync(folder,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?payloads(path.join(folder,entry.name)):[path.join(folder,entry.name)])}
assert(!payloads(path.join(output,'public-books')).some(file=>/\.(pdf|epub)$/i.test(file)),'Complete books must stay outside the published app');
console.log('Static publication artifact ready in dist/; source tools and project notes excluded.');
