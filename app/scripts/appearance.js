/* Follow the device until the reader explicitly chooses a different appearance. */
(()=>{
 if(new URLSearchParams(location.search).get('library')==='1')document.documentElement.classList.add('library-entry');
 if(/^\/library(?:\.html)?\/?$/.test(location.pathname))document.documentElement.classList.add('catalogue-opening');
 // An installed-app launch starts a fresh visit, even when storage was restored.
 if(new URLSearchParams(location.search).get('launch')==='1')try{sessionStorage.removeItem('gr:catalogueSessionSeed');const url=new URL(location.href);url.searchParams.delete('launch');history.replaceState(null,'',url)}catch{}
 if(new URLSearchParams(location.search).get('home')==='1'){try{localStorage.removeItem('gr:introSeen')}catch{}const url=new URL(location.href);url.searchParams.delete('home');history.replaceState(null,'',url)}
 const system=matchMedia('(prefers-color-scheme: dark)');
 const read=()=>{try{return localStorage.getItem('gr:appearance')}catch{return null}};
 const valid=value=>['light','dark'].includes(value)?value:'system';
 let preference=valid(read());
 const sun='<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',moon='<path d="M20.8 13A9 9 0 0 1 11 3.2 9 9 0 1 0 20.8 13Z"/>';
 function paint(){
  const dark=preference==='dark'||preference==='system'&&system.matches,appearance=dark?'dark':'light';document.documentElement.dataset.appearance=appearance;document.documentElement.style.colorScheme=appearance;
  const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=dark?'#14121b':'#f7f5f2';
  const button=document.querySelector('#appearanceToggle');if(button){button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(dark?sun:moon)+'</svg>';button.setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');button.title=button.getAttribute('aria-label');button.setAttribute('aria-pressed',String(dark))}
  document.dispatchEvent(new CustomEvent('gr:appearance',{detail:{preference,appearance}}));
 }
 function set(value,save=false){preference=valid(value);if(save)try{if(preference==='system')localStorage.removeItem('gr:appearance');else localStorage.setItem('gr:appearance',preference)}catch{}const previous=document.documentElement.dataset.appearance;const outgoing=document.querySelector('#appearanceToggle svg')?.cloneNode(true);paint();if(save&&outgoing&&previous!==document.documentElement.dataset.appearance&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const button=document.querySelector('#appearanceToggle'),incoming=button.querySelector('svg');button.append(outgoing);outgoing.classList.add('appearance-outgoing');const sign=preference==='dark'?1:-1;incoming.animate([{opacity:0,transform:'rotate('+(-90*sign)+'deg) scale(.65)'},{opacity:1,transform:'rotate(0) scale(1)'}],{duration:320,easing:'cubic-bezier(.2,.7,.3,1)'});const motion=outgoing.animate([{opacity:1,transform:'rotate(0) scale(1)'},{opacity:0,transform:'rotate('+(90*sign)+'deg) scale(.65)'}],{duration:240,easing:'ease-out'});motion.onfinish=()=>outgoing.remove()}if(save&&previous!==document.documentElement.dataset.appearance&&!matchMedia('(prefers-reduced-motion: reduce)').matches){document.querySelector('.appearance-wash')?.remove();const wash=document.createElement('div');wash.className='appearance-wash';wash.setAttribute('aria-hidden','true');wash.style.background=document.documentElement.dataset.appearance==='dark'?'#d8c5ff':'#fff5db';document.body.append(wash);const motion=wash.animate([{opacity:.13},{opacity:0}],{duration:280,easing:'ease-out'});motion.onfinish=()=>wash.remove()}}
 function bind(){document.querySelector('#intro a[href="#about"]')?.addEventListener('click',event=>{event.preventDefault();document.querySelector('#about')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});history.replaceState(null,'','#about')});const button=document.querySelector('#appearanceToggle');if(button)button.onclick=()=>set(document.documentElement.dataset.appearance==='dark'?'light':'dark',true);paint()}
 window.GRAppearance={set,bind,preference:()=>preference};paint();document.addEventListener('DOMContentLoaded',bind);system.addEventListener('change',()=>{if(preference==='system')paint()});addEventListener('pageshow',()=>set(read()));addEventListener('storage',event=>{if(event.key==='gr:appearance'||event.key===null)set(read())});
})();

/* Public-site counts only. Never send private reader URLs or custom reading events. */
(()=>{
 const permitted=new Set(['/','/index.html','/about','/about.html','/help','/faq.html','/updates','/updates.html','/contact','/contact.html','/privacy','/privacy.html','/library','/library.html']);
 const publicPath=path=>permitted.has(path)||/^\/library\/(?:page\/\d+|[a-z0-9-]+)(?:\.html)?$/.test(path);
 function allowed(){return location.hostname==='goodreadence.vercel.app'&&navigator.onLine&&navigator.doNotTrack!=='1'&&!navigator.globalPrivacyControl&&publicPath(location.pathname)&&!/[?&#](?:code|state|token|access_token|pair|transfer|open)=/i.test(location.href)}
 function clean(event){
  if(!allowed()||event.type!=='pageview')return null;
  try{
   const url=new URL(event.url);if(url.origin!==location.origin||!publicPath(url.pathname))return null;
   // Callback and direct-transfer addresses must never become analytics referrers.
   if(document.referrer&&/[?&#](?:code|state|token|access_token|pair|transfer|open)=/i.test(document.referrer))return null;
   return {type:'pageview',url:url.origin+(/^\/library\/(?!page\/)/.test(url.pathname)?'/library/book':url.pathname)};
  }catch{return null}
 }
 function start(){
  if(!allowed()||document.querySelector('script[data-gr-traffic]'))return;
  window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};
  window.va('beforeSend',clean);
  const script=document.createElement('script');script.src='/_vercel/insights/script.js';script.defer=true;script.dataset.grTraffic='';document.head.append(script);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('[data-library-back]').forEach(link=>{link.href=/^\/library\//.test(location.pathname)?'/library.html':'/index.html?library=1';link.onclick=event=>{try{const from=new URL(document.referrer);if(from.origin===location.origin&&/^\/library/.test(from.pathname)){event.preventDefault();history.back()}}catch{}}}));
