(() => {
"use strict";
const by=id=>document.getElementById(id),names=window.SURAH_NAMES, audio=by("audio"),list=by("surah-list"),seek=by("seek");
const base="https://cdn.mp3quran.net/audio/nasser-qatami/r1/";
const tv=document.body.classList.contains("tv");
const pref="sakinah:v1",ar=new Intl.NumberFormat("ar-JO-u-nu-arab");
const get=()=>{try{return JSON.parse(localStorage.getItem(pref))||{}}catch{return {}}};
const saved=get(),valid=n=>Number.isInteger(n)&&n>=1&&n<=names.length;
const url=n=>base+String(n).padStart(3,"0")+".mp3";
let current=valid(saved.surah)?saved.surah:1,resume=Number.isFinite(saved.seconds)?Math.max(0,saved.seconds):0;
const motionPref=matchMedia("(prefers-reduced-motion: reduce)");
let tickerRow=null,tickerFrame=0,tickerPan=0,tvTicker=null,tvTickerAnchor=0,tvTickerDuration=0,tickerIdentity=null,tickerSyncAt=0,tickerWaiting=false;
let versePage=0,versePages=[],verseValue="",verseIsActual=false,tvMarquee=false;
let partPending=false,partToken=0,failed=false,installPrompt=null,lastStored=-1,ayahRows=null,ayahSurah=0,ayahStatus="idle",ayahVersion=0,printedVerse=null;
function showAyah(){
 const row=ayahStatus==="ready"?window.SakinahVerses.atTime(ayahRows,audio.currentTime*1000):null;
 const label=row?(row.ayah?"الآية "+ar.format(row.ayah):"البسملة"):"";
 const value=row?row.text:ayahStatus==="loading"?"جار تحميل المزامنة…":ayahStatus==="error"?"المزامنة غير متاحة الآن":ayahStatus==="ready"?" ":tv?"اختر سورة وابدأ التلاوة":"تظهر عند التشغيل";
 const key=label+"|"+value;if(printedVerse===key)return;printedVerse=key;
 by("ayah-ref").textContent=label;
 const box=by("ayah-box");box.classList.toggle("spotlight",!!row);
 const t=by("ayah-text");verseValue=value;verseIsActual=!!row;tickerRow=row;versePage=0;t.classList.toggle("actual-ayah",!!row);paginateVerse();
}
function tickerTick(){
 tickerFrame=0;
 if(by("ticker-window").hidden||!tickerRow)return;
 const t=audio.currentTime*1000;
 const amount=Math.max(0,Math.min(1,(t-tickerRow.start-.05*(tickerRow.end-tickerRow.start))/(.89*(tickerRow.end-tickerRow.start))));
 by("ticker-line").style.transform=`translate3d(${(amount*tickerPan).toFixed(1)}px,0,0)`;
 if(!audio.paused&&!audio.ended&&!tickerWaiting&&!document.hidden)tickerFrame=requestAnimationFrame(tickerTick);
}
function syncTvTicker(force=false){
 if(!tvTicker)return;
 const now=performance.now();
 if(!force&&(tickerWaiting||now-tickerSyncAt<3000))return;
 tickerSyncAt=now;
 const elapsed=Math.max(0,Math.min(tvTickerDuration,(audio.currentTime*1000)-tvTickerAnchor));
 const current=Number(tvTicker.currentTime);
 if(force||!Number.isFinite(current)||Math.abs(current-elapsed)>850)tvTicker.currentTime=elapsed;
}
function startTvTicker(line){
 if(!tickerRow||!line.animate||tickerPan<1)return false;
 const span=tickerRow.end-tickerRow.start;
 tvTickerAnchor=tickerRow.start;
 tvTickerDuration=span;
 const translate=x=>"translate3d("+x+"px,0,0)";
 tvTicker=line.animate([
  {offset:0,transform:translate(0)},
  {offset:.05,transform:translate(0)},
  {offset:.94,transform:translate(tickerPan)},
  {offset:1,transform:translate(tickerPan)}
 ],{duration:span,easing:"linear",fill:"both"});
 tvTicker.playbackRate=audio.playbackRate;
 syncTvTicker(true);
 if(audio.paused||audio.ended||document.hidden||tickerWaiting||audio.readyState<3)tvTicker.pause();
 return true;
}
function startTicker(resync=false){
 if(tickerFrame)cancelAnimationFrame(tickerFrame);
 tickerFrame=0;
 const line=by("ticker-line"),track=by("ticker-window");
 const pan=track.hidden?0:Math.max(0,line.offsetWidth-track.clientWidth);
 if(!pan||!tickerRow){
  if(tvTicker)tvTicker.cancel();
  tvTicker=null;tickerIdentity=null;line.style.transform="";
  return;
 }
 if(tvTicker&&tickerIdentity===tickerRow&&tickerPan===pan){
  if(resync)syncTvTicker(true);
  if(audio.paused||audio.ended||document.hidden||tickerWaiting||audio.readyState<3)tvTicker.pause();
  else if(tvTicker.playState!=="running"&&tvTicker.playState!=="finished")tvTicker.play();
  return;
 }
 if(tvTicker){tvTicker.cancel();tvTicker=null}
 line.style.transform="";tickerPan=pan;tickerIdentity=tickerRow;
 if(startTvTicker(line))return;
 tickerTick();
}
function showVersePage(){
 const count=versePages.length;
 const long=(count>1||tvMarquee)&&!!tickerRow, moving=long&&!motionPref.matches;
 by("ayah-text").textContent=versePages[versePage]||verseValue;by("ayah-text").hidden=moving;
 by("ticker-window").hidden=!moving;
 if(moving&&by("ticker-line").textContent!==verseValue)by("ticker-line").textContent=verseValue;
 by("verse-pages").hidden=count<2||moving;
 startTicker();
 by("verse-page-label").textContent=ar.format(versePage+1)+"/"+ar.format(count);
 by("verse-back").disabled=versePage===0;by("verse-forward").disabled=versePage>=count-1;
}
function fitTvVerse(t){
 const box=by("ayah-box"), bar=box.querySelector(".ayah-bar");
 t.classList.add("tv-verse-fit");
 const limit=box.clientHeight-bar.getBoundingClientRect().height-8;
 const max=Math.floor(parseFloat(getComputedStyle(t).fontSize));
 if(!t.clientWidth||limit<28||!Number.isFinite(max)){
  t.classList.remove("tv-verse-fit");return false;
 }
 // Keep the original Arabic string intact. Only the font size and natural line wraps change.
 let lo=Math.min(max,Math.max(16,Math.round(innerHeight*.027))),hi=max,best=0;
 while(lo<=hi){
  const size=(lo+hi)>>1;t.style.fontSize=size+"px";
  if(t.scrollWidth<=t.clientWidth+1&&t.scrollHeight<=limit&&t.getBoundingClientRect().height<=limit){
   best=size;lo=size+1;
  }else hi=size-1;
 }
 if(best){t.style.fontSize=best+"px";return true}
 t.classList.remove("tv-verse-fit");t.style.fontSize="";return false;
}
function paginateVerse(){
 const t=by("ayah-text");t.hidden=false;by("ticker-window").hidden=true;t.style.fontSize="";t.style.maxHeight="";t.textContent=verseValue;
 versePages=[verseValue];t.classList.remove("short-ayah","tv-verse-fit");
 tvMarquee=false;
 if(tv&&verseIsActual){
  // Judge long ayahs by their unwrapped width, not by whether tiny wrapped text could fit.
  const line=by("ticker-line"),track=by("ticker-window");
  line.style.fontSize="";
  if(tickerRow&&!motionPref.matches&&verseValue.trim().split(/\s+/).length>12){
   if(line.textContent!==verseValue)line.textContent=verseValue;
   track.hidden=false;
   // Keep the ticker in a safe area and avoid unnecessarily large layers on TV GPUs.
   const available=track.clientWidth;
   const defaultWidth=line.offsetWidth;
   tvMarquee=available>0&&defaultWidth>available+20;
   if(tvMarquee&&defaultWidth>available*3.8){
    const size=parseFloat(getComputedStyle(line).fontSize);
    const min=Math.max(22,Math.round(innerHeight*.038));
    line.style.fontSize=Math.max(min,Math.floor(size*available*3.8/defaultWidth))+"px";
   }
   track.hidden=true;
  }
  if(tvMarquee||fitTvVerse(t)){versePage=0;showVersePage();return}
 }
 // Short ayahs are always shown in full and never enter the paging/ticker path.
 if(verseIsActual&&verseValue.trim().split(/\s+/).length<=12&&t.clientWidth){
  t.classList.add("short-ayah");
  const original=parseFloat(getComputedStyle(t).fontSize);
  for(let size=Math.floor(original)-1;size>=15&&t.scrollWidth>t.clientWidth+1;size--)t.style.fontSize=size+"px";
  if(t.scrollWidth>t.clientWidth+1){t.classList.remove("short-ayah");t.style.maxHeight="none"}
  versePage=0;showVersePage();return;
 }
 if(verseIsActual&&t.clientWidth&&t.scrollHeight>t.clientHeight+1){
  const style=getComputedStyle(t),original=parseFloat(style.fontSize);
  t.style.maxHeight=t.clientHeight+"px";
  const min=Math.max(20,Math.ceil(original*.78));
  for(let size=Math.floor(original)-1;size>=min&&t.scrollHeight>t.clientHeight+1;size--)t.style.fontSize=size+"px";
 }
 if(verseIsActual&&t.clientWidth&&t.scrollHeight>t.clientHeight+1){
  const words=verseValue.match(/\S+\s*|^\s+/g)||[];
  if(words.join("")===verseValue){
   versePages=[];
   for(let start=0;start<words.length;){
    let lo=start+1,hi=words.length,best=lo;
    while(lo<=hi){
     const end=(lo+hi)>>1;
     t.textContent=words.slice(start,end).join("");
     if(t.scrollHeight<=t.clientHeight+1){best=end;lo=end+1}else hi=end-1;
    }
    versePages.push(words.slice(start,best).join(""));start=best;
   }
  }
 }
 versePage=Math.min(versePage,versePages.length-1);showVersePage();
}
if(motionPref.addEventListener)motionPref.addEventListener("change",tv?paginateVerse:showVersePage);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)startTicker(true);else if(tvTicker)tvTicker.pause()});
by("verse-back").onclick=()=>{if(versePage>0){versePage--;showVersePage()}};
by("verse-forward").onclick=()=>{if(versePage+1<versePages.length){versePage++;showVersePage()}};
let verseResizeTimer=0;
function scheduleVerseFit(){clearTimeout(verseResizeTimer);verseResizeTimer=setTimeout(paginateVerse,120)}
addEventListener("resize",scheduleVerseFit);
document.fonts?.ready.then(paginateVerse);
if(tv&&typeof ResizeObserver==="function"){
 let size="";
 new ResizeObserver(entries=>{
  const box=entries[0].contentRect,next=Math.round(box.width)+"x"+Math.round(box.height);
  if(next===size)return;
  size=next;scheduleVerseFit();
 }).observe(by("ayah-box"));
}
function prepareAyah(n){
 if(ayahSurah===n&&(ayahStatus==="loading"||ayahStatus==="ready"))return;
 const token=++ayahVersion;ayahSurah=n;ayahStatus="loading";ayahRows=null;showAyah();
 if(!window.SakinahVerses){ayahStatus="error";showAyah();return}
 window.SakinahVerses.getTrack(n).then(rows=>{if(token!==ayahVersion||n!==current)return;ayahRows=rows;ayahStatus="ready";showAyah()})
 .catch(()=>{if(token!==ayahVersion||n!==current)return;ayahStatus="error";showAyah()});
}
function persist(force=false){
 const pos=Number.isFinite(audio.duration)?Math.floor(audio.currentTime):Math.floor(resume);
 if(!force&&pos===lastStored)return;
 lastStored=pos;try{localStorage.setItem(pref,JSON.stringify({surah:current,seconds:pos}))}catch{}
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
 const action=running?"إيقاف مؤقت لسورة":resume>0?"متابعة سورة":"تشغيل سورة";
 by("play").setAttribute("aria-label",`${action} ${names[current-1]}`);by("play").title=`${action} ${names[current-1]}`;
 by("play-glyph").setAttribute("href",running?"#pause-symbol":"#play-symbol");
 by("prev").disabled=current===1;by("next").disabled=current===names.length;paintSelection();
}
function updateTime(){
 const loaded=Number.isFinite(audio.duration)&&audio.duration>0;
 const illuminated=loaded?Math.max(0,Math.min(100,audio.currentTime/audio.duration*100)):0;
 document.querySelector(".mishkat-progress")?.style.setProperty("stroke-dashoffset",String(100-illuminated));
 seek.disabled=!loaded;seek.value=loaded?Math.round(audio.currentTime/audio.duration*1000):0;
 by("elapsed").textContent=time(loaded?audio.currentTime:resume);by("duration").textContent=time(audio.duration);showAyah();
}
const saveOffline=by("offline-save");let offlineJob=null;
const offlineSupported="caches" in window&&"serviceWorker" in navigator;
saveOffline.hidden=!offlineSupported;
function paintOffline(){
 const id=current;
 if(!offlineSupported)return;
 saveOffline.disabled=!!offlineJob&&offlineJob.n!==id;
 if(offlineJob?.n===id){saveOffline.textContent="إلغاء التنزيل";return}
 saveOffline.textContent="حفظ السورة";
 caches.open(window.SakinahVerses.offlineName).then(cache=>Promise.all([cache.match(url(id)),cache.match(window.SakinahVerses.timingFor(id))]))
 .then(([clip,timing])=>{if(current!==id||offlineJob)return;const offlineSaved=!!clip&&!!timing;saveOffline.textContent=offlineSaved?"محفوظة ✓":"حفظ السورة";saveOffline.setAttribute("aria-label",offlineSaved?"إزالة نسخة السورة المحفوظة من الجهاز":"حفظ السورة للاستماع بدون نت")}).catch(()=>{});
}
saveOffline.onclick=async()=>{
 const n=current;if(offlineJob){if(offlineJob.n===n)offlineJob.controller.abort();return}
 if(!offlineSupported)return;
 const svc=window.SakinahVerses;
 const cache=await caches.open(svc.offlineName).catch(()=>null);
 if(!cache){status("التخزين المحلي غير متاح على هذا الجهاز.");return}
 if(offlineJob||n!==current)return;
 const clipURL=url(n),timingURL=svc.timingFor(n);
 if(await cache.match(clipURL)){
  if(confirm("تحذف النسخة المحفوظة من هذا الجهاز؟")){await Promise.all([cache.delete(clipURL),cache.delete(timingURL)]);if(current===n)status("انحذفت النسخة المحفوظة.")}
  paintOffline();return;
 }
 if(!navigator.onLine){status("اشبك بالنت مرة عشان تحفظ السورة.");return}
 if(offlineJob||current!==n)return;
 const controller=new AbortController();offlineJob={n,controller};paintOffline();status("جار تنزيل السورة…");
 try{
  const timing=await fetch(timingURL,{signal:controller.signal});
  if(!timing.ok)throw Error("Timing unavailable");
  const timingCopy=timing.clone(),rows=await timing.json();
  if(!Array.isArray(rows)||!rows.length||!rows.some(row=>Number(row.ayah)===1))throw Error("Invalid offline timing");
  const clip=await fetch(clipURL,{signal:controller.signal});
  if(clip.status!==200||!/^audio\//i.test(clip.headers.get("content-type")||""))throw Error("Audio unavailable");
  // Commit the audio last. An interrupted download never appears as saved.
  await cache.put(timingURL,timingCopy);
  await cache.put(clipURL,clip);
  if(current===n)status("انحفظت السورة وتوقيتها. بتشتغل بدون نت.");
 }catch(e){
  await Promise.all([cache.delete(clipURL),cache.delete(timingURL)]).catch(()=>{});
  if(current===n)status(controller.signal.aborted?"ألغيت التنزيل.":"تعذّر حفظ السورة. تأكد من الاتصال والمساحة.");
 }finally{offlineJob=null;paintOffline()}
};
function setTrack(n){
 current=n;resume=0;failed=false;paintOffline();ayahRows=null;ayahStatus="idle";ayahVersion++;audio.src=url(n);updateTime();paint();persist(true);
 if("mediaSession" in navigator&&typeof MediaMetadata!=="undefined")navigator.mediaSession.metadata=new MediaMetadata({title:"سورة "+names[n-1],artist:"ناصر القطامي",album:"سكينة"});
}
async function play(n=current){
 if(window.SakinahUpdate?.blocked()||!valid(n)||partPending)return;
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
function toggle(n=current){
 if(window.SakinahUpdate?.blocked()||!valid(n)||partPending)return;
 if(n===current&&!audio.paused){audio.pause();return}
 setReader(true);
 // Start media in the same tap, before fullscreen can consume user activation.
 void play(n);
 requestFullScreen(false);
}
function restartSurah(){
 // Cancel a late part timestamp and a saved resume before replaying the same track.
 clearPart();resume=0;
 if(audio.getAttribute("src")){
  try{audio.currentTime=0}catch{audio.load()}
 }
 persist(true);updateTime();startTicker();
 void play(current);
}
by("restart")?.addEventListener("click",restartSurah);
by("play").onclick=()=>toggle();
by("prev").onclick=()=>{clearPart();void play(current-1)};
by("next").onclick=()=>{clearPart();void play(current+1)};
for(const area of [list,document.querySelector(".quick")])area.addEventListener("click",e=>{const b=e.target.closest("[data-surah]");if(b){clearPart();toggle(Number(b.dataset.surah))}});
by("search").addEventListener("input",()=>{list.scrollTop=0;renderList();paintSelection()});
by("search").addEventListener("keydown",e=>{if(e.key==="Enter"){const b=list.querySelector("button");if(b){e.preventDefault();b.click();by("search").blur()}}});
seek.addEventListener("input",()=>{if(Number.isFinite(audio.duration)){audio.currentTime=audio.duration*Number(seek.value)/1000;updateTime()}});
audio.addEventListener("loadedmetadata",()=>{if(resume>0&&resume<audio.duration-0.5)audio.currentTime=resume;resume=0;updateTime();paint()});
audio.addEventListener("seeked",()=>{showAyah();startTicker(true)});
audio.addEventListener("timeupdate",()=>{updateTime();persist();if(tvTicker)syncTvTicker()});
audio.addEventListener("playing",()=>{tickerWaiting=false;status();paint();startTicker(true)});
audio.addEventListener("pause",()=>{if(!failed)status();paint();persist(true);startTicker()});
audio.addEventListener("waiting",()=>{tickerWaiting=true;startTicker(true);if(!audio.paused)status("جار تحميل التلاوة…")});
audio.addEventListener("ratechange",()=>{if(tvTicker)tvTicker.playbackRate=audio.playbackRate;startTicker(true)});
document.addEventListener("sakinah:update-required",()=>{persist(true);audio.pause();});
audio.addEventListener("error",()=>{failed=true;status("التلاوة ما تحمّلت. تأكد من الاتصال وجرّب تشغيلها مرة ثانية.");paint()});
audio.addEventListener("ended",async()=>{
 const finished=current;resume=0;
 try{localStorage.setItem(pref,JSON.stringify({surah:current,seconds:0}))}catch{}
 if(finished>=names.length){status("انتهت التلاوة.");paint();return}
 const next=finished+1;
 if(!navigator.onLine){
  let hasNext=false;
  try{hasNext=offlineSupported&&!!(await (await caches.open(window.SakinahVerses.offlineName)).match(url(next)))}catch{}
  if(current!==finished||!audio.ended)return;
  if(!hasNext){status("انتهت التلاوة. السورة التالية غير محفوظة بدون نت.");paint();return}
 }
 if(current===finished&&audio.ended)void play(next);
});
const dayLabel=new Intl.DateTimeFormat("ar-JO",tv?{weekday:"long",timeZone:"UTC"}:{weekday:"long"});
function paintClock(){
 const now=tv?window.SakinahTVClock?.jordanNow():new Date();
 if(!now)return;
 const hours=tv?now.getUTCHours():now.getHours();
 const minutes=String(tv?now.getUTCMinutes():now.getMinutes()).padStart(2,"0");
 const time=String(hours).padStart(2,"0")+":"+minutes;
 const seconds=String(tv?now.getUTCSeconds():now.getSeconds()).padStart(2,"0");
 by("clock-hm").textContent=tv?(hours%12||12)+":"+minutes:time;by("clock-seconds").textContent=seconds;
 if(tv)by("clock-period").textContent=hours<12?"ص":"م";
 by("clock-time").dateTime=time+":"+seconds;
 by("clock-day").textContent=dayLabel.format(now);
}
paintClock();setInterval(paintClock,1000);
if(tv)addEventListener("sakinah:tv-clock-sync",paintClock);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)paintClock()});

