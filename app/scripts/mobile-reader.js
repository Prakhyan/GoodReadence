/* Compact reading controls; book state and actions stay in the existing readers. */
(() => {
 'use strict';
 const $=s=>document.querySelector(s),media=matchMedia('(max-width:700px), (max-width:1000px) and (pointer:coarse), (max-height:500px) and (pointer:coarse)'),moves=new Map();
 function move(node,target){if(!node||!target)return;if(!moves.has(node)){const anchor=document.createComment('reading-control');node.before(anchor);moves.set(node,anchor)}if(node.parentElement!==target)target.append(node)}
 function restore(){for(const [node,anchor]of moves)anchor.replaceWith(node);moves.clear()}
 function element(tag,cls,text){const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e}
 function button(text,action){const e=element('button','',text);e.type='button';e.onclick=action;return e}
 function navigation(toolbar,ids){
  let row=toolbar.querySelector('.mobile-reading-nav');if(!row){row=element('div','mobile-reading-nav');row.append(element('div','mobile-page-progress'));toolbar.prepend(row)}
  if(media.matches){for(const id of [ids[0],ids[1]])move($('#'+id),row);const progress=row.querySelector('.mobile-page-progress');move($('#'+ids[2]),progress);move($('#'+ids[3]),progress);for(const id of [ids[4],ids[5]])move($('#'+id),row);row.append($('#'+ids[0]),$('#'+ids[1]),progress,$('#'+ids[4]),$('#'+ids[5]))}
 }
 const pdfOptions=element('section','mobile-reading-options');pdfOptions.setAttribute('aria-label','Reading view');pdfOptions.innerHTML='<h3>Reading view</h3><div class="mobile-layout-options"></div><div class="mobile-zoom-row"><span>Zoom</span><div class="mobile-zoom"></div></div><div class="mobile-reading-actions"></div>';
 $('#t-st').prepend(pdfOptions);
 function pdf(){
  const bar=$('#bar');navigation(bar,['mn','pv','sl','pl','nx','bm']);
  if(!$('#readerSettingsButton')){const settings=button('Settings',()=>{dw.classList.remove('on');tabTo('st')});settings.id='readerSettingsButton';$('#readerTools').append(settings)}
  if(media.matches){
   for(const id of ['readingView','readingDesk'])move($('#'+id).closest('label'),pdfOptions.querySelector('.mobile-layout-options'));
   for(const id of ['zo','zl','zi'])move($('#'+id),pdfOptions.querySelector('.mobile-zoom'));
   for(const id of ['quickMarks','fs']){const e=$('#'+id);if(!e.querySelector('.mobile-control-label'))e.append(element('span','mobile-control-label',id==='fs'?'Full screen':'Saved marks'));move(e,pdfOptions.querySelector('.mobile-reading-actions'))}
   move($('#readerEstimate'),pdfOptions);
  }
 }
 function epub(showSettings){
  if(!$('#epToolbar'))return;
  navigation($('#epToolbar'),['epMenu','epPrev','epScrub','epPosition','epNext','epBookmark']);
  if(!$('#epSettingsButton')){const settings=button('Settings',()=>window.GREpubMobileSettings?.());settings.id='epSettingsButton';$('#epReadingTools').append(settings)}
  if(showSettings)window.GREpubMobileSettings=showSettings;
 }
 function epubSettings(container){
  const section=element('section','mobile-reading-options'),layout=element('div','mobile-layout-options');section.setAttribute('aria-label','Reading view');section.append(element('h3','','Reading view'),layout);
  for(const [id,title,name]of [['epReadingView','View','Book page view'],['epDesk','Desk','Book desk']]){
   const original=$('#'+id),label=element('label','',title),select=original.cloneNode(true);select.removeAttribute('id');select.setAttribute('aria-label',name);select.value=original.value;select.onchange=()=>{original.value=select.value;original.dispatchEvent(new Event('change',{bubbles:true}));select.value=original.value};label.append(select);layout.append(label);
  }
  const row=element('div','mobile-zoom-row'),zoom=element('div','mobile-zoom'),value=element('output',''),down=button('−',()=>{}),up=button('+',()=>{});
  row.append(element('span','','Text size'),zoom);down.setAttribute('aria-label','Decrease book text size');up.setAttribute('aria-label','Increase book text size');
  const paint=()=>{value.textContent=$('#epZoomValue').textContent;down.disabled=$('#epZoomOut').disabled;up.disabled=$('#epZoomIn').disabled};
  for(const [e,id]of [[down,'epZoomOut'],[up,'epZoomIn']])GRHoldStep(e,()=>{$('#'+id).click();requestAnimationFrame(paint)});zoom.append(down,value,up);paint();
  const actions=element('div','mobile-reading-actions');for(const [text,id]of [['Saved marks','epMarks'],['Full screen','epFull']])actions.append(button(text,()=>$('#'+id).click()));section.append(row,actions);container.querySelector('legend').after(section);
  const listener=new AbortController(),observer=new MutationObserver(()=>{if(!section.isConnected)cleanup()});function cleanup(){down._holdCleanup?.();up._holdCleanup?.();observer.disconnect();listener.abort()}observer.observe($('#epPanel'),{childList:true});$('#epReader').addEventListener('close',cleanup,{once:true,signal:listener.signal});
 }
 let frame,lastViewport='';function viewport(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const v=window.visualViewport,height=Math.round(v?.height||innerHeight),top=Math.round(v?.offsetTop||0),key=height+':'+top;if(key===lastViewport)return;lastViewport=key;document.documentElement.style.setProperty('--reader-viewport-height',height+'px');document.documentElement.style.setProperty('--reader-viewport-top',top+'px')})}
 function update(){if(!media.matches)restore();pdf();epub();viewport()}
 window.GRMobileReader={epub,epubSettings};for(const tab of document.querySelectorAll('#tabs button'))tab.addEventListener('click',()=>{if(media.matches)dw.classList.remove('on')});media.addEventListener('change',update);addEventListener('resize',viewport,{passive:true});window.visualViewport?.addEventListener('resize',viewport,{passive:true});window.visualViewport?.addEventListener('scroll',viewport,{passive:true});update();
})();
