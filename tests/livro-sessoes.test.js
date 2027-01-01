// Sessões 2 a 4 no motor do livro: enigma com pistas, luta só com marca, ação que pede "olhar antes", final por escolha, fatos do começo.
// Roteiro inventado (Ana, Bia, portas de mentira). Nada da campanha real.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../livro.js'), 'utf8') + fs.readFileSync(path.join(__dirname, '../voz.js'), 'utf8') +
  '\n;this.X={lvValido,lvNovo,lvLimpo,lvIr,lvTocar,lvAcoes,lvResolver,lvCond,lvTexto,lvFatos,lvQuebraCabeca,lvInimigoAtivo,lvFalar,lvmInimigo,vzTextos,vzPartesCena,lvfPublico,lvfFone,lvEfeitosAplicar,lvSaida};', ctx);
const X = ctx.X, j = o => JSON.parse(JSON.stringify(o));
const raw = () => ({
  formato: 'marzrpg-roteiro', sessao: 2, titulo: 'Teste', fatos_iniciais: ['Ana tem uma vela.', 'Bia conhece o caminho.'],
  cenas: [
    { id: 'c1', titulo: 'Salao', imagem: 'cena-01', texto: 'Um salao de mentira.',
      tocaveis: [{ id: 'estante', rotulo: 'Estante', texto: 'A estante fala de azul.' }, { id: 'placa', rotulo: 'Placa', texto: 'A placa fala da ponta.' }, { id: 'vaso', rotulo: 'Vaso', texto: 'Um vaso.' }],
      quebra_cabeca: { pistas: ['Nao e azul.', 'Nao e a ponta.', 'E uma das tres.'], em_jogo: 'Voces tem tres portas. Falta so escolher.', solucao: 'verde' },
      acoes: [
        { id: 'azul', heroi: 'ana', rotulo: 'Azul', resultado: { texto: 'Nada.', efeitos: [] } },
        { id: 'verde', heroi: 'bia', rotulo: 'Verde', requer: { pistas_vistas: ['estante', 'placa'] }, resultado: { texto: 'Abriu.', efeitos: [{ marca: 'porta_aberta' }] } },
        { id: 'lutar', heroi: 'ana', rotulo: 'Lutar', resultado: { texto: 'Vamos.', efeitos: [{ marca: 'quer_lutar' }] } }],
      regra_de_saida: { vai_para: 'c2' } },
    { id: 'c2', titulo: 'Arena', imagem: 'cena-02', texto: 'Uma arena.', inimigo: { nome: 'Pedra', defesa: 8, vida: 20, dano: 3, desvio: 5, so_se_marca: 'quer_lutar' }, regra_de_saida: { vai_para: 'c3' } },
    { id: 'c3', titulo: 'Fim', imagem: 'cena-02', texto: 'O fim.', inimigo: { nome: 'Sempre', defesa: 8, vida: 9, dano: 1 },
      texto_se: [{ se: { marca: 'escolha_a' }, texto: 'Final A.' }, { se: { marca: 'escolha_b' }, texto: 'Final B.' }], regra_de_saida: { vai_para: 'fim1' } }],
  fim_da_sessao: { id: 'fim1', resumo_para_proxima_vez: 'Resumo.', proxima: '' }, tabelas: {},
});
const mk = f => { const r = raw(); if (f) f(r); const rot = X.lvValido(r); return { rot, L: rot && X.lvNovo(rot) } };

