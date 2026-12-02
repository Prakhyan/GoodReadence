/* Retrieve matched, unrestricted historical scan assets for visual review. No catalogue writes. */
const fs=require('node:fs'),crypto=require('node:crypto'),{names,authorKey}=require('./research-original-edition-covers.cjs');
const dir='research/original-covers',books=JSON.parse(fs.readFileSync('public-books/catalog.json')),matches=JSON.parse(fs.readFileSync(dir+'/archive-matches.json'));
fs.mkdirSync(dir+'/metadata',{recursive:true});fs.mkdirSync(dir+'/candidates',{recursive:true});
const reportFile=dir+'/scan-review.json',report=fs.existsSync(reportFile)?JSON.parse(fs.readFileSync(reportFile)):{};
const targets=books.filter(b=>(b.coverKind==='unavailable'||b.cover?.endsWith('.svg'))&&matches[b.id]?.matches?.length&&!report[b.id]?.completed).slice(0,Number(process.env.COVER_DOWNLOAD_LIMIT)||Infinity);
let next=0,done=0;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url,max=3000000){const r=await fetch(url,{signal:AbortSignal.timeout(9000),headers:{'User-Agent':'GoodReadence historical-cover review; https://goodreadence.vercel.app/contact.html'}});if(!r.ok){await r.body?.cancel();throw Error('HTTP '+r.status)}let size=0,parts=[];for await(const p of r.body){size+=p.length;if(size>max)throw Error('Source asset exceeds review limit');parts.push(p)}return Buffer.concat(parts)}
function verify(b,m){
 const d=m.metadata;if(!d||m.is_dark||d['access-restricted-item']==='true'||d['access-restricted-item']===true)throw Error('Not an unrestricted scan');
 const date=String(d.date||d.year||'').match(/^\[?(1\d{3})/),year=date&&+date[1];if(!year||year>1905)throw Error('No verified historical publication date');
 if(!/NOT[_ -]IN[_ -]COPYRIGHT|PUBLIC[_ -]DOMAIN/i.test([d['possible-copyright-status'],d.rights].join(' ')))throw Error('No explicit public-domain statement');
 if(/google/i.test([d.scanner,d.sponsor].join(' ')))throw Error('Google scan opening page is often a modern notice; requires individual page review');
 if(!(m.files||[]).some(f=>/jp2\.zip$/i.test(f.name))&&!(d.format||[]).includes('Single Page Processed JP2 ZIP'))throw Error('No original page-scan archive');
 const known=names(b),creators=Array.isArray(d.creator)?d.creator:[d.creator];
 if(!creators.some(c=>known.includes(authorKey(c))))throw Error('Archive author changed from the matched work');
 for(const c of creators){if(known.includes(authorKey(c)))continue;const dates=String(c).match(/\b(1\d{3})\s*[-–]\s*(1\d{3})\b/);if(!dates||+dates[2]>1905)throw Error('Additional edition contributor requires individual rights review: '+c)}
 return {year,publisher:d.publisher||'',library:d.contributor||'',creators};
}
async function loadMetadataIndex(){
 const identifiers=[...new Set(targets.flatMap(b=>matches[b.id].matches.map(m=>m.identifier)).filter(id=>/^[A-Za-z0-9._-]+$/.test(id)&&!/goog$|^bwb_/i.test(id)))],index={};
 const batches=Array.from({length:Math.ceil(identifiers.length/40)},(_,i)=>identifiers.slice(i*40,i*40+40));let at=0,done=0;
 await Promise.all(Array.from({length:2},async()=>{while(at<batches.length){const ids=batches[at++],key=crypto.createHash('sha256').update(ids.join(',')).digest('hex').slice(0,20),file=dir+'/metadata/batch-'+key+'.json';try{let data;if(fs.existsSync(file))data=JSON.parse(fs.readFileSync(file));else{const p=new URLSearchParams({q:'identifier:('+ids.map(id=>'"'+id+'"').join(' OR ')+')',output:'json',rows:'100'});for(const f of ['identifier','title','creator','date','year','publisher','contributor','scanner','sponsor','possible-copyright-status','rights','access-restricted-item','format'])p.append('fl[]',f);data=JSON.parse(await get('https://archive.org/advancedsearch.php?'+p,3000000));if(!data.response?.docs)throw Error('Missing metadata result set');fs.writeFileSync(file,JSON.stringify(data))}for(const record of data.response.docs)index[record.identifier]=record}catch(e){console.log('Metadata batch held',e.message)}if(++done%10===0||done===batches.length)console.log('Source metadata batches',done,'/',batches.length);await sleep(500)}}));return index;
}
async function main(){const metadataIndex=await loadMetadataIndex();await Promise.all(Array.from({length:4},async()=>{while(next<targets.length){const b=targets[next++],held=[];let accepted;
 const candidates=matches[b.id].matches.filter(c=>!/goog$|^bwb_/i.test(c.identifier)).sort((a,b)=>Number(/goog$/.test(a.identifier))-Number(/goog$/.test(b.identifier)));
 for(const candidate of candidates){const identifier=candidate.identifier;if(!/^[A-Za-z0-9._-]+$/.test(identifier))continue;try{
  const file=dir+'/metadata/'+identifier+'.json';let metadata;if(fs.existsSync(file))metadata=JSON.parse(fs.readFileSync(file));else if(metadataIndex[identifier])metadata={metadata:metadataIndex[identifier]};else throw Error('Source metadata could not be verified');
  const proof=verify(b,metadata),image=dir+'/candidates/'+b.id+'-'+identifier+'.jpg',sourceImage='https://archive.org/download/'+identifier+'/page/n0_w400.jpg';
  const bytes=fs.existsSync(image)?fs.readFileSync(image):await get(sourceImage,2500000);if(bytes[0]!==255||bytes[1]!==216||bytes.length<3500)throw Error('No usable JPEG page scan');if(!fs.existsSync(image))fs.writeFileSync(image,bytes);
  accepted={id:b.id,status:'visual-review',completed:true,title:b.title,author:b.author,identifier,source:'https://archive.org/details/'+identifier,sourceImage,sourceMetadata:'https://archive.org/metadata/'+identifier,file:image,sourceSha256:crypto.createHash('sha256').update(bytes).digest('hex'),...proof};break;
 }catch(e){held.push({identifier,reason:e.message})}await sleep(150)}
 report[b.id]=accepted||{id:b.id,status:'held',completed:true,held};if(accepted)report[b.id].held=held;
 fs.writeFileSync(reportFile,JSON.stringify(report,null,2)+'\n');if(++done%50===0||done===targets.length)console.log(JSON.stringify({checked:done,total:targets.length,scanCandidates:Object.values(report).filter(r=>r.status==='visual-review').length}));await sleep(250)
 }}));console.log('Historical cover download review complete',targets.length)}
main().catch(e=>{console.error(e);process.exitCode=1});
