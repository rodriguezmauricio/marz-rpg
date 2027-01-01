// O roteiro do livro-jogo vai selado dentro do arquivo da campanha (AES-GCM), com uma palavra da sessão.
// Roteiro de mentira. Rodar: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const ctx = vm.createContext({ console, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array });
const src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
vm.runInContext(src('jogadores.js') + src('livro.js') + src('campanha-pack.js') + '\n;this.C={packValidate,sealLivro,openLivro,lvmLivros};', ctx);
const C = ctx.C, j = o => JSON.parse(JSON.stringify(o));
const rot = () => ({ formato: 'marzrpg-livro', id: 's1', sessao: 1, titulo: 'Mentira', cenas: [{ id: 'c1', titulo: 'A', imagem: 'cena-01', texto: 'Texto secreto de mentira.', regra_de_saida: { vai_para: 'fim1' } }], fim_da_sessao: { id: 'fim1' } });
const pack = extra => ({ formato: 'marzrpg-campanha', v: 1, id: 'p1', nome: 'P', cenas: [{ n: 1, nome: 'A', imagem: '' }], ...extra });

test('selar e abrir o roteiro: só a palavra certa abre, e o texto não aparece no arquivo', async () => {
  const sel = await C.sealLivro(rot(), 'Palavra da Sessão');
  assert.ok(sel.sal && sel.iv && sel.dados);
  assert.equal(JSON.stringify(sel).includes('secreto'), false, 'nada legível no arquivo');
  const aberto = await C.openLivro(sel, 'palavra da sessao');
  assert.equal(aberto.cenas[0].texto, 'Texto secreto de mentira.', 'sem acento nem maiúscula');
  assert.equal(await C.openLivro(sel, 'outra coisa'), null);
});
test('abrir devolve null se o roteiro de dentro é inválido', async () => {
  const sel = await C.sealLivro({ formato: 'lixo', cenas: [] }, 'palavra');
  assert.equal(await C.openLivro(sel, 'palavra'), null);
});
test('o arquivo da campanha guarda o roteiro só selado e continua valendo sem ele', async () => {
  const sel = await C.sealLivro(rot(), 'palavra');
  const p = C.packValidate(pack({ livro: { selado: sel } }));
  assert.equal(p.livro.selado.dados, sel.dados);
  assert.equal(C.packValidate(pack({})).livro, null);
  assert.throws(() => C.packValidate(pack({ livro: { formato: 'marzrpg-livro', cenas: [] } })), /inválido/, 'roteiro às claras não entra no arquivo');
  assert.throws(() => C.packValidate(pack({ livro: { selado: { sal: 'x', iv: 'y', dados: '<script>' } } })), /inválido/);
});

// ── varias sessões no mesmo arquivo: "livro" é a sessão 1, "livros" são as outras, cada uma com a sua palavra ──
test('o arquivo guarda as outras sessões em "livros", cada uma selada com a sua palavra', async () => {
  const a = await C.sealLivro(rot(), 'palavra dois'), b = await C.sealLivro(rot(), 'palavra tres'), v = await C.sealLivro(rot(), 'palavra dois');
  const p = C.packValidate(pack({ livros: [{ sessao: 2, selado: a, voz: { selado: v } }, { sessao: 3, selado: b }] }));
  assert.deepEqual(j(p.livros.map(x => x.sessao)), [2, 3]);
  assert.equal(p.livros[0].selado.dados, a.dados);
  assert.equal(p.livros[0].voz.selado.dados, v.dados);
  assert.equal(p.livros[1].voz, null);
  assert.deepEqual(j(C.packValidate(pack({})).livros), [], 'sem livros extras segue igual');
});
test('"livros" recusa roteiro às claras, sessão repetida, sessão fora da faixa e excesso', async () => {
  const a = await C.sealLivro(rot(), 'p');
  assert.throws(() => C.packValidate(pack({ livros: [{ sessao: 2, formato: 'marzrpg-livro', cenas: [] }] })), /inválido/);
  assert.throws(() => C.packValidate(pack({ livros: [{ sessao: 2, selado: a }, { sessao: 2, selado: a }] })), /inválido/);
  assert.throws(() => C.packValidate(pack({ livros: [{ sessao: 1, selado: a }] })), /inválido/, 'a sessão 1 é o "livro"');
  assert.throws(() => C.packValidate(pack({ livros: [{ sessao: 120, selado: a }] })), /inválido/);
  assert.throws(() => C.packValidate(pack({ livros: Array.from({ length: 9 }, (_, i) => ({ sessao: i + 2, selado: a })) })), /inválido/);
  assert.throws(() => C.packValidate(pack({ livros: 'x' })), /inválido/);
});
test('lvmLivros lista os livros da campanha com as chaves do navegador (a sessão 1 mantém a chave antiga)', async () => {
  const a = await C.sealLivro(rot(), 'p'), p = C.packValidate(pack({ livro: { selado: a, voz: { selado: a } }, livros: [{ sessao: 2, selado: a, voz: { selado: a } }, { sessao: 4, selado: a }] }));
  const l = j(C.lvmLivros(p));
  assert.deepEqual(l.map(x => [x.n, x.chL, x.chV, !!x.vozSel]), [[1, 'livro:p1', 'voz:p1', true], [2, 'livro:p1:2', 'voz:p1:2', true], [4, 'livro:p1:4', 'voz:p1:4', false]]);
  assert.deepEqual(j(C.lvmLivros(C.packValidate(pack({})))), []);
  assert.deepEqual(C.lvmLivros(null).length, 0);
  assert.deepEqual(j(C.lvmLivros(C.packValidate(pack({ livros: [{ sessao: 3, selado: a }] })))).map(x => x.n), [3], 'só com extras também vale');
});
