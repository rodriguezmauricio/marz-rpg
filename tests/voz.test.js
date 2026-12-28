// Narração do livro-jogo: cada texto do roteiro tem um clipe; o áudio vai selado no arquivo da campanha.
// Roteiro e clipes de mentira. Rodar: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const ctx = vm.createContext({ console, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array });
const src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
vm.runInContext(src('jogadores.js') + src('livro.js') + src('voz.js') + src('campanha-pack.js') + '\n;this.X={lvValido,lvNovo,vzChave,vzTextos,vzMontar,vzValido,vzFila,vzIndices,vzPartesCena,packValidate,sealVoz,openVoz};', ctx);
const X = ctx.X, j = o => JSON.parse(JSON.stringify(o));
const eq = (a, b, m) => assert.deepStrictEqual(j(a), b, m);

const raw = () => ({
  formato: 'marzrpg-roteiro', id: 's1', sessao: 1, titulo: 'Teste', marcas_iniciais: [],
  cenas: [
    { id: 'c1', titulo: 'Portão', imagem: 'cena-01', texto: 'Um portão.',
      texto_se: [{ se: { marca: 'amigo' }, texto: 'Ele sorri.' }],
      tocaveis: [{ id: 'flor', rotulo: 'Flor', texto: 'Morna.', efeitos: [] }],
      assuntos: [{ id: 'a1', rotulo: 'Perguntar', falas: [{ quem: 'Guia', texto: 'Oi.' }, { quem: 'Pip', texto: 'Tchau.' }], efeitos: [] }],
      momentos: [{ heroi: 'ana', pergunta: 'E agora?', opcoes: [{ id: 'ousada', rotulo: 'Corre', texto: 'Ela corre.', efeitos: [] }] }],
      acoes: [
        { id: 'planar', rotulo: 'Planar', heroi: 'caio', custo_pm: 1, teste: { atributo: 'H', dif: 5 }, resultados: { brilhante: { texto: 'Voa.', efeitos: [] }, sucesso: { texto: 'Passa.', efeitos: [] }, falha: { texto: 'Cai.', efeitos: [] } } },
        { id: 'faro', rotulo: 'Faro', heroi: 'dani', custo_pm: 2, teste: null, resultado: { texto: 'Cheira.', efeitos: [] } }],
      inimigo: { nome: 'Bicho', defesa: 6, vida: 15, dano: 3 },
      resultado_do_combate: { vitoria_por_dano: { texto: 'Foge.', efeitos: [{ fim_combate: true }] } },
      regra_de_saida: { vai_para: 'c2', texto_ao_abrir: 'A porta abre.' }, sai_se: { combate_encerrado: true } },
    { id: 'c2', titulo: 'Fim', imagem: 'cena-02', texto: 'Acabou.', acoes: [], saida: { vai_para: 'fim1' } }],
  fim_da_sessao: { id: 'fim1', resumo_para_proxima_vez: 'Resumo.', proxima: 's2c1' },
  tabelas: {},
});
const rot = () => X.lvValido(raw());
const clipesTodos = () => Object.entries(X.vzTextos(rot())).filter(([id]) => id !== 'fim.resumo').map(([id], n) => ({ id, b64: Buffer.from('mp3-' + n).toString('base64') }));

// ── Chave do texto ──
test('a chave ignora maiúscula, espaço a mais e quebra de linha, mas muda com outro texto', () => {
  assert.equal(X.vzChave('Um  portão.\n'), X.vzChave('um portão. '));
  assert.notEqual(X.vzChave('Um portão.'), X.vzChave('Um portão!'));
  assert.match(X.vzChave('Um portão.'), /^[a-z0-9]{8,16}$/);
});

// ── Quais textos têm voz ──
test('cada texto do roteiro tem um id de clipe previsível', () => {
  const t = j(X.vzTextos(rot()));
  eq(t, {
    'c1.texto': 'Um portão.', 'c1.texto_se.0': 'Ele sorri.', 'c1.tocavel.flor': 'Morna.',
    'c1.assunto.a1.0': 'Oi.', 'c1.assunto.a1.1': 'Tchau.', 'c1.momento.ana.ousada': 'Ela corre.',
    'c1.acao.planar.brilhante': 'Voa.', 'c1.acao.planar.sucesso': 'Passa.', 'c1.acao.planar.falha': 'Cai.', 'c1.acao.faro': 'Cheira.',
    'c1.combate.vitoria_por_dano': 'Foge.', 'c1.abrir': 'A porta abre.', 'c2.texto': 'Acabou.', 'fim.resumo': 'Resumo.',
  });
});

