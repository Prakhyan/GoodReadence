const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
(async()=>{
 const listeners={},origin='https://goodreadence.vercel.app';let saved=Response.json({googleClientId:''}),mode='online',requests=0,failWrite=false;
 const cache={match:async()=>saved?.clone(),put:async(_key,response)=>{if(failWrite)throw Error('Quota exceeded');saved=response.clone()}};
 vm.runInNewContext(fs.readFileSync('audio-cache.js','utf8'),{URL,Request,Response,console,self:{location:{origin},addEventListener:(name,fn)=>{listeners[name]=fn}},caches:{open:async()=>cache},fetch:async(request,options)=>{requests++;assert.equal(new URL(request.url).pathname,'/cloud-config.json');assert.equal(options.cache,'no-store');if(mode==='offline')throw Error('Offline');if(mode==='server-error')return new Response('',{status:503});if(mode==='removed')return new Response('',{status:404});return Response.json({googleClientId:'registered-public-client'})}});
 const read=async()=>{let response;listeners.fetch({request:new Request(origin+'/cloud-config.json'),respondWith:value=>{response=value}});assert(response,'Worker must intercept cloud configuration');return await response};
 assert.deepEqual(await(await read()).json(),{googleClientId:'registered-public-client'});
 mode='offline';assert.deepEqual(await(await read()).json(),{googleClientId:'registered-public-client'});
 mode='server-error';assert.equal((await read()).status,200);
 mode='removed';assert.equal((await read()).status,404,'Do not hide deliberate removal with stale configuration');
 mode='online';failWrite=true;saved=Response.json({googleClientId:''});assert.deepEqual(await(await read()).json(),{googleClientId:'registered-public-client'},'A full cache must not discard the online response');
 mode='offline';saved=null;await assert.rejects(read,/Offline/);assert.equal(requests,6);
 console.log('PASS cloud configuration refreshes online, stays available offline, tolerates cache quota, and respects removal.');
})().catch(error=>{console.error(error);process.exitCode=1});
