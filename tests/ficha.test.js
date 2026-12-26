// Fichas prontas e fixas de uma campanha de arquivo: o arquivo traz o herói completo (atributos, truques,
// equipamento, status) e a mesa nasce com ele, sem criar personagem. Os dados aqui são de mentira.
// Rodar: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ctx = vm.createContext({ console, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array, localStorage: { getItem: () => null } });
vm.runInContext(read('jogadores.js') + read('rules.js') + read('campanha-pack.js') +
  '\n;this.X={fichaValida,fichaFixa,usarTruque,validate,fresh,packValidate,aplicarHeroi,BUDGET};', ctx);
const X = ctx.X;
const IMG = 'data:image/webp;base64,AAAA';
const heroi = () => ({
  id: 'ana', nome: 'Ana-Heroi', jogadora: 'Ana', especie: 'Gata', classe: 'Arqueira', retrato: IMG,
  nivel: 1, xp: 0, atributos: { F: 0, H: 3, R: 2, A: 0, PdF: 2 }, pv: { atual: 10, max: 10 }, pm: { atual: 10, max: 10 },
  ataque_basico: { nome: 'Arco de Teste', tipo: 'distancia', atributo: 'PdF', custo_pm: 0, dano: 'PdF + 2 = 4' },
  truques: [{ nome: 'Olho de Gato', pm: 1, efeito: 'Enxerga no escuro' }, { nome: 'Salto', pm: 2, efeito: 'Pula longe' }],
  equipamento: [{ item: 'Capa', nota: 'Verde' }, { item: 'Corda' }],
  status: { condicoes: [], descansos_na_sessao: 0, descansos_max: 1, desmaiada: false },
  personalidade: 'Calma.', motivo_inicial: 'Achou um mapa.',
});

test('fichaValida: lê o herói do arquivo e marca como fixa', () => {
  const f = X.fichaValida(heroi());
  assert.equal(f.fixa, true);
  assert.equal(f.classe, 'Arqueira');
  assert.equal(f.especie, 'Gata');
  assert.equal(f.jogador, 'Ana');
  assert.deepEqual({ ...f.ataque }, { nome: 'Arco de Teste', tipo: 'distancia', attr: 'PdF', pm: 0, dano: 'PdF + 2 = 4' });
  assert.equal(f.truques.length, 2);
  assert.deepEqual({ ...f.truques[1] }, { nome: 'Salto', pm: 2, efeito: 'Pula longe' });
  assert.deepEqual({ ...f.equipamento[1] }, { item: 'Corda', nota: '' });
  assert.deepEqual([...f.condicoes], []);
  assert.equal(f.motivo, 'Achou um mapa.');
});

test('fichaValida: lixo vira null, textos e listas são cortados, atributo inválido vira F', () => {
  assert.equal(X.fichaValida(null), null);
  assert.equal(X.fichaValida('x'), null);
  assert.equal(X.fichaValida([]), null);
  const h = heroi();
  h.truques = Array.from({ length: 20 }, (_, i) => ({ nome: 'T'.repeat(200), pm: 99, efeito: 'e'.repeat(900) + i }));
  h.equipamento = Array.from({ length: 40 }, () => ({ item: 'i'.repeat(300) }));
  h.ataque_basico.atributo = 'XX'; h.classe = { a: 1 };
  h.status = { condicoes: Array.from({ length: 20 }, () => 'z'.repeat(99)) };
  const f = X.fichaValida(h);
  assert.equal(f.truques.length, 8);
  assert.equal(f.truques[0].nome.length, 40);
  assert.equal(f.truques[0].pm, 9);
  assert.equal(f.truques[0].efeito.length, 200);
  assert.equal(f.equipamento.length, 12);
  assert.equal(f.equipamento[0].item.length, 60);
  assert.equal(f.ataque.attr, 'F');
  assert.equal(f.classe, '');
  assert.equal(f.condicoes.length, 6);
  assert.equal(f.condicoes[0].length, 30);
});

test('fichaFixa: só a ficha vinda do arquivo é fixa', () => {
  assert.equal(X.fichaFixa({ ficha: X.fichaValida(heroi()) }), true);
  assert.equal(X.fichaFixa({ ficha: null }), false);
  assert.equal(X.fichaFixa({}), false);
});

test('usarTruque: gasta a Mana do truque e devolve o que foi usado', () => {
  const p = { hp: 5, mp: 4, ficha: X.fichaValida(heroi()) };
  const r = X.usarTruque(p, 1);
  assert.deepEqual({ ...r }, { nome: 'Salto', pm: 2 });
  assert.equal(p.mp, 2);
});

test('usarTruque: sem Mana, caído, truque que não existe ou sem ficha não gasta nada', () => {
  const f = X.fichaValida(heroi());
  const pobre = { hp: 5, mp: 1, ficha: f }; assert.equal(X.usarTruque(pobre, 1), null); assert.equal(pobre.mp, 1);
  const caido = { hp: 0, mp: 9, ficha: f }; assert.equal(X.usarTruque(caido, 0), null); assert.equal(caido.mp, 9);
  const ok = { hp: 5, mp: 9, ficha: f };
  assert.equal(X.usarTruque(ok, 7), null); assert.equal(X.usarTruque(ok, -1), null); assert.equal(X.usarTruque(ok, 'a'), null);
  const livre = { hp: 5, mp: 9, ficha: null }; assert.equal(X.usarTruque(livre, 0), null); assert.equal(livre.mp, 9);
  const grat = { hp: 5, mp: 0, ficha: X.fichaValida({ ...heroi(), truques: [{ nome: 'Mapa', pm: 0, efeito: 'x' }] }) };
  assert.deepEqual({ ...X.usarTruque(grat, 0) }, { nome: 'Mapa', pm: 0 }, 'truque de 0 Mana sempre pode');
});

