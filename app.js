'use strict';
{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const MES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'],M3=MES.map(m=>m.slice(0,3));
const CATS=['Moradia','Contas da Casa','Alimentação','Transporte','Saúde','Academia & Bem-Estar','Estudos & Assinaturas','Lazer & Restaurantes','Outros'];
const SUBS=['Alimentação','Transporte','Saúde','Lazer','Compras','Assinaturas','Casa','Outros'],STAT=['Pendente','Em andamento','Concluído'];
const R=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),N=v=>v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}),P=(a,b)=>(b?Math.round(a/b*100):0)+'%';
const cent=v=>Math.round(v*100)/100,soma=l=>cent(l.reduce((s,x)=>s+(+x.v||0),0)),novoId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
// "1.234,56", "1234.56" e "R$ 80" viram número; texto inválido vira null
const num=s=>{s=String(s).replace(/[R$\s\u00a0]/g,'');if(s==='')return 0;if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');return /^\d+(\.\d*)?$|^\.\d+$/.test(s)?cent(+s):null};

// Um documento por mês: meses/2027-01 (dinheiro) e agenda/2027-01
let ano=new Date().getFullYear(),mes=new Date().getMonth()+1,D={},pronto=false,verG=false,verS=false,diaSel=0,edit=null;
const cod=(a,m)=>{const k=a*12+m-1;return Math.floor(k/12)+'-'+String(k%12+1).padStart(2,'0')},pm=(m,a=ano)=>'meses/'+cod(a,m),pa=()=>'agenda/'+cod(ano,mes);
const modelo=()=>({salario:{bruto:0,aux:0,extra:0,rendas:[],desc:['INSS / Previdência Oficial','IRRF (Imposto de Renda)','Previdência Complementar','Plano de Saúde (em folha)','Empréstimo Consignado'].map((d,i)=>({id:'d'+(i+1),d,v:0}))},
  gastos:[['Aluguel + Condomínio + IPTU',0,'Fixo'],['Energia Elétrica',1,'Variável'],['Internet Fibra + Celular',1,'Fixo'],['Supermercado e Feira',2,'Variável'],['Combustível / Transporte / Apps',3,'Variável'],['Restaurantes, Cafés e Lazer',7,'Variável']].map(([d,c,t],i)=>({id:'g'+(i+1),on:true,d,c:CATS[c],t,v:0,dia:0,o:''})),cartao:[]});
const vazio=p=>p.startsWith('agenda')?{ev:[],metas:[],nota:''}:modelo();
const tx=v=>String(v??''),nu=v=>Number.isFinite(+v)?cent(Math.max(0,+v)):0,it=v=>Math.max(0,Math.trunc(+v)||0),li=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
const norm=(p,d)=>{ // garante campos e tipos, venha o dado do GitHub, deste aparelho ou de um backup
  d=d||{};const s=d.salario||{};
  if(p.startsWith('agenda'))return{ev:li(d.ev).map(x=>({id:tx(x.id),dia:it(x.dia),t:tx(x.t),urg:!!x.urg,ok:!!x.ok})),metas:li(d.metas).map(x=>({id:tx(x.id),t:tx(x.t),st:it(x.st)%3})),nota:tx(d.nota)};
  return{salario:{bruto:nu(s.bruto),aux:nu(s.aux),extra:nu(s.extra),rendas:li(s.rendas).map(x=>({id:tx(x.id),d:tx(x.d),v:nu(x.v)})),desc:li(s.desc).map(x=>({id:tx(x.id),d:tx(x.d),v:nu(x.v)}))},
    gastos:li(d.gastos).map(x=>({id:tx(x.id),on:!!x.on,d:tx(x.d),c:tx(x.c),t:x.t==='Fixo'?'Fixo':'Variável',v:nu(x.v),dia:Math.min(31,it(x.dia)),o:tx(x.o)})),
    cartao:li(d.cartao).map(x=>({id:tx(x.id),on:!!x.on,d:tx(x.d),v:nu(x.v),s:tx(x.s),dt:tx(x.dt),o:tx(x.o),n:it(x.n)||1,k:it(x.k)||1,g:tx(x.g)}))};
};
const anoTem=a=>MES.some((_,i)=>D[pm(i+1,a)]);

function conta(d){
  const s=d.salario,on=d.gastos.filter(g=>g.on),ca=d.cartao.filter(c=>c.on),cartao=soma(ca);
  const itens=[...on,{c:'Cartão',t:'Variável',v:cartao}],fix=soma(itens.filter(i=>i.t==='Fixo')),vari=soma(itens.filter(i=>i.t!=='Fixo'));
  const desc=soma(s.desc),mais=cent(s.aux+s.extra+soma(s.rendas)),liq=cent(s.bruto-desc),renda=cent(liq+mais),gastos=cent(fix+vari);
  return{bruto:s.bruto,desc,mais,liq,renda,cartao,compras:ca.filter(c=>c.v>0).length,fix,vari,gastos,sobra:cent(renda-gastos),paus:soma([...d.gastos,...d.cartao].filter(x=>!x.on)),itens};
}
function contaAno(){const t={itens:[]};for(let m=1;m<=12;m++){const d=D[pm(m)];if(!d)continue;const c=conta(d);for(const k in c)t[k]=k==='itens'?t.itens.concat(c.itens):cent((t[k]||0)+c[k])}return t}

// ---- salvar: grava neste aparelho na hora; o sync.js envia ao GitHub em seguida
const hist=[],fut=[],dado=p=>/^(meses|agenda)\//.test(p);
let barraVis=true;
function salvaHist(){try{sessionStorage.setItem('financas:hist',JSON.stringify({h:hist.slice(-30),f:fut.slice(-30)}))}catch(e){try{sessionStorage.setItem('financas:hist',JSON.stringify({h:hist.slice(-10),f:fut.slice(-10)}))}catch(_){}}}
function abreHist(){try{const x=JSON.parse(sessionStorage.getItem('financas:hist')||'null');if(Array.isArray(x?.h))hist.push(...x.h.filter(i=>Array.isArray(i?.a)));if(Array.isArray(x?.f))fut.push(...x.f.filter(i=>Array.isArray(i?.a)))}catch(e){}}
function poeHist(itens,rot){hist.push({a:itens,r:rot||'Alteração'});if(hist.length>60)hist.shift();fut.length=0;salvaHist();estado()}
function grava(p){Sync.set(p,dado(p)?norm(p,D[p]):D[p]);estado()}
const SITU={ok:'Tudo salvo',indo:'Salvando…',offline:'Sem internet: salvo neste aparelho',chave:'Conecte de novo ao GitHub',gravar:'A chave não permite gravar',limite:'GitHub ocupado: tento de novo em instantes',erro:'Ainda não foi para o GitHub',cheio:'Memória do navegador cheia: não feche a página'};
function estado(t){
  const s=Sync.cheio?'cheio':Sync.situ.tipo;$('estado').textContent=t||(!Sync.conectado()?'Não conectado':SITU[s]||(Sync.sujos().length?SITU.indo:'Sincronizando…'));
  $('estado').className=!t&&(s==='ok'||!s)&&Sync.conectado()?'ok':'';$('tenta').hidden=!['erro','offline','limite'].includes(s)||!Sync.sujos().length;
  const hd=!hist.length,fd=!fut.length,td=hd?'Nada para desfazer (Ctrl+Z)':`Desfazer (Ctrl+Z): ${hist[hist.length-1].r}`,tf=fd?'Nada para refazer (Ctrl+Y)':`Refazer (Ctrl+Y): ${fut[fut.length-1].r}`;
  $('desfaz').disabled=$('f-desfaz').disabled=hd;$('refaz').disabled=$('f-refaz').disabled=fd;
  $('desfaz').title=$('f-desfaz').title=td;$('refaz').title=$('f-refaz').title=tf;
  $('flut-desfaz').hidden=barraVis||!pronto||(hd&&fd);
  if($('conta-d').open)pintaConta();
}
function muda(ps,fn,msg,quieto){
  if(!pronto)return;
  const antes=ps.map(p=>[p,structuredClone(D[p]??vazio(p))]);
  for(const p of ps){D[p]??=vazio(p);fn(D[p],p);D[p]=norm(p,D[p]);grava(p)}
  let rot=msg?msg.replace(/\.$/,''):'';
  if(!rot){for(const[p,a]of antes){const l=difere(p,a,D[p]);if(l.length){rot=l[0];break}}}
  poeHist(antes.map(([p,a])=>[p,a,structuredClone(D[p])]),rot||'Alteração');
  if(!quieto)registra(antes);
  desenha();avisa(msg||(rot?rot+'.':'Alteração salva.'),'desfaz');
}
function desfaz(){
  if(!pronto)return;
  const it=hist.pop();if(!it)return;
  const antes=it.a.map(([p])=>[p,structuredClone(D[p]??vazio(p))]);
  for(const[p,era,ficou]of it.a){D[p]=norm(p,Sync.junta(ficou,era,D[p]??vazio(p)));grava(p)} // volta só o que esta alteração mudou
  fut.push(it);if(fut.length>60)fut.shift();salvaHist();
  registra(antes,'Desfeito. ');
  desenha();avisa(`Desfeito: ${it.r}.`,'refaz');
}
function refaz(){
  if(!pronto)return;
  const it=fut.pop();if(!it)return;
  const antes=it.a.map(([p])=>[p,structuredClone(D[p]??vazio(p))]);
  for(const[p,era,ficou]of it.a){D[p]=norm(p,Sync.junta(era,ficou,D[p]??vazio(p)));grava(p)}
  hist.push(it);if(hist.length>60)hist.shift();salvaHist();
  registra(antes,'Refeito. ');
  desenha();avisa(`Refeito: ${it.r}.`,'desfaz');
}
let tAviso,avisoAcao='desfaz';
function avisa(t,acao){
  $('aviso-t').textContent=t;
  const modo=acao===true?'desfaz':acao||'';
  avisoAcao=modo;$('aviso-d').hidden=!modo;
  if(modo)$('aviso-d').textContent=modo==='refaz'?'Refazer':'Desfazer';
  $('aviso').hidden=false;clearTimeout(tAviso);tAviso=setTimeout(()=>$('aviso').hidden=true,6000);
}
const alvo=fr=>{const l=[];for(let m=mes;m<=(fr?12:mes);m++)if(D[pm(m)])l.push(pm(m));return l},frente=()=>$('esc-fr').checked&&mes<12;
const ate=fr=>fr?`de ${MES[mes-1]} a dezembro`:`em ${MES[mes-1]}`;

// ---- histórico: cada abertura da página escreve o próprio registro do dia. As versões antigas dos dados são as do próprio GitHub
const d2=n=>String(n).padStart(2,'0'),hoje=()=>{const d=new Date();return`${d.getFullYear()}-${d2(d.getMonth()+1)}-${d2(d.getDate())}`};
let log=null;
function anota(l){
  const dia=hoje(),h=Date.now();if(!log||log.dia!==dia||log.itens.length>400)log={p:`historico/${dia}-${novoId()}`,dia,ini:h,itens:[]};
  log.itens.push(...l.map(x=>({h,...x})));D[log.p]={dia,ini:log.ini,itens:log.itens};grava(log.p);
}
function registra(antes,rot=''){
  const g=new Map();for(const[p,a]of antes)for(const t of difere(p,a,D[p])){if(!g.has(t))g.set(t,[]);g.get(t).push(p.slice(-7))}
  if(g.size)anota([...g].map(([t,m])=>({t:rot+t,m})));
}
const val=v=>v===''||v===0||v==null?'vazio':v;
function difere(p,a,b){
  const r=[],par=(x,y,novo,muda,fora)=>{const A=new Map(x.map(i=>[i.id,i])),B=new Set(y.map(i=>i.id));for(const n of y){const o=A.get(n.id);o?muda(o,n):novo(n)}for(const o of x)if(!B.has(o.id))fora(o)};
  if(p.startsWith('agenda')){
    par(a.ev,b.ev,n=>r.push(`Novo compromisso no dia ${n.dia}: ${n.t}`),(o,n)=>{if(o.ok!==n.ok)r.push(`Compromisso ${n.ok?'concluído':'reaberto'}: ${n.t}`);if(o.urg!==n.urg)r.push(`${n.t}: ${n.urg?'marcado como urgente':'deixou de ser urgente'}`)},o=>r.push(`Compromisso excluído do dia ${o.dia}: ${o.t}`));
    par(a.metas,b.metas,n=>r.push(`Nova meta: ${n.t}`),(o,n)=>{if(o.st!==n.st)r.push(`Meta "${n.t}": ${STAT[o.st]} → ${STAT[n.st]}`)},o=>r.push(`Meta excluída: ${o.t}`));
    if(a.nota!==b.nota)r.push('Anotações do mês alteradas');return r;
  }
  for(const[k,n]of[['bruto','Salário bruto'],['aux','Auxílios'],['extra','13º, férias e extras']])if(a.salario[k]!==b.salario[k])r.push(`${n}: ${N(a.salario[k])} → ${N(b.salario[k])}`);
  const NOME={c:'categoria',s:'subcategoria',t:'tipo',dia:'dia do vencimento',dt:'data',o:'observação'};
  for(const[x,y,n]of[[a.salario.rendas,b.salario.rendas,'Nova renda'],[a.salario.desc,b.salario.desc,'Novo desconto'],[a.gastos,b.gastos,'Novo gasto'],[a.cartao,b.cartao,'Nova compra no cartão']])
    par(x,y,i=>r.push(`${n}: ${i.d} (${N(i.v)})`),(o,i)=>{
      if(o.d!==i.d)r.push(`Renomeado: ${o.d} → ${i.d}`);if(o.v!==i.v)r.push(`${i.d}: ${N(o.v)} → ${N(i.v)}`);
      if(!!o.on!==!!i.on)r.push(`${i.d}: ${i.on?'voltou a contar':'pausado'}`);
      for(const k in NOME)if((o[k]??'')!==(i[k]??''))r.push(`${i.d}, ${NOME[k]}: ${val(o[k])} → ${val(i[k])}`);
    },o=>r.push(`Excluído: ${o.d} (${N(o.v)})`));
  return r;
}
const faixa=m=>{m=[...new Set(m)].sort();const i=x=>+x.slice(0,4)*12+ +x.slice(5)-1,n=(x,y)=>M3[+x.slice(5)-1]+(y?'/'+x.slice(0,4):''),u=m[m.length-1];if(!m.length)return'';if(m.length===1)return n(u,1);return i(u)-i(m[0])===m.length-1?`${n(m[0],m[0].slice(0,4)!==u.slice(0,4))} a ${n(u,1)}`:m.map(x=>n(x,1)).join(', ')};
let hDocs=[],hN=40,hPede='',volta=null;
async function leHist(){
  let l;try{l=await Sync.historico(hN)}catch(e){avisa('Sem conexão com o GitHub: mostrando só o histórico de hoje neste aparelho.');return}
  hDocs=l;pintaHist();
}
function registros(){
  const m=new Map(hDocs.map(x=>[x.id,x.d]));for(const p in D)if(p.startsWith('historico/'))m.set(p.slice(10),D[p]);
  return[...m.values()].flatMap(d=>li(d.itens).map(x=>({dia:tx(d.dia),h:+x.h||0,t:tx(x.t),m:(Array.isArray(x.m)?x.m:[]).map(tx).filter(y=>/^\d{4}-\d\d$/.test(y))}))).sort((a,b)=>b.h-a.h);
}
function pintaHist(){
  const q=$('h-busca').value.trim().toLowerCase(),g=new Map();
  for(const x of registros()){const f=faixa(x.m);if(q&&!(x.t+' '+f).toLowerCase().includes(q))continue;if(!g.has(x.dia))g.set(x.dia,{l:[],a:new Set()});const d=g.get(x.dia);d.l.push({...x,f});x.m.forEach(y=>d.a.add(y.slice(0,4)))}
  $('h-lista').innerHTML=[...g].map(([dia,d])=>{const[y,m,k]=dia.split('-').map(Number);return`<section><h3>${esc(new Date(y,m-1,k).toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'}))}${[...d.a].map(a=>{const c=dia+'~'+a;return`<button class="lk" data-volta="${esc(c)}">${hPede===c?`Confirmar: voltar ${esc(a)} ao que era antes deste dia`:`Restaurar ${esc(a)} de antes deste dia`}</button>`}).join('')}</h3><ul>${d.l.map(x=>`<li><small>${new Date(x.h).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</small><span>${esc(x.t)}</span><small>${esc(x.f)}</small></li>`).join('')}</ul></section>`}).join('')||`<p style="padding:24px 0;color:var(--mut)">${q?'Nada encontrado nos registros carregados.':'Nada por aqui ainda. Cada mudança que você fizer aparece nesta lista, com dia e hora.'}</p>`;
  $('h-mais').hidden=hDocs.length<hN;
}
// troca documentos inteiros (versão antiga ou backup); dá para desfazer
function repoe(docs,texto){
  const m=new Map(docs.filter(x=>/^(meses|agenda)\/\d{4}-(0[1-9]|1[0-2])$/.test(x.p)).map(x=>[x.p,norm(x.p,x.d)]));if(!m.size)return false;
  muda([...m.keys()],(d,p)=>{for(const k in d)delete d[k];Object.assign(d,m.get(p))},texto,true);
  anota([{t:texto,m:[...m.keys()].filter(p=>p[0]==='m').map(p=>p.slice(-7))}]);return true;
}
async function baixa(nome,data){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=nome;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}

// ---- desenho
let tD=0,adiado=false;
function desenha(){if(!tD)tD=setTimeout(()=>{tD=0;pinta()},0)}
function pinta(){
  const f=document.activeElement;
  if(f?.classList.contains('val')&&f.value!==f.defaultValue){adiado=true;return}
  adiado=false;const id=f?.id;
  pintaTopo();
  const tem=anoTem(ano);$('visao').hidden=!tem;$('vazio').hidden=tem||!pronto;$('nav').className=tem&&mes?'':'so-h';$('lanca').hidden=!tem||!pronto;$('blocos').classList.toggle('um',!mes);
  document.querySelectorAll('.v-mes').forEach(e=>e.hidden=!tem||!mes);document.querySelectorAll('.v-ano').forEach(e=>e.hidden=!tem||!!mes);
  if(!tem)pintaVazio();else{pintaCats();if(mes){pintaGastos();pintaSalario();pintaCartao();pintaAgenda()}else pintaAno()}
  if(id&&document.activeElement!==f)$(id)?.focus({preventScroll:true});
  estado();
}
function atual(){return mes?D[pm(mes)]&&conta(D[pm(mes)]):contaAno()}
function pintaTopo(){
  const cs=MES.map((_,i)=>D[pm(i+1)]&&conta(D[pm(i+1)])),top=Math.max(1,...cs.map(c=>c?Math.max(c.renda,c.gastos):0));
  $('ano-txt').textContent=ano;$('ver-ano').setAttribute('aria-pressed',!mes);$('leg-falta').hidden=!cs.some(c=>c&&c.sobra<0);
  $('meses').innerHTML=cs.map((c,i)=>{
    const h=v=>`style="height:${Math.max(0,v)/top*100}%"`,dentro=c?Math.min(c.gastos,c.renda):0;
    return`<button id="mes-${i+1}" data-mes="${i+1}" aria-pressed="${mes===i+1}" aria-label="${MES[i]}${c?`: renda ${R(c.renda)}, gastos ${R(c.gastos)}, sobra ${R(c.sobra)}`:''}" data-dica="${c?`${MES[i]}\nRenda ${R(c.renda)}\nGastos ${R(c.gastos)}\n${c.sobra<0?'Falta':'Sobra'} ${R(Math.abs(c.sobra))}`:'Sem dados'}"><span class="pil">${c?(c.sobra>0?`<i class="so" ${h(c.sobra)}></i>`:c.sobra<0?`<i class="fa" ${h(-c.sobra)}></i>`:'')+(dentro>0?`<i ${h(dentro)}></i>`:''):''}</span><b>${M3[i]}</b></button>`}).join('');
  const c=atual(),q=mes?`em ${MES[mes-1]}`:`em ${ano}`;
  $('manchete').className=c?.sobra<0?'falta':'';
  if(!c||c.renda===undefined){$('manchete').textContent=pronto?`${ano} ainda está vazio`:'Finanças do mês';$('sub').textContent='';$('conta').innerHTML='';return}
  $('manchete').innerHTML=`${c.sobra<0?'Faltam':'Sobram'} <span>${R(Math.abs(c.sobra))}</span> ${q}`;
  $('sub').textContent=`${c.sobra<0?'Os gastos passam da':P(c.sobra,c.renda)+' da'} renda líquida de ${R(c.renda)}.`;
  $('conta').innerHTML=[['Salário bruto',R(c.bruto),`líquido ${R(c.liq)}`],['Descontos em folha','− '+R(c.desc),P(c.desc,c.bruto)+' do bruto'],['Auxílios e extras','+ '+R(c.mais),'fora do salário'],['Gastos','− '+R(c.gastos),P(c.gastos,c.renda)+' da renda líquida']].map(([a,b,d])=>`<div><dt>${a}</dt><dd>${b}</dd><small>${d}</small></div>`).join('');
}
function pintaVazio(){
  const tem=D[pm(12,ano-1)];$('vazio-t').textContent=`Criar ${ano}`;
  $('vazio-p').textContent=tem?`Copie salário e gastos de dezembro de ${ano-1} para os 12 meses. Parcelas do cartão em aberto continuam.`:'Comece com uma lista básica de gastos zerados e preencha os valores.';
  $('copia-ano').hidden=!tem;$('copia-ano').textContent=`Copiar de dezembro de ${ano-1}`;
}
function pintaCats(){
  const m={},c=atual();if(!c?.itens)return $('cats').innerHTML='';
  for(const i of c.itens){const k=i.c||'Outros';m[k]??={f:0,v:0};m[k][i.t==='Fixo'?'f':'v']+=i.v}
  const l=Object.entries(m).map(([k,x])=>({k,f:cent(x.f),v:cent(x.v),t:cent(x.f+x.v)})).filter(x=>x.t>0).sort((a,b)=>b.t-a.t),top=l[0]?.t||1;
  $('cats').innerHTML=l.map(x=>`<li data-dica="${esc(x.k)}\n${R(x.t)} (${P(x.t,c.gastos)} dos gastos)\nFixos ${R(x.f)}\nVariáveis ${R(x.v)}"><span>${esc(x.k)}</span><span>${R(x.t)}</span><div class="bar" style="width:${x.t/top*100}%">${x.f?`<i style="flex:${x.f}"></i>`:''}${x.v?`<i class="v" style="flex:${x.v}"></i>`:''}</div></li>`).join('')||'<li><small>Nenhum gasto lançado ainda.</small></li>';
}
const campoV=(id,v,n)=>`<input class="val" id="${id}" inputmode="decimal" value="${N(v)}" aria-label="Valor de ${esc(n)}">`;
function pintaGastos(){
  const d=D[pm(mes)],c=conta(d),z=d.gastos.filter(g=>!g.v);
  $('esc-so-t').textContent='só em '+MES[mes-1];$('esc-fr-t').textContent=`de ${M3[mes-1]} a dez`;$('esc-fr').closest('label').hidden=mes===12;
  $('g-total').textContent=R(c.gastos);
  $('g-parte').innerHTML=c.gastos?[['',c.fix],['v',c.vari]].filter(x=>x[1]).map(([k,v])=>`<i class="${k}" style="flex:${v}">${v/c.gastos>.12?P(v,c.gastos):''}</i>`).join(''):'';
  $('g-parte').setAttribute('aria-label',`Fixos ${R(c.fix)}, variáveis ${R(c.vari)}`);
  const li=g=>`<li class="${g.on?'':'off'}"><button class="sw" role="switch" id="sw-${esc(g.id)}" data-sw="${esc(g.id)}" aria-checked="${!!g.on}" aria-label="Contar ${esc(g.d)} no total"><i></i></button><button class="nome" id="ed-${esc(g.id)}" data-ed="${esc(g.id)}" title="Editar"><b>${esc(g.d)}</b><small>${esc(g.c)}${g.dia?` · vence dia ${esc(g.dia)}`:''}${g.on?'':' · pausado'}</small></button>${campoV('v-'+esc(g.id),g.v,g.d)}</li>`;
  $('g-lista').innerHTML=[['Fixo','Fixos',c.fix],['Variável','Variáveis',c.vari]].map(([t,n,s])=>`<div class="grupo"><span>${n}</span><span class="fixo">${R(s)}</span></div><ul class="lin">${d.gastos.filter(g=>g.t===t&&(g.v||verG)).map(li).join('')}${t==='Variável'?`<li><span></span><a class="nome" href="#cartao"><b>Cartão de crédito</b><small>soma das compras do mês</small></a><span class="fixo">${N(c.cartao)}</span></li>`:''}</ul>`).join('');
  $('g-zero').hidden=!z.length;$('g-zero').textContent=verG?'Ocultar itens zerados':`Mostrar ${z.length} ${z.length>1?'itens zerados':'item zerado'}`;
  $('g-paus').hidden=!c.paus;$('g-paus').textContent=`Itens pausados: economia de ${R(c.paus)} no mês.`;
}
function pintaSalario(){
  const s=D[pm(mes)].salario,c=conta(D[pm(mes)]),z=s.desc.filter(x=>!x.v);
  const f=(k,n,o,v)=>`<li><label class="nome" for="${k}"><b>${n}</b>${o?`<small>${o}</small>`:''}</label>${campoV(k,v,n)}</li>`,r=(n,v)=>`<li class="res"><span>${n}</span><span class="fixo">${N(v)}</span></li>`;
  $('s-total').textContent=R(c.renda);
  $('s-lista').innerHTML=f('s-bruto','Salário bruto','',s.bruto)+s.desc.filter(x=>x.v||verS).map(x=>`<li><button class="nome" id="ds-${esc(x.id)}" data-ds="${esc(x.id)}" title="Editar"><b>− ${esc(x.d)}</b></button>${campoV('dv-'+esc(x.id),x.v,x.d)}</li>`).join('')+r('Salário líquido',c.liq)+f('s-aux','+ Auxílios','',s.aux)+f('s-extra','+ 13º, férias e extras','vale só para este mês',s.extra)+s.rendas.map(x=>`<li><button class="nome" id="dr-${esc(x.id)}" data-dr="${esc(x.id)}" title="Editar"><b>+ ${esc(x.d)}</b></button>${campoV('rv-'+esc(x.id),x.v,x.d)}</li>`).join('')+r('Renda líquida',c.renda);
  $('s-zero').hidden=!z.length;$('s-zero').textContent=verS?'Ocultar zerados':`Mostrar ${z.length} ${z.length>1?'zerados':'zerado'}`;
}
const dm=s=>/^\d{4}-\d\d-\d\d$/.test(s||'')?s.slice(8)+'/'+s.slice(5,7):'';
function pintaCartao(){
  const l=[...D[pm(mes)].cartao].sort((a,b)=>(a.dt||'9').localeCompare(b.dt||'9')),c=conta(D[pm(mes)]),m={};
  $('c-total').textContent=R(c.cartao);$('c-corpo').hidden=!l.length;
  $('c-lista').innerHTML=l.map(x=>`<li class="${x.on?'':'off'}"><button class="sw" role="switch" id="sw-${esc(x.id)}" data-sw="${esc(x.id)}" aria-checked="${!!x.on}" aria-label="Contar ${esc(x.d)} na fatura"><i></i></button><button class="nome" id="ed-${esc(x.id)}" data-ec="${esc(x.id)}" title="Editar"><b>${esc(x.d)}</b><small>${[dm(x.dt),esc(x.s||'Sem subcategoria'),x.n>1?`parcela ${esc(x.k)} de ${esc(x.n)}`:'',x.on?'':'pausado'].filter(Boolean).join(' · ')}</small></button>${campoV('c-'+esc(x.id),x.v,x.d)}</li>`).join('');
  for(const x of l)if(x.on){const k=x.s||'Sem subcategoria';m[k]=(m[k]||0)+x.v}
  $('c-subs').innerHTML=Object.entries(m).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<li><span>${esc(k)}</span><span>${R(cent(v))}</span></li>`).join('')+(c.compras?`<li><small>Média por compra</small><small>${R(cent(c.cartao/c.compras))}</small></li>`:'');
  const op=(b,k,f)=>[...new Set([...b,...Object.keys(D).filter(p=>p.startsWith('meses')).flatMap(p=>D[p][k].map(f))])].filter(Boolean).map(o=>`<option value="${esc(o)}">`).join('');
  $('cats-l').innerHTML=op(CATS,'gastos',x=>x.c);$('subs').innerHTML=op(SUBS,'cartao',x=>x.s);
}
const venc=(dia,n)=>D[pm(mes)].gastos.filter(g=>g.on&&g.v&&g.dia&&Math.min(g.dia,n)===dia);
function pintaAgenda(){
  const a=D[pa()]??vazio('agenda'),n=new Date(ano,mes,0).getDate(),h=new Date(),hj=h.getFullYear()===ano&&h.getMonth()===mes-1?h.getDate():0;
  $('ag-t').textContent=`Agenda de ${MES[mes-1]}`;
  $('cal').innerHTML=['dom','seg','ter','qua','qui','sex','sáb'].map(s=>`<div class="sem">${s}</div>`).join('')+'<div class="nada"></div>'.repeat(new Date(ano,mes-1,1).getDay())+Array.from({length:n},(_,i)=>{const d=i+1,e=a.ev.filter(x=>x.dia===d),v=venc(d,n);return`<button id="dia-${d}" data-dia="${d}" class="${d===hj?'hoje':''}" aria-label="Dia ${d}, ${e.length} compromissos, ${v.length} vencimentos"><b>${d}</b>${e.map(x=>`<span class="ev ${x.urg?'urg':''} ${x.ok?'ok':''}">${esc(x.t)}</span>`).join('')}${v.map(g=>`<span class="ev vc">${esc(g.d)}</span>`).join('')}</button>`}).join('')+'<div class="nada"></div>'.repeat((7-(new Date(ano,mes-1,1).getDay()+n)%7)%7);
  $('m-lista').innerHTML=a.metas.map(m=>`<li><button class="st s${+m.st||0}" id="mt-${esc(m.id)}" data-mt="${esc(m.id)}" title="Mudar situação">${STAT[m.st]||STAT[0]}</button><span>${esc(m.t)}</span><button class="x" data-mx="${esc(m.id)}" aria-label="Excluir ${esc(m.t)}">×</button></li>`).join('');
  if(document.activeElement!==$('nota'))$('nota').value=a.nota||'';
  if($('dia').open){
    $('dia-t').textContent=new Date(ano,mes-1,diaSel).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
    $('d-lista').innerHTML=venc(diaSel,n).map(g=>`<li><span style="flex:1">${esc(g.d)}<br><small>vencimento</small></span>${R(g.v)}</li>`).join('')+a.ev.filter(x=>x.dia===diaSel).map(x=>`<li><label><input type="checkbox" id="eo-${esc(x.id)}" data-eo="${esc(x.id)}" ${x.ok?'checked':''}>${esc(x.t)}</label><button class="u" id="eu-${esc(x.id)}" data-eu="${esc(x.id)}" aria-pressed="${!!x.urg}">Urgente</button><button class="x" data-ex="${esc(x.id)}" aria-label="Excluir ${esc(x.t)}">×</button></li>`).join('');
  }
}
function pintaAno(){
  const lin=(n,c)=>`<td class="name">${n}</td>`+[c.bruto,c.desc,c.renda,c.gastos,c.cartao].map(v=>`<td>${N(v)}</td>`).join('')+`<td${c.sobra<0?' style="color:var(--mal)"':''}><b>${N(c.sobra)}</b></td>`;
  $('a-corpo').innerHTML=MES.map((m,i)=>D[pm(i+1)]?`<tr>${lin(`<button class="lk" data-mes="${i+1}">${m}</button>`,conta(D[pm(i+1)]))}</tr>`:'').join('');
  $('a-pe').innerHTML=`<tr>${lin('Total',contaAno())}</tr>`;
}

// ---- janela de edição (gasto, compra, desconto)
const cp=(id,r,tipo,v,x='',cl='')=>`<label class="${cl}">${r}<input class="cx" id="${id}" type="${tipo}" value="${esc(v)}" ${x}></label>`;
const opc=(id,r,l,v,cl='')=>`<label class="${cl}">${r}<select class="cx" id="${id}">${l.map(([k,t])=>`<option value="${k}" ${k===v?'selected':''}>${t}</option>`).join('')}</select></label>`;
function abre(tipo,it){
  edit={tipo,id:it?.id};const g=it||{on:true,t:'Variável',v:0},nome={gasto:'gasto',compra:'compra',desc:'desconto',renda:'renda'}[tipo];
  $('dlg-t').textContent=it?`Editar ${nome}`:`${tipo==='renda'?'Nova':'Novo'} ${nome}`;$('dlg-x').hidden=!it;
  const esco=opc('f-esc','Vale para',mes<12?[['so','só '+MES[mes-1]],['fr',`${MES[mes-1]} a dezembro`]]:[['so','dezembro']],frente()?'fr':'so','l');
  $('dlg-c').innerHTML=cp('f-d','Descrição','text',g.d||'','required','l')+cp('f-v','Valor (R$)','text',it?N(g.v):'','inputmode="decimal" placeholder="0,00"')+
   (tipo==='gasto'?opc('f-t','Tipo',[['Fixo','Fixo'],['Variável','Variável']],g.t)+cp('f-c','Categoria','text',g.c||'','list="cats-l" placeholder="Escolha ou crie"')+cp('f-dia','Dia do vencimento','number',g.dia||'','min="1" max="31" placeholder="Opcional"')+cp('f-o','Observação','text',g.o||'','','l')+esco:
    tipo==='compra'?cp('f-c','Subcategoria','text',g.s||'','list="subs"')+cp('f-dt','Data','date',g.dt||'')+(g.n>1?opc('f-esc','Vale para',[['so','só esta parcela'],['fr','esta e as próximas']],'so'):'')+cp('f-o','Observação','text',g.o||'','','l'):esco);
  $('dlg').showModal();if(!it)$('f-d').focus();
}
const lista=(d,t)=>t==='renda'?d.salario.rendas:t==='desc'?d.salario.desc:t==='gasto'?d.gastos:d.cartao;
const parcelas=(x,fr)=>fr&&x.g?Object.keys(D).filter(p=>p.startsWith('meses')&&D[p].cartao.some(y=>y.g===x.g&&y.k>=x.k)):[pm(mes)];
$('dlg-f').onsubmit=e=>{
  e.preventDefault();const v=num($('f-v').value),{tipo,id}=edit;
  if(v===null){$('f-v').setCustomValidity('Digite um valor como 120,50');$('f-v').reportValidity();return}
  const fr=$('f-esc')?.value==='fr',n={d:$('f-d').value.trim(),v};if(!n.d)return;
  if(tipo==='gasto')Object.assign(n,{t:$('f-t').value,c:igual($('f-c').value,'cats-l')||'Outros',dia:Math.min(31,Math.max(0,+$('f-dia').value|0)),o:$('f-o').value.trim()});
  if(tipo==='compra')Object.assign(n,{s:igual($('f-c').value,'subs'),dt:$('f-dt').value,o:$('f-o').value.trim()});
  $('dlg').close();
  if(!id){const i=novoId();return muda(alvo(fr),d=>lista(d,tipo).push({id:i,...(tipo==='gasto'?{on:true}:{}),...n}),`${n.d} incluído ${ate(fr)}.`)}
  const x=lista(D[pm(mes)],tipo).find(y=>y.id===id);if(!x)return;
  const dif=Object.fromEntries(Object.entries(n).filter(([k,w])=>w!==(x[k]??(typeof w==='number'?0:''))));if(!Object.keys(dif).length)return;
  const g=x.g,k=x.k;
  if(tipo==='compra')muda(parcelas(x,fr),d=>d.cartao.forEach(y=>{if(y.id===id||fr&&g&&y.g===g&&y.k>=k)Object.assign(y,dif)}),`${n.d} alterado.`);
  else muda(alvo(fr),d=>{const y=lista(d,tipo).find(z=>z.id===id);if(y)Object.assign(y,dif)},`${n.d} alterado ${ate(fr)}.`);
};
$('dlg-c').oninput=e=>e.target.setCustomValidity('');
$('dlg-x').onclick=()=>{
  const{tipo,id}=edit,fr=$('f-esc')?.value==='fr',x=lista(D[pm(mes)],tipo).find(y=>y.id===id);$('dlg').close();if(!x)return;const g=x.g,k=x.k;
  if(tipo==='compra')muda(parcelas(x,fr),d=>{d.cartao=d.cartao.filter(y=>!(y.id===id||fr&&g&&y.g===g&&y.k>=k))},`${x.d} excluído.`);
  else muda(alvo(fr),d=>{const l=lista(d,tipo),i=l.findIndex(y=>y.id===id);if(i>=0)l.splice(i,1)},`${x.d} excluído ${ate(fr)}.`);
};
// reaproveita a grafia de uma categoria que já existe
const igual=(s,l)=>{s=s.trim();return[...$(l).options].find(o=>o.value.toLowerCase()===s.toLowerCase())?.value||s};

// ---- eventos
function vai(m){if(m!==mes)$('esc-so').checked=true;mes=m;try{localStorage.setItem('financas:onde',JSON.stringify([ano,mes]))}catch(e){}desenha()}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const s=b.dataset;
  if(s.mes)return vai(+s.mes);
  if(s.volta){
    if(hPede!==s.volta){hPede=s.volta;return pintaHist()}
    hPede='';const[dia,a]=s.volta.split('~');
    return Sync.antesDe(dia).then(c=>{
      const l=Object.entries(c||{}).filter(([p])=>dado(p)&&p.slice(-7,-3)===a).map(([p,d])=>({p,d}));
      if(!l.length)return avisa(`Não há versão de ${a} anterior a esse dia.`);
      const tem=new Set(l.map(x=>x.p));for(const p in D)if(p.startsWith('agenda/'+a)&&!tem.has(p))l.push({p,d:{}});
      if(repoe(l,`${a} restaurado como era antes de ${dia.split('-').reverse().join('/')}.`))$('hist').close();
    }).catch(()=>avisa('Não foi possível abrir a versão antiga. Confira a internet e tente de novo.')).finally(pintaHist);
  }
  if(s.sw){const fr=frente(),l=x=>x.id===s.sw,g=D[pm(mes)].gastos.find(l),c=D[pm(mes)].cartao.find(l),on=!(g||c).on;return muda(g?alvo(fr):[pm(mes)],d=>{const x=(g?d.gastos:d.cartao).find(l);if(x)x.on=on},`${(g||c).d} ${on?'voltou a contar':'pausado'} ${ate(g&&fr)}.`)}
  if(s.ed)return abre('gasto',D[pm(mes)].gastos.find(x=>x.id===s.ed));
  if(s.ec)return abre('compra',D[pm(mes)].cartao.find(x=>x.id===s.ec));
  if(s.dr)return abre('renda',D[pm(mes)].salario.rendas.find(x=>x.id===s.dr));
  if(s.ds)return abre('desc',D[pm(mes)].salario.desc.find(x=>x.id===s.ds));
  if(s.dia){diaSel=+s.dia;$('dia').showModal();pinta();return $('d-txt').focus()}
  if(s.mt)return muda([pa()],a=>{const m=a.metas.find(x=>x.id===s.mt);m.st=((+m.st||0)+1)%3});
  if(s.mx)return muda([pa()],a=>{a.metas=a.metas.filter(x=>x.id!==s.mx)},'Meta excluída.');
  if(s.eu)return muda([pa()],a=>{const x=a.ev.find(x=>x.id===s.eu);x.urg=!x.urg});
  if(s.ex)return muda([pa()],a=>{a.ev=a.ev.filter(x=>x.id!==s.ex)});
});
document.addEventListener('change',e=>{
  const t=e.target,id=t.id;
  if(t.dataset.eo)return muda([pa()],a=>{a.ev.find(x=>x.id===t.dataset.eo).ok=t.checked});
  if(!t.classList.contains('val'))return;
  const v=num(t.value);if(v===null){t.value=t.defaultValue;return avisa('Valor não reconhecido. Use um formato como 1.250,90.')}
  if(N(v)===t.defaultValue){t.value=t.defaultValue;return}
  t.defaultValue=t.value=N(v);const fr=frente();
  if(id==='s-extra')return muda([pm(mes)],d=>{d.salario.extra=v});
  if(id==='s-bruto'||id==='s-aux')return muda(alvo(fr),d=>{d.salario[id.slice(2)]=v},fr&&`Renda alterada ${ate(fr)}.`);
  if(id.startsWith('rv-'))return muda(alvo(fr),d=>{const x=d.salario.rendas.find(y=>'rv-'+y.id===id);if(x)x.v=v},fr&&`Renda alterada ${ate(fr)}.`);
  if(id.startsWith('dv-'))return muda(alvo(fr),d=>{const x=d.salario.desc.find(y=>'dv-'+y.id===id);if(x)x.v=v},fr&&`Desconto alterado ${ate(fr)}.`);
  if(id.startsWith('c-'))return muda([pm(mes)],d=>{d.cartao.find(y=>'c-'+y.id===id).v=v});
  const n=D[pm(mes)].gastos.find(y=>'v-'+y.id===id).d;
  muda(alvo(fr),d=>{const x=d.gastos.find(y=>'v-'+y.id===id);if(x)x.v=v},v===0&&!verG?`${n} foi para os itens zerados.`:fr&&`${n} alterado ${ate(fr)}.`);
});
document.addEventListener('focusin',e=>{if(e.target.classList.contains('val'))e.target.select()});
document.addEventListener('focusout',()=>{if(adiado)desenha()});
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.classList.contains('val'))e.target.blur();
  if(e.key==='Escape'&&e.target.classList.contains('val')){e.target.value=e.target.defaultValue;e.target.blur()}
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&!document.querySelector('dialog[open]')){
    const k=e.key.toLowerCase(),t=e.target,editando=/INPUT|TEXTAREA/.test(t.tagName)&&(!t.classList.contains('val')||t.value!==t.defaultValue);
    if(!editando&&k==='z'&&!e.shiftKey){e.preventDefault();desfaz()}
    else if(!editando&&(k==='y'||(k==='z'&&e.shiftKey))){e.preventDefault();refaz()}
  }
});
$('desfaz').onclick=$('f-desfaz').onclick=desfaz;$('refaz').onclick=$('f-refaz').onclick=refaz;
$('aviso-d').onclick=()=>avisoAcao==='refaz'?refaz():desfaz();$('tenta').onclick=()=>Sync.agora();
if('IntersectionObserver'in window)new IntersectionObserver(e=>{barraVis=e[0].isIntersecting;estado()}).observe(document.querySelector('.barra'));
$('ver-ano').onclick=()=>vai(mes?0:Math.max(1,new Date().getFullYear()===ano?new Date().getMonth()+1:1));
$('ano-menos').onclick=()=>{ano--;vai(mes)};$('ano-mais').onclick=()=>{ano++;vai(mes)};
$('g-novo').onclick=()=>abre('gasto');$('s-novo').onclick=()=>abre('desc');$('s-renda').onclick=()=>abre('renda');
$('g-zerar').onclick=$('s-zerar').onclick=$('a-zerar').onclick=()=>abreZerar();
$('g-zero').onclick=()=>{verG=!verG;desenha()};$('s-zero').onclick=()=>{verS=!verS;desenha()};
$('dlg-n').onclick=()=>$('dlg').close();$('dia-n').onclick=()=>$('dia').close();$('z-n').onclick=()=>$('zerar-d').close();
for(const d of['dlg','dia','hist','zerar-d'])$(d).addEventListener('pointerdown',e=>{const r=$(d).getBoundingClientRect();if(e.target===$(d)&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))$(d).close()});
$('c-form').onsubmit=e=>{
  e.preventDefault();const v=num($('c-v').value),d=$('c-d').value.trim(),n=Math.min(60,Math.max(1,+$('c-n').value|0));if(!d)return;
  if(!v){$('c-v').setCustomValidity('Digite um valor como 89,90');$('c-v').reportValidity();return}
  const g=n>1?novoId():'',s=igual($('c-s').value,'subs'),dt=$('c-dt').value,ps=[];for(let k=0;k<n;k++)if(D[pm(mes+k)])ps.push(pm(mes+k));
  muda(ps,(doc,p)=>doc.cartao.push({id:novoId(),on:true,d,v,s,dt,o:'',n,k:ps.indexOf(p)+1,g}),n===1?`${d} lançado em ${MES[mes-1]}.`:ps.length<n?`${ps.length} de ${n} parcelas lançadas até dezembro. As demais entram ao criar ${ano+1}.`:`${n} parcelas lançadas.`);
  $('c-form').reset();$('c-d').focus();
};
$('c-v').oninput=()=>$('c-v').setCustomValidity('');
// botão + da barra do celular: abre o mês corrente (se existir) já com a data de hoje
$('lanca').onclick=()=>{
  const h=new Date(),a=h.getFullYear(),m=h.getMonth()+1;
  if(D[pm(m,a)]){ano=a;vai(m)}else if(!mes)vai(1);
  pinta();if(!$('c-dt').value)$('c-dt').value=hoje();
  $('c-d').focus({preventScroll:true});$('cartao').scrollIntoView();
};
$('m-form').onsubmit=e=>{e.preventDefault();const t=$('m-txt').value.trim();if(!t)return;$('m-txt').value='';muda([pa()],a=>a.metas.push({id:novoId(),t,st:0}))};
$('d-form').onsubmit=e=>{e.preventDefault();const t=$('d-txt').value.trim(),dia=diaSel;if(!t)return;$('d-txt').value='';muda([pa()],a=>a.ev.push({id:novoId(),dia,t:t.replace(/^[!✓]\s*/,''),urg:t[0]==='!',ok:t[0]==='✓'}))};
let notaAntes=null;
$('nota').onchange=()=>{
  if(!notaAntes)return;
  const[p,a]=notaAntes;notaAntes=null;
  if(a.nota===(D[p]?.nota??''))return;
  registra([[p,a]]);
  poeHist([[p,a,structuredClone(D[p])]],'Anotações do mês alteradas');
  avisa('Anotações do mês alteradas.','desfaz');
};
$('nota').oninput=()=>{if(!pronto)return;const p=pa();D[p]??=vazio(p);if(notaAntes?.[0]!==p)notaAntes=[p,structuredClone(D[p])];D[p].nota=$('nota').value;grava(p)};
function criaAno(base){
  for(let m=1;m<=12;m++){const p=pm(m),d=base?structuredClone(base):modelo();if(base){d.salario.extra=0;const nov=D[pm(11,ano-1)]?.salario.rendas;if(nov)d.salario.rendas=d.salario.rendas.filter(x=>nov.some(y=>y.id===x.id)); // renda só de dezembro não se repete no ano novo
      d.cartao=base.cartao.filter(x=>x.k+m<=x.n).map(x=>({...x,id:novoId(),k:x.k+m}))}D[p]=d;grava(p)}
  mes=mes||1;desenha();avisa(`${ano} criado.`);anota([{t:base?`${ano} criado a partir de dezembro de ${ano-1}`:`${ano} criado em branco`,m:[cod(ano,1),cod(ano,12)]}]);
}
$('copia-ano').onclick=()=>criaAno(D[pm(12,ano-1)]);$('ano-branco').onclick=()=>criaAno();
let zOp={};
function abreZerar(){
  if(!pronto)return;
  const todos=Object.keys(D).filter(p=>p.startsWith('meses/')).sort();if(!todos.length)return;
  const des=l=>`${faixa(l.map(p=>p.slice(-7)))} · ${l.length} ${l.length>1?'meses':'mês'}`,op=[];zOp={};
  if(mes){
    const cur=pm(mes),fut=todos.filter(p=>p>cur),dia=todos.filter(p=>p>=cur);
    if(D[cur])op.push(['mes',`Só em ${MES[mes-1]} de ${ano}`,'Apenas o mês aberto agora',[cur]]);
    if(fut.length)op.push(['fut','Meses futuros',des(fut),fut]);
    if(dia.length>1&&dia.length<todos.length)op.push(['dia',`De ${MES[mes-1]}/${ano} em diante`,des(dia),dia]);
  }else{
    const doAno=todos.filter(p=>p.startsWith('meses/'+ano+'-')),hj=pm(new Date().getMonth()+1,new Date().getFullYear()),fut=todos.filter(p=>p>hj);
    if(doAno.length&&doAno.length<todos.length)op.push(['ano',`Todo o ano de ${ano}`,des(doAno),doAno]);
    if(fut.length&&fut.length<todos.length&&fut.length!==doAno.length)op.push(['fut','Meses futuros',des(fut),fut]);
  }
  if(todos.length>1||!op.length)op.push(['tudo','Em tudo',`Todos os meses cadastrados (${des(todos)})`,todos]);
  $('z-esc').innerHTML=op.map(([k,t,s,l],i)=>{zOp[k]=l;return`<label><input type="radio" name="z-onde" value="${k}"${i?'':' checked'}><span><b>${esc(t)}</b><small>${esc(s)}</small></span></label>`}).join('');
  $('z-g').checked=true;$('z-s').checked=true;$('z-ok').disabled=false;
  $('zerar-d').showModal();
}
$('z-g').onchange=$('z-s').onchange=()=>{$('z-ok').disabled=!$('z-g').checked&&!$('z-s').checked};
$('z-f').onsubmit=e=>{
  e.preventDefault();const zg=$('z-g').checked,zs=$('z-s').checked,k=$('z-f').elements['z-onde']?.value,ps=zOp[k];
  if((!zg&&!zs)||!ps?.length)return;
  $('zerar-d').close();
  if(zg)verG=true;if(zs)verS=true;
  const oq=zg&&zs?'Gastos e salário zerados':zg?'Gastos zerados':'Salário zerado',f=faixa(ps.map(p=>p.slice(-7)));
  muda(ps,d=>{
    if(zg)d.gastos.forEach(x=>x.v=0);
    if(zs){d.salario.bruto=0;d.salario.aux=0;d.salario.extra=0;d.salario.rendas.forEach(x=>x.v=0);d.salario.desc.forEach(x=>x.v=0)}
  },`${oq} (${f}).`,true);
  anota([{t:`${oq} (só os valores)`,m:ps.map(p=>p.slice(-7))}]);
};
$('csv').onclick=async()=>{
  const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',l=[['Mês','Seção','Descrição','Categoria','Tipo','Situação','Dia/Data','Parcela','Valor','Observação']];
  for(let m=1;m<=12;m++){const d=D[pm(m)];if(!d)continue;const a=(...x)=>l.push([`${M3[m-1]}/${ano}`,...x]),s=d.salario;
    a('Salário','Salário bruto','','','','','',N(s.bruto),'');s.desc.forEach(x=>a('Desconto',x.d,'','','','','','-'+N(x.v),''));a('Salário','Auxílios','','','','','',N(s.aux),'');a('Salário','13º, férias e extras','','','','','',N(s.extra),'');s.rendas.forEach(x=>a('Renda',x.d,'','','','','',N(x.v),''));
    d.gastos.forEach(x=>a('Gasto',x.d,x.c,x.t,x.on?'Ativo':'Pausado',x.dia||'','',N(x.v),x.o));d.cartao.forEach(x=>a('Cartão',x.d,x.s,'',x.on?'Ativo':'Pausado',dm(x.dt),x.n>1?`${x.k}/${x.n}`:'',N(x.v),x.o))}
  try{await baixa(`financas-${ano}.csv`,'\ufeff'+l.map(r=>r.map(q).join(';')).join('\r\n'))}catch(e){avisa('O arquivo não foi baixado.')}
};
const BK=$('h-bk-t').textContent;
$('abre-h').onclick=()=>{if(!pronto)return;hPede='';volta=null;$('h-conf').hidden=true;$('h-bk-t').textContent=BK;pintaHist();$('hist').showModal();leHist()};
$('h-fecha').onclick=()=>$('hist').close();$('h-busca').oninput=pintaHist;$('h-mais').onclick=()=>{hN+=80;leHist()};
$('h-baixa').onclick=async()=>{
  try{hDocs=await Sync.historico(1000).catch(()=>hDocs);const n=new Date(),dados=Object.keys(D).filter(p=>/^(meses|agenda)\//.test(p)).sort().map(p=>({p,d:D[p]}));
    await baixa(`financas-backup-${hoje()}-${d2(n.getHours())}h${d2(n.getMinutes())}.json`,JSON.stringify({app:'financas',versao:1,criado:n.toISOString(),dados,historico:registros()},null,1))}
  catch(e){avisa('O backup não foi baixado.')}
};
$('h-arq').onchange=async()=>{
  const f=$('h-arq').files[0];$('h-arq').value='';volta=null;$('h-conf').hidden=true;if(!f)return;
  try{const j=JSON.parse(await f.text());if(j.app!=='financas'||!li(j.dados).length)throw 0;volta=j;
    $('h-bk-t').textContent=`Backup de ${new Date(j.criado).toLocaleString('pt-BR',{dateStyle:'long',timeStyle:'short'})}. Os meses que estão nele vão substituir os atuais. O histórico atual continua.`;$('h-conf').hidden=false}
  catch(e){$('h-bk-t').textContent='Este arquivo não é um backup desta página. Escolha um arquivo que comece com "financas-backup".'}
};
$('h-conf').onclick=()=>{if(volta&&repoe(li(volta.dados),`Backup de ${new Date(volta.criado).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})} restaurado.`))$('hist').close();volta=null};
// dica ao passar o mouse ou focar
const dica=$('dica');
function mostra(e){const t=e.target.closest?.('[data-dica]');dica.hidden=!t;if(!t)return;dica.textContent=t.dataset.dica;const r=t.getBoundingClientRect(),w=dica.offsetWidth,h=dica.offsetHeight;dica.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px';dica.style.top=(r.top-h-6>8?r.top-h-6:r.bottom+6)+'px'}
document.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')mostra(e)});document.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))mostra(e);else dica.hidden=true});addEventListener('scroll',()=>dica.hidden=true,{passive:true});

// ---- conta: a chave do GitHub fica só neste aparelho
const ERRO={repo:`A chave não abre o repositório ${Sync.REPO}. Ao criá-la, marque esse repositório em "Only select repositories".`,publico:`O repositório ${Sync.REPO} está público. Deixe-o privado no GitHub antes de conectar.`,chave:'O GitHub recusou a chave. Confira se copiou inteira ou crie outra.',gravar:'A chave abre, mas não grava. Crie outra com Contents: Read and write.',offline:'Sem conexão com o GitHub. Confira a internet e tente de novo.',limite:'O GitHub pediu uma pausa. Tente de novo em alguns minutos.'};
$('k-repo').textContent=Sync.REPO;
$('k-cria').href='https://github.com/settings/personal-access-tokens/new?'+new URLSearchParams({name:'App Financas',description:'Acesso do app Financas ao repositorio '+Sync.REPO,target_name:Sync.DONO,expires_in:'366',contents:'write'});
function pintaConta(){
  const t=Sync.situ.tipo,dentro=Sync.conectado()&&t!=='chave'&&t!=='gravar',n=Sync.sujos().length;
  $('k-fora').hidden=dentro;$('k-dentro').hidden=!dentro;$('k-fecha').hidden=!pronto;$('k-t').textContent=dentro?'Conta':Sync.conectado()?'Conectar de novo':'Conectar este aparelho';
  if(!dentro)$('k-porque').textContent=Sync.conectado()?`${t==='gravar'?'A chave deste aparelho não permite gravar.':'A chave deste aparelho venceu ou foi apagada no GitHub.'} Nada foi perdido: crie outra e o que está pendente será enviado.`:'Seus dados ficam em um repositório privado do seu GitHub. Cada aparelho precisa de uma chave de acesso, uma única vez.';
  else if(!pronto&&ERRO[t])$('k-situ').textContent=ERRO[t];
  else $('k-situ').textContent=`Conectado a ${Sync.DONO}/${Sync.REPO}. ${n?'Há mudanças esperando para subir.':Sync.situ.quando?`Última sincronização às ${new Date(Sync.situ.quando).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}.`:'Sincronizando…'}`;
}
let pedeSair=false;
function abreConta(){pedeSair=false;$('k-sai').textContent='Sair deste aparelho';$('k-outro').hidden=true;$('qr').textContent='';$('k-erro').hidden=true;pintaConta();if(!$('conta-d').open)$('conta-d').showModal()}
$('abre-c').onclick=abreConta;$('k-fecha').onclick=()=>$('conta-d').close();
$('conta-d').addEventListener('cancel',e=>{if(!pronto)e.preventDefault()});$('conta-d').addEventListener('close',()=>{$('qr').textContent='';if(!pronto)setTimeout(abreConta,0)});
async function conecta(k){
  $('k-vai').disabled=true;$('k-vai').textContent='Conectando…';$('k-erro').hidden=true;
  try{const t=await Sync.conecta(k);if(t!=='ok')throw{tipo:t};$('k-v').value='';libera();$('conta-d').close();avisa('Aparelho conectado.')}
  catch(e){$('k-erro').textContent=ERRO[e.tipo]||'Não deu para conectar agora. Tente de novo.';$('k-erro').hidden=false}
  $('k-vai').disabled=false;$('k-vai').textContent='Conectar';
}
$('k-form').onsubmit=e=>{e.preventDefault();conecta($('k-v').value.trim())};
$('k-agora').onclick=()=>Sync.agora().then(pintaConta);
$('k-copia').onclick=()=>navigator.clipboard.writeText(Sync.chave).then(()=>avisa('Chave copiada. Cole no outro aparelho e não a envie a ninguém.')).catch(()=>avisa('O navegador não deixou copiar.'));
$('k-qr').onclick=async()=>{
  if(!window.qrcode)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='qr.js';s.onload=ok;s.onerror=no;document.head.append(s)}).catch(()=>{});
  if(!window.qrcode)return avisa('Não foi possível gerar o código agora.');
  const q=qrcode(0,'L');q.addData(location.origin+location.pathname+'#chave='+Sync.chave);q.make();$('qr').innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true});$('k-outro').hidden=false;$('qr').scrollIntoView({block:'nearest'});
};
$('k-sai').onclick=()=>{
  if(!pedeSair){pedeSair=true;$('k-sai').textContent=Sync.sujos().length?'Confirmar: sair e perder o que não subiu':'Confirmar: sair e apagar os dados daqui';return}
  try{sessionStorage.removeItem('financas:hist')}catch(e){}
  Sync.sai();
};

// ---- instalar como app
let instala=null;const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1,app=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();instala=e;$('instala').hidden=false});addEventListener('appinstalled',()=>$('instala').hidden=true);
if(ios&&!app)$('instala').hidden=false;
$('instala').onclick=async()=>{if(!instala)return avisa('No Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".');instala.prompt();if((await instala.userChoice).outcome==='accepted')$('instala').hidden=true;instala=null};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

// ---- início
function recebe(ps){for(const p of ps)D[p]=dado(p)?norm(p,structuredClone(Sync.docs[p].d)):structuredClone(Sync.docs[p].d);if(pronto)desenha()}
function escolheMes(){ // sem escolha guardada: o mês de hoje, ou o primeiro ano que já tem dados
  try{const o=JSON.parse(localStorage.getItem('financas:onde'));if(Number.isInteger(o?.[0])&&o[1]>=0&&o[1]<=12){[ano,mes]=o;return}}catch(e){}
  if(anoTem(ano))return;const l=Object.keys(D).filter(p=>p.startsWith('meses/')).sort(),x=l.find(p=>p.slice(6)>cod(ano,mes))||l[l.length-1];if(x){ano=+x.slice(6,10);mes=+x.slice(11)}
}
function libera(){if(!pronto){pronto=true;escolheMes();$('tudo').inert=false}desenha()}
async function comeca(){
  abreHist();
  Sync.abre({limpa:(p,d)=>dado(p)?norm(p,d):d,muda:recebe,estado:t=>{if(t==='ok'&&!pronto){libera();$('conta-d').close()}estado()}});recebe(Object.keys(Sync.docs));
  const k=new URLSearchParams(location.hash.slice(1)).get('chave'),lanca=new URLSearchParams(location.search).has('lancar');
  if(k||lanca)history.replaceState(null,'',location.pathname);
  desenha();
  if(k&&!Sync.conectado()){abreConta();await conecta(k)}
  else if(!Sync.conectado())abreConta();
  else if(Sync.visto()){libera();Sync.agora()}
  else{await Sync.agora();if(Sync.situ.tipo==='ok')libera();else abreConta()}
  if(lanca&&pronto){pinta();$('lanca').click()}
}
comeca();
}
