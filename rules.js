// 1. Regras e lógica pura (A Névoa de Alta · 3D&T simplificado)
// Este arquivo é carregado pelo index.html e testado em tests/regras.test.js (node --test tests/regras.test.js).
// De 2 a 6 jogadores (MIN_PLAYERS e MAX_PLAYERS). Com 2, tudo funciona como antes.
const names=['Entrada da Academia','Salão de Refeições','Biblioteca','Estufa','Catacumbas','Círculo de Pedras','Torre do Observatório','Lago Negro','O Rei Cervo de Névoa','O Ritual'];
const attrs={F:'Força',H:'Habilidade',R:'Resistência',A:'Armadura',PdF:'Poder de Fogo'};
const MIN_PLAYERS=2,MAX_PLAYERS=6;
const DEFAULT_NAMES=['Mauricio','Fran'];
const BUDGET=7;                       // pontos de criação
const DIFFS=[0,5,8,11,14,-1];         // 0 = livre, -1 = defesa do inimigo
const DIFF_NAMES={0:'Livre',5:'Fácil 5',8:'Normal 8',11:'Difícil 11',14:'Heroica 14'};
const LOCKED_SCENES=[6,8,9,10];       // só depois das Catacumbas (5)
const ENEMIES={golem:{name:'Golem de pedra',def:9,max:15,dmg:3,mp:4},cervo:{name:'Rei Cervo de Névoa',def:10,max:25,dmg:5,mp:12},lobo:{name:'Lobo de Névoa',def:8,max:8,dmg:2,mp:0},espinheira:{name:'Espinheira de Névoa',def:9,max:12,dmg:2,mp:3},armadura:{name:'Armadura Assombrada',def:9,max:12,dmg:3,mp:0},mariposa:{name:'Mariposa Lunar',def:7,max:6,dmg:1,mp:6},pooka:{name:'Pooka Travesso',def:8,max:7,dmg:2,mp:5},gargula:{name:'Gárgula de Pedra',def:9,max:12,dmg:3,mp:2},corvo:{name:'Corvo Oco',def:7,max:6,dmg:1,mp:3},lanterna:{name:'Lanterna Fantasma',def:7,max:5,dmg:1,mp:8},custom:{name:'Inimigo',def:8,max:10,dmg:2,mp:0}};
const SIDES=[4,6,10,12,20];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(+v)?Math.trunc(+v):a));
const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const imageURL=v=>typeof v==='string'&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)?v:'';
const sumAttrs=a=>Object.keys(attrs).reduce((t,k)=>t+(a[k]||0),0);
let RULES={die:6};try{if(localStorage.getItem('rpg3dt.dado')==='20')RULES.die=20}catch(e){}
const RM=()=>RULES.die===20?3:1;
const maxOf=p=>p.attrs.R*5*RM();
const outcome=r=>{if(!r.diff||!r.faces.length)return '';const k=r.sides===20?9:3;return r.total>=r.diff+k?'crit':r.total>=r.diff?'ok':r.total<=r.diff-k?'fumble':'fail'};
// Posição inicial do recorte do personagem na tela (%). Os dois primeiros ficam como sempre: 0 à direita, 1 à esquerda.
// Do terceiro em diante, vão para o meio da tela, espaçados, até o layout de 4 ser desenhado.
const NEWPOS=i=>({x:i===0?87.5:i===1?12.5:[37.5,62.5,25,75][i-2]??50,y:356,size:1000});
const freshPlayer=(name,i)=>({name,attrs:{F:0,H:0,R:1,A:0,PdF:0},hp:5,mp:5,items:'',notes:'',png:'',corpo:'',...NEWPOS(i),flip:true,locked:false,rested:false,ficha:null});
const fresh=(n=2)=>{if(!Number.isInteger(n)||n<MIN_PLAYERS||n>MAX_PLAYERS)throw Error('Número de jogadores inválido');
  return {campaign:'A Academia da Névoa',sceneMax:10,pack:'',scene:1,active:0,attribute:'H',sides:6,count:1,free:false,diff:0,fagulhas:0,extraDie:0,unlocked:false,
  visited:{1:true},enemy:{on:false,preset:'golem',...ENEMIES.golem,hp:ENEMIES.golem.max},notes:{},images:{},players:Array.from({length:n},(_,i)=>freshPlayer(DEFAULT_NAMES[i]||'',i)),history:[]}};
