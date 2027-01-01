// MarzRPG · Pacote de campanha: a campanha (cenas, nomes, imagens) mora num arquivo de fora do site.
// O mestre abre o arquivo na hora de jogar. As cenas surpresa vão seladas (AES-GCM): o arquivo não
// entrega nome, texto nem imagem delas, só abrem com a palavra que o mestre diz na hora certa.
// Aqui só tem lógica pura (e WebCrypto). A tela fica em campanha.js. Testes: tests/campanha.test.js.
const PACK_FORMAT='marzrpg-campanha',SCENE_LIMIT=40,PBKDF2_ROUNDS=310000;
const packText=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const packNum=(v,a,b)=>{const n=Math.round(Number(v));return Number.isFinite(n)?Math.min(b,Math.max(a,n)):a};
// Inimigo da cena (opcional): um por cena, com os mesmos números do combate da mesa.
const packEnemy=e=>e&&typeof e==='object'&&!Array.isArray(e)?{nome:packText(e.nome,30)||'Inimigo',def:packNum(e.def,0,30),vida:packNum(e.vida,1,99),dano:packNum(e.dano,0,30),mp:packNum(e.mp,0,99)}:null;
// Onde cada herói está na cena (opcional): { id: [x, y] } em % da tela; y é o pé. Sem os quatro, a mesa usa a fita da borda.
const packAnc=a=>{const o={};if(a&&typeof a==='object'&&!Array.isArray(a))for(const k of Object.keys(a).slice(0,8)){
  if(!/^[a-z0-9]{1,30}$/.test(k))continue;const v=a[k],x=Array.isArray(v)?v[0]:v&&v.x,y=Array.isArray(v)?v[1]:v&&v.y;
  if(typeof x!=='number'||typeof y!=='number'||!Number.isFinite(x)||!Number.isFinite(y))continue;o[k]={x:packNum(x,0,100),y:packNum(y,0,100)}}return o};
const packImage=v=>typeof v==='string'&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)?v:'';
const normWord=w=>String(w||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const revealWordOk=w=>normWord(w).length>=3;
const b64enc=u8=>{let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)};
const b64dec=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u};
const B64=/^[A-Za-z0-9+/=]+$/;
function packValidate(raw){
  const bad=()=>{throw Error('Arquivo de campanha inválido')};
  if(!raw||typeof raw!=='object'||raw.formato!==PACK_FORMAT||raw.v!==1||!Array.isArray(raw.cenas)||!raw.cenas.length||raw.cenas.length>SCENE_LIMIT)bad();
  const id=packText(raw.id,40);if(!/^[\w-]{1,40}$/.test(id))bad();
  const seen=new Set(),cenas=raw.cenas.map(c=>{
    if(!c||typeof c!=='object'||!Number.isInteger(c.n)||c.n<1||c.n>SCENE_LIMIT||seen.has(c.n))bad();
    seen.add(c.n);
    if(c.selada!==undefined){
      const s=c.selada;if(!s||typeof s!=='object'||![s.sal,s.iv,s.dados].every(x=>typeof x==='string'&&x.length>0&&x.length<12e6&&B64.test(x)))bad();
      return {n:c.n,selada:{sal:s.sal,iv:s.iv,dados:s.dados}}}
    if(c.imagem&&!packImage(c.imagem))bad();
    return {n:c.n,nome:packText(c.nome,60),imagem:packImage(c.imagem),nota:packText(c.nota,300),inimigo:packEnemy(c.inimigo),ancoras:packAnc(c.ancoras)}});
  cenas.sort((a,b)=>a.n-b.n);
  // Heróis (opcional): nome e retrato de cada jogador, para a mesa já abrir com eles.
  // Se o herói vem completo (atributos, truques...), a mesa nasce com a ficha pronta e fixa.
  const herois=(Array.isArray(raw.herois)?raw.herois:[]).slice(0,6).map(h=>{
    h=h&&typeof h==='object'?h:{};
    const out={nome:packText(h.nome,30),retrato:packImage(h.retrato),corpo:packImage(h.corpo),ficha:null,attrs:null,hp:0,mp:0,lv:1};
    if(h.atributos&&typeof h.atributos==='object'){
      const a={};for(const k of ['F','H','R','A','PdF'])a[k]=packNum(h.atributos[k],0,5);a.R=Math.max(1,a.R);
      const max=a.R*5,cur=o=>o&&typeof o==='object'&&o.atual!==undefined?Math.min(max,packNum(o.atual,0,99)):max;
      Object.assign(out,{attrs:a,hp:cur(h.pv),mp:cur(h.pm),lv:packNum(h.nivel??1,1,99),ficha:fichaValida(h)})}
    return out});
  // Roteiro do livro-jogo (opcional): só entra selado, com uma palavra da sessão. Às claras o arquivo é recusado.
  const sel=o=>o&&typeof o==='object'&&[o.sal,o.iv,o.dados].every(x=>typeof x==='string'&&x.length>0&&x.length<12e6&&B64.test(x))?{sal:o.sal,iv:o.iv,dados:o.dados}:null;
  const umLivro=l=>{
    const s=sel(l&&l.selado);if(!s)bad();
    // Narração (opcional): também só selada, com a mesma palavra do livro.
    let voz=null;if(l.voz!==undefined&&l.voz!==null){const v=sel(l.voz.selado);if(!v)bad();voz={selado:v}}
    return {selado:s,voz}};
  let livro=null;
  if(raw.livro!==undefined&&raw.livro!==null)livro=umLivro(raw.livro);
  // Outras sessões (2 em diante), cada uma selada com a sua própria palavra. A sessão 1 é o "livro".
  const livros=[];
  if(raw.livros!==undefined&&raw.livros!==null){
    if(!Array.isArray(raw.livros)||raw.livros.length>8)bad();
    for(const l of raw.livros){
      const n=l&&l.sessao;if(!Number.isInteger(n)||n<2||n>99||livros.some(x=>x.sessao===n))bad();
      livros.push({sessao:n,...umLivro(l)})}}
  return {id,nome:packText(raw.nome,100),cenas,herois,livro,livros}}
