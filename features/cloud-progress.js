import {el,sheet,message} from './dom.js';
export async function reviewProgress(quiet=false){
 await GRCloud.ready();const store=GRCloud.manager?.local;if(!store)return;const choices=await store.progressChoices();if(quiet&&!choices.some(c=>!c.deferred))return;
 const dialog=sheet('cloudProgressDialog','Reading positions');dialog.querySelectorAll(':scope > :not(header)').forEach(n=>n.remove());
 if(!choices.length){message(dialog,'Your reading positions are up to date.');if(!quiet)dialog.showModal();return}
 message(dialog,'Another device has a different reading position. Your current book will stay in place until you choose. Notes from concurrent edits remain in their saved copies.');
 for(const choice of choices){const unit=choice.format==='pdf'?'Page':'Chapter',section=el('section',{class:'workspace-preview'},el('h3',{text:choice.title}),el('p',{text:'This device: '+unit+' '+(choice.local.last+1)+' · Synced position: '+unit+' '+(choice.remote.last+1)}));const status=message(section,'');const controls=el('div',{class:'workspace-actions'});for(const[action,label]of [['jump','Jump to synced position'],['keep','Keep current position'],['later','Decide later']]){const button=el('button',{text:label,onclick:async()=>{controls.querySelectorAll('button').forEach(b=>b.disabled=true);try{await store.resolveProgress(choice.bookId,action,choice.key);GRCloud.manager.queue();section.remove();if(!dialog.querySelector('section'))dialog.close()}catch(e){status.textContent=e.message;controls.querySelectorAll('button').forEach(b=>b.disabled=false)}});controls.append(button)}section.append(controls);dialog.append(section)}dialog.showModal();
}
let banner;
export async function notifyProgress(){
 await GRCloud.ready();const choices=await GRCloud.manager?.local.progressChoices();if(!choices?.some(c=>!c.deferred))return;banner?.remove();banner=el('aside',{class:'cloud-progress-notice',role:'status'},el('span',{text:'A synced reading position is ready.'}),el('button',{text:'Review',onclick:()=>{banner.remove();reviewProgress()}}));
 const parent=document.querySelector('#epReader').open?document.querySelector('#epReader'):document.body;parent.append(banner);
}
