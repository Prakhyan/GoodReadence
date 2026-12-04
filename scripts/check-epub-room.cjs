const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright'),{zipSync,strToU8}=require('fflate');
const base=process.env.GR_BASE_URL||'http://127.0.0.1:8807';
function fixture(){
 const paragraphs=Array.from({length:45},(_,p)=>'<p>'+Array.from({length:22},(_,w)=>'token'+String(p*22+w).padStart(4,'0')).join(' ')+'</p>').join('');
 const files={'mimetype':'application/epub+zip','META-INF/container.xml':'<container><rootfiles><rootfile full-path="content.opf"/></rootfiles></container>','content.opf':'<package xmlns:dc="http://purl.org/dc/elements/1.1/"><metadata><dc:title>Reflow verification</dc:title><dc:creator>A Reader</dc:creator></metadata><manifest><item id="one" href="one.xhtml"/><item id="two" href="two.xhtml"/></manifest><spine><itemref idref="one"/><itemref idref="two"/></spine></package>','one.xhtml':'<html><head><title>Chapter I</title></head><body><h1>Chapter I</h1>'+paragraphs+'</body></html>','two.xhtml':'<html><head><title>Chapter II</title></head><body><h1>Chapter II</h1><p>The last page. A final sentence.</p></body></html>'};
 return zipSync(Object.fromEntries(Object.entries(files).map(([name,text])=>[name,strToU8(text)])),{level:0});
}
(async()=>{const browser=await chromium.launch({headless:true,channel:'msedge'});try{
 for(const width of [320,390,768,1280,1920]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<700,hasTouch:width<700,serviceWorkers:'block'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/index.html?library=1');await page.waitForFunction(()=>window.GRWorkspaceHost);
  await page.evaluate(async bytes=>{const file=new File([new Uint8Array(bytes)],'Reflow.epub',{type:'application/epub+zip'}),pub=await readEpub(file);await storeBook(file,{id:'reflow-check',name:pub.title,format:'epub',n:pub.chapters.length,last:0,ts:Date.now()});await loadLib();await openBook(lib.find(b=>b.id==='reflow-check'))},Array.from(fixture()));
  await page.locator('#epReader').waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('#epText').clientHeight>100);
  assert(await page.evaluate(()=>epStage.clientHeight>300&&epPaper.getBoundingClientRect().right<=innerWidth&&epToolbar.scrollWidth<=epToolbar.clientWidth+1));
  assert.equal(await page.locator('#epText').evaluate(e=>getComputedStyle(e).columnCount),width>700?'2':'1');
  const seen=new Set();for(let i=0;i<100;i++){
   if(await page.locator('#epChapter').inputValue()!=='0')break;
   const text=await page.evaluate(()=>GRVisibleEpubText());for(const token of text.match(/token\d+/g)||[])seen.add(token);
   await page.locator('#epNext').click();await page.waitForFunction(()=>!document.querySelector('.ep-turn-leaf'));
  }
  assert.equal(seen.size,990,'Every source word must be reachable across page boundaries at '+width+'px');
  await page.locator('#epMenu').click();await page.locator('#epPanel').getByRole('button',{name:'Index',exact:true}).click();await page.locator('#epPanel').getByRole('button',{name:'Chapter I',exact:true}).click();await page.locator('#epNext').click();await page.waitForFunction(()=>!document.querySelector('.ep-turn-leaf')); await page.locator('#epBookmark').click();assert.equal(await page.locator('#epBookmark').getAttribute('aria-pressed'),'true');
  const saved=await page.locator('#epScroll').evaluate(e=>e.scrollLeft);await page.locator('#epNext').click();await page.waitForFunction(()=>!document.querySelector('.ep-turn-leaf')); await page.locator('#epMarks').click();await page.locator('#epPanel').getByRole('button',{name:/^Bookmark ·/}).click();await page.waitForFunction(offset=>Math.abs(epScroll.scrollLeft-offset)<3,saved);
  await page.locator('#epBookmark').click();assert.equal(await page.locator('#epBookmark').getAttribute('aria-pressed'),'false');
  await page.locator('#epNotes').click();await page.getByLabel('Your EPUB note').fill('A private note — café 中文.');await page.getByRole('button',{name:'Save note',exact:true}).click();
  await page.locator('#epType').click();await page.getByLabel('Reading theme',{exact:true}).selectOption('oled');await page.getByRole('button',{name:'Close reading panel',exact:true}).click();assert.equal(await page.locator('#epScroll').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(0, 0, 0)');
  await page.locator('#epReadingView').selectOption('scroll');assert(await page.locator('#epScroll').evaluate(e=>e.scrollHeight>e.clientHeight));await page.locator('#epReadingView').selectOption('single');
  await page.locator('#epType').click();await page.locator('#epPanel .ep-type-controls label').filter({hasText:'Side margins'}).locator('select').selectOption('14');await page.getByRole('button',{name:'Close reading panel',exact:true}).click();assert(await page.locator('#epText').evaluate(e=>e.clientWidth>150));await page.locator('#epDesk').selectOption('walnut');await page.locator('#epToolbarHandle').click();assert(await page.locator('#epToolbar').isHidden());await page.locator('#epToolbarHandle').click();await page.locator('#epMenu').click();await page.locator('#epPanel').getByRole('button',{name:'Library',exact:true}).click();
  await page.reload();await page.waitForFunction(()=>typeof lib!=='undefined'&&lib.length>0);await page.evaluate(()=>openBook(lib.find(b=>b.id==='reflow-check')));await page.locator('#epReader').waitFor({state:'visible'});assert.equal(await page.locator('#epReadingView').inputValue(),'single');assert.equal(await page.locator('#epDesk').inputValue(),'walnut');await page.locator('#epNotes').click();assert.equal(await page.getByLabel('Your EPUB note').inputValue(),'A private note — café 中文.');
  assert.deepEqual(errors,[]);await context.close();console.log('PASS '+width+'px: all 990 words reachable, page/chapter navigation, bookmark return/toggle, Unicode notes, scroll/single/dual layouts, themes, desk and reload persistence.');
 }
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
