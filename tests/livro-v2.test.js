// Roteiro versão 2 no motor: lugar, partida e chegada, palavras de ênfase, pergunta antes de sair e coisas marcadas da noite.
// Roteiro inventado (Ana, Bia, Caio, Dani), nada da campanha real.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../livro.js'), 'utf8') + fs.readFileSync(path.join(__dirname, '../voz.js'), 'utf8') +
  '\n;this.X={lvValido,lvNovo,lvLimpo,lvIr,lvCena,lvEnfase,lvEtapa,lvAvancar,lvImportante,lvReagir,lvPergunta,lvAbrirPergunta,lvSairEscolher,lvIdeia,lvSaida,lvTemMarca,vzTextos};', ctx);
const X = ctx.X;
const j = o => JSON.parse(JSON.stringify(o));
const eq = (a, b, m) => assert.deepStrictEqual(j(a), b, m);
const sair = (vai, extra = []) => ({ pergunta: 'Fazem mais algo aqui?', opcoes: [{ id: 'olhar', rotulo: 'Olhar de perto' }, ...extra, { id: 'seguir', rotulo: 'Seguir', vai_para: vai }, { id: 'ideia', rotulo: 'Outra ideia (contar ao mestre)' }] });
const raw = () => ({
  formato: 'marzrpg-livro', id: 's1', sessao: 1, titulo: 'Teste', marcas_iniciais: [],
  cenas: [
    { id: 'c1', titulo: 'Portão', imagem: 'cena-01', lugar: 'O Portão Velho', texto: 'Um portão enorme e velho. Atrás dele, uma luz azul.', enfase: ['luz azul', 'portão enorme'],
      antes_de_sair: sair('c2'), saida: { vai_para: 'c2' }, seguir_manual: true },
    { id: 'c2', titulo: 'Jardim', imagem: 'cena-02', lugar: 'O Jardim', partida: 'Vocês saem do portão.', chegada: 'Vocês chegaram ao jardim.', texto: 'Espinhos e flores.', enfase: [],
      antes_de_sair: sair('c3'), regra_de_saida: { vai_para: 'c3', texto_ao_abrir: 'A trilha aparece.' }, sai_se: { marca: 'trilha' } },
    { id: 'c3', titulo: 'Ponte', imagem: 'cena-02', lugar: 'A Ponte', chegada: 'Vocês chegaram à ponte.', texto: 'Uma ponte de corda.', antes_de_sair: sair('fim1'), saida: { vai_para: 'fim1' }, seguir_manual: true }],
  fim_da_sessao: { id: 'fim1', resumo_para_proxima_vez: 'Resumo.', proxima: 's2c1' },
  importantes_da_noite: [
    { id: 'guia', tipo: 'pessoa', onde: 'c1', descricao_longa: 'c1.texto', volta_depois: 'A luz do guia cresce.' },
    { id: 'ponte', tipo: 'lugar', onde: 'c3', descricao_longa: 'c3.texto', volta_depois: 'A ponte lembra.' }],
  tabelas: {},
});
const mk = (f) => { const r = raw(); if (f) f(r); const rot = X.lvValido(r); return { rot, L: rot && X.lvNovo(rot) } };

test('o motor lê lugar, partida, chegada, ênfase e a pergunta antes de sair', () => {
  const { rot } = mk(), c1 = rot.cenas[0], c2 = rot.cenas[1];
  assert.equal(c1.lugar, 'O Portão Velho');
  eq(c1.enfase, ['luz azul', 'portão enorme']);
  assert.equal(c2.partida, 'Vocês saem do portão.'); assert.equal(c2.chegada, 'Vocês chegaram ao jardim.');
  assert.equal(c1.partida, ''); assert.equal(c1.chegada, '');
  assert.equal(c1.sair.pergunta, 'Fazem mais algo aqui?');
  eq(c1.sair.opcoes.map(o => [o.id, o.vai_para, o.ideia]), [['olhar', '', false], ['seguir', 'c2', false], ['ideia', '', true]]);
});
test('roteiro sem os campos novos continua valendo (roteiro antigo)', () => {
  const { rot } = mk(r => r.cenas.forEach(c => { delete c.lugar; delete c.partida; delete c.chegada; delete c.enfase; delete c.antes_de_sair; delete r.importantes_da_noite }));
  assert.ok(rot); assert.equal(rot.cenas[0].sair, null); eq(rot.importantes, []); assert.equal(rot.cenas[0].lugar, '');
});
test('pergunta que manda para cena que não existe invalida o roteiro', () => {
  assert.equal(mk(r => { r.cenas[0].antes_de_sair.opcoes[1].vai_para = 'nao-existe' }).rot, null);
});
test('coisa marcada aponta para o texto da cena; lixo some; onde precisa existir', () => {
  const { rot } = mk();
  eq(rot.importantes.map(i => [i.id, i.onde, i.texto]), [['guia', 'c1', 'Um portão enorme e velho. Atrás dele, uma luz azul.'], ['ponte', 'c3', 'Uma ponte de corda.']]);
  assert.equal(rot.importantes[0].volta_depois, 'A luz do guia cresce.');
  const { rot: r2 } = mk(r => { r.importantes_da_noite.push({ id: 'x', onde: 'zzz', descricao_longa: 'c1.texto' }, 'lixo', { id: 'y', onde: 'c1', descricao_longa: 'Texto próprio, longo.' }) });
  eq(r2.importantes.map(i => i.id), ['guia', 'ponte', 'y']); assert.equal(r2.importantes[2].texto, 'Texto próprio, longo.');
});