// ── enigma com pistas ──
test('quebra_cabeca guarda as pistas e a linha falada, e nunca guarda a solucao', () => {
  const { rot } = mk();
  const q = rot.cenas[0].quebra_cabeca;
  assert.deepEqual(j(q.pistas), ['Nao e azul.', 'Nao e a ponta.', 'E uma das tres.']);
  assert.equal(q.em_jogo, 'Voces tem tres portas. Falta so escolher.');
  assert.equal(JSON.stringify(rot).includes('verde') && 'solucao' in q, false, 'a solucao nao fica no roteiro limpo');
  assert.equal('solucao' in q, false);
  assert.equal(rot.cenas[1].quebra_cabeca, null);
});
test('quebra_cabeca tem limites: 6 pistas, 200 letras cada, linha falada ate 300', () => {
  const { rot } = mk(r => { r.cenas[0].quebra_cabeca = { pistas: Array.from({ length: 12 }, () => 'p'.repeat(400)), em_jogo: 'e'.repeat(900) }; });
  const q = rot.cenas[0].quebra_cabeca;
  assert.equal(q.pistas.length, 6);
  assert.ok(q.pistas.every(p => p.length === 200));
  assert.equal(q.em_jogo.length, 300);
});
test('quebra_cabeca sem pistas de verdade vira nada', () => {
  const { rot } = mk(r => { r.cenas[0].quebra_cabeca = { pistas: [], em_jogo: '' }; });
  assert.equal(rot.cenas[0].quebra_cabeca, null);
});
test('lvQuebraCabeca mostra TODAS as pistas desde o comeco da cena, antes de qualquer escolha', () => {
  const { rot, L } = mk();
  const q = X.lvQuebraCabeca(rot.cenas[0], L);
  assert.deepEqual(j(q.pistas), ['Nao e azul.', 'Nao e a ponta.', 'E uma das tres.']);
  assert.equal(q.emJogo, 'Voces tem tres portas. Falta so escolher.');
  assert.equal(X.lvQuebraCabeca(rot.cenas[1], L), null);
  assert.equal(JSON.stringify(q).includes('solucao'), false);
});

// ── ação que pede "olhar antes" ──
test('requer.pistas_vistas so vale depois de tocar em todas as coisas da lista, nesta cena', () => {
  const { rot, L } = mk();
  const c = rot.cenas[0], cond = c.acoes[1].requer;
  assert.deepEqual(j(cond), { pistas_vistas: ['estante', 'placa'] });
  assert.equal(X.lvCond(cond, L, {}, c), false);
  X.lvTocar(rot, L, 'c1', 'estante');
  assert.equal(X.lvCond(cond, L, {}, c), false, 'so uma das duas');
  X.lvTocar(rot, L, 'c1', 'vaso');
  assert.equal(X.lvCond(cond, L, {}, c), false, 'outra coisa nao conta');
  X.lvTocar(rot, L, 'c1', 'placa');
  assert.equal(X.lvCond(cond, L, {}, c), true);
});
test('sem cena a condicao de pistas nunca vale, e a lista vazia vira nada', () => {
  const { rot, L } = mk();
  assert.equal(X.lvCond({ pistas_vistas: ['estante'] }, L, {}, null), false);
  const { rot: r2 } = mk(r => { r.cenas[0].acoes[1].requer = { pistas_vistas: [] }; });
  assert.equal(r2.cenas[0].acoes[1].requer, null);
});
test('a acao fica desligada com o motivo certo ate olhar, e resolve depois', () => {
  const { rot, L } = mk();
  const ctx = { herois: ['ana', 'bia'] };
  let a = X.lvAcoes(rot.cenas[0], L, ctx).find(x => x.id === 'verde');
  assert.equal(a.disponivel, false);
  assert.equal(a.motivo, 'olhem em volta antes');
  assert.equal(X.lvResolver(rot, L, 'c1', 'verde', ctx).ok, false);
  X.lvTocar(rot, L, 'c1', 'estante'); X.lvTocar(rot, L, 'c1', 'placa');
  a = X.lvAcoes(rot.cenas[0], L, ctx).find(x => x.id === 'verde');
  assert.equal(a.disponivel, true);
  const r = X.lvResolver(rot, L, 'c1', 'verde', ctx);
  assert.equal(r.ok, true);
  assert.ok(L.marcas.includes('porta_aberta'));
});
test('requer de item e de marca continua valendo junto com pistas_vistas', () => {
  const { rot, L } = mk(r => { r.cenas[0].acoes[1].requer = { todas: [{ pistas_vistas: ['estante'] }, { marca: 'chave' }] }; });
  X.lvTocar(rot, L, 'c1', 'estante');
  assert.equal(X.lvAcoes(rot.cenas[0], L, {}).find(x => x.id === 'verde').disponivel, false);
  L.marcas.push('chave');
  assert.equal(X.lvAcoes(rot.cenas[0], L, {}).find(x => x.id === 'verde').disponivel, true);
});
test('o que ja foi olhado fica guardado, sem repetir, e estado velho sem isso abre limpo', () => {
  const { rot, L } = mk();
  X.lvTocar(rot, L, 'c1', 'estante'); X.lvTocar(rot, L, 'c1', 'estante');
  assert.deepEqual(j(L.tocados), { c1: ['estante'] });
  const volta = X.lvLimpo(j(L), rot);
  assert.deepEqual(j(volta.tocados), { c1: ['estante'] });
  const velho = j(L); delete velho.tocados;
  assert.deepEqual(j(X.lvLimpo(velho, rot).tocados), {});
  const sujo = j(L); sujo.tocados = { c1: ['estante', 7, 'x'.repeat(200)], zzz: ['a'], c2: 'nao' };
  assert.deepEqual(j(X.lvLimpo(sujo, rot).tocados), { c1: ['estante'] }, 'so coisas que existem na cena');
});
test('tocar numa coisa que nao existe nao marca nada', () => {
  const { rot, L } = mk();
  assert.equal(X.lvTocar(rot, L, 'c1', 'nada').ok, false);
  assert.deepEqual(j(L.tocados), {});
});

