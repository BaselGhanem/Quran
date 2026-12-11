(() => {
"use strict";
const build=Number(document.querySelector('meta[name="sakinah-build"]').content);
const updateUrl=new URL("./release.json",document.baseURI);
let required=0,checking=false,nextCheck=0,gate=null,button=null,report=null;
function get(url){
 const controller=typeof AbortController==="function"?new AbortController():null;
 let timer;
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller?.abort();reject(Error("timeout"))},6000)});
 return Promise.race([fetch(url,{cache:"no-store",credentials:"same-origin",redirect:"error",signal:controller?.signal}).then(r=>{
  if(!r.ok)throw Error("unavailable");return r.text();
 }),timeout]).finally(()=>clearTimeout(timer));
}
function lock(){
 if(gate)return;
 for(const dialog of document.querySelectorAll("dialog[open]")){
  if(typeof dialog.close==="function")dialog.close();else dialog.removeAttribute("open");
 }
 gate=document.createElement("section");gate.id="sakinah-update-gate";gate.setAttribute("role","alertdialog");gate.setAttribute("aria-modal","true");gate.setAttribute("aria-labelledby","sakinah-update-title");
 const card=document.createElement("div"),name=document.createElement("small"),title=document.createElement("h1"),copy=document.createElement("p");
 name.textContent="سكينة";title.id="sakinah-update-title";title.textContent="تحديث سكينة جاهز";
 copy.textContent="حدث التطبيق لتكمل التلاوة. مكانك محفوظ.";
 button=document.createElement("button");button.type="button";button.textContent="حدث هلق";button.onclick=reload;
 report=document.createElement("p");report.setAttribute("role","status");
 card.append(name,title,copy,button,report);gate.append(card);document.body.append(gate);
 document.dispatchEvent(new Event("sakinah:update-required"));button.focus();
}
async function reload(){
 if(!button||button.disabled)return;
 button.disabled=true;report.textContent="عم نتأكد من النسخة الجديدة...";
 const fresh=new URL(location.href);fresh.searchParams.set("refresh",Date.now().toString(36));fresh.hash="";
 try{
  const doc=new DOMParser().parseFromString(await get(fresh),"text/html");
  const ready=Number(doc.querySelector('meta[name="sakinah-build"]')?.content);
  if(!Number.isSafeInteger(ready)||ready<required)throw Error("not deployed");
  location.replace(fresh.href);
 }catch{report.textContent="التحديث بعده ما وصل. تأكد من النت وجرب مرة تانية.";button.disabled=false;button.focus();}
}
async function check(){
 if(checking||required||navigator.onLine===false||document.hidden||Date.now()<nextCheck)return;
 checking=true;nextCheck=Date.now()+15000;
 try{
  const raw=await get(updateUrl);
  if(raw.length>1000)return;
  const m=JSON.parse(raw);
  if(m.schema===1&&Number.isSafeInteger(m.minimumBuild)&&m.minimumBuild>build){required=m.minimumBuild;lock();}
 }catch{}finally{checking=false;}
}
window.SakinahUpdate={blocked:()=>required>0};
document.addEventListener("keydown",e=>{
 if(!required)return;
 if((e.key==="Enter"||e.keyCode===13)&&document.activeElement===button&&!e.repeat){
  e.preventDefault();e.stopImmediatePropagation();button.click();return;
 }
 e.preventDefault();e.stopImmediatePropagation();
 if(button&&!button.disabled)button.focus();
},true);
document.addEventListener("click",e=>{if(required&&!gate?.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();}},true);
document.addEventListener("focusin",e=>{if(required&&!gate?.contains(e.target)&&button&&!button.disabled)button.focus();},true);
addEventListener("online",()=>{nextCheck=0;check()});
addEventListener("pageshow",check);
document.addEventListener("visibilitychange",check);
setInterval(check,180000);
check();
})();
