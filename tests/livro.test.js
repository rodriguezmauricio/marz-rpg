// Motor do livro-jogo: roteiro inventado (heróis Ana, Bia, Caio, Dani), nada da campanha real.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../livro.js'), 'utf8') + '\n;this.X={lvValido,lvNovo,lvLimpo,lvCond,lvTexto,lvDif,lvNivel,lvFaces,lvDano,lvTabela,lvEfeitosAplicar,lvAcoes,lvResolver,lvTocar,lvAssuntos,lvFalar,lvEscolher,lvVitoria,lvSaida,lvIr,lvImagemN,lvHeroiId};', ctx);
const X = ctx.X;
const j = o => JSON.parse(JSON.stringify(o));
const eq = (a, b, m) => assert.deepStrictEqual(j(a), b, m);  // o motor roda noutro contexto do node: compara por valor
const HER = ['ana', 'bia', 'caio', 'dani'];
const raw = () => ({
  formato: 'marzrpg-livro', id: 's1', sessao: 1, titulo: 'Teste', marcas_iniciais: [],
  cenas: [
    { id: 'c1', titulo: 'Portão', imagem: 'cena-01', texto: 'Um portão.',
      tocaveis: [{ id: 'flor', rotulo: 'Flor', texto: 'Morna.', efeitos: [{ item: 'flor_morna', uma_vez: true }] }],
      assuntos: [
        { id: 'a1', rotulo: 'Perguntar', quem: 'bia', falas: [{ quem: 'Guia', texto: 'Oi.' }], efeitos: [{ marca: 'sabe_do_portao' }] },
        { id: 'a2', rotulo: 'Falar com a flor', quem: 'bia', requer: { truque_ativo: 'Língua das Coisas' }, falas: [{ quem: 'Flor', texto: 'Frio.' }], efeitos: [{ marca: 'flor_triste' }] }],
      momentos: [{ heroi: 'ana', pergunta: 'E agora?', opcoes: [{ id: 'ousada', rotulo: 'Corre', texto: 'Ela corre.', efeitos: [{ marca_heroi: 'ana:ousada' }] }, { id: 'calma', rotulo: 'Espera', texto: 'Ela espera.', efeitos: [{ marca_heroi: 'ana:calma' }] }] }],
      acoes: [], regra_de_saida: { vai_para: 'c2' }, sai_se: { momentos_feitos: true }, seguir_manual: true },
    { id: 'c2', titulo: 'Jardim', imagem: 'cena-02', texto: 'Espinhos.', texto_se: [{ se: { marca: 'jardim_amigo' }, texto: 'Eles sorriem.' }],
      acoes: [
        { id: 'planar', rotulo: 'Planar', heroi: 'caio', truque: 'Planar', custo_pm: 1, teste: { atributo: 'H', dif: 5, extra: true },
          resultados: { brilhante: { texto: 'Voa.', efeitos: [{ marca: 'grupo_cruzou' }] }, sucesso: { texto: 'Passa.', efeitos: [{ marca_heroi: 'caio:cruzou' }] }, falha: { texto: 'Cai.', efeitos: [{ pv: -2 }, { marca_heroi: 'caio:cruzou' }] } } },
        { id: 'mansinho', rotulo: 'Mansinho', heroi: null, custo_pm: 0, teste: { atributo: 'H', dif: 8, extra: true, ajuda_baixa_degrau: true, dif_se_marca: { jardim_amigo: 5 } },
          resultados: { brilhante: { texto: 'Leve.', efeitos: [{ marca_heroi: 'quem:cruzou' }, { marca: 'jardim_amigo' }] }, sucesso: { texto: 'Passa.', efeitos: [{ marca_heroi: 'quem:cruzou' }] }, falha: { texto: 'Pisa.', efeitos: [{ pv: -1 }] } } },
        { id: 'dar_flor', rotulo: 'Dar a flor', heroi: null, requer: { item: 'flor_morna' }, custo_pm: 0, teste: null, resultado: { texto: 'Obrigado.', efeitos: [{ marca: 'amigo' }, { item_gasto: 'flor_morna' }] } },
        { id: 'faro', rotulo: 'Faro', heroi: 'dani', truque: 'Faro', custo_pm: 2, teste: null, resultado: { texto: 'Cheira.', efeitos: [{ marca: 'porta_segura' }] } },
        { id: 'pocao', rotulo: 'Poção', heroi: 'bia', truque: 'Poção', custo_pm: 1, teste: null, resultado: { texto: 'Glub.', efeitos: [{ tabela: 'pocoes' }, { marca: 'bebeu' }] } },
        { id: 'fogueira', rotulo: 'Descansar', heroi: null, teste: null, custo_pm: 0, resultado: { texto: 'Quentinho.', efeitos: [{ descanso: 'metade' }] } },
        { id: 'atacar', rotulo: 'Atacar', tipo: 'ataque', heroi: null, custo_pm: 0 }],
      inimigo: { nome: 'Bicho', defesa: 6, vida: 15, dano: 3 },
      resultado_do_combate: { vitoria_por_dano: { texto: 'Foge.', efeitos: [{ marca: 'bicho_fugiu' }, { fim_combate: true }] } },
      regra_de_saida: { vai_para: 'c3', texto_ao_abrir: 'A porta abre.' }, sai_se: { alguma: [{ marca: 'grupo_cruzou' }, { cada_heroi_marca_heroi: 'cruzou' }, { combate_encerrado: true }] } },
    { id: 'c3', titulo: 'Fim', imagem: 'cena-02', texto: 'Acabou.', acoes: [], saida: { vai_para: 'fim1' } }],
  fim_da_sessao: { id: 'fim1', resumo_para_proxima_vez: 'Resumo.', proxima: 's2c1' },
  tabelas: { pocoes: [{ dado: 1, nome: 'Bolhas', efeito: 'Flutua' }, { dado: 2, nome: 'Cor', efeito: 'Muda' }] },
});
const mk = () => { const rot = X.lvValido(raw()); return { rot, L: X.lvNovo(rot) } };
const ctx4 = { herois: HER };

