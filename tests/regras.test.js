// Testes das regras puras do MarzRPG (rules.js). Rodar: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// rules.js é um script de navegador (const globais). Roda num contexto isolado, sem localStorage.
function load() {
  const ctx = vm.createContext({ localStorage: { getItem: () => null }, console });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'jogadores.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'rules.js'), 'utf8') + '\n;this.R={fresh,validate,freshPlayer,maxOf,sumAttrs,MAX_PLAYERS,MIN_PLAYERS,cycleActive,reviverFor,healTargetFor,allDown,BUDGET,ENEMIES,makeRoll,orbFill,heroPanels,useHeroBar,HERO_COLORS,PHONE_COLORS,seatCount,validSeat,downPartner,lowestOther};', ctx);
  return ctx.R;
}
const R = load();
const clone = o => JSON.parse(JSON.stringify(o));

test('fresh() sem argumento continua com 2 jogadores (Mauricio e Fran)', () => {
  const s = R.fresh();
  assert.equal(s.players.length, 2);
  assert.deepEqual([...s.players.map(p => p.name)], ['Mauricio', 'Fran']);
});

test('fresh(4) cria 4 jogadores, nomes extras vazios, posições dos dois primeiros iguais às de antes', () => {
  const s = R.fresh(4);
  assert.equal(s.players.length, 4);
  assert.deepEqual([...s.players.map(p => p.name)], ['Mauricio', 'Fran', '', '']);
  assert.equal(s.players[0].x, 87.5);
  assert.equal(s.players[1].x, 12.5);
});

test('fresh() recusa quantidade fora de 2 a 6', () => {
  assert.throws(() => R.fresh(1));
  assert.throws(() => R.fresh(7));
});

test('validate aceita de 2 a 6 jogadores e mantém a quantidade', () => {
  for (const n of [2, 3, 4, 5, 6]) {
    const s = R.validate(clone(R.fresh(n)));
    assert.equal(s.players.length, n);
  }
});

test('validate recusa 1 e 7 jogadores', () => {
  const one = clone(R.fresh(2)); one.players.length = 1;
  assert.throws(() => R.validate(one), /inválido/);
  const seven = clone(R.fresh(6)); seven.players.push(clone(seven.players[0]));
  assert.throws(() => R.validate(seven), /inválido/);
});

test('validate: jogador destacado vai até n-1 e não passa disso', () => {
  const s = clone(R.fresh(4)); s.active = 3;
  assert.equal(R.validate(s).active, 3);
  s.active = 9;
  assert.equal(R.validate(s).active, 3);
  s.active = -2;
  assert.equal(R.validate(s).active, 0);
});

test('validate: histórico guarda rolagem do jogador 3 e descarta jogador inexistente', () => {
  const s = clone(R.fresh(4));
  const rolagem = p => ({ player: p, name: 'x', attr: 'H', sides: 6, faces: [4], bonus: 2, diff: 5, note: '' });
  s.history = [rolagem(3)];
  assert.equal(R.validate(s).history[0].player, 3);
  s.history = [rolagem(9)];
  assert.equal(R.validate(s).history[0].player, 3, 'jogador fora da mesa é limitado ao último');
});

test('validate: os 4 jogadores têm posições diferentes e dentro da tela', () => {
  const s = R.validate(clone(R.fresh(4)));
  const xs = new Set(s.players.map(p => p.x));
  assert.equal(xs.size, 4);
  for (const p of s.players) { assert.ok(p.x >= 0 && p.x <= 100); assert.ok(p.size >= 100 && p.size <= 1000) }
});

test('regras de criação continuam: 7 pontos, máximo 5, R mínimo 1, PV e PM = R x 5', () => {
  assert.equal(R.BUDGET, 7);
  const s = clone(R.fresh(4)); s.players[2].attrs = { F: 9, H: 0, R: 0, A: 0, PdF: 0 };
  const p = R.validate(s).players[2];
  assert.equal(p.attrs.F, 5);
  assert.equal(p.attrs.R, 1);
  assert.equal(R.maxOf(p), 5);
});

