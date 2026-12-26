// Service worker: la app se instala (PWA) y abre sin conexión. Network-first para el código (siempre la versión
// más nueva cuando hay internet) y cache-first para las ilustraciones, que no cambian.
// __BUILD__ is replaced by the commit on deploy, so every release installs a fresh cache.
const CACHE='loteria-__BUILD__';
const CORE=['./','index.html','tv.html','style.css','art.css','tv.css','app.js','tv.js','engine.js','deck.js','net.js','items.js','basta.js','parchis.js','ultima.js','b21.js','drink.js','icons.js','access.js','access-gate.js','vendor/peerjs.min.js','vendor/qrcode.js','manifest.webmanifest','icon.svg','icon-maskable.svg',...Array.from({length:54},(_,i)=>'art/carta-'+String(i+1).padStart(2,'0')+'.webp')];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.includes('/api/'))return;
 if(u.pathname.includes('/art/')){e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{const c=res.clone();caches.open(CACHE).then(k=>k.put(e.request,c));return res})));return}
 // no-cache: always revalidate with the server so HTML/JS/CSS never come stale from the HTTP cache.
 e.respondWith(fetch(e.request,{cache:'no-cache'}).then(res=>{if(res.ok){const c=res.clone();caches.open(CACHE).then(k=>k.put(e.request,c))}return res}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