test('ênfase: parte o texto em pedaços, na ordem, sem inventar nada', () => {
  eq(X.lvEnfase('Uma luz azul e um portão enorme.', ['portão enorme', 'luz azul']), [{ t: 'Uma ' }, { t: 'luz azul', e: true }, { t: ' e um ' }, { t: 'portão enorme', e: true }, { t: '.' }]);
  eq(X.lvEnfase('Nada marcado.', []), [{ t: 'Nada marcado.' }]);
  eq(X.lvEnfase('Nada marcado.', ['não está']), [{ t: 'Nada marcado.' }]);
  eq(X.lvEnfase('luz luz', ['luz']), [{ t: 'luz', e: true }, { t: ' ' }, { t: 'luz', e: true }], 'marca cada vez que aparece');
  eq(X.lvEnfase('', ['a']), []);
  eq(X.lvEnfase('abc', ['abc', 'b']), [{ t: 'abc', e: true }], 'um trecho dentro de outro não parte o texto');
});

test('mudar de lugar é uma batida própria: partida, depois chegada, depois a cena', () => {
  const { rot, L } = mk();
  assert.equal(L.etapa, ''); assert.equal(X.lvEtapa(rot.cenas[0], L), null, 'a primeira cena começa direto');
  X.lvIr(rot, L, 'c2');
  assert.equal(L.cena, 'c2'); assert.equal(L.etapa, 'partida');
  eq(X.lvEtapa(rot.cenas[1], L), { tipo: 'partida', texto: 'Vocês saem do portão.' });
  assert.equal(X.lvAvancar(rot, L), 'chegada'); eq(X.lvEtapa(rot.cenas[1], L), { tipo: 'chegada', texto: 'Vocês chegaram ao jardim.' });
  assert.equal(X.lvAvancar(rot, L), ''); assert.equal(X.lvEtapa(rot.cenas[1], L), null);
  assert.equal(X.lvAvancar(rot, L), '', 'sem batida, continua sem batida');
});
test('cena só com chegada pula a partida; cena sem nenhuma entra direto', () => {
  const { rot, L } = mk();
  X.lvIr(rot, L, 'c3'); assert.equal(L.etapa, 'chegada'); assert.equal(X.lvAvancar(rot, L), '');
  const a = mk(r => { delete r.cenas[1].partida; delete r.cenas[1].chegada }); X.lvIr(a.rot, a.L, 'c2'); assert.equal(a.L.etapa, '');
});

test('coisa marcada: chega com o texto da cena, espera a reação, depois libera', () => {
  const { rot, L } = mk();
  assert.equal(X.lvImportante(rot, L).id, 'guia');
  const r = X.lvReagir(rot, L, 'guia'); assert.equal(r.ok, true);
  assert.equal(X.lvImportante(rot, L), null); assert.equal(L.imp.guia, true); assert.equal(X.lvTemMarca(L, 'importante_guia'), true, 'a história guarda que a coisa chegou');
  assert.equal(X.lvReagir(rot, L, 'guia').ok, false, 'só uma vez'); assert.equal(X.lvReagir(rot, L, 'ponte').ok, false, 'só a que está na cena');
  assert.equal(L.marcas.filter(m => m === 'importante_guia').length, 1);
});
test('coisa marcada só aparece depois da partida e da chegada', () => {
  const { rot, L } = mk(); X.lvIr(rot, L, 'c3');
  assert.equal(L.etapa, 'chegada'); assert.equal(X.lvImportante(rot, L), null, 'ainda viajando');
  X.lvAvancar(rot, L); assert.equal(X.lvImportante(rot, L).id, 'ponte');
});

