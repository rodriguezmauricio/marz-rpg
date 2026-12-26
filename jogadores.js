// MarzRPG · Pedaços puros que a mesa (index.html) e o celular (ficha.html) usam juntos.
// Só funções e constantes, nada de tela. Testado em tests/regras.test.js.
// Cores dos jogadores na mesa (3 ou mais jogadores): branco, laranja, roxo, dourado, ciano, rosa.
const HERO_COLORS=['#f3efe6','#ff6a1a','#a56cf0','#e6b535','#3fc1d9','#e0607e'];
// No celular a ficha é papel claro, então o branco vira um cinza-azulado que se lê no papel.
const PHONE_COLORS=['#7b819c','#e0662a','#8a56d6','#c99a1c','#2a9db5','#c8466a'];
// Quantos lugares a mesa tem (a mesa manda a lista de jogadores no estado).
const seatCount=S=>S&&Array.isArray(S.players)?S.players.length:0;
const validSeat=(S,i)=>Number.isInteger(i)&&i>=0&&i<seatCount(S);
// Quem está de pé enxerga o primeiro parceiro caído (para o botão Reanimar). -1 = nenhum.
const downPartner=(players,me)=>{
  if(!players[me]||players[me].hp<=0)return -1;
  for(let j=0;j<players.length;j++){if(j!==me&&players[j].hp<=0)return j}
  return -1};
// Parceiro com a menor fração de Vida (o próprio não conta). -1 = todos cheios. Usa p.max, que o celular recebe pronto.
const lowestOther=(players,me)=>{
  let best=-1,frac=1;
  players.forEach((p,j)=>{if(j===me)return;const f=p.max?p.hp/p.max:1;if(f<frac){frac=f;best=j}});
  return best};

// ── Ficha pronta e fixa (campanha de arquivo) ──
// O arquivo da campanha pode trazer o herói completo: classe, ataque básico, truques, equipamento e status.
// A mesa nasce com ele e não mostra a criação de personagem. Quem joga só muda o nome de exibição.
const FICHA_ATTRS=['F','H','R','A','PdF'];
const fTxt=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const fNum=(v,a,b)=>{const n=Math.round(Number(v));return Number.isFinite(n)?Math.min(b,Math.max(a,n)):a};
const fList=(v,n)=>Array.isArray(v)?v.slice(0,n):[];
function fichaValida(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const a=raw.ataque_basico&&typeof raw.ataque_basico==='object'?raw.ataque_basico:(raw.ataque&&typeof raw.ataque==='object'?raw.ataque:{});
  const st=raw.status&&typeof raw.status==='object'?raw.status:{};
  const obj=x=>x&&typeof x==='object'?x:{};
  return {fixa:true,
    classe:fTxt(raw.classe,40),especie:fTxt(raw.especie,40),jogador:fTxt(raw.jogadora||raw.jogador,30),
    ataque:{nome:fTxt(a.nome,40),tipo:fTxt(a.tipo,20),attr:FICHA_ATTRS.includes(a.atributo||a.attr)?(a.atributo||a.attr):'F',pm:fNum(a.custo_pm??a.pm,0,9),dano:fTxt(a.dano,40)},
    truques:fList(raw.truques,8).map(t=>({nome:fTxt(obj(t).nome,40),pm:fNum(obj(t).pm,0,9),efeito:fTxt(obj(t).efeito,200)})),
    equipamento:fList(raw.equipamento,12).map(e=>({item:fTxt(obj(e).item,60),nota:fTxt(obj(e).nota,120)})),
    condicoes:fList(st.condicoes,6).map(c=>fTxt(c,30)).filter(Boolean),
    personalidade:fTxt(raw.personalidade,200),motivo:fTxt(raw.motivo||raw.motivo_inicial,300)}}
const fichaFixa=p=>!!(p&&p.ficha&&p.ficha.fixa);
// Usa o truque n: gasta a Mana dele. Devolve {nome,pm} ou null (sem Mana, caído, truque que não existe).
function usarTruque(p,n){
  const t=p&&p.ficha&&Array.isArray(p.ficha.truques)&&Number.isInteger(n)?p.ficha.truques[n]:null;
  if(!t||p.hp<=0||p.mp<t.pm)return null;
  p.mp-=t.pm;return {nome:t.nome,pm:t.pm}}
