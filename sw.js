const prefix='gimmy-music-shell-', build=12, version=prefix+'v'+build;
const root=new URL('./',self.location.href).href;
const files=['index.html','icon-192.png','icon-512.png','manifest.webmanifest'].map(f=>root+f);
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(version);
 await cache.addAll(files.map(url=>new Request(url,{cache:'reload'})));
 const page=await cache.match(files[0]);
 if(!page||!(await page.text()).includes('<meta name="gm-build" content="'+build+'">')){
   await caches.delete(version);throw Error('Release not ready')
 }
 await self.skipWaiting();
})()));
self.addEventListener('message',e=>{
 if(e.data==='gm-version')e.ports[0]?.postMessage({build,notes:'自動重試、最近播放快取和單一搜尋結果預載，可在下載設定調整。'})
});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const n of await caches.keys())if(n.startsWith(prefix)&&n!==version)await caches.delete(n);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url), path=u.origin+u.pathname;
 if(e.request.method!=='GET'||!path.startsWith(root))return;
 const main=path===root||path===files[0];
 if(!main&&!files.includes(path))return;
 e.respondWith((async()=>{
   const cache=await caches.open(version);
   const cached=await cache.match(main?files[0]:path);
   if(cached)return cached;
   if(u.searchParams.has('offline'))return Response.error();
   return fetch(e.request);
 })());
});