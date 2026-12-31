// Abre sem internet: tenta a rede primeiro e, se ela falhar ou demorar, usa a cópia guardada no aparelho.
// Os dados (api.github.com) não passam por aqui; quem cuida deles é o sync.js.
const V='financas-2',ARQ=['./','app.js','sync.js','qr.js','manifest.webmanifest','fontes/inter.woff2','fontes/inter-tight.woff2','icones/192.png','icones/512.png'];
addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(ARQ.map(u=>new Request(u,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(k=>k.startsWith('financas-')&&k!==V).map(k=>caches.delete(k)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(registration.scope))return;
  const k=r.mode==='navigate'?new URL('./',registration.scope).href:u.origin+u.pathname;
  e.respondWith((async()=>{
    const c=await caches.open(V),tem=await c.match(k),rede=fetch(k,{cache:'no-cache'}).then(x=>{if(x.ok)c.put(k,x.clone());return x});
    if(!tem)return rede;rede.catch(()=>{});
    return Promise.race([rede.then(x=>x.ok?x:tem).catch(()=>tem),new Promise(ok=>setTimeout(()=>ok(tem.clone()),2500))]);
  })());
});
