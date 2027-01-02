// MarzRPG · Várias campanhas no mesmo navegador (10 dez 2026)
// A campanha aberta continua em 'rpg3dt.v1' (o resto do app não muda).
// As outras ficam guardadas em 'rpg3dt.camp.<id>'. A lista fica em 'rpg3dt.camps'.
// Campanha solo: uma ficha só; a segunda ficha e o segundo personagem somem da tela.
(function () {
  const IDX = 'rpg3dt.camps', CUR = 'rpg3dt.v1', SLOT = id => 'rpg3dt.camp.' + id;
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d } catch (e) { return d } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch (e) { return false } };
  const newId = () => 'c' + Date.now().toString(36);
  const SOLO_SEED = 'solo1', PEND = 'rpg3dt.campPending';

  function load() {
    let idx = read(IDX, null);
    if (!idx || !Array.isArray(idx.list) || !idx.list.length) {
      // Primeira vez: a campanha que já está aberta vira a primeira da lista.
      idx = { current: 'c1', list: [{ id: 'c1', name: state.campaign || 'Campanha', solo: false }] };
    }
    // Campanha solo pedida pelo Mauricio em 10 dez 2026, nome a definir. Criada uma vez só.
    if (!idx.seeded) {
      idx.seeded = true;
      if (!idx.list.some(c => c.id === SOLO_SEED)) {
        const s = fresh();
        s.campaign = 'Campanha solo (nome a definir)';
        s.players[1].name = '';
        idx.list.push({ id: SOLO_SEED, name: s.campaign, solo: true });
        write(SLOT(SOLO_SEED), s);
      }
    }
    if (!idx.list.some(c => c.id === idx.current)) idx.current = idx.list[0].id;
    write(IDX, idx);
    return idx;
  }
  let idx = load();
  // Troca pela metade (algo salvou por cima antes do recarregamento): carrega a campanha certa agora.
  (function finishSwitch() {
    const pend = read(PEND, null); try { localStorage.removeItem(PEND) } catch (e) {}
    if (!pend || pend !== idx.current) return;
    const want = read(SLOT(pend), null);
    if (want) { try { state = validate(want); save(); renderAll() } catch (e) {} }
  })();
  const cur = () => idx.list.find(c => c.id === idx.current);

  function syncName() { const c = cur(); if (c && state.campaign && c.name !== state.campaign) { c.name = state.campaign; write(IDX, idx) } }

  function applySolo() {
    const solo = !!(cur() && cur().solo);
    document.getElementById('app')?.classList.toggle('solo', solo);
    if (solo && state.active !== 0) { state.active = 0; try { renderSheets() } catch (e) {} save() }
  }

  function open(id) {
    if (id === idx.current) return;
    save(); syncName();
    const now = read(CUR, null);
    if (now) write(SLOT(idx.current), now);
    const next = read(SLOT(id), null) || fresh();
    if (!write(CUR, next)) { notice('Sem espaço no navegador. Exporte o JSON antes.'); return }
    idx.current = id; write(IDX, idx);
    // Nada pode salvar a campanha antiga por cima da nova durante o recarregamento.
    window.removeEventListener('pagehide', save);
    save = function () {};
    write(PEND, id);
    location.reload();
  }

  function create(solo, n = 2, nome = '') {
    const s = fresh(n);
    s.campaign = nome || (solo ? 'Nova campanha solo' : n > 2 ? 'Nova campanha de ' + n : 'Nova campanha');
    if (solo) s.players[1].name = '';
    const id = newId();
    idx.list.push({ id, name: s.campaign, solo, n });
    write(SLOT(id), s); write(IDX, idx);
    open(id);
  }

  function panel() {
    syncName();
    const box = el('div', 'campBox');
    box.append(el('h3', '', 'Campanhas'), el('p', '', 'Cada campanha guarda fichas, mapa, histórico e inimigo. O layout da tela é o mesmo para todas.'));
    const ul = el('div', 'campList');
    idx.list.forEach(c => {
      const row = el('div', 'campRow' + (c.id === idx.current ? ' on' : ''));
      row.append(el('span', 'campName', c.name), el('span', 'campTag', c.solo ? 'Solo' : c.n > 2 ? c.n + ' jogadores' : 'A dois'));
      row.append(c.id === idx.current ? el('span', 'campNow', 'Aberta') : button('Abrir', () => open(c.id)));
      ul.append(row);
    });
    const btns = el('div', 'btns');
    btns.append(button('Nova campanha solo', () => create(true)), button('Nova campanha a dois', () => create(false)), button('Nova campanha a 4', () => create(false, 4)));
    box.append(ul, btns);
    modal(box);
  }

  // Botão no menu (o menu visual pega os botões de #menu sozinho).
  const b = document.createElement('button');
  b.id = 'campaigns'; b.textContent = 'Campanhas'; b.title = 'Troca de campanha ou cria uma nova sem apagar as outras';
  b.onclick = panel;
  // Volta para a tela de entrada (entrada.html).
  const be = document.createElement('button');
  be.id = 'entradaBtn'; be.textContent = 'Tela de entrada'; be.title = 'Escolher solo, casais ou grupos e ver as aventuras';
  be.onclick = () => { try { save(); syncName() } catch (e) {} location.href = 'entrada.html' };
  document.getElementById('menu')?.append(be);
  const nc = document.getElementById('newCampaign');
  nc ? nc.before(b) : document.getElementById('menu')?.append(b);
  if (nc) { nc.textContent = 'Zerar campanha'; nc.title = 'Zera só a campanha aberta. As outras campanhas ficam.' }

  // Tab troca de jogador: no solo não há segundo jogador.
  window.addEventListener('keydown', e => { if (e.key === 'Tab' && cur()?.solo) { e.stopImmediatePropagation(); e.preventDefault() } }, true);
  window.addEventListener('pagehide', syncName);
  document.addEventListener('change', e => { if (e.target && e.target.id === 'campaign') syncName() });

  const css = document.createElement('style');
  css.textContent = `
  #app.solo .sheet[data-i="1"],#app.solo #actors .actor:nth-of-type(2),#app.solo .sc-card1,#app.solo [data-solo-hide]{display:none!important}
  .campBox h3{margin:0 0 6px}.campBox p{margin:0 0 14px;opacity:.85}
  .campList{display:flex;flex-direction:column;gap:8px;margin-bottom:16px}
  .campRow{display:flex;align-items:center;gap:12px;padding:10px 14px;border:1px solid #8a6a3a88;border-radius:10px;background:transparent;color:#2a1a0a}
  .campRow.on{border:2px solid #b8862e;background:#e8c98a55}
  .campName{flex:1;font-weight:600}.campTag{font-size:14px;color:#5a4630;border:1px solid #8a6a3a88;border-radius:999px;padding:2px 10px}
  .campNow{font-size:15px;font-weight:700;color:#7a4e1c}`;
  document.head.append(css);
  applySolo();
  // Bilhete deixado pela tela de entrada (entrada.js): abre a campanha escolhida ou cria uma nova.
  (function entrega() {
    if (typeof enLerEntrega !== 'function') return;
    let raw = null; try { raw = localStorage.getItem(EN_ENTREGA); localStorage.removeItem(EN_ENTREGA) } catch (e) {}
    const e = raw && enLerEntrega(raw); if (!e) return;
    if (e.abrir) { if (idx.list.some(c => c.id === e.abrir)) open(e.abrir) }
    else if (e.criar) create(e.criar.solo, e.criar.n, e.criar.nome);
  })();
  window.marzCampaigns = { list: () => idx.list.slice(), current: () => idx.current, open, create, panel };
})();