async function sealKey(phrase,sal,usage){
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(normWord(phrase)),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt:sal,iterations:PBKDF2_ROUNDS,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,usage)}
async function sealScene(cena,phrase){
  const sal=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const data=new TextEncoder().encode(JSON.stringify({nome:packText(cena.nome,60),imagem:packImage(cena.imagem),nota:packText(cena.nota,300),inimigo:packEnemy(cena.inimigo),ancoras:packAnc(cena.ancoras)}));
  const enc=await crypto.subtle.encrypt({name:'AES-GCM',iv},await sealKey(phrase,sal,['encrypt']),data);
  return {sal:b64enc(sal),iv:b64enc(iv),dados:b64enc(new Uint8Array(enc))}}
async function openSealed(sel,phrase){
  try{
    const dec=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64dec(sel.iv)},await sealKey(phrase,b64dec(sel.sal),['decrypt']),b64dec(sel.dados));
    const o=JSON.parse(new TextDecoder().decode(dec));
    return {nome:packText(o.nome,60),imagem:packImage(o.imagem),nota:packText(o.nota,300),inimigo:packEnemy(o.inimigo),ancoras:packAnc(o.ancoras)}
  }catch(e){return null}}
// Roteiro do livro-jogo selado inteiro com uma palavra da sessão. Depende de livro.js (lvValido).
async function sealLivro(roteiro,phrase){
  const sal=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const enc=await crypto.subtle.encrypt({name:'AES-GCM',iv},await sealKey(phrase,sal,['encrypt']),new TextEncoder().encode(JSON.stringify(roteiro)));
  return {sal:b64enc(sal),iv:b64enc(iv),dados:b64enc(new Uint8Array(enc))}}
async function openLivro(sel,phrase){
  try{
    const dec=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64dec(sel.iv)},await sealKey(phrase,b64dec(sel.sal),['decrypt']),b64dec(sel.dados));
    return lvValido(JSON.parse(new TextDecoder().decode(dec)))
  }catch(e){return null}}
// Narração do livro (voz.js) selada com a mesma palavra da sessão.
async function sealVoz(voz,phrase){
  const sal=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const enc=await crypto.subtle.encrypt({name:'AES-GCM',iv},await sealKey(phrase,sal,['encrypt']),new TextEncoder().encode(JSON.stringify(voz)));
  return {sal:b64enc(sal),iv:b64enc(iv),dados:b64enc(new Uint8Array(enc))}}
async function openVoz(sel,phrase){
  try{
    const dec=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64dec(sel.iv)},await sealKey(phrase,b64dec(sel.sal),['decrypt']),b64dec(sel.dados));
    return vzValido(JSON.parse(new TextDecoder().decode(dec)))
  }catch(e){return null}}
// O que a tela pode mostrar de uma cena. Selada e ainda fechada: só o número.
function sceneView(pack,revealed,n){
  const c=pack.cenas.find(x=>x.n===n);
  if(!c)return {n,locked:false,nome:'',imagem:'',nota:'',inimigo:null,ancoras:{}};
  if(c.selada){const r=revealed&&revealed[n];
    return r?{n,locked:false,nome:r.nome||'',imagem:r.imagem||'',nota:r.nota||'',inimigo:r.inimigo||null,ancoras:r.ancoras||{}}:{n,locked:true,nome:'',imagem:'',nota:'',inimigo:null,ancoras:{}}}
  return {n,locked:false,nome:c.nome,imagem:c.imagem,nota:c.nota,inimigo:c.inimigo||null,ancoras:c.ancoras||{}}}
const sceneNumbers=pack=>pack.cenas.map(c=>c.n);
const packNames=(pack,revealed)=>{
  const max=Math.max(...sceneNumbers(pack)),out=Array(max).fill('');
  for(const c of pack.cenas){const v=sceneView(pack,revealed,c.n);out[c.n-1]=v.locked?'Cena selada':v.nome}
  return out};

// Põe o herói do arquivo na mesa. Herói completo: nome, atributos, Vida, Mana e ficha, tudo travado (sem criar personagem).
// Herói só com nome e retrato: como antes (o nome só entra se estiver vazio). O retrato só entra se pedido.
function aplicarHeroi(p,h,comRetrato){
  if(!h)return;
  if(h.attrs){
    p.name=h.nome||p.name;p.attrs={...h.attrs};p.hp=h.hp;p.mp=h.mp;p.lv=h.lv;p.locked=true;
    p.ficha=h.ficha}
  else if(h.nome&&!p.name)p.name=h.nome;
  if(comRetrato&&h.retrato&&!p.png)p.png=h.retrato;
  if(h.corpo&&!p.corpo)p.corpo=h.corpo}
