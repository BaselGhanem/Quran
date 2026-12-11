(() => {
"use strict";
const by=id=>document.getElementById(id);
const panel=by("prayer-panel"), opener=by("prayer-open"), close=by("prayer-close");
const settings=by("tv-settings-panel"),settingsOpen=by("tv-settings");
const prayerPlay=by("prayer-play"),mainPlay=by("play"),audio=by("audio");
const modeButtons=Array.from(settings.querySelectorAll("[data-theme]"));
const timeGrid=by("prayer-times"), timeToggle=by("prayer-table-toggle"), status=by("prayer-status");
const themeKey="sakinah:prayer-theme:v1";
const themes=["mihrab","sidebar","curtain"];
const labels=["الفجر","الشروق","الظهر","العصر","المغرب","العشاء"];
const prayerIndices=[0,2,3,4,5]; // Sunrise is shown in the schedule, not counted as a prayer.
const invocations=["سبحان الله وبحمده","سبحان الله العظيم","الحمد لله","لا إله إلا الله","الله أكبر","لا حول ولا قوة إلا بالله","أستغفر الله"];
const digits=new Intl.NumberFormat("ar-JO-u-nu-arab",{useGrouping:false});
const dateText=new Intl.DateTimeFormat("ar-JO",{timeZone:"UTC",weekday:"long",day:"numeric",month:"long",year:"numeric"});
const hijriText=new Intl.DateTimeFormat("ar-JO-u-ca-islamic-umalqura",{timeZone:"UTC",day:"numeric",month:"long",year:"numeric"});
const storage=()=>{
 try{return localStorage.getItem(themeKey)}catch{return null}
};
let theme=themes.includes(storage())?storage():"mihrab", previewing=false;
let data=null,loading=null,failed=false,shownDay=null,dhikrTimer=0,dhikrIndex=0,curtainExpanded=false,peekValue="";
const cells=labels.map((label,i)=>{
 const tile=document.createElement("div"),name=document.createElement("dt"),time=document.createElement("dd");
 tile.className=i===1?"prayer-time sunrise":"prayer-time";
 name.textContent=label;time.textContent="—";time.dir="rtl";tile.append(name,time);timeGrid.append(tile);
 return {tile,time};
});
const valid=values=>Array.isArray(values)&&values.length===6&&values.every((m,i)=>Number.isInteger(m)&&m>=0&&m<1440&&(!i||m>values[i-1]));
const id=(y,m,d)=>[y,m,d].map((n,i)=>String(n).padStart(i?2:4,"0")).join("-");
function wallClock(now){
 const year=now.getUTCFullYear(),month=now.getUTCMonth()+1,day=now.getUTCDate();
 const hour=now.getUTCHours(),minute=now.getUTCMinutes(),second=now.getUTCSeconds();
 const tomorrow=new Date(Date.UTC(year,month-1,day+1));
 return {today:id(year,month,day),tomorrow:id(tomorrow.getUTCFullYear(),tomorrow.getUTCMonth()+1,tomorrow.getUTCDate()),seconds:hour*3600+minute*60+second};
}
function clockTime(m){return (Math.floor(m/60)%12||12)+":"+String(m%60).padStart(2,"0")+" "+(m<720?"ص":"م")}
function unit(value,singular,dual,plural){
 if(value===1)return singular;
 if(value===2)return dual;
 return digits.format(value)+" "+(value>=3&&value<=10?plural:singular);
}
function remaining(seconds){
 const m=Math.max(1,Math.ceil(seconds/60)),hours=Math.floor(m/60),minutes=m%60;
 return "متبقي "+[hours?unit(hours,"ساعة","ساعتان","ساعات"):"",minutes?unit(minutes,"دقيقة","دقيقتان","دقائق"):""].filter(Boolean).join(" و");
}
function nextEvent(now){
 const today=data?.[now.today];
 if(!valid(today))return null; // Never display invented or carried-forward prayer times.
 for(const index of prayerIndices)if(today[index]*60>now.seconds)return {index,minutes:today[index],diff:today[index]*60-now.seconds,day:"today"};
 const tomorrow=data?.[now.tomorrow];
 if(valid(tomorrow))return {index:0,minutes:tomorrow[0],diff:86400+tomorrow[0]*60-now.seconds,day:"tomorrow"};
 return null;
}
function nextName(next){return labels[next.index]+(next.day==="tomorrow"?" غدًا":"")}
function renderPeek(next){
 const card=by("prayer-peek");
 const name=next?nextName(next):"",left=next?remaining(next.diff):"";
 const key=name+"|"+left;
 if(key===peekValue)return;
 peekValue=key;
 card.hidden=!next;
 by("prayer-peek-name").textContent=name;
 by("prayer-peek-left").textContent=left;
}
function paintPeek(){const now=window.SakinahTVClock?.jordanNow();if(now&&document.body.classList.contains("reading"))renderPeek(nextEvent(wallClock(now)))}
function paint(){
 const current=window.SakinahTVClock?.jordanNow();
 if(!current){status.textContent="بانتظار مزامنة الساعة من الإنترنت…";return}
 const now=wallClock(current), today=data?.[now.today], next=nextEvent(now);
 const hour=Math.floor(now.seconds/3600),minute=String(Math.floor(now.seconds/60)%60).padStart(2,"0"),second=String(now.seconds%60).padStart(2,"0");
 by("prayer-clock-hm").textContent=(hour%12||12)+":"+minute;
 by("prayer-clock-seconds").textContent=second;
 by("prayer-clock-period").textContent=hour<12?"ص":"م";
 by("prayer-clock").dateTime=String(hour).padStart(2,"0")+":"+minute+":"+second;
 renderPeek(next);
 if(now.today!==shownDay||valid(today)&&cells[0].time.textContent==="—"){
  shownDay=now.today;by("prayer-date").textContent=dateText.format(current);by("prayer-hijri").textContent=hijriText.format(current);
  for(let i=0;i<cells.length;i++)cells[i].time.textContent=valid(today)?clockTime(today[i]):"—";
 }
 for(let i=0;i<cells.length;i++){
  if(next?.day==="today"&&next.index===i)cells[i].tile.setAttribute("aria-current","true");
  else cells[i].tile.removeAttribute("aria-current");
 }
 by("prayer-next").textContent=next?nextName(next):"—";
 by("prayer-next-time").textContent=next?clockTime(next.minutes):"";
 by("prayer-remaining").textContent=next?remaining(next.diff):"—";
 status.textContent=next?"":failed?"تعذّر تحميل المواقيت. جرّب فتحها مجددًا.":!data?"جارٍ تحميل مواقيت عمّان…":!valid(today)?"الجدول الرسمي المتاح لا يشمل هذا اليوم.":"موعد فجر الغد غير متاح في الجدول الرسمي.";
}
function fetchTimes(){
 if(data||loading)return;
 failed=false;
 loading=fetch(new URL("./tv/prayer-amman.json?v=1",document.baseURI),{credentials:"same-origin"}).then(r=>{
  if(!r.ok)throw new Error("Calendar unavailable");
  return r.json();
 }).then(j=>{
  if(j.timezone!=="Asia/Amman"||!j.rows||!Object.keys(j.rows).length)throw new Error("Calendar format");
  data=j.rows;
 }).catch(()=>{failed=true}).finally(()=>{loading=null;if(panel.open)paint();else paintPeek()});
}
function applyTheme(value,save=false){
 if(!themes.includes(value))return;
 theme=value;panel.dataset.prayerTheme=value;
 document.body.classList.toggle("prayer-sidebar",panel.open&&value==="sidebar");
 for(const button of modeButtons)button.setAttribute("aria-pressed",String(button.dataset.theme===value));
 timeToggle.hidden=value!=="curtain";
 timeToggle.setAttribute("aria-expanded",String(curtainExpanded));
 timeToggle.textContent=curtainExpanded?"إخفاء الجدول":"كل المواقيت";
 timeGrid.hidden=value==="curtain"&&!curtainExpanded;
 if(save)try{localStorage.setItem(themeKey,value)}catch{}
}
function startDhikr(){
 clearInterval(dhikrTimer);
 by("prayer-dhikr").textContent=invocations[dhikrIndex];
 dhikrTimer=setInterval(()=>{
  if(document.hidden)return;
  dhikrIndex=(dhikrIndex+1)%invocations.length;
  by("prayer-dhikr").textContent=invocations[dhikrIndex];
 },10000);
}
opener.addEventListener("click",()=>{
 if(panel.open)return;
 curtainExpanded=false;applyTheme(theme);
 if(typeof panel.showModal==="function")panel.showModal();
 else panel.setAttribute("open","");
 document.body.classList.toggle("prayer-sidebar",theme==="sidebar");
 panel.scrollTop=0;paint();fetchTimes();startDhikr();
 paintPrayerPlay();
 (prayerPlay.disabled?close:prayerPlay).focus({preventScroll:true});
});
close.addEventListener("click",()=>{
 if(typeof panel.close==="function")panel.close();
 else {panel.removeAttribute("open");finishClose()}
});
function finishClose(){
 document.body.classList.remove("prayer-sidebar");
 clearInterval(dhikrTimer);
 opener.focus({preventScroll:true});
}
panel.addEventListener("close",finishClose);
function tick(){
 if(document.hidden)return;
 if(panel.open)paint();else paintPeek();
}
document.addEventListener("visibilitychange",tick);
addEventListener("sakinah:tv-clock-sync",tick);
new MutationObserver(paintPeek).observe(document.body,{attributes:true,attributeFilter:["class"]});
setInterval(tick,1000);
fetchTimes();
function paintPrayerPlay(){
 const running=!audio.paused&&!audio.ended;
 prayerPlay.disabled=mainPlay.disabled;
 by("prayer-play-label").textContent=running?"إيقاف مؤقت":"متابعة التلاوة";
 by("prayer-play-glyph").setAttribute("href",running?"#pause-symbol":"#play-symbol");
 prayerPlay.title=mainPlay.title;
}
prayerPlay.addEventListener("click",()=>mainPlay.click());
for(const event of ["play","playing","pause","ended","error"])audio.addEventListener(event,paintPrayerPlay);
new MutationObserver(paintPrayerPlay).observe(mainPlay,{attributes:true,attributeFilter:["aria-label","disabled","title"]});
settingsOpen.addEventListener("click",()=>{
 applyTheme(theme);
 settings.showModal();
 modeButtons.find(b=>b.dataset.theme===theme)?.focus({preventScroll:true});
});
settings.addEventListener("close",()=>{if(!previewing&&!panel.open)settingsOpen.focus({preventScroll:true});previewing=false});
for(const button of modeButtons)button.addEventListener("click",()=>{
 previewing=true;curtainExpanded=false;applyTheme(button.dataset.theme,true);
 settings.close();opener.click();
});
timeToggle.addEventListener("click",()=>{curtainExpanded=!curtainExpanded;applyTheme(theme)});
})();
