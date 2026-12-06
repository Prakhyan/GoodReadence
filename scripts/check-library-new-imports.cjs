// Real upstream download -> private shelf -> reader. Uses isolated test profiles.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.GR_BASE_URL||'http://127.0.0.1:8813';
const added=new Set(JSON.parse(fs.readFileSync(process.env.CATALOGUE_RELEASE_MANIFEST||'docs/library-10000-review.json')).addedIds);
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});try{
 for(const {id,format}of (process.env.CATALOGUE_IMPORT_CASES?JSON.parse(process.env.CATALOGUE_IMPORT_CASES):[{id:58585,format:'pdf'},{id:3800,format:'epub'}])){
  assert(added.has(id));const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'}),page=await context.newPage(),errors=[];let sources=0;
  page.on('pageerror',error=>errors.push(error.message));page.on('request',request=>{if(request.url().includes('/api/book-source'))sources++});
  await page.goto(base+'/library.html?book='+id);await page.locator('[data-add="'+id+'"]').waitFor();
  assert.equal(sources,0,'Browsing must not fetch a book');assert.equal(await page.locator('#libraryFormat').inputValue(),'pdf');
  if(format==='epub')await page.locator('#libraryFormat').selectOption('epub');
  await page.locator('[data-add="'+id+'"]').click();await page.waitForFunction(()=>GRImport.busy);assert(await page.locator('#importFeedback').isVisible());
  await page.locator('#importAction').waitFor({state:'visible',timeout:180000});
  assert.equal(new URL(page.url()).pathname,'/library.html');await page.locator('#importAction').click();await page.waitForURL('**/index.html?library=1',{timeout:180000});
  await page.waitForFunction(id=>typeof lib!=='undefined'&&lib.some(book=>book.catalogId===id),id);
  assert(await page.locator('#intro').isHidden());assert(await page.locator('#book').isHidden());
  const saved=await page.evaluate(async id=>{const book=lib.find(b=>b.catalogId===id),file=await GRWorkspaceHost.getFile(book.id);return{bytes:file.size,type:file.type}},id);
  assert(saved.bytes>1000);assert.equal(saved.type,format==='pdf'?'application/pdf':'application/epub+zip');assert.equal(sources,1);
  await page.locator('#featureAction').click();
  if(format==='pdf'){
   await page.waitForFunction(()=>pdf&&!busy&&n>10);const count=await page.evaluate(()=>n);await page.evaluate(()=>go(Math.floor(n/2)));await page.waitForFunction(()=>!busy);
   assert((await page.evaluate(async()=>{const p=await pdf.getPage(Math.floor(n/2)+1);return(await p.getTextContent()).items.map(i=>i.str).join(' ')})).length>20);
   await context.setOffline(true);await page.evaluate(()=>go(Math.max(0,Math.floor(n/2)-2)));await page.waitForFunction(()=>!busy);await page.evaluate(async()=>{await q});await page.waitForFunction(()=>cache.size<=4,null,{timeout:15000});
   console.log('PASS new public PDF: real source, visible progress, direct shelf handoff, saved '+count+' pages, middle text and offline page turn.');
  }else{
   await page.locator('#epReader[open]').waitFor();assert((await page.locator('#epText').innerText()).length>100);const before=await page.evaluate(()=>({left:epScroll.scrollLeft,text:epText.textContent}));
   await context.setOffline(true);await page.locator('#epNext').click();await page.waitForFunction(before=>epReader.dataset.turning==='false'&&(epScroll.scrollLeft!==before.left||epText.textContent!==before.text),before);
   console.log('PASS new public EPUB: real source, visible progress, direct shelf handoff, stored EPUB, readable text and offline page turn.');
  }
  assert.deepEqual(errors,[]);await context.close();
 }
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
