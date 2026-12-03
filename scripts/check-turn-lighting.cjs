// Compare the actual painted page at both handoffs, not just shadow CSS values.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.GR_BASE_URL||'http://127.0.0.1:8806';
const output='research/shadow-repair';fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const mobile of [false,true]){
   const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:898,height:661},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   const fixture=require('./library-fixtures.cjs').find(b=>b.id===1342);
   await page.route('**/lighting.pdf',r=>r.fulfill({contentType:'application/pdf',body:fs.readFileSync(fixture.file)}));
   await page.goto(base+'/index.html?library=1');
   await page.evaluate(async()=>openPdf(await(await fetch('/lighting.pdf')).blob()));
   await page.waitForFunction(()=>pdf&&!busy&&document.querySelector('#R canvas'));
   for(const direction of [1,-1]){
    await page.evaluate(async()=>{go(12);await q});
    const prepared=await page.evaluate(async direction=>{
     const [l0,r0]=slots(s),[l1,r1]=slots(s+direction),k=direction>0?s:s-1,F=2*k,w=wpx();
     const canvases=await Promise.all([F,F+1,direction>0?l0:l1,direction>0?r1:r0,l1,r1].map(p=>get(p,w)));
     window.lightingFixture={canvases,l1,r1};
     const b=book.getBoundingClientRect();return {x:b.x,y:b.y,w:W,h:H};
    },direction);
    const start=(await page.screenshot()).toString('base64');
    await page.evaluate(direction=>{const c=lightingFixture.canvases;buildSheet(c[0],c[1]);fill(Ls,c[2],direction>0?slots(s)[0]:lightingFixture.l1);fill(Rs,c[3],direction>0?lightingFixture.r1:slots(s)[1]);book.classList.add('turn');pose(direction>0?0:1);sh.hidden=false},direction);
    const startSheet=(await page.screenshot()).toString('base64');
    await page.evaluate(direction=>pose(direction>0?1:0),direction);
    const endSheet=(await page.screenshot()).toString('base64');
    await page.evaluate(()=>{const f=lightingFixture;fill(Ls,f.canvases[4],f.l1);fill(Rs,f.canvases[5],f.r1);sh.hidden=true;sh.replaceChildren();turnShadow.remove();turnShadow=null;strips=[];book.classList.remove('turn')});
    const end=(await page.screenshot()).toString('base64');
    const deltas=await page.evaluate(async({images,b})=>{
     const load=async src=>{const image=new Image();image.src='data:image/png;base64,'+src;await image.decode();const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const x=c.getContext('2d');x.drawImage(image,0,0);return x.getImageData(0,0,c.width,c.height)};
     const data=await Promise.all(images.map(load));
     return [[0,1],[2,3]].map(([a,c])=>{let diff=0,samples=0;const width=data[a].width;for(let y=Math.ceil(b.y+20);y<b.y+b.h-20;y+=3)for(let x=Math.ceil(b.x+b.w-22);x<b.x+b.w+22;x++){for(let ch=0;ch<3;ch++){diff+=Math.abs(data[a].data[(y*width+x)*4+ch]-data[c].data[(y*width+x)*4+ch]);samples++}}return diff/samples});
    },{images:[start,startSheet,endSheet,end],b:prepared});
    console.log(JSON.stringify({mobile,direction,gutterHandoffMeanRGB:deltas}));
    assert(deltas.every(d=>d<2),'The gutter must not appear or disappear when the animated sheet is swapped');
   }
   await page.evaluate(async()=>{go(12);await q});
   // Real forward/back turns must stay on one animation clock and clean up.
   await page.evaluate(()=>{window.lightSamples=[];const original=pose;pose=p=>{original(p);lightSamples.push({p,time:performance.now(),shade:strips.map(el=>[+el.style.getPropertyValue('--curl-start'),+el.style.getPropertyValue('--curl-end')])})}});
   await page.locator('#nx').click();await page.waitForFunction(()=>!busy&&sh.hidden);await page.evaluate(()=>q);
   await page.locator('#pv').click();await page.waitForFunction(()=>!busy&&sh.hidden);await page.evaluate(()=>q);
   const samples=await page.evaluate(()=>lightSamples);
   assert(samples.some(s=>s.shade.some(([a,b])=>a>.02||b>.02)),'Curled faces need lighting during motion');
   const gaps=samples.slice(1).flatMap((sample,i)=>sample.p>0&&sample.p<1&&samples[i].p>0&&samples[i].p<1?[sample.time-samples[i].time]:[]).sort((a,b)=>a-b);
   assert(gaps.length>3);assert(gaps.at(-1)<200,'The turning paper must not stall');
   console.log(JSON.stringify({mobile,frames:samples.length,p95FrameMs:gaps[Math.floor(gaps.length*.95)],maxFrameMs:gaps.at(-1)}));
   assert.equal(await page.locator('.turn-cast-shadow,.curl-segment').count(),0);
   assert(await page.evaluate(()=>cache.size<=4));
   await page.evaluate(()=>{turn(1);turn(1);turn(1)});
   await page.waitForFunction(()=>!busy&&!pendingTurn&&sh.hidden,null,{timeout:15000});
   assert.equal(await page.locator('.turn-cast-shadow,.curl-segment').count(),0);
   await page.locator('#pv').click();await page.waitForFunction(()=>anim);
   await page.setViewportSize(mobile?{width:430,height:844}:{width:1100,height:760});
   await page.waitForFunction(()=>!busy&&!anim&&!resizePending&&sh.hidden);
   // A paused pose only changes lighting/transform, not layout or stack depth.
   await page.evaluate(async()=>{await q;const [,r]=slots(s);buildSheet(await get(r,wpx()),await get(r+1,wpx()));sh.hidden=false;pose(.2);book.offsetWidth});
   const cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');
   const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
   const before=await metrics();
   const depth=await page.evaluate(()=>{const depths=[];for(let i=0;i<=20;i++){pose(i/20);depths.push(book.style.getPropertyValue('--cover-depth'));turnShadow.getBoundingClientRect()}return depths});
   const after=await metrics();assert(after.LayoutCount-before.LayoutCount<=1);assert.equal(new Set(depth).size,1);
   await page.evaluate(()=>{sh.hidden=true;sh.replaceChildren();turnShadow.remove();turnShadow=null;strips=[]});
   // Single-page and reduced-motion reading must retain the same cleanup.
   await page.locator('#readingView').selectOption('single');await page.waitForFunction(()=>single&&document.querySelector('#R canvas'));await page.evaluate(()=>q);
   await page.locator('#nx').click();await page.waitForFunction(()=>!busy&&sh.hidden);await page.evaluate(()=>q);
   await page.emulateMedia({reducedMotion:'reduce'});await page.locator('#pv').click();await page.waitForFunction(()=>!busy&&sh.hidden);
   assert.equal(await page.locator('.turn-cast-shadow,.curl-segment').count(),0);assert.deepEqual(errors,[]);
   await context.close();
  }
  console.log('PASS painted gutter continuity in both directions, desktop/phone, live curved lighting, single/reduced-motion cleanup and four-page cache.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
