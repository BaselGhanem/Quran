(() => {
"use strict";
const by=id=>document.getElementById(id);
const play=by("play"),reader=by("reader"),list=by("surah-list"),library=by("surah-library"),media=by("audio");
// The control stays focused; only its ring sleeps after one idle second.
let focusTimer=0;
const hints=by("tv-color-hints");
function placeHints(){
 if(!hints)return;
 const parent=document.querySelector("dialog[open]")||document.body;
 if(hints.parentElement!==parent)parent.append(hints);
}
function revealFocus(){
 placeHints();
 document.body.classList.remove("tv-focus-quiet");
 clearTimeout(focusTimer);
 focusTimer=setTimeout(()=>document.body.classList.add("tv-focus-quiet"),1000);
}
for(const event of ["keydown","focusin","pointermove","pointerdown"]){
 document.addEventListener(event,revealFocus,{capture:true,passive:true});
}

const focus=el=>{
 if(!el)return;
 el.focus({preventScroll:true});
 if(list.contains(el)){
  const row=el.getBoundingClientRect(), bounds=list.getBoundingClientRect();
  if(row.top<bounds.top+4)list.scrollTop+=row.top-bounds.top-6;
  else if(row.bottom>bounds.bottom-5)list.scrollTop+=row.bottom-bounds.bottom+7;
 }
};
const activeRow=()=>list.querySelector('[aria-current="true"]')||list.querySelector("button");
const selector='button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled)';
const visible=el=>el.getClientRects().length&&!el.closest('[hidden]')&&getComputedStyle(el).visibility!=="hidden";
const arrows={37:"left",38:"up",39:"right",40:"down",ArrowLeft:"left",ArrowUp:"up",ArrowRight:"right",ArrowDown:"down"};
function directional(el,dir){
 const panel=document.querySelector("dialog[open]"),scope=panel||document;
 let options=Array.from(scope.querySelectorAll(selector)).filter(visible);
 if(!options.includes(el)){focus(panel?options[0]:play);return}
 if(list.contains(el)&&(dir==="up"||dir==="down")){
  const sibling=dir==="up"?el.previousElementSibling:el.nextElementSibling;
  if(sibling&&sibling.matches(selector)){focus(sibling);return}
 }
 const r=el.getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
 const vertical=dir==="up"||dir==="down",sign=(dir==="up"||dir==="left")?-1:1;
 let winner=null,best=Infinity;
 for(const item of options){
  if(item===el)continue;
  const a=item.getBoundingClientRect();
  if(list.contains(item)&&item!==activeRow()){
   const l=list.getBoundingClientRect();
   if(a.bottom<=l.top||a.top>=l.bottom)continue;
  }
  const dx=(a.left+a.right)/2-x,dy=(a.top+a.bottom)/2-y;
  const along=sign*(vertical?dy:dx),cross=Math.abs(vertical?dx:dy);
  if(along<=4)continue;
  const overlap=vertical?Math.min(r.right,a.right)-Math.max(r.left,a.left):Math.min(r.bottom,a.bottom)-Math.max(r.top,a.top);
  const cost=along+cross*(overlap>0?.3:1.95)+(overlap>0?0:110);
  if(cost<best){best=cost;winner=item}
 }
 focus(winner);
}
const colorActions={
 403:"surahs",404:"play",405:"prayers",406:"settings",
 ColorF0Red:"surahs",ColorF1Green:"play",ColorF2Yellow:"prayers",ColorF3Blue:"settings"
};
function shortcut(action){
 const dialog=document.querySelector("dialog[open]");
 if(action==="play"){if(!play.disabled)play.click();return}
 if(action==="surahs"){
  if(dialog)dialog.close();
  if(library.hidden)reader.click();else focus(activeRow());
 }else{
  const selected=action==="prayers"?"prayer-panel":"tv-settings-panel";
  if(dialog)dialog.close();
  if(!dialog||dialog.id!==selected)by(action==="prayers"?"prayer-open":"tv-settings").click();
 }
 placeHints();
}
document.addEventListener("keydown",e=>{
 const el=document.activeElement,key=e.keyCode;
 if(e.defaultPrevented||e.ctrlKey||e.metaKey)return;
 const action=colorActions[e.key]||colorActions[key];
 if(action){
  e.preventDefault();e.stopPropagation();
  if(!e.repeat)shortcut(action);
  return;
 }
 if((key===13||e.key==="Enter")&&(el===by("refresh")||el?.matches("#tv-settings-panel button[data-theme]"))){
  e.preventDefault();el.click();return;
 }
 if(key===461||e.key==="Escape"||e.key==="GoBack"){
  const dlg=document.querySelector("dialog[open]");
  if(dlg&&key===461){e.preventDefault();dlg.close();focus(by(dlg.id==="prayer-panel"?"prayer-open":dlg.id==="tv-settings-panel"?"tv-settings":"about"));return}
  if(!dlg&&library.hidden){e.preventDefault();reader.click();return}
 }
 if(key===415&&media.paused){e.preventDefault();play.click();return}
 if((key===19||key===413)&&!media.paused){e.preventDefault();media.pause();return}
 const dir=arrows[e.key]||arrows[key];
 if(!dir)return;
 if(el===by("seek")&&(dir==="left"||dir==="right"))return;
 if(el===by("search")&&el.value&&(dir==="left"||dir==="right"))return;
 e.preventDefault();directional(el,dir);
});
reader.addEventListener("click",()=>focus(library.hidden?play:activeRow()));
const roots=[list,document.querySelector(".quick")];
for(const root of roots)root.addEventListener("click",e=>{if(e.target.closest("[data-surah]")&&library.hidden)focus(play)});
by("search").addEventListener("keydown",e=>{if(e.key==="Enter"&&library.hidden)focus(play)});
new MutationObserver(()=>{if(library.hidden&&(library.contains(document.activeElement)||document.activeElement===document.body))focus(play)}).observe(library,{attributes:true,attributeFilter:["hidden"]});
focus(play);
})();
