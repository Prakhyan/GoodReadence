/* Read the EPUB package and spine locally. Only text enters the reader DOM. */
async function readArchive(file) {
  const MAX_FILE=100*1024*1024,MAX_ENTRIES=5000,MAX_XML=8*1024*1024,MAX_TOTAL_XML=32*1024*1024;
  if(file.size>MAX_FILE)throw Error('This document is larger than the 100 MB import limit.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  if(bytes.length<22)throw Error('Invalid EPUB archive.');
  const view = new DataView(bytes.buffer), decoder = new TextDecoder();
  const word = offset => {if(offset<0||offset+2>bytes.length)throw Error('Invalid EPUB archive.');return view.getUint16(offset,true)};
  const integer = offset => {if(offset<0||offset+4>bytes.length)throw Error('Invalid EPUB archive.');return view.getUint32(offset,true)};
  let end = bytes.length - 22;
  while(end >= Math.max(0,bytes.length-65557) && integer(end)!==0x06054b50) end--;
  if(end<0 || integer(end)!==0x06054b50) throw Error('Invalid EPUB archive.');
  const count=word(end+10),directorySize=integer(end+12),directoryStart=integer(end+16);
  if(word(end+4)!==0||word(end+6)!==0||word(end+8)!==count||count===0xffff||directorySize===0xffffffff||directoryStart===0xffffffff||count>MAX_ENTRIES||directoryStart+directorySize>end)throw Error('Unsupported or invalid EPUB directory.');
  const entries = new Map();
  let cursor = directoryStart;
  for(let i=0;i<count;i++){
    if(cursor+46>directoryStart+directorySize||integer(cursor)!==0x02014b50) throw Error('Invalid EPUB directory.');
    const nameLength=word(cursor+28),extraLength=word(cursor+30),commentLength=word(cursor+32),next=cursor+46+nameLength+extraLength+commentLength;
    if(next>directoryStart+directorySize)throw Error('Invalid EPUB directory.');
    const name=decoder.decode(bytes.subarray(cursor+46,cursor+46+nameLength));if(!name||name.length>1000||name.includes('\\')||name.startsWith('/')||name.split('/').includes('..')||entries.has(name))throw Error('Invalid or duplicate document entry.');entries.set(name,cursor);
    cursor=next;
  }
  if(cursor!==directoryStart+directorySize)throw Error('Invalid EPUB directory.');
  let totalXmlBytes=0;
  async function inflate(data,expected){
    const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),chunks=[];let size=0;
    try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_XML||size>expected){await reader.cancel();throw Error('EPUB text entry exceeds the safe size limit.')}chunks.push(value)}}finally{reader.releaseLock()}
    if(size!==expected)throw Error('Invalid EPUB text entry.');
    const joined=new Uint8Array(size);let offset=0;for(const chunk of chunks){joined.set(chunk,offset);offset+=chunk.byteLength}
    return joined;
  }
  async function xml(path){
    const entry=entries.get(path);
    if(entry===undefined) throw Error('Missing EPUB content.');
    const method=word(entry+10),compressed=integer(entry+20),uncompressed=integer(entry+24),header=integer(entry+42);
    if(uncompressed>MAX_XML||totalXmlBytes+uncompressed>MAX_TOTAL_XML)throw Error('EPUB text exceeds the safe size limit.');
    if(header+30>bytes.length||integer(header)!==0x04034b50)throw Error('Invalid EPUB text entry.');
    const start=header+30+word(header+26)+word(header+28),finish=start+compressed;
    if(start>bytes.length||finish>bytes.length)throw Error('Invalid EPUB text entry.');
    const data=bytes.subarray(start,finish);
    if(word(entry+8)&1 || ![0,8].includes(method)) throw Error('Unsupported or encrypted EPUB.');
    if(method===0&&compressed!==uncompressed)throw Error('Invalid EPUB text entry.');
    totalXmlBytes+=uncompressed;
    const decoded=method===0?data:await inflate(data,uncompressed);
    const content=decoder.decode(decoded).replace(/<!DOCTYPE[^>]*>/gi,'');if(/<!ENTITY|<!DOCTYPE/i.test(content))throw Error('Document entity declarations are unsupported.');
    const doc=new DOMParser().parseFromString(content,'application/xml');
    if(doc.querySelector('parsererror')) throw Error('Unreadable EPUB chapter.');
    return doc;
  }
  return {xml,entries};
}
async function readEpub(file){
  const {xml}=await readArchive(file);
  const container=await xml('META-INF/container.xml');
  const path=container.querySelector('rootfile').getAttribute('full-path'), pkg=await xml(path);
  const items=new Map([...pkg.querySelectorAll('manifest > item')].map(el=>[el.id,el.getAttribute('href')]));
  const chapters=[];
  for(const ref of pkg.querySelectorAll('spine > itemref')){
    const href=items.get(ref.getAttribute('idref'));
    if(!href) continue;
    const url=new URL(href,new URL(path,'file:///'));
    if(url.protocol!=='file:'||url.search)throw Error('Invalid EPUB chapter path.');
    const doc=await xml(decodeURIComponent(url.pathname.slice(1)));
    doc.querySelectorAll('script,style,nav,iframe,object,embed,form,link,meta').forEach(el=>el.remove());
    const body=doc.querySelector('body');
    if(!body) continue;
    const paragraphs=[],paragraphKinds=[];let text='',kind='p';
    const flush=()=>{const line=text.trim();if(line){paragraphs.push(line);paragraphKinds.push(kind)}text=''};
    function collect(node){
      if(node.nodeType===3){text+=node.nodeValue;return}
      if(node.nodeType!==1)return;
      const block=/^(p|h[1-6]|li|div|section|blockquote|pre|br|tr)$/i.test(node.localName);
      if(block)flush();const previous=kind;if(block)kind=/^(h[1-6]|li|blockquote|pre)$/i.test(node.localName)?node.localName.toLowerCase():'p';
      for(const child of node.childNodes)collect(child);
      if(block)flush();kind=previous;
    }
    collect(body);flush();
    if(paragraphs.length) chapters.push({title:([...body.querySelectorAll('h1,h2,h3')].find(h=>/^(chapter|book|part)\b/i.test(h.textContent.trim()))||body.querySelector('h1,h2,h3'))?.textContent.trim()||doc.querySelector('title')?.textContent.trim()||'Chapter '+(chapters.length+1),paragraphs,paragraphKinds});
  }
  if(!chapters.length) throw Error('This EPUB has no readable text chapters.');
  return {title:pkg.getElementsByTagNameNS('*','title')[0]?.textContent||file.name,author:pkg.getElementsByTagNameNS('*','creator')[0]?.textContent||'',chapters};
}
function showEpub(entry,publication){
 document.querySelector('#epReader').dataset.bookId=entry.id;
  entry.author||=publication.author||'';entry.chapterTitles||=publication.chapters.map(c=>c.title);
  const dialog=$('#epReader'),article=$('#epText'),scroll=$('#epScroll'),panel=$('#epPanel'),select=$('#epChapter');
  if(!$('#epStage')){
    dialog.classList.add('ep-reading-room');const stage=document.createElement('div');stage.id='epStage';scroll.before(stage);const paper=document.createElement('div');paper.id='epPaper';stage.append(paper);paper.append(scroll);
    const toolbar=document.createElement('nav');toolbar.id='epToolbar';toolbar.className='epControls';toolbar.setAttribute('aria-label','EPUB reading tools');
    const navigation=document.createElement('div');navigation.className='ep-navigation';const menu=document.createElement('button');menu.id='epMenu';menu.textContent='☰';menu.setAttribute('aria-label','Reading menu');navigation.append(menu);const context=document.createElement('div');context.className='ep-position-context';const position=document.createElement('span');position.id='epPosition';position.setAttribute('role','status');context.append(position);const contents=document.createElement('div');contents.className='ep-contents';contents.hidden=true;contents.append(select);panel.before(contents);
    navigation.append($('#epPrev'));const scrub=document.createElement('input');scrub.id='epScrub';scrub.type='range';scrub.min=0;scrub.step=1;scrub.setAttribute('aria-label','Go to EPUB page');navigation.append(scrub,$('#epNext'),context);const zoom=document.createElement('div');zoom.className='ep-zoom';zoom.innerHTML='<button id=epZoomOut aria-label="Decrease text size">−</button><span id=epZoomValue>100%</span><button id=epZoomIn aria-label="Increase text size">+</button>';navigation.append(zoom);for(const id of ['epBookmark','epMarks','epFull'])navigation.append($('#'+id));
    const tools=document.createElement('div');tools.id='epReadingTools';const deskLabel=document.createElement('label');deskLabel.append('Desk ');const desk=document.querySelector('#readingDesk').cloneNode(true);desk.id='epDesk';desk.setAttribute('aria-label','EPUB desk');deskLabel.append(desk);tools.append(deskLabel);
    const notes=document.createElement('button');notes.id='epNotes';notes.textContent='Notes';const lookup=document.createElement('button');lookup.id='epLookup';lookup.textContent='Look up';lookup.onclick=()=>$('#lookupButton').click();
    for(const id of ['epType','epHighlight'])tools.append($('#'+id));tools.append(notes);const speak=$('#epSpeak');if(speak){speak.textContent='Listen';tools.append(speak)}tools.append(lookup);const audio=$('#epAudio');audio.hidden=true;contents.append(audio);toolbar.append(navigation,tools);
    const toggle=document.createElement('button');toggle.id='epToolbarHandle';toggle.textContent='⌄';toggle.setAttribute('aria-label','Hide reading tools');stage.after(toggle);panel.after(toolbar);
    dialog.querySelectorAll('.epControls').forEach(container=>{if(container!==toolbar){for(const button of container.querySelectorAll('button'))button.hidden=true;container.hidden=true}});
    const icon=(id,label,paths)=>{const button=$('#'+id);button.setAttribute('aria-label',label);button.title=label;button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>'};
    const home=$('#epHome');home.hidden=true;panel.before(home);icon('epHome','Back to library','<path d="m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7"/>');icon('epBookmark','Bookmark this page','<path d="M6 3h12v18l-6-4-6 4Z"/>');icon('epMarks','Saved marks','<path d="M6 3h12v18l-6-4-6 4ZM9 7h6M9 10h6"/>');icon('epFull','Fullscreen','<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>');
    $('#epPrev').setAttribute('aria-label','Previous page');$('#epNext').setAttribute('aria-label','Next page');$('#epType').textContent='Aa';$('#epType').setAttribute('aria-label','Typography');$('#epHighlight').textContent='Mark up';$('#epAudio').textContent='Sound';
  }

  let marking;const marks=entry.marks||=[],style=entry.type||={};style.font||='Georgia';style.size||=18;const legacyNight=!style.paperChosen&&!style.theme&&['#222','#222222','#24211f','#242424'].includes((style.paper||'').toLowerCase());if(!style.paper||legacyNight){Object.assign(style,{paper:'#fbf8f2',ink:'#2b2722',theme:'ivory'})}style.ink||='#2b2722';
  let saveTimer;document.querySelector('#epReadingViewLabel')?.remove();const viewLabel=document.createElement('label');viewLabel.id='epReadingViewLabel';viewLabel.append('View ');const viewSelect=document.createElement('select');viewSelect.id='epReadingView';viewSelect.setAttribute('aria-label','EPUB reading view');for(const [value,label]of [['dual','Dual'],['single','Single'],['scroll','Scroll']])viewSelect.add(new Option(label,value));viewSelect.value=style.view||(innerWidth>700?'dual':'single');viewLabel.append(viewSelect);$('#epReadingTools').prepend(viewLabel);
  let chapter=Math.min(entry.last||0,publication.chapters.length-1),selection=null;const stage=$('#epStage'),toolbar=$('#epToolbar'),desk=$('#epDesk');desk.value=style.desk||$('#readingDesk').value||'default';stage.dataset.desk=desk.value;
  const saveEntry=()=>{if(entry.demo)return;entry.ts=Date.now();putB(entry)};
  const paintNav=()=>{const page=Math.round(scroll.scrollLeft/Math.max(1,stride()))+1,total=Math.max(1,Math.round(article.scrollWidth/Math.max(1,stride())));$('#epScrub').max=Math.max(0,total-1);$('#epScrub').value=page-1;$('#epZoomValue').textContent=Math.round(style.size/18*100)+'%';$('#epPosition').textContent=viewSelect.value==='scroll'?'Section '+(chapter+1)+' / '+publication.chapters.length:'Page '+page+' / '+total+' · Section '+(chapter+1);const bookmarked=marks.some(m=>m.i===undefined&&m.chapter===chapter&&Math.abs((m.offset||0)-scroll.scrollLeft)<3);$('#epBookmark').setAttribute('aria-pressed',String(bookmarked));$('#epBookmark svg').setAttribute('fill',bookmarked?'currentColor':'none');$('#epPrev').disabled=chapter===0&&scroll.scrollLeft<2;$('#epNext').disabled=chapter===publication.chapters.length-1&&(viewSelect.value==='scroll'||scroll.scrollLeft+scroll.clientWidth>=article.scrollWidth-3)};
  const stride=()=>scroll.clientWidth+(parseFloat(getComputedStyle(article).columnGap)||0);
  function captureAnchor(){const box=scroll.getBoundingClientRect(),padding=parseFloat(getComputedStyle(scroll).paddingTop)||0,x=box.left+8,y=box.top+padding+8;let node,offset;const caret=document.caretPositionFromPoint?.(x,y);if(caret){node=caret.offsetNode;offset=caret.offset}else{const range=document.caretRangeFromPoint?.(x,y);node=range?.startContainer;offset=range?.startOffset}const p=node?.parentElement?.closest('p[data-index]');if(p&&article.contains(p)){const prefix=document.createRange();prefix.selectNodeContents(p);prefix.setEnd(node,offset);entry.epAnchor={chapter,paragraph:+p.dataset.index,offset:prefix.toString().length}}}
  function restoreAnchor(){const anchor=entry.epAnchor;if(!anchor||anchor.chapter!==chapter||![anchor.chapter,anchor.paragraph,anchor.offset].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000))return;const p=article.querySelector('p[data-index="'+anchor.paragraph+'"]');if(!p)return;const walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);let node,left=anchor.offset;while(node=walker.nextNode()){if(left<=node.textContent.length){const range=document.createRange();range.setStart(node,Math.max(0,left));range.setEnd(node,Math.min(node.textContent.length,left+1));const r=range.getBoundingClientRect(),box=scroll.getBoundingClientRect();if(viewSelect.value==='scroll')scroll.scrollTop+=r.top-box.top-(parseFloat(getComputedStyle(scroll).paddingTop)||0);else scroll.scrollLeft=Math.max(0,Math.floor((scroll.scrollLeft+r.left-box.left)/stride())*stride());return}left-=node.textContent.length}}
  function padSpread(){article.querySelector('.ep-end-page')?.remove();if(viewSelect.value!=='dual')return;const gap=parseFloat(getComputedStyle(article).columnGap)||48,w=(article.clientWidth-gap)/2,count=Math.round((article.scrollWidth+gap)/(w+gap));if(count>2&&count%2){const spacer=document.createElement('span');spacer.className='ep-end-page';spacer.setAttribute('aria-hidden','true');spacer.style.cssText='position:absolute;top:0;left:'+((count+1)*(w+gap)-gap-1)+'px;width:1px;height:1px';article.append(spacer)}}
  const styleText=()=>{if(viewSelect.value==='dual'){const inset=(style.margin??6)/100,usable=Math.min(stage.clientWidth-parseFloat(getComputedStyle(stage).paddingLeft)-parseFloat(getComputedStyle(stage).paddingRight),(stage.clientHeight-parseFloat(getComputedStyle(stage).paddingTop)-parseFloat(getComputedStyle(stage).paddingBottom))*1.48),column=(usable*(1-inset*2)-(innerWidth>700?52:28))/2;if(column<(style.size||18)*6){viewSelect.value='single';style.view='single'}}const paged=viewSelect.value!=='scroll',columns=viewSelect.value==='dual'?2:1,page=Math.round(scroll.scrollLeft/Math.max(1,stride()));const surface=$('#epPaper'),margin=Math.max(3,Math.min(14,style.margin??6));const stageCSS=getComputedStyle(stage),available=stage.clientHeight-parseFloat(stageCSS.paddingTop)-parseFloat(stageCSS.paddingBottom);surface.style.setProperty('--ep-book-width',(available*.74*columns)+'px');dialog.style.setProperty('--ep-controls-height',(dialog.getBoundingClientRect().bottom-(toolbar.hidden?$('#epToolbarHandle'):toolbar).getBoundingClientRect().top+12)+'px');surface.style.fontFamily=style.fontId?'GRFont-'+style.fontId:style.font;surface.style.fontSize=style.size+'px';surface.style.setProperty('--ep-measure-max','calc(('+((style.measure||64)*columns)+'ch + '+(columns>1?52:0)+'px) / '+(1-2*margin/100)+')');dialog.dataset.epView=viewSelect.value;scroll.style.setProperty('--ep-paper',style.paper||'#fbf8f1');scroll.style.setProperty('--ep-text',style.ink||'#29252c');scroll.style.setProperty('--ep-padding',Math.max(3,Math.min(14,style.margin??6))+'%');$('#epPaper').style.setProperty('--ep-padding',Math.round($('#epPaper').clientWidth*Math.max(3,Math.min(14,style.margin??6))/100)+'px');$('#epPaper').style.setProperty('--ep-paper',style.paper||'#fbf8f1');scroll.classList.toggle('ep-paged',paged);article.style.fontFamily=style.fontId?'GRFont-'+style.fontId:style.font;article.style.fontSize=style.size+'px';article.style.lineHeight=String(style.lineHeight||1.65);article.style.maxWidth=paged?'none':(style.measure||64)+'ch';article.style.setProperty('--ep-columns',columns);scroll.style.setProperty('--ep-margin',(style.margin??6)+'vw');scroll.style.fontFamily=style.font;scroll.style.fontSize=style.size+'px';scroll.style.width=paged?'calc(100% - '+((style.margin??6)*2)+'vw)':'100%';scroll.style.maxWidth=paged?((style.measure||64)*columns+4)+'ch':'none';scroll.style.marginInline='auto';scroll.style.color=style.ink;const comfort={ivory:['#fbf8f2','#2b2722'],light:['#ffffff','#1c1c1e'],warm:['#fbf8f1','#3a2f1e'],midnight:['#1a1f2e','#ece6da'],oled:['#000000','#e7e4e9'],amber:['#241a10','#f3cf92']}[style.theme];$('#epPaper').style.setProperty('--ep-paper',comfort?.[0]||style.paper);dialog.style.setProperty('--ep-turn-paper',comfort?.[0]||style.paper);dialog.dataset.epTheme=style.theme||'';scroll.style.backgroundColor=comfort?.[0]||style.paper;scroll.style.color=comfort?.[1]||style.ink;requestAnimationFrame(()=>{padSpread();scroll.scrollLeft=page*stride();paintNav();marking?.paint()})};
  viewSelect.onchange=()=>{pendingStep=0;clearTurn();style.view=viewSelect.value;entry.epOffset=0;scroll.scrollLeft=0;styleText();requestAnimationFrame(restoreAnchor);saveEntry()};
  function render(position=0,restore=false){
    selection=null;select.value=chapter;article.replaceChildren();const highlights=new Map();for(const mark of marks)if(mark.chapter===chapter&&mark.i!==undefined&&mark.end>mark.start){if(!highlights.has(mark.i))highlights.set(mark.i,[]);highlights.get(mark.i).push(mark)}for(const list of highlights.values())list.sort((a,b)=>a.start-b.start);
    publication.chapters[chapter].paragraphs.forEach((line,i)=>{
      const p=document.createElement('p');p.dataset.index=i;p.dataset.kind=publication.chapters[chapter].paragraphKinds?.[i]||'p';
      let offset=0;
      for(const mark of highlights.get(i)||[]){
        const start=Math.max(mark.start,offset);if(mark.end<=start)continue;
        p.append(line.slice(offset,start));const colored=document.createElement('mark');colored.textContent=line.slice(start,mark.end);colored.dataset.markId=mark.id||'';colored.style.backgroundColor=(/^#[a-f0-9]{6}$/i.test(mark.colour||'')?mark.colour:'#ffe066')+'4d';p.append(colored);offset=mark.end;
      }
      p.append(line.slice(offset));article.append(p);
    });
    scroll.scrollTop=position;requestAnimationFrame(()=>{padSpread();scroll.scrollLeft=entry.epOffset||0;if(restore)restoreAnchor();paintNav();marking?.paint()});
  }
  function jump(index,position=0){pendingStep=0;clearTurn();window.stopReadingVoice?.();chapter=Math.max(0,Math.min(publication.chapters.length-1,index));entry.last=chapter;entry.scroll=position;entry.epOffset=0;delete entry.epAnchor;closePanel(false);render(position);saveEntry()}
  select.replaceChildren(...publication.chapters.map((c,i)=>new Option(c.title,i)));select.onchange=()=>jump(+select.value);
  let turnAnimation=null,turnFrame=0,pendingStep=0;
  const clearTurn=()=>{cancelAnimationFrame(turnFrame);const old=turnAnimation;turnAnimation=null;old?.remove();old?._finish?.();};
  const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  // Rasterise only visible words. Long chapters are never copied into turning DOM.
  function snapshot(){
    const surface=$('#epPaper'),bounds=surface.getBoundingClientRect(),paper={left:bounds.left+surface.clientLeft,top:bounds.top+surface.clientTop,width:surface.clientWidth,height:surface.clientHeight},box=scroll.getBoundingClientRect(),canvas=document.createElement('canvas'),scale=Math.min(devicePixelRatio||1,2),ctx=canvas.getContext('2d');
    canvas.width=Math.round(paper.width*scale);canvas.height=Math.round(paper.height*scale);canvas.dataset.logicalWidth=paper.width;ctx.scale(scale,scale);ctx.fillStyle=getComputedStyle(scroll).backgroundColor;ctx.fillRect(0,0,paper.width,paper.height);ctx.save();ctx.beginPath();ctx.rect(box.left-paper.left,box.top-paper.top,box.width,box.height);ctx.clip();
    const visible=r=>r.right>box.left+.2&&r.left<box.right-.2&&r.bottom>box.top&&r.top<box.bottom;
    for(const p of article.querySelectorAll('p')){
      if(![...p.getClientRects()].some(visible))continue;
      const walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);let node;
      while(node=walker.nextNode()){
        const css=getComputedStyle(node.parentElement),fontSize=parseFloat(css.fontSize),range=document.createRange();ctx.font=css.fontStyle+' '+css.fontWeight+' '+css.fontSize+' '+css.fontFamily;ctx.textBaseline='alphabetic';const metrics=ctx.measureText('Mg'),ascent=metrics.fontBoundingBoxAscent||fontSize*.85,descent=metrics.fontBoundingBoxDescent||fontSize*.2;
        for(const match of node.textContent.matchAll(/\S+/gu)){
          range.setStart(node,match.index);range.setEnd(node,match.index+match[0].length);const rects=[...range.getClientRects()];if(!rects.some(visible))continue;
          const draw=(text,r)=>{if(!visible(r))return;const x=r.left-paper.left,y=r.top-paper.top+(r.height-ascent-descent)/2+ascent;if(node.parentElement.closest('mark')){ctx.fillStyle=getComputedStyle(node.parentElement.closest('mark')).backgroundColor;ctx.fillRect(x,r.top-paper.top,r.width,r.height)}ctx.fillStyle=css.color;ctx.fillText(text,x,y)};
          if(rects.length===1)draw(match[0],rects[0]);else{let low=0,high=match[0].length;while(low<high){const mid=(low+high)>>1;range.setStart(node,match.index+mid);range.setEnd(node,match.index+mid+1);if(range.getBoundingClientRect().right<=box.left)low=mid+1;else high=mid}if(low>0&&/[\uDC00-\uDFFF]/.test(match[0][low]||''))low--;for(let i=low;i<match[0].length;){const text=String.fromCodePoint(match[0].codePointAt(i));range.setStart(node,match.index+i);range.setEnd(node,match.index+i+text.length);const rect=range.getBoundingClientRect();if(rect.left>=box.right)break;draw(text,rect);i+=text.length}}
        }
      }
    }
    ctx.restore();marking?.snapshot(ctx);return canvas;
  }
  function animateTurn(direction,before,after){
    return new Promise(resolve=>{
      const paper=$('#epPaper'),dual=viewSelect.value==='dual',box={width:paper.clientWidth,height:paper.clientHeight},width=box.width/(dual?2:1),height=box.height,count=matchMedia('(pointer:coarse)').matches?6:8,slice=width/count,scale=before.width/box.width;
      const viewport=document.createElement('div');viewport.className='ep-turn-viewport';viewport.dataset.folded=String(!dual);viewport.setAttribute('aria-hidden','true');viewport.inert=true;
      const leaf=document.createElement('div');leaf.className='ep-turn-leaf';leaf.style.cssText='left:'+(dual?width:0)+'px;width:'+width+'px;height:'+height+'px;';const front=direction>0?before:after,back=direction>0?after:before;
      if(dual){const still=document.createElement('canvas');still.className='ep-turn-still';still.width=Math.round(width*scale);still.height=before.height;const side=direction>0?0:width;still.style.cssText='left:'+side+'px;width:'+width+'px;height:'+height+'px;';still.getContext('2d').drawImage(before,Math.round(side*scale),0,still.width,still.height,0,0,still.width,still.height);viewport.append(still)}else if(direction<0){const still=document.createElement('canvas');still.className='ep-turn-still';still.width=before.width;still.height=before.height;still.style.cssText='left:0;width:'+width+'px;height:'+height+'px;';still.getContext('2d').drawImage(before,0,0);viewport.append(still)}
      const cast=document.createElement('div');cast.className='ep-turn-cast';cast.style.cssText='left:'+(dual?width:0)+'px;width:'+width+'px;height:'+height+'px;';viewport.append(cast,leaf);
      const hinges=[];let parent=leaf;
      for(let i=0;i<count;i++){
        const hinge=document.createElement('div');hinge.className='ep-curl-segment';hinge.style.cssText='left:'+(i?slice:0)+'px;width:'+(slice+.7)+'px;';
        for(const [faceIndex,source]of [front,back].entries()){
          const face=document.createElement('div');face.className='ep-curl-face'+(faceIndex?' ep-curl-back':'');const image=document.createElement('canvas'),index=faceIndex?count-i-1:i,sourceX=(faceIndex?0:dual?width:0)+index*slice;image.width=Math.ceil((slice+.7)*scale);image.height=source.height;image.style.cssText='width:'+(slice+.7)+'px;height:'+height+'px;';image.getContext('2d').drawImage(source,sourceX*scale,0,image.width,image.height,0,0,image.width,image.height);face.append(image);hinge.append(face);
        }parent.append(hinge);parent=hinge;hinges.push(hinge);
      }
      paper.append(viewport);turnAnimation=viewport;turnAnimation._finish=resolve;let start;const duration=GRPageTurn.duration(matchMedia('(pointer:coarse)').matches?460:620);
      function frame(now){if(!dialog.open){clearTurn();return}start??=now;const t=Math.min(1,(now-start)/duration),e=t*t*t*(t*(t*6-15)+10),progress=direction>0?e:1-e,lift=Math.sin(Math.PI*progress);let previous=0,x=0,z=0,min=0,max=0;
        const angleAt=position=>-180*progress+38*lift*(2*position-1),shadeAt=position=>.2*lift*(1-Math.abs(Math.cos(angleAt(position)*Math.PI/180)));
        hinges.forEach((hinge,i)=>{const angle=angleAt((i+.5)/count),r=angle*Math.PI/180;hinge.style.transform='rotateY('+(angle-previous)+'deg)';previous=angle;hinge.style.setProperty('--ep-shade-start',shadeAt(i/count));hinge.style.setProperty('--ep-shade-end',shadeAt((i+1)/count));x+=slice*Math.cos(r);z-=slice*Math.sin(r);const projection=Math.max(-width,Math.min(width,x-z*.2));min=Math.min(min,projection);max=Math.max(max,projection)});
        if(!dual)paper.style.setProperty('--ep-fold-lift',(Math.sin(Math.PI*progress)*4)+'px');
        cast.style.transform='translateX('+min+'px) scaleX('+Math.max(.01,(max-min)/width)+')';cast.style.opacity=String(.1*lift);
        if(t<1)turnFrame=requestAnimationFrame(frame);else{paper.style.setProperty('--ep-fold-lift','0px');clearTurn()}
      }turnFrame=requestAnimationFrame(frame);
    });
  }
  let turnBusy=false;
  async function step(direction){
    window.stopReadingVoice?.();if(turnBusy){pendingStep=Math.max(-2,Math.min(2,pendingStep+direction));return}
    const within=viewSelect.value!=='scroll'&&(direction>0?scroll.scrollLeft+scroll.clientWidth<article.scrollWidth-3:scroll.scrollLeft>2);
    if(!within&&!(direction>0?chapter<publication.chapters.length-1:chapter>0))return;
    turnBusy=true;dialog.dataset.turning='true';
    try{
      const moving=viewSelect.value!=='scroll'&&!matchMedia('(prefers-reduced-motion: reduce)').matches,before=moving?snapshot():null;
      snd();if(within){scroll.scrollLeft=Math.max(0,scroll.scrollLeft+direction*stride());entry.epOffset=scroll.scrollLeft}else{jump(chapter+direction);await nextFrame();if(direction<0&&viewSelect.value!=='scroll'){scroll.scrollLeft=article.scrollWidth;entry.epOffset=scroll.scrollLeft}}
      captureAnchor();saveEntry();paintNav();if(direction>0&&!entry.demo)addPages(viewSelect.value==='dual'?2:1);
      if(moving)await animateTurn(direction,before,snapshot());
    }finally{turnBusy=false;dialog.dataset.turning='false';if(pendingStep&&dialog.open){const next=Math.sign(pendingStep);pendingStep-=next;step(next)}}
  }
  dialog.addEventListener('close',()=>{pendingStep=0;clearTurn()},{once:true});
  $('#epScrub').oninput=()=>{pendingStep=0;clearTurn();scroll.scrollLeft=+$('#epScrub').value*stride();captureAnchor();paintNav();saveEntry()};
  for(const [id,delta]of [['epZoomOut',-1],['epZoomIn',1]])GRHoldStep($('#'+id),()=>{captureAnchor();const percent=Math.max(67,Math.min(267,Math.round((style.size||18)/18*100)+delta));style.size=Math.max(12,Math.min(48,18*percent/100));styleText();requestAnimationFrame(restoreAnchor);clearTimeout(saveTimer);saveTimer=setTimeout(saveEntry,300)});dialog.addEventListener('close',()=>{for(const id of ['epZoomOut','epZoomIn'])$('#'+id)._holdStop?.()},{once:true});
  $('#epPrev').onclick=()=>step(-1);$('#epNext').onclick=()=>step(1);
  let panelTrigger=null,borrowedStats=null,searchTimer,pagePreviews;
  function returnStats(){if(borrowedStats){const {node,placeholder,css,hidden}=borrowedStats;node.hidden=hidden;node.style.cssText=css;placeholder.replaceWith(node);borrowedStats=null}}
  function closePanel(focus=true){pagePreviews?.disconnect();clearTimeout(searchTimer);returnStats();panel.hidden=true;dialog.querySelectorAll('[aria-controls="epPanel"]').forEach(button=>button.setAttribute('aria-expanded','false'));if(focus&&panelTrigger?.isConnected)panelTrigger.focus()}
  function panelHeader(title=panel.dataset.title||'Reading tools'){
    panel.dataset.title=title;let header=panel.querySelector(':scope > .ep-panel-header');if(!header){header=document.createElement('header');header.className='ep-panel-header';const h=document.createElement('h2');h.id='epPanelTitle';const close=document.createElement('button');close.className='ep-panel-close';close.textContent='×';close.setAttribute('aria-label','Close reading panel');close.onclick=()=>closePanel();header.append(h,close)}header.querySelector('h2').textContent=title;if(panel.firstElementChild!==header)panel.prepend(header);panel.setAttribute('role','region');panel.setAttribute('aria-labelledby','epPanelTitle');
  }
  function showPanel(title='Reading tools'){marking?.finish();pagePreviews?.disconnect();panel.classList.remove('ep-menu-panel');pendingStep=0;clearTurn();captureAnchor();returnStats();clearTimeout(searchTimer);panelTrigger=document.activeElement;dialog.querySelectorAll('[aria-controls="epPanel"]').forEach(button=>button.setAttribute('aria-expanded',String(button===panelTrigger)));panel.hidden=false;panel.replaceChildren();panelHeader(title)}
  for(const id of ['epMenu','epType','epNotes','epMarks','epSpeak']){const button=$('#'+id);if(button){button.setAttribute('aria-controls','epPanel');button.setAttribute('aria-expanded','false')}}
  desk.onchange=()=>{style.desk=desk.value;stage.dataset.desk=desk.value;saveEntry()};
  $('#epToolbarHandle').onclick=()=>{captureAnchor();toolbar.hidden=!toolbar.hidden;$('#epToolbarHandle').textContent=toolbar.hidden?'⌃':'⌄';$('#epToolbarHandle').setAttribute('aria-label',toolbar.hidden?'Show reading tools':'Hide reading tools');$('#epToolbarHandle').setAttribute('aria-expanded',String(!toolbar.hidden));requestAnimationFrame(()=>{styleText();restoreAnchor()})};
  $('#epNotes').onclick=()=>{showPanel('Margin notes');const heading=document.createElement('h3');heading.textContent='Margin notes';const input=document.createElement('textarea');input.setAttribute('aria-label','Your EPUB note');input.placeholder='A thought to return to…';input.value=entry.notes?.[chapter]||'';const save=document.createElement('button');save.textContent='Save note';save.onclick=()=>{entry.noteDates||={};entry.noteDates[chapter]=Date.now();entry.notes||={};if(input.value.trim())entry.notes[chapter]=input.value.trim();else delete entry.notes[chapter];saveEntry();closePanel(false);toast('Note saved')};const remove=document.createElement('button'),exportButton=document.createElement('button'),actions=document.createElement('div');actions.className='ep-note-actions';remove.textContent='Delete note';remove.onclick=()=>{delete entry.notes?.[chapter];entry.noteDates||={};entry.noteDates[chapter]=Date.now();saveEntry();input.value='';toast('Note deleted')};exportButton.textContent='Export notes';exportButton.onclick=()=>GRPortability.exportFor(entry.id);actions.append(save,remove,exportButton);panel.append(heading,input,actions)};

  $('#epType').onclick=()=>{
    showPanel('Typography');
    const typeControls=document.createElement('div');typeControls.className='ep-type-controls';panel.append(typeControls);
    for(const [label,key,options] of [['Font','font',['Georgia','Palatino Linotype','Times New Roman','Arial','Verdana']],['Size','size',[16,18,21,24,28,32,38]],['Line spacing','lineHeight',[1.4,1.6,1.65,1.8,2,2.2]],['Side margins','margin',[3,6,10,14]],['Line width','measure',[45,55,64,75,85]]]){
      const wrapper=document.createElement('label'),control=document.createElement('select');wrapper.append(label+' ',control);typeControls.append(wrapper);
      options.forEach(v=>control.add(new Option(key==='margin'?v+'%':key==='measure'?v+' characters':v,v)));control.value=style[key]??({lineHeight:1.65,margin:6,measure:64}[key]);if(control.value===''&&style[key]!==undefined){control.add(new Option(String(style[key]),style[key]));control.value=style[key]}control.onchange=()=>{captureAnchor();style[key]=key==='font'?control.value:Number(control.value);styleText();requestAnimationFrame(restoreAnchor);saveEntry()};
    }
    for(const [label,key] of [['Text','ink'],['Paper','paper']]){
      const wrapper=document.createElement('label'),input=document.createElement('input');input.type='color';input.value=style[key];wrapper.append(label+' ',input);panel.append(wrapper);
      input.oninput=()=>{style.theme='';style.paperChosen=true;style[key]=input.value;styleText()};input.onchange=saveEntry;
    }
  };
  const papers={ivory:['#fbf8f2','#2b2722'],light:['#ffffff','#1c1c1e'],warm:['#fbf8f1','#3a2f1e'],midnight:['#1a1f2e','#ece6da'],oled:['#000000','#e7e4e9'],amber:['#241a10','#f3cf92']};
  function choosePaper(value){captureAnchor();style.theme=value;style.paperChosen=true;if(papers[value])[style.paper,style.ink]=papers[value];styleText();requestAnimationFrame(restoreAnchor);saveEntry()}
  const nativeType=$('#epType').onclick;$('#epType').onclick=()=>{nativeType();const label=document.createElement('label'),choice=document.createElement('select');choice.setAttribute('aria-label','Reading theme');label.append('Reading theme ',choice);for(const [id,name] of [['','Custom / original'],['ivory','Ivory'],['light','Light'],['warm','Warm'],['midnight','Midnight'],['oled','OLED Black'],['amber','Warm Amber']])choice.add(new Option(name,id));choice.value=style.theme||'';choice.onchange=()=>choosePaper(choice.value);panel.prepend(label);window.GRFonts?.controls(panel,style,async()=>{captureAnchor();styleText();requestAnimationFrame(restoreAnchor);saveEntry()})};
  window.GREpubRefresh=()=>render(scroll.scrollTop);window.GREpubNavigate=row=>{jump(row.page,row.position||0);if(row.anchor){entry.epAnchor=row.anchor;requestAnimationFrame(restoreAnchor)}if(row.paragraph!==undefined)requestAnimationFrame(()=>article.querySelector('p[data-index="'+row.paragraph+'"]')?.scrollIntoView({block:'center',inline:'center'}))};
  if(style.fontId)window.GRFonts?.load(style.fontId).then(()=>{styleText();requestAnimationFrame(restoreAnchor)}).catch(()=>{style.fontId='';styleText();toast('Custom font unavailable. Built-in typography restored.')});
  $('#epAudio').onclick=()=>{showPanel('Sound');const label=document.createElement('label'),volume=$('#pageVolume').cloneNode();volume.removeAttribute('id');volume.style.accentColor='#8764a6';volume.value=pageVolume;volume.oninput=()=>{pageVolume=+volume.value;$('#pageVolume').value=pageVolume;savePreferences()};volume.onchange=()=>snd();label.append('Page-turn volume ',volume);panel.append(label);for(const [label,names,current,choose] of [['Page turn',SN.map(item=>item.n),sn,i=>{sn=i;snd();savePreferences()}],['Ambience',AMB,am,i=>{am=i;$('#am').value=i;amb()}]]){
    const wrapper=document.createElement('label'),control=document.createElement('select');if(label==='Ambience')control.id='epAmbienceControl';wrapper.append(label+' ',control);panel.append(wrapper);names.forEach((name,i)=>control.add(new Option(name,i)));control.value=current;control.onchange=()=>choose(+control.value);
  }
    const ambienceVolume=document.createElement('label'),slider=document.createElement('input');slider.type='range';slider.min=0;slider.max=1;slider.step=.05;slider.value=av;slider.oninput=()=>{av=+slider.value;$('#av').value=av;ambientVolume();savePreferences()};ambienceVolume.append('Ambience volume ',slider);panel.append(ambienceVolume);
    const status=document.createElement('p');status.dataset.ambStatus='';status.setAttribute('role','status');status.textContent=ambMessage;panel.append(status);
    const credits=document.createElement('a');credits.href='ambience/CREDITS.html';credits.target='_blank';credits.rel='noopener';credits.textContent='Sound sources & credits';panel.append(credits);window.GREpubSoundState?.();
  };
  function navigate(ch,paragraph=0,offset=0){jump(ch);entry.epAnchor={chapter:ch,paragraph,offset};requestAnimationFrame(()=>{restoreAnchor();captureAnchor();saveEntry()})}
  function showContents(){
    showPanel('Index');const list=document.createElement('ol');list.className='ep-index-list';publication.chapters.forEach((item,i)=>{const li=document.createElement('li'),button=document.createElement('button'),number=document.createElement('span'),title=document.createElement('span');number.className='ep-index-number';number.textContent=String(i+1).padStart(2,'0');title.textContent=item.title;button.append(number,title);button.setAttribute('aria-label',item.title);if(i===chapter)button.setAttribute('aria-current','location');button.onclick=()=>navigate(i);li.append(button);list.append(li)});panel.append(list);
  }
  function showSearch(){
    showPanel('Search');const label=document.createElement('label'),input=document.createElement('input'),status=document.createElement('p'),results=document.createElement('div');input.type='search';input.placeholder='A word or passage';input.setAttribute('aria-label','Search this book');label.append('Search this book',input);status.className='ep-panel-note';status.setAttribute('role','status');status.textContent='Search the text of this book.';results.className='ep-search-results';panel.append(label,status,results);input.oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(panel.hidden||!input.isConnected)return;results.replaceChildren();const query=input.value.trim().toLocaleLowerCase();if(query.length<2){status.textContent='Enter at least two characters.';return}let count=0;for(let c=0;c<publication.chapters.length&&count<80;c++){const section=publication.chapters[c];for(let i=0;i<section.paragraphs.length&&count<80;i++){const text=section.paragraphs[i],offset=text.toLocaleLowerCase().indexOf(query);if(offset<0)continue;count++;const button=document.createElement('button'),heading=document.createElement('strong'),snippet=document.createElement('span');heading.textContent=section.title;snippet.textContent=(offset>45?'…':'')+text.slice(Math.max(0,offset-45),offset+query.length+90)+(offset+query.length+90<text.length?'…':'');button.append(heading,snippet);button.onclick=()=>navigate(c,i,offset);results.append(button)}}status.textContent=count===80?'Showing the first 80 matches.':count?count+' '+(count===1?'passage':'passages')+' found.':'No matching passages.'},140)};requestAnimationFrame(()=>input.focus());
  }
  function showPages(start){
    showPanel('Pages');const current=Math.round(scroll.scrollLeft/stride()),total=Math.max(1,Math.round(article.scrollWidth/stride()));start??=Math.floor(current/36)*36;const note=document.createElement('p');note.className='ep-panel-note';note.textContent=publication.chapters[chapter].title+' · '+total+' '+(total===1?'page':'pages');const grid=document.createElement('div');grid.className='ep-pages-grid';for(let i=start;i<Math.min(total,start+36);i++){const button=document.createElement('button'),folio=document.createElement('strong'),label=document.createElement('span');folio.textContent=String(i+1);label.textContent='Page';const preview=document.createElement('canvas');preview.width=144;preview.height=198;preview.className='ep-page-preview';preview.setAttribute('aria-hidden','true');button.append(preview,folio,label);button.dataset.previewPage=i;button.setAttribute('aria-label','Page '+(i+1));if(i===current)button.setAttribute('aria-current','page');button.onclick=()=>{closePanel(false);scroll.scrollLeft=i*stride();entry.epOffset=scroll.scrollLeft;captureAnchor();saveEntry();paintNav()};grid.append(button)}panel.append(note,grid);pagePreviews=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){pagePreviews.unobserve(entry.target);setTimeout(()=>{const button=entry.target;if(panel.hidden||!button.isConnected)return;const offset=scroll.scrollLeft;try{scroll.scrollLeft=+button.dataset.previewPage*stride();const source=snapshot(),canvas=button.querySelector('canvas');canvas.height=Math.round(canvas.width*source.height/source.width);canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);canvas.dataset.ready='true'}finally{scroll.scrollLeft=offset}},0)}},{root:panel,rootMargin:'120px'});grid.querySelectorAll('button').forEach(b=>pagePreviews.observe(b));for(const [label,page]of [['Previous pages',start-36],['More pages',start+36]])if(page>=0&&page<total){const button=document.createElement('button');button.textContent=label;button.onclick=()=>showPages(page);panel.append(button)}
  }
  function showStats(){
    showPanel('Stats');const node=$('#t-ss'),placeholder=document.createComment('EPUB stats placeholder');node.before(placeholder);borrowedStats={node,placeholder,css:node.style.cssText,hidden:node.hidden};node.hidden=false;node.style.display='block';panel.append(node);const previous=sec;sec='ss';ssTab();sec=previous;
  }
  function showSettings(){
    $('#epAudio').onclick();panelHeader('Settings');const appearance=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent='Book';appearance.className='ep-book-settings';appearance.append(legend);const paperLabel=document.createElement('label'),choice=document.createElement('select');choice.setAttribute('aria-label','Reading theme');paperLabel.append('Paper ',choice);for(const [id,name]of [['ivory','Ivory'],['light','White'],['warm','Warm'],['midnight','Midnight'],['oled','OLED Black'],['amber','Warm Amber']])choice.add(new Option(name,id));choice.value=style.theme||'ivory';choice.onchange=()=>choosePaper(choice.value);appearance.append(paperLabel);const speed=document.createElement('label');speed.append('Page-turn speed ',GRPageTurn.control());appearance.append(speed);
    const coverLabel=document.createElement('label'),cover=$('#bookCoverColour').cloneNode(true);cover.removeAttribute('id');cover.setAttribute('aria-label','EPUB book cover colour');cover.value=$('#bookCoverColour').value;cover.onchange=()=>{const original=$('#bookCoverColour');original.value=cover.value;original.dispatchEvent(new Event('change'))};coverLabel.append('Cover ',cover);appearance.append(coverLabel);
    const brightnessLabel=document.createElement('label'),brightness=document.createElement('span'),down=document.createElement('button'),value=document.createElement('output'),up=document.createElement('button');brightness.className='ep-brightness';down.textContent='−';down.setAttribute('aria-label','Decrease EPUB brightness');up.textContent='+';up.setAttribute('aria-label','Increase EPUB brightness');const paint=()=>{const level=style.brightness||100;value.textContent=level+'%';down.disabled=level<=30;up.disabled=level>=160;$('#epPaper').style.filter='brightness('+level+'%)'};for(const [button,delta]of [[down,-10],[up,10]]){button.type='button';button.onclick=()=>{style.brightness=Math.max(30,Math.min(160,(style.brightness||100)+delta));paint();saveEntry()}}brightness.append(down,value,up);brightnessLabel.append('Brightness ',brightness);appearance.append(brightnessLabel);paint();panel.querySelector('.ep-panel-header').after(appearance);const fonts=document.createElement('button');fonts.className='ep-typography-link';fonts.textContent='Typography';fonts.onclick=()=>$('#epType').click();appearance.append(fonts);const appSettings=document.createElement('button');appSettings.textContent='App settings';appSettings.className='ep-typography-link';appSettings.onclick=()=>{closePanel(false);$('#readerAppSettings').click()};appearance.append(appSettings);
    window.GRMobileReader?.epubSettings(appearance);
    const soundLegend=document.createElement('p');soundLegend.className='ep-settings-label';soundLegend.textContent='Sound';appearance.after(soundLegend);
  }
  $('#epMenu').onclick=()=>{
    showPanel('Reading tools');panel.classList.add('ep-menu-panel');const actions=document.createElement('div');actions.className='ep-menu-actions';for(const [label,action]of [['← Back to book',()=>closePanel()],['⌂ Library',()=>dialog.close()]]){const button=document.createElement('button');button.textContent=label;button.setAttribute('aria-label',label.includes('Library')?'Library':'Back to book');button.onclick=action;actions.append(button)}const grid=document.createElement('div');grid.className='ep-menu-grid';for(const [label,action]of [['Index',showContents],['Search',showSearch],['Pages',()=>showPages()],['Marks',()=>$('#epMarks').click()],['Stats',showStats],['Settings',showSettings]]){const button=document.createElement('button');button.textContent=label;button.onclick=action;grid.append(button)}panel.append(actions,grid);
  };
  const narration=$('#epSpeak');if(narration){narration._epNarration||=narration.onclick;narration.onclick=(...args)=>{showPanel('Read aloud');return narration._epNarration?.(...args)}}
  let pointer=null,dismissedOnDown=false;
  const outside=event=>{dismissedOnDown=false;if(!panel.hidden&&!panel.contains(event.target)){dismissedOnDown=true;closePanel(false)}};
  dialog.addEventListener('pointerdown',outside,{capture:true});
  const paper=$('#epPaper');paper.style.filter='brightness('+(style.brightness||100)+'%)';
  const down=event=>{pointer={x:event.clientX,y:event.clientY,time:performance.now(),type:event.pointerType,dismissed:dismissedOnDown};dismissedOnDown=false};
  const up=event=>{const from=pointer;pointer=null;if(!from||marking?.active||from.dismissed||event.button>0||viewSelect.value==='scroll'||!panel.hidden||event.target.closest('button,a,input,select,textarea')||getSelection()?.toString().trim())return;const dx=event.clientX-from.x,dy=event.clientY-from.y;if(performance.now()-from.time>800||Math.abs(dy)>24)return;if(Math.abs(dx)>40&&from.type==='touch')step(dx<0?1:-1);else if(Math.abs(dx)<8&&Math.abs(dy)<8){const rect=paper.getBoundingClientRect();step(event.clientX-rect.left<rect.width*(viewSelect.value==='dual'?.5:.35)?-1:1)}};
  paper.addEventListener('pointerdown',down);paper.addEventListener('pointerup',up);const cancelPointer=()=>{pointer=null};paper.addEventListener('pointercancel',cancelPointer);
  dialog.addEventListener('close',()=>{returnStats();clearTimeout(searchTimer);dialog.removeEventListener('pointerdown',outside,true);paper.removeEventListener('pointerdown',down);paper.removeEventListener('pointerup',up);paper.removeEventListener('pointercancel',cancelPointer)},{once:true});
  function selected(){
    const sel=getSelection();if(!sel.rangeCount||sel.isCollapsed)return;
    const range=sel.getRangeAt(0),pieces=[];
    for(const p of article.children){
      if(!range.intersectsNode(p))continue;
      const offset=(node,index)=>{const prefix=document.createRange();prefix.selectNodeContents(p);prefix.setEnd(node,index);return prefix.toString().length};
      const start=p.contains(range.startContainer)?offset(range.startContainer,range.startOffset):0;
      const end=p.contains(range.endContainer)?offset(range.endContainer,range.endOffset):p.textContent.length;
      if(end>start)pieces.push({chapter,i:+p.dataset.index,start,end,label:p.textContent.slice(start,end)});
    }
    if(pieces.length)selection=pieces;
  }
  document.addEventListener('selectionchange',selected);
  marking=GRMarking.epub({entry,article,scroll,paper,dialog,toolbar,marks,getChapter:()=>chapter,save:saveEntry,render:()=>render(scroll.scrollTop),selection:()=>selection,closePanels:()=>closePanel(false)});$('#epHighlight').onclick=marking.open;
  $('#epBookmark').onclick=()=>{captureAnchor();const existing=marks.findIndex(m=>m.i===undefined&&m.chapter===chapter&&Math.abs((m.offset||0)-scroll.scrollLeft)<3);if(existing>=0)marks.splice(existing,1);else marks.push({id:crypto.randomUUID(),createdAt:Date.now(),chapter,position:scroll.scrollTop,offset:scroll.scrollLeft,anchor:entry.epAnchor?structuredClone(entry.epAnchor):undefined,label:publication.chapters[chapter].title});saveEntry();paintNav();toast(existing>=0?'Bookmark removed':'Bookmark saved')};
  $('#epMarks').onclick=()=>{showPanel('Marks');if(!marks.length)panel.append(document.createTextNode('Your bookmarks and highlighted passages will appear here.'));
    for(const m of marks){const button=document.createElement('button');button.textContent=(m.kind==='drawing'?'Drawing':m.i===undefined?'Bookmark':'Highlight')+' · '+(m.chapter+1)+' · '+m.label;button.onclick=()=>{jump(m.chapter,m.position||0);if(m.i!==undefined)article.children[m.i]?.scrollIntoView({block:'center',inline:'center'});else{entry.epOffset=m.offset||0;entry.epAnchor=m.anchor;requestAnimationFrame(()=>{scroll.scrollLeft=entry.epOffset;restoreAnchor()})}};const remove=document.createElement('button');remove.textContent='Remove';remove.setAttribute('aria-label','Remove '+(m.kind==='drawing'?'drawing':m.i===undefined?'bookmark':'highlight'));remove.onclick=()=>{const index=marks.indexOf(m);if(index>=0)marks.splice(index,1);render(scroll.scrollTop);saveEntry();$('#epMarks').click()};const row=document.createElement('div');row.className='ep-mark-row';row.append(button,remove);panel.append(row)}
  };
  $('#epFull').hidden=!document.fullscreenEnabled;$('#epFull').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
  $('#epHome').onclick=()=>dialog.close();dialog.onclose=()=>{document.removeEventListener('selectionchange',selected);saveEntry();resetAmbience();shelf()};
  scroll.onscroll=()=>{if(dialog.open){if(!entry.fin&&chapter===publication.chapters.length-1&&(viewSelect.value==='scroll'?scroll.scrollTop+scroll.clientHeight>=scroll.scrollHeight-4:scroll.scrollLeft+scroll.clientWidth>=article.scrollWidth-4))entry.fin=Date.now();entry.scroll=scroll.scrollTop;entry.epOffset=scroll.scrollLeft;paintNav();clearTimeout(saveTimer);saveTimer=setTimeout(()=>{captureAnchor();saveEntry()},700)}};
  window.addEventListener('pagehide',saveEntry);dialog.addEventListener('close',()=>window.removeEventListener('pagehide',saveEntry),{once:true});
  window.GREpubMobileSettings=showSettings;window.GRMobileReader?.epub(showSettings);
  dialog.addEventListener('close',()=>{clearTimeout(saveTimer);saveEntry();window.stopReadingVoice?.()},{once:true});panel.hidden=true;toolbar.hidden=false;$('#epToolbarHandle').textContent='⌄';$('#epToolbarHandle').setAttribute('aria-expanded','true');$('#epToolbarHandle').setAttribute('aria-label','Hide reading tools');dialog.showModal();styleText();render(entry.scroll||0,true);
  const panelControls=new MutationObserver(()=>{if(!panel.hidden)panelHeader()});panelControls.observe(panel,{childList:true});dialog.addEventListener('close',()=>panelControls.disconnect(),{once:true});
  const resize=new ResizeObserver(()=>requestAnimationFrame(()=>{if(dialog.open){pendingStep=0;clearTurn();styleText();restoreAnchor()}}));resize.observe(stage);dialog.addEventListener('close',()=>resize.disconnect(),{once:true});
  const keyboard=event=>{if(event.key==='Escape'&&!panel.hidden){event.preventDefault();event.stopPropagation();closePanel();return}if(!dialog.open||panel.contains(event.target)||event.target.closest('input,textarea,select'))return;if(event.key==='ArrowRight'){event.preventDefault();step(1)}if(event.key==='ArrowLeft'){event.preventDefault();step(-1)}};dialog.addEventListener('keydown',keyboard);dialog.addEventListener('close',()=>dialog.removeEventListener('keydown',keyboard),{once:true});

}
window.GREpubSoundState=()=>{const control=document.querySelector('#epAmbienceControl');if(!control)return;for(const option of control.options)option.disabled=+option.value>0&&!navigator.onLine&&!window.GROffline?.soundSaved(AMBIENCE_TRACKS[+option.value-1]?.file);if(!navigator.onLine&&+control.value>0&&control.selectedOptions[0].disabled)control.value='0';const status=control.closest('#epPanel').querySelector('[data-amb-status]');if(!navigator.onLine&&status)status.textContent='You’re offline. Only downloaded sounds are available. Open Settings online to download a sound.'};
