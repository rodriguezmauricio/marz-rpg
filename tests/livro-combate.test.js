// Combate dentro do pergaminho: dado do jogador, dano, esquiva e truques de combate. Heróis e roteiro de mentira.
// Rodar: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'livro.js'), 'utf8') + '\n;this.X={lvValido,lvNovo,lvLimpo,lvIr,lvmArma,lvmDano,lvmEsquiva,lvmCombateAcoes,lvmTruqueUsar,lvmBonusDano};', ctx);
const X = ctx.X, j = o => JSON.parse(JSON.stringify(o));
const eq = (a, b, m) => assert.deepStrictEqual(j(a), b, m);

const raw = () => ({
  formato: 'marzrpg-roteiro', id: 's1', sessao: 1, titulo: 'T', marcas_iniciais: [],
  cenas: [
    { id: 'c1', titulo: 'Briga', imagem: 'cena-01', texto: 'Um bicho.', inimigo: { nome: 'Bicho', defesa: 6, vida: 15, dano: 3 },
      acoes: [
        { id: 'atacar', rotulo: 'Atacar', tipo: 'ataque', heroi: null, custo_pm: 0 },
        { id: 'lamina', rotulo: 'Lâmina', heroi: 'ana', truque: 'Lâmina', custo_pm: 2, efeito: { bonus_dano: 2, duracao: 'cena' } },
        { id: 'sopro', rotulo: 'Sopro', heroi: 'ana', truque: 'Sopro', custo_pm: 3, efeito: { ataque_em_todos: true, uma_vez_por_combate: true } },
        { id: 'fogo', rotulo: 'Fogo', heroi: 'bia', truque: 'Fogo', custo_pm: 2, efeito: { ataque_pdf: true } },
        { id: 'pocao', rotulo: 'Poção', heroi: 'caio', truque: 'Poção', custo_pm: 1, efeito: { tabela: 'pocoes_d6' } },
        { id: 'fogueira', rotulo: 'Descansar', heroi: null, custo_pm: 0, resultado: { texto: 'Quentinho.', efeitos: [] } }],
      regra_de_saida: { vai_para: 'c2' } },
    { id: 'c2', titulo: 'Depois', imagem: 'cena-02', texto: 'Fim.', acoes: [], regra_de_saida: { vai_para: 'fim1' } }],
  fim_da_sessao: { id: 'fim1' }, tabelas: { pocoes_d6: [{ dado: 1, nome: 'Bolhas', efeito: 'Flutua' }] },
});
const mk = () => { const rot = X.lvValido(raw()); return { rot, L: X.lvNovo(rot), cena: rot.cenas[0] } };
const grupo = () => [
  { name: 'Ana', hp: 10, mp: 10, attrs: { F: 3, H: 1, R: 2, A: 1, PdF: 0 }, ficha: { ataque_basico: { atributo: 'F' } } },
  { name: 'Bia', hp: 10, mp: 1, attrs: { F: 0, H: 3, R: 2, A: 0, PdF: 2 }, ficha: { ataque_basico: { atributo: 'PdF' } } },
  { name: 'Caio', hp: 0, mp: 5, attrs: { F: 1, H: 1, R: 1, A: 0, PdF: 0 } },
  { name: 'Dani', hp: 15, mp: 15, attrs: { F: 0, H: 1, R: 3, A: 1, PdF: 3 } }];

test('o roteiro guarda todos os efeitos de truque de combate', () => {
  const { cena } = mk();
  eq(cena.acoes.find(a => a.id === 'lamina').efeito, { bonus_dano: 2, duracao: 'cena', ataque_em_todos: false, ataque_pdf: false, uma_vez_por_combate: false, tabela: '' });
  assert.equal(cena.acoes.find(a => a.id === 'sopro').efeito.ataque_em_todos, true);
  assert.equal(cena.acoes.find(a => a.id === 'sopro').efeito.uma_vez_por_combate, true);
  assert.equal(cena.acoes.find(a => a.id === 'fogo').efeito.ataque_pdf, true);
  assert.equal(cena.acoes.find(a => a.id === 'pocao').efeito.tabela, 'pocoes_d6');
  assert.equal(cena.acoes.find(a => a.id === 'fogueira').efeito, null);
});

test('a arma do herói: a da ficha, ou o maior entre Força e Poder de Fogo', () => {
  const g = grupo();
  assert.equal(X.lvmArma(g[0]), 'F');
  assert.equal(X.lvmArma(g[1]), 'PdF');
  assert.equal(X.lvmArma(g[2]), 'F', 'sem ficha: empate fica com Força');
  assert.equal(X.lvmArma({ attrs: { F: 1, PdF: 3 } }), 'PdF');
  assert.equal(X.lvmArma({ attrs: { F: 1, PdF: 3 }, ficha: { ataque_basico: { atributo: 'H' } } }), 'PdF', 'atributo de arma inválido é ignorado');
});

