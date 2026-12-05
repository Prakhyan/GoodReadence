const assert=require('assert/strict'),fs=require('fs'),vm=require('vm');
(async()=>{
 const listeners={},stores=new Map(),deleted=[];let online=true;
 for(const name of ['goodreadence-app-v69','goodreadence-app-v70','goodreadence-app-v71','goodreadence-app-v72','goodreadence-app-v73','goodreadence-app-v74','goodreadence-app-v75','goodreadence-app-v76','goodreadence-app-v77','goodreadence-app-v78','goodreadence-app-v79','goodreadence-art-v1','goodreadence-art-v2','goodreadence-catalogue-v3','goodreadence-catalogue-v4','goodreadence-audio-v3','private-backups'])stores.set(name,new Map());
 const key=r=>typeof r==='string'?r:r.url;
 const caches={keys:async()=>[...stores.keys()],delete:async name=>{deleted.push(name);return stores.delete(name)},open:async name=>{if(!stores.has(name))stores.set(name,new Map());const entries=stores.get(name);return{match:async r=>entries.get(key(r))?.clone(),put:async(r,v)=>{entries.set(key(r),v.clone())},keys:async()=>[...entries.keys()].map(s=>new Request(s)),delete:async r=>entries.delete(key(r))}}};
 vm.runInNewContext(fs.readFileSync('audio-cache.js','utf8'),{URL,Request,Response,console,caches,fetch:async()=>{if(!online)throw Error('Offline');return new Response('source-image-bytes',{headers:{'Content-Type':'image/jpeg'}})},self:{location:{origin:'https://goodreadence.vercel.app'},clients:{claim:async()=>{}},addEventListener:(name,fn)=>{listeners[name]=fn}}});
 let activation;listeners.activate({waitUntil:p=>{activation=p}});await activation;
 assert.deepEqual(deleted,['goodreadence-app-v69','goodreadence-app-v70','goodreadence-app-v71','goodreadence-app-v72','goodreadence-app-v73','goodreadence-app-v74','goodreadence-app-v75','goodreadence-app-v76','goodreadence-app-v77','goodreadence-app-v78','goodreadence-art-v1','goodreadence-catalogue-v3']);assert(stores.has('private-backups')&&stores.has('goodreadence-audio-v3'));
 async function request(id){let response;const pending=[];listeners.fetch({request:new Request('https://goodreadence.vercel.app/public-books/covers/historical-'+id+'.jpg?v=reviewed'),respondWith:p=>{response=p},waitUntil:p=>pending.push(p)});const result=await response;await Promise.all(pending);return result}
 const first=await request(35080);assert.equal(first.status,200);assert.equal(await first.text(),'source-image-bytes');
 online=false;const cached=await request(35080);assert.equal(await cached.text(),'source-image-bytes');
 const missing=await request(999999);assert.equal(missing.status,503);assert.equal(await missing.text(),'');assert(!missing.headers.get('content-type')?.includes('svg'));
 console.log('PASS old generated artwork/catalogue caches retire, saved sound and unrelated caches remain, source images work offline once cached, and missing covers never become invented artwork.');
})().catch(e=>{console.error(e);process.exitCode=1});