test('roteiro válido é aceito e limpo; lixo vira null', () => {
  const rot = X.lvValido(raw());
  assert.equal(rot.cenas.length, 3);
  assert.equal(rot.cenas[1].inimigo.desvio, 5, 'desvio padrão do livro-jogo');
  assert.equal(X.lvValido({ ...raw(), formato: 'outra-coisa' }), null);
  assert.equal(X.lvValido({ ...raw(), cenas: [] }), null);
  const dup = raw(); dup.cenas[1].id = 'c1'; assert.equal(X.lvValido(dup), null, 'ids de cena repetidos');
  const orf = raw(); orf.cenas[0].regra_de_saida.vai_para = 'nao-existe'; assert.equal(X.lvValido(orf), null, 'saída para cena que não existe');
  const sujo = raw(); sujo.cenas[0].tocaveis[0].efeitos.push({ rodar_codigo: 'x' }, { pv: 'abc' }); assert.equal(X.lvValido(sujo).cenas[0].tocaveis[0].efeitos.length, 2, 'efeito desconhecido sai; pv inválido vira 0');
});
test('imagem da cena aponta para o número no arquivo; heróis se acham pelo nome sem acento', () => {
  const { rot } = mk();
  assert.equal(X.lvImagemN(rot.cenas[1]), 2);
  assert.equal(X.lvHeroiId('Frantástic Ó'), 'frantastico');
});
test('nível do teste: passou por 3 = brilhante, errou por 3 = falha feia, nunca o fim', () => {
  assert.equal(X.lvNivel(11, 8), 'brilhante');
  assert.equal(X.lvNivel(10, 8), 'sucesso');
  assert.equal(X.lvNivel(8, 8), 'sucesso');
  assert.equal(X.lvNivel(7, 8), 'falha');
  assert.equal(X.lvNivel(5, 8), 'falha_feia');
});
test('dificuldade: marca facilita, ajuda baixa um degrau e 5 é o piso', () => {
  const { rot, L } = mk(), t = rot.cenas[1].acoes[1].teste;
  assert.equal(X.lvDif(t, L), 8);
  assert.equal(X.lvDif(t, L, true), 5, 'ajuda: 8 vira 5');
  L.marcas.push('jardim_amigo');
  assert.equal(X.lvDif(t, L), 5);
  assert.equal(X.lvDif(t, L, true), 5, 'piso');
  const t11 = { ...t, dif: 11, dif_se_marca: {} }; assert.equal(X.lvDif(t11, L, true), 8);
});
test('dados que o jogador entrou: 1 a 6, até 3 dados', () => {
  eq(X.lvFaces('4'), [4]);
  eq(X.lvFaces('3 5'), [3, 5]);
  eq(X.lvFaces('3+5+1'), [3, 5, 1]);
  eq(X.lvFaces([2, 6]), [2, 6]);
  for (const ruim of ['', '0', '7', 'abc', '1 2 3 4', '2.5', null]) assert.equal(X.lvFaces(ruim), null, String(ruim));
});
test('desvio: com H baixo a regra do livro deixa desviar; dano menos Armadura, mínimo 1', () => {
  const ini = { dano: 3, desvio: 5 };
  assert.equal(X.lvDano(ini, 1, 5), 0, 'tirou 4 + H1 = 5: desviou');
  assert.equal(X.lvDano(ini, 1, 4), 2, 'errou: 3 - A1');
  assert.equal(X.lvDano(ini, 5, 2), 1, 'mínimo 1');
});
test('tocar uma coisa dá o item só uma vez', () => {
  const { rot, L } = mk();
  const a = X.lvTocar(rot, L, 'c1', 'flor', { heroi: 'ana' });
  eq(L.inv.ana, ['flor_morna']);
  assert.equal(a.texto, 'Morna.');
  X.lvTocar(rot, L, 'c1', 'flor', { heroi: 'bia' });
  assert.equal((L.inv.bia || []).length, 0, 'segunda vez não repete');
  assert.equal(X.lvTocar(rot, L, 'c1', 'nada').ok, false);
});
test('conversa: assunto com truque ativo só abre com o truque; fala aplica a marca', () => {
  const { rot, L } = mk(), cena = rot.cenas[0];
  let l = X.lvAssuntos(cena, L, ctx4);
  assert.equal(l.find(s => s.id === 'a1').disponivel, true);
  assert.equal(l.find(s => s.id === 'a2').disponivel, false);
  assert.equal(X.lvFalar(rot, L, 'c1', 'a2', ctx4).ok, false);
  const c2 = { ...ctx4, truquesAtivos: ['Língua das Coisas'] };
  assert.equal(X.lvAssuntos(cena, L, c2).find(s => s.id === 'a2').disponivel, true);
  const r = X.lvFalar(rot, L, 'c1', 'a1', ctx4);
  assert.equal(r.falas[0].quem, 'Guia'); assert.ok(L.marcas.includes('sabe_do_portao'));
  assert.equal(X.lvAssuntos(cena, L, ctx4).find(s => s.id === 'a1').feito, true);
});
test('momento do herói: escolhe uma vez, guarda a marca do herói', () => {
  const { rot, L } = mk();
  const r = X.lvEscolher(rot, L, 'c1', 'ana', 'ousada');
  assert.equal(r.ok, true); eq(L.mh.ana, ['ousada']);
  assert.equal(X.lvEscolher(rot, L, 'c1', 'ana', 'calma').ok, false, 'já escolhido');
  assert.equal(X.lvEscolher(rot, L, 'c1', 'bia', 'ousada').ok, false, 'bia não tem esse momento');
});
test('ação com teste: sem dado pede o dado; com dado aplica brilhante, sucesso ou falha', () => {
  for (const [total, nivel, marca] of [[9, 'brilhante', 'grupo_cruzou'], [6, 'sucesso', null], [4, 'falha', null], [2, 'falha_feia', null]]) {
    const { rot, L } = mk();
    const ped = X.lvResolver(rot, L, 'c2', 'planar', { ...ctx4, pm: { caio: 5 } });
    eq(ped.pedeDado, { atributo: 'H', dif: 5, extra: true, heroi: 'caio' });
    assert.equal(L.feitos.c2, undefined, 'pedir o dado não gasta nada');
    const r = X.lvResolver(rot, L, 'c2', 'planar', { ...ctx4, pm: { caio: 5 } }, total);
    assert.equal(r.nivel, nivel); assert.equal(r.custoPm, 1);
    if (marca) assert.ok(L.marcas.includes(marca)); else eq(L.mh.caio, ['cruzou']);
    if (nivel.startsWith('falha')) eq(r.eventos.pv, [{ heroi: 'caio', delta: -2 }]);
  }
});
test('ação de qualquer um usa quem fez; sem dizer quem, pede; ajuda baixa a dificuldade', () => {
  const { rot, L } = mk();
  assert.equal(X.lvResolver(rot, L, 'c2', 'mansinho', ctx4).ok, false, 'falta dizer quem');
  const ped = X.lvResolver(rot, L, 'c2', 'mansinho', { ...ctx4, heroi: 'dani', ajuda: true });
  assert.equal(ped.pedeDado.dif, 5);
  const r = X.lvResolver(rot, L, 'c2', 'mansinho', { ...ctx4, heroi: 'dani' }, 11);
  assert.equal(r.nivel, 'brilhante'); eq(L.mh.dani, ['cruzou']); assert.ok(L.marcas.includes('jardim_amigo'));
  assert.equal(r.eventos.marcas.includes('dani:cruzou'), true);
});
test('ação com custo de Mana: sem Mana não acontece; truque sem teste aplica direto', () => {
  const { rot, L } = mk();
  assert.equal(X.lvResolver(rot, L, 'c2', 'faro', { ...ctx4, pm: { dani: 1 } }).ok, false);
  const r = X.lvResolver(rot, L, 'c2', 'faro', { ...ctx4, pm: { dani: 2 } });
  assert.equal(r.ok, true); assert.equal(r.custoPm, 2); assert.ok(L.marcas.includes('porta_segura'));
  const sem = X.lvAcoes(rot.cenas[1], L, { ...ctx4, pm: { dani: 1, caio: 5, bia: 5 } });
  assert.equal(sem.find(a => a.id === 'faro').disponivel, false); assert.equal(sem.find(a => a.id === 'faro').motivo, 'sem Mana');
  assert.equal(sem.some(a => a.id === 'atacar'), false, 'atacar é do combate, não do livro');
});
test('requer item: dar a flor só com a flor; o item some e marca fica', () => {
  const { rot, L } = mk();
  assert.equal(X.lvResolver(rot, L, 'c2', 'dar_flor', { ...ctx4, heroi: 'ana' }).ok, false);
  assert.equal(X.lvAcoes(rot.cenas[1], L, ctx4).find(a => a.id === 'dar_flor').disponivel, false);
  X.lvTocar(rot, L, 'c1', 'flor', { heroi: 'bia' });
  const r = X.lvResolver(rot, L, 'c2', 'dar_flor', { ...ctx4, heroi: 'ana' });
  assert.equal(r.ok, true); assert.ok(L.marcas.includes('amigo')); eq(L.inv.bia, []);
  eq(r.eventos.itensGastos, [{ heroi: 'bia', item: 'flor_morna' }]);
});
test('tabela e descanso saem como pedido para a tela', () => {
  const { rot, L } = mk();
  const r = X.lvResolver(rot, L, 'c2', 'pocao', ctx4);
  eq(r.eventos.tabelas, ['pocoes']); assert.ok(L.marcas.includes('bebeu'));
  assert.equal(X.lvTabela(rot, 'pocoes', 2).nome, 'Cor'); assert.equal(X.lvTabela(rot, 'pocoes', 6), null);
  assert.equal(X.lvResolver(rot, L, 'c2', 'fogueira', { ...ctx4, heroi: 'ana' }).eventos.descanso, 'metade');
});
test('texto da cena muda com as marcas', () => {
  const { rot, L } = mk();
  assert.equal(X.lvTexto(rot.cenas[1], L), 'Espinhos.');
  L.marcas.push('jardim_amigo');
  assert.equal(X.lvTexto(rot.cenas[1], L), 'Espinhos.\n\nEles sorriem.');
});
test('saída: libera sozinha pelas condições do roteiro; cena sem condição só segue pelo grupo', () => {
  const { rot, L } = mk(), c1 = rot.cenas[0], c2 = rot.cenas[1], c3 = rot.cenas[2];
  assert.equal(X.lvSaida(c1, L, ctx4).automatica, false);
  X.lvEscolher(rot, L, 'c1', 'ana', 'calma');
  assert.equal(X.lvSaida(c1, L, ctx4).automatica, true, 'todos os momentos feitos');
  assert.equal(X.lvSaida(c1, L, ctx4).manual, true, '"ou o grupo decide seguir"');
  assert.equal(X.lvSaida(c2, L, ctx4).automatica, false);
  for (const h of HER) (L.mh[h] = L.mh[h] || []).push('cruzou');
  assert.equal(X.lvSaida(c2, L, ctx4).automatica, true, 'todos cruzaram');
  assert.equal(X.lvSaida(c2, L, ctx4).manual, false);
  assert.equal(X.lvSaida(c2, L, ctx4).texto, 'A porta abre.');
  assert.equal(X.lvSaida(c3, L, ctx4).manual, true, 'sem condição: o grupo decide');
});
test('saída: cada_heroi vale só com todos os presentes; ausente não trava', () => {
  const { rot, L } = mk(), c2 = rot.cenas[1];
  for (const h of ['ana', 'bia', 'caio']) (L.mh[h] = L.mh[h] || []).push('cruzou');
  assert.equal(X.lvSaida(c2, L, ctx4).automatica, false, 'dani ainda não');
  assert.equal(X.lvSaida(c2, L, { herois: ['ana', 'bia', 'caio'] }).automatica, true, 'dani ausente');
});
test('vitória por dano encerra o combate e libera a saída; ir para outra cena zera o combate', () => {
  const { rot, L } = mk();
  const v = X.lvVitoria(rot, L, 'c2');
  assert.equal(v.ok, true); assert.ok(L.marcas.includes('bicho_fugiu')); assert.equal(L.combateFim, true);
  assert.equal(X.lvSaida(rot.cenas[1], L, ctx4).automatica, true);
  eq(X.lvIr(rot, L, 'c3'), { ok: true, fim: false }); assert.equal(L.cena, 'c3'); assert.equal(L.combateFim, false);
  eq(X.lvIr(rot, L, 'fim1'), { ok: true, fim: true }); assert.equal(L.fim, true);
  assert.equal(X.lvIr(rot, L, 'zzz').ok, false);
});
test('estado salvo volta limpo: lixo some, outro roteiro começa do zero', () => {
  const { rot, L } = mk();
  X.lvEscolher(rot, L, 'c1', 'ana', 'ousada'); L.marcas.push('x'); L.cena = 'c2'; L.vistas = ['c1', 'c2'];   // o estado agora guarda as cenas vistas (objetivo e fatos)
  const volta = X.lvLimpo(j(L), rot);
  eq(volta, j(L));
  assert.equal(X.lvLimpo({ ...j(L), id: 'outra' }, rot).cena, 'c1');
  const lixo = X.lvLimpo({ id: 's1', cena: 'nao-existe', marcas: [1, 'ok', { a: 1 }], mh: { ana: 'nao-lista' }, uma: { k: 'sim' }, feitos: { c1: [3] } }, rot);
  assert.equal(lixo.cena, 'c1'); eq(lixo.marcas, ['ok']); eq(lixo.mh.ana, []); eq(lixo.uma, {});
  assert.equal(X.lvLimpo(null, rot).cena, 'c1');
});
test('truque só de combate (efeito, sem resultado) não vira botão: o combate cuida dele', () => {
  const { rot, L } = mk();
  rot.cenas[1].acoes.push({ id: 'lamina', rotulo: 'Lâmina', heroi: 'ana', truque: 'Lâmina', custo_pm: 2, requer: null, teste: null, tipo: '', efeito: { bonus_dano: 2, duracao: 'cena' } });
  assert.equal(X.lvAcoes(rot.cenas[1], L, ctx4).some(a => a.id === 'lamina'), false);
});
