/* Arrange existing controls without replacing their saved-data behavior. */
(()=>{
  'use strict';
  const toolbarHandle=document.querySelector('#bh');let handleTimer;
  document.addEventListener('pointerdown',event=>{
    if(!pdf||event.target.closest('#book,.scroll-page,#epReader,dialog'))return;
    clearTimeout(handleTimer);toolbarHandle.classList.add('revealed');
    handleTimer=setTimeout(()=>toolbarHandle.classList.remove('revealed'),4000);
  },{passive:true});
  const readerBar=document.querySelector('#bar'),readingStage=document.querySelector('#stage');
  readerBar.addEventListener('pointerenter',()=>toolbarHandle.classList.add('tools-active'));
  readerBar.addEventListener('pointerleave',()=>toolbarHandle.classList.remove('tools-active'));
  readerBar.addEventListener('focusin',()=>toolbarHandle.classList.add('tools-active'));
  readerBar.addEventListener('focusout',()=>{if(!readerBar.contains(document.activeElement))toolbarHandle.classList.remove('tools-active')});
  readingStage.addEventListener('pointerdown',()=>toolbarHandle.classList.remove('tools-active'),{passive:true});
  readingStage.addEventListener('pointermove',event=>{if(event.pointerType==='mouse'){const rect=readingStage.getBoundingClientRect();readingStage.classList.toggle('scroll-edge',event.clientX>=rect.right-20)}},{passive:true});
  readingStage.addEventListener('pointerleave',()=>readingStage.classList.remove('scroll-edge'));
  const svg=paths=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const icons={pen:svg('<path d="m15 4 5 5M4 20l4-1 12-12a2 2 0 0 0-4-4L4 15Z"/>'),note:svg('<path d="M14 3H5v18h14V8Zm0 0v5h5M8 12h8M8 16h5"/>'),voice:svg('<path d="m11 5-6 4H2v6h3l6 4ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>'),marks:svg('<path d="M6 3h12v18l-6-4-6 4ZM9 7h6M9 10h6"/>'),backup:svg('<path d="M5 8v12h14V8M3 4h18v4H3Zm6 8h6m-3 0v5"/>')};
  const header=document.querySelector('.landing-header');if(!document.querySelector('#intro').classList.contains('restored-landing'))header.append(document.querySelector('#appearanceToggle'));
  const footer=document.querySelector('.landing-footer'),version=document.createElement('p');version.className='app-version';version.innerHTML='GoodReadence <span data-app-version></span>';try{version.querySelector('span').textContent=JSON.parse(document.querySelector('#seo-structured-data').textContent)['@graph'].find(item=>item.softwareVersion).softwareVersion}catch{};footer.append(version);
  const tools=document.querySelector('.portable-tools');document.querySelector('.library-frame').append(tools);document.querySelector('#libraryTools').insertAdjacentHTML('afterbegin',icons.backup);
  const setting=document.querySelector('#t-st>button.btn');const settingFooter=document.createElement('div');settingFooter.className='settings-footer';settingFooter.append(setting);setting.insertAdjacentHTML('afterbegin',icons.backup);document.querySelector('#t-st').append(settingFooter);
  document.querySelector('#quickMarks').innerHTML=icons.marks;
  document.querySelector('#readerNote').innerHTML=icons.note+'<span>Notes</span>';
  document.querySelector('#readerSpeak').innerHTML=icons.voice+'<span>Listen</span>';
  const group=document.createElement('div');group.id='annotationGroup';
  group.innerHTML=`<button class="annotation-toggle" id="annotationToggle" aria-expanded="false" aria-controls="annotationPanel">${icons.pen}<span>Mark up</span></button><section id="annotationPanel" aria-label="Highlight and draw" hidden><div class="annotation-heading"><strong>Mark your page</strong><button id="annotationClose" aria-label="Close marking tools">Done</button></div><div class="annotation-modes" role="group" aria-label="Marking tool"></div></section>`;
  document.querySelector('#readerNote').before(group);
  const panel=group.querySelector('#annotationPanel'),toggle=group.querySelector('#annotationToggle'),modes=panel.querySelector('.annotation-modes');
  const box=document.querySelector('#mk'),draw=document.querySelector('#freehandButton'),eraser=document.querySelector('#er');
  box.insertAdjacentHTML('beforeend','<span>Highlight</span>');draw.innerHTML=icons.pen+'<span>Draw</span>';eraser.insertAdjacentHTML('beforeend','<span>Eraser</span>');
  modes.append(box,draw,eraser);panel.append(document.querySelector('#mp'),document.querySelector('#inkControls'));
  document.querySelector('#inkErase').hidden=true;document.querySelector('#inkClear').hidden=true;document.querySelector('#inkDone').hidden=true;
  const colours=document.querySelector('#inkColours');panel.insertBefore(colours,document.querySelector('#inkControls'));
  colours.querySelectorAll('button').forEach((swatch,index)=>{const choose=swatch.onclick;swatch.onclick=()=>{choose();if(!mk&&!window.freehandActive)box.click();mkc=index;paintMk();colours.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===swatch)));toggle.setAttribute('aria-pressed','true');window.GRMarking?.tuck(panel,toggle)}});
  const originalBox=box.onclick;box.onclick=()=>{originalBox();colours.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mkc)))};

  const close=()=>{panel.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-pressed','false');if(window.freehandActive)draw.click();if(mk)box.click();if(er)eraser.click()};
  toggle.setAttribute('aria-pressed','false');
  modes.addEventListener('click',()=>toggle.setAttribute('aria-pressed',String(!!(mk||er||window.freehandActive))));
  toggle.onclick=()=>{if(!panel.hidden){close();return}window.GRMarking?.reveal(panel);panel.hidden=false;toggle.setAttribute('aria-expanded','true')};
  eraser.addEventListener('click',()=>{if(er){toggle.setAttribute('aria-pressed','true');window.GRMarking?.tuck(panel,toggle)}});
  document.querySelector('#annotationClose').onclick=close;
  document.querySelector('#inkDone').addEventListener('click',close);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(!panel.hidden||toggle.getAttribute('aria-pressed')==='true')){close();toggle.focus()}});
  document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!group.contains(e.target)&&!document.querySelector('#stage').contains(e.target))close()});
  const reset=window.readerReset;window.readerReset=()=>{close();reset?.()};
})();
