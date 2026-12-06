// Stage an exact, reviewed addition set while preserving every published edition.
const fs=require('node:fs'),path=require('node:path');
const {fingerprint,check}=require('./catalogue-approval.cjs');
const {keys,referenceKeys,partialTitle,overlappingTitles}=require('./catalogue-work-identity.cjs');
const {requiresIllustratedReview,reviewRecord}=require('./catalogue-selection-policy.cjs');
const folder=process.env.CATALOGUE_REVIEW_DIR||'research/expansion-10000',publishAll=process.env.CATALOGUE_PUBLISH_ALL==='1',limit=publishAll?Infinity:Number(process.env.CATALOGUE_PUBLISH_LIMIT)||5000;
const minimumBodyWords=Number(process.env.CATALOGUE_MIN_BODY_WORDS)||0;
const baseline=JSON.parse(fs.readFileSync(folder+'/baseline.json'));
const current=JSON.parse(fs.readFileSync('public-books/catalog.json'));
const audit=JSON.parse(fs.readFileSync('docs/catalogue-edition-audit.json'));
const rows=fs.readFileSync(folder+'/accepted.ndjson','utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const enrichment=fs.existsSync(folder+'/enrichment.json')?JSON.parse(fs.readFileSync(folder+'/enrichment.json')):{};
const designs=fs.existsSync(folder+'/covers/original-cover-designs.json')?JSON.parse(fs.readFileSync(folder+'/covers/original-cover-designs.json')):{};
const proofs=new Map(audit.records.map(row=>[row.id,row])),books=structuredClone(baseline),records=baseline.map(book=>structuredClone(proofs.get(book.id)));
const workKeys=new Set(),references=new Set(),hashes=new Set(),ids=new Set(baseline.map(book=>book.id)),held=[],overlap=overlappingTitles();
for(const [i,b]of baseline.entries()){
 if(!records[i]||records[i].editionFingerprint!==fingerprint(b))throw Error('Published edition changed: '+b.id);
 for(const key of keys(records[i].workIdentity||b.workIdentity))workKeys.add(key);
 overlap.add(records[i].workIdentity||b.workIdentity);
 for(const key of referenceKeys(records[i].workIdentity||b.workIdentity))references.add(key);
 if(b.rating?.url)references.add((b.language||'en')+':reference:'+b.rating.url.replace(/^https?:\/\//,'').toLowerCase());
 for(const hash of [records[i].sourceTextSha256,records[i].bodyTextSha256].filter(Boolean))hashes.add(hash);
}
const popularity=book=>{
 const rdf=folder+'/rdf/'+book.id+'.rdf';
 return Number(fs.existsSync(rdf)?/<pgterms:downloads[^>]*>(\d+)/.exec(fs.readFileSync(rdf,'utf8'))?.[1]||0:book.sourceDownloads||0);
};
const candidates=rows.map(row=>({...row,popularity:popularity(row.book)})).sort((a,b)=>Number(a.book.language!=='en')-Number(b.book.language!=='en')||b.popularity-a.popularity||a.book.id-b.book.id);
for(const row of candidates){
 if(books.length-baseline.length>=limit)break;
 const b=structuredClone(row.book),proof=structuredClone(row.proof),extra=enrichment[b.id]||{};
 if(proof.editionFingerprint!==fingerprint(b))throw Error('Source evidence changed: '+b.id);
 const identity=b.workIdentity||proof.workIdentity;
 const reject=reason=>held.push({id:b.id,title:b.title,reason});
 // The current EPUB view is text-only. Omitted equation/notation images can
 // change a technical book's meaning even when every source word is present.
 if(requiresIllustratedReview(b)){reject('Equation, diagram or notation layout needs a separate readable-rendition review');continue}
 if(reviewRecord(b.title)){reject('Review or reference-list record rather than selected reading book');continue}
 if(minimumBodyWords&&(!proof.bodyTextSha256||proof.bodyWords<minimumBodyWords)){reject('Substantive complete-book text review required');continue}
 if(process.env.CATALOGUE_RUNTIME_REVIEW==='1'&&!proof.browserOpen?.readableSections){reject('Browser reader opening check required');continue}
 if(proof.browserOpen){
  // Git checkouts normalize text line endings. The parser must still be the
  // reviewed code; normalize only this platform-dependent evidence digest.
  const crypto=require('node:crypto'),source=fs.readFileSync('app/scripts/book-archive.js','utf8'),digest=s=>crypto.createHash('sha256').update(s).digest('hex'),canonical=digest(source.replace(/\r\n/g,'\n'));
  if(![digest(source),canonical].includes(proof.browserOpen.parserSha256))throw Error('Browser parser changed after source review: '+b.id);
  proof.browserOpen.parserSha256=canonical;b.rightsReview.browserOpen.parserSha256=canonical;
 }
 if(minimumBodyWords&&proof.bodyWords>500000){reject('Very large collected text needs a separate phone PDF-preparation review');continue}
 if(ids.has(b.id)||partialTitle(b.title)||keys(identity).some(key=>workKeys.has(key))||[proof.sourceTextSha256,proof.bodyTextSha256].filter(Boolean).some(hash=>hashes.has(hash))){reject('Existing work, partial edition or repeated complete text');continue}
 if(overlap.has(identity)){reject('Overlapping same-author title needs a separate work-identity review');continue}
 identity.references=[...new Set([...(identity.references||[]),...(extra.workReferences||[]).map(url=>url.replace(/^https?:\/\//,'').toLowerCase())])];
 const refs=referenceKeys(identity);
 if(refs.some(key=>references.has(key))){reject('Shared work reference requires separate review');continue}
 b.rating=extra.rating||null;b.authorInfo=extra.authorInfo||b.authorInfo;b.sourceDownloads=row.popularity;
 b.slug='pg-'+b.id;b.cover=null;b.coverKind='unavailable';
 b.coverCredit='No verified source-edition cover. Collection artwork is an original GoodReadence design.';
 const design=designs[b.id];
 if(design){b.fallbackCover=design.file;b.fallbackCoverSha256=design.sha256}
 b.workIdentity=identity;proof.workIdentity=identity;proof.editionFingerprint=fingerprint(b);
 books.push(b);records.push(proof);ids.add(b.id);for(const hash of [proof.sourceTextSha256,proof.bodyTextSha256].filter(Boolean))hashes.add(hash);
 for(const key of keys(identity))workKeys.add(key);for(const key of refs)references.add(key);
 overlap.add(identity);
}
const additions=books.slice(baseline.length),out=folder+'/release';fs.mkdirSync(out,{recursive:true});
const sources=Object.fromEntries(books.map(book=>[book.id,{url:book.delivery.url,format:book.delivery.format}]));
const report={...audit,checked:'2026-12-06',total:books.length,accepted:books.length,held:0,policy:'Published baseline retained. New editions: explicit US public-domain source permission, resolved named creative contributors deceased by 1945, complete source ZIP/spine/asset/glyph checks and duplicate-work/text screening. Later edition notices and uncertain contributors held. Not universal legal certification.',records};
check(books,{report,sources});
for(const [name,data]of Object.entries({'catalog.json':books,'audit.json':report,'sources.json':sources,'held.json':held,'addition-ids.json':additions.map(b=>b.id)}))fs.writeFileSync(out+'/'+name,JSON.stringify(data,null,2)+'\n');
const covers=folder+'/covers';fs.mkdirSync(covers,{recursive:true});fs.writeFileSync(covers+'/baseline.json',JSON.stringify(additions));fs.writeFileSync(covers+'/cover-audit.json',JSON.stringify(additions.map(b=>({id:b.id,auto:true}))));fs.writeFileSync(covers+'/cover-review.json','{}');
console.log(JSON.stringify({baseline:baseline.length,added:additions.length,total:books.length,held:held.length,top:additions.slice(0,10).map(b=>b.title)}));
if(process.argv.includes('--apply')){
 if(!additions.length||!publishAll&&additions.length!==limit)throw Error('Requested reviewed addition set not ready');
 if(current.length!==baseline.length||current.some((b,i)=>b.id!==baseline[i].id||fingerprint(b)!==fingerprint(baseline[i])))throw Error('Published baseline changed during preparation');
 for(const b of additions)if(!b.fallbackCover||!fs.existsSync(b.fallbackCover))throw Error('Display artwork missing: '+b.id);
 const authors=JSON.parse(fs.readFileSync('public-books/authors.json'));for(const b of additions)authors[b.id]=b.authorInfo;
 fs.writeFileSync('public-books/authors.json',JSON.stringify(authors,null,2)+'\n');
 for(const[from,to]of [['catalog.json','public-books/catalog.json'],['audit.json','docs/catalogue-edition-audit.json'],['sources.json','book-sources.json']])fs.copyFileSync(path.join(out,from),to);
 require('./seal-catalogue-audit.cjs');
 console.log('Applied exact reviewed expansion; complete books remain remote.');
}
