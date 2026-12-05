(() => {
"use strict";
const by=id=>document.getElementById(id),names=window.SURAH_NAMES, audio=by("audio"),list=by("surah-list"),seek=by("seek");
const base="https://cdn.mp3quran.net/audio/nasser-qatami/r1/";
const pref="sakinah:v1",ar=new Intl.NumberFormat("ar-JO-u-nu-arab");
const get=()=>{try{return JSON.parse(localStorage.getItem(pref))||{}}catch{return {}}};
const saved=get(),valid=n=>Number.isInteger(n)&&n>=1&&n<=names.length;
const url=n=>base+String(n).padStart(3,"0")+".mp3";
let current=valid(saved.surah)?saved.surah:1,resume=Number.isFinite(saved.seconds)?Math.max(0,saved.seconds):0;
let partPending=false,partToken=0,failed=false,installPrompt=null,lastStored=-1,ayahRows=null,ayahSurah=0,ayahStatus="idle",ayahVersion=0,printedVerse=null;
function showAyah(){
 const row=ayahStatus==="ready"?window.SakinahVerses.atTime(ayahRows,audio.currentTime*1000):null;
 const label=row?(row.ayah?"الآية "+ar.format(row.ayah):"البسملة"):"الآية مع التلاوة";
 const value=row?row.text:ayahStatus==="loading"?"جار تحميل المزامنة…":ayahStatus==="error"?"المزامنة غير متاحة الآن":ayahStatus==="ready"?" ":"تظهر عند التشغيل";
 const key=label+"|"+value;if(printedVerse===key)return;printedVerse=key;
 by("ayah-ref").textContent=label;
 const position=row?ayahRows.indexOf(row):-1;
 for(const [id,neighbor] of [["ayah-before",position>0?ayahRows[position-1]:null],["ayah-after",position>=0?ayahRows[position+1]:null]]){
  const e=by(id);e.hidden=!neighbor;e.textContent=neighbor?.text||"";
 }
 const box=by("ayah-box");box.classList.toggle("spotlight",!!row);
 const t=by("ayah-text");t.textContent=value;t.classList.toggle("actual-ayah",!!row);t.scrollTop=0;
 if(row&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
   t.animate?.([{opacity:.65,transform:"translateY(4px)"},{opacity:1,transform:"translateY(0)"}],{duration:230,easing:"ease-out"});
   box.animate?.([{boxShadow:"inset 0 0 14px #e1bf8212"},{boxShadow:"inset 0 0 30px #e1bf8226"}],{duration:330,easing:"ease-out"});
 }
}
function prepareAyah(n){
 if(ayahSurah===n&&(ayahStatus==="loading"||ayahStatus==="ready"))return;
 const token=++ayahVersion;ayahSurah=n;ayahStatus="loading";ayahRows=null;showAyah();
 if(!window.SakinahVerses){ayahStatus="error";showAyah();return}
 window.SakinahVerses.getTrack(n).then(rows=>{if(token!==ayahVersion||n!==current)return;ayahRows=rows;ayahStatus="ready";showAyah()})
 .catch(()=>{if(token!==ayahVersion||n!==current)return;ayahStatus="error";showAyah()});
}
by("continuous").checked=saved.continuous===true;
function persist(force=false){
 const pos=Number.isFinite(audio.duration)?Math.floor(audio.currentTime):Math.floor(resume);
 if(!force&&pos===lastStored)return;
 lastStored=pos;try{localStorage.setItem(pref,JSON.stringify({surah:current,seconds:pos,continuous:by("continuous").checked}))}catch{}
}
function time(s){if(!Number.isFinite(s)||s<0)return "–:––";s=Math.floor(s);const m=Math.floor(s/60);return m+":"+String(s%60).padStart(2,"0")}
function status(t=""){by("status").textContent=t}
function glyph(type){const el=document.createElementNS("http://www.w3.org/2000/svg","svg");el.setAttribute("class","ico");el.setAttribute("aria-hidden","true");const use=document.createElementNS(el.namespaceURI,"use");use.setAttribute("href","#"+type+"-symbol");el.append(use);return el}
function norm(s){return s.normalize("NFKC").replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06edـ]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/[٠-٩۰-۹]/g,x=>String(x.charCodeAt(0)-(x.charCodeAt(0)>=1776?1776:1632))).replace(/^سور[ةه]\s+/,"").trim()}
function renderList(){
 const q=norm(by("search").value),frag=document.createDocumentFragment();let total=0;
 for(const [i,name] of names.entries()){
  const n=i+1;if(q&&(/^\d+$/.test(q)?Number(q)!==n:!norm(name).includes(q)))continue;
  total++;const row=document.createElement("button");row.type="button";row.className="surah";row.dataset.surah=n;
  row.setAttribute("aria-label",`تشغيل سورة ${name}`);
  if(n===current)row.setAttribute("aria-current","true");
  const number=document.createElement("span");number.className="surah-number";number.textContent=ar.format(n);
  const label=document.createElement("span");label.className="surah-name";label.textContent=name;
  row.append(number,label,glyph(n===current&&!audio.paused?"pause":"play"));frag.append(row);
 }
 if(!total){const msg=document.createElement("p");msg.className="empty";msg.textContent="ما لقينا سورة بهذا الاسم أو الرقم.";frag.append(msg)}
 by("count").textContent=ar.format(total)+" سورة";list.replaceChildren(frag);
}
function paintSelection(){
 for(const r of list.querySelectorAll("button")){const active=Number(r.dataset.surah)===current;r.toggleAttribute("aria-current",active);if(active)r.setAttribute("aria-current","true");r.querySelector("use").setAttribute("href",active&&!audio.paused?"#pause-symbol":"#play-symbol");r.setAttribute("aria-label",`${active&&!audio.paused?"إيقاف مؤقت لسورة":"تشغيل سورة"} ${names[Number(r.dataset.surah)-1]}`)}
}
function paint(){
 by("play").disabled=partPending;
 const running=!audio.paused&&!audio.ended;
 by("surah-title").textContent=names[current-1];
 by("track-label").textContent=running?"تتلى الآن":resume>0?"آخر موضع استماع":"السورة المختارة";
 by("play-label").textContent=running?"إيقاف مؤقت":resume>0?"متابعة":"تشغيل";
 by("play").setAttribute("aria-label",`${running?"إيقاف مؤقت لسورة":"تشغيل سورة"} ${names[current-1]}`);
 by("play-glyph").setAttribute("href",running?"#pause-symbol":"#play-symbol");
 by("prev").disabled=current===1;by("next").disabled=current===names.length;paintSelection();
}
function updateTime(){
 const loaded=Number.isFinite(audio.duration)&&audio.duration>0;
 seek.disabled=!loaded;seek.value=loaded?Math.round(audio.currentTime/audio.duration*1000):0;
 by("elapsed").textContent=time(loaded?audio.currentTime:resume);by("duration").textContent=time(audio.duration);showAyah();
}
function setTrack(n){
 current=n;resume=0;failed=false;ayahRows=null;ayahStatus="idle";ayahVersion++;audio.src=url(n);updateTime();paint();persist(true);
 if("mediaSession" in navigator&&typeof MediaMetadata!=="undefined")navigator.mediaSession.metadata=new MediaMetadata({title:"سورة "+names[n-1],artist:"ناصر القطامي",album:"المصحف المرتل"});
}
async function play(n=current){
 if(!valid(n)||partPending)return;
 if(n!==current)setTrack(n);
 else if(!audio.getAttribute("src")||failed){failed=false;audio.src=url(n)}
 if(audio.ended)audio.currentTime=0;
 status("جار تحميل التلاوة…");
 prepareAyah(n);
 try{await audio.play()}catch(e){if(n!==current||e.name==="AbortError")return;failed=true;status("تعذر التشغيل. تأكد من اتصال الإنترنت وجرّب مرة ثانية.");paint()}
}
const juz=by("juz");
for(const [i,ref] of (window.JUZ_STARTS||[]).entries()){
 const option=document.createElement("option");option.value=i+1;
 option.textContent="الجزء "+ar.format(i+1)+" · "+names[ref[0]-1];juz.append(option);
}
function clearPart(){partToken++;partPending=false;juz.value="";paint()}
async function choosePart(){
 const id=Number(juz.value),ref=(window.JUZ_STARTS||[])[id-1],token=++partToken;
 if(!ref){partPending=false;paint();return}
 const [n,ayah]=ref;
 audio.pause();setTrack(n);partPending=true;paint();status("جار تحديد بداية الجزء…");
 try{
  const track=ayah===1?null:await window.SakinahVerses.getTrack(n);
  if(token!==partToken)return;
  const entry=track?.find(row=>row.ayah===ayah);
  if(ayah!==1&&!entry)throw Error("Missing juz start");
  // Apply the exact position before audible playback, or defer to loadedmetadata.
  resume=entry?entry.start/1000:0;
  if(Number.isFinite(audio.duration)){audio.currentTime=resume;resume=0}
  partPending=false;paint();updateTime();persist(true);
  status("الجزء "+ar.format(id)+" · يبدأ من الآية "+ar.format(ayah)+"، اضغط تشغيل.");
 }catch{
  if(token!==partToken)return;
  juz.value="";status("ما قدرنا نحدد بداية الجزء بدقة. اختره من جديد.");
 }
}
juz.addEventListener("change",()=>void choosePart());
function toggle(n=current){if(n===current&&!audio.paused)audio.pause();else void play(n)}
by("play").onclick=()=>toggle();
by("prev").onclick=()=>{clearPart();void play(current-1)};
by("next").onclick=()=>{clearPart();void play(current+1)};
for(const area of [list,document.querySelector(".quick")])area.addEventListener("click",e=>{const b=e.target.closest("[data-surah]");if(b){clearPart();toggle(Number(b.dataset.surah))}});
by("search").addEventListener("input",()=>{list.scrollTop=0;renderList();paintSelection()});
by("search").addEventListener("keydown",e=>{if(e.key==="Enter"){const b=list.querySelector("button");if(b){e.preventDefault();b.click();by("search").blur()}}});
by("continuous").onchange=()=>persist(true);
seek.addEventListener("input",()=>{if(Number.isFinite(audio.duration)){audio.currentTime=audio.duration*Number(seek.value)/1000;updateTime()}});
audio.addEventListener("loadedmetadata",()=>{if(resume>0&&resume<audio.duration-0.5)audio.currentTime=resume;resume=0;updateTime();paint()});
audio.addEventListener("seeked",showAyah);
audio.addEventListener("timeupdate",()=>{updateTime();persist()});
audio.addEventListener("playing",()=>{status();paint()});
audio.addEventListener("pause",()=>{if(!failed)status();paint();persist(true)});
audio.addEventListener("waiting",()=>{if(!audio.paused)status("جار تحميل التلاوة…")});
audio.addEventListener("error",()=>{failed=true;status("التلاوة ما تحمّلت. تأكد من الاتصال وجرّب تشغيلها مرة ثانية.");paint()});
audio.addEventListener("ended",()=>{resume=0;try{localStorage.setItem(pref,JSON.stringify({surah:current,seconds:0,continuous:by("continuous").checked}))}catch{}if(by("continuous").checked&&current<names.length)void play(current+1);else{status("انتهت التلاوة.");paint()}});
function network(){by("connection").lastChild.textContent=navigator.onLine?" الاستماع عبر الإنترنت":" لا يوجد اتصال بالإنترنت"}
addEventListener("online",network);addEventListener("offline",network);network();
const reader=by("reader"),library=by("surah-library");
reader.addEventListener("click",()=>{
 const enabled=reader.getAttribute("aria-pressed")!=="true";
 reader.setAttribute("aria-pressed",String(enabled));
 reader.textContent=enabled?"إظهار السور":"وضع القراءة";
 library.hidden=enabled;document.body.classList.toggle("reading",enabled);
});
by("fullscreen").hidden=!document.fullscreenEnabled;
by("fullscreen").onclick=()=>{if(document.fullscreenElement)document.exitFullscreen()?.catch(()=>{});else document.documentElement.requestFullscreen()?.catch(()=>status("ملء الشاشة غير متاح في هذا المتصفح."))};
by("about").onclick=()=>by("about-panel").showModal();
function installed(){by("install").hidden=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true}
addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e});addEventListener("appinstalled",()=>{by("install").hidden=true;installPrompt=null});
by("install").onclick=async()=>{if(installPrompt){const p=installPrompt;installPrompt=null;try{await p.prompt();return}catch{}}const help=by("install-help");if(help.showModal)help.showModal();else alert("من قائمة Chrome اختر إضافة إلى الشاشة الرئيسية.")};installed();
if("mediaSession" in navigator)for(const [event,fn] of [["play",()=>void play()],["pause",()=>audio.pause()],["previoustrack",()=>void play(current-1)],["nexttrack",()=>void play(current+1)]]){try{navigator.mediaSession.setActionHandler(event,fn)}catch{}}
if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).catch(()=>{});
renderList();paint();updateTime();
})();
