export const fold=text=>String(text||'').normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase();
export const rectKey=rect=>JSON.stringify(rect);
export const escapeMarkdown=text=>String(text??'').replace(/\\/g,'\\\\').replace(/([`*_{}\[\]<>#|])/g,'\\$1');
const date=value=>Number.isFinite(value)&&value>0?value:null;
export function records(books){
 const out=[];
 for(const book of books){
  const common={bookId:book.id,title:book.name,author:book.author||book.source?.author||'',cover:book.cover||'',format:book.format||'pdf'};
  const add=(kind,text,page,extra={})=>out.push({...common,id:book.id+':'+kind+':'+page+':'+out.length,kind,text:String(text||''),page,chapter:book.chapterTitles?.[page]||'',...extra});
  add('book',book.name,Number(book.last)||0,{date:date(book.lastReadAt||book.ts)});
  for(const [page,text] of Object.entries(book.notes||{}))add('note',text,+page,{date:date(book.noteDates?.[page])});
  for(const mark of book.marks||[])add(mark.i===undefined?'bookmark':'highlight',mark.label,mark.chapter,{paragraph:mark.i,start:mark.start,end:mark.end,position:mark.position,date:date(mark.modifiedAt||mark.createdAt)});
  for(const page of book.annotations?.bm||[])add('bookmark','Bookmark',page);
  for(const [page,rects] of Object.entries(book.annotations?.hl||{}))for(const rect of rects){const saved=book.highlightText?.[page]?.[rectKey(rect)];add('highlight',saved?.text||'Visual highlight (no indexed text)',+page,{date:date(saved?.createdAt),visual:!saved?.text})}
  for(const [page,strokes] of Object.entries(book.ink||{}))if(strokes.length)add('drawing',strokes.length+' drawing stroke'+(strokes.length===1?'':'s'),+page);
  (book.chapterTitles||[]).forEach((text,page)=>add('chapter',text,page));
 }
 return out;
}
export function search(rows,{query='',book='',kind='',after='',before=''}={}){
 const words=fold(query).trim().split(/\s+/).filter(Boolean),from=after?new Date(after+'T00:00:00').getTime():0,to=before?new Date(before+'T23:59:59.999').getTime():Infinity;
 return rows.filter(row=>(!book||row.bookId===book)&&(!kind||row.kind===kind)&&(!(after||before)||row.date&&row.date>=from&&row.date<=to)&&words.every(w=>fold([row.text,row.title,row.author,row.chapter].join(' ')).includes(w)));
}
export function markdown(rows,now=new Date()){
 const groups=new Map();for(const row of rows){if(['book','chapter'].includes(row.kind))continue;if(!groups.has(row.bookId))groups.set(row.bookId,[]);groups.get(row.bookId).push(row)}
 const lines=['# GoodReadence notes','',`Exported ${now.toISOString().slice(0,10)}`,''];
 for(const items of groups.values()){
  const first=items[0];lines.push('## '+escapeMarkdown(first.title),'');if(first.author)lines.push(escapeMarkdown(first.author),'');
  for(const row of items){const location=row.format==='pdf'?'Page '+(row.page+1):'Chapter '+(row.page+1)+(row.chapter?' · '+row.chapter:'');lines.push('### '+escapeMarkdown(location)+' — '+row.kind,'');if(row.date)lines.push(new Date(row.date).toISOString(),'');const text=escapeMarkdown(row.text);lines.push(row.kind==='highlight'?'> '+text.replace(/\n/g,'\n> '):text,'')}
 }
 if(!groups.size)lines.push('No saved annotations match these filters.','');return lines.join('\n');
}
