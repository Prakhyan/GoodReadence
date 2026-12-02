export function el(tag, attrs={}, ...children) {
 const node=document.createElement(tag);
 for(const [key,value] of Object.entries(attrs))if(key==='class')node.className=value;else if(key==='text')node.textContent=value;else if(key.startsWith('on'))node.addEventListener(key.slice(2),value);else if(value!==false&&value!=null)node.setAttribute(key,value===true?'':String(value));
 node.append(...children.filter(v=>v!=null));return node;
}
export function sheet(id,title){
 let dialog=document.getElementById(id);if(dialog)return dialog;
 dialog=el('dialog',{id,class:'workspace-sheet','aria-labelledby':id+'Title'});
 const close=el('button',{class:'workspace-close','aria-label':'Close '+title,text:'×',onclick:()=>dialog.close()});
 dialog.append(el('header',{},el('h2',{id:id+'Title',text:title}),close));document.body.append(dialog);return dialog;
}
export function field(label,input){return el('label',{},el('span',{text:label}),input)}
export function download(text,name,type='text/plain;charset=utf-8'){window.GRPortable.download(new Blob([text],{type}),name)}
export function message(parent,text){const p=el('p',{role:'status',class:'workspace-status',text});parent.append(p);return p}
