// Livro-jogo: o motor que lê um roteiro (cenas, coisas para tocar, conversas, truques, marcas, itens)
// e decide o que acontece depois de cada ação. Só lógica: sem tela, sem sorteio.
// Os dados são sempre rolados por quem joga (botão na tela, ou o número do dado físico) e entram aqui como número.
// O roteiro vem selado dentro do arquivo da campanha (campanha-pack.js) e nunca fica legível no repositório.
const LV_LIMITES = { cenas: 40, texto: 3000, lista: 40 };
const LV_IDEIAS = 30;
const LV_ATTRS = ['F', 'H', 'R', 'A', 'PdF'];
const lvTxt = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const lvInt = (v, a, b, d = a) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d };
const lvId = v => typeof v === 'string' && /^[\p{L}\p{N}_-]{1,40}$/u.test(v) ? v : '';
const lvArr = (v, f) => (Array.isArray(v) ? v : []).slice(0, LV_LIMITES.lista).map(f).filter(Boolean);
const lvObj = v => v && typeof v === 'object' && !Array.isArray(v);

// Condição: {marca}, {marca_heroi:"heroi:marca"}, {item}, {truque_ativo}, {todas:[...]}, {alguma:[...]},
// {cada_heroi_marca:"simbolo_{heroi}"}, {cada_heroi_marca_heroi:"marca"}, {momentos_feitos:true},
// {acao_resolvida:true}, {combate_encerrado:true}, {pistas_vistas:[ids]} (tocou em todas essas coisas da cena). Qualquer coisa fora disso vira nada (null) e a condição nunca vale.
function lvCondNorm(c) {
  if (!lvObj(c)) return null;
  const out = {};
  if (typeof c.marca === 'string') out.marca = lvTxt(c.marca, 60);
  if (typeof c.marca_heroi === 'string') out.marca_heroi = lvTxt(c.marca_heroi, 80);
  if (typeof c.item === 'string') out.item = lvTxt(c.item, 60);
  if (typeof c.truque_ativo === 'string') out.truque_ativo = lvTxt(c.truque_ativo, 60);
  if (typeof c.cada_heroi_marca === 'string') out.cada_heroi_marca = lvTxt(c.cada_heroi_marca, 80);
  if (typeof c.cada_heroi_marca_heroi === 'string') out.cada_heroi_marca_heroi = lvTxt(c.cada_heroi_marca_heroi, 60);
  if (Array.isArray(c.pistas_vistas)) { const l = c.pistas_vistas.slice(0, 12).filter(x => typeof x === 'string' && lvId(x)); if (l.length) out.pistas_vistas = l }
  for (const k of ['momentos_feitos', 'acao_resolvida', 'combate_encerrado']) if (c[k] === true) out[k] = true;
  for (const k of ['todas', 'alguma']) if (Array.isArray(c[k])) out[k] = c[k].slice(0, 12).map(lvCondNorm).filter(Boolean);
  return Object.keys(out).length ? out : null;
}
function lvEfeitoNorm(e) {
  if (!lvObj(e)) return null;
  if (typeof e.marca === 'string' && e.marca) return { marca: lvTxt(e.marca, 60) };
  if (typeof e.marca_heroi === 'string' && /^[\w-]+:[\w-]+$/.test(e.marca_heroi)) return { marca_heroi: e.marca_heroi };
  if (typeof e.item === 'string' && e.item) return { item: lvTxt(e.item, 60), uma_vez: e.uma_vez === true };
  if (typeof e.item_gasto === 'string' && e.item_gasto) return { item_gasto: lvTxt(e.item_gasto, 60) };
  if (e.pv !== undefined) return { pv: lvInt(e.pv, -20, 20, 0) };
  if (e.descanso === 'metade' || e.descanso === 'total') return { descanso: e.descanso };
  if (typeof e.tabela === 'string' && lvId(e.tabela)) return { tabela: e.tabela };
  if (e.fim_combate === true) return { fim_combate: true };
  return null;
}
const lvEfeitos = v => lvArr(v, lvEfeitoNorm);
const lvResultado = r => lvObj(r) ? { texto: lvTxt(r.texto, LV_LIMITES.texto), efeitos: lvEfeitos(r.efeitos) } : { texto: '', efeitos: [] };
function lvTesteNorm(t) {
  if (!lvObj(t) || !LV_ATTRS.includes(t.atributo)) return null;
  const dm = {};
  if (lvObj(t.dif_se_marca)) for (const k of Object.keys(t.dif_se_marca).slice(0, 8)) dm[lvTxt(k, 60)] = lvInt(t.dif_se_marca[k], 5, 14, 8);
  return { atributo: t.atributo, dif: lvInt(t.dif, 5, 14, 8), extra: t.extra === true, ajuda_baixa_degrau: t.ajuda_baixa_degrau === true, dif_se_marca: dm };
}
function lvAcaoNorm(a) {
  if (!lvObj(a) || !lvId(a.id)) return null;
  const out = {
    id: a.id, rotulo: lvTxt(a.rotulo, 80), heroi: lvId(a.heroi) || null, truque: lvTxt(a.truque, 60) || null,
    custo_pm: lvInt(a.custo_pm, 0, 9, 0), requer: lvCondNorm(a.requer), teste: lvTesteNorm(a.teste),
    tipo: a.tipo === 'ataque' ? 'ataque' : '', efeito: lvObj(a.efeito) ? { bonus_dano: lvInt(a.efeito.bonus_dano, 0, 9, 0), duracao: lvTxt(a.efeito.duracao, 20), ataque_em_todos: a.efeito.ataque_em_todos === true,
      ataque_pdf: a.efeito.ataque_pdf === true, uma_vez_por_combate: a.efeito.uma_vez_por_combate === true, tabela: lvId(a.efeito.tabela) } : null,
  };
  if (lvObj(a.resultados)) out.resultados = { brilhante: lvResultado(a.resultados.brilhante), sucesso: lvResultado(a.resultados.sucesso), falha: lvResultado(a.resultados.falha) };
  if (lvObj(a.resultado)) out.resultado = lvResultado(a.resultado);
  return out;
}
// Pergunta antes de sair do lugar: só a opção com vai_para muda o grupo de cena; as outras ficam na cena; "ideia" abre o campo livre.
function lvSairNorm(a) {
  if (!lvObj(a)) return null;
  const opcoes = lvArr(a.opcoes, o => lvObj(o) && lvId(o.id) ? { id: o.id, rotulo: lvTxt(o.rotulo, 100), vai_para: lvId(o.vai_para), ideia: o.ideia === true || o.id === 'ideia' } : null);
  return opcoes.length ? { pergunta: lvTxt(a.pergunta, 400), opcoes } : null;
}
function lvCenaNorm(c) {
  if (!lvObj(c) || !lvId(c.id)) return null;
  const sai = lvObj(c.regra_de_saida) ? c.regra_de_saida : lvObj(c.saida) ? c.saida : {};
  const ini = lvObj(c.inimigo) ? {
    nome: lvTxt(c.inimigo.nome, 30) || 'Inimigo', defesa: lvInt(c.inimigo.defesa ?? c.inimigo.def, 0, 30, 8), vida: lvInt(c.inimigo.vida, 1, 99, 10),
    dano: lvInt(c.inimigo.dano, 0, 30, 1), desvio: lvInt(c.inimigo.desvio, 0, 30, 5), so_se_marca: typeof c.inimigo.so_se_marca === 'string' ? lvTxt(c.inimigo.so_se_marca, 60) : '',
  } : null;
  // Enigma: todas as pistas ficam na tela antes da escolha; a solucao nao entra (a mesa nunca pode mostrar).
  const qb = lvObj(c.quebra_cabeca) ? { pistas: lvArr(c.quebra_cabeca.pistas, p => typeof p === 'string' && p.trim() ? lvTxt(p.trim(), 200) : null).slice(0, 6), em_jogo: lvTxt(c.quebra_cabeca.em_jogo, 300) } : null;
  const sair = lvSairNorm(c.antes_de_sair);
  const rc = lvObj(c.resultado_do_combate) && lvObj(c.resultado_do_combate.vitoria_por_dano) ? lvResultado(c.resultado_do_combate.vitoria_por_dano) : null;
  return {
    id: c.id, titulo: lvTxt(c.titulo, 80), imagem: lvTxt(c.imagem, 40), texto: lvTxt(c.texto, LV_LIMITES.texto),
    objetivo: lvTxt(c.objetivo, 200), fatos: lvArr(c.fatos, f => typeof f === 'string' && f.trim() ? lvTxt(f.trim(), 160) : null).slice(0, 12),
    lugar: lvTxt(c.lugar, 80), partida: lvTxt(c.partida, 600), chegada: lvTxt(c.chegada, 600), enfase: lvArr(c.enfase, e => typeof e === 'string' && e.trim() ? lvTxt(e, 200) : null),
    sair, quebra_cabeca: qb && qb.pistas.length ? qb : null,
    texto_se: lvArr(c.texto_se, t => lvObj(t) && lvCondNorm(t.se) ? { se: lvCondNorm(t.se), texto: lvTxt(t.texto, LV_LIMITES.texto) } : null),
    tocaveis: lvArr(c.tocaveis, t => lvObj(t) && lvId(t.id) ? { id: t.id, rotulo: lvTxt(t.rotulo, 80), texto: lvTxt(t.texto, LV_LIMITES.texto), efeitos: lvEfeitos(t.efeitos) } : null),
    assuntos: lvArr(c.assuntos, s => lvObj(s) && lvId(s.id) ? {
      id: s.id, rotulo: lvTxt(s.rotulo, 100), quem: lvId(s.quem) || null, requer: lvCondNorm(s.requer),
      falas: lvArr(s.falas, f => lvObj(f) ? { quem: lvTxt(f.quem, 30), texto: lvTxt(f.texto, 600) } : null), efeitos: lvEfeitos(s.efeitos) } : null),
    momentos: lvArr(c.momentos, m => lvObj(m) && lvId(m.heroi) ? {
      heroi: m.heroi, pergunta: lvTxt(m.pergunta, 400),
      opcoes: lvArr(m.opcoes, o => lvObj(o) && lvId(o.id) ? { id: o.id, rotulo: lvTxt(o.rotulo, 60), texto: lvTxt(o.texto, 800), efeitos: lvEfeitos(o.efeitos) } : null) } : null),
    acoes: lvArr(c.acoes, lvAcaoNorm),
    inimigo: ini, vitoria: rc,
    sai_se: lvCondNorm(c.sai_se), seguir_manual: c.seguir_manual === true,
    vai_para: lvId(sai.vai_para) || ((sair && sair.opcoes.find(o => o.vai_para)) || {}).vai_para || '', texto_ao_abrir: lvTxt(sai.texto_ao_abrir, 600),
  };
}
// Valida e limpa o roteiro. null = roteiro inválido (a mesa avisa e não abre).
function lvValido(raw) {
  if (!lvObj(raw) || !['marzrpg-livro', 'marzrpg-roteiro'].includes(raw.formato) || !Array.isArray(raw.cenas) || !raw.cenas.length || raw.cenas.length > LV_LIMITES.cenas) return null;
  const cenas = raw.cenas.map(lvCenaNorm);
  if (cenas.some(c => !c)) return null;
  const ids = new Set(cenas.map(c => c.id));
  if (ids.size !== cenas.length) return null;
  const fim = lvObj(raw.fim_da_sessao) ? { id: lvId(raw.fim_da_sessao.id) || 'fim', resumo: lvTxt(raw.fim_da_sessao.resumo_para_proxima_vez, 1500), proxima: lvId(raw.fim_da_sessao.proxima) } : { id: 'fim', resumo: '', proxima: '' };
  if (cenas.some(c => c.vai_para && !ids.has(c.vai_para) && c.vai_para !== fim.id)) return null;
  if (cenas.some(c => c.sair && c.sair.opcoes.some(o => o.vai_para && !ids.has(o.vai_para) && o.vai_para !== fim.id))) return null;
  // Coisas marcadas da noite: "descricao_longa" pode apontar para o texto de uma cena ("c1.texto") ou ser o próprio texto.
  const importantes = lvArr(raw.importantes_da_noite, i => {
    if (!lvObj(i) || !lvId(i.id) || !ids.has(i.onde)) return null;
    const ponteiro = /^([\w-]{1,40})\.texto$/.exec(typeof i.descricao_longa === 'string' ? i.descricao_longa : ''), alvo = ponteiro && cenas.find(c => c.id === ponteiro[1]);
    const texto = alvo ? alvo.texto : lvTxt(i.descricao_longa, LV_LIMITES.texto);
    return texto ? { id: i.id, tipo: lvTxt(i.tipo, 20), onde: i.onde, texto, volta_depois: lvTxt(i.volta_depois, 300) } : null;
  });
  const tabelas = {};
  if (lvObj(raw.tabelas)) for (const k of Object.keys(raw.tabelas).slice(0, 8)) if (lvId(k) && Array.isArray(raw.tabelas[k]))
    tabelas[k] = raw.tabelas[k].slice(0, 20).map(r => lvObj(r) ? { dado: lvInt(r.dado, 1, 20), nome: lvTxt(r.nome, 40), efeito: lvTxt(r.efeito, 300) } : null).filter(Boolean);
  // Cenas seladas do arquivo que esta sessao usa: a palavra de cada uma vai aqui dentro (o livro todo esta selado), e a mesa abre a cena quando o grupo chega nela.
  const liberar = []; if (lvObj(raw.liberar_cenas)) for (const k of Object.keys(raw.liberar_cenas).slice(0, 40)) {
    const n = Number(k), w = raw.liberar_cenas[k];
    if (liberar.length < 12 && Number.isInteger(n) && n >= 1 && n <= 99 && typeof w === 'string' && w.trim()) liberar.push({ n, palavra: lvTxt(w.trim(), 80) });
  }
  return { id: lvId(raw.id) || (lvInt(raw.sessao, 1, 99, 1) > 1 ? 'sessao' + lvInt(raw.sessao, 1, 99, 1) : 'sessao'), titulo: lvTxt(raw.titulo, 80), sessao: lvInt(raw.sessao, 1, 99, 1), objetivo: lvTxt(raw.objetivo, 200), fatos_iniciais: lvArr(raw.fatos_iniciais, f => typeof f === 'string' && f.trim() ? lvTxt(f.trim(), 160) : null).slice(0, 12), marcas_iniciais: lvArr(raw.marcas_iniciais, m => typeof m === 'string' ? lvTxt(m, 60) : null), cenas, fim, tabelas, importantes, liberar };
}