// ── luta só com marca ──
test('so_se_marca: a luta so abre quando a marca existe; sem so_se_marca sempre abre', () => {
  const { rot, L } = mk();
  assert.equal(rot.cenas[1].inimigo.so_se_marca, 'quer_lutar');
  assert.equal(X.lvInimigoAtivo(rot.cenas[1], L), null);
  assert.equal(X.lvInimigoAtivo(rot.cenas[2], L).nome, 'Sempre');
  L.marcas.push('quer_lutar');
  assert.equal(X.lvInimigoAtivo(rot.cenas[1], L).nome, 'Pedra');
  assert.equal(X.lvInimigoAtivo(rot.cenas[0], L), null, 'cena sem inimigo');
});
test('so_se_marca nao estraga o inimigo que a mesa monta', () => {
  const { rot, L } = mk(); L.marcas.push('quer_lutar');
  const e = X.lvmInimigo(X.lvInimigoAtivo(rot.cenas[1], L), 1);
  assert.equal(e.name, 'Pedra'); assert.equal(e.max, 20); assert.equal(e.desvio, 5);
  assert.equal(X.lvmInimigo(null), null);
});
test('so_se_marca invalido (nao texto) vira sem condicao', () => {
  const { rot, L } = mk(r => { r.cenas[1].inimigo.so_se_marca = 7; });
  assert.equal(rot.cenas[1].inimigo.so_se_marca, '');
  assert.equal(X.lvInimigoAtivo(rot.cenas[1], L).nome, 'Pedra');
});

// ── final por escolha (texto_se) ──
test('texto_se: so o final da escolha do grupo aparece, e nenhum se nada foi escolhido', () => {
  const { rot, L } = mk();
  assert.equal(X.lvTexto(rot.cenas[2], L), 'O fim.');
  L.marcas.push('escolha_b');
  assert.equal(X.lvTexto(rot.cenas[2], L), 'O fim.\n\nFinal B.');
  assert.deepEqual(j(X.vzPartesCena(rot.cenas[2], L)), ['O fim.', 'Final B.']);
  L.marcas.push('escolha_a');
  assert.equal(X.lvTexto(rot.cenas[2], L), 'O fim.\n\nFinal A.\n\nFinal B.', 'na ordem do roteiro');
});

