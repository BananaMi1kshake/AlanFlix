// No external media, API responses, accounts or private data are cached.
const CACHE='alanflix-ui-v1';
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE)));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('alanflix-ui-')&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==self.location.origin)return;
 if(r.mode==='navigate'){event.respondWith(fetch(r).catch(()=>new Response('<!doctype html><meta name="viewport" content="width=device-width"><title>AlanFlix offline</title><body style="background:#111116;color:white;font:18px system-ui;padding:24px"><h1>AlanFlix is offline</h1><p>Connect to the internet to browse or open your cloud library.</p><button onclick="location.reload()">Try again</button></body>',{headers:{'Content-Type':'text/html; charset=utf-8'}})));return;}
 if(!u.pathname.startsWith(new URL('./assets/',self.location.href).pathname)||!/-[a-zA-Z0-9_-]{6,}\.(js|css)$/.test(u.pathname))return;
 event.respondWith(caches.open(CACHE).then(async cache=>{const hit=await cache.match(r);if(hit)return hit;const response=await fetch(r);if(response.ok)await cache.put(r,response.clone());return response;}));
});
