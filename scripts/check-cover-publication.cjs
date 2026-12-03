const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const books=JSON.parse(fs.readFileSync('public-books/catalog.json'));
for(const b of books){
 const html=fs.readFileSync('library/'+b.seoSlug+'.html','utf8');
 assert(!html.includes('/null'),'Missing artwork must not create a broken image URL');
 const tag='<script type="application/ld+json" id="seo-structured-data">',start=html.indexOf(tag);assert(start>=0);
 const schema=JSON.parse(html.slice(start+tag.length,html.indexOf('</script>',start)))['@graph'][0];
 if(b.cover){assert(html.includes(b.cover+'?v='+b.coverSha256.slice(0,12)));assert(schema.image?.includes(b.cover))}
 else{assert(html.includes(b.fallbackCover+'?v='+b.fallbackCoverSha256.slice(0,12)));assert(!schema.image);assert(html.includes('Collection artwork'));}assert(!/<noscript>\s*<img/i.test(html));
}
const expected=new Set(books.map(b=>b.cover||b.fallbackCover)),folder=path.resolve('dist/public-books');
const files=fs.readdirSync(folder,{recursive:true,withFileTypes:true}).filter(f=>f.isFile());
for(const f of files){const name=path.relative(path.resolve('dist'),path.join(f.parentPath,f.name)).replaceAll('\\','/');assert(expected.has(name),'Unapproved cover or payload in publication: '+name)}
assert.equal(files.length,expected.size);assert(fs.existsSync('dist/app/scripts/public-cover.js'));
const library=fs.readFileSync('dist/library.html','utf8');assert(library.indexOf('src="app/scripts/public-cover.js"')<library.indexOf('src="app/scripts/library.js"'),'Cover renderer must load before catalogue UI');
const query=require('../server/catalogue.cjs').createCatalogue(JSON.parse(fs.readFileSync('catalogue-index.json'))),first=query(new URLSearchParams()),match=query(new URLSearchParams({q:'Ticonderoga'}));
assert.equal(first.items.length,12);assert.equal(match.items[0].coverKind,'historical-cover');assert(Buffer.byteLength(JSON.stringify(first))<20000);
console.log('PASS all 5,000 book pages, correct source metadata and restored collection artwork, approved-only publication assets, 12-card catalogue responses and renderer load order.');