// ───────── Estado ─────────
// marcas: do grupo; mh: marcas por herói {heroi:[marca]}; inv: itens {heroi:[item]}; uma: efeitos "uma vez" já usados;
// feitos: ações resolvidas por cena; mom: escolhas dos momentos por cena; combateFim: o combate desta cena acabou.
const lvNovo = rot => ({ id: rot.id, cena: rot.cenas[0].id, marcas: rot.marcas_iniciais.slice(), mh: {}, inv: {}, uma: {}, feitos: {}, mom: {}, bonus: {}, combateFim: false, fim: false, etapa: '', pergunta: false, imp: {}, ideias: [], vistas: [rot.cenas[0].id], tocados: {} });
function lvLimpo(raw, rot) {
  if (!lvObj(raw) || raw.id !== rot.id) return lvNovo(rot);
  const L = lvNovo(rot), strs = (v, n = 80) => (Array.isArray(v) ? v : []).slice(0, 200).filter(x => typeof x === 'string').map(x => x.slice(0, n));
  if (rot.cenas.some(c => c.id === raw.cena)) L.cena = raw.cena;
  L.marcas = strs(raw.marcas, 60); L.fim = raw.fim === true; L.combateFim = raw.combateFim === true;
  L.vistas = [rot.cenas[0].id]; if (L.cena !== rot.cenas[0].id) L.vistas.push(L.cena);
  for (const v of Array.isArray(raw.vistas) ? raw.vistas.slice(0, LV_LIMITES.cenas) : []) if (typeof v === 'string' && lvCena(rot, v) && !L.vistas.includes(v)) L.vistas.push(v);
  L.tocados = {};   // coisas que o grupo ja olhou, por cena; so as que existem de verdade
  if (lvObj(raw.tocados)) for (const c of rot.cenas) { const l = raw.tocados[c.id]; if (Array.isArray(l)) { const ok = c.tocaveis.map(t => t.id).filter(id => l.includes(id)); if (ok.length) L.tocados[c.id] = ok } }
  const ce = lvCena(rot, L.cena);   // a batida e a pergunta só valem se a cena tem mesmo o que mostrar
  L.etapa = (raw.etapa === 'partida' && ce.partida) || (raw.etapa === 'chegada' && ce.chegada) ? raw.etapa : '';
  L.pergunta = raw.pergunta === true && !!ce.sair && !L.fim;
  for (const k of Object.keys(lvObj(raw.imp) ? raw.imp : {}).slice(0, 20)) if (lvId(k) && raw.imp[k] === true) L.imp[k] = true;
  L.ideias = (Array.isArray(raw.ideias) ? raw.ideias : []).slice(-LV_IDEIAS).map(i => lvObj(i) && lvId(i.cena) && typeof i.texto === 'string' && i.texto.trim() ? { cena: i.cena, texto: i.texto.trim().slice(0, 300) } : null).filter(Boolean);
  for (const k of Object.keys(lvObj(raw.mh) ? raw.mh : {}).slice(0, 8)) if (lvId(k)) L.mh[k] = strs(raw.mh[k], 60);
  for (const k of Object.keys(lvObj(raw.inv) ? raw.inv : {}).slice(0, 8)) if (lvId(k)) L.inv[k] = strs(raw.inv[k], 60);
  for (const k of Object.keys(lvObj(raw.uma) ? raw.uma : {}).slice(0, 100)) if (raw.uma[k] === true) L.uma[lvTxt(k, 120)] = true;
  for (const k of Object.keys(lvObj(raw.bonus) ? raw.bonus : {}).slice(0, 8)) if (lvId(k) && typeof raw.bonus[k] === 'number') L.bonus[k] = lvInt(raw.bonus[k], 0, 9, 0);
  for (const k of Object.keys(lvObj(raw.feitos) ? raw.feitos : {}).slice(0, 60)) if (lvId(k)) L.feitos[k] = strs(raw.feitos[k], 40);
  for (const k of Object.keys(lvObj(raw.mom) ? raw.mom : {}).slice(0, 60)) if (lvId(k) && lvObj(raw.mom[k])) {
    L.mom[k] = {}; for (const h of Object.keys(raw.mom[k]).slice(0, 8)) if (lvId(h) && typeof raw.mom[k][h] === 'string') L.mom[k][h] = raw.mom[k][h].slice(0, 40) }
  return L;
}
const lvCena = (rot, id) => rot.cenas.find(c => c.id === id) || null;
// Objetivo sempre na tela (regra de 31 dez): o da sessao, ate uma cena ja vista trocar; vale o da ultima cena vista que trocou. Sem objetivo no roteiro = vazio.
function lvObjetivo(rot, L) {
  let o = rot.objetivo || '';
  for (const id of (L && L.vistas) || []) { const c = lvCena(rot, id); if (c && c.objetivo) o = c.objetivo }
  return o;
}
// Fatos que os jogadores podem abrir: so os das cenas ja vistas, na ordem, sem repetir. Nunca de uma cena que ainda nao veio.
function lvFatos(rot, L) {
  const out = (rot.fatos_iniciais || []).filter((f, i, l) => l.indexOf(f) === i);
  for (const id of (L && L.vistas) || []) { const c = lvCena(rot, id); if (c) for (const f of c.fatos) if (!out.includes(f)) out.push(f) }
  return out;
}
// Enigma da cena: todas as pistas e a linha falada, sempre visiveis antes da escolha. Nunca devolve a solucao.
const lvQuebraCabeca = (cena, L) => cena && cena.quebra_cabeca ? { pistas: cena.quebra_cabeca.pistas.slice(), emJogo: cena.quebra_cabeca.em_jogo } : null;
// Inimigo que a mesa abre nesta cena: com so_se_marca, so depois que o grupo tem a marca (escolheu lutar).
const lvInimigoAtivo = (cena, L) => cena && cena.inimigo && (!cena.inimigo.so_se_marca || (L && L.marcas.includes(cena.inimigo.so_se_marca))) ? cena.inimigo : null;
// Luta que ainda depende de escolha: a cena tem inimigo com so_se_marca e o grupo ainda nao tem a marca. Ai o ataque da cena vira a escolha de lutar.
const lvLutaPendente = (cena, L) => !!(cena && cena.inimigo && cena.inimigo.so_se_marca && !lvInimigoAtivo(cena, L));
const lvListavel = (a, cena, L) => a.tipo === 'ataque' ? lvLutaPendente(cena, L) : !!(a.resultado || a.resultados);
const lvTemMarca = (L, m) => L.marcas.includes(m);
const lvTemMH = (L, heroi, m) => (L.mh[heroi] || []).includes(m);
const lvTemItem = (L, item, heroi) => heroi ? (L.inv[heroi] || []).includes(item) : Object.values(L.inv).some(l => l.includes(item));

