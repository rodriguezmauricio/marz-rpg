// MarzRPG · Campanha de fora (pacote). A campanha (cenas, nomes, imagens) vem de um arquivo que o
// mestre abre na hora de jogar, e fica só neste navegador (IndexedDB). Nada dela mora no site.
// As cenas surpresa vêm seladas e só abrem com a palavra que o mestre diz. Lógica pura: campanha-pack.js.
(function () {
  if (typeof packValidate !== 'function') return;
  const $ = id => document.getElementById(id);
  const app = $('app');
  const ACADEMIA = { names: names.slice(), locked: LOCKED_SCENES.slice() };
  let PK = null;   // { pack, revealed } da campanha aberta, ou null (Academia como sempre)

  // ── Guarda no navegador ──
  const DB = 'marzrpg.pacotes', STORE = 'pacotes';
  const idb = () => new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const dbGet = id => idb().then(db => new Promise((ok, no) => { const q = db.transaction(STORE).objectStore(STORE).get(id); q.onsuccess = () => ok(q.result || null); q.onerror = () => no(q.error) }));
  const dbPut = (id, v) => idb().then(db => new Promise((ok, no) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(v, id); t.oncomplete = () => ok(); t.onerror = () => no(t.error) }));

  // ── Aplica a campanha na tela ──
  function apply() {
    names.length = 0;
    if (PK) { names.push(...packNames(PK.pack, PK.revealed)); LOCKED_SCENES.length = 0 }
    else { names.push(...ACADEMIA.names); LOCKED_SCENES.length = 0; LOCKED_SCENES.push(...ACADEMIA.locked) }
    app.classList.toggle('pack', !!PK);
    if (PK) { const c = $('campaign'); if (c && !state.campaign) c.value = state.campaign = PK.pack.nome }
    renderScene(); renderTips && renderTips();
    refreshDock();
  }

  // Cena do pacote: a imagem vem do arquivo, o nome também. Sem pacote, nada muda.
  const _rs = renderScene;
  renderScene = function () {
    _rs();
    if (!PK) return;
    const v = sceneView(PK.pack, PK.revealed, state.scene);
    $('background').style.backgroundImage = v.imagem ? `url("${v.imagem}")` : 'none';
    $('art').style.opacity = v.imagem ? 0 : 1;
    $('sceneName').textContent = v.locked ? 'Cena selada' : v.nome;
    if (!state.notes[state.scene] && v.nota) $('notes').value = v.nota;
  };
  // Inimigo da cena: vem do arquivo (os da cena selada só depois da palavra). Cena sem inimigo não mexe no combate.
  let autoFoe = '';   // nome do inimigo que a cena abriu (para fechar ao sair dela)
  const _se = suggestEnemy;
  suggestEnemy = function (n) {
    if (!PK) return _se(n);
    const f = sceneView(PK.pack, PK.revealed, n).inimigo, e = state.enemy;
    // Cena sem inimigo fecha o combate que a cena anterior abriu; combate aberto à mão pelo mestre fica.
    if (!f) { if (e.on && autoFoe && e.name === autoFoe) { e.on = false; pending = null; renderEnemy(); save() } autoFoe = ''; return }
    if (e.on && e.name === f.nome) return;
    autoFoe = f.nome;
    const m = RM();
    Object.assign(e, { on: true, preset: 'custom', name: f.nome, def: f.def * m, max: f.vida * m, dmg: f.dano * m, hp: f.vida * m, mpMax: f.mp * m, mp: f.mp * m });
    pending = null; renderEnemy(); save(); notice('Combate da cena: ' + f.nome + '. Feche no × se não for lutar.');
  };
  const _am = ambient; ambient = function (n) { _am(PK ? ((n - 1) % 10) + 1 : n) };   // o som tem 10 climas
  const _ss = setScene;
  setScene = function (n, force) {
    if (!PK) return _ss(n, force);
    if (!PK.pack.cenas.some(c => c.n === n)) { notice('Esta campanha não tem a cena ' + n + '.'); return }
    if (sceneView(PK.pack, PK.revealed, n).locked) { askWord(n); return }
    _ss(n, true);
  };

  // ── Selo: a palavra do mestre abre a cena ──
  function askWord(n) {
    const box = el('div', 'pkBox');
    box.append(el('h3', '', 'Cena ' + n + ' selada'), el('p', '', 'O mestre diz a palavra na hora certa.'));
    const inp = el('input'); inp.type = 'text'; inp.autocomplete = 'off'; inp.autocapitalize = 'off'; inp.spellcheck = false;
    inp.placeholder = 'Palavra do mestre'; inp.setAttribute('aria-label', 'Palavra do mestre');
    const msg = el('p', 'pkMsg'); msg.setAttribute('role', 'status');
    const go = button('Abrir', async () => {
      if (!revealWordOk(inp.value)) { msg.textContent = 'Escreva a palavra.'; return }
      go.disabled = true; msg.textContent = 'Abrindo…';
      const c = PK.pack.cenas.find(x => x.n === n), opened = await openSealed(c.selada, inp.value);
      go.disabled = false;
      if (!opened) { msg.textContent = 'Palavra errada.'; inp.select(); return }
      PK.revealed[n] = opened;
      try { await dbPut(PK.pack.id, { pack: PK.pack, revealed: PK.revealed }) } catch (e) {}
      $('modal').close(); apply(); setScene(n);
    }, 'pkGo');
    inp.onkeydown = e => { if (e.key === 'Enter') go.click() };
    const row = el('div', 'btns'); row.append(go);
    box.append(inp, msg, row); modal(box); setTimeout(() => inp.focus(), 50);
  }

  // O livro da sessão traz a palavra das cenas seladas que usa e abre cada uma quando o grupo chega nela. Devolve quantas abriu.
  async function liberar(lista) {
    if (!PK) return 0; let q = 0;
    for (const e of lista || []) {
      const c = PK.pack.cenas.find(x => x.n === e.n); if (!c || !c.selada || PK.revealed[e.n]) continue;
      const o = await openSealed(c.selada, e.palavra); if (o) { PK.revealed[e.n] = o; q++ }
    }
    if (q) { try { await dbPut(PK.pack.id, { pack: PK.pack, revealed: PK.revealed }) } catch (e) {} apply() }
    return q;
  }

  // ── Lista de cenas ──
  function picker() {
    if (!PK) { notice('Abra uma campanha de arquivo primeiro.'); return }
    const box = el('div', 'pkBox');
    box.append(el('h3', '', PK.pack.nome || 'Cenas'), el('p', '', 'Toque numa cena para ir até ela.'));
    const grid = el('div', 'pkGrid');
    for (const n of sceneNumbers(PK.pack)) {
      const v = sceneView(PK.pack, PK.revealed, n);
      const b = el('button', 'pkTile' + (n === state.scene ? ' on' : '') + (v.locked ? ' lock' : ''));
      b.append(el('b', '', String(n)), el('span', '', v.locked ? 'selada' : v.nome || 'Cena ' + n));
      b.setAttribute('aria-label', v.locked ? `Cena ${n}, selada` : `Cena ${n}, ${v.nome}`);
      b.onclick = () => { $('modal').close(); setScene(n) };
      grid.append(b);
    }
    box.append(grid);
    modal(box);
  }

  // ── Abrir o arquivo ──
  function openFile() {
    pick('application/json,.json', f => {
      if (f.size > 120e6) { notice('Arquivo grande demais.'); return }
      f.text().then(async t => {
        let pack;
        try { pack = packValidate(JSON.parse(t)) } catch (e) { notice('Esse arquivo não é uma campanha do MarzRPG.'); return }
        let old = null; try { old = await dbGet(pack.id) } catch (e) {}
        const revealed = old && old.revealed ? old.revealed : {};
        try { await dbPut(pack.id, { pack, revealed }) } catch (e) { notice('O navegador não deixou guardar a campanha.'); return }
        PK = { pack, revealed };
        const novo = state.pack !== pack.id;
        state.pack = pack.id; state.sceneMax = Math.max(10, ...sceneNumbers(pack));
        if (!state.campaign || /Academia|Nova campanha/.test(state.campaign)) { state.campaign = pack.nome || state.campaign; $('campaign').value = state.campaign }
        const first = sceneNumbers(pack).find(n => !sceneView(pack, revealed, n).locked) || 1;
        // Heróis do arquivo: ficha completa nasce pronta e fixa (só na primeira vez da campanha, para não zerar Vida e Mana);
        // só nome e retrato: como antes, e o retrato só com 3 ou mais jogadores (com 2 ele viraria o personagem grande da tela).
        if (pack.herois.length && (state.players.length > 2 || pack.herois.some(h => h.attrs))) {
          state.players.forEach((p, i) => { const h = pack.herois[i]; if (h && (!h.attrs || novo)) aplicarHeroi(p, h, state.players.length > 2) });
          buildSheets(); renderActors();
        }
        apply(); state.scene = first; state.visited[first] = true; renderScene(); save();
        notice('Campanha aberta: ' + (pack.nome || 'sem nome') + '.');
        window.marzPacote && window.marzPacote.onOpen && window.marzPacote.onOpen();
      });
    });
  }
  function close() {
    PK = null; state.pack = ''; state.sceneMax = 10; state.scene = Math.min(state.scene, 10);
    apply(); save(); notice('Voltou para a Academia.');
    window.marzPacote && window.marzPacote.onOpen && window.marzPacote.onOpen();
  }

  // ── Menu e dock ──
  function menuBtn(id, text, title, fn) {
    const b = document.createElement('button'); b.id = id; b.textContent = text; b.title = title; b.onclick = fn;
    const nc = $('newCampaign'); nc ? nc.before(b) : $('menu')?.append(b); return b;
  }
  const bOpen = menuBtn('packOpen', 'Campanha de arquivo', 'Abre o arquivo da campanha (cenas, nomes e imagens ficam só neste navegador)', openFile);
  const bScenes = menuBtn('packScenes', 'Cenas da campanha', 'Lista as cenas da campanha aberta', picker);
  const bClose = menuBtn('packClose', 'Voltar para a Academia', 'Tira a campanha de arquivo desta mesa', close);
  function refreshDock() {
    bScenes.hidden = bClose.hidden = !PK;
    const dock = $('heroDock');
    if (dock && !dock.querySelector('[data-k="cenas"]')) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'mini'; b.dataset.k = 'cenas'; b.textContent = 'Cenas'; b.title = 'Lista as cenas da campanha';
      b.onclick = picker; dock.prepend(b);
    }
    const cb = dock && dock.querySelector('[data-k="cenas"]'); if (cb) cb.hidden = !PK;
  }

  const css = document.createElement('style');
  css.textContent = `
  #app.pack #mapBox{display:none!important}
  #app.pack #heroDock [data-k="map"]{display:none}
  #app.hero.pack #scene h1{font-size:30px}
  .pkBox h3{margin:0 0 6px;font:700 28px Grenze,serif}.pkBox p{margin:0 0 12px}.pkMsg{min-height:1.4em;font-style:italic}
  .pkBox input{width:100%;box-sizing:border-box;font:600 22px Grenze,serif;padding:8px 12px;border-radius:8px;border:1px solid #8a6a3a;background:#fffaf0}
  .pkGrid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:0 0 14px}
  .pkTile{display:grid;gap:2px;justify-items:center;padding:10px 8px;border-radius:12px 4px 12px 4px;border:1px solid #8a6a3a;background:#fff6df88;color:var(--ink,#2a1a0a);font:600 17px Grenze,serif;min-height:64px}
  .pkTile b{font:700 26px Grenze,serif}.pkTile.on{box-shadow:0 0 0 2px #b8862e;background:#e8c98a88}.pkTile.lock{opacity:.7;font-style:italic}`;
  document.head.append(css);

  // Ao abrir a mesa: se esta campanha usa um pacote, carrega dele.
  refreshDock();
  const ready = state.pack ? dbGet(state.pack).then(rec => {
    if (!rec) { notice('A campanha de arquivo não está neste navegador. Menu > Campanha de arquivo.'); return }
    try { PK = { pack: packValidate(Object.assign({ formato: PACK_FORMAT, v: 1 }, rec.pack)), revealed: rec.revealed || {} } } catch (e) { return }
    apply();
  }).catch(() => {}) : Promise.resolve();
  // O livro-jogo (livro-mesa.js) usa o mesmo guarda do navegador e espera a campanha abrir.
  window.marzPacote = { open: openFile, picker, current: () => PK, ready, dbGet, dbPut, liberar, onOpen: null };
})();
