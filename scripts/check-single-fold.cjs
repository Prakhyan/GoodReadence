const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.GR_BASE_URL||'http://127.0.0.1:8806',folder='research/single-fold';fs.mkdirSync(folder,{recursive:true});
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:771,height:661},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));const fixture=require('./library-fixtures.cjs').find(b=>b.id===1342);
  await page.route('**/fold.pdf',r=>r.fulfill({contentType:'application/pdf',body:fs.readFileSync(fixture.file)}));
  await page.goto(base+'/index.html?library=1');await page.evaluate(async()=>openPdf(await(await fetch('/fold.pdf')).blob()));
  await page.waitForFunction(()=>pdf&&!busy&&document.querySelector('#R canvas'));await page.locator('#readingView').selectOption('single');
  await page.waitForFunction(()=>single&&document.querySelector('#R canvas'));await page.evaluate(async()=>{go(12);await q});
  const initial=await page.evaluate(()=>({page:s,scale:+book.style.getPropertyValue('--fold-scale')}));
  await page.evaluate(()=>{window.realFoldRun=run;run=d=>new Promise(resolve=>{anim=true;sh.hidden=false;window.finishFold=()=>{anim=false;resolve()}})});
  for(const direction of [1,-1]){
   await page.evaluate(direction=>{turn(direction)},direction);await page.waitForFunction(()=>window.finishFold&&busy);
   const samples=[];
   for(const progress of (direction>0?[0,.15,.3,.5,.6,.75,.9,1]:[1,.9,.75,.6,.5,.3,.15,0])){
    const state=await page.evaluate(({progress,direction})=>{
     pose(progress);updateFoldedBook(s+direction*(direction>0?progress:1-progress));
     const b=book.getBoundingClientRect(),faces=[...document.querySelectorAll('.curl-face')].map(e=>e.getBoundingClientRect());
     return{progress,layer:+getComputedStyle(sh).zIndex,pageLayer:+getComputedStyle(Rs).zIndex,angle:strips[0].style.transform,shadow:+turnShadow.style.opacity,hidden:sh.hidden,scale:+book.style.getPropertyValue('--fold-scale'),height:b.height,over:Math.max(...faces.map(r=>Math.max(b.top-r.top,r.bottom-b.bottom))),left:Math.min(...faces.map(r=>r.left)),right:Math.max(...faces.map(r=>r.right)),bookLeft:b.left,bookRight:b.right};
    },{progress,direction});samples.push(state);
    if(direction>0&&[.3,.6,.9].includes(progress))await page.screenshot({path:folder+'/'+(mobile?'phone':'desktop')+'-'+progress+'.png'});
   }
   assert(samples.every(s=>!s.hidden&&s.over<1));assert(samples.filter(s=>s.progress>.5).every(s=>s.layer<s.pageLayer),'The returning page must pass under the reading page');
   const wrapped=samples.find(s=>s.progress===1);assert(wrapped.angle.includes('-360'),'The sheet must complete its wrap, not stop on the left');
   assert.equal(wrapped.shadow,0);assert(wrapped.left>=wrapped.bookLeft-1&&wrapped.right<=wrapped.bookRight+1);
   await page.evaluate(()=>{finishFold();window.finishFold=null});await page.waitForFunction(()=>!busy&&sh.hidden);await page.evaluate(()=>q);
   assert.equal(await page.locator('.curl-segment,.turn-cast-shadow').count(),0);assert.equal(await page.locator('#sh').evaluate(e=>e.style.zIndex),'');
  }
  await page.evaluate(()=>run=realFoldRun);assert.equal(await page.evaluate(()=>s),initial.page);
  const stacks=await page.evaluate(async()=>{const report=[];for(const p of [0,Math.floor(n/2),n-1]){go(p);await show();await q;const b=document.querySelector('.folded-stack').getBoundingClientRect();report.push({p,scale:+book.style.getPropertyValue('--fold-scale'),width:b.width,right:parseFloat(book.style.getPropertyValue('--right-stack'))})}return report});
  assert.equal(stacks[0].scale,0);assert(stacks[1].width>stacks[0].width&&stacks[2].width>stacks[1].width);assert.equal(stacks[2].right,0);
  await page.evaluate(async()=>{go(30);await q});await page.locator('#nx').click();await page.waitForFunction(()=>anim);await page.setViewportSize(mobile?{width:430,height:844}:{width:900,height:720});await page.waitForFunction(()=>!busy&&!anim&&!resizePending&&sh.hidden);await page.evaluate(()=>q);
  const before=await page.evaluate(()=>s);await page.evaluate(()=>{turn(1);turn(1);turn(1)});await page.waitForFunction(()=>!busy&&!pendingTurn&&sh.hidden);assert.equal(await page.evaluate(()=>s),before+3);
  await page.evaluate(()=>tabTo('st'));await page.locator('#bookCoverColour').selectOption('none');await page.evaluate(()=>tabTo(''));assert(await page.locator('.folded-stack').isVisible());
  await page.locator('#readingView').selectOption('spread');await page.waitForFunction(()=>!single&&document.querySelector('#R canvas'));assert(await page.locator('.folded-stack').isHidden());
  await page.locator('#readingView').selectOption('single');await page.waitForFunction(()=>single&&document.querySelector('#R canvas'));await page.evaluate(()=>q);await page.emulateMedia({reducedMotion:'reduce'});await page.locator('#pv').click();await page.waitForFunction(()=>!busy&&sh.hidden);
  await page.evaluate(()=>q);const final=await page.evaluate(()=>({cache:cache.size,documentWidth:document.documentElement.scrollWidth,viewport:innerWidth}));
  assert.equal(await page.locator('.curl-segment,.turn-cast-shadow').count(),0);assert(final.cache<=4&&final.documentWidth<=final.viewport,JSON.stringify(final));assert.deepEqual(errors,[]);
  await page.evaluate(()=>tabTo('st'));await page.locator('#bookCoverColour').selectOption('midnight');await page.evaluate(async()=>{tabTo('');go(Math.floor(n/2));await show();await q});
  await page.screenshot({path:folder+'/'+(mobile?'phone':'desktop')+'-rest.png'});await context.close();console.log('PASS '+(mobile?'phone':'desktop')+': full single-page wrap behind book; growing/reversing spine stack; first/last pages, no-cover, resize, rapid turns, reduced motion and four-page cache.');
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