// ctx: { herois:[ids presentes], heroi:id de quem age, truquesAtivos:[nomes] }
function lvCond(c, L, ctx = {}, cena = null) {
  if (!c) return false;
  const herois = ctx.herois || [];
  if (c.marca !== undefined && !lvTemMarca(L, c.marca)) return false;
  if (c.marca_heroi !== undefined) { const [h, m] = c.marca_heroi.split(':'); if (!lvTemMH(L, h === 'quem' ? ctx.heroi : h, m)) return false }
  if (c.item !== undefined && !lvTemItem(L, c.item)) return false;
  if (c.truque_ativo !== undefined && !(ctx.truquesAtivos || []).includes(c.truque_ativo)) return false;
  if (c.cada_heroi_marca !== undefined && !(herois.length && herois.every(h => lvTemMarca(L, c.cada_heroi_marca.replace('{heroi}', h))))) return false;
  if (c.cada_heroi_marca_heroi !== undefined && !(herois.length && herois.every(h => lvTemMH(L, h, c.cada_heroi_marca_heroi)))) return false;
  if (c.momentos_feitos && !(cena && cena.momentos.every(m => (L.mom[cena.id] || {})[m.heroi]))) return false;
  if (c.pistas_vistas && !(cena && c.pistas_vistas.every(id => ((L.tocados || {})[cena.id] || []).includes(id)))) return false;
  if (c.acao_resolvida && !(cena && (L.feitos[cena.id] || []).length)) return false;
  if (c.combate_encerrado && !L.combateFim) return false;
  if (c.todas && !c.todas.every(x => lvCond(x, L, ctx, cena))) return false;
  if (c.alguma && !c.alguma.some(x => lvCond(x, L, ctx, cena))) return false;
  return true;
}
function lvTexto(cena, L, ctx = {}) {
  const extra = cena.texto_se.filter(t => lvCond(t.se, L, ctx, cena)).map(t => t.texto);
  return [cena.texto, ...extra].filter(Boolean).join('\n\n');
}

