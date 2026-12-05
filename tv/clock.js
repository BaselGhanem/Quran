(() => {
"use strict";
// Jordan adopted year-round UTC+03:00 in 2022. Pin the civil offset
// so old webOS zone tables cannot apply the obsolete winter clock.
const ammanOffset=3*60*60*1000;
const syncEvery=15*60*1000;
let anchorUTC=null,anchorMono=0,pending=null,retry=0;
const jordanNow=()=>anchorUTC===null?null:new Date(anchorUTC+(performance.now()-anchorMono)+ammanOffset);
function parseHTTPDate(header){
 const parts=(header||"").match(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT/g)||[];
 const dates=parts.map(value=>Date.parse(value)).filter(Number.isFinite);
 return dates.length?Math.max(...dates):NaN;
}
function sync(){
 if(pending)return pending;
 clearTimeout(retry);
 const url=new URL("./tv/",document.baseURI);
 url.searchParams.set("clock",Math.random().toString(36).slice(2));
 const begin=performance.now(), controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),6500);
 pending=fetch(url.href,{method:"HEAD",cache:"no-store",credentials:"same-origin",signal:controller.signal}).then(r=>{
  const elapsed=performance.now()-begin;
  const timestamp=parseHTTPDate(r.headers.get("Date"));
  if(!r.ok||!Number.isFinite(timestamp)||elapsed>6400)throw new Error("Clock response unavailable");
  // Fresh HTTP Date is rounded to seconds. Account for response transit,
  // then keep ticking from a monotonic timer, never from the device wall clock.
  anchorUTC=timestamp+Math.min(1200,elapsed*.5);
  anchorMono=performance.now();
  dispatchEvent(new Event("sakinah:tv-clock-sync"));
 }).catch(()=>{
  retry=setTimeout(sync,anchorUTC===null?12500:60000);
 }).finally(()=>{clearTimeout(timeout);pending=null});
 return pending;
}
window.SakinahTVClock={jordanNow};
addEventListener("online",sync);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)sync()});
setInterval(sync,syncEvery);
sync();
})();