const volumeKey="sakinah:volume";
try{
 const settings=JSON.parse(localStorage.getItem(volumeKey));
 if(Number.isFinite(settings?.volume)&&settings.volume>=.1&&settings.volume<=1)audio.volume=settings.volume;
}catch{}
function paintVolume(){
 by("volume-level").textContent=Math.round(audio.volume*100)+"%";
 by("volume-down").disabled=audio.volume<=.1;
 by("volume-up").disabled=audio.volume>=1;
}
function storeVolume(){
 paintVolume();
 try{localStorage.setItem(volumeKey,JSON.stringify({volume:audio.volume}))}catch{}
}
function adjustVolume(step){
 try{
  const wanted=Math.min(1,Math.max(.1,(Math.round(audio.volume*10)+step)/10));
  audio.volume=wanted;
  if(Math.abs(audio.volume-wanted)>.01)status("استخدم أزرار صوت الجهاز لتغيير المستوى.");
 }catch{status("استخدم أزرار صوت الجهاز لتغيير المستوى.")}
 storeVolume();
}
by("volume-down").onclick=()=>adjustVolume(-1);
by("volume-up").onclick=()=>adjustVolume(1);
audio.addEventListener("volumechange",storeVolume);paintVolume();
const reader=by("reader"),library=by("surah-library"),full=by("fullscreen");
function setReader(enabled){
 reader.setAttribute("aria-pressed",String(enabled));
 reader.textContent=enabled?"إظهار السور":tv?"إخفاء السور":"وضع القراءة";
 library.hidden=enabled;
 document.body.classList.toggle("reading",enabled);
 requestAnimationFrame(paginateVerse);
}
reader.addEventListener("click",()=>setReader(reader.getAttribute("aria-pressed")!=="true"));
const fullscreenElement=()=>document.fullscreenElement||document.webkitFullscreenElement;
const fullscreenRequest=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;
function requestFullScreen(showError){
 if(tv||fullscreenElement())return;
 if(!fullscreenRequest){if(showError)status("ملء الشاشة غير متاح في هذا المتصفح.");return}
 try{
  Promise.resolve(fullscreenRequest.call(document.documentElement)).catch(()=>{if(showError)status("ملء الشاشة غير متاح في هذا المتصفح.")});
 }catch{if(showError)status("ملء الشاشة غير متاح في هذا المتصفح.")}
}
function paintFullscreen(){
 const label=fullscreenElement()?"الخروج من ملء الشاشة":"ملء الشاشة";
 full.setAttribute("aria-label",label);full.title=label;
}
full.hidden=!fullscreenRequest||!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
full.onclick=()=>{
 if(!fullscreenElement()){requestFullScreen(true);return}
 const exit=document.exitFullscreen||document.webkitExitFullscreen;
 if(exit)Promise.resolve(exit.call(document)).catch(()=>{});
};
document.addEventListener("fullscreenchange",paintFullscreen);
document.addEventListener("webkitfullscreenchange",paintFullscreen);
const refresh=by("refresh");
refresh.addEventListener("click",async()=>{
 if(!navigator.onLine){status("اشبك بالإنترنت أول عشان تحدّث التطبيق.");return}
 if(tv){
  // webOS may suppress native confirmation dialogs inside installed apps.
  const fresh=new URL(location.href);
  fresh.searchParams.set("refresh",Date.now().toString(36));
  fresh.hash="";
  refresh.disabled=true;
  refresh.setAttribute("aria-busy","true");
  if(!audio.paused)audio.pause();
  persist(true);
  status("جار تحديث سكينة…");
  // A fresh navigation works even when the TV does not support service workers.
  location.replace(fresh.href);
  return;
 }
 if(!audio.paused&&!confirm("التحديث رح يوقف الصوت لحظة ويحفظ مكانك. نحدّث؟"))return;
 refresh.disabled=true;refresh.setAttribute("aria-busy","true");status("بفحص التحديث…");
 const fresh=new URL(location.href);fresh.searchParams.set("refresh",Date.now().toString(36));fresh.hash="";
 const control=new AbortController();const timer=setTimeout(()=>control.abort(),7000);
 try{
  const check=await fetch(fresh.href,{cache:"no-store",signal:control.signal});
  if(!check.ok)throw Error("Site unreachable");
  if("serviceWorker" in navigator){
   const update=navigator.serviceWorker.getRegistration().then(reg=>reg?.update()).catch(()=>{});
   await Promise.race([update,new Promise(resolve=>setTimeout(resolve,1100))]);
  }
  persist(true);location.replace(fresh.href);
 }catch{status("ما قدرنا نوصل للتحديث. جرّب مرة ثانية وإنت عالنت.")}
 finally{clearTimeout(timer);refresh.disabled=false;refresh.removeAttribute("aria-busy")}
});
by("about").onclick=()=>by("about-panel").showModal();
function installed(){by("install").hidden=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true}
addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e});addEventListener("appinstalled",()=>{by("install").hidden=true;installPrompt=null});
by("install").onclick=async()=>{if(installPrompt){const p=installPrompt;installPrompt=null;try{await p.prompt();return}catch{}}const help=by("install-help");if(help.showModal)help.showModal();else alert("من قائمة Chrome اختر إضافة إلى الشاشة الرئيسية.")};installed();
if("mediaSession" in navigator)for(const [event,fn] of [["play",()=>void play()],["pause",()=>audio.pause()],["previoustrack",()=>void play(current-1)],["nexttrack",()=>void play(current+1)]]){try{navigator.mediaSession.setActionHandler(event,fn)}catch{}}
if("serviceWorker" in navigator)navigator.serviceWorker.register(new URL("./sw.js",document.baseURI),{updateViaCache:"none"}).catch(()=>{});
renderList();paint();updateTime();paintOffline();
if(tv&&new URLSearchParams(location.search).has("refresh")){
 status("تم تحديث الصفحة.");
 setTimeout(()=>{if(by("status").textContent==="تم تحديث الصفحة.")status()},3600);
}
const splash=by("splash");
if(splash){
 requestAnimationFrame(()=>{
  if(tv){
   const reduced=motionPref.matches;
   splash.classList.add("tv-intro");
   setTimeout(()=>splash.classList.add("ready"),reduced?0:1220);
   setTimeout(()=>{splash.hidden=true},reduced?100:1610);
  }else {
   splash.classList.add("ready");setTimeout(()=>{splash.hidden=true},420);
  }
 });
}
})();
