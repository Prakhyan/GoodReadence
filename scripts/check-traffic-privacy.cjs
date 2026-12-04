const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('app/scripts/appearance.js','utf8').split('/* Public-site counts only.')[1];
function run(url,opts={}){
 let hook,script;const location=new URL(url),navigator={onLine:true,doNotTrack:'0',globalPrivacyControl:false,...opts};const document={addEventListener(){},querySelectorAll:()=>[],readyState:'complete',referrer:opts.referrer||'',querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:s=>script=s}};const window={va:(type,callback)=>{assert.equal(type,'beforeSend');hook=callback}};
 vm.runInNewContext('/* Public-site counts only.'+source,{location,navigator,document,window,URL,Set});return {script,hook};
}
let r=run('https://goodreadence.vercel.app/library.html?genre=science#page2');assert.equal(r.script.src,'/_vercel/insights/script.js');assert.equal(r.hook({type:'pageview',url:'https://goodreadence.vercel.app/library.html?search=private#secret'}).url,'https://goodreadence.vercel.app/library.html');assert.equal(r.hook({type:'event',url:'https://goodreadence.vercel.app/'}),null);assert.equal(r.hook({type:'pageview',url:'https://goodreadence.vercel.app/library/private-title'}).url,'https://goodreadence.vercel.app/library/book');
for(const url of ['http://localhost:8808/','https://preview.vercel.app/','https://goodreadence.vercel.app/cloud-callback.html?code=private','https://goodreadence.vercel.app/?open=private-book','https://goodreadence.vercel.app/#transfer=private'])assert(!run(url).script,url);
for(const option of [{onLine:false},{doNotTrack:'1'},{globalPrivacyControl:true}])assert(!run('https://goodreadence.vercel.app/',option).script);
r=run('https://goodreadence.vercel.app/',{referrer:'https://goodreadence.vercel.app/?open=private'});assert.equal(r.hook({type:'pageview',url:'https://goodreadence.vercel.app/'}),null);
assert.match(fs.readFileSync('audio-cache.js','utf8'),/url.pathname.startsWith\('\/_vercel\/'\)/);
console.log('PASS analytics URL redaction, private routes/callbacks/transfers excluded, no custom reading events, offline/local/preview/DNT/GPC exclusions and no offline analytics cache.');
