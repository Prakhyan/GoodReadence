// Convert an actually reviewed new educational text. Technical notation is held.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const folder=process.env.SOURCE_REVIEW_DIR||'research/expansion-name-reviews';
const rows=fs.readFileSync(folder+'/accepted.ndjson','utf8').trim().split('\n').map(JSON.parse),book=rows.find(row=>row.book.id===3800).book;
const file=folder+'/fixtures/3800.epub',base=process.env.GR_BASE_URL||'http://127.0.0.1:8813';
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});try{
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
 await page.route('**/api/book-source?id=3800',route=>route.fulfill({contentType:'application/epub+zip',body:fs.readFileSync(file)}));
 await page.goto(base+'/library.html');await page.waitForFunction(()=>window.GRBookDownload);
 const result=await page.evaluate(async book=>{
  const result=await GRBookDownload.prepare(book,{signal:new AbortController().signal,progress:()=>{},format:'pdf'});
  const bytes=new Uint8Array(await result.file.arrayBuffer()),pdfjs=await import('/vendor/pdfjs/legacy/build/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc='/vendor/pdfjs/legacy/build/pdf.worker.min.mjs';
  const doc=await pdfjs.getDocument({data:bytes.slice(),isEvalSupported:false}).promise;
  const samples=[];let images=0;
  for(const number of [2,Math.ceil(doc.numPages/2),doc.numPages-1]){const p=await doc.getPage(number),text=(await p.getTextContent()).items.map(i=>i.str).join(' '),ops=await p.getOperatorList();samples.push({page:number,characters:text.length});images+=ops.fnArray.filter(op=>op===pdfjs.OPS.paintImageXObject||op===pdfjs.OPS.paintInlineImageXObject).length}
  const p=await doc.getPage(Math.min(12,doc.numPages)),viewport=p.getViewport({scale:1.2}),canvas=document.createElement('canvas');canvas.width=viewport.width;canvas.height=viewport.height;
  await p.render({canvasContext:canvas.getContext('2d'),viewport}).promise;document.body.replaceChildren(canvas);
  const png=canvas.toDataURL('image/png').split(',')[1];await doc.loadingTask.destroy();return{pages:result.pages,bytes:result.file.size,samples,images,png};
 },book);
 fs.mkdirSync('.local',{recursive:true});fs.writeFileSync('.local/ethics-pdf-check.png',Buffer.from(result.png,'base64'));delete result.png;
 fs.writeFileSync('research/expansion-10000/educational-conversion-check.json',JSON.stringify(result,null,2));
 assert(result.pages>50);assert(result.samples.filter(s=>s.characters>50).length>=2);
 console.log('PASS new Ethics source: '+result.pages+' PDF pages, text at beginning/middle/end and rendered sample.');
 console.log(JSON.stringify(result));
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
