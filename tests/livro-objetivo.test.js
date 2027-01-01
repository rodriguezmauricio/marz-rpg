// Objetivo sempre na tela e lista de fatos (regras de 31 dez: o objetivo fica no mesmo lugar ate o fim; uma lista de fatos que os jogadores podem abrir).
// Roteiro inventado (Ana, Bia), nada da campanha real.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../livro.js'), 'utf8') + fs.readFileSync(path.join(__dirname, '../voz.js'), 'utf8') +
  '\n;this.X={lvValido,lvNovo,lvLimpo,lvIr,lvObjetivo,lvFatos};', ctx);
const X = ctx.X, j = o => JSON.parse(JSON.stringify(o));
const raw = () => ({
  formato: 'marzrpg-livro', id: 's1', sessao: 1, titulo: 'Teste', objetivo: 'Levar a lanterna ate a ponte.', marcas_iniciais: [],
  cenas: [
    { id: 'c1', titulo: 'Portao', imagem: 'cena-01', texto: 'Um portao.', fatos: ['A lanterna esta apagada.', 'Ana tem a chave.'], saida: { vai_para: 'c2' } },
    { id: 'c2', titulo: 'Jardim', imagem: 'cena-02', texto: 'Um jardim.', objetivo: 'Achar outro caminho ate a ponte.', fatos: ['A trilha foi fechada.', 'Ana tem a chave.'], saida: { vai_para: 'c3' } },
    { id: 'c3', titulo: 'Ponte', imagem: 'cena-02', texto: 'Uma ponte.', saida: { vai_para: 'fim1' } }],
  fim_da_sessao: { id: 'fim1', resumo_para_proxima_vez: 'Resumo.', proxima: '' }, tabelas: {},
});
const mk = (f) => { const r = raw(); if (f) f(r); const rot = X.lvValido(r); return { rot, L: rot && X.lvNovo(rot) } };

test('o roteiro guarda o objetivo da sessao, o da cena e os fatos, com limites', () => {
  const { rot } = mk(r => { r.objetivo = 'x'.repeat(500); r.cenas[0].fatos = Array.from({ length: 30 }, (_, i) => 'fato ' + i + ' ' + 'y'.repeat(300)); });
  assert.equal(rot.objetivo.length, 200);
  assert.equal(rot.cenas[0].fatos.length, 12);
  assert.ok(rot.cenas[0].fatos.every(f => f.length <= 160));
  assert.equal(rot.cenas[1].objetivo, 'Achar outro caminho ate a ponte.');
  assert.equal(rot.cenas[2].objetivo, '');
});

test('sem objetivo nem fatos no roteiro, nada aparece (roteiro antigo segue igual)', () => {
  const { rot, L } = mk(r => { delete r.objetivo; r.cenas.forEach(c => { delete c.fatos; delete c.objetivo; }); });
  assert.equal(X.lvObjetivo(rot, L), '');
  assert.deepEqual(j(X.lvFatos(rot, L)), []);
});

test('o objetivo e o da sessao ate uma cena trocar, e fica o da ultima que trocou', () => {
  const { rot, L } = mk();
  assert.equal(X.lvObjetivo(rot, L), 'Levar a lanterna ate a ponte.');
  X.lvIr(rot, L, 'c2'); assert.equal(X.lvObjetivo(rot, L), 'Achar outro caminho ate a ponte.');
  X.lvIr(rot, L, 'c3'); assert.equal(X.lvObjetivo(rot, L), 'Achar outro caminho ate a ponte.', 'c3 nao muda, fica o anterior');
});

test('os fatos sao so os das cenas ja visitadas, na ordem, sem repetir', () => {
  const { rot, L } = mk();
  assert.deepEqual(j(X.lvFatos(rot, L)), ['A lanterna esta apagada.', 'Ana tem a chave.']);
  X.lvIr(rot, L, 'c2');
  assert.deepEqual(j(X.lvFatos(rot, L)), ['A lanterna esta apagada.', 'Ana tem a chave.', 'A trilha foi fechada.']);
  assert.ok(!X.lvFatos(rot, L).includes('fato de cena futura'));
});

test('uma cena que ainda nao veio nunca entra na lista', () => {
  const { rot, L } = mk(r => { r.cenas[2].fatos = ['Segredo da ponte.']; });
  assert.ok(!X.lvFatos(rot, L).includes('Segredo da ponte.'));
  X.lvIr(rot, L, 'c2'); assert.ok(!X.lvFatos(rot, L).includes('Segredo da ponte.'));
  X.lvIr(rot, L, 'c3'); assert.ok(X.lvFatos(rot, L).includes('Segredo da ponte.'));
});

test('o estado guardado volta com as cenas vistas; lixo e cena desconhecida sao ignorados', () => {
  const { rot, L } = mk(); X.lvIr(rot, L, 'c2');
  const volta = X.lvLimpo(j(L), rot);
  assert.deepEqual(j(volta.vistas), ['c1', 'c2']);
  const sujo = X.lvLimpo({ ...j(L), vistas: ['c2', 'nao-existe', 7, 'c2'] }, rot);
  assert.deepEqual(j(sujo.vistas), ['c1', 'c2'], 'a primeira cena sempre conta, sem repetir');
  const antigo = j(L); delete antigo.vistas;
  assert.deepEqual(j(X.lvLimpo(antigo, rot).vistas), ['c1', 'c2'], 'estado antigo sem vistas: a cena atual e a primeira contam');
});

test('voltar para uma cena ja vista nao repete nada', () => {
  const { rot, L } = mk(); X.lvIr(rot, L, 'c2'); X.lvIr(rot, L, 'c1');
  assert.deepEqual(j(L.vistas), ['c1', 'c2']);
});
