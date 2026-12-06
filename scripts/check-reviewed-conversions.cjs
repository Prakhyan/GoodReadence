// Exercise the actual PDF preparation worker on representative full new sources.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const folder=process.env.CATALOGUE_REVIEW_DIR||'research/expansion-broad',base=process.env.GR_BASE_URL||'http://127.0.0.1:8814';
const rows=fs.readFileSync(folder+'/accepted.ndjson','utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const requested=(process.env.CONVERSION_BOOK_IDS||'').split(',').filter(Boolean).map(Number);
const cases=requested.map(id=>rows.find(r=>r.book.id===id));assert(cases.length&&cases.every(Boolean));
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),page=await context.newPage(),results=[];
 await page.goto(base+'/library.html');await page.waitForFunction(()=>window.GRBookDownload);
 for(const row of cases){
  const book=row.book,file=folder+'/fixtures/'+book.id+'.epub';assert(fs.existsSync(file));
  await page.route('**/api/book-source?id='+book.id,route=>route.fulfill({contentType:'application/epub+zip',body:fs.readFileSync(file)}));
  const result=await page.evaluate(async book=>{
   const prepared=await GRBookDownload.prepare(book,{signal:AbortSignal.timeout(180000),progress:()=>{},format:'pdf'});
   const pdfjs=await import('/vendor/pdfjs/legacy/build/pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc='/vendor/pdfjs/legacy/build/pdf.worker.min.mjs';
   const doc=await pdfjs.getDocument({data:new Uint8Array(await prepared.file.arrayBuffer()),isEvalSupported:false}).promise,samples=[];
   for(const n of [...new Set([Math.min(4,doc.numPages),Math.ceil(doc.numPages/2),Math.max(1,doc.numPages-4)])]){const p=await doc.getPage(n),text=(await p.getTextContent()).items.map(i=>i.str).join(' ');samples.push({page:n,characters:text.length})}
   const p=await doc.getPage(Math.max(1,Math.ceil(doc.numPages/2))),viewport=p.getViewport({scale:1}),canvas=document.createElement('canvas');canvas.width=viewport.width;canvas.height=viewport.height;await p.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
   const result={id:book.id,title:book.title,language:book.language,pages:doc.numPages,bytes:prepared.file.size,samples,png:canvas.toDataURL('image/png').split(',')[1]};await doc.loadingTask.destroy();return result;
  },book);
  assert(result.pages>=10&&result.samples.filter(s=>s.characters>100).length>=2);
  fs.mkdirSync('.local/conversion-review',{recursive:true});fs.writeFileSync('.local/conversion-review/'+book.id+'.png',Buffer.from(result.png,'base64'));delete result.png;results.push(result);console.log(JSON.stringify(result));
 }
 const previous=fs.existsSync(folder+'/conversion-checks.json')?JSON.parse(fs.readFileSync(folder+'/conversion-checks.json')):[];
 fs.writeFileSync(folder+'/conversion-checks.json',JSON.stringify([...new Map([...previous,...results].map(r=>[r.id,r])).values()],null,2));await context.close();
 console.log('PASS complete new source editions converted to PDF, opened with PDF.js, sampled at beginning/middle/end and rendered successfully.');
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
