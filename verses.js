(() => {
"use strict";
const textURL="./quran-uthmani.txt.gz?v=5", timingURL="https://www.mp3quran.net/api/v3/ayat_timing";
const sha256="bf4f57b968d03f4131c070b1e285da9be0e0a108a21c910e872801ca273312c8";
let edition;
const offlineName="quran-offline-tracks-v1";
const timingFor=n=>timingURL+"?surah="+n+"&read=86";
async function timingResponse(n){
 if("caches" in window){try{const hit=await (await caches.open(offlineName)).match(timingFor(n));if(hit)return hit}catch{}}
 return getWithDeadline(timingFor(n));
}
async function getWithDeadline(url){
 const controller=new AbortController();
 const clock=setTimeout(()=>controller.abort(),14000);
 try{return await fetch(url,{signal:controller.signal})}finally{clearTimeout(clock)}
}
const timings=new Map();
async function openText(){
 const r=await getWithDeadline(textURL);
 if(!r.ok)throw Error("Quran text cannot be opened");
 const wire=new Uint8Array(await r.arrayBuffer());
 let raw=wire;
 if(wire[0]===31&&wire[1]===139){
  if(typeof DecompressionStream==="function"){
   try{raw=new Uint8Array(await new Response(new Blob([wire]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())}
   catch{raw=window.fflate.gunzipSync(wire)}
  }else{raw=window.fflate.gunzipSync(wire)}
 }
 // Verify the original Tanzil download before ever showing its contents.
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",raw)),x=>x.toString(16).padStart(2,"0")).join("");
 if(hash!==sha256)throw Error("Quran text checksum mismatch");
 const chapter=Array.from({length:115},()=>[null]);
 let count=0;
 for(const line of new TextDecoder("utf-8",{fatal:true}).decode(raw).split(/\r?\n/)){
  const match=/^(\d+)\|(\d+)\|(.+)$/.exec(line);
  if(!match)continue;
  const s=Number(match[1]),a=Number(match[2]);
  if(!chapter[s]||s===0||a!==chapter[s].length)throw Error("Unexpected Quran text numbering");
  chapter[s].push(match[3]);count++;
 }
 if(count!==6236||chapter.slice(1).some(s=>s.length<=1)||chapter[1].length!==8)throw Error("Incomplete Quran text");
 return chapter;
}
function verses(){return edition||(edition=openText().catch(error=>{edition=null;throw error}))}
async function getTrack(n){
 if(!Number.isInteger(n)||n<1||n>114)throw Error("Invalid surah");
 if(timings.has(n))return timings.get(n);
 const request=(async()=>{
  const [all,r]=await Promise.all([verses(),timingResponse(n)]);
  if(!r.ok)throw Error("Timing unavailable");
  const rows=await r.json();if(!Array.isArray(rows))throw Error("Bad timing payload");
  const originals=all[n],firstVerse=all[1][1],prefixed=n!==1&&n!==9&&originals[1].startsWith(firstVerse+" ");
  const seen=new Set(),out=[];let lastStart=-1,lastVerse=0;
  for(const row of rows){
   const ayah=Number(row.ayah),start=Number(row.start_time),end=Number(row.end_time);
   if(!Number.isInteger(ayah)||ayah<0||ayah>=originals.length||!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||start<lastStart||seen.has(ayah))throw Error("Unexpected timing sequence");
   seen.add(ayah);lastStart=start;
   if(ayah>0&&ayah!==++lastVerse)throw Error("Verse timing order mismatch");
   if(ayah===0&&!prefixed)continue;
   const text=ayah===0?firstVerse:ayah===1&&prefixed?originals[ayah].slice(firstVerse.length+1):originals[ayah];
   out.push({ayah,start,end,text});
  }
  if(lastVerse!==originals.length-1||!out.length)throw Error("Incomplete timing track");
  return out;
 })().catch(error=>{timings.delete(n);throw error});
 timings.set(n,request);return request;
}
function atTime(rows,millis){
 if(!rows||!Number.isFinite(millis))return null;
 let low=0,high=rows.length-1,found=-1;
 while(low<=high){const mid=(low+high)>>1;if(rows[mid].start<=millis){found=mid;low=mid+1}else high=mid-1}
 return found>=0&&millis<rows[found].end?rows[found]:null;
}
window.SakinahVerses={getTrack,atTime,timingFor,offlineName};
})();
