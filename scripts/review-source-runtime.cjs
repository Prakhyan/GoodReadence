// Open inert editions using the exact browser parser used by Add to my library.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
async function create({base=process.env.GR_BASE_URL||'http://127.0.0.1:8814',workers=3}={}){
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const pages=await Promise.all(Array.from({length:workers},async()=>{const page=await context.newPage();await page.goto(base+'/404.html');await page.addScriptTag({url:base+'/app/scripts/book-archive.js'});return page}));
 const available=[...pages],waiting=[];
 return{async review(row,file){
  const page=available.pop()||await new Promise(resolve=>waiting.push(resolve));
  try{
   const result=await page.evaluate(async({encoded,book})=>{
    const bytes=Uint8Array.from(atob(encoded),char=>char.charCodeAt(0));
    const publication=await GRBookArchive.read(bytes,book,{signal:AbortSignal.timeout(60000),progress:()=>{}});
    return{sections:publication.sections.length,characters:publication.characters,images:publication.images.length,readableSections:publication.sections.filter(s=>s.blocks.some(b=>b.text?.trim())).length};
   },{encoded:fs.readFileSync(file).toString('base64'),book:row.book});
   assert(result.characters>10000&&result.readableSections>0,'No substantial text in browser reader');
   assert.equal(result.sections,row.proof.spineSections,'Browser reading order differs from reviewed edition');
   return{...result,parser:'GRBookArchive.read',parserSha256:require('node:crypto').createHash('sha256').update(fs.readFileSync('app/scripts/book-archive.js','utf8').replace(/\r\n/g,'\n')).digest('hex')};
  }finally{const resolve=waiting.shift();if(resolve)resolve(page);else available.push(page)}
 },close:()=>browser.close()};
}
module.exports={create};
