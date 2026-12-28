// Cola entre o livro-jogo e a mesa: pontos dos heróis na cena, efeitos nos jogadores, inimigo do livro. Tudo de mentira.
// Rodar: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const ctx = vm.createContext({ console, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array });
const src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
vm.runInContext(src('jogadores.js') + src('livro.js') + src('campanha-pack.js') + '\n;this.X={packValidate,sealScene,openSealed,sceneView,lvmIndice,lvmCtx,lvmEventos,lvmPm,lvmLayout,lvmInimigo};', ctx);
const X = ctx.X, j = o => JSON.parse(JSON.stringify(o));
const eq = (a, b) => assert.deepStrictEqual(j(a), b);
const maxOf = p => p.attrs.R * 5;
const grupo = () => [
  { name: 'Ana', hp: 10, mp: 10, attrs: { R: 2 } }, { name: 'Bía', hp: 4, mp: 2, attrs: { R: 2 } },
  { name: 'Caio', hp: 0, mp: 5, attrs: { R: 1 } }, { name: 'Dani', hp: 15, mp: 15, attrs: { R: 3 } }];

// ── Pontos dos heróis na cena (ancoras) ──
const pack = extra => ({ formato: 'marzrpg-campanha', v: 1, id: 'p1', nome: 'P', cenas: [{ n: 1, nome: 'A', imagem: '', ...extra }] });
test('ancoras da cena: x e y de 0 a 100 por herói, o resto some', () => {
  const p = X.packValidate(pack({ ancoras: { ana: [20, 70], bia: { x: 40.6, y: 72 }, caio: [150, -5], dani: 'aqui', 'Nome Ruim!': [1, 1] } }));
  eq(p.cenas[0].ancoras, { ana: { x: 20, y: 70 }, bia: { x: 41, y: 72 }, caio: { x: 100, y: 0 } });
});
test('cena sem ancoras fica com objeto vazio', () => {
  eq(X.packValidate(pack({})).cenas[0].ancoras, {});
  eq(X.sceneView(X.packValidate(pack({ ancoras: { ana: [10, 10] } })), {}, 1).ancoras, { ana: { x: 10, y: 10 } });
});
test('ancoras de cena selada vão dentro do selo', async () => {
  const sel = await X.sealScene({ n: 2, nome: 'Segredo', imagem: '', ancoras: { ana: [30, 60] } }, 'palavra');
  assert.equal(JSON.stringify(sel).includes('ana'), false);
  const aberto = await X.openSealed(sel, 'palavra');
  eq(aberto.ancoras, { ana: { x: 30, y: 60 } });
});

// ── Quem é quem ──
test('herói do roteiro acha o jogador pelo nome sem acento', () => {
  const g = grupo();
  assert.equal(X.lvmIndice(g, 'bia'), 1);
  assert.equal(X.lvmIndice(g, 'dani'), 3);
  assert.equal(X.lvmIndice(g, 'ninguem'), -1);
});
test('contexto do livro: só quem está de pé age, e a Mana de cada um vem junto', () => {
  const c = X.lvmCtx(grupo());
  eq(c.herois, ['ana', 'bia', 'dani']);
  eq(c.pm, { ana: 10, bia: 2, caio: 5, dani: 15 });
});

// ── Efeitos nos jogadores ──
test('vida: dano e cura respeitam o teto e o chão', () => {
  const g = grupo();
  const r = X.lvmEventos(g, { pv: [{ heroi: 'ana', delta: -3 }, { heroi: 'bia', delta: 99 }, { heroi: 'dani', delta: -99 }], descanso: null, tabelas: [] }, maxOf);
  assert.deepEqual([g[0].hp, g[1].hp, g[3].hp], [7, 10, 0]);
  assert.equal(r.linhas.length, 3);
  assert.ok(r.linhas[0].includes('Ana') && r.linhas[0].includes('3'));
});
test('vida de herói que não existe na mesa é ignorada sem quebrar', () => {
  const g = grupo(); const r = X.lvmEventos(g, { pv: [{ heroi: 'fantasma', delta: -5 }], descanso: null, tabelas: [] }, maxOf);
  assert.deepEqual(g.map(p => p.hp), [10, 4, 0, 15]); eq(r.linhas, []);
});
test('descanso: metade do máximo em Vida e Mana de quem está de pé, no teto', () => {
  const g = grupo();
  X.lvmEventos(g, { pv: [], descanso: 'metade', tabelas: [] }, maxOf);
  assert.deepEqual(g.map(p => [p.hp, p.mp]), [[10, 10], [9, 7], [0, 5], [15, 15]]);
});
test('tabelas pedidas pelo efeito voltam para a tela rolar', () => {
  eq(X.lvmEventos(grupo(), { pv: [], descanso: null, tabelas: ['pocoes_d6'] }, maxOf).tabelas, ['pocoes_d6']);
});
test('Mana gasta pelo truque: desconta, nunca fica negativa, e avisa se não deu', () => {
  const g = grupo();
  assert.equal(X.lvmPm(g, 'ana', 3), true); assert.equal(g[0].mp, 7);
  assert.equal(X.lvmPm(g, 'bia', 3), false); assert.equal(g[1].mp, 2);
  assert.equal(X.lvmPm(g, 'dani', 0), true); assert.equal(g[3].mp, 15);
});

// ── Onde ficam as barras ──
test('com os quatro pontos a cena usa as barras no corpo, na ordem da mesa', () => {
  const anc = { ana: { x: 20, y: 70 }, bia: { x: 40, y: 72 }, caio: { x: 60, y: 74 }, dani: { x: 80, y: 71 } };
  const l = X.lvmLayout(anc, grupo());
  assert.equal(l.modo, 'corpo');
  eq(l.pos.map(p => [p.i, p.x, p.y]), [[0, 20, 70], [1, 40, 72], [2, 60, 74], [3, 80, 71]]);
});
test('só parte do grupo aparece na imagem: quem tem ponto leva a barra no corpo, os outros ficam fora da cena', () => {
  const l = X.lvmLayout({ bia: { x: 26, y: 78 }, dani: { x: 55, y: 66 } }, grupo());
  assert.equal(l.modo, 'corpo');
  eq(l.pos.map(p => [p.i, p.x, p.y]), [[1, 26, 78], [3, 55, 66]]);
  eq(l.fora, [0, 2]);
});
test('com os quatro pontos ninguém fica fora da cena', () => {
  const anc = { ana: { x: 20, y: 70 }, bia: { x: 40, y: 72 }, caio: { x: 60, y: 74 }, dani: { x: 80, y: 71 } };
  eq(X.lvmLayout(anc, grupo()).fora, []);
});
test('nenhum ponto na cena: a fita da borda, como antes', () => {
  const l = X.lvmLayout({}, grupo());
  assert.equal(l.modo, 'fita'); eq(l.fora, []);
  assert.equal(X.lvmLayout(null, grupo()).modo, 'fita');
});

// ── Inimigo do livro na mesa ──
test('inimigo do livro vira o combate da mesa, com o desvio dele', () => {
  const e = X.lvmInimigo({ nome: 'Sapo', defesa: 6, vida: 12, dano: 3, desvio: 4 }, 1);
  eq(e, { on: true, preset: 'custom', name: 'Sapo', def: 6, max: 12, hp: 12, dmg: 3, mpMax: 0, mp: 0, desvio: 4 });
  assert.equal(X.lvmInimigo({ nome: 'Sapo', defesa: 6, vida: 12, dano: 3, desvio: 4 }, 2).max, 24, 'multiplicador da mesa');
  assert.equal(X.lvmInimigo(null, 1), null);
});