test('validate: a ficha do herói sobrevive a salvar e abrir; sem ficha fica null', () => {
  const s = X.fresh(4);
  s.players[0].ficha = X.fichaValida(heroi());
  const v = X.validate(JSON.parse(JSON.stringify(s)));
  assert.equal(v.players[0].ficha.classe, 'Arqueira');
  assert.equal(v.players[0].ficha.fixa, true);
  assert.equal(v.players[1].ficha, null);
  s.players[2].ficha = { lixo: true };
  assert.equal(X.validate(JSON.parse(JSON.stringify(s))).players[2].ficha.classe, '', 'ficha torta é limpa, não quebra');
});

test('pacote: herói completo no arquivo traz atributos, Vida, Mana e ficha', () => {
  const pack = { formato: 'marzrpg-campanha', v: 1, id: 'm1', nome: 'M', cenas: [{ n: 1, nome: 'A', imagem: IMG }], herois: [heroi(), { nome: 'Só nome', retrato: IMG }] };
  const p = X.packValidate(pack);
  const h = p.herois[0];
  assert.equal(h.nome, 'Ana-Heroi');
  assert.deepEqual({ ...h.attrs }, { F: 0, H: 3, R: 2, A: 0, PdF: 2 });
  assert.equal(h.hp, 10); assert.equal(h.mp, 10); assert.equal(h.lv, 1);
  assert.equal(h.ficha.fixa, true);
  assert.equal(p.herois[1].ficha, null, 'herói só com nome e retrato continua como era');
  assert.equal(p.herois[1].attrs, null);
});

test('pacote: atributos fora da regra são arrumados (0 a 5, R mínimo 1, Vida e Mana até R x 5)', () => {
  const h = heroi(); h.atributos = { F: 9, H: -2, R: 0, A: 'x', PdF: 3 }; h.pv = { atual: 99 }; h.pm = {};
  const p = X.packValidate({ formato: 'marzrpg-campanha', v: 1, id: 'm1', nome: 'M', cenas: [{ n: 1, nome: 'A' }], herois: [h] });
  assert.deepEqual({ ...p.herois[0].attrs }, { F: 5, H: 0, R: 1, A: 0, PdF: 3 });
  assert.equal(p.herois[0].hp, 5);
  assert.equal(p.herois[0].mp, 5);
});

test('aplicarHeroi: a mesa nasce com a ficha pronta e travada', () => {
  const s = X.fresh(4);
  const pack = X.packValidate({ formato: 'marzrpg-campanha', v: 1, id: 'm1', nome: 'M', cenas: [{ n: 1, nome: 'A' }], herois: [heroi()] });
  const p = s.players[0];
  X.aplicarHeroi(p, pack.herois[0], true);
  assert.equal(p.name, 'Ana-Heroi');
  assert.deepEqual({ ...p.attrs }, { F: 0, H: 3, R: 2, A: 0, PdF: 2 });
  assert.equal(p.hp, 10); assert.equal(p.mp, 10);
  assert.equal(p.locked, true);
  assert.equal(p.ficha.fixa, true);
  assert.equal(p.items, '', 'o equipamento fica na ficha fixa, a caixa de Itens é dos jogadores');
  assert.equal(p.png, IMG);
  assert.equal(X.fichaFixa(p), true);
});

test('aplicarHeroi: sem retrato quando a mesa é de 2; herói só com nome não mexe nos atributos', () => {
  const s = X.fresh(2);
  const pack = X.packValidate({ formato: 'marzrpg-campanha', v: 1, id: 'm1', nome: 'M', cenas: [{ n: 1, nome: 'A' }], herois: [heroi(), { nome: 'Só nome', retrato: IMG }] });
  X.aplicarHeroi(s.players[0], pack.herois[0], false);
  assert.equal(s.players[0].png, '');
  X.aplicarHeroi(s.players[1], pack.herois[1], true);
  assert.equal(s.players[1].locked, false);
  assert.deepEqual({ ...s.players[1].attrs }, { F: 0, H: 0, R: 1, A: 0, PdF: 0 });
  assert.equal(s.players[1].name, 'Fran', 'nome já escrito na mesa não é trocado quando o herói é só nome e retrato');
});

test('corpo: imagem do herói inteiro (para a ficha grande) vem do arquivo, só imagem de dentro do arquivo', () => {
  const h = heroi(); h.corpo = IMG;
  const ruim = heroi(); ruim.corpo = 'https://x/y.png';
  const p = X.packValidate({ formato: 'marzrpg-campanha', v: 1, id: 'm1', nome: 'M', cenas: [{ n: 1, nome: 'A' }], herois: [h, ruim] });
  assert.equal(p.herois[0].corpo, IMG);
  assert.equal(p.herois[1].corpo, '');
  const s = X.fresh(4);
  X.aplicarHeroi(s.players[0], p.herois[0], true);
  assert.equal(s.players[0].corpo, IMG);
  const v = X.validate(JSON.parse(JSON.stringify(s)));
  assert.equal(v.players[0].corpo, IMG, 'sobrevive a salvar e abrir');
  s.players[1].corpo = 'javascript:alert(1)';
  assert.equal(X.validate(JSON.parse(JSON.stringify(s))).players[1].corpo, '');
});
