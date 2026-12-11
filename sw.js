const version="sakinah-shell-v28",files=["./","./index.html","./style.css?v=15","./app.js?v=19","./update-gate.js?v=1","./tv/","./tv/index.html","./tv/tv.css?v=5","./tv/remote.js?v=7","./tv/prayer.css?v=4","./tv/prayer.js?v=6","./tv/prayer-amman.json?v=1","./tv/opening.css?v=1","./tv/opening.js?v=2","./tv/clock.js?v=1","./olc.js?v=10","./home.js?v=10","./surahs.js?v=5","./verses.js?v=5","./fflate.min.js?v=5","./quran-uthmani.txt.gz?v=5","./icon.svg","./icon-192.png","./icon-512.png","./manifest.webmanifest"];
self.addEventListener("install",e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files.map(url=>new Request(url,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("sakinah-")&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
const offlineName="quran-offline-tracks-v1";
async function listenOffline(req){
 let saved;
 try{saved=await (await caches.open(offlineName)).match(req.url)}catch{}
 if(!saved)return fetch(req);
 const range=req.headers.get("range");
 if(!range)return saved;
 const m=/^bytes=(\d*)-(\d*)$/i.exec(range.trim());
 const blob=await saved.blob(),total=blob.size;
 const start=m?(m[1]?Number(m[1]):Math.max(0,total-Number(m[2]))):total;
 const end=m&&m[1]&&m[2]?Math.min(total-1,Number(m[2])):total-1;
 if(!m||!Number.isSafeInteger(start)||start>=total||end<start)return new Response(null,{status:416,headers:{"Content-Range":`bytes */${total}`}});
 return new Response(blob.slice(start,end+1),{status:206,headers:{
  "Content-Type":blob.type||"audio/mpeg","Content-Length":String(end-start+1),"Accept-Ranges":"bytes",
  "Content-Range":`bytes ${start}-${end}/${total}`
 }});
}
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url);
 if(e.request.method==="GET"&&u.origin==="https://cdn.mp3quran.net"&&/^\/audio\/nasser-qatami\/r1\/\d{3}\.mp3$/.test(u.pathname)){e.respondWith(listenOffline(e.request));return}
 if(e.request.method!=="GET"||u.origin!==location.origin||!u.pathname.startsWith(new URL(self.registration.scope).pathname))return;
 const cached=()=>caches.open(version).then(c=>c.match(e.request).then(hit=>hit||(e.request.mode==="navigate"?c.match(u.pathname.startsWith(new URL("./tv/",self.registration.scope).pathname)?"./tv/":"./index.html"):Response.error())));
 e.respondWith(e.request.mode==="navigate"?fetch(e.request,{cache:"no-store"}).catch(cached):fetch(e.request).catch(cached));
});
