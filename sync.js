// Guarda tudo neste aparelho e sincroniza com um repositório privado do GitHub.
//   dados.json             meses e agenda
//   historico/AAAA-MM.json registros de alterações
// Cada documento local é {d: versão atual, b: última versão vista no GitHub}.
// Com as duas dá para juntar, item por item, o que mudou aqui com o que mudou em outro aparelho.
const Sync=(()=>{
  const API='https://api.github.com',K='financas:';
  const DONO=location.hostname.endsWith('.github.io')?location.hostname.slice(0,-10):'lgnobis',REPO='financas-dados';
  const base=`${API}/repos/${DONO}/${REPO}`,DADOS='dados.json';

  // ---- comparar e juntar
  const can=x=>Array.isArray(x)?'['+x.map(can).join()+']':x&&typeof x==='object'?'{'+Object.keys(x).sort().filter(k=>x[k]!==undefined).map(k=>JSON.stringify(k)+':'+can(x[k])).join()+'}':JSON.stringify(x)??'null';
  const igual=(a,b)=>a===b||can(a)===can(b),obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),lista=x=>Array.isArray(x)&&x.every(i=>obj(i)&&'id'in i);
  // b: como era antes; l: como ficou aqui; r: como ficou lá. Se os dois mudaram a mesma coisa, vale l
  function junta(b,l,r){
    if(igual(l,r)||igual(b,r))return l;if(igual(b,l))return r;
    if(lista(l)&&lista(r)){
      const M=x=>new Map((lista(x)?x:[]).map(i=>[i.id,i])),B=M(b),L=M(l),R=M(r),s=[];
      for(const id of new Set([...L.keys(),...R.keys()])){
        const x=B.get(id),y=L.get(id),z=R.get(id);
        if(y&&z)s.push(junta(x,y,z));else if(!(x&&igual(x,y||z)))s.push(y||z); // some só o que foi excluído de um lado e não mexido no outro
      }
      return s;
    }
    if(obj(l)&&obj(r)){const o={};for(const k of new Set([...Object.keys(l),...Object.keys(r)]))o[k]=junta(obj(b)?b[k]:undefined,l[k],r[k]);return o}
    return l;
  }

  // ---- neste aparelho
  const docs={},guarda=(k,v)=>{try{v===undefined?localStorage.removeItem(K+k):localStorage.setItem(K+k,typeof v==='string'?v:JSON.stringify(v));return true}catch(e){return false}},le=k=>{try{return JSON.parse(localStorage.getItem(K+k))}catch(e){return null}};
  let chave='',meta={},ouve={},limpa=(p,d)=>d,cheio=false;
  const poe=p=>{cheio=!guarda('d:'+p,docs[p])},arquivo=p=>p.startsWith('historico/')?`historico/${p.slice(10,17)}.json`:DADOS;
  const sujo=p=>!igual(docs[p].d,docs[p].b),sujos=()=>Object.keys(docs).filter(sujo),clone=x=>structuredClone(x);

  // ---- GitHub
  class Falha extends Error{constructor(tipo,st){super(tipo);this.tipo=tipo;this.st=st}}
  const b64=s=>{const u=new TextEncoder().encode(s);let r='';for(let i=0;i<u.length;i+=32768)r+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(r)},deB64=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
  async function pede(url,op={},k=chave){
    let r;const c=new AbortController(),t=setTimeout(()=>c.abort(),20000);
    try{r=await fetch(url,{cache:'no-store',...op,signal:c.signal,headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+k,...op.headers}})}catch(e){throw new Falha('offline')}finally{clearTimeout(t)}
    if(r.status===401)throw new Falha('chave',401);
    if((r.status===403||r.status===429)&&(r.headers.get('x-ratelimit-remaining')==='0'||r.headers.get('retry-after')))throw new Falha('limite',r.status);
    if(r.status===403)throw new Falha(op.method==='PUT'?'gravar':'chave',403);
    if(r.status>=500)throw new Falha('offline',r.status);
    return r;
  }
  async function conteudo(r,url){const j=await r.json();let t=j.content?deB64(j.content):'';if(!t&&j.size)t=await(await pede(url,{headers:{Accept:'application/vnd.github.raw+json'}})).text();return{sha:j.sha,docs:t.trim()?JSON.parse(t).docs||{}:{}}}
  const recentes=new Map(); // versões que este aparelho acabou de substituir: o GitHub pode devolvê-las por alguns segundos
  async function baixa(f,tudo){ // devolve os documentos do arquivo, ou null se nada mudou desde a última vez (com tudo, devolve sempre)
    const m=!tudo&&meta[f]||{},url=`${base}/contents/${f}`,r=await pede(url,{headers:m.etag?{'If-None-Match':m.etag}:{}});
    if(r.status===304){m.em=Date.now();return null}if(r.status===404){meta[f]={};return{}}
    if(!r.ok)throw new Falha('erro',r.status);
    const x=await conteudo(r,url);if(!tudo&&recentes.get(x.sha)>Date.now()-60000)return null;
    meta[f]={sha:x.sha,etag:r.headers.get('etag')||'',em:Date.now()};guarda('meta',meta);return x.docs;
  }
  const APARELHO=/iPhone|iPad/.test(navigator.userAgent)?'iPhone/iPad':/Android/.test(navigator.userAgent)?'Android':'computador';

  async function sincroniza(f){
    for(let volta=0;volta<6;volta++){
      const hist=f!==DADOS,daqui=()=>Object.keys(docs).filter(p=>arquivo(p)===f),m=meta[f]||{};
      // com mudança pendente e versão recém-conferida, envia direto; se outro aparelho gravou antes, o GitHub recusa e a volta seguinte junta tudo
      const direto=!volta&&!hist&&m.sha&&Date.now()-(m.em||0)<20000&&daqui().some(sujo);
      let R=direto?null:await baixa(f,hist);const lido=R;
      if(!R)R=Object.fromEntries(daqui().filter(p=>docs[p].b!==undefined&&docs[p].b!==null).map(p=>[p,docs[p].b]));
      const saida={},veio=[];
      for(const p of new Set([...Object.keys(R),...daqui()])){
        const e=docs[p],r=R[p];
        if(hist){saida[p]=e?e.d:r;continue}
        const n=limpa(p,!e?r:r===undefined?e.d:junta(e.b??undefined,e.d,r));saida[p]=n;
        if(!e||!igual(n,e.d)){docs[p]={d:clone(n),b:r};veio.push(p);poe(p)}else if(lido){e.b=r;poe(p)}
      }
      if(veio.length)ouve.muda?.(veio);
      if(igual(saida,R)){if(hist)fecha(saida);return}
      const foto=clone(saida),corpo=JSON.stringify({message:`${new Date().toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})} · ${APARELHO}`,content:b64(JSON.stringify({app:'financas',versao:1,docs:foto})),...(meta[f]?.sha?{sha:meta[f].sha}:{})});
      const r=await pede(`${base}/contents/${f}`,{method:'PUT',body:corpo,keepalive:document.hidden&&corpo.length<60000});
      if(r.status===409||r.status===422){meta[f]={sha:meta[f]?.sha};if(volta)await new Promise(ok=>setTimeout(ok,500*volta+Math.random()*400));continue}
      if(!r.ok)throw new Falha(r.status===404?'gravar':'erro',r.status);
      const j=await r.json();if(meta[f]?.sha)recentes.set(meta[f].sha,Date.now());recentes.delete(j.content.sha);
      meta[f]={sha:j.content.sha,etag:'',em:Date.now()};guarda('meta',meta);
      if(hist)fecha(foto);else for(const p in foto)if(docs[p]){docs[p].b=foto[p];poe(p)}
      return;
    }
    throw new Falha('erro',409);
  }
  // registro de histórico já enviado: fica no aparelho só o de hoje
  function fecha(foto){const n=new Date(),h=`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;for(const p in foto)if(docs[p]){docs[p].b=foto[p];if(!sujo(p)&&p.slice(10,20)<h){delete docs[p];guarda('d:'+p)}else poe(p)}}

  let indo=null,quer=false,tempo,situ={tipo:'',quando:0},espera=0;
  const diz=t=>{situ={tipo:t,quando:t==='ok'?Date.now():situ.quando};ouve.estado?.(t)};
  function agora(){
    clearTimeout(tempo);if(!chave)return Promise.resolve();if(indo){quer=true;return indo}
    if(sujos().length)diz('indo');
    return indo=(async()=>{
      try{do{quer=false;await sincroniza(DADOS);for(const f of new Set(sujos().map(arquivo)))if(f!==DADOS)await sincroniza(f)}while(quer||sujos().length);espera=0;guarda('visto',1);diz('ok')}
      catch(e){if(!(e instanceof Falha))console.error(e);espera=Math.min(300000,(espera||5000)*2);diz(e.tipo||'erro')}
      finally{indo=null}
    })();
  }
  const logo=ms=>{clearTimeout(tempo);tempo=setTimeout(agora,ms)};
  let ultima=0;const olha=()=>{if(document.hidden||!chave||Date.now()-ultima<Math.max(10000,situ.tipo==='chave'?600000:espera))return;ultima=Date.now();agora()};

  return{junta,igual,DONO,REPO,docs,agora,sujos,
    get situ(){return situ},get cheio(){return cheio},get chave(){return chave},conectado:()=>!!chave,visto:()=>!!le('visto'),
    abre(op){
      ouve=op;limpa=op.limpa;chave=localStorage.getItem(K+'chave')||'';meta=le('meta')||{};
      for(const k of Object.keys(localStorage))if(k.startsWith(K+'d:')){const v=le(k.slice(K.length));if(v?.d)docs[k.slice(K.length+2)]=v}
      setInterval(olha,2000);
      document.addEventListener('visibilitychange',()=>{if(document.hidden){if(sujos().length)agora()}else{ultima=0;olha()}});
      addEventListener('online',()=>{espera=0;agora()});addEventListener('offline',()=>{if(chave)diz('offline')});
      addEventListener('storage',e=>{ // outra aba deste navegador gravou
        if(e.key===K+'chave'||e.key===null)return location.reload();
        if(!e.key?.startsWith(K+'d:')||!e.newValue)return;const p=e.key.slice(K.length+2),v=le('d:'+p);if(!v)return;
        const mudou=!igual(docs[p]?.d,v.d);docs[p]=v;if(mudou)ouve.muda?.([p]);
      });
    },
    set(p,d){docs[p]={d:clone(d),b:docs[p]?.b};poe(p);if(cheio)ouve.estado?.('cheio');else if(chave&&situ.tipo!=='offline')diz('indo');logo(1500)},
    // confere a chave antes de guardar: ela precisa abrir o repositório certo, e ele precisa ser privado
    async conecta(k){
      const r=await pede(base,{},k);if(r.status===404)throw new Falha('repo');if(!r.ok)throw new Falha('erro',r.status);
      if(!(await r.json()).private)throw new Falha('publico');
      const c=await pede(`${base}/contents/`,{},k);if(!c.ok&&c.status!==404)throw new Falha('chave');
      chave=k;guarda('chave',k);navigator.storage?.persist?.().catch(()=>{});espera=0;await agora();return situ.tipo;
    },
    sai(){for(const k of Object.keys(localStorage))if(k.startsWith(K))localStorage.removeItem(k);location.reload()},
    async historico(n){ // os n blocos mais recentes, do GitHub e deste aparelho
      const r=await pede(`${base}/contents/historico`),nomes=r.ok?(await r.json()).map(x=>x.name).filter(x=>/^\d{4}-\d\d\.json$/.test(x)).sort().reverse():[],m=new Map();
      for(const x of nomes){if(m.size>=n)break;const u=`${base}/contents/historico/${x}`,q=await pede(u);if(q.ok)for(const[p,d]of Object.entries((await conteudo(q,u)).docs))m.set(p.slice(10),d)}
      return[...m].map(([id,d])=>({id,d})).sort((a,b)=>b.d.ini-a.d.ini).slice(0,n);
    },
    async antesDe(dia){ // dados.json como estava antes de AAAA-MM-DD começar
      const[a,m,d]=dia.split('-').map(Number),ate=new Date(+new Date(a,m-1,d)-1000).toISOString().replace(/\.\d+/,'');
      const r=await pede(`${base}/commits?path=${DADOS}&until=${ate}&per_page=1`),l=r.ok?await r.json():[];if(!l.length)return null;
      const u=`${base}/contents/${DADOS}?ref=${l[0].sha}`,q=await pede(u);if(!q.ok)return null;return(await conteudo(q,u)).docs;
    }};
})();
