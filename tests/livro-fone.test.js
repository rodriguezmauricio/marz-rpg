// O que o celular vê do livro: momento do herói, ações dele e (de qualquer um) as livres. Heróis e roteiro de mentira.
// Rodar: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'jogadores.js'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', 'livro.js'), 'utf8') + '\n;this.X={lvValido,lvNovo,lvEscolher,lvResolver,lvfPublico,lvfFone};', ctx);
const X = ctx.X, j = o => JSON.parse(JSON.stringify(o));
const eq = (a, b, m) => assert.deepStrictEqual(j(a), b, m);

const raw = () => ({
  formato: 'marzrpg-roteiro', id: 's1', sessao: 1, titulo: 'T', marcas_iniciais: [],
  cenas: [
    { id: 'c1', titulo: 'Praça', imagem: 'cena-01', texto: 'Uma praça de mentira.',
      momentos: [
        { heroi: 'ana', pergunta: 'O que Ana faz?', opcoes: [{ id: 'a', rotulo: 'Cantar', texto: 'SEGREDO-A', efeitos: [{ marca: 'cantou' }] }, { id: 'b', rotulo: 'Dançar', texto: 'SEGREDO-B', efeitos: [] }] },
        { heroi: 'bia', pergunta: 'O que Bia faz?', opcoes: [{ id: 'c', rotulo: 'Olhar', texto: 'Olhou.', efeitos: [] }] }],
      acoes: [
        { id: 'atacar', rotulo: 'Atacar', tipo: 'ataque', heroi: null, custo_pm: 0 },
        { id: 'pocao', rotulo: 'Poção de mentira', heroi: 'bia', truque: 'Poção', custo_pm: 2, resultado: { texto: 'Glub.', efeitos: [] } },
        { id: 'porta', rotulo: 'Empurrar a porta', heroi: null, custo_pm: 0, teste: { atributo: 'F', dif: 5 }, resultados: { sucesso: { texto: 'Abriu.', efeitos: [] }, falha: { texto: 'Emperrou.', efeitos: [] } } },
        { id: 'chave', rotulo: 'Usar a chave', heroi: null, custo_pm: 0, requer: { item: 'chave' }, resultado: { texto: 'Clic.', efeitos: [] } }],
      regra_de_saida: { vai_para: 'fim1' } }],
  fim_da_sessao: { id: 'fim1' }, tabelas: {},
});
const mk = () => { const rot = X.lvValido(raw()); return { rot, L: X.lvNovo(rot), cena: rot.cenas[0] } };
const ids = ['ana', 'bia', 'caio'];
const cx = (pm = { ana: 5, bia: 5, caio: 5 }) => ({ herois: ids, pm });

test('cada herói com momento pendente aparece com a pergunta e só o rótulo das opções (nunca o texto nem os efeitos)', () => {
  const { L, cena } = mk(); const p = X.lvfPublico(cena, L, ids, cx());
  eq(p.mom.map(m => [m.h, m.heroi, m.pergunta]), [[0, 'ana', 'O que Ana faz?'], [1, 'bia', 'O que Bia faz?']]);
  eq(p.mom[0].opcoes, [{ id: 'a', rotulo: 'Cantar' }, { id: 'b', rotulo: 'Dançar' }]);
  assert.ok(!JSON.stringify(p).includes('SEGREDO'), 'o texto da escolha não vai para o celular');
});
test('momento já escolhido some', () => {
  const { rot, L, cena } = mk(); X.lvEscolher(rot, L, 'c1', 'ana', 'a');
  eq(X.lvfPublico(cena, L, ids, cx()).mom.map(m => m.heroi), ['bia']);
});
test('momento de quem não está no grupo não aparece', () => {
  const { L, cena } = mk();
  eq(X.lvfPublico(cena, L, ['bia', 'caio'], { herois: ['bia', 'caio'], pm: {} }).mom.map(m => m.heroi), ['bia']);
});
test('ações: a do herói leva o índice dele, a livre leva -1; ataque fica de fora; teste e Mana vão junto', () => {
  const { L, cena } = mk(); const a = X.lvfPublico(cena, L, ids, cx()).acoes;
  eq(a.map(x => [x.id, x.h, x.pm, x.teste, x.ok]), [['pocao', 1, 2, false, true], ['porta', -1, 0, true, true], ['chave', -1, 0, false, false]]);
  assert.equal(a[2].motivo, 'falta algo');
});
test('sem Mana a ação do herói vem desligada com o motivo', () => {
  const { L, cena } = mk(); const a = X.lvfPublico(cena, L, ids, cx({ ana: 5, bia: 1, caio: 5 })).acoes.find(x => x.id === 'pocao');
  assert.equal(a.ok, false); assert.equal(a.motivo, 'sem Mana');
});
test('ação já feita vem marcada', () => {
  const { rot, L, cena } = mk(); X.lvResolver(rot, L, 'c1', 'pocao', { heroi: 'bia', pm: { bia: 5 } });
  assert.equal(X.lvfPublico(cena, L, ids, cx()).acoes.find(x => x.id === 'pocao').feito, true);
});