test('pergunta antes de sair: só abre se a cena tem pergunta', () => {
  const { rot, L } = mk(); assert.equal(X.lvPergunta(rot.cenas[0]).pergunta, 'Fazem mais algo aqui?');
  assert.equal(X.lvAbrirPergunta(rot, L).ok, true); assert.equal(L.pergunta, true);
  const a = mk(r => { delete r.cenas[0].antes_de_sair }); assert.equal(X.lvAbrirPergunta(a.rot, a.L).ok, false); assert.equal(a.L.pergunta, false);
});
test('só a opção com vai_para muda o grupo de lugar; as outras ficam na cena', () => {
  const { rot, L } = mk(); X.lvAbrirPergunta(rot, L);
  eq(X.lvSairEscolher(rot, L, 'olhar'), { ok: true, acao: 'ficar', id: 'olhar' }); assert.equal(L.cena, 'c1'); assert.equal(L.pergunta, false, 'a pergunta fecha e volta a cena');
  X.lvAbrirPergunta(rot, L); eq(X.lvSairEscolher(rot, L, 'ideia'), { ok: true, acao: 'ideia' }); assert.equal(L.cena, 'c1'); assert.equal(L.pergunta, true, 'a ideia segue aberta até ser anotada');
  eq(X.lvSairEscolher(rot, L, 'seguir'), { ok: true, acao: 'ir', fim: false }); assert.equal(L.cena, 'c2'); assert.equal(L.pergunta, false); assert.equal(L.etapa, 'partida');
  assert.equal(X.lvSairEscolher(rot, L, 'zzz').ok, false, 'opção que não existe');
});
test('seguir da última cena fecha a sessão; sem pergunta aberta, nada sai', () => {
  const { rot, L } = mk(); X.lvIr(rot, L, 'c3'); X.lvAbrirPergunta(rot, L);
  eq(X.lvSairEscolher(rot, L, 'seguir'), { ok: true, acao: 'ir', fim: true }); assert.equal(L.fim, true);
  const b = mk(); assert.equal(X.lvSairEscolher(b.rot, b.L, 'seguir').ok, false, 'pergunta fechada');
});
test('ideia para o mestre: guarda o texto da cena, corta o tamanho e limita a lista', () => {
  const { rot, L } = mk();
  assert.equal(X.lvIdeia(L, 'c1', '  subir no telhado  ').ok, true); eq(L.ideias, [{ cena: 'c1', texto: 'subir no telhado' }]);
  assert.equal(X.lvIdeia(L, 'c1', '   ').ok, false); assert.equal(X.lvIdeia(L, 'c1', 'x'.repeat(900)).ok, true); assert.equal(L.ideias[1].texto.length, 300);
  for (let i = 0; i < 40; i++) X.lvIdeia(L, 'c1', 'ideia ' + i); assert.equal(L.ideias.length, 30);
});

test('o estado guardado volta com a batida, a pergunta, as reações e as ideias; o que é lixo some', () => {
  const { rot, L } = mk(); X.lvIr(rot, L, 'c2'); L.imp.guia = true; L.ideias.push({ cena: 'c1', texto: 'oi' });
  const volta = X.lvLimpo(j(L), rot); assert.equal(volta.etapa, 'partida'); assert.equal(volta.imp.guia, true); eq(volta.ideias, [{ cena: 'c1', texto: 'oi' }]);
  const sujo = X.lvLimpo({ ...j(L), etapa: 'zzz', pergunta: 'sim', imp: { guia: 'x', 'a b': true }, ideias: [{ cena: 'c1', texto: 5 }, 'lixo', { cena: 'c1', texto: 'ok' }] }, rot);
  assert.equal(sujo.etapa, ''); assert.equal(sujo.pergunta, false); eq(sujo.imp, {}); eq(sujo.ideias, [{ cena: 'c1', texto: 'ok' }]);
});

test('o livro só deixa a saída sozinha abrir; quem pergunta é a mesa (lvSaida continua igual)', () => {
  const { rot, L } = mk(); const s = X.lvSaida(rot.cenas[1], L, {}); assert.equal(s.automatica, false);
  L.marcas.push('trilha'); assert.equal(X.lvSaida(rot.cenas[1], L, {}).automatica, true);
});

test('narração: partida, chegada e pergunta de cada cena têm clipe com id próprio', () => {
  const { rot } = mk(), t = j(X.vzTextos(rot));
  assert.equal(t['c2.partida'], 'Vocês saem do portão.'); assert.equal(t['c2.chegada'], 'Vocês chegaram ao jardim.'); assert.equal(t['c3.chegada'], 'Vocês chegaram à ponte.');
  assert.equal(t['c1.antes_de_sair'], 'Fazem mais algo aqui?'); assert.equal(t['c1.partida'], undefined, 'sem texto, sem clipe');
});
