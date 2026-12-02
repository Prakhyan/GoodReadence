// Keep source scans intact; restore the original collection designs only where no verified image exists.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict'),{execFileSync}=require('child_process');
const books=JSON.parse(fs.readFileSync('public-books/catalog.json'));
const old=new Map(JSON.parse(execFileSync('git',['show','61950aedd143d9569c5d2c658e56a4652d60ad92:public-books/catalog.json'],{maxBuffer:40*1024*1024})).map(b=>[b.id,b]));
const template=fs.readFileSync('public-books/covers/pg-31670.svg','utf8'),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function wrap(text,width){const lines=[];let line='';for(const word of text.split(/\s+/)){if(line&&(line+' '+word).length>width){lines.push(line);line=word}else line=line?line+' '+word:word}if(line)lines.push(line);return lines}
const rows=[];let reused=0,restored=0;
for(const b of books){
 delete b.coverFeatured;
 if(b.cover){delete b.fallbackCover;delete b.fallbackCoverSha256;delete b.fallbackCoverCredit;continue}
 let file=old.get(b.id)?.cover;
 if(!file?.endsWith('.svg')||!fs.existsSync(file)){
  file='public-books/covers/collection-'+b.id+'.svg';
  const title=b.title.length>190?b.title.slice(0,187).replace(/\s+\S*$/,'')+'…':b.title,titleLines=wrap(title,25).slice(0,8),authors=wrap(b.author,43).slice(0,3),hue=parseInt(crypto.createHash('sha256').update(String(b.id)).digest('hex').slice(0,4),16)%360;
  const text='<g text-anchor="middle" fill="#f5e9d2" font-family="Georgia,Times New Roman,serif"><text x="300" y="119" font-size="12" letter-spacing="2">'+esc(b.genre.toUpperCase())+'</text>'+titleLines.map((line,i)=>'<text x="300" y="'+(300-(titleLines.length-1)*22+i*44)+'" font-size="36">'+esc(line)+'</text>').join('')+authors.map((line,i)=>'<text x="300" y="'+(754+i*24)+'" font-size="19">'+esc(line)+'</text>').join('')+'<text x="300" y="841" font-size="10" letter-spacing="3">THE CLASSICS COLLECTION</text></g>';
  let svg=template.replace(/<title>[\s\S]*?<\/title>/,'<title>'+esc(b.title)+' — collection artwork</title>').replace(/<desc>[\s\S]*?<\/desc>/,'<desc>GoodReadence collection artwork, not a historical publisher cover.</desc>');
  assert(/<g text-anchor="middle"/.test(svg));svg=svg.replace(/<g text-anchor="middle"[\s\S]*?<\/g>/,text).replace(/(<rect width="600" height="900" rx="7" fill=")[^"]+/,(_,start)=>start+'hsl('+hue+' 22% 25%)');
  fs.writeFileSync(file,svg);restored++;
 }else reused++;
 assert(file.startsWith('public-books/covers/')&&!file.includes('..'));
 const bytes=fs.readFileSync(file);assert(!/<script|<foreignObject|<image|\bon\w+\s*=|href\s*=/i.test(bytes.toString()));
 b.fallbackCover=file;b.fallbackCoverSha256=crypto.createHash('sha256').update(bytes).digest('hex');b.fallbackCoverCredit='Collection artwork by Casid Studio for GoodReadence. Original edition credits retained.';
 rows.push({id:b.id,file,sha256:b.fallbackCoverSha256});
}
const target=path.resolve('public-books/catalog.json'),temporary=target+'.collection-art.tmp';assert.equal(path.dirname(target),path.resolve('public-books'));
fs.writeFileSync(temporary,JSON.stringify(books,null,2)+'\n');fs.renameSync(temporary,target);
fs.writeFileSync('docs/collection-art-review.json',JSON.stringify({policy:'User-requested restoration of original GoodReadence collection artwork for books without verified source images. Modern publisher jackets with uncertain rights are not substituted.',reused,restored,records:rows},null,2)+'\n');
console.log(JSON.stringify({reused,restored,sourceImagesPreserved:books.filter(b=>b.cover).length}));
