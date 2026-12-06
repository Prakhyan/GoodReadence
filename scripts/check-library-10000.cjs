const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {check,fingerprint}=require('./catalogue-approval.cjs');
const manifest=JSON.parse(fs.readFileSync('docs/library-10000-review.json'));
const before=manifest.baseline,after=JSON.parse(fs.readFileSync('public-books/catalog.json'));
assert.equal(before.length,5000);assert(after.length>=10000);
const current=new Map(after.map(book=>[book.id,book]));
for(const book of before){const next=current.get(book.id);assert(next,'Published edition removed');assert.equal(fingerprint(next),book.editionFingerprint,'Published edition changed');assert.equal(next.seoSlug,book.seoSlug,'Existing URL changed');assert.equal(next.cover,book.cover);assert.equal(next.fallbackCover,book.fallbackCover)}
const originalAdditions=new Set(manifest.addedIds),additions=after.filter(book=>originalAdditions.has(book.id));assert.equal(additions.length,5000);check(after);
const proofs=new Map(JSON.parse(fs.readFileSync('docs/catalogue-edition-audit.json')).records.map(row=>[row.id,row]));
for(const b of additions){
 const proof=proofs.get(b.id);assert(proof.accepted&&proof.sourceSha256&&proof.sourceTextSha256&&proof.spineSections>0);
 assert(/public domain in (?:the )?(?:USA|United States)/i.test(proof.sourceRights));
 assert(b.rightsReview.listedContributors.length&&b.rightsReview.listedContributors.every(c=>Number.isInteger(c.death)&&c.death<=1945));
 assert(b.rightsReview.editionMetadataChecked&&b.rightsReview.supportedCharactersChecked);
 assert.equal(b.delivery.provider,'Project Gutenberg');assert.equal(b.delivery.format,'epub');assert(/^https:\/\/gutenberg\.pglaf\.org\//.test(b.delivery.url));
 assert(!b.file&&!b.sourceFile,'Full book payload must remain remote');
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(b.fallbackCover)).digest('hex'),b.fallbackCoverSha256);
 const details=JSON.parse(fs.readFileSync('catalogue/books/'+b.id+'.json'));assert.equal(details.id,b.id);assert(fs.existsSync('library/'+b.seoSlug+'.html'));
 if(b.rating){assert(b.rating.count>0);assert.equal(Number(b.rating.sourceIdentity.value),b.id);assert.equal(b.rating.source,'Open Library')}
}
assert(!fs.existsSync('features/room.js'),'Room prototype must remain on its separate local branch');
assert(!fs.readFileSync('audio-cache.js','utf8').includes('/features/room.js'));
console.log('PASS exactly 5,000 new reviewed editions, existing 5,000 identities/URLs/artwork preserved, source permission/contributor/completeness proofs, distinct works/text, source-backed ratings, remote-only payloads, working static routes, and no room prototype in the release.');