// ── fatos do começo ──
test('fatos_iniciais entram na lista desde o primeiro minuto, antes dos da cena, sem repetir', () => {
  const { rot, L } = mk(r => { r.cenas[0].fatos = ['Ana tem uma vela.', 'A sala e fria.']; });
  assert.deepEqual(j(X.lvFatos(rot, L)), ['Ana tem uma vela.', 'Bia conhece o caminho.', 'A sala e fria.']);
});
test('fatos_iniciais tem limite e roteiro sem eles segue igual', () => {
  const { rot } = mk(r => { r.fatos_iniciais = Array.from({ length: 30 }, (_, i) => 'f' + i + 'x'.repeat(300)); });
  assert.equal(rot.fatos_iniciais.length, 12);
  assert.ok(rot.fatos_iniciais.every(f => f.length <= 160));
  const { rot: r2, L } = mk(r => { delete r.fatos_iniciais; });
  assert.deepEqual(j(r2.fatos_iniciais), []);
  assert.deepEqual(j(X.lvFatos(r2, L)), []);
});

// ── id de cada sessão ──
test('sessao sem id ganha um id proprio: a sessao 1 segue "sessao", as outras "sessaoN"', () => {
  assert.equal(mk(r => { r.sessao = 1; }).rot.id, 'sessao');
  assert.equal(mk(r => { r.sessao = 3; }).rot.id, 'sessao3');
  assert.equal(mk(r => { r.sessao = 3; r.id = 'meu'; }).rot.id, 'meu');
});

// ── narração ──
test('a linha falada do enigma tem id de clipe proprio', () => {
  const { rot } = mk();
  const t = X.vzTextos(rot);
  assert.equal(t['c1.em_jogo'], 'Voces tem tres portas. Falta so escolher.');
  assert.equal(Object.keys(t).some(k => k.includes('pista')), false, 'as pistas ja sao falas das coisas que se toca');
});

// ── escolher lutar: a acao de ataque de uma cena com luta condicional liga a luta ──
const comAtaque = r => { r.cenas[1].acoes = [{ id: 'lutar', rotulo: 'Lutar', tipo: 'ataque' }, { id: 'falar', heroi: 'bia', rotulo: 'Falar', resultado: { texto: 'Paz.', efeitos: [{ marca: 'paz' }] } }]; };
test('cena com luta condicional: o ataque aparece como escolha e, ao escolher, poe a marca e a luta abre', () => {
  const { rot, L } = mk(comAtaque);
  const c = rot.cenas[1], ctx = { herois: ['ana', 'bia'] };
  const lista = X.lvAcoes(c, L, ctx);
  assert.deepEqual(lista.map(a => a.id), ['lutar', 'falar']);
  assert.equal(lista[0].disponivel, true);
  assert.equal(X.lvInimigoAtivo(c, L), null);
  const r = X.lvResolver(rot, L, 'c2', 'lutar', { ...ctx, heroi: 'ana' });
  assert.equal(r.ok, true);
  assert.equal(r.iniciaLuta, true);
  assert.ok(L.marcas.includes('quer_lutar'));
  assert.equal(X.lvInimigoAtivo(c, L).nome, 'Pedra');
  assert.deepEqual(X.lvAcoes(c, L, ctx).map(a => a.id), ['falar'], 'com a luta aberta o ataque volta a ser so o ataque do combate');
});
test('cena sem luta condicional: o ataque continua fora da lista de escolhas', () => {
  const { rot, L } = mk(r => { comAtaque(r); r.cenas[1].inimigo.so_se_marca = ''; });
  assert.deepEqual(X.lvAcoes(rot.cenas[1], L, {}).map(a => a.id), ['falar']);
  assert.equal(X.lvResolver(rot, L, 'c2', 'lutar', { heroi: 'ana' }).ok, false);
});
test('o celular pode escolher lutar so enquanto a luta ainda nao abriu', () => {
  const { rot, L } = mk(comAtaque);
  const c = rot.cenas[1], ids = ['ana', 'bia'];
  assert.ok(X.lvfPublico(c, L, ids, {}).acoes.some(a => a.id === 'lutar'));
  assert.equal(X.lvfFone(c, ids, 0, { k: 'acao', a: 'lutar' }, L).ok, true);
  L.marcas.push('quer_lutar');
  assert.equal(X.lvfFone(c, ids, 0, { k: 'acao', a: 'lutar' }, L).ok, false);
  assert.equal(X.lvfPublico(c, L, ids, {}).acoes.some(a => a.id === 'lutar'), false);
});

