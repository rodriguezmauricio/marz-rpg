// MarzRPG · Livro-jogo na mesa. O roteiro da sessão (selado dentro do arquivo da campanha) vira tela:
// texto da cena sobre a imagem, "Escolhas" em pergaminho (Fazer / Conversar / Olhar), heróis como barras de luz
// no corpo de cada personagem, e uma caixa de dado: a mesa rola ou o jogador digita o número do dado dele.
// A lógica é pura e testada em livro.js (lv*, lvm*); aqui só tem tela. Testes: tests/livro-mesa.test.js e tests/livro.smoke.js.
(function () {
  if (typeof lvValido !== 'function' || !window.marzPacote) return;
  const $ = id => document.getElementById(id);
  const app = $('app'), PKG = window.marzPacote;
  let LV = null;                 // { rot, L } do livro aberto
  let quem = '';                 // herói que faz a ação (id do roteiro)
  let aberto = false;            // pergaminho de escolhas aberto
  let fatosAberto = false;       // lista de fatos aberta (so o que ja e verdade)
  let aba = 'fazer';
  let pedido = null;             // teste esperando o dado: { a, heroi, att, dif, extra, n, ajuda } ou { tabela, heroi }
  let resultado = null;          // último resultado mostrado: { nivel, calc, texto, linhas, falas }
  let ficha = -1;                // herói com a ficha pequena aberta
  let troca = false;             // pergaminho no lado de lá (para não cobrir quem está do lado dele)
  let msgDado = '', foeLivro = '', timerSaida = 0, fimDaSessao = false;
  let ideiaAberta = false;       // caixa da "outra ideia" aberta na pergunta antes de sair
  let perguntaRecusada = '';     // cena em que o grupo escolheu ficar: a saída aberta não pergunta de novo sozinha
  let msgIdeia = '';
  const inicios = new Map();     // quando cada texto apareceu pela primeira vez (a revelação lenta continua de onde estava a cada redesenho)
  // Narração: clipes de voz do livro (selados no arquivo, guardados no navegador depois da palavra). Cada texto mostrado toca o clipe dele.
  let linhaCombate = '';         // o que o ataque do jogador fez, para entrar junto da vitória se o golpe derrubar o inimigo
  let voz = null, vozPack = '', vozAntes = [], vozGen = 0, vozTocando = false;
  let vozLigada = (() => { try { return localStorage.getItem('marzrpg.voz') !== '0' } catch (e) { return true } })();
  const vozUrls = new Map(), vozAudio = new Audio();
  const NIVEL = { brilhante: 'Brilhante', sucesso: 'Sucesso', falha: 'Falha', falha_feia: 'Falha feia, mas a história segue' };
  const ATT = { F: 'Força', H: 'Habilidade', R: 'Resistência', A: 'Armadura', PdF: 'Poder de Fogo' };
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e };
  const btn = (txt, fn, cls) => { const b = mk('button', cls || '', txt); b.type = 'button'; b.onclick = fn; return b };
  const pkAtual = () => PKG.current();
  const idDe = i => lvHeroiId(state.players[i].name);
  const nomeDe = id => { const i = lvmIndice(state.players, id); return i >= 0 ? state.players[i].name : id };
  const cor = id => HERO_COLORS[Math.max(0, lvmIndice(state.players, id))] || '#e2bd6a';
  const cenaAtual = () => lvCena(LV.rot, LV.L.cena);
  const ctxAgir = () => ({ ...lvmCtx(state.players), heroi: quem });
  const ctxSaida = () => ({ herois: state.players.map((p, i) => idDe(i)), heroi: quem });
  // O roteiro guardado no navegador já passou por lvValido ao abrir; aqui só confere o formato do que foi guardado.
  const rotGuardado = r => r && typeof r === 'object' && typeof r.id === 'string' && Array.isArray(r.cenas) && r.cenas.length && r.fim && r.tabelas ? r : null;
  const guardar = () => { state.livro = LV.L; save() };
  // ── Narração ──
  const vozUrl = i => {
    if (!vozUrls.has(i)) { const bin = atob(voz.clipes[i]), u8 = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k); vozUrls.set(i, URL.createObjectURL(new Blob([u8], { type: 'audio/mpeg' }))) }
    return vozUrls.get(i);
  };
  function pararVoz() { vozGen++; vozTocando = false; try { vozAudio.pause() } catch (e) {} }
  function falarVoz(textos) {
    pararVoz(); if (!voz || !vozLigada || typeof vzIndices !== 'function') return;
    const fila = vzIndices(voz, textos), g = vozGen; if (!fila.length) return;
    let k = 0; vozTocando = true;
    const prox = () => {
      if (g !== vozGen) return;
      if (k >= fila.length) { vozTocando = false; return }
      vozAudio.src = vozUrl(fila[k++]); vozAudio.onended = prox; vozAudio.onerror = prox;
      const p = vozAudio.play(); if (p && p.catch) p.catch(() => { if (g === vozGen) vozTocando = false });   // o navegador pode recusar sem toque; sem drama
    };
    prox();
  }
  const textosDoResultado = r => r.falas ? r.falas.map(f => f.texto) : r.texto ? [r.texto] : [];
  const partesDaCena = () => vzPartesCena(cenaAtual(), LV.L, ctxSaida());
  // O que está na tela agora e deve ser narrado: a batida de viagem, a pergunta antes de sair ou a cena.
  const falasDaTela = () => { const c = cenaAtual(), e = lvEtapa(c, LV.L); return e ? [e.texto] : LV.L.pergunta && c.sair ? [c.sair.pergunta] : [...partesDaCena(), ...(c.quebra_cabeca && c.quebra_cabeca.em_jogo ? [c.quebra_cabeca.em_jogo] : [])] };
  // A mesa espera: viagem em andamento, pergunta aberta ou coisa marcada esperando a reação do grupo.
  const travado = () => !!(LV && (LV.L.etapa || LV.L.pergunta || lvImportante(LV.rot, LV.L)));
  // Livros da campanha: a sessão 1 ("livro") e as outras ("livros"), cada uma com a sua palavra e a sua chave no navegador.
  const livrosDoPack = pk => pk ? lvmLivros(pk.pack) : [];
  async function carregarVoz(b) {
    if (!b || !b.vozSel) { voz = null; vozPack = ''; return }
    if (vozPack === b.chV && voz) return;
    let v = null; try { v = vzValido(await PKG.dbGet(b.chV)) } catch (e) {}
    voz = v; vozPack = v ? b.chV : '';
  }
  const esperaRolagem = () => new Promise(ok => { let t = 0; const f = () => (typeof rolling !== 'undefined' && rolling && t++ < 70) ? setTimeout(f, 120) : ok(); setTimeout(f, 200) });

  // ── Abrir, continuar, fechar ──
  function iniciar(rot, L, b) {
    if (vozPack !== (b ? b.chV : '')) { voz = null; vozPack = '' }   // a narração é de uma sessão só
    LV = { rot, L, b }; quem = idDe(Math.min(state.active, state.players.length - 1)); aberto = !!L.pergunta; aba = 'fazer'; pedido = null; resultado = null; ficha = -1; fimDaSessao = L.fim; ideiaAberta = false; perguntaRecusada = ''; msgIdeia = ''; inicios.clear
    app.classList.add('lvOn'); entrarCena(); guardar(); render();
    if (!voz) carregarVoz(b).then(() => { if (voz && LV && LV.L === L) { falarVoz(fimDaSessao ? [] : falasDaTela()); render() } });
  }
  function pausar() {
    if (!LV) return; clearTimeout(timerSaida); pararVoz();
    state.livro = { ...LV.L, pausado: true }; save(); LV = null; app.classList.remove('lvOn'); render();
  }
  async function abrirDoArquivo(rot, novo, b) {
    if (state.players.length < 3) { notice('O livro-jogo é para 3 ou mais jogadores.'); return }
    const salvo = state.livro && !novo ? lvLimpo(state.livro, rot) : lvNovo(rot);
    iniciar(rot, salvo, b);
  }
  async function retomar() {
    await PKG.ready; const pk = pkAtual(), bs = livrosDoPack(pk);
    if (!bs.length || !state.livro || state.livro.pausado || state.players.length < 3) return;
    for (const b of bs) {
      let rot = null; try { rot = rotGuardado(await PKG.dbGet(b.chL)) } catch (e) {}
      if (rot && rot.id === state.livro.id) { iniciar(rot, lvLimpo(state.livro, rot), b); return }
    }
  }
  const campoPalavra = () => { const i = mk('input'); i.type = 'text'; i.autocomplete = 'off'; i.autocapitalize = 'off'; i.spellcheck = false; i.placeholder = 'Palavra da sessão'; i.setAttribute('aria-label', 'Palavra da sessão'); return i };
  async function dialogo() {
    const pk = pkAtual(), bs = livrosDoPack(pk); if (!bs.length) { notice('Esta campanha não tem livro-jogo.'); return }
    const itens = [];
    for (const b of bs) {
      let rot = null, vozOk = !b.vozSel; try { rot = rotGuardado(await PKG.dbGet(b.chL)) } catch (e) {}
      if (b.vozSel) { try { vozOk = !!vzValido(await PKG.dbGet(b.chV)) } catch (e) {} }
      itens.push({ b, rot, vozOk });
    }
    const box = mk('div', 'pkBox'), fechar = () => $('modal').close(), varias = bs.length > 1;
    box.append(mk('h3', '', 'Livro da sessão'));
    const abertos = itens.filter(x => x.rot), fechados = itens.filter(x => !x.rot);
    for (const { b, rot, vozOk } of abertos) {
      const sec = mk('div', 'lvlivro'), noAr = !!(LV && LV.rot.id === rot.id), andou = !!(state.livro && state.livro.id === rot.id);
      if (varias) sec.append(mk('h4', '', 'Sessão ' + b.n));
      sec.append(mk('p', '', noAr ? 'O livro está aberto na mesa.' : andou ? 'O livro guardou onde vocês pararam.' : 'O livro está pronto.'));
      const row = mk('div', 'btns');
      if (noAr) row.append(btn('Pausar o livro', () => { fechar(); pausar() }, 'pkGo'));
      else row.append(btn(andou ? 'Continuar' : 'Começar', () => { fechar(); if (LV) pausar(); abrirDoArquivo(rot, false, b) }, 'pkGo'));
      if (andou || noAr) row.append(btn('Recomeçar do início', () => { fechar(); if (LV) pausar(); state.livro = null; abrirDoArquivo(rot, true, b) }));
      sec.append(row);
      if (!vozOk) {   // o livro já abriu neste aparelho, a narração ainda não
        sec.append(mk('p', '', 'A narração ainda não está neste aparelho. Digite a palavra da sessão para ligar.'));
        const i2 = campoPalavra(), m2 = mk('p', 'pkMsg'); m2.setAttribute('role', 'status');
        const g2 = btn('Ligar a narração', async () => {
          if (!revealWordOk(i2.value)) { m2.textContent = 'Escreva a palavra.'; return }
          g2.disabled = true; m2.textContent = 'Abrindo…';
          const v = await openVoz(b.vozSel, i2.value); g2.disabled = false;
          if (!v) { m2.textContent = 'Palavra errada.'; i2.select(); return }
          try { await PKG.dbPut(b.chV, v) } catch (e) { notice('O navegador não deixou guardar a narração; ela fecha ao recarregar.') }
          if (LV && LV.rot.id === rot.id) { voz = v; vozPack = b.chV }
          fechar(); notice('Narração ligada.'); if (LV && voz) { falarVoz(falasDaTela()); render() }
        }, 'pkGo');
        i2.onkeydown = e => { if (e.key === 'Enter') g2.click() };
        const r2 = mk('div', 'btns'); r2.append(g2); sec.append(i2, m2, r2);
      }
      box.append(sec);
    }
    if (fechados.length) {
      box.append(mk('p', '', abertos.length ? 'Outra sessão? Digite a palavra dela.' : 'O mestre diz a palavra da sessão para abrir o livro.'));
      const inp = campoPalavra(), msg = mk('p', 'pkMsg'); msg.setAttribute('role', 'status');
      const go = btn('Abrir', async () => {
        if (!revealWordOk(inp.value)) { msg.textContent = 'Escreva a palavra.'; return }
        go.disabled = true; msg.textContent = 'Abrindo…';
        let aberta = null, qual = null;
        for (const x of fechados) { aberta = await openLivro(x.b.selado, inp.value); if (aberta) { qual = x.b; break } }   // cada sessão tem a sua palavra: vale a que abrir
        go.disabled = false;
        if (!aberta) { msg.textContent = 'Palavra errada.'; inp.select(); return }
        try { await PKG.dbPut(qual.chL, aberta) } catch (e) { notice('O navegador não deixou guardar o livro; ele fecha ao recarregar.') }
        if (LV) pausar();
        if (qual.vozSel) {   // a narração abre com a mesma palavra; se falhar, o livro abre sem voz
          const v = await openVoz(qual.vozSel, inp.value);
          if (v) { try { await PKG.dbPut(qual.chV, v) } catch (e) { notice('O navegador não deixou guardar a narração; ela fecha ao recarregar.') } voz = v; vozPack = qual.chV }
        }
        fechar(); abrirDoArquivo(aberta, false, qual);
      }, 'pkGo');
      inp.onkeydown = e => { if (e.key === 'Enter') go.click() };
      const row = mk('div', 'btns'); row.append(go);
      box.append(inp, msg, row); setTimeout(() => inp.focus(), 50);
    }
    modal(box);
  }

  // ── Cena: imagem, inimigo ──
  function entrarCena() {
    const cena = cenaAtual(), n = lvImagemN(cena), pk = pkAtual();
    clearTimeout(timerSaida); fimDaSessao = LV.L.fim; perguntaRecusada = ''; ideiaAberta = false; msgIdeia = '';
    { const antes = vozAntes; vozAntes = []; falarVoz([...antes, ...(fimDaSessao ? [] : falasDaTela())]) }
    const trocarImagem = () => { if (n && pk && pk.pack.cenas.some(c => c.n === n) && state.scene !== n) setScene(n) };
    const palavras = n && pk && sceneView(pk.pack, pk.revealed, n).locked ? (LV.rot.liberar || []).filter(e => e.n === n) : [];
    if (palavras.length) PKG.liberar(palavras).then(() => { if (LV && lvImagemN(cenaAtual()) === n) { trocarImagem(); render() } });   // cena selada que o livro abre sozinho
    else trocarImagem();
    ligarInimigo(true);
    save();
  }
  // Abre (ou fecha) o inimigo do livro. Com so_se_marca a luta só abre quando o grupo tem a marca, mesmo no meio da cena.
  function ligarInimigo(entrando) {
    const cena = cenaAtual(), ini = lvInimigoAtivo(cena, LV.L), e = state.enemy;
    if (ini && !LV.L.combateFim) {
      if (!entrando && foeLivro && e.on && e.name === ini.nome) return;   // já está aberta
      Object.assign(e, lvmInimigo(ini, RM())); foeLivro = e.name; pending = null; renderEnemy();
      aba = 'combate'; aberto = true; notice('Combate: ' + e.name + '.');
    } else if (foeLivro && e.on && e.name === foeLivro) { e.on = false; pending = null; foeLivro = ''; renderEnemy() }
    if (aba === 'combate' && !emCombate()) aba = 'fazer';
  }
  function ancorasDaCena() {
    const pk = pkAtual(), n = lvImagemN(cenaAtual()) || state.scene;
    return pk ? sceneView(pk.pack, pk.revealed, n).ancoras || {} : {};
  }
  function vitoria() {
    const cena = cenaAtual(), ini = lvInimigoAtivo(cena, LV.L); if (!ini || LV.L.combateFim) return;
    const e = state.enemy; if (!(e.on && e.name === ini.nome && e.hp <= 0)) return;
    LV.L.combateFim = true;
    const r = lvVitoria(LV.rot, LV.L, cena.id);
    const meu = linhaCombate; linhaCombate = '';
    if (r.ok) mostrar({ texto: r.texto, linhas: [...(meu ? [meu] : []), ...aplicar(r.eventos)] });
    if (aba === 'combate') aba = 'fazer';
    guardar(); render(); agendarSaida();
  }
  // Luta do livro em andamento: inimigo do livro de pé e a cena ainda sem o combate encerrado.
  const emCombate = () => !!(LV && foeLivro && state.enemy.on && state.enemy.name === foeLivro && state.enemy.hp > 0 && !LV.L.combateFim);

  // ── Efeitos e resultados ──
  function aplicar(ev) {
    const r = lvmEventos(state.players, ev, maxOf), linhas = r.linhas.slice();
    for (const i of ev.itens) linhas.push(`${nomeDe(i.heroi)} recebeu: ${i.item}`);
    for (const i of ev.itensGastos) linhas.push(`${nomeDe(i.heroi)} usou: ${i.item}`);
    if (ev.fimCombate) { const e = state.enemy; if (foeLivro && e.on && e.name === foeLivro) { e.on = false; foeLivro = ''; renderEnemy() } }
    for (const t of r.tabelas) { if (!pedido) pedido = { tabela: t, heroi: quem, rotulo: 'Role um dado: ' + t.replace(/_/g, ' ') } }
    if (ev.marcas.length) ligarInimigo(false);   // uma marca nova pode ter aberto a luta (escolheram lutar)
    renderSheets(); return linhas;
  }
  function mostrar(r) { resultado = r; aberto = aberto || r.abrir === true; if (typeof vzIndices === 'function' && vzIndices(voz, textosDoResultado(r)).length) falarVoz(textosDoResultado(r)) }
  function checarQuem() {
    const i = lvmIndice(state.players, quem);
    if (i < 0 || state.players[i].hp <= 0) { const v = state.players.findIndex(p => p.hp > 0); quem = v >= 0 ? idDe(v) : quem }
  }

  // ── Ações ──
  function escolherAcao(a) {
    checarQuem();
    const r = lvResolver(LV.rot, LV.L, LV.L.cena, a.id, ctxAgir());
    if (!r.ok) { mostrar({ texto: r.erro, linhas: [] }); render(); return }
    if (r.pedeDado) { pedido = { a: lvCena(LV.rot, LV.L.cena).acoes.find(x => x.id === a.id), heroi: r.pedeDado.heroi, att: r.pedeDado.atributo, dif: r.pedeDado.dif, extra: r.pedeDado.extra, n: 1, ajuda: false }; msgDado = ''; resultado = null; render(); return }
    terminarAcao(r, null);
  }
  function terminarAcao(r, calc) {
    if (r.custoPm) lvmPm(state.players, r.heroi, r.custoPm);
    const linhas = aplicar(r.eventos);
    mostrar({ nivel: r.nivel, calc, texto: r.iniciaLuta ? 'A luta começa.' : r.texto, linhas });
    guardar(); renderSheets(); render(); agendarSaida();
  }
  async function rolar(digitado) {
    if (!pedido || (typeof rolling !== 'undefined' && rolling)) return;
    const pd = pedido;
    if (pd.tabela) return rolarTabela(digitado);
    if (pd.combate) return rolarCombate(digitado);
    const i = lvmIndice(state.players, pd.heroi), p = state.players[i], custo = pd.a.custo_pm + (pd.n - 1);
    if (p.mp < custo) { msgDado = 'Sem Mana para isso.'; render(); return }
    let faces = null;
    if (digitado && digitado.trim()) { faces = lvFaces(digitado, pd.n); if (!faces || faces.length !== pd.n) { msgDado = `Digite ${pd.n === 1 ? 'o número do dado' : pd.n + ' números'}, de 1 a 6.`; render(); return } }
    p.mp -= pd.n - 1;
    const dif = lvDif(pd.a.teste, LV.L, pd.ajuda);
    const r = makeRoll(state, i, pd.att, 6, pd.n, dif, pd.a.rotulo.slice(0, 70), faces);
    pedido = null; msgDado = ''; render();
    commitRoll(r); await esperaRolagem();
    const res = lvResolver(LV.rot, LV.L, LV.L.cena, pd.a.id, { ...ctxAgir(), heroi: pd.heroi, ajuda: pd.ajuda }, r.total);
    if (!res.ok) { mostrar({ texto: res.erro, linhas: [] }); render(); return }
    terminarAcao(res, `${r.faces.join(' + ')}${r.bonus ? ' + ' + r.bonus : ''} = ${r.total} contra ${dif}`);
  }
  async function rolarTabela(digitado) {
    const pd = pedido; let face;
    if (digitado && digitado.trim()) { const f = lvFaces(digitado, 1); if (!f) { msgDado = 'Digite o número do dado, de 1 a 6.'; render(); return } face = f[0] }
    else face = 1 + Math.floor(Math.random() * 6);
    const linha = lvTabela(LV.rot, pd.tabela, face);
    pedido = null; msgDado = '';
    mostrar({ calc: 'Dado: ' + face, texto: linha ? `${linha.nome}. ${linha.efeito}` : 'Nada aconteceu.', linhas: [] });
    guardar(); render();
  }
  // ── Combate: o jogador rola, o livro conta ──
  function pedirAtaque(heroi, att, custoBase, truque) {
    checarQuem(); const i = lvmIndice(state.players, heroi); if (i < 0 || state.players[i].hp <= 0) return;
    pedido = { combate: 'ataque', heroi, att, dif: state.enemy.def, n: 1, custoBase: custoBase || 0, truque: truque || null, extra: true }; msgDado = ''; resultado = null; render();
  }
  function pedirEsquiva(heroi) {
    const i = lvmIndice(state.players, heroi); if (i < 0 || state.players[i].hp <= 0) return;
    pedido = { combate: 'esquiva', heroi, att: 'H', dif: (state.enemy.desvio ?? 5) * RM(), n: 1, custoBase: 0, extra: true }; msgDado = ''; resultado = null; render();
  }
  function usarTruqueCombate(o) {
    const i = lvmIndice(state.players, o.heroi), a = cenaAtual().acoes.find(x => x.id === o.id); if (i < 0 || !a) return;
    quem = o.heroi; if (state.active !== i) setActive(i);
    const ef = a.efeito;
    if (ef.ataque_pdf || ef.ataque_em_todos) { pedirAtaque(o.heroi, ef.ataque_pdf ? 'PdF' : lvmArma(state.players[i]), a.custo_pm, a); return }
    if (!lvmPm(state.players, o.heroi, a.custo_pm)) { mostrar({ texto: 'Sem Mana para isso.', linhas: [] }); render(); return }
    const r = lvmTruqueUsar(LV.L, LV.L.cena, a), nome = state.players[i].name;
    if (r && r.tipo === 'bonus') mostrar({ texto: `${nome} usou ${a.truque || a.rotulo}: +${r.bonus} de dano até o fim da cena.`, linhas: [] });
    else if (r && r.tipo === 'tabela') { pedido = { tabela: r.tabela, heroi: o.heroi, rotulo: 'Role um dado: ' + r.tabela.replace(/_/g, ' ') }; resultado = null }
    renderSheets(); guardar(); render();
  }
  async function rolarCombate(digitado) {
    const pd = pedido, i = lvmIndice(state.players, pd.heroi), p = state.players[i], e = state.enemy;
    const custo = pd.custoBase + (pd.n - 1);
    if (!emCombate() || p.hp <= 0) { pedido = null; render(); return }
    if (p.mp < custo) { msgDado = 'Sem Mana para isso.'; render(); return }
    let faces = null;
    if (digitado && digitado.trim()) { faces = lvFaces(digitado, pd.n); if (!faces || faces.length !== pd.n) { msgDado = `Digite ${pd.n === 1 ? 'o número do dado' : pd.n + ' números'}, de 1 a 6.`; render(); return } }
    p.mp -= custo; if (pd.truque) lvmTruqueUsar(LV.L, LV.L.cena, pd.truque);
    const r = makeRoll(state, i, pd.att, 6, pd.n, pd.dif, '', faces), calc = `${r.faces.join(' + ')}${r.bonus ? ' + ' + r.bonus : ''} = ${r.total} contra ${pd.dif}`;
    pedido = null; msgDado = ''; render();
    if (pd.combate === 'esquiva') {
      const x = lvmEsquiva({ total: r.total, desvio: e.desvio ?? 5, dmg: e.dmg, armadura: p.attrs.A, mult: RM() });
      if (!x.esquivou) p.hp = Math.max(0, p.hp - x.dano);
      r.note = x.esquivou ? `esquivou de ${e.name}` : `levou ${x.dano} de dano de ${e.name}`;
      commitRoll(r); await esperaRolagem();
      mostrar({ nivel: x.esquivou ? 'sucesso' : 'falha', calc, texto: x.esquivou ? `${p.name} esquivou de ${e.name}.` : `${p.name} levou ${x.dano} de dano de ${e.name}.`, linhas: p.hp <= 0 && !x.esquivou ? [`${p.name} desmaiou!`] : [] });
      renderSheets(); guardar(); render(); return;
    }
    commitRoll(r); await esperaRolagem();
    const dano = lvmDano({ total: r.total, def: e.def, attr: p.attrs[pd.att], mult: RM(), bonus: lvmBonusDano(LV.L, pd.heroi) });
    if (dano > 0) {
      linhaCombate = `${p.name} causou ${dano} de dano em ${e.name}.`;
      pending = { amount: dano, player: i, attr: pd.att }; applyDamage();   // a mesma conta e o mesmo histórico do combate de sempre
      if (LV && !LV.L.combateFim) { linhaCombate = ''; mostrar({ nivel: 'sucesso', calc, texto: `${p.name} acertou: ${dano} de dano em ${e.name}.`, linhas: [] }) }
    } else mostrar({ nivel: 'falha', calc, texto: `${p.name} errou ${e.name}.`, linhas: [] });
    renderSheets(); guardar(); render();
  }
  function tocar(t) { checarQuem(); const r = lvTocar(LV.rot, LV.L, LV.L.cena, t.id, { heroi: quem }); if (!r.ok) return; mostrar({ texto: r.texto, linhas: aplicar(r.eventos) }); guardar(); render(); agendarSaida() }
  function falar(s) {
    const r = lvFalar(LV.rot, LV.L, LV.L.cena, s.id, ctxAgir()); if (!r.ok) { mostrar({ texto: r.erro, linhas: [] }); render(); return }
    mostrar({ falas: r.falas, linhas: aplicar(r.eventos) }); guardar(); render(); agendarSaida();
  }
  function momento(heroi, op) {
    const r = lvEscolher(LV.rot, LV.L, LV.L.cena, heroi, op.id); if (!r.ok) return;
    mostrar({ texto: r.texto, linhas: aplicar(r.eventos) }); guardar(); render(); agendarSaida();
  }
  // ── Sair da cena ──
  // Cena com "antes_de_sair": a saída (aberta sozinha ou pelo botão Seguir) primeiro faz a pergunta; só a opção que segue muda de lugar.
  function agendarSaida() {
    clearTimeout(timerSaida); const cena = cenaAtual(), s = lvSaida(cena, LV.L, ctxSaida());
    if (s.automatica && s.para) {
      const tentar = () => {
        if (!LV || LV.L.cena !== cena.id || pedido || travado()) return;
        if (cena.sair && perguntaRecusada === cena.id) return;
        if (vozTocando) { timerSaida = setTimeout(tentar, 500); return }
        seguir();
      };
      timerSaida = setTimeout(tentar, 2600);
    }
  }
  function perguntar(cena, s) {
    if (!lvAbrirPergunta(LV.rot, LV.L).ok) return;
    const marca = 'saida_' + cena.id, falas = [];
    if (s.texto && !lvTemMarca(LV.L, marca)) { LV.L.marcas.push(marca); mostrar({ texto: s.texto, linhas: [] }); falas.push(s.texto) }
    falas.push(cena.sair.pergunta); aberto = true; ideiaAberta = false; msgIdeia = ''; pedido = null; ficha = -1; falarVoz(falas); guardar(); render();
  }
  const ABA_DA_OPCAO = id => /olhar|tocar|exam/.test(id) ? 'olhar' : /pip|pergunt|falar|conversa|assunt/.test(id) ? 'conversar' : 'fazer';
  function escolherSaida(o) {
    const r = lvSairEscolher(LV.rot, LV.L, o.id); if (!r.ok) return;
    if (r.acao === 'ideia') { ideiaAberta = true; msgIdeia = ''; render(); return }
    ideiaAberta = false; msgIdeia = ''; resultado = null; pedido = null; ficha = -1;
    if (r.acao === 'ficar') { perguntaRecusada = LV.L.cena; aba = ABA_DA_OPCAO(o.id); aberto = true; pararVoz(); guardar(); render(); return }
    perguntaRecusada = ''; aberto = false; fatosAberto = false;
    if (r.fim) { fimDaSessao = true; foeLivro && (state.enemy.on = false); renderEnemy(); pararVoz() } else entrarCena();
    guardar(); render(); agendarSaida();
  }
  function anotarIdeia(texto) {
    if (!lvIdeia(LV.L, LV.L.cena, texto).ok) { msgIdeia = 'Escreva a ideia.'; render(); return }
    ideiaAberta = false; msgIdeia = 'Anotado para o mestre.'; guardar(); render();
  }
  function seguir() {
    clearTimeout(timerSaida); const cena = cenaAtual(), s = lvSaida(cena, LV.L, ctxSaida()); if (!s.para && !cena.sair) return;
    if (cena.sair) { perguntar(cena, s); return }
    const r = lvIr(LV.rot, LV.L, s.para); if (!r.ok) return;
    resultado = s.texto ? { texto: s.texto, linhas: [] } : null; pedido = null; ficha = -1; vozAntes = s.texto ? [s.texto] : [];
    if (r.fim) { fimDaSessao = true; foeLivro && (state.enemy.on = false); renderEnemy(); const a = vozAntes; vozAntes = []; falarVoz(a) } else entrarCena();
    guardar(); render(); agendarSaida();
  }
  // Batida de viagem (partida, depois chegada, depois a cena) e a reação do grupo à coisa marcada da noite.
  function continuarViagem() {
    lvAvancar(LV.rot, LV.L); falarVoz(falasDaTela()); guardar(); render(); agendarSaida();
  }
  function reagiram() {
    const i = lvImportante(LV.rot, LV.L); if (!i || !lvReagir(LV.rot, LV.L, i.id).ok) return;
    guardar(); render(); agendarSaida();
  }

  // ── Desenho ──
  const pct = (v, m) => m ? Math.max(0, Math.min(1, v / m)) : 0;
  function barra(tipo, v, m) {
    const b = mk('div', 'lvb ' + tipo); b.style.setProperty('--f', (pct(v, m) * 100).toFixed(1) + '%');
    b.append(mk('i'), mk('b', '', String(v))); b.setAttribute('role', 'img'); b.setAttribute('aria-label', `${tipo === 'vida' ? 'Vida' : 'Mana'} ${v} de ${m}`); return b;
  }
  function fichaPequena(i, esquerda, topo, porCima) {
    const p = state.players[i], m = maxOf(p), c = mk('div', 'lvs pp'); c.style.setProperty('--pc', HERO_COLORS[i]);
    c.style.left = esquerda + 'px'; if (porCima) c.style.bottom = topo + 'px'; else c.style.top = topo + 'px';
    const cab = mk('div', 'lvs-cab'); cab.append(mk('strong', '', p.name), mk('span', '', (p.ficha && p.ficha.classe) || ''), btn('×', () => { ficha = -1; render() }, 'lvs-x'));
    cab.lastChild.setAttribute('aria-label', 'Fechar ficha');
    c.append(cab, linhaBarra('Vida', 'vida', p.hp, m), linhaBarra('Mana', 'mana', p.mp, m));
    const tr = p.ficha && p.ficha.truques || [];
    if (tr.length) {
      const ul = mk('div', 'lvs-tr');
      tr.forEach((t, n) => { const b = btn('', () => { if (useTrick(i, n)) render() }, 'lvs-t'); b.append(mk('span', '', t.nome), mk('em', '', t.pm ? String(t.pm) : '·')); b.disabled = p.hp <= 0 || p.mp < t.pm; b.title = t.efeito || ''; ul.append(b) });
      c.append(ul);
    }
    c.append(btn('Ficha completa', () => { ficha = -1; render(); openSheet(i) }, 'lvs-full'));
    return c;
  }
  function linhaBarra(nome, tipo, v, m) { const r = mk('div', 'lvs-l ' + tipo); r.append(mk('span', '', nome), mk('b', '', `${v}/${m}`)); const t = mk('div', 'lvs-bar'); t.style.setProperty('--f', (pct(v, m) * 100).toFixed(1) + '%'); t.append(mk('i')); r.append(t); return r }
  function desenharHerois() {
    let box = $('lvHerois'); if (!box) { box = mk('div'); box.id = 'lvHerois'; app.append(box) }
    box.replaceChildren(); if (!LV) { box.remove(); return }
    const lay = lvmLayout(ancorasDaCena(), state.players);
    box.className = lay.modo; app.classList.toggle('lvFita', lay.modo === 'fita');
    const sh = []; const W = 1920, H = 1080;
    const marca = (el, i, h) => {
      const p = state.players[i];
      el.classList.toggle('on', state.active === i); el.classList.toggle('down', p.hp <= 0); el.classList.toggle('low', p.hp > 0 && p.hp <= maxOf(p) * .3);
      el.style.setProperty('--pc', HERO_COLORS[i]); el.dataset.i = i; return el;
    };
    const cartao = (i, cls) => {
      const p = state.players[i], m = maxOf(p), c = mk('div', cls); marca(c, i);
      const ring = mk('div', 'lvf-ring'); if (p.png) { const im = mk('img'); im.alt = ''; im.src = p.png; ring.append(im) } else ring.append(mk('span', '', (p.name.trim()[0] || '?').toUpperCase()));
      const info = mk('div', 'lvf-i'); const nums = mk('div', 'lvf-n'); nums.append(mk('span', 'v', `${p.hp}/${m}`), mk('span', 'm', `${p.mp}/${m}`)); info.append(mk('strong', '', p.name), nums);
      const b = btn('', () => { if (state.active !== i) setActive(i); ficha = ficha === i ? -1 : i; render() }, 'lvf-b'); b.append(ring, info);
      b.setAttribute('aria-label', `${p.name}: Vida ${p.hp} de ${m}, Mana ${p.mp} de ${m}. Abrir a ficha.`); c.append(b);
      if (ficha === i) sh.push(fichaPequena(i, Math.max(20, Math.min(W - 420, cls === 'lvf' ? 560 + i * 200 : 1380)), 120, cls === 'lvf'));
      return c;
    };
    if (lay.modo === 'corpo') {
      for (const a of lay.pos) {
        const p = state.players[a.i], m = maxOf(p), h = mk('div', 'lvh'); marca(h, a.i);
        h.style.left = a.x + '%'; h.style.top = a.y + '%';
        h.append(barra('vida', p.hp, m), barra('mana', p.mp, m));
        const nome = btn('', () => { setActive(a.i) }, 'lvn'); nome.append(mk('span', '', p.name), mk('em', '', p.hp <= 0 ? 'Caído' : state.active === a.i ? 'Sua vez' : ''));
        const mais = btn('+', () => { ficha = ficha === a.i ? -1 : a.i; render() }, 'lvp'); mais.setAttribute('aria-label', 'Abrir a ficha de ' + p.name); mais.setAttribute('aria-expanded', String(ficha === a.i));
        h.append(mais, nome); box.append(h);
        if (ficha === a.i) { const xpx = a.x / 100 * W, ypx = a.y / 100 * H; sh.push(fichaPequena(a.i, xpx < W / 2 ? Math.min(W - 420, xpx + 130) : Math.max(20, xpx - 530), Math.max(110, ypx - 470), false)) }
      }
      if (lay.fora.length) {
        // Quem não aparece na imagem fica num cantinho de cima, com o mesmo cartão da fita.
        const fora = mk('div', 'lvfora'); fora.setAttribute('aria-label', 'Fora da cena');
        for (const i of lay.fora) fora.append(cartao(i, 'lvf mini'));
        box.append(fora);
      }
    } else {
      state.players.forEach((p, i) => box.append(cartao(i, 'lvf')));
    }
    sh.forEach(s => box.append(s));
  }
  // Texto da cena com as palavras de ênfase em negrito. Revelação lenta (palavra por palavra) quando "lento"; senão só a ênfase aparece devagar.
  // O relógio de cada texto fica guardado: um redesenho no meio da revelação continua de onde estava em vez de recomeçar.
  const PASSO_LENTO = 190, ENFASE_ATRASO = 1100;
  function pintarTexto(alvo, texto, enfase, lento, chave) {
    if (!inicios.has(chave)) inicios.set(chave, Date.now());
    const dec = Date.now() - inicios.get(chave); let n = 0;
    String(texto).split(/\n\n+/).forEach(par => {
      const p = mk('p');
      for (const seg of lvEnfase(par, enfase)) {
        const partes = lento ? seg.t.split(/(\s+)/) : [seg.t];
        for (const w of partes) {
          if (!w) continue;
          if (!lento && !seg.e) { p.append(document.createTextNode(w)); continue }
          if (/^\s+$/.test(w)) { p.append(document.createTextNode(w)); continue }
          const sp = mk('span', (lento ? 'lvw' : '') + (seg.e ? ' lvE' : ''), w);
          const atraso = lento ? n++ * PASSO_LENTO : ENFASE_ATRASO;
          sp.style.animationDelay = (atraso - dec) + 'ms'; p.append(sp);
        }
      }
      alvo.append(p);
    });
  }
  function desenharHistoria() {
    let h = $('lvHist'); if (!h) { h = mk('section'); h.id = 'lvHist'; app.append(h) }
    h.replaceChildren(); h.classList.remove('longo'); if (!LV) { h.remove(); return }
    const cena = cenaAtual(), idx = LV.rot.cenas.indexOf(cena) + 1, et = fimDaSessao ? null : lvEtapa(cena, LV.L), imp = fimDaSessao || et ? null : lvImportante(LV.rot, LV.L);
    const corpo = mk('div', 'lvt');
    let kick;
    if (fimDaSessao) { kick = 'Sessão ' + LV.rot.sessao; String('Fim da sessão ' + LV.rot.sessao + '.').split(/\n\n+/).forEach(t => corpo.append(mk('p', '', t))) }
    else if (et) {
      kick = et.tipo === 'partida' ? 'A caminho' : (cena.lugar || cena.titulo);
      corpo.classList.add('viagem'); pintarTexto(corpo, et.texto, [], false, `${cena.id}:${et.tipo}`);
    } else {
      kick = cena.lugar ? `${cena.lugar} · Sessão ${LV.rot.sessao}` : `Cena ${idx} · Sessão ${LV.rot.sessao}`;
      const txt = lvTexto(cena, LV.L, ctxSaida()); pintarTexto(corpo, txt, cena.enfase, !!imp, `${cena.id}:texto`);
      if (imp) corpo.classList.add('lento');
      if (String(txt).length > 430) h.classList.add('longo');
    }
    const obj = fimDaSessao ? '' : lvObjetivo(LV.rot, LV.L);   // objetivo sempre no mesmo lugar, ate o fim (regra de 31 dez)
    if (obj) h.append(mk('div', 'lvobj', 'Objetivo: ' + obj));
    h.append(mk('div', 'lvk', kick), corpo);
    if (resultado && !aberto && !et && !imp) { const r = mk('div', 'lvr'); r.append(...blocoResultado(resultado)); h.append(r) }
    if (et) h.append(btn('Continuar ▸', continuarViagem, 'lvgo lvviajar'));
    else if (imp) { h.append(btn('Reagiram ▸', reagiram, 'lvgo lvreagir')); h.append(mk('div', 'lvdica', 'Esperem o grupo reagir antes de abrir as escolhas.')) }
    else if (!fimDaSessao && LV.L.pergunta) { /* a pergunta fica aberta no pergaminho */ }
    else {
      const b = btn(aberto ? 'Fechar ◂' : 'Escolhas ▸', () => { aberto = !aberto; render() }, 'lvgo'); b.setAttribute('aria-expanded', String(aberto)); h.append(b);
      if (fimDaSessao) { b.hidden = true; h.append(btn('Pausar o livro', pausar, 'lvgo')) }
    }
    const fatos = lvFatos(LV.rot, LV.L);
    if (fatos.length && !fimDaSessao) { const fb = btn(fatosAberto ? 'Fatos ◂' : 'Fatos ▸', () => { fatosAberto = !fatosAberto; render() }, 'lvfatosb'); fb.setAttribute('aria-expanded', String(fatosAberto)); h.append(fb) }
    if (fatosAberto && fatos.length && !fimDaSessao) { const lp = mk('aside', 'lvfatos'); lp.setAttribute('aria-label', 'Fatos'); lp.append(mk('div', 'lvk', 'O que é verdade até agora')); const ul = mk('ul'); fatos.forEach(f => ul.append(mk('li', '', f))); lp.append(ul); h.append(lp) }
    if (voz) h.append(controlesVoz());
  }
  function controlesVoz() {
    const g = mk('div', 'lvvoz'), t = btn('', () => {
      vozLigada = !vozLigada; try { localStorage.setItem('marzrpg.voz', vozLigada ? '1' : '0') } catch (e) {}
      if (vozLigada) falarVoz(fimDaSessao ? [] : falasDaTela()); else pararVoz(); render();
    }, 'lvvb');
    const ns = 'http://www.w3.org/2000/svg', sv = document.createElementNS(ns, 'svg'), us = document.createElementNS(ns, 'use');
    sv.setAttribute('class', 'ic'); sv.setAttribute('aria-hidden', 'true'); us.setAttribute('href', vozLigada ? '#i-sound' : '#i-mute'); sv.append(us); t.append(sv);
    t.setAttribute('aria-pressed', String(vozLigada)); t.setAttribute('aria-label', vozLigada ? 'Narração ligada. Tocar para desligar.' : 'Narração desligada. Tocar para ligar.'); t.title = 'Narração: ' + (vozLigada ? 'ligada' : 'desligada');
    g.append(t);
    if (vozLigada && !fimDaSessao) g.append(btn('Ouvir de novo', () => falarVoz(resultado && !aberto ? textosDoResultado(resultado) : falasDaTela()), 'lvvb lvvt'));
    return g;
  }
  function blocoResultado(r) {
    const out = [];
    if (r.nivel) out.push(mk('div', 'lvr-n ' + r.nivel, NIVEL[r.nivel] + (r.calc ? ' · ' + r.calc : '')));
    else if (r.calc) out.push(mk('div', 'lvr-n', r.calc));
    if (r.texto) r.texto.split(/\n\n+/).forEach(t => out.push(mk('p', 'lvr-t', t)));
    for (const f of r.falas || []) { const p = mk('p', 'lvr-f'); p.append(mk('b', '', f.quem + ': '), document.createTextNode(f.texto)); out.push(p) }
    for (const l of r.linhas || []) out.push(mk('p', 'lvr-l', l));
    return out;
  }
  function quemFaz() {
    const row = mk('div', 'lvq'); row.append(mk('span', '', 'Quem faz?'));
    state.players.forEach((p, i) => {
      const id = idDe(i), b = btn(p.name, () => { quem = id; if (state.active !== i) setActive(i); render() }, 'lvq-b' + (quem === id ? ' on' : ''));
      b.style.setProperty('--pc', HERO_COLORS[i]); b.disabled = p.hp <= 0; b.setAttribute('aria-pressed', String(quem === id)); row.append(b);
    });
    return row;
  }
  // Título e linha de apoio do dado que a mesa espera (a tela e o celular mostram o mesmo texto).
  function descPedido() {
    if (pedido.tabela) return { t: pedido.rotulo, s: '' };
    if (pedido.combate) {
      const atq = pedido.combate === 'ataque', b = lvmBonusDano(LV.L, pedido.heroi);
      return { t: atq ? (pedido.truque ? pedido.truque.rotulo : 'Atacar') : 'Esquivar do ' + state.enemy.name,
        s: `${atq ? 'Ataque' : 'Esquiva'} de ${ATT[pedido.att]} contra ${atq ? 'Defesa ' : ''}${pedido.dif} · ${nomeDe(pedido.heroi)}${atq && b ? ` · +${b} de dano da Lâmina` : ''}` };
    }
    const a = pedido.a; return { t: `${a.rotulo}`, s: `Teste de ${ATT[pedido.att]} contra ${lvDif(a.teste, LV.L, pedido.ajuda)} · ${nomeDe(pedido.heroi)}` };
  }
  function caixaDado() {
    const c = mk('div', 'lvd'), d = descPedido();
    c.append(mk('div', 'lvd-t', d.t)); if (d.s) c.append(mk('div', 'lvd-s', d.s));
    const maisDado = () => btn(pedido.n > 1 ? `${pedido.n} dados (−${pedido.n - 1} Mana)` : '+ dado extra (−1 Mana)', () => { pedido.n = pedido.n >= 3 ? 1 : pedido.n + 1; render() }, 'lvc' + (pedido.n > 1 ? ' on' : ''));
    if (pedido.combate) { const op = mk('div', 'lvd-o'); op.append(maisDado()); c.append(op) }
    else if (!pedido.tabela) {
      const a = pedido.a, op = mk('div', 'lvd-o');
      if (pedido.extra) op.append(maisDado());
      if (a.teste.ajuda_baixa_degrau) op.append(btn('Com ajuda de outro herói', () => { pedido.ajuda = !pedido.ajuda; render() }, 'lvc' + (pedido.ajuda ? ' on' : '')));
      if (op.children.length) c.append(op);
    }
    const rolo = mk('div', 'lvd-r'), inp = mk('input'); inp.type = 'text'; inp.inputMode = 'numeric'; inp.autocomplete = 'off'; inp.placeholder = pedido.tabela || pedido.n === 1 ? 'Número do dado' : 'Números dos dados'; inp.setAttribute('aria-label', 'Número do dado que você rolou');
    const usar = btn('Usar', () => rolar(inp.value), 'lvc'); inp.onkeydown = e => { if (e.key === 'Enter') usar.click() };
    rolo.append(btn('Rolar na tela', () => rolar(''), 'lvgo lvd-go'), inp, usar); c.append(rolo);
    if (msgDado) c.append(mk('p', 'lvd-m', msgDado));
    c.append(btn('Cancelar', () => { pedido = null; msgDado = ''; render() }, 'lvc lvd-x'));
    return c;
  }
  // ── Celular: o que cada herói vê do livro e o que ele pode pedir (a mesa confere e aplica) ──
  function paraFone() {
    if (!LV || fimDaSessao) return null;
    const cena = cenaAtual(), ids = state.players.map((p, i) => idDe(i)), b = lvfPublico(cena, LV.L, ids, lvmCtx(state.players));
    const preso = travado(), out = { cena: LV.L.cena, mom: preso ? [] : b.mom, acoes: preso ? [] : b.acoes, pedido: null, combate: null, res: null };
    if (pedido) { const d = descPedido(); out.pedido = { h: lvmIndice(state.players, pedido.heroi), t: d.t, s: d.s, n: pedido.n || 1, extra: !!pedido.extra || !!pedido.combate, tabela: !!pedido.tabela } }
    if (emCombate()) out.combate = { nome: state.enemy.name, hp: state.enemy.hp, max: state.enemy.max, acoes: lvmCombateAcoes(cena, LV.L, state.players).map(o => ({ id: o.id, rotulo: o.rotulo, basico: o.basico, h: o.heroi ? lvmIndice(state.players, o.heroi) : -1, pm: o.custo_pm, ok: o.disponivel, motivo: o.motivo })) };
    if (resultado && (resultado.nivel || resultado.calc)) out.res = { nivel: resultado.nivel || '', calc: resultado.calc || '' };
    return out;
  }
  function fone(i, a) {
    if (!LV || fimDaSessao || travado() || (typeof rolling !== 'undefined' && rolling)) return;
    const cena = cenaAtual(), ids = state.players.map((p, k) => idDe(k)), r = lvfFone(cena, ids, i, a, LV.L);
    if (!r.ok || state.players[i].hp <= 0) return;
    const meu = pedido && lvmIndice(state.players, pedido.heroi) === i;
    switch (r.k) {
      case 'momento': { const m = cena.momentos.find(x => x.heroi === r.heroi), o = m && m.opcoes.find(x => x.id === r.opcao); if (o && !pedido) momento(r.heroi, o); break }
      case 'acao': if (!pedido) { quem = r.heroi; if (state.active !== i) setActive(i); escolherAcao({ id: r.acao }) } break;
      case 'atacar': if (!pedido && emCombate()) { quem = r.heroi; if (state.active !== i) setActive(i); pedirAtaque(r.heroi, lvmArma(state.players[i]), 0, null) } break;
      case 'inimigo': if (!pedido && emCombate()) { quem = r.heroi; pedirEsquiva(r.heroi) } break;
      case 'truque': if (!pedido && emCombate()) { const o = lvmCombateAcoes(cena, LV.L, state.players).find(x => x.id === r.acao); if (o && o.disponivel) usarTruqueCombate(o) } break;
      case 'dado': if (meu) rolar(r.v); break;
      case 'extra': if (meu && (pedido.extra || pedido.combate)) { pedido.n = pedido.n >= 3 ? 1 : pedido.n + 1; render() } break;
      case 'cancelar': if (meu) { pedido = null; msgDado = ''; render() } break;
    }
  }
  function listaFazer(cena) {
    const box = mk('div', 'lvl'); box.append(quemFaz());
    if (pedido) { box.append(caixaDado()); return box }
    const q = lvQuebraCabeca(cena, LV.L);   // enigma: todas as pistas antes da escolha
    if (q) {
      const bq = mk('div', 'lvq'); bq.append(mk('div', 'lvh2', 'O que vocês sabem'));
      const ul = mk('ul'); q.pistas.forEach(p => ul.append(mk('li', '', p))); bq.append(ul);
      if (q.emJogo) bq.append(mk('p', 'lvq-j', q.emJogo));
      box.append(bq);
    }
    const acoes = lvAcoes(cena, LV.L, ctxAgir());
    if (!acoes.length) box.append(mk('p', 'lvvazio', 'Nada para fazer aqui agora. Olhem em volta ou conversem.'));
    for (const a of acoes) {
      const b = btn('', () => escolherAcao(a), 'lvac'); b.disabled = !a.disponivel;
      const linha = mk('span', 'lvac-r'); if (a.heroi) { const pre = mk('i', 'lvdot'); pre.style.background = cor(a.heroi); linha.append(pre) }
      linha.append(document.createTextNode(a.rotulo)); b.append(linha);
      const sub = [a.truque ? 'truque' : '', a.custo_pm ? `Mana ${a.custo_pm}` : '', a.teste ? `${a.teste.atributo} contra ${a.teste.dif}` : ''].filter(Boolean).join(' · ');
      if (!a.disponivel) b.append(mk('em', 'lvac-s', a.motivo)); else if (sub) b.append(mk('em', 'lvac-s', sub));
      if ((LV.L.feitos[cena.id] || []).includes(a.id)) b.classList.add('feito');
      box.append(b);
    }
    return box;
  }
  function listaCombate(cena) {
    const box = mk('div', 'lvl'), e = state.enemy; box.append(quemFaz());
    if (pedido) { box.append(caixaDado()); return box }
    const info = mk('p', 'lvfoe'); info.append(mk('strong', '', e.name), document.createTextNode(` · Vida ${e.hp}/${e.max} · Defesa ${e.def}`)); box.append(info);
    const i = lvmIndice(state.players, quem), arma = i >= 0 ? lvmArma(state.players[i]) : 'F';
    const b = btn('', () => pedirEsquiva(quem), 'lvac lvfoeb'); b.disabled = i < 0 || state.players[i].hp <= 0;
    b.append(mk('span', 'lvac-r', `${e.name} ataca ${nomeDe(quem)}`), mk('em', 'lvac-s', `Habilidade contra ${(e.desvio ?? 5) * RM()} para esquivar`)); box.append(b);
    for (const o of lvmCombateAcoes(cena, LV.L, state.players)) {
      const b = btn('', () => o.basico ? pedirAtaque(quem, arma, 0, null) : usarTruqueCombate(o), 'lvac'); b.disabled = !o.disponivel;
      const linha = mk('span', 'lvac-r'); if (o.heroi) { const pre = mk('i', 'lvdot'); pre.style.background = cor(o.heroi); linha.append(pre) }
      linha.append(document.createTextNode(o.basico ? `Atacar (${ATT[arma]})` : o.rotulo)); b.append(linha);
      const sub = o.basico ? `${nomeDe(quem)} · ${ATT[arma]} contra ${e.def}` : [o.truque ? 'truque' : '', o.custo_pm ? `Mana ${o.custo_pm}` : '', o.efeito.bonus_dano ? `+${o.efeito.bonus_dano} de dano` : '', o.efeito.tabela ? 'rola um dado' : o.efeito.ataque_pdf || o.efeito.ataque_em_todos ? 'ataque' : ''].filter(Boolean).join(' · ');
      if (!o.disponivel) b.append(mk('em', 'lvac-s', o.motivo)); else if (sub) b.append(mk('em', 'lvac-s', sub));
      box.append(b);
    }
    return box;
  }
  function listaConversar(cena) {
    const box = mk('div', 'lvl'); box.append(quemFaz());
    const ms = cena.momentos.filter(m => lvmIndice(state.players, m.heroi) >= 0);
    for (const m of ms) {
      const fez = (LV.L.mom[cena.id] || {})[m.heroi], c = mk('div', 'lvm'); c.style.setProperty('--pc', cor(m.heroi));
      c.append(mk('strong', '', nomeDe(m.heroi)));
      if (fez) { c.append(mk('span', 'lvm-ok', '✓ ' + (m.opcoes.find(o => o.id === fez) || {}).rotulo)); box.append(c); continue }
      c.append(mk('p', '', m.pergunta));
      const ops = mk('div', 'lvm-o'); m.opcoes.forEach(o => ops.append(btn(o.rotulo, () => momento(m.heroi, o), 'lvac'))); c.append(ops); box.append(c);
    }
    const as = lvAssuntos(cena, LV.L, ctxAgir());
    if (as.length) box.append(mk('div', 'lvh2', 'Conversar sobre'));
    for (const s of as) { const b = btn('', () => falar(s), 'lvac' + (s.feito ? ' feito' : '')); b.disabled = !s.disponivel; b.append(mk('span', 'lvac-r', s.rotulo)); if (!s.disponivel) b.append(mk('em', 'lvac-s', 'ainda não')); box.append(b) }
    if (!ms.length && !as.length) box.append(mk('p', 'lvvazio', 'Ninguém tem o que dizer agora.'));
    return box;
  }
  function listaOlhar(cena) {
    const box = mk('div', 'lvl');
    if (!cena.tocaveis.length) box.append(mk('p', 'lvvazio', 'Nada chama atenção aqui.'));
    for (const t of cena.tocaveis) { const b = btn('', () => tocar(t), 'lvac' + (((LV.L.tocados || {})[cena.id] || []).includes(t.id) ? ' feito' : '')); b.append(mk('span', 'lvac-r', t.rotulo)); box.append(b) }
    return box;
  }
  // Lado do pergaminho: à direita, e na luta à esquerda, a não ser que os heróis estejam mais à esquerda da cena (aí vai para a direita, para não cobrir ninguém). O ⇄ inverte.
  function painelEsq() {
    let padrao = false;
    if (app.classList.contains('combate')) {
      const a = ancorasDaCena(), xs = state.players.map(p => a[lvHeroiId(p.name)]).filter(Boolean).map(v => v.x);
      padrao = !(xs.filter(x => x < 40).length > xs.filter(x => x > 60).length);
    }
    return padrao !== troca;
  }
  // A pergunta antes de sair do lugar: só a opção que segue muda o grupo de cena; as outras ficam; "outra ideia" abre uma caixa e a anota.
  function perguntaAntesDeSair(cena) {
    const box = mk('div', 'lvcorpo lvsair');
    const topo = mk('div', 'lvtabs'), lado = btn('⇄', () => { troca = !troca; render() }, 'lvfecha lvlado'); lado.setAttribute('aria-label', 'Trocar o pergaminho de lado'); lado.title = 'Trocar de lado';
    topo.append(mk('div', 'lvsair-k', 'Antes de sair'), lado);
    if (resultado) { const r = mk('div', 'lvr'); r.append(...blocoResultado(resultado)); box.append(r) }   // ex.: "a porta se abriu", dito uma vez antes da pergunta
    box.append(topo, mk('p', 'lvsair-p', cena.sair.pergunta));
    const lista = mk('div', 'lvl');
    for (const o of cena.sair.opcoes) { const b = btn('', () => escolherSaida(o), 'lvac' + (o.vai_para ? ' lvsegue' : '')); b.append(mk('span', 'lvac-r', o.rotulo)); lista.append(b) }
    box.append(lista);
    if (ideiaAberta) {
      const caixa = mk('div', 'lvideia'), t = mk('textarea'); t.rows = 3; t.maxLength = 300; t.placeholder = 'A ideia do grupo, em poucas palavras'; t.setAttribute('aria-label', 'Outra ideia, para o mestre');
      const ok = btn('Anotar para o mestre', () => anotarIdeia(t.value), 'lvgo'), nao = btn('Voltar', () => { ideiaAberta = false; render() }, 'lvc');
      const row = mk('div', 'btns'); row.append(ok, nao); caixa.append(t, row); box.append(caixa); setTimeout(() => t.focus(), 30);
    }
    if (msgIdeia) box.append(mk('p', 'lvdica', msgIdeia));
    return box;
  }
  function desenharPainel() {
    let pn = $('lvPainel'); if (!pn) { pn = mk('aside', 'pp'); pn.id = 'lvPainel'; app.append(pn) }
    pn.replaceChildren(); if (!LV || !(aberto || LV.L.pergunta) || LV.L.etapa || (!LV.L.pergunta && lvImportante(LV.rot, LV.L))) { pn.hidden = true; app.classList.remove('lvPainelDir'); return } pn.hidden = false; pn.classList.toggle('troca', troca); const esq = painelEsq(); pn.classList.toggle('pl', esq); app.classList.toggle('lvPainelDir', !esq);
    const cena = cenaAtual();
    if (LV.L.pergunta && cena.sair) { pn.append(perguntaAntesDeSair(cena)); return }
    const tabs = mk('div', 'lvtabs'); tabs.setAttribute('role', 'tablist');
    if (aba === 'combate' && !emCombate()) aba = 'fazer';
    for (const [k, t] of [...(emCombate() ? [['combate', 'Combate']] : []), ['fazer', 'Fazer'], ['conversar', 'Conversar'], ['olhar', 'Olhar']]) {
      const b = btn(t, () => { aba = k; render() }, 'lvtab' + (aba === k ? ' on' : '')); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(aba === k)); tabs.append(b);
    }
    const lado = btn('⇄', () => { troca = !troca; render() }, 'lvfecha lvlado'); lado.setAttribute('aria-label', 'Trocar o pergaminho de lado'); lado.title = 'Trocar de lado';
    tabs.append(lado, btn('▸', () => { aberto = false; render() }, 'lvfecha')); tabs.lastChild.setAttribute('aria-label', 'Recolher as escolhas');
    const corpo = mk('div', 'lvcorpo');
    if (resultado) { const r = mk('div', 'lvr'); r.append(...blocoResultado(resultado)); corpo.append(r) }
    corpo.append(aba === 'combate' ? listaCombate(cena) : aba === 'fazer' ? listaFazer(cena) : aba === 'conversar' ? listaConversar(cena) : listaOlhar(cena));
    pn.append(tabs, corpo);
    const s = lvSaida(cena, LV.L, ctxSaida());
    if (s.para && (s.manual || s.automatica)) { const f = mk('div', 'lvfoot'); f.append(btn(s.automatica ? 'Seguir ▸ (o caminho abriu)' : 'Seguir ▸', seguir, 'lvgo')); pn.append(f) }
  }
  function render() {
    desenharHistoria(); desenharPainel(); desenharHerois();
    if (LV) { const s = lvSaida(cenaAtual(), LV.L, ctxSaida()); app.classList.toggle('lvAbre', !!s.automatica) }
    else app.classList.remove('lvAbre', 'lvFita');
    if (window.mpPush) mpPush();   // os celulares veem o livro mudar
  }

  // Segue o que já existe: toda vez que as fichas redesenham, os heróis do livro também.
  const baseSheets = renderSheets; renderSheets = function () { baseSheets(); if (LV) desenharHerois() };
  const baseFoe = renderEnemy; renderEnemy = function () { baseFoe(); if (LV) vitoria() };
  const baseSug = suggestEnemy; suggestEnemy = function (n) { if (!LV) baseSug(n) };   // com o livro aberto, o inimigo vem do roteiro
  document.addEventListener('keydown', e => { if (!LV || e.key !== 'Escape') return; if (ficha >= 0) { ficha = -1; render() } else if (aberto && !$('modal').open && !LV.L.pergunta) { aberto = false; render() } });

  // ── Menu ──
  const nc = $('newCampaign'), bLivro = document.createElement('button'); bLivro.id = 'livroBtn'; bLivro.textContent = 'Livro da sessão'; bLivro.title = 'Abre o livro-jogo da sessão (a palavra da sessão destrava)'; bLivro.onclick = dialogo;
  nc ? nc.before(bLivro) : $('menu') && $('menu').append(bLivro);
  const atualizarMenu = () => { bLivro.hidden = !livrosDoPack(pkAtual()).length };
  atualizarMenu();
  const antes = PKG.onOpen; PKG.onOpen = () => { if (antes) antes(); if (LV) pausar(); pararVoz(); voz = null; vozPack = ''; atualizarMenu() };
  PKG.ready.then(() => { atualizarMenu(); return retomar() });

  const css = document.createElement('style');
  css.textContent = `
  #lvHist,#lvHerois,#lvPainel{display:none}
  #app.lvOn #lvHist{display:block}#app.lvOn #lvHerois{display:block}#app.lvOn #lvPainel:not([hidden]){display:flex}
  #app.lvOn #heroBar,#app.lvOn #scene{display:none!important}
  #app.lvOn #heroDock{z-index:9!important;left:26px!important;right:auto!important;transform:none!important;top:150px!important;bottom:auto!important}
  #lvHist{position:absolute;left:0;right:0;bottom:0;height:330px;z-index:7;pointer-events:none;display:none;flex-direction:column;align-items:center;justify-content:flex-end;
    padding:0 300px 40px;background:linear-gradient(to top,#050a1cea 0%,#050a1cc4 52%,#050a1c00 100%);box-sizing:border-box;text-align:center}
  #app.lvOn #lvHist{display:flex}
  #app.lvOn.lvFita #lvHist{height:420px;padding-bottom:150px}
  #app.lvOn.lvFita #lvHist>.lvgo{bottom:140px}
  #app.lvOn.combate #lvHist{top:0;bottom:auto;height:auto;justify-content:flex-start;padding:128px 300px 70px;background:linear-gradient(to bottom,#050a1cd0 0%,#050a1c99 60%,#050a1c00 100%)}
  #app.lvOn.combate #lvHist .lvt{max-height:130px}#app.lvOn.combate #lvHist .lvt p{font-size:28px}
  #app.lvOn.combate #lvHist>.lvgo{bottom:auto;top:918px}
  #lvPainel.pl{right:auto;left:30px}
  #app.lvOn.combate.lvPainelDir #histBox{visibility:hidden}   /* o pergaminho já mostra o resultado; os Rolamentos seguem no menu */
  #app.lvOn.combate #lvPainel{top:270px;max-height:780px}
  #app.lvOn #heroDock .mini{font-size:22px;padding:8px 14px;border-radius:10px}
  .lvobj{position:fixed;top:102px;left:50%;transform:translateX(-50%);z-index:9;width:min(760px,42vw);box-sizing:border-box;font:700 24px/1.2 Grenze,serif;color:#f3e7c4;background:#050a1cd9;border-left:4px solid #e2bd6a;padding:8px 16px;text-shadow:0 2px 6px #000;pointer-events:none}
  #lvHist>.lvfatosb{position:fixed;top:104px;right:calc(50% + min(380px,21vw) + 12px);z-index:9;pointer-events:auto;font:700 22px Grenze,serif;padding:8px 18px;border-radius:999px;border:1px solid #7a5418;color:#2a1a0a;background:linear-gradient(180deg,#f6dc94,#d9a93f)}
  .lvfatos{position:fixed;top:170px;left:50%;transform:translateX(-50%);z-index:9;width:min(760px,60vw);max-height:420px;overflow:auto;box-sizing:border-box;text-align:left;background:#050a1cf0;border:1px solid #e2bd6a88;padding:14px 22px;pointer-events:auto}
  .lvfatos ul{margin:8px 0 0;padding-left:20px}.lvfatos li{font:600 22px/1.3 Grenze,serif;color:#f3e7c4;margin:4px 0}
  .lvk{font:700 21px Grenze,serif;letter-spacing:.2em;text-transform:uppercase;color:#e2bd6a;text-shadow:0 2px 6px #000,0 0 14px #000}
  .lvt{max-height:212px;overflow:auto;pointer-events:auto;scrollbar-width:thin;scrollbar-color:#e2bd6a88 transparent}
  .lvt p{margin:5px 0 0;font:600 30px/1.26 Grenze,serif;color:#fdf3dc;text-shadow:0 2px 8px #000,0 0 18px #000a}
  .lvgo{pointer-events:auto;font:700 27px Grenze,serif;padding:10px 26px;border-radius:999px;border:1px solid #7a5418;color:#2a1a0a;background:linear-gradient(180deg,#f6dc94,#d9a93f);box-shadow:0 0 0 2px #0b1128,0 6px 16px #000b;min-height:54px}
  .lvgo:hover:not(:disabled){filter:brightness(1.07)}
  #app.lvOn #lvHist.longo{height:auto;min-height:330px;padding-left:300px;padding-right:300px}#lvHist.longo .lvt{max-height:270px}#lvHist.longo .lvt p{font-size:26px;line-height:1.24}
  #app.lvOn.lvFita #lvHist.longo{height:auto;min-height:420px}
  .lvt.viagem p{font:italic 600 36px/1.3 Grenze,serif}
  .lvt p{padding-bottom:4px}   /* as palavras em span passam 3px da linha; sem isso a caixa ganha barra de rolagem à toa */
  .lvw{opacity:0;animation:lvw .9s ease-out both}@keyframes lvw{from{opacity:0;filter:blur(3px)}to{opacity:1;filter:none}}
  .lvE{font-weight:800;color:#ffe9a0;text-shadow:0 2px 8px #000,0 0 16px #e2bd6acc;animation:lvE 2.2s ease-out both}
  .lvt:not(.lento) .lvE{animation-name:lvEin}
  @keyframes lvE{from{opacity:0;filter:blur(3px)}to{opacity:1;filter:none}}
  @keyframes lvEin{from{font-weight:600;color:#fdf3dc;text-shadow:0 2px 8px #000}}
  @media (prefers-reduced-motion:reduce){.lvw,.lvE{animation:none!important;opacity:1!important;filter:none!important}}
  .lvdica{position:absolute;right:48px;bottom:16px;font:italic 600 21px Grenze,serif;color:#e2bd6a;text-shadow:0 2px 6px #000;pointer-events:none}
  .lvsair-k{font:700 20px Grenze,serif;letter-spacing:.2em;text-transform:uppercase;color:#7a4a08}
  .lvsair-p{margin:6px 0 12px;font:700 28px/1.25 Grenze,serif;color:#2a1a0a}
  .lvsegue .lvac-r{font-weight:800}
  .lvideia{margin-top:12px}.lvideia textarea{width:100%;box-sizing:border-box;font:600 24px/1.25 Grenze,serif;padding:8px 12px;border-radius:10px;border:1px solid #8a6a3a;background:#fff8e6;color:#2a1a0a;resize:none}
  #lvHist>.lvgo{position:absolute;right:48px;bottom:56px}
  #lvHist .lvr{pointer-events:auto;margin:8px 0 0;max-width:1100px}
  .lvr{color:#fdf3dc;text-shadow:0 2px 6px #000}
  .lvr-n{font:700 26px Grenze,serif;color:#e2bd6a}.lvr-n.brilhante{color:#ffe9a0;text-shadow:0 0 12px #e2bd6a}.lvr-n.falha,.lvr-n.falha_feia{color:#ff9a8f}
  .lvr-t,.lvr-f{margin:4px 0 0;font:600 28px/1.25 Grenze,serif}.lvr-l{margin:2px 0 0;font:italic 600 26px Grenze,serif;color:#9ad0ff}
  #lvPainel{position:absolute;right:30px;top:104px;width:660px;max-height:760px;z-index:20;flex-direction:column;padding:16px 20px 16px;box-sizing:border-box;gap:10px;--ink:#2a1a0a}
  #lvPainel .lvr{color:#2a1a0a;text-shadow:none;border-bottom:1px dashed #8a6a3a;padding-bottom:8px;margin-bottom:6px}
  #lvPainel .lvr-n{color:#7a4a08}#lvPainel .lvr-n.falha,#lvPainel .lvr-n.falha_feia{color:#8e2a12}#lvPainel .lvr-l{color:#1c4f9a}
  .lvtabs{display:flex;gap:8px;align-items:center}
  .lvtab{font:700 28px Grenze,serif;padding:6px 18px;border-radius:12px 4px 12px 4px;border:1px solid #8a6a3a;background:#fff6df88;color:#2a1a0a;min-height:50px}
  .lvtab.on{background:#e8c98a;box-shadow:0 0 0 2px #b8862e}
  .lvlado{margin-left:auto}.lvlado+.lvfecha{margin-left:0}
  .lvfecha{font:700 30px Grenze,serif;width:50px;height:50px;border-radius:50%;border:1px solid #8a6a3a;background:#fff6df88;color:#2a1a0a}
  .lvcorpo{overflow:auto;display:flex;flex-direction:column;gap:6px;padding-right:4px;scrollbar-width:thin}
  .lvl{display:flex;flex-direction:column;gap:8px}
  .lvq{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.lvq>span{font:italic 600 26px Grenze,serif;color:#5a3a12}
  .lvq-b{font:700 26px Grenze,serif;padding:2px 14px;min-height:46px;border-radius:999px;border:2px solid var(--pc);background:#fff6df88;color:#2a1a0a}
  .lvq-b.on{background:var(--pc);color:#1a0f05;text-shadow:none}.lvq-b:disabled{opacity:.45}
  .lvac{display:flex;flex-direction:column;align-items:flex-start;gap:0;text-align:left;font:700 28px Grenze,serif;padding:8px 16px;min-height:58px;border-radius:12px 4px 12px 4px;border:1px solid #8a6a3a;background:#fff6df99;color:#2a1a0a}
  .lvac:hover:not(:disabled){background:#fffaf0}.lvac:disabled{opacity:.55}.lvac.feito{border-style:dashed}
  .lvac-r{display:flex;align-items:center;gap:10px}.lvdot{width:16px;height:16px;border-radius:50%;display:inline-block;box-shadow:0 0 0 2px #2a1a0a}
  .lvac-s{font:italic 600 26px Grenze,serif;color:#6a4a1a}
  .lvq{display:block;margin:4px 0 8px;padding:8px 12px;border:1px solid #8a6a3a;border-radius:8px;background:#fff6df66}.lvq ul{margin:4px 0 0;padding-left:22px}.lvq li{font:600 26px/1.25 Grenze,serif;color:#2a1a0a;margin:3px 0}.lvq-j{margin:6px 0 0;font:italic 600 26px/1.25 Grenze,serif;color:#5a3a12}
  .lvh2{font:700 26px Grenze,serif;letter-spacing:.12em;text-transform:uppercase;color:#7a4a08;margin-top:6px}
  .lvvazio{margin:6px 0;font:italic 600 28px Grenze,serif;color:#5a3a12}
  .lvm{padding:8px 12px;border-radius:12px 4px 12px 4px;border:2px solid var(--pc);background:#fff6df88;display:flex;flex-direction:column;gap:6px}
  .lvm strong{font:700 30px Grenze,serif}.lvm p{margin:0;font:600 28px/1.25 Grenze,serif}.lvm-o{display:flex;flex-direction:column;gap:6px}.lvm-ok{font:italic 700 28px Grenze,serif;color:#4a6a1a}
  .lvd{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:12px 4px 12px 4px;background:#fff6dfcc;border:2px solid #b8862e}
  .lvd-t{font:700 30px Grenze,serif}.lvd-s{font:italic 600 27px Grenze,serif;color:#5a3a12}.lvd-o{display:flex;gap:8px;flex-wrap:wrap}
  .lvd-r{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.lvd-r input{flex:1;min-width:150px;font:600 28px Grenze,serif;padding:6px 12px;border-radius:8px;border:1px solid #8a6a3a;background:#fffaf0;color:#2a1a0a;min-height:50px;box-sizing:border-box}
  .lvd-m{margin:0;font:italic 700 26px Grenze,serif;color:#8e2a12}
  .lvc{font:700 26px Grenze,serif;padding:4px 16px;min-height:48px;border-radius:999px;border:1px solid #8a6a3a;background:#fff6df88;color:#2a1a0a}.lvc.on{background:#e8c98a;box-shadow:0 0 0 2px #b8862e}
  .lvd-go{font-size:28px}.lvd-x{align-self:flex-start}
  .lvfoe{margin:0;font:600 28px Grenze,serif;color:#5a3a12}.lvfoe strong{font:700 30px Grenze,serif;color:#2a1a0a}
  .lvfoeb{border-color:#8e2a12;background:#f6d9c6aa}
  .lvfoot{display:flex;justify-content:flex-end}
  #lvHist>.lvvoz{position:absolute;left:48px;bottom:56px;display:flex;gap:10px;align-items:center;pointer-events:auto}
  #app.lvOn.lvFita #lvHist>.lvvoz{bottom:140px}#app.lvOn.combate #lvHist>.lvvoz{bottom:auto;top:918px}
  .lvvb{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:54px;min-height:54px;padding:0 14px;border-radius:999px;border:1px solid #7a5418;color:#fdf3dc;background:#0b1128d0;box-shadow:0 0 0 2px #0b1128,0 6px 16px #000b;font:700 24px Grenze,serif}
  .lvvb:hover{filter:brightness(1.2)}.lvvb .ic{width:30px;height:30px;stroke:#e2bd6a;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .lvvt{padding:0 20px}
  #app.lvAbre #lvPainel .lvfoot .lvgo{animation:lvpulse 1.4s ease-in-out infinite}@keyframes lvpulse{50%{box-shadow:0 0 0 2px #0b1128,0 0 26px #f6dc94}}
  #lvHerois{position:absolute;left:0;top:0;width:1920px;height:1080px;z-index:8;pointer-events:none}
  .lvh{position:absolute;width:0;height:0;--pc:#e2bd6a}
  .lvb{position:absolute;bottom:2px;width:12px;height:170px;border-radius:7px;background:#0b1128b0;box-shadow:0 0 0 1px #000c}
  .lvb.vida{left:-72px}.lvb.mana{left:60px}
  .lvb i{position:absolute;left:0;right:0;bottom:0;height:var(--f);border-radius:7px}
  .lvb.vida i{background:linear-gradient(180deg,#ff6a6a,#c81f2c);box-shadow:0 0 12px #ff3b4acc}
  .lvb.mana i{background:linear-gradient(180deg,#8cc2ff,#2f62e0);box-shadow:0 0 12px #4a8dffcc}
  .lvb b{position:absolute;left:50%;top:-34px;transform:translateX(-50%);font:700 26px Grenze,serif;color:#fff;text-shadow:0 1px 3px #000,0 0 8px #000,0 0 14px #000}
  .lvh.low .lvb.vida i{animation:lvlow 1s ease-in-out infinite}@keyframes lvlow{50%{filter:brightness(1.5)}}
  .lvh.down{filter:grayscale(1) brightness(.75)}
  .lvp{pointer-events:auto;position:absolute;left:-22px;top:6px;width:44px;height:44px;border-radius:50%;font:700 32px/1 Grenze,serif;color:#2a1a0a;border:1px solid #7a5418;background:radial-gradient(circle at 35% 30%,#fff1b8,#d9a93f);box-shadow:0 0 0 2px #0b1128,0 4px 10px #000a}
  .lvn{pointer-events:auto;position:absolute;left:-110px;top:54px;width:220px;display:flex;flex-direction:column;align-items:center;font:700 34px Grenze,serif;color:#fdf3dc;text-shadow:0 2px 6px #000,0 0 12px #000,0 0 16px var(--pc);background:none;border:0;padding:0;cursor:pointer}
  .lvn em{font:700 17px Grenze,serif;letter-spacing:.16em;text-transform:uppercase;color:var(--pc);font-style:normal;min-height:20px;text-shadow:0 1px 4px #000,0 0 8px #000}
  .lvh.on .lvn span{text-shadow:0 2px 6px #000,0 0 14px var(--pc),0 0 26px var(--pc)}
  #app.lvOn #lvHerois.fita{display:flex;justify-content:center;align-items:flex-end;gap:36px;top:auto;bottom:0;height:120px}
  .lvfora{position:absolute;right:240px;top:22px;display:flex;gap:22px;pointer-events:none}
  .lvf.mini{margin:0}.lvf.mini .lvf-ring{width:60px;height:60px}.lvf.mini .lvf-i strong{font-size:24px}.lvf.mini .lvf-i .v,.lvf.mini .lvf-i .m{font-size:21px}
  .lvf{margin-bottom:14px;pointer-events:auto;--pc:#e2bd6a}
  .lvf-b{display:flex;align-items:center;gap:10px;background:none;border:0;padding:0;color:#fdf3dc;text-shadow:0 2px 6px #000,0 0 12px #000;cursor:pointer;text-align:left}
  .lvf-ring{width:78px;height:78px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#1a2147;box-shadow:0 0 0 3px var(--pc),0 0 16px var(--pc),0 0 0 5px #0b1128}
  .lvf-ring img{width:100%;height:100%;object-fit:cover}.lvf-ring span{font:700 40px Grenze,serif;color:var(--pc)}
  .lvf-i{display:flex;flex-direction:column;line-height:1.05}.lvf-n{display:flex;gap:12px}.lvf-i strong{font:700 30px Grenze,serif}.lvf-i .v{font:700 26px Grenze,serif;color:#ff9a9a}.lvf-i .m{font:700 26px Grenze,serif;color:#9ac4ff}
  .lvf.on .lvf-ring{box-shadow:0 0 0 3px var(--pc),0 0 26px var(--pc),0 0 0 5px #0b1128}.lvf.down{filter:grayscale(1)}
  .lvs{position:absolute;max-height:640px;overflow:auto;width:400px;padding:14px 18px;box-sizing:border-box;pointer-events:auto;z-index:25;display:flex;flex-direction:column;gap:8px;--ink:#2a1a0a}
  .lvs-cab{display:flex;align-items:baseline;gap:10px}.lvs-cab strong{font:700 34px Grenze,serif}.lvs-cab span{font:italic 600 24px Grenze,serif;color:#5a3a12}
  .lvs-x{margin-left:auto;font:700 30px Grenze,serif;width:44px;height:44px;border-radius:50%;border:1px solid #8a6a3a;background:#fff6df88;color:#2a1a0a}
  .lvs-l{display:grid;grid-template-columns:auto 1fr;column-gap:10px;align-items:center}.lvs-l span{font:700 26px Grenze,serif}.lvs-l b{justify-self:end;font:700 26px Grenze,serif}
  .lvs-bar{grid-column:1/-1;height:12px;border-radius:7px;background:#2a1a0a33;position:relative;overflow:hidden}.lvs-bar i{position:absolute;left:0;top:0;bottom:0;width:var(--f)}
  .lvs-l.vida i{background:linear-gradient(90deg,#c81f2c,#ff6a6a)}.lvs-l.mana i{background:linear-gradient(90deg,#2f62e0,#8cc2ff)}
  .lvs-tr{display:flex;flex-direction:column;gap:4px}.lvs-t{display:flex;justify-content:space-between;align-items:center;font:700 26px Grenze,serif;padding:4px 12px;min-height:46px;border-radius:10px 3px 10px 3px;border:1px solid #8a6a3a;background:#fff6df99;color:#2a1a0a;text-align:left}
  .lvs-t em{font:700 24px Grenze,serif;font-style:normal;min-width:32px;text-align:center;border-radius:50%;background:#2f62e0;color:#fff}.lvs-t:disabled{opacity:.5}
  .lvs-full{font:700 26px Grenze,serif;padding:4px 14px;min-height:46px;border-radius:999px;border:1px solid #8a6a3a;background:#fff6df88;color:#2a1a0a;align-self:flex-start}`;
  document.head.append(css);
  window.marzLivro = { dialogo, current: () => LV, pausar, render, paraFone, fone };
})();
