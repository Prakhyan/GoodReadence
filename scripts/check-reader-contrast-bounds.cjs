const {pdfView,epTypography}=require('./reader-test-controls.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.GR_BASE_URL||'http://127.0.0.1:8806';
const output='research/reader-fit';fs.mkdirSync(output,{recursive:true});
// Composite translucent surfaces through their ancestors, then measure text.
async function contrast(page,selector){return page.locator(selector).evaluateAll(elements=>{
 const rgba=value=>{const v=value.match(/[\d.]+/g)?.map(Number)||[0,0,0];return [v[0],v[1],v[2],v[3]??1]},mix=(a,b)=>a.slice(0,3).map((v,i)=>v*a[3]+b[i]*(1-a[3])),luma=c=>c.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
 return elements.filter(e=>!e.disabled&&e.getClientRects().length&&e.textContent.trim()&&getComputedStyle(e).visibility!=='hidden').map(e=>{
  const ancestors=[];for(let node=e;node;node=node.parentElement)ancestors.unshift(node);
  let background=[255,255,255];for(const node of ancestors)background=mix(rgba(getComputedStyle(node).backgroundColor),background);
  const foreground=mix(rgba(getComputedStyle(e).color),background),a=luma(foreground),b=luma(background);
  return {id:e.id,label:e.textContent.trim().slice(0,50),ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
 });
})}
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:898,height:661},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const fixture=require('./library-fixtures.cjs').find(b=>b.id===1342);
  await page.route('**/fit.pdf',r=>r.fulfill({contentType:'application/pdf',body:fs.readFileSync(fixture.file)}));
  await page.goto(base+'/index.html?library=1');await page.evaluate(async()=>openPdf(await(await fetch('/fit.pdf')).blob()));
  await page.waitForFunction(()=>pdf&&!busy&&document.querySelector('#R canvas'));await page.evaluate(async()=>{go(12);await q});
  for(const appearance of ['light','dark'])for(const readingTheme of [0,1,2,3,4,5]){
   await page.evaluate(({appearance,readingTheme})=>{GRAppearance.set(appearance);th=readingTheme;theme();dw.classList.add('on')},{appearance,readingTheme});
   const checks=await contrast(page,'#dr button,#bar button,#bar #readerTools button span,#bar label,#bar label span,#bar select,#bar #pl,#bar #zl');
   assert(checks.length>=15);assert(checks.every(c=>c.ratio>=4.5),JSON.stringify({mobile,appearance,readingTheme,failed:checks.filter(c=>c.ratio<4.5)}));
   await page.evaluate(()=>tabTo('st'));
   const settings=await contrast(page,'#pc button,#pc select');assert(settings.every(c=>c.ratio>=4.5),JSON.stringify({appearance,readingTheme,settings:settings.filter(c=>c.ratio<4.5)}));
   await page.evaluate(()=>{tabTo('');dw.classList.remove('on')});
  }
  await page.evaluate(async()=>{th=0;theme();GRAppearance.set('light');go(12);await q});
  // Every curl pose stays inside the cover's fixed paper height and width.
  for(const direction of [1,-1]){
   await page.evaluate(async direction=>{const [,r]=slots(direction>0?s:s-1);buildSheet(await get(r,wpx()),await get(r+1,wpx()));sh.hidden=false;book.classList.add('turn')},direction);
   const geometry=await page.evaluate(()=>{
    let overhang=0;const box=book.getBoundingClientRect();
    for(let i=0;i<=60;i++){pose(i/60);for(const face of document.querySelectorAll('.curl-face')){const r=face.getBoundingClientRect();overhang=Math.max(overhang,box.top-r.top,r.bottom-box.bottom,box.left-r.left,r.right-box.right)}}
    return {overhang,height:box.height};
   });
   assert(geometry.overhang<1,JSON.stringify({mobile,direction,geometry}));
   await page.evaluate(()=>pose(.35));await page.screenshot({path:output+'/'+(mobile?'phone':'desktop')+'-curl.png'});
   await page.evaluate(()=>{sh.hidden=true;sh.replaceChildren();strips=[];turnShadow.remove();turnShadow=null;book.classList.remove('turn')});
  }
  // The landing handoff cannot translate the book or change a page's size.
  for(const direction of [1,-1]){
   await page.evaluate(direction=>{window.fitSamples=[];const original=pose;window.beforeFitPose=original;pose=p=>{original(p);const b=book.getBoundingClientRect();fitSamples.push({p,x:b.x,y:b.y,width:b.width,height:b.height})};turn(direction)},direction);
   await page.waitForFunction(()=>!busy&&sh.hidden);await page.evaluate(()=>q);
   const report=await page.evaluate(()=>{const samples=fitSamples;pose=beforeFitPose;const b=book.getBoundingClientRect();return{samples,landed:{x:b.x,y:b.y,width:b.width,height:b.height}}});
   for(const k of ['x','y','width','height'])assert(report.samples.every(s=>Math.abs(s[k]-report.landed[k])<.1),JSON.stringify({mobile,direction,k,report}));
  }
  for(const appearance of ['light','dark']){
   await page.evaluate(appearance=>{GRAppearance.set(appearance);dw.classList.add('on')},appearance);await page.screenshot({path:output+'/'+(mobile?'phone':'desktop')+'-'+appearance+'.png'});
   await page.evaluate(()=>dw.classList.remove('on'));
   await page.locator('#annotationToggle').click();
   const marking=await contrast(page,'#annotationPanel button');assert(marking.every(c=>c.ratio>=4.5),JSON.stringify({appearance,marking}));
   await page.locator('#annotationClose').click();
   for(const selector of ['#notesDialog','#lookupDialog','#portableDialog','#offlineDialog']){
    await page.evaluate(selector=>document.querySelector(selector).showModal(),selector);
    const buttons=await contrast(page,selector+' button');assert(buttons.every(c=>c.ratio>=4.5),JSON.stringify({appearance,selector,failed:buttons.filter(c=>c.ratio<4.5)}));
    await page.evaluate(selector=>document.querySelector(selector).close(),selector);
   }
  }
  await page.evaluate(()=>{home();GRDemo.open()});await page.locator('#epReader').waitFor({state:'visible'});
  for(const appearance of ['light','dark']){
   await page.evaluate(a=>GRAppearance.set(a),appearance);await epTypography(page);
   for(const value of ['','oled','amber']){
    await page.getByLabel('Reading theme',{exact:true}).selectOption(value);
    const controls=await contrast(page,'#epReader button,#epReader select');assert(controls.every(c=>c.ratio>=4.5),JSON.stringify({appearance,value,failed:controls.filter(c=>c.ratio<4.5)}));
   }
  }
  if(await page.locator('#epPanel').isVisible())await page.getByRole('button',{name:'Close reading panel',exact:true}).click();await page.locator('#epMenu').click();await page.locator('#epPanel').getByRole('button',{name:'Library',exact:true}).click();
  assert.deepEqual(errors,[]);await context.close();console.log('PASS '+(mobile?'phone':'desktop')+': readable controls across two appearances and six paper themes; curl bounded at 61 poses; no landing shift.');
 }
 // Shared buttons on the public pages follow the same appearance.
 const page=await browser.newPage({serviceWorkers:'block'});
 for(const path of ['faq.html','contact.html','library.html'])for(const appearance of ['light','dark']){
  await page.goto(base+'/'+path);await page.waitForFunction(()=>window.GRAppearance);await page.evaluate(a=>GRAppearance.set(a),appearance);
  const results=await contrast(page,'button');assert(results.every(c=>c.ratio>=4.5),JSON.stringify({path,appearance,failed:results.filter(c=>c.ratio<4.5)}));
 }
 console.log('PASS public-page button contrast in both appearances.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