function validate(raw){
  if(!raw||typeof raw!=='object'||!Array.isArray(raw.players)||raw.players.length<MIN_PLAYERS||raw.players.length>MAX_PLAYERS)throw Error('Arquivo inválido');
  const n=raw.players.length;let s=fresh(n);
  s.campaign=str(raw.campaign,100);
  // Campanha de fora (pacote): pode ter de 10 a 40 cenas. Sem pacote, 10 como sempre.
  s.sceneMax=clamp(raw.sceneMax??10,10,40);s.pack=/^[\w-]{1,40}$/.test(raw.pack||'')?raw.pack:'';
  s.scene=clamp(raw.scene,1,s.sceneMax);s.active=clamp(raw.active,0,n-1);
  s.attribute=Object.hasOwn(attrs,raw.attribute)?raw.attribute:'H';
  s.free=!!raw.free;s.sides=s.free?clamp(raw.sides,2,100):6;
  s.count=clamp(raw.count,1,s.free?10:3);
  s.diff=DIFFS.includes(+raw.diff)?+raw.diff:0;
  s.fagulhas=clamp(raw.fagulhas,0,3);s.extraDie=clamp(raw.extraDie,0,1);s.unlocked=!!raw.unlocked;
  for(let n=1;n<=s.sceneMax;n++){s.notes[n]=str(raw.notes?.[n],300);s.images[n]=imageURL(raw.images?.[n]);s.visited[n]=!!raw.visited?.[n]}
  s.visited[s.scene]=true;
  // Livro-jogo (opcional): o andamento fica aqui; livro.js limpa e confere contra o roteiro quando abre.
  s.livro=raw.livro&&typeof raw.livro==='object'&&!Array.isArray(raw.livro)&&JSON.stringify(raw.livro).length<40000?JSON.parse(JSON.stringify(raw.livro)):null;
  let e=raw.enemy&&typeof raw.enemy==='object'?raw.enemy:{},preset=Object.hasOwn(ENEMIES,e.preset)?e.preset:'golem',base=ENEMIES[preset];
  s.enemy={on:!!e.on,preset,name:str(e.name,30)||base.name,def:clamp(e.def??base.def,0,30),max:clamp(e.max??base.max,1,99),dmg:clamp(e.dmg??base.dmg,0,30),desvio:clamp(e.desvio??8,0,30)};
  s.enemy.hp=clamp(e.hp??s.enemy.max,0,s.enemy.max);s.enemy.mpMax=clamp(e.mpMax??(base.mp||0),0,99);s.enemy.mp=clamp(e.mp??s.enemy.mpMax,0,s.enemy.mpMax);
  if(s.diff===-1&&!s.enemy.on)s.diff=0;
  s.players=raw.players.map((p,i)=>{p=p&&typeof p==='object'?p:{};let a={};for(const k in attrs)a[k]=clamp(p.attrs?.[k],0,5);a.R=Math.max(1,a.R);
    return {name:str(p.name,30),attrs:a,hp:clamp(p.hp,0,a.R*5),mp:clamp(p.mp,0,a.R*5),items:str(p.items,2000),notes:str(p.notes,2000),png:imageURL(p.png),corpo:imageURL(p.corpo),
      ...charPos(p,i),flip:!!p.flip,
      locked:typeof p.locked==='boolean'?p.locked:sumAttrs(a)===BUDGET,rested:!!p.rested,lv:clamp(p.lv??1,1,99),ficha:fichaValida(p.ficha)}});
  s.history=(Array.isArray(raw.history)?raw.history:[]).slice(-50).filter(r=>r&&Array.isArray(r.faces)&&+r.sides>=2&&+r.sides<=100&&Object.hasOwn(attrs,r.attr)).map(r=>{
    let faces=r.faces.slice(0,11).map(v=>clamp(v,1,+r.sides)),bonus=clamp(r.bonus,0,5);
    return {player:clamp(r.player,0,n-1),name:str(r.name,30),attr:r.attr,sides:+r.sides,faces,bonus,total:faces.length?faces.reduce((a,b)=>a+b,bonus):0,diff:clamp(r.diff,0,30),note:str(r.note,80)}});
  return s}

