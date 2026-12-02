/* Shared by static pages and the paginated catalogue. Never manufacture jacket art. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GRPublicCover=api;
 if(typeof document==='undefined')return;
 const fail=image=>{if(!image.matches?.('img[data-source-cover],img[src*="public-books/"]'))return;const frame=image.closest('.classic-cover,.book-detail-cover,.discovery-cover');if(frame)frame.innerHTML=api.unavailable();else{const notice=document.createElement('span');notice.className='cover-unavailable';notice.textContent='No cover image available';image.replaceWith(notice)}};
 document.addEventListener('error',event=>fail(event.target),true);
 document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('img[data-source-cover][src],img[src*="public-books/"]').forEach(image=>{if(image.complete&&!image.naturalWidth)fail(image)}),{once:true});
})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const unavailable=()=>'<span class="cover-unavailable"><span>No cover image available</span></span>';
 const url=book=>book.cover?'/'+book.cover+(book.coverSha256?'?v='+book.coverSha256.slice(0,12):''):'';
 function markup(book,{defer=false}={}){
  if(!book.cover)return unavailable();
  const titlePage=book.coverKind==='title-page',label=titlePage?'Historical title page':'Source-edition cover';
  const image=`<img data-source-cover ${defer?'data-cover-src':'src'}="${esc(url(book))}" alt="${label} of ${esc(book.title)}" width="600" height="900" loading="lazy" decoding="async">`;
  const caption=titlePage?`<span class="cover-caption">Historical title page${book.coverYear?' · '+esc(book.coverYear):''}</span>`:'';
  return image+caption+(defer?`<noscript><img src="${esc(url(book))}" alt="${label} of ${esc(book.title)}" width="600" height="900" loading="lazy"></noscript>`:'');
 }
 return {markup,unavailable,url};
});