// ───────── Testes ─────────
const LV_DEGRAUS = [5, 8, 11, 14];
const lvDegrau = (dif, n) => LV_DEGRAUS[Math.max(0, Math.min(3, LV_DEGRAUS.findIndex(d => d >= dif) - n))] ?? 5;
// Dificuldade da ação: a marca que facilita troca o número; ajuda de outro herói baixa um degrau (5 é o piso).
function lvDif(teste, L, ajuda = false) {
  let d = teste.dif;
  for (const m of Object.keys(teste.dif_se_marca)) if (lvTemMarca(L, m)) d = Math.min(d, teste.dif_se_marca[m]);
  return ajuda && teste.ajuda_baixa_degrau ? lvDegrau(d, 1) : d;
}
// total = soma dos dados + atributo. Passou por 3 ou mais = brilhante. Falha nunca é o fim.
function lvNivel(total, dif) { const m = total - dif; return m >= 3 ? 'brilhante' : m >= 0 ? 'sucesso' : m <= -3 ? 'falha_feia' : 'falha' }
// Dados que o jogador entrou: "4", "3 5" ou lista. Cada um de 1 a 6; no máximo 3 dados.
function lvFaces(v, max = 3) {
  const l = (Array.isArray(v) ? v : String(v ?? '').split(/[\s,+]+/).filter(Boolean)).map(Number);
  return l.length && l.length <= max && l.every(n => Number.isInteger(n) && n >= 1 && n <= 6) ? l : null;
}
// Defesa do herói contra o ataque do inimigo do livro: rola 1d6+H contra o desvio; falhou, leva dano menos A (mínimo 1).
function lvDano(inimigo, heroiA, total) { return total >= inimigo.desvio ? 0 : Math.max(1, inimigo.dano - heroiA) }
function lvTabela(rot, nome, dado) { return (rot.tabelas[nome] || []).find(r => r.dado === dado) || null }

