const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {check,fingerprint}=require('./catalogue-approval.cjs'),manifest=JSON.parse(fs.readFileSync('docs/library-broad-review.json'));
const books=JSON.parse(fs.readFileSync('public-books/catalog.json')),byId=new Map(books.map(b=>[b.id,b]));
assert.equal(manifest.baseline.length,manifest.baselineCount);assert.equal(books.length,manifest.total);
assert.equal(manifest.addedCount,manifest.addedIds.length);assert.equal(manifest.total,manifest.baselineCount+manifest.addedCount);assert(manifest.addedCount>0);
for(const before of manifest.baseline){const b=byId.get(before.id);assert(b);assert.equal(fingerprint(b),before.editionFingerprint);for(const key of ['seoSlug','cover','fallbackCover','sourceSha256'])assert.equal(b[key],before[key],'Existing edition changed: '+before.id)}
check(books);const records=new Map(JSON.parse(fs.readFileSync('docs/catalogue-edition-audit.json')).records.map(r=>[r.id,r])),baseline=new Set(manifest.baseline.map(b=>b.id));
for(const id of manifest.addedIds){
 const b=byId.get(id),p=records.get(id);assert(!baseline.has(id));assert(b&&p?.accepted);
 assert(p.bodyWords>=manifest.minimumBodyWords&&/^[a-f0-9]{64}$/.test(p.bodyTextSha256),'Body completeness missing');
 assert(p.browserOpen?.characters>10000&&p.browserOpen.readableSections>0,'Actual browser opening check missing');
 assert.equal(p.browserOpen.parserSha256,crypto.createHash('sha256').update(fs.readFileSync('app/scripts/book-archive.js','utf8').replace(/\r\n/g,'\n')).digest('hex'));
 assert(b.rightsReview.supportedCharactersChecked&&b.rightsReview.editionMetadataChecked);
 assert(b.rightsReview.listedContributors.length&&b.rightsReview.listedContributors.every(c=>Number.isInteger(c.death)&&c.death<=1945));
 assert.equal(b.delivery.format,'epub');assert(!b.file&&!b.sourceFile);assert(/^https:\/\/gutenberg\.pglaf\.org\//.test(b.delivery.url));
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(b.fallbackCover)).digest('hex'),b.fallbackCoverSha256);
 assert.equal(JSON.parse(fs.readFileSync('catalogue/books/'+id+'.json')).id,id);assert(fs.existsSync('library/'+b.seoSlug+'.html'));
 if(b.rating){assert(b.rating.count>0);assert.equal(Number(b.rating.sourceIdentity.value),id)}
}
assert(!fs.existsSync('features/room.js'));assert(!fs.existsSync('dist/research'));assert(!fs.existsSync('dist/public-books/catalog.json'));
console.log('PASS '+manifest.addedCount+' complete new editions, '+manifest.baselineCount+' unchanged editions, substantive body/rights/renderability evidence, real ratings only, remote book payloads and valid static book routes.');
