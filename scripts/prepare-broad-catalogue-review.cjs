// Prepare an isolated review, never publish inventory records as books.
const fs=require('node:fs'),path=require('node:path');
const folder=process.env.CATALOGUE_REVIEW_DIR||'research/expansion-broad';
const rows=JSON.parse(fs.readFileSync(folder+'/candidates.json'));
const cached=new Map(),priorHolds=new Map();
const {requiresIllustratedReview,reviewRecord}=require('./catalogue-selection-policy.cjs');
for(const name of fs.readdirSync('research').filter(n=>n.startsWith('expansion-')&&n!==path.basename(folder))){
 const parent=path.join('research',name),rdf=path.join(parent,'rdf');
 if(fs.existsSync(rdf))for(const file of fs.readdirSync(rdf))if(/^\d+\.rdf$/.test(file))cached.set(file,path.join(rdf,file));
 const held=path.join(parent,'held.ndjson');
 if(fs.existsSync(held))for(const line of fs.readFileSync(held,'utf8').trim().split('\n').filter(Boolean)){
  const row=JSON.parse(line);
  // Network failures can be retried. Changed name matching gets a fresh review.
  if(!/HTTP|429|503|timeout|fetch|retrieval|Unresolved source contributor|Title changed/i.test(row.reason))priorHolds.set(row.id,row);
 }
}
const held=[],groups=new Map();
for(const row of rows){
 let reason=priorHolds.get(row.id)?.reason;
 if(requiresIllustratedReview(row))reason='Requires a separately reviewed illustrated or notation-preserving rendition';
 if(reviewRecord(row.title))reason='Review, bibliography, abstract or institutional record rather than a reading-book selection';
 if(reason){held.push({id:row.id,title:row.title,reason});continue}
 const file=cached.get(row.id+'.rdf'),rdf=file?fs.readFileSync(file,'utf8'):'';
 row.sourceDownloads=Number(/<pgterms:downloads[^>]*>(\d+)/.exec(rdf)?.[1]||0);
 const key=row.genre+' / '+(row.language==='en'?'en':'other');
 if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);
}
for(const group of groups.values())group.sort((a,b)=>b.sourceDownloads-a.sourceDownloads||a.id-b.id);
const ordered=[];
// Rotate through subject shelves, including other supported languages, so a
// single large fiction genre cannot consume the whole review budget.
while(groups.size)for(const [key,group]of groups){ordered.push(group.shift());if(!group.length)groups.delete(key)}
fs.writeFileSync(folder+'/candidates.json',JSON.stringify(ordered));
fs.writeFileSync(folder+'/held.ndjson',held.map(row=>JSON.stringify(row)+'\n').join(''));
fs.writeFileSync(folder+'/selection-policy.json',JSON.stringify({candidateCount:ordered.length,preReviewHolds:held.length,minimumBodyWords:5000,order:'Round-robin subject/language groups; source download activity within each group. Counts are not ratings.',rights:'Explicit US public-domain statement plus resolved edition contributor dates; no free-to-view assumption.'},null,2));
console.log(JSON.stringify({candidates:ordered.length,preReviewHolds:held.length,top:ordered.slice(0,8).map(b=>b.title)}));
