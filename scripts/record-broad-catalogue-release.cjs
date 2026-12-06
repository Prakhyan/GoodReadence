// Keep compact permanent baseline evidence; source payloads stay out of Git.
const fs=require('node:fs'),{fingerprint}=require('./catalogue-approval.cjs');
const folder=process.env.CATALOGUE_REVIEW_DIR||'research/expansion-broad';
const before=JSON.parse(fs.readFileSync(folder+'/baseline.json'));
const books=JSON.parse(fs.readFileSync(folder+'/release/catalog.json'));
const ids=JSON.parse(fs.readFileSync(folder+'/release/addition-ids.json')),added=new Set(ids),newBooks=books.filter(b=>added.has(b.id));
const count=field=>Object.fromEntries(newBooks.reduce((m,b)=>m.set(b[field],(m.get(b[field])||0)+1),new Map()));
const report={checked:JSON.parse(fs.readFileSync('release.json')).date,baselineCount:before.length,addedCount:ids.length,total:books.length,minimumBodyWords:5000,
 baseline:before.map(b=>({id:b.id,editionFingerprint:fingerprint(b),seoSlug:b.seoSlug,cover:b.cover,fallbackCover:b.fallbackCover,sourceSha256:b.sourceSha256})),addedIds:ids,
 genres:count('genre'),languages:count('language'),policy:'Actual complete source EPUB reviewed for every addition. Public-domain content statement, resolved contributors deceased by 1945, full ZIP/spine/assets/glyph validation and duplicate checks. At least 5,000 body words excluding Gutenberg marker-delimited licence boilerplate. Uncertain, partial, notation-dependent and review-only selections held. No worldwide copyright guarantee.'};
if(fs.existsSync(folder+'/conversion-checks.json'))report.conversionChecks=JSON.parse(fs.readFileSync(folder+'/conversion-checks.json')).filter(row=>added.has(row.id));
if(!ids.length||books.length!==before.length+ids.length)throw Error('No complete reviewed expansion');
fs.writeFileSync('docs/library-broad-review.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({baseline:report.baselineCount,added:report.addedCount,total:report.total,genres:report.genres,languages:report.languages}));
