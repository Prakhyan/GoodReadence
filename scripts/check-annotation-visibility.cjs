const {pdfView,epTypography}=require('./reader-test-controls.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright'),{PDFDocument,StandardFonts}=require('pdf-lib'),{PNG}=require('playwright-core/lib/utilsBundle');
const base=process.env.GR_BASE_URL||'http://127.0.0.1:8817',colours=['rgb(255, 224, 102)','rgb(143, 218, 167)','rgb(131, 201, 244)','rgb(246, 163, 193)'];
const {zipSync,strToU8}=require('fflate'),epub=Buffer.from(zipSync(Object.fromEntries(Object.entries({'mimetype':'application/epub+zip','META-INF/container.xml':'<container><rootfiles><rootfile full-path="book.opf"/></rootfiles></container>','book.opf':'<package><metadata><title>Annotation review</title></metadata><manifest><item id="one" href="one.xhtml"/></manifest><spine><itemref idref="one"/></spine></package>','one.xhtml':'<html><body><h1>A readable chapter</h1><p>'+('The printed words stay clear beneath the highlighted passage. '.repeat(80))+'</p></body></html>'}).map(([name,text])=>[name,strToU8(text)]))));
function readable(before,after){
 const a=PNG.sync.read(before),b=PNG.sync.read(after);assert.equal(a.width,b.width);assert.equal(a.height,b.height);let ink=0,kept=0,tinted=0;
 for(let y=Math.ceil(a.height*.2);y<a.height*.42;y++)for(let x=Math.ceil(a.width*.14);x<a.width*.88;x++){
  const i=(y*a.width+x)*4,old=[...a.data.subarray(i,i+3)],next=[...b.data.subarray(i,i+3)];
  if(old.every(v=>v<65)){ink++;if(next.every(v=>v<100))kept++}
  if(old.every(v=>v>170)&&old.reduce((s,v,c)=>s+Math.abs(v-next[c]),0)>15)tinted++;
 }
 assert(ink>100,'Fixture must contain visible printed text');assert(kept/ink>.97,'Marking obscured printed text: '+kept+'/'+ink);assert(tinted>100,'The highlight must visibly tint the paper');
}
(async()=>{
 const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.TimesRoman);
 for(let n=0;n<2;n++){const p=pdf.addPage([432,648]);p.drawText('Readable text under highlights',{x:40,y:520,size:16,font});for(let i=0;i<7;i++)p.drawText('The words must stay clear beneath every colour.',{x:40,y:490-i*22,size:12,font})}
 const bytes=Buffer.from(await pdf.save()),browser=await chromium.launch({channel:'msedge',headless:true});
 try{for(const width of [390,937]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<700,hasTouch:width<700,serviceWorkers:'block'}),page=await context.newPage();
  await page.goto(base+'/index.html?library=1');await page.waitForFunction(()=>typeof storeBook==='function');
  await page.evaluate(async encoded=>{const file=new File([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))],'Annotation review.pdf',{type:'application/pdf'});await storeBook(file,{id:'annotation-review',name:'Annotation review',format:'pdf',n:2,last:0,ts:Date.now()});await loadLib();await openBook(lib.find(b=>b.id==='annotation-review'))},bytes.toString('base64'));
  await page.waitForFunction(()=>pdf&&!busy&&document.querySelector('#R canvas'));await pdfView(page,'single');await page.waitForFunction(()=>!busy&&single);
  await page.evaluate(async()=>{await q});const slot=page.locator('#R'),baseline=await slot.screenshot();fs.mkdirSync('.local/annotations',{recursive:true});fs.writeFileSync('.local/annotations/before-'+width+'.png',baseline);
  const touch=width<700?await context.newCDPSession(page):null;
  async function palette(){if(await page.locator('#annotationPanel').evaluate(e=>e.hidden||e.inert)){await page.locator('#annotationPanel').waitFor({state:'hidden'});await page.locator('#annotationToggle').click()}}
  async function stroke(y,endY=y){const r=await slot.boundingBox();if(touch){const point=t=>({x:r.x+r.width*(.12+.78*t),y:r.y+r.height*(y+(endY-y)*t),id:1});await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(0)]});for(let i=1;i<=8;i++)await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(i/8)]});await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}else{await page.mouse.move(r.x+r.width*.12,r.y+r.height*y);await page.mouse.down();await page.mouse.move(r.x+r.width*.9,r.y+r.height*endY,{steps:8});await page.mouse.up()}}
  for(const appearance of ['light','dark']){
   await page.evaluate(value=>GRAppearance.set(value),appearance);await page.locator('#annotationToggle').click();await page.locator('#mk').click();
   for(let i=0;i<4;i++){
    const swatch=page.locator('#inkColours button').nth(i);await palette();await swatch.click();assert.equal(await swatch.evaluate(e=>getComputedStyle(e).backgroundColor),colours[i]);assert.equal(await swatch.getAttribute('aria-pressed'),'true');assert((await swatch.boundingBox()).width>=40);
    await stroke(.18,.44);readable(baseline,await slot.screenshot());
   }
   await palette();await page.locator('#freehandButton').click();for(let i=0;i<4;i++){const swatch=page.locator('#inkColours button').nth(i);await palette();await swatch.click();assert.equal(await swatch.evaluate(e=>getComputedStyle(e).backgroundColor),colours[i])}await palette();await page.locator('#inkColours button').nth(2).click();await page.locator('#annotationPanel').waitFor({state:'hidden'});for(let i=0;i<5;i++)await stroke(.21);
   assert(await slot.locator('.ink-layer path').count()>0);readable(baseline,await slot.screenshot());await page.screenshot({path:'.local/annotations/palette-'+width+'-'+appearance+'.png'});await palette();await page.locator('#annotationClose').click();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await page.reload();await page.waitForFunction(()=>typeof lib!=='undefined'&&lib.some(b=>b.id==='annotation-review'));await page.evaluate(()=>openBook(lib.find(b=>b.id==='annotation-review')));await page.waitForFunction(()=>pdf&&!busy&&document.querySelector('#R .hl i')&&document.querySelector('#R .ink-layer path'));
  readable(baseline,await page.locator('#R').screenshot());
  await pdfView(page,'scroll');await page.waitForFunction(()=>document.querySelector('#continuous .scroll-page canvas'));assert.equal(await page.locator('#continuous .hl').first().evaluate(e=>getComputedStyle(e).opacity),'0.28');
  fs.mkdirSync('.local/annotations',{recursive:true});await page.screenshot({path:'.local/annotations/'+width+'.png'});
  await page.evaluate(async encoded=>{home();const file=new File([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))],'Annotation review.epub',{type:'application/epub+zip'}),publication=await readEpub(file);await storeBook(file,{id:'epub-annotation-review',name:publication.title,format:'epub',n:publication.chapters.length,last:0,ts:Date.now()});await loadLib();await openBook(lib.find(b=>b.id==='epub-annotation-review'))},epub.toString('base64'));
  await page.locator('#epReader[open]').waitFor();await page.evaluate(()=>{const node=[...epText.querySelectorAll('p')].find(p=>p.firstChild?.nodeType===Node.TEXT_NODE&&p.firstChild.length>50).firstChild,range=document.createRange();range.setStart(node,0);range.setEnd(node,35);getSelection().removeAllRanges();getSelection().addRange(range);document.dispatchEvent(new Event('selectionchange'))});await page.locator('#epHighlight').click();await page.locator('#epAnnotationPanel [aria-label="Yellow highlighter"]').click();await page.locator('#epText mark').waitFor();await page.locator('#epAnnotationPanel').waitFor({state:'hidden'});
  for(const appearance of ['light','dark'])for(const theme of ['ivory','light','warm','midnight','oled','amber']){
   await page.evaluate(value=>GRAppearance.set(value),appearance);await epTypography(page);await page.getByLabel('Reading theme',{exact:true}).selectOption(theme);await page.getByRole('button',{name:'Close reading panel',exact:true}).click();
   const ratio=await page.locator('#epText mark').evaluate(mark=>{
    const rgba=s=>s.match(/[\d.]+/g).map(Number),css=getComputedStyle(mark),foreground=rgba(css.color),tint=rgba(css.backgroundColor),paper=rgba(getComputedStyle(epScroll).backgroundColor),background=tint.slice(0,3).map((v,i)=>v*tint[3]+paper[i]*(1-tint[3]));
    const luminance=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0),a=luminance(foreground),b=luminance(background);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
   });assert(ratio>=4.5,appearance+' / '+theme+' highlighted text contrast: '+ratio);
  }
  await context.close();console.log('PASS '+width+'px: visible highlight/draw colours in both themes, actual '+(touch?'touch':'mouse')+' marking, printed pixels readable under overlaps, saved/scroll marks and EPUB text highlights.');
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