// ── ids com acento (o roteiro real tem uma acao chamada "cha", com acento) ──
test('id com acento vale (acao, cena, herois ficam sem acento) e id com simbolo continua recusado', () => {
  const { rot } = mk(r => { r.cenas[0].acoes.push({ id: 'chá', heroi: 'ana', rotulo: 'Chá', resultado: { texto: 'Bebeu.', efeitos: [] } }, { id: 'a b', rotulo: 'x', resultado: { texto: 'x', efeitos: [] } }, { id: 'x<y', rotulo: 'x', resultado: { texto: 'x', efeitos: [] } }); });
  assert.deepEqual(j(rot.cenas[0].acoes.map(a => a.id)), ['azul', 'verde', 'lutar', 'chá']);
  assert.equal(X.vzTextos(rot)['c1.acao.chá'], 'Bebeu.');
});

// ── saida sem regra_de_saida: o caminho vem da pergunta antes de sair ──
test('cena sem regra_de_saida segue pelo "seguir" da pergunta antes de sair (senao a mesa nao acharia como sair)', () => {
  const { rot, L } = mk(r => {
    delete r.cenas[1].regra_de_saida;
    r.cenas[1].antes_de_sair = { pergunta: 'Mais algo?', opcoes: [{ id: 'olhar', rotulo: 'Olhar' }, { id: 'seguir', rotulo: 'Seguir', vai_para: 'c3' }, { id: 'ideia', rotulo: 'Outra ideia' }] };
  });
  assert.equal(rot.cenas[1].vai_para, 'c3');
  assert.equal(X.lvSaida(rot.cenas[1], L).para, 'c3');
  assert.equal(X.lvSaida(rot.cenas[1], L).manual, true);
});
test('regra_de_saida continua mandando quando existe, e sem nenhum caminho a saida fica vazia', () => {
  const { rot } = mk(r => { r.cenas[0].antes_de_sair = { pergunta: 'x', opcoes: [{ id: 'seguir', rotulo: 'Seguir', vai_para: 'c3' }] }; });
  assert.equal(rot.cenas[0].vai_para, 'c2');
  const { rot: r2 } = mk(r => { delete r.cenas[1].regra_de_saida; });
  assert.equal(r2.cenas[1].vai_para, '');
});

// ── cenas seladas que o livro da sessao abre sozinho (a palavra delas vai dentro do livro selado) ──
test('liberar_cenas guarda numero da cena e palavra, com limites, e ignora o que nao presta', () => {
  const { rot } = mk(r => { r.liberar_cenas = { '10': 'palavra um', '11': 'palavra dois', 'x': 'nao', '0': 'nao', '200': 'nao', '12': 7, '13': '' }; });
  assert.deepEqual(j(rot.liberar), [{ n: 10, palavra: 'palavra um' }, { n: 11, palavra: 'palavra dois' }]);
  assert.deepEqual(j(mk().rot.liberar), [], 'sem isso, nada se abre sozinho');
  const { rot: r2 } = mk(r => { r.liberar_cenas = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [String(i + 1), 'p' + i])); });
  assert.equal(r2.liberar.length, 12);
});
