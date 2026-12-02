/* Match historical scans by work and author. Research only; never assigns an image automatically. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dir='research/original-covers',books=JSON.parse(fs.readFileSync('public-books/catalog.json'));
fs.mkdirSync(dir+'/search',{recursive:true});
const normalize=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/^(the|an|a) /,'');
const authorKey=s=>normalize(String(s).replace(/\d+/g,'')).split(' ').filter(x=>x.length>1).sort().join(' ');
function names(b){return [...new Set([b.author,...(b.rightsReview?.listedContributors||[]).flatMap(c=>[c.name,...(c.aliases||[])])].filter(Boolean).map(authorKey))]}
function titles(b){const full=String(b.sourceTitle||b.title).replace(/\r?\n/g,' '),parts=[full,b.title,full.split(/[:;]/)[0],full.split(/,\s+(?:a |an |the |delivered|or,)/i)[0]];return [...new Set(parts.map(normalize))].filter(t=>t.length>=4&&!/^(?:poems|essays|stories|works|tales|letters|collected poems|short stories)$/.test(t))}
const selected=new Set((process.env.COVER_RESEARCH_IDS||'').split(',').filter(Boolean).map(Number));
const targets=books.filter(b=>(b.coverKind==='unavailable'||b.cover?.endsWith('.svg'))&&titles(b).length&&(!selected.size||selected.has(b.id))),limit=Number(process.env.COVER_RESEARCH_LIMIT)||targets.length;
const rows=targets.slice(0,limit),batchSize=Math.max(1,Math.min(16,Number(process.env.COVER_RESEARCH_BATCH)||16)),batches=Array.from({length:Math.ceil(rows.length/batchSize)},(_,i)=>rows.slice(i*batchSize,i*batchSize+batchSize));
let next=0,done=0;const results=fs.existsSync(dir+'/archive-matches.json')?JSON.parse(fs.readFileSync(dir+'/archive-matches.json')):{};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function search(batch){
 const phrases=[...new Set(batch.flatMap(b=>titles(b)))],quote=s=>'"'+s.replace(/["\\]/g,'')+'"';
 const q='mediatype:texts AND year:[1000 TO 1905] AND ('+phrases.map(t=>'title:'+quote(t)).join(' OR ')+')';
 const key=crypto.createHash('sha256').update(q).digest('hex').slice(0,20),file=dir+'/search/'+key+'.json';
 if(fs.existsSync(file))return JSON.parse(fs.readFileSync(file));
 const params=new URLSearchParams({q,output:'json',rows:'250',page:'1'});for(const f of ['identifier','title','creator','date','year','rights','collection'])params.append('fl[]',f);params.append('sort[]','date asc');
 const response=await fetch('https://archive.org/advancedsearch.php?'+params,{signal:AbortSignal.timeout(35000),headers:{'User-Agent':'GoodReadence historical cover review; https://goodreadence.vercel.app/contact.html'}});
 if(!response.ok)throw Error('Archive search HTTP '+response.status);const data=await response.json();if(!data.response?.docs)throw Error('Archive search returned no result set');fs.writeFileSync(file,JSON.stringify(data));return data;
}
async function main(){await Promise.all(Array.from({length:2},async()=>{while(next<batches.length){const batch=batches[next++];try{const data=await search(batch);for(const b of batch){const author=names(b),title=titles(b);const matches=data.response.docs.filter(d=>{const ts=Array.isArray(d.title)?d.title:[d.title],as=Array.isArray(d.creator)?d.creator:[d.creator];return ts.some(t=>title.includes(normalize(t)))&&as.some(a=>author.includes(authorKey(a)))&&!/inlibrary|printdisabled|borrow_unavailable/i.test(JSON.stringify(d.collection||[]))});results[b.id]={id:b.id,title:b.title,status:matches.length?'candidates':'not-found',matches:matches.sort((a,b)=>Number(/goog$/.test(a.identifier))-Number(/goog$/.test(b.identifier))).slice(0,3),queryTruncated:data.response.numFound>250}}}catch(e){for(const b of batch)if(!results[b.id])results[b.id]={id:b.id,status:'unavailable',reason:e.message}}
 fs.writeFileSync(dir+'/archive-matches.json',JSON.stringify(results,null,2)+'\n');done+=batch.length;if(done%160<16||done===rows.length)console.log(JSON.stringify({checked:done,total:rows.length,matched:Object.values(results).filter(x=>x.status==='candidates').length}));await sleep(750)}}));console.log('Historical scan matching complete',rows.length)}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={normalize,authorKey,titles,names};
