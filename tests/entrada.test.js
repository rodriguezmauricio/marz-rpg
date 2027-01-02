// Tela de entrada (entrada.js): modo, lista de aventuras, progresso e entrega para a mesa.
// Só lógica pura. Rodar: node --test tests/entrada.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ctx = vm.createContext({ console });
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'entrada.js'), 'utf8') +
  '\n;this.X={EN_MODOS,enModoDe,enProgresso,enCampanhas,enLista,enModoInicial,enEntrega,enLerEntrega,enCodigo,enCodigoOk};', ctx);
const X = ctx.X, j = o => JSON.parse(JSON.stringify(o));

const est = (scene, visitadas, max = 10, pack = '') => ({ scene, sceneMax: max, pack, visited: Object.fromEntries(visitadas.map(n => [n, true])) });

test('modos são três, nessa ordem', () => assert.deepEqual(j(X.EN_MODOS), ['solo', 'casais', 'grupos']));

test('enModoDe: solo, a dois e grupo', () => {
  assert.equal(X.enModoDe({ solo: true }), 'solo');
  assert.equal(X.enModoDe({ solo: false }), 'casais');
  assert.equal(X.enModoDe({ solo: false, n: 2 }), 'casais');
  assert.equal(X.enModoDe({ solo: false, n: 4 }), 'grupos');
  assert.equal(X.enModoDe(null), 'casais');
});

test('enProgresso conta cenas visitadas e aguenta lixo', () => {
  assert.deepEqual(j(X.enProgresso(est(3, [1, 2, 3]))), { feito: 3, total: 10 });
  assert.deepEqual(j(X.enProgresso(est(1, [1], 12))), { feito: 1, total: 12 });
  assert.equal(X.enProgresso(null), null);
  assert.equal(X.enProgresso({}), null);
  assert.deepEqual(j(X.enProgresso({ sceneMax: 5, visited: { 1: true, 9: true, x: true } })), { feito: 1, total: 5 });
});

test('enCampanhas: sem lista salva, a campanha aberta vira a primeira', () => {
  const r = X.enCampanhas(null, est(2, [1, 2]));
  assert.equal(r.list.length, 1); assert.equal(r.current, 'c1'); assert.equal(r.list[0].solo, false);
  assert.deepEqual(j(X.enCampanhas(null, null)), { current: '', list: [] });
  const ok = X.enCampanhas({ current: 'a', list: [{ id: 'a', name: 'Um', solo: true }, { nome: 'sem id' }, null] }, null);
  assert.equal(ok.list.length, 1);
});

test('enLista: continuar vem primeiro, com progresso e capa da última cena', () => {
  const idx = { current: 'c1', list: [{ id: 'c1', name: 'A Academia da Névoa', solo: false, n: 2 }, { id: 'c2', name: 'Só minha', solo: true }] };
  const estados = { c1: est(3, [1, 2, 3]), c2: est(1, [1]) };
  const casais = X.enLista('casais', idx, estados);
  const it = casais.itens[0];
  assert.equal(it.tipo, 'continuar'); assert.equal(it.id, 'c1'); assert.equal(it.titulo, 'A Academia da Névoa');
  assert.equal(it.feito, 3); assert.equal(it.total, 10); assert.equal(it.capa, 'img/cena-3.webp');
  const nv = casais.itens.find(i => i.tipo === 'nova');
  assert.equal(nv.titulo, 'Nova partida'); assert.ok(nv.sub.startsWith('A Academia da Névoa, do começo.'));
  assert.equal(nv.criar.nome, 'A Academia da Névoa');
  assert.ok(casais.itens.some(i => i.tipo === 'breve'));
  assert.equal(casais.itens.filter(i => i.tipo === 'continuar').length, 1);
  const solo = X.enLista('solo', idx, estados);
  assert.equal(solo.itens[0].id, 'c2');
  assert.equal(solo.itens[0].feito, 1);
});

test('enLista: campanha de arquivo (pack) usa a capa do modo, nunca cena do site', () => {
  const idx = { current: 'c1', list: [{ id: 'c1', name: 'De fora', solo: false, n: 2 }] };
  const r = X.enLista('casais', idx, { c1: est(4, [1, 2, 3, 4], 17, 'arquivo') });
  assert.equal(r.itens[0].capa, r.capas.casais);
  assert.equal(r.itens[0].total, 17);
});

test('enLista: sem nada salvo mostra só "nova" e "em breve", e cada "nova" sabe o que criar', () => {
  const vazio = X.enLista('grupos', { current: '', list: [] }, {});
  assert.equal(vazio.itens[0].tipo, 'nova');
  assert.deepEqual(j(vazio.itens[0].criar), { solo: false, n: 4, nome: 'A Academia da Névoa' });
  assert.deepEqual(j(X.enLista('solo', null, {}).itens[0].criar), { solo: true, n: 2, nome: 'Nova campanha solo' });
  assert.deepEqual(j(X.enLista('casais', null, {}).itens[0].criar), { solo: false, n: 2, nome: 'A Academia da Névoa' });
  assert.equal(vazio.itens[vazio.itens.length - 1].tipo, 'breve');
});

test('enLista: modo que não existe cai em casais', () => assert.equal(X.enLista('xx', null, {}).modo, 'casais'));

test('enModoInicial: lembra o último, senão usa o da campanha aberta, senão casais', () => {
  const idx = { current: 'c2', list: [{ id: 'c1', solo: false, n: 2 }, { id: 'c2', solo: true }] };
  assert.equal(X.enModoInicial(idx, 'grupos'), 'grupos');
  assert.equal(X.enModoInicial(idx, 'lixo'), 'solo');
  assert.equal(X.enModoInicial(null, null), 'casais');
});

test('entrega para a mesa: abrir ou criar, e recusa o que vier torto', () => {
  const a = X.enEntrega({ tipo: 'continuar', id: 'c2' });
  assert.deepEqual(j(X.enLerEntrega(a)), { abrir: 'c2' });
  const c = X.enEntrega({ tipo: 'nova', criar: { solo: false, n: 4, nome: 'A Academia da Névoa' } });
  assert.deepEqual(j(X.enLerEntrega(c)), { criar: { solo: false, n: 4, nome: 'A Academia da Névoa' } });
  assert.equal(X.enEntrega({ tipo: 'breve' }), null);
  for (const ruim of [null, '', 'x', '{}', '{"v":1}', '{"v":1,"abrir":"../x"}', '{"v":2,"abrir":"c1"}', '{"v":1,"criar":{}}', '{"v":1,"criar":{"n":"x"}}'])
    assert.equal(X.enLerEntrega(ruim), null, String(ruim));
  const limpo = X.enLerEntrega('{"v":1,"criar":{"solo":0,"n":99,"nome":"' + 'x'.repeat(200) + '"}}');
  assert.equal(limpo.criar.n, 6); assert.equal(limpo.criar.solo, false); assert.equal(limpo.criar.nome.length, 60);
});

test('código da mesa: limpa como o celular e pede 4 letras ou mais', () => {
  assert.equal(X.enCodigo(' ab-c1 d2 x9'), 'ABC1D2');
  assert.equal(X.enCodigoOk('ab1'), false);
  assert.equal(X.enCodigoOk('ab12'), true);
  assert.equal(X.enCodigo(null), '');
});