test('dano do ataque: passou ou igualou a Defesa = atributo + 2 + bônus; senão 0', () => {
  assert.equal(X.lvmDano({ total: 6, def: 6, attr: 3 }), 5);
  assert.equal(X.lvmDano({ total: 5, def: 6, attr: 3 }), 0);
  assert.equal(X.lvmDano({ total: 9, def: 6, attr: 3, bonus: 2 }), 7);
  assert.equal(X.lvmDano({ total: 9, def: 12, attr: 3, mult: 2, bonus: 2 }), 0, 'campanha em dobro: a Defesa já vem multiplicada');
  assert.equal(X.lvmDano({ total: 13, def: 12, attr: 3, mult: 2 }), 7, 'e o +2 também dobra');
});

test('esquiva: total igual ou maior que o desvio escapa; senão leva dano menos Armadura, mínimo 1', () => {
  eq(X.lvmEsquiva({ total: 5, desvio: 5, dmg: 3, armadura: 1 }), { esquivou: true, dano: 0 });
  eq(X.lvmEsquiva({ total: 4, desvio: 5, dmg: 3, armadura: 1 }), { esquivou: false, dano: 2 });
  eq(X.lvmEsquiva({ total: 1, desvio: 5, dmg: 2, armadura: 3 }), { esquivou: false, dano: 1 });
  eq(X.lvmEsquiva({ total: 1, desvio: 5, dmg: 4, armadura: 1, mult: 2 }), { esquivou: false, dano: 2 }, 'campanha em dobro: o mínimo também dobra');
});

test('opções de combate: ataque básico sempre; truques de quem está de pé, com Mana e sem repetir o que é uma vez por combate', () => {
  const { cena, L } = mk(), g = grupo();
  const o = j(X.lvmCombateAcoes(cena, L, g));
  assert.deepStrictEqual(o.map(x => x.id), ['atacar', 'lamina', 'sopro', 'fogo', 'pocao']);
  assert.equal(o[0].basico, true);
  assert.equal(o.find(x => x.id === 'lamina').disponivel, true);
  eq(o.find(x => x.id === 'fogo').motivo, 'sem Mana');
  eq(o.find(x => x.id === 'pocao').motivo, 'herói ausente');
  X.lvmTruqueUsar(L, 'c1', cena.acoes.find(a => a.id === 'sopro'));
  const dep = j(X.lvmCombateAcoes(cena, L, g));
  eq(dep.find(x => x.id === 'sopro').motivo, 'já usou neste combate');
});

test('usar um truque: bônus de dano fica no herói até sair da cena; ataque e tabela só dizem o que vem a seguir', () => {
  const { rot, cena, L } = mk(), a = id => cena.acoes.find(x => x.id === id);
  eq(X.lvmTruqueUsar(L, 'c1', a('lamina')), { tipo: 'bonus', heroi: 'ana', bonus: 2 });
  assert.equal(X.lvmBonusDano(L, 'ana'), 2);
  assert.equal(X.lvmBonusDano(L, 'bia'), 0);
  eq(X.lvmTruqueUsar(L, 'c1', a('fogo')), { tipo: 'ataque', heroi: 'bia', atributo: 'PdF', todos: false });
  eq(X.lvmTruqueUsar(L, 'c1', a('sopro')), { tipo: 'ataque', heroi: 'ana', atributo: null, todos: true });
  eq(X.lvmTruqueUsar(L, 'c1', a('pocao')), { tipo: 'tabela', heroi: 'caio', tabela: 'pocoes_d6' });
  X.lvIr(rot, L, 'c2');
  assert.equal(X.lvmBonusDano(L, 'ana'), 0, 'o bônus acaba ao sair da cena');
});

test('bônus e usos do combate sobrevivem ao salvar e recarregar', () => {
  const { rot, cena, L } = mk();
  X.lvmTruqueUsar(L, 'c1', cena.acoes.find(a => a.id === 'lamina'));
  X.lvmTruqueUsar(L, 'c1', cena.acoes.find(a => a.id === 'sopro'));
  const volta = X.lvLimpo(j(L), rot);
  assert.equal(X.lvmBonusDano(volta, 'ana'), 2);
  eq(X.lvmCombateAcoes(rot.cenas[0], volta, grupo()).find(x => x.id === 'sopro').motivo, 'já usou neste combate');
  const lixo = X.lvLimpo({ ...j(L), bonus: { ana: 'muito', 'Nome Ruim': 3, bia: 99 } }, rot);
  assert.equal(X.lvmBonusDano(lixo, 'ana'), 0); assert.equal(X.lvmBonusDano(lixo, 'bia'), 9, 'limite de 9');
});
