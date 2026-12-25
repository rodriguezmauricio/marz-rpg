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