test('cycleActive gira entre todos, nos dois sentidos', () => {
  assert.equal(R.cycleActive(0, 4), 1);
  assert.equal(R.cycleActive(3, 4), 0);
  assert.equal(R.cycleActive(0, 4, -1), 3);
  assert.equal(R.cycleActive(0, 2), 1);
  assert.equal(R.cycleActive(1, 2), 0);
});

test('reviverFor: quem reanima é o próximo acordado depois do caído', () => {
  const s = R.fresh(4);
  s.players[1].hp = 0;
  assert.equal(R.reviverFor(s.players, 1), 2);
  s.players[2].hp = 0;
  assert.equal(R.reviverFor(s.players, 1), 3);
  s.players[3].hp = 0;
  assert.equal(R.reviverFor(s.players, 1), 0);
  s.players[0].hp = 0;
  assert.equal(R.reviverFor(s.players, 1), -1, 'todos caídos: ninguém reanima');
});

test('reviverFor aceita escolher o ajudante, se ele estiver acordado', () => {
  const s = R.fresh(4);
  s.players[1].hp = 0;
  assert.equal(R.reviverFor(s.players, 1, 3), 3);
  s.players[3].hp = 0;
  assert.equal(R.reviverFor(s.players, 1, 3), 2, 'ajudante pedido caído: cai no próximo acordado depois do caído');
  assert.equal(R.reviverFor(s.players, 1, 1), 2, 'ninguém reanima a si mesmo');
});

test('allDown só é verdade quando todos estão com 0 de Vida', () => {
  const s = R.fresh(3);
  assert.equal(R.allDown(s.players), false);
  s.players.forEach(p => { p.hp = 0 });
  assert.equal(R.allDown(s.players), true);
});

test('healTargetFor: a Fagulha cura quem está com a menor fração de Vida, nunca quem usou', () => {
  const s = R.fresh(4);
  s.players.forEach(p => { p.attrs.R = 2; p.hp = 10 });          // máximo 10
  s.players[1].hp = 8; s.players[2].hp = 3; s.players[3].hp = 6;
  assert.equal(R.healTargetFor(s.players, 0), 2);
  s.players[0].hp = 1;                                           // o próprio não conta
  assert.equal(R.healTargetFor(s.players, 0), 2);
});

test('healTargetFor: todos de Vida cheia => -1', () => {
  const s = R.fresh(4);
  s.players.forEach(p => { p.attrs.R = 2; p.hp = 10 });
  assert.equal(R.healTargetFor(s.players, 1), -1);
});

test('com 2 jogadores o comportamento antigo se mantém (parceiro = o outro)', () => {
  const s = R.fresh(2);
  s.players[1].hp = 0;
  assert.equal(R.reviverFor(s.players, 1), 0);
  s.players[0].attrs.R = 2; s.players[0].hp = 4;
  assert.equal(R.healTargetFor(s.players, 1), 0);
});

test('makeRoll continua somando dados + atributo (d6)', () => {
  const s = R.fresh(4);
  s.players[2].attrs.H = 3;
  const r = R.makeRoll(s, 2, 'H', 6, 2, 8);
  assert.equal(r.faces.length, 2);
  assert.equal(r.total, r.faces[0] + r.faces[1] + 3);
  assert.equal(r.player, 2);
});

// ───────── Barra de heróis (orbes) ─────────
test('orbFill: fração de 0 a 1, sem passar do limite nem ficar negativa', () => {
  assert.equal(R.orbFill(5, 10), 0.5);
  assert.equal(R.orbFill(12, 10), 1);
  assert.equal(R.orbFill(-3, 10), 0);
  assert.equal(R.orbFill(4, 0), 0);
});

test('useHeroBar: só com 3 ou mais jogadores; a dois, a ficha grande de sempre', () => {
  assert.equal(R.useHeroBar(2), false);
  assert.equal(R.useHeroBar(1), false);
  assert.equal(R.useHeroBar(3), true);
  assert.equal(R.useHeroBar(4), true);
});

