/* 산림 지도 서비스 워커: 앱 파일과 지도 타일을 저장해 인터넷이 약해도 열리게 함 */
const APP='app-v5',TILES='tiles-v1';
const SHELL=['./','index.html','config.js?v=5','maps.js?v=5','app.js?v=5','app.css?v=5','lib/leaflet.js','lib/leaflet.css','lib/jszip.min.js','manifest.json','icon-180.png','icon-192.png'];
const TILE_HOSTS=/arcgisonline\.com|tile\.openstreetmap\.org|opentopomap\.org/;
self.addEventListener('install',e=>{e.waitUntil(caches.open(APP).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==APP&&k!==TILES&&k.startsWith('app-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
let puts=0;
async function trim(c){const ks=await c.keys();if(ks.length>20000)for(const k of ks.slice(0,2000))await c.delete(k)}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET')return;
  if(TILE_HOSTS.test(u.hostname)){
    e.respondWith(caches.open(TILES).then(async c=>{
      const hit=await c.match(e.request.url);if(hit)return hit;
      try{const r=await fetch(e.request);if(r.ok||r.type==='opaque'){c.put(e.request.url,r.clone());if(++puts%200===0)trim(c)}return r}
      catch(err){return new Response('',{status:504})}
    }));
    return;
  }
  if(u.origin===location.origin){
    e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cl=r.clone();caches.open(APP).then(c=>c.put(e.request,cl))}return r})
      .catch(()=>caches.match(e.request,{ignoreSearch:false}).then(r=>r||caches.match('index.html'))));
  }
});
