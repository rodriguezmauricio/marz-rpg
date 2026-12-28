// O roteiro do livro-jogo vai selado dentro do arquivo da campanha (AES-GCM), com uma palavra da sessão.
// Roteiro de mentira. Rodar: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const ctx = vm.createContext({ console, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array });
const src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
vm.runInContext(src('jogadores.js') + src('livro.js') + src('campanha-pack.js') + '\n;this.C={packValidate,sealLivro,openLivro};', ctx);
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