function charPos(p,i){let x=+p.x,y=+p.y,size=+p.size;if(!Number.isFinite(x)||!Number.isFinite(size))return NEWPOS(i);
  x=Math.max(0,Math.min(100,x));y=clamp(Number.isFinite(y)?y:0,0,500);size=clamp(size,100,1000);
  if((x===(i?76:25)&&y===0&&size===(i?760:800))||(x===(i?77:25)&&size===960)||(x===(i?85:15)&&size===930)||(x===(i?75:25)&&size===900)||(x===(i?68:32)&&size===730))return NEWPOS(i);
  return {x,y,size}}
// `dados` (opcional): números que o jogador leu no dado físico ou no celular; valem só se forem n inteiros de 1 até os lados.
function makeRoll(s,player,attr,sides,n,diff,note='',dados=null){
  const d20=RULES.die===20&&sides===6;if(d20)sides=20;
  let p=s.players[player],faces=Array.isArray(dados)&&dados.length===n&&dados.every(v=>Number.isInteger(v)&&v>=1&&v<=sides)?dados.slice():Array.from({length:n},()=>1+Math.floor(Math.random()*sides)),bonus=p.attrs[attr]*(d20?3:1);
  // d20: mais dados = vantagem (fica o maior), não soma
  const base=d20?Math.max(...faces):faces.reduce((a,b)=>a+b,0);
  return {player,name:p.name,attr,sides,faces,bonus,total:base+bonus,diff,note,...(d20&&n>1?{keep:'max'}:{})}}

// ───────── Mesa com vários jogadores ─────────
// Vez do destaque: gira entre todos (Tab no projetor).
const cycleActive=(active,n,dir=1)=>((active+dir)%n+n)%n;
// Quem reanima o caído `target`: o ajudante pedido, se estiver acordado; senão o próximo acordado depois dele. -1 = ninguém.
const reviverFor=(players,target,want)=>{
  const n=players.length;
  if(want!==undefined&&want!==target&&players[want]&&players[want].hp>0)return want;
  for(let k=1;k<n;k++){const j=(target+k)%n;if(players[j].hp>0)return j}
  return -1};
const allDown=players=>players.every(p=>p.hp<=0);
// Fagulha de cura: vai para quem está com a menor fração de Vida (o próprio jogador não conta). -1 = todos com Vida cheia.
const healTargetFor=(players,i)=>{
  let best=-1,frac=1;
  players.forEach((p,j)=>{if(j===i)return;const m=maxOf(p),f=m?p.hp/m:1;if(f<frac){frac=f;best=j}});
  return best};

// ───────── Barra de heróis (orbes) ─────────
// Com 3 ou mais jogadores a mesa mostra uma barra de painéis embaixo, com a cena em tela cheia.
// Com 2 (ou solo) continua a ficha grande de sempre.
const useHeroBar=n=>n>=3;
const orbFill=(v,max)=>max>0?Math.max(0,Math.min(1,v/max)):0;
const heroPanels=(players,active)=>players.map((p,i)=>{
  const max=maxOf(p);
  return {i,name:p.name,color:HERO_COLORS[i%HERO_COLORS.length],hp:p.hp,mp:p.mp,max,
    hpFill:orbFill(p.hp,max),mpFill:orbFill(p.mp,max),active:i===active,down:p.hp<=0}});
