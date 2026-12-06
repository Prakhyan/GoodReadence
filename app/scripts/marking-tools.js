/* The palettes share their colours and dismissal behaviour. EPUB marks follow text,
   rather than screen coordinates, so typography changes do not detach them. */
(() => {
 'use strict';
 const colours=[['Yellow','#ffe066'],['Mint','#8fdaa7'],['Blue','#83c9f4'],['Rose','#f6a3c1']],SVG='http://www.w3.org/2000/svg';
 const fades=new WeakMap();
 function reveal(panel){fades.get(panel)?.cancel();fades.delete(panel);panel.inert=false;panel.hidden=false}
 function tuck(panel,toggle){
  fades.get(panel)?.cancel();toggle?.setAttribute('aria-expanded','false');if(panel.contains(document.activeElement))toggle?.focus({preventScroll:true});panel.inert=true;
  if(matchMedia('(prefers-reduced-motion:reduce)').matches){panel.hidden=true;return}
  const fade=panel.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:'0 22px'}],{duration:150,easing:'cubic-bezier(.2,.7,.3,1)'});fades.set(panel,fade);
  fade.onfinish=()=>{if(fades.get(panel)!==fade)return;panel.hidden=true;fade.cancel();fades.delete(panel)};
 }
 function epub({entry,article,scroll,paper,dialog,toolbar,marks,getChapter,save,render,selection,closePanels}){
  const toggle=document.querySelector('#epHighlight'),palette=document.createElement('section');palette.id='epAnnotationPanel';palette.className='marking-palette';palette.setAttribute('aria-label','Highlight and draw');palette.hidden=true;
  palette.innerHTML='<header><strong>Mark your page</strong><button type="button" aria-label="Finish marking">Done</button></header><div class="marking-modes" role="group" aria-label="Marking tool"></div><div class="marking-colours" role="group" aria-label="Highlight colour"></div><div class="marking-brush"><label>Size <input type="range" min="2" max="40" value="14" aria-label="Drawing size"></label><button type="button">Undo</button></div>';
  toolbar.append(palette);toggle.setAttribute('aria-controls',palette.id);toggle.setAttribute('aria-expanded','false');
  const layer=document.createElementNS(SVG,'svg');layer.classList.add('ep-mark-layer');layer.setAttribute('aria-hidden','true');paper.append(layer);
  for(const mark of marks)if(!mark.id)mark.id=crypto.randomUUID();
  let mode='',colour=colours[0][1],size=14,active=null,frame=0,history=[],destroyed=false;
  const controls=palette.querySelector('.marking-modes'),swatches=palette.querySelector('.marking-colours'),brush=palette.querySelector('.marking-brush');
  function paintControls(){
   for(const button of controls.children)button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
   for(const button of swatches.children)button.setAttribute('aria-pressed',String(button.dataset.colour===colour));
   brush.hidden=mode!=='draw';dialog.dataset.epMarking=mode;toggle.setAttribute('aria-pressed',String(!!mode));toggle.title=mode?'Marking active — open tools to finish':'Highlight and draw';
  }
  function setMode(value){cancel();mode=value;paintControls()}
  function finish(){setMode('');palette.hidden=true;fades.get(palette)?.cancel();toggle.setAttribute('aria-expanded','false')}
  for(const [value,label]of [['highlight','Highlight'],['draw','Draw'],['erase','Eraser']]){
   const b=document.createElement('button'),text=document.createElement('span'),icon=document.querySelector(value==='draw'?'#freehandButton svg':value==='erase'?'#er svg':'#mk svg')?.cloneNode(true);b.type='button';text.textContent=label;if(icon)b.append(icon);b.append(text);b.dataset.mode=value;b.onclick=()=>{setMode(value);if(value==='erase')tuck(palette,toggle)};controls.append(b);
  }
  function checkpoint(){history.push(marks.slice());if(history.length>15)history.shift()}
  function commit(){render();save();paint()}
  function addHighlights(pieces){if(!pieces?.length)return;checkpoint();marks.push(...pieces.map(m=>({...m,id:crypto.randomUUID(),createdAt:Date.now(),colour})));getSelection()?.removeAllRanges();commit()}
  for(const [name,hex]of colours){const b=document.createElement('button');b.type='button';b.className='marking-swatch';b.dataset.colour=hex;b.style.setProperty('--swatch',hex);b.setAttribute('aria-label',name+' highlighter');b.onclick=()=>{colour=hex;if(mode!=='draw')setMode('highlight');paintControls();if(mode==='highlight')addHighlights(selection());tuck(palette,toggle)};swatches.append(b)}
  palette.querySelector('header button').onclick=finish;palette.querySelector('input').oninput=e=>size=+e.target.value;
  palette.querySelector('.marking-brush button').onclick=()=>{const prior=history.pop();if(prior){marks.splice(0,marks.length,...prior);commit()}};
  function open(){if(!palette.hidden){finish();return}closePanels();reveal(palette);toggle.setAttribute('aria-expanded','true');paintControls()}
  // Resolve one character using the current text nodes, including highlighted spans.
  function character(i,offset){
   const p=article.querySelector('p[data-index="'+i+'"]');if(!p)return null;const walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);let node,left=Math.max(0,offset);
   while(node=walker.nextNode()){if(left<node.length){const r=document.createRange();r.setStart(node,left);r.setEnd(node,left+1);return r}left-=node.length}return null;
  }
  function anchor(x,y){
   layer.style.pointerEvents='none';const caret=document.caretPositionFromPoint?.(x,y),r=caret?null:document.caretRangeFromPoint?.(x,y);layer.style.pointerEvents='';
   const node=caret?.offsetNode||r?.startContainer,offset=caret?.offset??r?.startOffset,p=node?.parentElement?.closest('p[data-index]');if(!p||!article.contains(p))return null;
   const prefix=document.createRange();prefix.selectNodeContents(p);prefix.setEnd(node,offset);const o=Math.min(prefix.toString().length,Math.max(0,p.textContent.length-1)),glyph=character(+p.dataset.index,o)?.getBoundingClientRect();if(!glyph?.height)return null;
   return {i:+p.dataset.index,o,x:(x-glyph.left)/glyph.height,y:(y-glyph.top)/glyph.height};
  }
  function point(a){const r=character(a.i,a.o)?.getBoundingClientRect(),box=paper.getBoundingClientRect();return r?.height?{x:r.left-box.left+a.x*r.height,y:r.top-box.top+a.y*r.height}:null}
  function segments(mark){
   const box=scroll.getBoundingClientRect(),base=paper.getBoundingClientRect(),out=[];let previous=null;
   for(const a of mark.points||[]){const p=point(a);if(!p||p.x<box.left-base.left-2||p.x>box.right-base.left+2||p.y<box.top-base.top-2||p.y>box.bottom-base.top+2){previous=null;continue}
    if(previous&&Math.hypot(p.x-previous.x,p.y-previous.y)<Math.max(80,(parseFloat(getComputedStyle(article).fontSize)||18)*4))out.push([previous,p]);previous=p;
   }return out;
  }
  function drawPath(mark){const path=document.createElementNS(SVG,'path');path.setAttribute('d',segments(mark).map(([a,b])=>'M'+a.x+' '+a.y+'L'+b.x+' '+b.y).join(' '));path.setAttribute('stroke',colours.find(c=>c[1]===mark.colour)?.[1]||colours[0][1]);path.setAttribute('stroke-width',String(Math.max(2,Math.min(40,mark.width||14))*(parseFloat(getComputedStyle(article).fontSize)||18)/18));path.setAttribute('fill','none');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');return path}
  function paint(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(destroyed)return;layer.setAttribute('viewBox','0 0 '+paper.clientWidth+' '+paper.clientHeight);layer.replaceChildren();for(const mark of marks)if(mark.kind==='drawing'&&mark.chapter===getChapter())layer.append(drawPath(mark));if(active?.mode==='draw')layer.append(drawPath(active.mark))})}
  function snapshot(ctx){
   const drawings=marks.filter(m=>m.kind==='drawing'&&m.chapter===getChapter());if(!drawings.length)return;
   const ink=document.createElement('canvas');ink.width=paper.clientWidth;ink.height=paper.clientHeight;const brush=ink.getContext('2d');
   for(const m of drawings){brush.strokeStyle=colours.find(c=>c[1]===m.colour)?.[1]||colours[0][1];brush.lineWidth=(m.width||14)*(parseFloat(getComputedStyle(article).fontSize)||18)/18;brush.lineCap='round';brush.beginPath();for(const [a,b]of segments(m)){brush.moveTo(a.x,a.y);brush.lineTo(b.x,b.y)}brush.stroke()}
   ctx.save();ctx.globalAlpha=.3;ctx.globalCompositeOperation=['oled','midnight','amber'].includes(dialog.dataset.epTheme)?'screen':'multiply';ctx.drawImage(ink,0,0);ctx.restore();
  }
  function rectangle(a,b,padding=0){return {left:Math.min(a.x,b.x)-padding,right:Math.max(a.x,b.x)+padding,top:Math.min(a.y,b.y)-padding,bottom:Math.max(a.y,b.y)+padding}}
  const intersects=(r,b)=>r.right>=b.left&&r.left<=b.right&&r.bottom>=b.top&&r.top<=b.bottom;
  function textIn(box){
   const pieces=[],visible=scroll.getBoundingClientRect();for(const p of article.querySelectorAll('p[data-index]')){
    if(![...p.getClientRects()].some(r=>intersects(r,box)&&intersects(r,visible)))continue;
    const walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);let node,offset=0,start=-1,end=-1;while(node=walker.nextNode()){
     const r=document.createRange();r.selectNodeContents(node);if([...r.getClientRects()].some(r=>intersects(r,box)&&intersects(r,visible))){
      // Locate this viewport first: a single long paragraph can span hundreds of pages.
      const vertical=!scroll.classList.contains('ep-paged'),bound=after=>{let lo=0,hi=node.length;while(lo<hi){const mid=(lo+hi)>>1;r.setStart(node,mid);r.setEnd(node,mid+1);const b=r.getBoundingClientRect(),before=vertical?(after?b.top<visible.bottom:b.bottom<visible.top):(after?b.left<visible.right:b.right<visible.left);if(before)lo=mid+1;else hi=mid}return lo};
      const first=bound(false),last=bound(true);for(let j=first;j<last;j++){r.setStart(node,j);r.setEnd(node,j+1);if([...r.getClientRects()].some(r=>r.width&&intersects(r,box)&&intersects(r,visible))){if(start<0)start=offset+j;end=offset+j+1}}
     }offset+=node.length;
    }if(start>=0)pieces.push({chapter:getChapter(),i:+p.dataset.index,start,end,label:p.textContent.slice(start,end)});
   }return pieces;
  }
  function erase(box){const base=paper.getBoundingClientRect(),hit=new Set([...article.querySelectorAll('mark[data-mark-id]')].filter(e=>[...e.getClientRects()].some(r=>intersects(r,box))).map(e=>e.dataset.markId));for(const m of marks)if(m.kind==='drawing'&&m.chapter===getChapter()&&segments(m).some(([a,b])=>intersects({left:base.left+Math.min(a.x,b.x)-size/2,right:base.left+Math.max(a.x,b.x)+size/2,top:base.top+Math.min(a.y,b.y)-size/2,bottom:base.top+Math.max(a.y,b.y)+size/2},box)))hit.add(m.id);if(hit.size){checkpoint();for(let i=marks.length-1;i>=0;i--)if(hit.has(marks[i].id))marks.splice(i,1);commit()}}
  function down(e){if(!mode||e.button>0||dialog.dataset.turning==='true')return;e.preventDefault();e.stopPropagation();getSelection()?.removeAllRanges();const p=anchor(e.clientX,e.clientY);active={mode,id:e.pointerId,start:{x:e.clientX,y:e.clientY},last:{x:e.clientX,y:e.clientY},mark:{kind:'drawing',id:crypto.randomUUID(),createdAt:Date.now(),chapter:getChapter(),i:p?.i||0,label:'Drawing',width:size,colour,points:p?[p]:[]}};layer.setPointerCapture(e.pointerId)}
  function move(e){if(!active||active.id!==e.pointerId)return;e.preventDefault();e.stopPropagation();if(Math.hypot(e.clientX-active.last.x,e.clientY-active.last.y)<2)return;active.last={x:e.clientX,y:e.clientY};if(active.mode==='draw'){const p=anchor(e.clientX,e.clientY);if(p&&active.mark.points.length<5000)active.mark.points.push(p);paint()}else{layer.querySelector('.ep-mark-box')?.remove();const box=rectangle(active.start,active.last),base=paper.getBoundingClientRect(),r=document.createElementNS(SVG,'rect');r.classList.add('ep-mark-box');for(const [k,v]of Object.entries({x:box.left-base.left,y:box.top-base.top,width:box.right-box.left,height:box.bottom-box.top,fill:active.mode==='erase'?'#888':colour}))r.setAttribute(k,v);layer.append(r)}}
  function up(e){if(!active||active.id!==e.pointerId)return;e.preventDefault();e.stopPropagation();const current=active;active=null;if(layer.hasPointerCapture(e.pointerId))layer.releasePointerCapture(e.pointerId);if(current.mode==='draw'&&current.mark.points.length>1){checkpoint();marks.push(current.mark);commit()}else if(current.mode==='highlight')addHighlights(textIn(rectangle(current.start,{x:e.clientX,y:e.clientY},2)));else if(current.mode==='erase')erase(rectangle(current.start,{x:e.clientX,y:e.clientY},8));paint()}
  function cancel(){active=null;paint()}
  const signal=new AbortController();for(const [event,handler]of [['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',cancel],['lostpointercapture',cancel]])layer.addEventListener(event,handler,{signal:signal.signal});
  scroll.addEventListener('scroll',paint,{passive:true,signal:signal.signal});const resize=new ResizeObserver(paint);resize.observe(paper);resize.observe(article);
  dialog.addEventListener('pointerdown',e=>{if(!palette.hidden&&!palette.contains(e.target)&&e.target!==toggle)tuck(palette,toggle)},{capture:true,signal:signal.signal});
  dialog.addEventListener('keydown',e=>{if(e.key==='Escape'&&(mode||!palette.hidden)){e.preventDefault();e.stopImmediatePropagation();finish();toggle.focus()}},{capture:true,signal:signal.signal});
  dialog.addEventListener('close',()=>{finish();destroyed=true;cancelAnimationFrame(frame);resize.disconnect();signal.abort();palette.remove();layer.remove();toggle.removeAttribute('aria-pressed')},{once:true});paintControls();paint();
  return {open,finish,paint,snapshot,get active(){return !!mode}};
 }
 window.GRMarking={tuck,reveal,epub};
})();