// ── O que o celular pode pedir ──
test('só o dono responde ao momento dele', () => {
  const { cena } = mk();
  eq(X.lvfFone(cena, ids, 0, { k: 'momento', o: 'a' }), { ok: true, k: 'momento', heroi: 'ana', opcao: 'a' });
  assert.equal(X.lvfFone(cena, ids, 1, { k: 'momento', o: 'a' }).ok, false, 'Bia não tem a opção a');
  assert.equal(X.lvfFone(cena, ids, 2, { k: 'momento', o: 'a' }).ok, false, 'Caio não tem momento');
});
test('ação do herói só pelo celular dele; a livre por qualquer um, em nome de quem pediu', () => {
  const { cena } = mk();
  eq(X.lvfFone(cena, ids, 1, { k: 'acao', a: 'pocao' }), { ok: true, k: 'acao', acao: 'pocao', heroi: 'bia' });
  assert.equal(X.lvfFone(cena, ids, 0, { k: 'acao', a: 'pocao' }).ok, false, 'a poção é da Bia');
  eq(X.lvfFone(cena, ids, 2, { k: 'acao', a: 'porta' }), { ok: true, k: 'acao', acao: 'porta', heroi: 'caio' });
  assert.equal(X.lvfFone(cena, ids, 0, { k: 'acao', a: 'atacar' }).ok, false, 'ataque não é ação de cena');
});
test('pedido inventado ou de índice fora do grupo é recusado', () => {
  const { cena } = mk();
  for (const a of [null, {}, { k: 'xis' }, { k: 'acao', a: 'nao-existe' }, { k: 'momento', o: 5 }]) assert.equal(X.lvfFone(cena, ids, 0, a).ok, false);
  assert.equal(X.lvfFone(cena, ids, 7, { k: 'acao', a: 'porta' }).ok, false);
  assert.equal(X.lvfFone(cena, ids, -1, { k: 'acao', a: 'porta' }).ok, false);
});
test('dado, dado extra e cancelar passam como estão; o número do dado vem como texto curto', () => {
  const { cena } = mk();
  eq(X.lvfFone(cena, ids, 0, { k: 'dado', v: ' 4 ' }), { ok: true, k: 'dado', v: '4' });
  eq(X.lvfFone(cena, ids, 0, { k: 'dado' }), { ok: true, k: 'dado', v: '' });
  eq(X.lvfFone(cena, ids, 0, { k: 'extra' }), { ok: true, k: 'extra' });
  eq(X.lvfFone(cena, ids, 0, { k: 'cancelar' }), { ok: true, k: 'cancelar' });
  assert.equal(X.lvfFone(cena, ids, 0, { k: 'dado', v: 'x'.repeat(200) }).v.length <= 12, true);
});
test('no combate o celular pede atacar, truque do herói ou "o inimigo ataca"; o truque só vale se for dele', () => {
  const raw2 = raw(); raw2.cenas[0].acoes.push({ id: 'lamina', rotulo: 'Lâmina', heroi: 'ana', truque: 'Lâmina', custo_pm: 2, efeito: { bonus_dano: 2, duracao: 'cena' } });
  const cena = X.lvValido(raw2).cenas[0];
  eq(X.lvfFone(cena, ids, 1, { k: 'atacar' }), { ok: true, k: 'atacar', heroi: 'bia' });
  eq(X.lvfFone(cena, ids, 1, { k: 'inimigo' }), { ok: true, k: 'inimigo', heroi: 'bia' });
  eq(X.lvfFone(cena, ids, 0, { k: 'truque', a: 'lamina' }), { ok: true, k: 'truque', acao: 'lamina', heroi: 'ana' });
  assert.equal(X.lvfFone(cena, ids, 1, { k: 'truque', a: 'lamina' }).ok, false, 'a Lâmina é da Ana');
  assert.equal(X.lvfFone(cena, ids, 0, { k: 'truque', a: 'porta' }).ok, false, 'porta não é truque de combate');
});