// ───────── Efeitos ─────────
// Aplica a lista em L. Devolve o que a tela precisa fazer fora do livro: vida, descanso, tabela a rolar, fim do combate.
function lvEfeitosAplicar(L, efeitos, ctx) {
  const ev = { pv: [], descanso: null, tabelas: [], fimCombate: false, itens: [], marcas: [], itensGastos: [] };
  for (const e of efeitos) {
    if (e.marca !== undefined) { if (!lvTemMarca(L, e.marca)) { L.marcas.push(e.marca); ev.marcas.push(e.marca) } }
    else if (e.marca_heroi !== undefined) {
      const [h0, m] = e.marca_heroi.split(':'), h = h0 === 'quem' ? ctx.heroi : h0;
      if (h && !lvTemMH(L, h, m)) { (L.mh[h] = L.mh[h] || []).push(m); ev.marcas.push(h + ':' + m) }
    } else if (e.item !== undefined) {
      const chave = `${ctx.chave || ''}|${e.item}`;
      if (e.uma_vez && L.uma[chave]) continue;
      if (e.uma_vez) L.uma[chave] = true;
      const h = ctx.heroi; if (h) { (L.inv[h] = L.inv[h] || []).push(e.item); ev.itens.push({ heroi: h, item: e.item }) }
    } else if (e.item_gasto !== undefined) {
      const dono = Object.keys(L.inv).find(h => L.inv[h].includes(e.item_gasto));
      if (dono) { L.inv[dono].splice(L.inv[dono].indexOf(e.item_gasto), 1); ev.itensGastos.push({ heroi: dono, item: e.item_gasto }) }
    } else if (e.pv !== undefined) { if (ctx.heroi) ev.pv.push({ heroi: ctx.heroi, delta: e.pv }) }
    else if (e.descanso !== undefined) ev.descanso = e.descanso;
    else if (e.tabela !== undefined) ev.tabelas.push(e.tabela);
    else if (e.fim_combate) { L.combateFim = true; ev.fimCombate = true }
  }
  return ev;
}

// ───────── Ações da cena ─────────
const lvMarcarFeito = (L, cenaId, acaoId) => { const l = L.feitos[cenaId] = L.feitos[cenaId] || []; if (!l.includes(acaoId)) l.push(acaoId) };
// Lista o que o grupo pode fazer agora, com o motivo quando algo está desligado (falta item, marca, truque ou Mana).
function lvAcoes(cena, L, ctx = {}) {
  return cena.acoes.filter(a => lvListavel(a, cena, L)).map(a => {
    const c = { ...ctx, heroi: a.heroi || ctx.heroi };
    let ok = true, motivo = '';
    if (a.requer && !lvCond(a.requer, L, c, cena)) { ok = false; motivo = a.requer.pistas_vistas ? 'olhem em volta antes' : 'falta algo' }
    if (a.heroi && ctx.herois && !ctx.herois.includes(a.heroi)) { ok = false; motivo = 'herói ausente' }
    if (ctx.pm && a.heroi && a.custo_pm > (ctx.pm[a.heroi] ?? 99)) { ok = false; motivo = 'sem Mana' }
    return { id: a.id, rotulo: a.rotulo, heroi: a.heroi, truque: a.truque, custo_pm: a.custo_pm, teste: a.teste, disponivel: ok, motivo, inicia_luta: a.tipo === 'ataque' };
  });
}
// Resolve uma ação. Sem `total` e com teste: devolve o pedido de dado (atributo, dificuldade). Com `total`: aplica o resultado.
// ctx: { heroi (quem faz, se a ação é de qualquer um), herois, pm:{heroi:mana}, ajuda:boolean, truquesAtivos }
function lvResolver(rot, L, cenaId, acaoId, ctx = {}, total = null) {
  const cena = lvCena(rot, cenaId), a = cena && cena.acoes.find(x => x.id === acaoId);
  if (!a) return { ok: false, erro: 'Ação desconhecida' };
  const heroi = a.heroi || ctx.heroi;
  if (!heroi) return { ok: false, erro: 'Escolha quem faz' };
  if (a.tipo === 'ataque') {   // escolher lutar: poe a marca que abre a luta
    if (!lvLutaPendente(cena, L)) return { ok: false, erro: 'Ação sem resultado' };
    const ev = lvEfeitosAplicar(L, [{ marca: cena.inimigo.so_se_marca }], { heroi, chave: `${cenaId}/${acaoId}` });
    lvMarcarFeito(L, cenaId, acaoId);
    return { ok: true, nivel: 'sucesso', texto: '', custoPm: 0, heroi, eventos: ev, iniciaLuta: true };
  }
  const c = { ...ctx, heroi };
  if (a.requer && !lvCond(a.requer, L, c, cena)) return { ok: false, erro: 'Falta algo para isso' };
  if (a.custo_pm > 0 && a.custo_pm > ((ctx.pm || {})[heroi] ?? 99)) return { ok: false, erro: 'Sem Mana' };
  let nivel = 'sucesso', res;
  if (a.teste) {
    const dif = lvDif(a.teste, L, ctx.ajuda === true);
    if (total === null || total === undefined) return { ok: true, pedeDado: { atributo: a.teste.atributo, dif, extra: a.teste.extra, heroi } };
    nivel = lvNivel(total, dif);
    res = a.resultados ? a.resultados[nivel === 'falha_feia' ? 'falha' : nivel] : a.resultado;
  } else res = a.resultado || (a.resultados && a.resultados.sucesso);
  if (!res) return { ok: false, erro: 'Ação sem resultado' };
  const ev = lvEfeitosAplicar(L, res.efeitos, { heroi, chave: `${cenaId}/${acaoId}` });
  lvMarcarFeito(L, cenaId, acaoId);
  return { ok: true, nivel, texto: res.texto, custoPm: a.custo_pm, heroi, eventos: ev };
}
function lvTocar(rot, L, cenaId, id, ctx = {}) {
  const cena = lvCena(rot, cenaId), t = cena && cena.tocaveis.find(x => x.id === id);
  if (!t) return { ok: false, erro: 'Nada aí' };
  if (!L.tocados) L.tocados = {};
  const vistas = L.tocados[cenaId] = L.tocados[cenaId] || []; if (!vistas.includes(id)) vistas.push(id);
  const ev = lvEfeitosAplicar(L, t.efeitos, { heroi: ctx.heroi, chave: `${cenaId}/t:${id}` });
  return { ok: true, texto: t.texto, eventos: ev };
}
function lvAssuntos(cena, L, ctx = {}) {
  return cena.assuntos.map(s => ({ id: s.id, rotulo: s.rotulo, quem: s.quem,
    disponivel: !s.requer || lvCond(s.requer, L, { ...ctx, heroi: s.quem || ctx.heroi }, cena), feito: (L.feitos[cena.id] || []).includes('a:' + s.id) }));
}
function lvFalar(rot, L, cenaId, id, ctx = {}) {
  const cena = lvCena(rot, cenaId), s = cena && cena.assuntos.find(x => x.id === id);
  if (!s) return { ok: false, erro: 'Assunto desconhecido' };
  if (s.requer && !lvCond(s.requer, L, { ...ctx, heroi: s.quem || ctx.heroi }, cena)) return { ok: false, erro: 'Ainda não dá para perguntar isso' };
  const ev = lvEfeitosAplicar(L, s.efeitos, { heroi: s.quem || ctx.heroi, chave: `${cenaId}/a:${id}` });
  lvMarcarFeito(L, cenaId, 'a:' + id);
  return { ok: true, falas: s.falas, eventos: ev };
}
function lvEscolher(rot, L, cenaId, heroi, opcaoId) {
  const cena = lvCena(rot, cenaId), m = cena && cena.momentos.find(x => x.heroi === heroi), o = m && m.opcoes.find(x => x.id === opcaoId);
  if (!o) return { ok: false, erro: 'Escolha desconhecida' };
  if ((L.mom[cenaId] || {})[heroi]) return { ok: false, erro: 'Esse momento já foi escolhido' };
  (L.mom[cenaId] = L.mom[cenaId] || {})[heroi] = opcaoId;
  return { ok: true, texto: o.texto, eventos: lvEfeitosAplicar(L, o.efeitos, { heroi, chave: `${cenaId}/m:${heroi}` }) };
}
// Vitória por dano no inimigo da cena: conta como combate encerrado e aplica o resultado do roteiro.
function lvVitoria(rot, L, cenaId) {
  const cena = lvCena(rot, cenaId);
  if (!cena || !cena.vitoria) return { ok: false, erro: 'Sem resultado de vitória' };
  return { ok: true, texto: cena.vitoria.texto, eventos: lvEfeitosAplicar(L, cena.vitoria.efeitos, { chave: `${cenaId}/vit` }) };
}

