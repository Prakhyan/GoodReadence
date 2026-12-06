const fs=require('node:fs'),assert=require('node:assert/strict'),{createCatalogue}=require('../server/catalogue.cjs'),{chromium}=require('playwright');
const tiny=createCatalogue({version:'test',genres:['History','Fiction'],items:[{id:1,genre:'Fiction',language:'en',search:'sea story'},{id:2,genre:'Fiction',language:'fr',search:'sea story'},{id:3,genre:'History',language:'fr',search:'sea story'}]});
assert.deepEqual(tiny(new URLSearchParams({language:'fr',genre:'Fiction',q:'sea'})).items.map(b=>b.id),[2]);
assert.equal(tiny(new URLSearchParams({language:'unknown'})).total,0);
assert.deepEqual(tiny(new URLSearchParams()).languages,['en','fr']);
(async()=>{
 const index=JSON.parse(fs.readFileSync('catalogue-index.json')),query=createCatalogue(index),languages=[...new Set(index.items.map(b=>b.language||'en'))];
 for(const code of languages){const data=query(new URLSearchParams({language:code}));assert.equal(data.total,index.items.filter(b=>(b.language||'en')===code).length);assert(data.items.length<=12&&data.items.every(b=>(b.language||'en')===code))}
 const browser=await chromium.launch({channel:'msedge',headless:true});try{
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'}),page=await context.newPage();
  await page.goto((process.env.GR_BASE_URL||'http://127.0.0.1:8815')+'/library.html');await page.locator('#libraryLanguage option[value="en"]').waitFor({state:'attached'});
  await page.locator('#libraryLanguage').selectOption('en');await page.waitForFunction(()=>document.querySelector('.classics-grid').getAttribute('aria-busy')==='false');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Phone filters must not overflow');
  const other=languages.find(code=>code!=='en');if(other){await page.locator('#libraryLanguage').selectOption(other);await page.waitForFunction(code=>document.querySelector('#libraryLanguage').value===code&&document.querySelector('.classics-grid').getAttribute('aria-busy')==='false',other);assert((await page.locator('.classic-copy>.eyebrow').first().innerText()).toLowerCase().includes(new Intl.DisplayNames(['en'],{type:'language'}).of(other).toLowerCase()))}
  assert(await page.locator('#libraryFormat').inputValue()==='pdf');await context.close();
 }finally{await browser.close()}
 console.log('PASS language/genre/search intersection, exact language counts, twelve-card limit and readable phone filters.');
})().catch(error=>{console.error(error);process.exitCode=1});
