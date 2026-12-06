const fs=require('fs'),crypto=require('crypto'),assert=require('assert/strict'),vm=require('vm'),{check}=require('./catalogue-approval.cjs');
const books=JSON.parse(fs.readFileSync('public-books/catalog.json')),report=JSON.parse(fs.readFileSync('docs/cover-rights-review.json')),presentation=require('../app/scripts/public-cover.js');
const approval=check(books);assert.equal(books.length,Number(process.env.EXPECTED_CATALOGUE_SIZE)||approval.records.length);let bytes=0;const records=new Map(report.records.map(r=>[r.id,r]));
for(const b of books){
 assert(!b.coverDesignVersion,'Collection artwork must remain separate from source-cover provenance');
 const markup=presentation.markup(b,{defer:true});
 if(!b.cover){assert.equal(b.coverKind,'unavailable');assert(b.fallbackCover&&markup.includes('Collection artwork'));assert(!markup.includes('<noscript'));assert(!records.has(b.id));const art=fs.readFileSync(b.fallbackCover);assert.equal(crypto.createHash('sha256').update(art).digest('hex'),b.fallbackCoverSha256);assert(!/<script|<foreignObject|<image|\bon\w+\s*=|href\s*=/i.test(art.toString()));continue}
 assert(/\.jpg$/.test(b.cover),'Public covers must be actual source images');
 const data=fs.readFileSync(b.cover),hash=crypto.createHash('sha256').update(data).digest('hex'),r=records.get(b.id);bytes+=data.length;
 assert(data.length<=64*1024,'Cover exceeds the per-image budget: '+b.id);assert.equal(data[0],255);assert.equal(data[1],216);assert.equal(hash,b.coverSha256);assert(r,'Missing source review: '+b.id);
 assert.equal(r.file,b.cover);assert.equal(r.sha256,hash);assert.equal(r.source,b.coverSource);assert.equal(r.credit,b.coverCredit);assert(/^https:\/\//.test(r.source));
 assert(markup.includes('data-cover-src=')&&markup.includes('loading="lazy"'));assert(!markup.includes('Front cover'));
 if(b.coverKind==='title-page')assert(markup.includes('Historical title page'));
 if(r.sourceMetadata){assert(r.year<=1905);assert(r.sourceSha256);assert(r.review.includes('visual')||r.review.includes('Visually'))}
}
assert(bytes<80*1024*1024,'Source images must stay compact');
assert.equal(books.find(b=>b.id===35080).coverKind,'historical-cover');assert.equal(books.find(b=>b.id===31670).coverKind,'title-page');
for(const [kind,count]of Object.entries(report.counts))assert.equal(count,books.filter(b=>b.coverKind===kind).length);
assert(!presentation.markup({cover:null,title:'<script>'}).includes('<script>'));
assert(presentation.markup({cover:'public-books/test.jpg',title:'<script>'}).includes('&lt;script&gt;'));
let errorListener;const frame={innerHTML:''},image={matches:()=>true,closest:()=>frame};
const sandbox={document:{addEventListener:(event,fn)=>{if(event==='error')errorListener=fn},createElement:()=>({})},window:{}};vm.runInNewContext(fs.readFileSync('app/scripts/public-cover.js','utf8'),sandbox);errorListener({target:image});assert(frame.innerHTML.includes('No cover image available'));assert(!frame.innerHTML.includes('svg'));
let notice;errorListener({target:{matches:()=>true,closest:()=>null,replaceWith:value=>{notice=value}}});assert.equal(notice.textContent,'No cover image available');
console.log(JSON.stringify({pass:true,books:books.length,...report.counts,totalCoverBytes:bytes,sourceApprovalsUnchanged:true}));