// ───────── Saída ─────────
// A saída libera sozinha quando a condição do roteiro vale; sem condição, só o grupo decide ("Seguir").
function lvSaida(cena, L, ctx = {}) {
  return { para: cena.vai_para, texto: cena.texto_ao_abrir, automatica: !!cena.sai_se && lvCond(cena.sai_se, L, ctx, cena), manual: cena.seguir_manual || !cena.sai_se };
}
function lvIr(rot, L, para) {
  if (para === rot.fim.id) { L.fim = true; return { ok: true, fim: true } }
  if (!lvCena(rot, para)) return { ok: false, erro: 'Cena desconhecida' };
  const nova = lvCena(rot, para);
  if (!Array.isArray(L.vistas)) L.vistas = [rot.cenas[0].id];
  if (!L.vistas.includes(para)) L.vistas.push(para);
  L.cena = para; L.combateFim = false; L.bonus = {}; L.pergunta = false; L.etapa = nova.partida ? 'partida' : nova.chegada ? 'chegada' : ''; return { ok: true, fim: false };
}
// ── Batidas do livro v2: viagem, ênfase, coisas marcadas e a pergunta antes de sair ──
// Trechos de ênfase dentro do texto, na ordem. Cada vez que aparece, marca. Um trecho dentro de outro não parte o texto.
function lvEnfase(texto, lista) {
  const t = typeof texto === 'string' ? texto : ''; if (!t) return [];
  const ach = [];
  for (const e of Array.isArray(lista) ? lista : []) if (typeof e === 'string' && e) for (let i = t.indexOf(e); i >= 0; i = t.indexOf(e, i + e.length)) ach.push([i, i + e.length]);
  ach.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const ok = []; let fimAnt = 0;
  for (const [a, b] of ach) if (a >= fimAnt) { ok.push([a, b]); fimAnt = b }
  const out = []; let pos = 0;
  for (const [a, b] of ok) { if (a > pos) out.push({ t: t.slice(pos, a) }); out.push({ t: t.slice(a, b), e: true }); pos = b }
  if (pos < t.length) out.push({ t: t.slice(pos) });
  return out;
}
// A batida de viagem que está na tela: "partida" (vocês saem de...) e depois "chegada" (vocês chegaram em...).
function lvEtapa(cena, L) {
  if (L.etapa === 'partida' && cena.partida) return { tipo: 'partida', texto: cena.partida };
  if (L.etapa === 'chegada' && cena.chegada) return { tipo: 'chegada', texto: cena.chegada };
  return null;
}
function lvAvancar(rot, L) {
  const cena = lvCena(rot, L.cena);
  L.etapa = L.etapa === 'partida' && cena && cena.chegada ? 'chegada' : '';
  return L.etapa;
}
// Coisa marcada da noite que chegou nesta cena e ainda espera a reação do grupo (só depois da viagem).
const lvImportante = (rot, L) => L.etapa ? null : rot.importantes.find(i => i.onde === L.cena && !L.imp[i.id]) || null;
function lvReagir(rot, L, id) {
  const i = lvImportante(rot, L); if (!i || i.id !== id) return { ok: false, erro: 'Nada marcado esperando' };
  L.imp[id] = true; if (!L.marcas.includes('importante_' + id)) L.marcas.push('importante_' + id);
  return { ok: true };
}
const lvPergunta = cena => cena && cena.sair || null;
function lvAbrirPergunta(rot, L) {
  const cena = lvCena(rot, L.cena); if (!cena || !cena.sair || L.fim) return { ok: false, erro: 'Esta cena não tem pergunta' };
  L.pergunta = true; return { ok: true };
}
function lvSairEscolher(rot, L, opcaoId) {
  const cena = lvCena(rot, L.cena), o = L.pergunta && cena && cena.sair && cena.sair.opcoes.find(x => x.id === opcaoId);
  if (!o) return { ok: false, erro: 'Opção desconhecida' };
  if (o.ideia) return { ok: true, acao: 'ideia' };
  if (o.vai_para) { const r = lvIr(rot, L, o.vai_para); return r.ok ? { ok: true, acao: 'ir', fim: r.fim } : r }
  L.pergunta = false; return { ok: true, acao: 'ficar', id: o.id };
}
// Ideia livre do grupo para o mestre: guardada na mesa até existir o canal com o mestre.
function lvIdeia(L, cenaId, texto) {
  const t = typeof texto === 'string' ? texto.trim().slice(0, 300) : ''; if (!t || !lvId(cenaId)) return { ok: false };
  L.ideias.push({ cena: cenaId, texto: t }); while (L.ideias.length > LV_IDEIAS) L.ideias.shift(); return { ok: true };
}
// Vê qual cena do livro mostra qual imagem do arquivo: "cena-05" -> cena 5 do arquivo da campanha.
const lvImagemN = cena => { const m = /(\d+)$/.exec(cena.imagem || ''); return m ? +m[1] : 0 };
// Nome do herói no roteiro (sem acento, minúsculo) para achar o jogador da mesa.
const lvHeroiId = nome => String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// ───────── Mesa: o livro falando com os jogadores ─────────
// Tudo aqui é lógica pura sobre a lista de jogadores da mesa (nome, hp, mp, attrs). A tela fica em livro-mesa.js.
const lvmIndice = (players, heroi) => players.findIndex(p => lvHeroiId(p.name) === heroi);
// Quem pode agir (de pé) e a Mana de cada um, no formato que lvAcoes e lvResolver pedem.
function lvmCtx(players) {
  const herois = [], pm = {};
  for (const p of players) { const id = lvHeroiId(p.name); pm[id] = p.mp; if (p.hp > 0) herois.push(id) }
  return { herois, pm };
}
// Aplica no grupo o que o livro mandou (vida, descanso). Devolve as linhas do histórico e as tabelas que a tela deve rolar.
function lvmEventos(players, ev, maxOf) {
  const linhas = [];
  for (const e of ev.pv) {
    const i = lvmIndice(players, e.heroi); if (i < 0) continue;
    const p = players[i], antes = p.hp; p.hp = Math.max(0, Math.min(maxOf(p), p.hp + e.delta));
    const d = p.hp - antes; if (d) linhas.push(`${p.name} ${d < 0 ? 'perdeu ' + -d : 'ganhou ' + d} de Vida`);
  }
  if (ev.descanso) for (const p of players) if (p.hp > 0) {
    const m = maxOf(p), h = Math.floor(m / 2), v = Math.min(m, p.hp + h) - p.hp, n = Math.min(m, p.mp + h) - p.mp;
    p.hp += v; p.mp += n; linhas.push(`${p.name} descansou (+${v} Vida, +${n} Mana)`);
  }
  return { linhas, tabelas: ev.tabelas.slice() };
}
// Gasta a Mana do truque. false = não tinha.
function lvmPm(players, heroi, custo) {
  const i = lvmIndice(players, heroi); if (i < 0 || players[i].mp < custo) return false;
  players[i].mp -= custo; return true;
}
// Barras no corpo: cada herói que aparece na imagem tem o seu ponto (os pés). Quem não aparece (sem ponto) fica em `fora`, num cantinho da cena.
// Nenhum ponto na cena = a fita da borda.
function lvmLayout(ancoras, players) {
  const pos = [], fora = [];
  for (let i = 0; i < players.length; i++) {
    const a = ancoras && ancoras[lvHeroiId(players[i].name)];
    if (a) pos.push({ i, x: a.x, y: a.y }); else fora.push(i);
  }
  return pos.length ? { modo: 'corpo', pos, fora } : { modo: 'fita', pos: [], fora: [] };
}
// Livros da campanha (uma sessão por livro): o "livro" do arquivo é a sessão 1 e "livros" são as outras. Cada um tem a chave dele no navegador
// (a sessão 1 mantém a chave antiga) e, se tiver, a narração selada. Recebe o arquivo já validado.
function lvmLivros(pack) {
  if (!pack || typeof pack !== 'object') return [];
  const out = [], item = (n, l, sufixo) => ({ n, selado: l.selado, vozSel: l.voz ? l.voz.selado : null, chL: 'livro:' + pack.id + sufixo, chV: 'voz:' + pack.id + sufixo });
  if (pack.livro) out.push(item(1, pack.livro, ''));
  for (const l of Array.isArray(pack.livros) ? pack.livros : []) out.push(item(l.sessao, l, ':' + l.sessao));
  return out;
}
// ───────── Celular ─────────
// O que o celular de cada herói vê do livro: os momentos que faltam e as ações da cena (só o rótulo, nunca o texto nem os efeitos).
// ids: ids dos heróis na ordem da mesa; ctx igual ao de lvAcoes ({ herois, pm }). h = índice do herói dono, -1 = qualquer um.
function lvfPublico(cena, L, ids, ctx = {}) {   // (lvAcoes ja traz o ataque como escolha quando a luta ainda depende de lutar)
  const mom = [];
  for (const m of cena.momentos || []) {
    const h = ids.indexOf(m.heroi); if (h < 0 || (L.mom[cena.id] || {})[m.heroi]) continue;
    mom.push({ h, heroi: m.heroi, pergunta: m.pergunta, opcoes: m.opcoes.map(o => ({ id: o.id, rotulo: o.rotulo })) });
  }
  const feitos = L.feitos[cena.id] || [], acoes = [];
  for (const a of lvAcoes(cena, L, ctx)) {
    const h = a.heroi ? ids.indexOf(a.heroi) : -1; if (a.heroi && h < 0) continue;
    acoes.push({ id: a.id, rotulo: a.rotulo, h, pm: a.custo_pm || 0, teste: !!a.teste, ok: a.disponivel, motivo: a.motivo, feito: feitos.includes(a.id) });
  }
  return { mom, acoes };
}
// Confere um pedido que veio do celular do herói h e devolve só o que a mesa pode aplicar. Nada de confiar no que veio.
function lvfFone(cena, ids, h, a, L) {
  const no = { ok: false };
  if (!Number.isInteger(h) || h < 0 || h >= ids.length || !a || typeof a !== 'object') return no;
  const heroi = ids[h];
  switch (a.k) {
    case 'momento': {
      const m = (cena.momentos || []).find(x => x.heroi === heroi), o = m && m.opcoes.find(x => x.id === a.o);
      return o ? { ok: true, k: 'momento', heroi, opcao: o.id } : no;
    }
    case 'acao': {
      const x = cena.acoes.find(y => y.id === a.a && lvListavel(y, cena, L || { marcas: [] }));
      return x && (!x.heroi || x.heroi === heroi) ? { ok: true, k: 'acao', acao: x.id, heroi } : no;
    }
    case 'atacar': return { ok: true, k: 'atacar', heroi };
    case 'inimigo': return { ok: true, k: 'inimigo', heroi };
    case 'truque': {
      const x = cena.acoes.find(y => y.id === a.a && y.tipo !== 'ataque' && y.efeito);
      return x && x.heroi === heroi ? { ok: true, k: 'truque', acao: x.id, heroi } : no;
    }
    case 'dado': return { ok: true, k: 'dado', v: String(a.v == null ? '' : a.v).trim().slice(0, 12) };
    case 'extra': return { ok: true, k: 'extra' };
    case 'cancelar': return { ok: true, k: 'cancelar' };
    default: return no;
  }
}
// Inimigo do livro no formato do combate da mesa (m = multiplicador da campanha). O desvio vem do roteiro.
function lvmInimigo(ini, m = 1) {
  return ini ? { on: true, preset: 'custom', name: ini.nome, def: ini.defesa * m, max: ini.vida * m, hp: ini.vida * m, dmg: ini.dano * m, mpMax: 0, mp: 0, desvio: ini.desvio } : null;
}

