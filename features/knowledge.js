import {el,field,sheet,message,download} from './dom.js';
import {records,search,markdown,rectKey,fold} from './knowledge-core.mjs';
let revision=0;addEventListener('gr:changed',()=>revision++);addEventListener('gr:restored',()=>revision++);
function emphasize(text,query){const fragment=document.createDocumentFragment(),word=String(query).trim().split(/\s+/)[0];if(!word){fragment.append(text);return fragment}let from=0;const value=fold(text),needle=fold(word);while(from<text.length){const at=value.indexOf(needle,from);if(at<0){fragment.append(text.slice(from));break}fragment.append(text.slice(from,at),el('mark',{text:text.slice(at,at+word.length)}));from=at+word.length}return fragment}
export async function openKnowledge(){
 const dialog=sheet('knowledgeDialog','Notes & highlights');dialog.querySelectorAll(':scope > :not(header)').forEach(n=>n.remove());
 const query=el('input',{type:'search',placeholder:'Search notes, passages, titles or authors','aria-label':'Search all notes'}),book=el('select',{'aria-label':'Filter by book'}),kind=el('select',{'aria-label':'Annotation type'}),after=el('input',{type:'date','aria-label':'From date'}),before=el('input',{type:'date','aria-label':'Through date'});
 book.add(new Option('All books',''));kind.add(new Option('All types',''));for(const value of ['note','highlight','bookmark','drawing','chapter','book'])kind.add(new Option(value[0].toUpperCase()+value.slice(1),value));
 const exportButton=el('button',{text:'Export all notes (.md)'}),indexButton=el('button',{text:'Include text from existing PDF highlights'}),more=el('button',{text:'Show more results',hidden:true}),list=el('div',{class:'knowledge-results'});
 dialog.append(query,el('div',{class:'workspace-filters'},field('Book',book),field('Type',kind),field('From',after),field('Through',before)),el('div',{class:'workspace-actions'},exportButton,indexButton));const status=message(dialog,'Loading saved notes…');dialog.append(list,more);
 let books=[],rows=[],seen=-1,limit=40,serial=0,timer;const filters=()=>({query:query.value,book:book.value,kind:kind.value,after:after.value,before:before.value});
 async function refresh(){const request=++serial;if(seen!==revision){books=await GRWorkspaceHost.books();if(request!==serial)return;rows=records(books);seen=revision;const selected=book.value;book.replaceChildren(new Option('All books',''),...books.map(b=>new Option(b.name,b.id)));book.value=selected}
  if(request!==serial)return;const f=filters(),matches=search(rows,f).filter(row=>f.query||f.kind||!['book','chapter'].includes(row.kind));exportButton.textContent=Object.values(f).some(Boolean)?'Export matching notes (.md)':'Export all notes (.md)';indexButton.hidden=!books.some(b=>Object.entries(b.annotations?.hl||{}).some(([page,rects])=>rects.some(rect=>!b.highlightText?.[page]?.[rectKey(rect)])));list.replaceChildren();status.textContent=matches.length?matches.length+' matches · Saved on this device':Object.values(f).some(Boolean)?'No matches. Try another word or remove a filter.':'Your saved highlights, notes and bookmarks will appear here. Open a book to save one.';more.hidden=matches.length<=limit;
  for(const row of matches.slice(0,limit)){
   const button=el('button',{class:'knowledge-result',onclick:async()=>{button.disabled=true;try{await GRWorkspaceHost.openAt(row);dialog.close()}catch(e){status.textContent=e.message;button.disabled=false}}});
   if(/^data:image\/(png|jpe?g|webp);base64,/.test(row.cover))button.append(el('img',{src:row.cover,alt:'',loading:'lazy',width:40,height:56}));
   const copy=el('span',{},el('strong',{text:row.title}),el('small',{text:[row.kind,row.format==='pdf'?'Page '+(row.page+1):'Chapter '+(row.page+1),row.chapter,row.date?new Date(row.date).toLocaleDateString():''].filter(Boolean).join(' · ')}),el('span',{},emphasize(row.text.slice(0,500),query.value)));button.append(copy);list.append(button);
  }
 }
 for(const control of [query,book,kind,after,before])control.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{limit=40;refresh().catch(e=>status.textContent=e.message)},120)});
 more.onclick=()=>{limit+=40;refresh()};exportButton.onclick=async()=>{await refresh();download(markdown(search(rows,filters())),'GoodReadence-Notes-'+new Date().toLocaleDateString('sv')+'.md','text/markdown;charset=utf-8');status.textContent='Notes exported. Your saved annotations are unchanged.'};
 indexButton.onclick=async()=>{indexButton.disabled=true;try{await GRWorkspaceHost.indexHighlights(text=>status.textContent=text);seen=-1;await refresh();status.textContent='Saved PDF highlights are indexed for offline search.'}catch(e){status.textContent=e.message}finally{indexButton.disabled=false}};
 const changed=()=>{if(dialog.open)refresh().catch(e=>status.textContent=e.message)};addEventListener('gr:changed',changed);dialog.addEventListener('close',()=>{clearTimeout(timer);removeEventListener('gr:changed',changed)},{once:true});dialog.showModal();await refresh();query.focus();
}
export async function captureHighlights(book,doc){
 const snapshot=structuredClone(book.annotations?.hl||{}),saved=structuredClone(book.highlightText||{});let changed=false;
 for(const [page,rects] of Object.entries(snapshot)){
  const missing=rects.filter(rect=>!saved[page]?.[rectKey(rect)]);if(!missing.length)continue;
  const pg=await doc.getPage(+page+1),vp=pg.getViewport({scale:1}),text=await pg.getTextContent();saved[page]||={};
  for(const rect of missing){const [x,y,w,h]=rect,quote=text.items.filter(item=>{const t=pdfjsLib.Util.transform(vp.transform,item.transform),cx=(t[4]+item.width/2)/vp.width,cy=(t[5]-Math.max(item.height,8)/2)/vp.height;return cx>=x&&cx<=x+w&&cy>=y&&cy<=y+h}).map(item=>item.str+(item.hasEOL?'\n':' ')).join('').trim();saved[page][rectKey(rect)]={text:quote};changed=true}
 }
 if(changed)await GRWorkspaceHost.saveHighlightText(book.id,snapshot,saved);
}
