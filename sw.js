const version="sakinah-shell-v3",files=["./","./index.html","./style.css?v=3","./app.js?v=3","./surahs.js?v=3","./verses.js?v=3","./fflate.min.js?v=3","./quran-uthmani.txt.gz?v=3","./icon.svg","./icon-192.png","./icon-512.png","./manifest.webmanifest"];
self.addEventListener("install",e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files.map(url=>new Request(url,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("sakinah-")&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=="GET"||u.origin!==location.origin||!u.pathname.startsWith(new URL(self.registration.scope).pathname))return;
 const cached=()=>caches.open(version).then(c=>c.match(e.request).then(hit=>hit||(e.request.mode==="navigate"?c.match("./index.html"):Response.error())));
 e.respondWith(e.request.mode==="navigate"?fetch(e.request,{cache:"no-store"}).catch(cached):fetch(e.request).catch(cached));
});
