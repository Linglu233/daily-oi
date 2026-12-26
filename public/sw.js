const CACHE='dailyoi-v1.4.0';
const FILES=['/','/index.html','/app.mjs','/core.mjs','/knowledge.mjs','/styles.css','/bank.json','/difficulties.json','/catalog-manifest.json','/atlas.json','/atlas-ui.mjs','/catalog.mjs','/summaries.mjs','/competition.mjs','/contests.json','/node-coverage.csv','/icon.svg','/manifest.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==self.location.origin||u.pathname.startsWith('/api/')||e.request.method!=='GET')return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}return r;}).catch(()=>caches.match(e.request).then(r=>r||Response.error())));});