// ───────── Combate no pergaminho ─────────
// O jogador rola (na tela ou o número do dado dele); estas funções só dizem o que o resultado vale.
// Arma do herói: a da ficha (F ou PdF); sem ficha, o maior entre Força e Poder de Fogo (empate fica com Força).
function lvmArma(p) {
  const a = p && p.ficha && p.ficha.ataque_basico && p.ficha.ataque_basico.atributo;
  if (a === 'F' || a === 'PdF') return a;
  const at = (p && p.attrs) || {}; return (at.PdF || 0) > (at.F || 0) ? 'PdF' : 'F';
}
// Dano de um ataque: acertou (total >= Defesa) = atributo + 2 (dobrado na campanha em dobro) + bônus de truque; errou = 0.
const lvmDano = ({ total, def, attr, mult = 1, bonus = 0 }) => total >= def ? attr + 2 * mult + bonus : 0;
// Esquiva do herói contra o inimigo: total >= desvio escapa; senão leva o dano do inimigo menos a Armadura, no mínimo 1 (dobrado na campanha em dobro).
function lvmEsquiva({ total, desvio, dmg, armadura, mult = 1 }) {
  if (total >= desvio * mult) return { esquivou: true, dano: 0 };
  return { esquivou: false, dano: Math.max(mult, dmg - armadura * mult) };
}
const lvmBonusDano = (L, heroi) => (L.bonus && L.bonus[heroi]) || 0;
// O que o grupo pode fazer no combate: o ataque básico (de quem estiver escolhido) e os truques de combate da cena.
function lvmCombateAcoes(cena, L, players) {
  const ataque = cena.acoes.find(a => a.tipo === 'ataque');
  const out = [{ id: ataque ? ataque.id : 'atacar', rotulo: (ataque && ataque.rotulo) || 'Atacar', basico: true, heroi: null, custo_pm: 0, efeito: null, disponivel: true, motivo: '' }];
  for (const a of cena.acoes) {
    if (a.tipo === 'ataque' || !a.efeito) continue;
    const i = a.heroi ? lvmIndice(players, a.heroi) : -1;
    let motivo = '';
    if (i < 0 || players[i].hp <= 0) motivo = 'herói ausente';
    else if (a.efeito.uma_vez_por_combate && L.uma[`${cena.id}/${a.id}/combate`]) motivo = 'já usou neste combate';
    else if (players[i].mp < a.custo_pm) motivo = 'sem Mana';
    out.push({ id: a.id, rotulo: a.rotulo, basico: false, heroi: a.heroi, truque: a.truque, custo_pm: a.custo_pm, efeito: a.efeito, disponivel: !motivo, motivo });
  }
  return out;
}
// Usa o truque de combate (a Mana quem gasta é a tela). Devolve o que vem a seguir: bônus de dano já guardado,
// ataque que o jogador vai rolar (atributo null = a arma do herói), ou tabela a rolar.
function lvmTruqueUsar(L, cenaId, acao) {
  const e = acao.efeito, heroi = acao.heroi; if (!e || !heroi) return null;
  if (e.uma_vez_por_combate) L.uma[`${cenaId}/${acao.id}/combate`] = true;
  if (e.bonus_dano) { L.bonus = L.bonus || {}; L.bonus[heroi] = e.bonus_dano; return { tipo: 'bonus', heroi, bonus: e.bonus_dano } }
  if (e.ataque_pdf || e.ataque_em_todos) return { tipo: 'ataque', heroi, atributo: e.ataque_pdf ? 'PdF' : null, todos: e.ataque_em_todos };
  if (e.tabela) return { tipo: 'tabela', heroi, tabela: e.tabela };
  return null;
}
