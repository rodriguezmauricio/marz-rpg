// Testes do pacote de campanha (campanha-pack.js): a campanha mora num arquivo de fora do site,
// as cenas surpresa vão seladas (AES-GCM) e só abrem com a palavra do mestre.
// A campanha deste arquivo é de mentira. Rodar: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

function load() {
  const ctx = vm.createContext({ console, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'campanha-pack.js'), 'utf8') +
    '\n;this.C={packValidate,sealScene,openSealed,sceneView,packNames,sceneNumbers,SCENE_LIMIT,PACK_FORMAT,revealWordOk};', ctx);
  return ctx.C;
}
const C = load();
const IMG = 'data:image/webp;base64,AAAA';
const falsa = () => ({
  formato: 'marzrpg-campanha', v: 1, id: 'teste1', nome: 'Campanha de mentira',
  cenas: [
    { n: 1, nome: 'A ponte', imagem: IMG, nota: 'Chegada' },
    { n: 2, nome: 'O poço', imagem: IMG },
    { n: 3, selada: { sal: 'x', iv: 'y', dados: 'z' } },
  ],
});

test('packValidate aceita a campanha de mentira e normaliza', () => {
  const p = C.packValidate(falsa());
  assert.equal(p.id, 'teste1');
  assert.equal(p.nome, 'Campanha de mentira');
  assert.equal(p.cenas.length, 3);
  assert.equal(p.cenas[0].nome, 'A ponte');
  assert.equal(p.cenas[2].selada.dados, 'z');
});

test('packValidate recusa arquivo que não é campanha', () => {
  assert.throws(() => C.packValidate(null));
  assert.throws(() => C.packValidate({ formato: 'outra-coisa', cenas: [] }));
  assert.throws(() => C.packValidate({ ...falsa(), cenas: [] }), /inválido/);
  assert.throws(() => C.packValidate({ ...falsa(), v: 99 }));
});

test('packValidate recusa cena repetida, fora do limite ou imagem que não é imagem', () => {
  const dup = falsa(); dup.cenas[1].n = 1;
  assert.throws(() => C.packValidate(dup));
  const fora = falsa(); fora.cenas[1].n = C.SCENE_LIMIT + 1;
  assert.throws(() => C.packValidate(fora));
  const mau = falsa(); mau.cenas[0].imagem = 'javascript:alert(1)';
  assert.throws(() => C.packValidate(mau));
  const http = falsa(); http.cenas[0].imagem = 'https://exemplo.com/a.png';
  assert.throws(() => C.packValidate(http), 'imagem tem que vir dentro do arquivo');
});

test('packValidate corta textos compridos e tira o que não é texto', () => {
  const r = falsa(); r.nome = 'x'.repeat(500); r.cenas[0].nome = { a: 1 }; r.cenas[0].nota = 'y'.repeat(5000);
  const p = C.packValidate(r);
  assert.equal(p.nome.length, 100);
  assert.equal(p.cenas[0].nome, '');
  assert.equal(p.cenas[0].nota.length, 300);
});

test('selar e abrir: a palavra certa devolve a cena, a errada devolve null', async () => {
  const sel = await C.sealScene({ nome: 'Segredo', imagem: IMG, nota: 'n' }, 'lua de ferro');
  assert.ok(sel.sal && sel.iv && sel.dados);
  const ok = await C.openSealed(sel, 'lua de ferro');
  assert.equal(ok.nome, 'Segredo');
  assert.equal(ok.imagem, IMG);
  assert.equal(await C.openSealed(sel, 'lua de ouro'), null);
});

test('a palavra ignora maiúsculas, acentos e espaços nas pontas', async () => {
  const sel = await C.sealScene({ nome: 'S', imagem: IMG }, 'Coração de Pedra');
  assert.ok(await C.openSealed(sel, '  coracao de pedra '));
});

test('o selado não entrega nada: nem o nome nem o texto aparecem no arquivo', async () => {
  const sel = await C.sealScene({ nome: 'NomeSecretoXYZ', imagem: IMG, nota: 'NotaSecretaXYZ' }, 'palavra');
  const txt = JSON.stringify(sel);
  assert.ok(!txt.includes('NomeSecretoXYZ') && !txt.includes('NotaSecretaXYZ'));
});

test('dois selos da mesma cena e palavra são diferentes (sal e iv novos)', async () => {
  const a = await C.sealScene({ nome: 'S', imagem: IMG }, 'p'), b = await C.sealScene({ nome: 'S', imagem: IMG }, 'p');
  assert.notEqual(a.dados, b.dados);
  assert.notEqual(a.sal, b.sal);
});

test('sceneView: cena aberta mostra tudo, selada mostra só o número', () => {
  const p = C.packValidate(falsa());
  const a = C.sceneView(p, {}, 1);
  assert.deepEqual({ n: a.n, locked: a.locked, nome: a.nome, imagem: a.imagem }, { n: 1, locked: false, nome: 'A ponte', imagem: IMG });
  const s = C.sceneView(p, {}, 3);
  assert.equal(s.locked, true);
  assert.equal(s.nome, '');
  assert.equal(s.imagem, '');
});

test('sceneView: depois de revelada a cena selada aparece', () => {
  const p = C.packValidate(falsa());
  const v = C.sceneView(p, { 3: { nome: 'Revelada', imagem: IMG, nota: '' } }, 3);
  assert.equal(v.locked, false);
  assert.equal(v.nome, 'Revelada');
});

test('sceneView de número que não existe devolve cena vazia e aberta', () => {
  const p = C.packValidate(falsa());
  const v = C.sceneView(p, {}, 9);
  assert.equal(v.nome, '');
  assert.equal(v.imagem, '');
});

test('packNames e sceneNumbers: nomes por posição, selada vira texto neutro', () => {
  const p = C.packValidate(falsa());
  assert.deepEqual([...C.sceneNumbers(p)], [1, 2, 3]);
  const nomes = C.packNames(p, {});
  assert.equal(nomes[0], 'A ponte');
  assert.equal(nomes[2], 'Cena selada');
  assert.equal(C.packNames(p, { 3: { nome: 'Revelada', imagem: IMG } })[2], 'Revelada');
});

test('revealWordOk: palavra vazia ou curta demais não tenta abrir', () => {
  assert.equal(C.revealWordOk(''), false);
  assert.equal(C.revealWordOk('  '), false);
  assert.equal(C.revealWordOk('ab'), false);
  assert.equal(C.revealWordOk('lua'), true);
});

test('herois: nomes e retratos opcionais vêm no arquivo, no máximo 6, só imagem de dentro do arquivo', () => {
  const r = falsa();
  r.herois = [{ nome: 'Ana', retrato: IMG }, { nome: 'Bia', retrato: 'https://x/y.png' }, { nome: 5, retrato: IMG }, ...Array(10).fill({ nome: 'X', retrato: IMG })];
  const p = C.packValidate(r);
  assert.equal(p.herois.length, 6);
  assert.deepEqual({ ...p.herois[0] }, { nome: 'Ana', retrato: IMG });
  assert.equal(p.herois[1].retrato, '', 'retrato de fora do arquivo vira vazio');
  assert.equal(p.herois[2].nome, '', 'nome que não é texto vira vazio');
});

test('herois ausente vira lista vazia', () => {
  assert.deepEqual([...C.packValidate(falsa()).herois], []);
});
