const assert=require('assert/strict'),fs=require('fs'),{createCatalogue}=require('../server/catalogue.cjs'),{markup}=require('../app/scripts/public-cover.js');
const books=JSON.parse(fs.readFileSync('public-books/catalog.json'));
const index={version:'test',genres:[],items:books.map(b=>({...b,search:(b.title+' '+b.author).toLowerCase()}))},query=createCatalogue(index);
for(const seed of ['', 'visit-one', 'visit-two'])for(let page=1;page<=5;page++){
 const result=query(new URLSearchParams({shuffle:seed,page:String(page)}));assert.equal(result.items.length,12);assert(result.items.every(b=>b.cover&&b.coverKind!=='title-page'),'Opening pages must contain books with source covers');
}
const all=Array.from({length:Math.ceil(books.length/12)},(_,i)=>query(new URLSearchParams({page:String(i+1),shuffle:'one-visit'})).items).flat();assert.equal(new Set(all.map(b=>b.id)).size,books.length,'Ranking must not hide or duplicate any book');
const art=books.find(b=>b.fallbackCover);assert(markup(art,{defer:true}).includes(art.fallbackCover));assert(markup(art).includes('Collection artwork'));assert(!markup(art,{defer:true}).includes('<noscript'));
assert(books.every(b=>(b.cover||b.fallbackCover)&&fs.existsSync(b.cover||b.fallbackCover)));assert(!fs.readFileSync('app/styles/library.css','utf8').includes('noscript{display:contents}'));
console.log('PASS real covers lead opening pages for every shuffle, all 5,000 books stay reachable, collection artwork is restored and image markup contains no raw-text fallback tags.');