test('heroPanels(4): um painel por jogador, com Vida, Mana, vez e caído', () => {
  const s = R.fresh(4);
  s.players[2].hp = 0;
  s.active = 1;
  const h = R.heroPanels(s.players, s.active);
  assert.equal(h.length, 4);
  assert.equal(h[1].active, true);
  assert.equal(h[0].active, false);
  assert.equal(h[2].down, true);
  assert.equal(h[2].hpFill, 0);
  assert.equal(h[0].hpFill, 1);
  assert.equal(h[0].mpFill, 1);
  assert.equal(h[0].hp, 5);
  assert.equal(h[0].max, 5);
  assert.equal(h[3].name, '');
});

test('heroPanels: cada jogador tem uma cor própria, e as cores não se repetem até 6', () => {
  const h = R.heroPanels(R.fresh(6).players, 0);
  const cores = new Set(h.map(p => p.color));
  assert.equal(cores.size, 6);
  assert.equal(R.HERO_COLORS.length, 6);
});

test('heroPanels não muda os jogadores', () => {
  const s = R.fresh(4);
  const antes = JSON.stringify(s.players);
  R.heroPanels(s.players, 0);
  assert.equal(JSON.stringify(s.players), antes);
});

// ───────── Celular com 3 ou mais jogadores (jogadores.js, usado também por ficha.html) ─────────
const gente = (...v) => v.map(([hp, max]) => ({ hp, max }));

test('seatCount: quantos lugares a mesa oferece (2 a 6)', () => {
  assert.equal(R.seatCount({ players: gente([1, 5], [1, 5], [1, 5]) }), 3);
  assert.equal(R.seatCount(null), 0);
  assert.equal(R.seatCount({ players: [] }), 0);
});

test('validSeat: só aceita lugar que existe nesta mesa', () => {
  const S = { players: gente([1, 5], [1, 5], [1, 5], [1, 5]) };
  assert.equal(R.validSeat(S, 3), true);
  assert.equal(R.validSeat(S, 4), false);
  assert.equal(R.validSeat(S, -1), false);
  assert.equal(R.validSeat(S, '2'), false);
  assert.equal(R.validSeat(S, null), false);
});

test('downPartner: quem pode reanimar enxerga o primeiro caído (se ele mesmo está de pé)', () => {
  const ps = gente([5, 5], [0, 5], [5, 5], [0, 5]);
  assert.equal(R.downPartner(ps, 0), 1);
  assert.equal(R.downPartner(ps, 2), 1);
  assert.equal(R.downPartner(ps, 1), -1, 'caído não reanima');
  assert.equal(R.downPartner(gente([5, 5], [5, 5], [5, 5]), 0), -1, 'ninguém caído');
});

test('downPartner com 2 jogadores continua o mesmo de antes', () => {
  assert.equal(R.downPartner(gente([5, 5], [0, 5]), 0), 1);
  assert.equal(R.downPartner(gente([0, 5], [5, 5]), 1), 0);
});

test('lowestOther: o outro com a menor fração de Vida; -1 se todos cheios', () => {
  assert.equal(R.lowestOther(gente([10, 10], [3, 10], [8, 10], [5, 10]), 0), 1);
  assert.equal(R.lowestOther(gente([2, 10], [10, 10], [10, 10]), 0), -1);
  assert.equal(R.lowestOther(gente([10, 10], [3, 10]), 1), -1, 'o próprio não conta');
});

test('lowestOther dá a mesma resposta que healTargetFor da mesa', () => {
  const s = R.fresh(4);
  s.players.forEach((p, i) => { p.attrs.R = 2; p.hp = [10, 4, 9, 6][i]; });
  const phone = s.players.map(p => ({ hp: p.hp, max: R.maxOf(p) }));
  for (let i = 0; i < 4; i++) assert.equal(R.lowestOther(phone, i), R.healTargetFor(s.players, i));
});