// ── Montar o pacote de voz ──
test('montar liga cada clipe ao texto do roteiro pela chave, e conta o que falta e o que sobra', () => {
  const cl = clipesTodos().filter(c => c.id !== 'c1.tocavel.flor').concat([{ id: 'c9.texto', b64: 'AAAA' }]);
  const r = X.vzMontar(rot(), cl);
  eq(r.faltam, ['c1.tocavel.flor']);
  eq(r.sobram, ['c9.texto']);
  eq(r.conflitos, []);
  assert.equal(r.voz.formato, 'marzrpg-voz');
  assert.equal(r.voz.clipes.length, cl.length - 1, 'clipe sem texto no roteiro não entra');
  assert.equal(JSON.stringify(r.voz).includes('portão'), false, 'o texto não vai junto, só a chave');
  const fila = X.vzFila(r.voz, ['Um portão.']);
  eq(fila, [cl.find(c => c.id === 'c1.texto').b64]);
});
test('o resumo para a próxima vez nunca entra (a mesa não o mostra)', () => {
  const cl = clipesTodos().concat([{ id: 'fim.resumo', b64: 'BBBB' }]);
  const r = X.vzMontar(rot(), cl);
  assert.equal(r.voz.clipes.includes('BBBB'), false);
  eq(r.faltam, []);
});
test('mesmo texto em dois lugares com áudios diferentes é avisado como conflito', () => {
  const rr = raw(); rr.cenas[1].texto = 'Um portão.';
  const r = X.vzMontar(X.lvValido(rr), [{ id: 'c1.texto', b64: 'AAAA' }, { id: 'c2.texto', b64: 'CCCC' }]);
  eq(r.conflitos, ['c2.texto']);
});
test('mesmo texto com o mesmo áudio reaproveita o clipe', () => {
  const rr = raw(); rr.cenas[1].texto = 'Um portão.';
  const r = X.vzMontar(X.lvValido(rr), [{ id: 'c1.texto', b64: 'AAAA' }, { id: 'c2.texto', b64: 'AAAA' }]);
  eq(r.conflitos, []); assert.equal(r.voz.clipes.length, 1);
});

// ── Tocar ──
test('a fila pula o que não tem clipe e mantém a ordem', () => {
  const r = X.vzMontar(rot(), clipesTodos());
  const a = r.voz.clipes[r.voz.chaves[X.vzChave('Oi.')]], b = r.voz.clipes[r.voz.chaves[X.vzChave('Cheira.')]];
  eq(X.vzFila(r.voz, ['Oi.', 'Texto sem voz.', '', 'Cheira.']), [a, b]);
  eq(X.vzFila(null, ['Oi.']), []);
});
test('os índices dos clipes servem para guardar cada áudio uma vez só', () => {
  const r = X.vzMontar(rot(), clipesTodos());
  eq(X.vzIndices(r.voz, ['Oi.', 'sem voz', 'Cheira.']), [r.voz.chaves[X.vzChave('Oi.')], r.voz.chaves[X.vzChave('Cheira.')]]);
  eq(X.vzIndices(null, ['Oi.']), []);
});
test('o texto da cena sai em partes, uma por clipe, com os trechos que a história liberou', () => {
  const r = rot(), L = X.lvNovo(r);
  eq(X.vzPartesCena(r.cenas[0], L, {}), ['Um portão.']);
  L.marcas.push('amigo');
  eq(X.vzPartesCena(r.cenas[0], L, {}), ['Um portão.', 'Ele sorri.']);
});

// ── Validar e selar ──
test('voz inválida vira null; a válida mantém só base64 e índices certos', () => {
  const ok = { formato: 'marzrpg-voz', v: 1, chaves: { abc12345: 0 }, clipes: ['AAAA'] };
  eq(X.vzValido(ok), ok);
  assert.equal(X.vzValido({ ...ok, formato: 'outra' }), null);
  assert.equal(X.vzValido({ ...ok, clipes: ['<script>'] }), null);
  assert.equal(X.vzValido({ ...ok, chaves: { abc12345: 3 } }), null, 'índice fora da lista');
  assert.equal(X.vzValido(null), null);
});
test('a voz vai selada com a palavra da sessão e o áudio não fica legível no arquivo', async () => {
  const r = X.vzMontar(rot(), clipesTodos());
  const sel = await X.sealVoz(r.voz, 'Palavra da Sessão');
  assert.equal(JSON.stringify(sel).includes(r.voz.clipes[0]), false);
  eq(await X.openVoz(sel, 'palavra da sessao'), j(r.voz));
  assert.equal(await X.openVoz(sel, 'errada'), null);
});
test('o arquivo da campanha aceita a voz selada junto do livro e recusa voz às claras', async () => {
  const r = X.vzMontar(rot(), clipesTodos());
  const sel = await X.sealVoz(r.voz, 'palavra');
  const livroSel = { sal: 'AAAA', iv: 'BBBB', dados: 'CCCC' };
  const pack = livro => ({ formato: 'marzrpg-campanha', v: 1, id: 'p1', nome: 'P', cenas: [{ n: 1, nome: 'A', imagem: '' }], livro });
  assert.equal(X.packValidate(pack({ selado: livroSel, voz: { selado: sel } })).livro.voz.selado.dados, sel.dados);
  assert.equal(X.packValidate(pack({ selado: livroSel })).livro.voz, null);
  assert.throws(() => X.packValidate(pack({ selado: livroSel, voz: r.voz })), /inválido/);
});