test('PHONE_COLORS: uma cor legível no papel para cada um dos 6, sem repetir', () => {
  assert.equal(R.PHONE_COLORS.length, 6);
  assert.equal(new Set(R.PHONE_COLORS).size, 6);
});

// ───────── Campanha de fora (mais de 10 cenas) ─────────
test('fresh() começa com 10 cenas e sem pacote de campanha', () => {
  const s = R.fresh();
  assert.equal(s.sceneMax, 10);
  assert.equal(s.pack, '');
});

test('validate mantém cena 14 de uma campanha com 17 cenas', () => {
  const raw = clone(R.fresh(4));
  raw.sceneMax = 17; raw.scene = 14; raw.pack = 'teste1'; raw.notes = { 14: 'nota', 17: 'fim' };
  const s = R.validate(raw);
  assert.equal(s.sceneMax, 17);
  assert.equal(s.scene, 14);
  assert.equal(s.pack, 'teste1');
  assert.equal(s.notes[14], 'nota');
  assert.equal(s.notes[17], 'fim');
  assert.equal(s.visited[14], true);
});

test('validate sem sceneMax continua cortando em 10 como antes', () => {
  const raw = clone(R.fresh(2)); raw.scene = 14;
  const s = R.validate(raw);
  assert.equal(s.sceneMax, 10);
  assert.equal(s.scene, 10);
});

test('validate limita sceneMax a 40 e a no mínimo 10, e o id do pacote a texto simples', () => {
  const alto = clone(R.fresh()); alto.sceneMax = 999; assert.equal(R.validate(alto).sceneMax, 40);
  const baixo = clone(R.fresh()); baixo.sceneMax = 3; assert.equal(R.validate(baixo).sceneMax, 10);
  const mau = clone(R.fresh()); mau.pack = '<img src=x>'; assert.equal(R.validate(mau).pack, '');
});

test('makeRoll com dados informados pelo jogador (dado físico) soma esses números, sem sortear', () => {
  const s = R.fresh(4);
  const r = R.makeRoll(s, 1, 'H', 6, 2, 8, '', [4, 3]);
  assert.deepEqual(Array.from(r.faces), [4, 3]);
  assert.equal(r.total, 7 + s.players[1].attrs.H);
  const so1 = R.makeRoll(s, 0, 'F', 6, 1, 8, '', [6]);
  assert.deepEqual(Array.from(so1.faces), [6]);
});
test('makeRoll ignora dados informados fora de 1..lados ou em quantidade errada e sorteia', () => {
  const s = R.fresh(4);
  for (const ruim of [[0], [7], [2, 2], [1.5], 'x']) {
    const r = R.makeRoll(s, 0, 'H', 6, 1, 8, '', ruim);
    assert.equal(r.faces.length, 1); assert.ok(r.faces[0] >= 1 && r.faces[0] <= 6);
  }
});
test('inimigo guarda o desvio (dificuldade para esquivar); sem desvio vale a regra de 8', () => {
  const s = R.fresh(4);
  assert.equal(R.validate(clone(s)).enemy.desvio, 8);
  s.enemy.desvio = 5;
  assert.equal(R.validate(clone(s)).enemy.desvio, 5);
  s.enemy.desvio = 99; assert.equal(R.validate(clone(s)).enemy.desvio, 30);
});
test('estado do livro-jogo sobrevive ao salvar e recarregar; lixo ou gigante some', () => {
  const s = R.fresh(4);
  assert.equal(R.validate(clone(s)).livro, null);
  s.livro = { id: 's1', cena: 'c2', marcas: ['a'] };
  assert.deepEqual(JSON.parse(JSON.stringify(R.validate(clone(s)).livro)), { id: 's1', cena: 'c2', marcas: ['a'] });
  s.livro = ['x']; assert.equal(R.validate(clone(s)).livro, null);
  s.livro = 'texto'; assert.equal(R.validate(clone(s)).livro, null);
  s.livro = { id: 's1', marcas: ['x'.repeat(80000)] }; assert.equal(R.validate(clone(s)).livro, null);
});
