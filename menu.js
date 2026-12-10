// MarzRPG · Menu visual (9 dez 2026)
// A: "Mais usados" com desenho, Durante o jogo e Arquivo.
// B: "Preparar a mesa" abre um mapa da tela; clique numa área e veja só os ajustes dali.
// Os botões antigos continuam no DOM e fazem o trabalho: aqui só chamamos .click() neles.
(function () {
  const $ = id => document.getElementById(id);
  const LS = { uses: 'marz.menu.uses', pins: 'marz.menu.pins' };
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d } catch (e) { return d } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} };

  // ── Itens: cada botão antigo vira um item com chave estável ──
  const keyOf = b => b.id || (b.textContent.split(':')[0].replace(/\s+/g, ' ').trim());
  const TOGGLE = /:\s*(ligad[oa]s?|desligad[oa]s?)\s*$/i;
  const NAMES = { combat: 'Combate', phones: 'Celulares', sceneImage: 'Imagem da cena', newSession: 'Nova sessão', newCampaign: 'Zerar campanha', campaigns: 'Campanhas', copy: 'Copiar resumo',
    full: 'Tela cheia', cinema: 'Modo cinema', export: 'Salvar campanha', import: 'Abrir campanha salva', characters: 'Trocar imagens e posição',
    editLayout: 'Editar layout', unlockMap: 'Cenas 6 a 10 liberadas', dieBtn: 'Dado do jogo' };
  const DESC = { combat: 'mostra ou esconde o inimigo', phones: 'QR e código da sala', sceneImage: 'troca o fundo desta cena',
    newSession: 'libera o descanso', newCampaign: 'zera só a aberta · layout fica', campaigns: 'trocar ou criar nova', copy: 'para colar no mestre', full: 'projetor sem bordas', cinema: 'some a interface · Esc volta',
    export: 'baixa o arquivo .json', import: 'carrega um .json' };
  const DEFAULT_TOP = ['campaigns', 'combat', 'phones', 'sceneImage', 'newSession', 'copy'];
  const PLAY = ['editLayout', 'unlockMap', 'dieBtn', 'cinema'], FILE = ['newCampaign', 'export', 'import'];

  // Regiões do mapa da tela (B). Testa id e texto do botão.
  const REGIONS = [
    ['topo', 'Topo', 'som, tela cheia e cinema', /^(full|cinema)$|tela cheia|cinemat/i],
    ['pers', 'Personagens', 'pose, posição, lados e sombra', /pose|^characters$|sombra|^swapSides$|lados/i],
    ['cena', 'Cena', 'imagem de fundo e folhas', /^sceneImage$|folhas/i],
    ['fichas', 'Fichas e HUD', 'ícones, dado e celulares', /^(phones|dieBtn)$|ícones do hud/i],
    ['inimigo', 'Inimigo', 'começar ou fechar combate', /^combat$/i],
    ['mapa', 'Mapa', 'cenas 6 a 10', /^unlockMap$/i],
    ['hist', 'Histórico', 'resumo e arquivo', /^(copy|export|import|newSession|newCampaign|campaigns)$/i],
    ['tema', 'Moldura e tema', 'tema, painéis e layout', /tema|transparente|^editLayout$|restaurar/i]
  ];

  // ── Desenhos 160×90 (esquema da tela nas cores do tema) ──
  const base = '<rect width="160" height="90" rx="4" fill="#121a38"/><rect x=".75" y=".75" width="158.5" height="88.5" rx="4" fill="none" stroke="#c9a25a" stroke-width="1.5"/><g stroke="#c9a25a88" fill="none" stroke-width="1.2"><rect x="8" y="64" width="44" height="20" rx="2"/><rect x="108" y="64" width="44" height="20" rx="2"/><path d="M60 70h40"/></g>';
  const PIC = {
    combat: '<rect x="8" y="64" width="44" height="20" rx="2" fill="#7a1c24" stroke="#f1d28a"/><path d="M68 20l12 30l12-30z" fill="#e2bd6a55" stroke="#e2bd6a"/><rect x="62" y="54" width="36" height="4" rx="2" fill="#c33a3a"/>',
    phones: '<rect x="54" y="12" width="22" height="40" rx="4" fill="none" stroke="#3d63d6" stroke-width="2.5"/><rect x="84" y="12" width="22" height="40" rx="4" fill="none" stroke="#e0662a" stroke-width="2.5"/><g fill="#f1d28a"><rect x="60" y="20" width="4" height="4"/><rect x="66" y="26" width="4" height="4"/><rect x="60" y="32" width="4" height="4"/><rect x="90" y="20" width="4" height="4"/><rect x="96" y="28" width="4" height="4"/><rect x="90" y="34" width="4" height="4"/></g>',
    sceneImage: '<path d="M0 50l30-22l22 14l30-26l40 32l38-20v22H0z" fill="#e2bd6a33" stroke="#e2bd6a" stroke-width="1.5"/><circle cx="122" cy="16" r="6" fill="#f1d28a"/>',
    newSession: '<path d="M86 14a20 20 0 1 0 14 34a16 16 0 1 1-14-34z" fill="#f1d28a"/><g fill="#e2bd6a"><circle cx="58" cy="20" r="1.6"/><circle cx="66" cy="36" r="1.2"/><circle cx="110" cy="22" r="1.4"/></g>',
    campaigns: '<g fill="#f4e9cd" stroke="#5a4630" stroke-width="1.5"><rect x="50" y="18" width="40" height="34" rx="3"/><rect x="60" y="12" width="40" height="34" rx="3"/><rect x="70" y="6" width="40" height="34" rx="3"/></g><path d="M78 18h24M78 24h18" stroke="#5a4630" stroke-width="2"/>',
    copy: '<rect x="58" y="10" width="44" height="46" rx="3" fill="#f4e9cd"/><g stroke="#5a4630" stroke-width="2"><path d="M64 20h32M64 28h28M64 36h32M64 44h20"/></g>',
    full: '<g stroke="#f1d28a" stroke-width="3" fill="none"><path d="M44 22v-10h12M116 22v-10h-12M44 44v10h12M116 44v10h-12"/></g>',
    cinema: '<rect x="30" y="14" width="100" height="40" fill="#0b1128" stroke="#f1d28a"/><path d="M74 26l14 8l-14 8z" fill="#f1d28a"/>',
    export: '<path d="M80 12v30M68 32l12 12l12-12" stroke="#f1d28a" stroke-width="3" fill="none"/><path d="M56 50h48" stroke="#e2bd6a" stroke-width="3"/>',
    import: '<path d="M80 44v-30M68 24l12-12l12 12" stroke="#f1d28a" stroke-width="3" fill="none"/><path d="M56 50h48" stroke="#e2bd6a" stroke-width="3"/>',
    unlockMap: '<g fill="#e2bd6a"><circle cx="50" cy="34" r="6"/><circle cx="80" cy="24" r="6"/><circle cx="110" cy="38" r="6" fill="#8a8f9a"/></g><path d="M56 32l18-6M86 26l18 10" stroke="#e2bd6a" stroke-width="2"/>',
    dieBtn: '<rect x="64" y="14" width="32" height="32" rx="6" fill="#f4e9cd"/><g fill="#2b1e12"><circle cx="72" cy="22" r="2.6"/><circle cx="80" cy="30" r="2.6"/><circle cx="88" cy="38" r="2.6"/></g>'
  };
  const pic = id => `<svg viewBox="0 0 160 90" aria-hidden="true">${base}${PIC[id] || '<path d="M70 30h20M80 20v20" stroke="#f1d28a" stroke-width="3"/>'}</svg>`;

  // Desenho da tela inteira para o mapa (B). Coordenadas 0..640 × 0..360.
  const RECT = { topo: [8, 6, 624, 34], pers: [70, 48, 500, 150], cena: [230, 44, 180, 36], fichas: [8, 204, 624, 56],
    inimigo: [8, 268, 196, 86], mapa: [212, 268, 216, 86], hist: [436, 268, 196, 86], tema: [0, 0, 640, 360] };
  function screenSvg(active) {
    const r = (k, n) => { const [x, y, w, h] = RECT[k]; const on = k === active;
      return `<g class="hs${on ? ' on' : ''}" data-r="${k}" role="button" tabindex="0" aria-label="${n}"><rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" rx="6"/><circle cx="${x + 18}" cy="${y + 18}" r="10"/><text x="${x + 18}" y="${y + 22}">${REGIONS.findIndex(q => q[0] === k) + 1}</text><text class="lab" x="${x + 34}" y="${y + 23}">${n}</text></g>` };
    return `<svg viewBox="0 0 640 360" class="mvMap">
      <defs><linearGradient id="mvSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1629"/><stop offset="1" stop-color="#1a2136"/></linearGradient></defs>
      <rect width="640" height="360" fill="url(#mvSky)"/>
      <path d="M260 200l20-90l14 30l16-60l18 60l14-40l20 100z" fill="#0b1128" stroke="#2a3557"/>
      <path d="M130 200c0-60 20-110 60-110s50 50 50 110z" fill="#e0662a44" stroke="#e0662a"/>
      <path d="M400 200c0-60 20-110 60-110s50 50 50 110z" fill="#3d63d644" stroke="#3d63d6"/>
      <g fill="#f4e9cd22" stroke="#c9a25a88"><rect x="14" y="274" width="184" height="74" rx="4"/><rect x="442" y="274" width="184" height="74" rx="4"/></g>
      <g fill="#e2bd6a"><circle cx="270" cy="320" r="7"/><circle cx="300" cy="306" r="7"/><circle cx="330" cy="320" r="7"/><circle cx="370" cy="310" r="7" fill="#8a8f9a"/></g>
      <g fill="#c33a3a"><circle cx="40" cy="232" r="16"/><circle cx="600" cy="232" r="16"/></g>
      <rect x="60" y="238" width="160" height="6" rx="3" fill="#3d63d6"/><rect x="420" y="238" width="160" height="6" rx="3" fill="#3d63d6"/>
      <rect x="2" y="2" width="636" height="356" rx="6" fill="none" stroke="#c9a25a" stroke-width="3" class="frame${active === 'tema' ? ' on' : ''}"/>
      ${['topo', 'cena', 'pers', 'fichas', 'inimigo', 'mapa', 'hist'].map(k => r(k, REGIONS.find(q => q[0] === k)[1])).join('')}
    </svg>`;
  }

  // ── Estado ──
  let view = 'main', region = 'pers', wrap = null, query = '';
  const uses = () => read(LS.uses, {}), pins = () => read(LS.pins, []);
  function bump(k) { const u = uses(); u[k] = (u[k] || 0) + 1; write(LS.uses, u) }
  function items() {
    const menu = $('menu'); if (!menu) return [];
    return [...menu.querySelectorAll('button')].filter(b => !b.closest('.mvWrap') && !b.closest('.mScreens') && b.id !== 'layoutBtn')
      .map(b => ({ b, k: keyOf(b), text: b.textContent.trim(), toggle: TOGGLE.test(b.textContent), title: b.title || '' }));
  }
  const nameOf = it => NAMES[it.b.id] || it.text.split(':')[0].trim();
  const stateOf = it => it.toggle ? /:\s*ligad/i.test(it.text) : (it.text.includes(':') ? it.text.split(':').slice(1).join(':').trim() : '');

  function act(it) {
    bump(it.k);
    const keepOpen = it.toggle || /pose|tema|ícones|lados|swapSides|^dieBtn$|^unlockMap$/i.test(it.k + ' ' + it.text);
    it.b.click();
    if (keepOpen) setTimeout(() => { const m = $('menu'); m.hidden = false; $('menuBtn').setAttribute('aria-expanded', true); render() }, 30);
  }

  // ── Linhas ──
  function row(it, opts = {}) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mvRow'; b.title = it.title;
    const name = opts.name || nameOf(it), st = stateOf(it);
    let right = '';
    if (it.b.id === 'unlockMap') right = `<span class="sw${/^Travar/.test(it.text) ? ' on' : ''}"></span>`;
    else if (it.b.id === 'dieBtn') right = `<span class="seg"><i class="${/d6/.test(it.text) ? 'on' : ''}">d6</i><i class="${/d20/.test(it.text) ? 'on' : ''}">d20</i></span>`;
    else if (it.toggle) right = `<span class="sw${st ? ' on' : ''}"></span>`;
    else if (/(\d+)\s*de\s*(\d+)/.test(st)) { const [, a, n] = st.match(/(\d+)\s*de\s*(\d+)/); right = `<span class="dots">${Array.from({ length: +n }, (_, i) => `<i class="${i + 1 === +a ? 'on' : ''}"></i>`).join('')}</span>` }
    else if (st) right = `<span class="val">${st}</span>`;
    else if (it.b.id === 'editLayout') right = '<kbd>E</kbd>';
    else if (it.b.id === 'cinema') right = '<kbd>Esc volta</kbd>';
    b.innerHTML = `<span class="nm">${name}</span>${right}`;
    if (/Mauricio/.test(it.text)) b.classList.add('p0'); if (/Fran/.test(it.text)) b.classList.add('p1');
    b.onclick = () => act(it);
    return b;
  }
  function tile(it) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mvTile' + (pins().includes(it.k) ? ' pin' : ''); b.title = (it.title ? it.title + ' · ' : '') + 'Clique direito fixa ou solta';
    b.innerHTML = `${pic(it.b.id)}<span class="tn">${nameOf(it)}</span><span class="td">${DESC[it.b.id] || stateOf(it) || ''}</span>`;
    b.onclick = () => act(it);
    b.oncontextmenu = e => { e.preventDefault(); const p = pins(), i = p.indexOf(it.k); i < 0 ? p.unshift(it.k) : p.splice(i, 1); write(LS.pins, p.slice(0, 6)); render() };
    return b;
  }

  // Top 6: fixados primeiro, depois mais usados, depois o padrão.
  function topSix(all) {
    const by = Object.fromEntries(all.map(it => [it.k, it])), u = uses(), out = [];
    const add = k => { if (by[k] && !out.includes(by[k]) && out.length < 6) out.push(by[k]) };
    pins().forEach(add);
    Object.keys(u).filter(k => by[k] && !by[k].toggle).sort((a, b) => u[b] - u[a]).filter(k => u[k] >= 3 && PIC[by[k].b.id]).forEach(add);
    DEFAULT_TOP.forEach(add);
    return out;
  }

  // ── Telas ──
  function render() {
    const menu = $('menu'); if (!menu || menu.hidden) return;
    menu.classList.add('mv'); menu.classList.toggle('mvPrep', view === 'prep');
    if (!wrap || !menu.contains(wrap)) { wrap = document.createElement('div'); wrap.className = 'mvWrap'; menu.append(wrap) }
    const all = items(), by = Object.fromEntries(all.map(it => [it.b.id || it.k, it]));
    restoreScreens(); wrap.replaceChildren();
    const head = document.createElement('div'); head.className = 'mvHead';
    head.innerHTML = view === 'prep' ? '<button type="button" class="mvBack" aria-label="Voltar">‹</button><h4>Preparar a mesa</h4><span class="mvSub">clique numa área da tela</span>' : '<h4>Menu</h4>';
    const s = document.createElement('input'); s.type = 'search'; s.className = 'mvSearch'; s.placeholder = 'Procurar… (combate, salvar, pose)'; s.value = query; s.setAttribute('aria-label', 'Procurar no menu');
    s.oninput = () => { query = s.value; const pos = s.selectionStart; render(); const n = wrap.querySelector('.mvSearch'); n.focus(); n.setSelectionRange(pos, pos) };
    s.onkeydown = e => { if (e.key === 'Enter') { const f = wrap.querySelector('.mvResults .mvRow'); f && f.click() } };
    head.append(s); wrap.append(head);
    const back = head.querySelector('.mvBack'); if (back) back.onclick = () => { view = 'main'; render() };

    const norm = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (query.trim()) {
      const q = norm(query.trim()), syn = { roupa: 'pose', luta: 'combate', salvar: 'salvar export', abrir: 'abrir import', qr: 'celulares', fundo: 'imagem cena' };
      const terms = q.split(/\s+/).map(t => syn[t] || t);
      const hits = all.filter(it => { const h = norm(`${nameOf(it)} ${it.text} ${it.title} ${it.b.id} ${DESC[it.b.id] || ''}`); return terms.some(t => t.split(' ').some(x => x && h.includes(x))) });
      const box = document.createElement('div'); box.className = 'mvResults';
      hits.length ? hits.forEach(it => box.append(row(it))) : box.append(Object.assign(document.createElement('p'), { className: 'mvSub', textContent: 'Nada com esse nome. Tente pose, combate, salvar ou tema.' }));
      wrap.append(box); return;
    }

    if (view === 'main') {
      const sec = (t, sub) => { const d = document.createElement('section'); d.className = 'mvSec'; d.innerHTML = `<div class="mvT"><h4>${t}</h4>${sub ? `<span class="mvSub">${sub}</span>` : ''}</div>`; return d };
      const top = sec('Mais usados', 'aprende com o uso · clique direito fixa'); const g = document.createElement('div'); g.className = 'mvGrid';
      topSix(all).forEach(it => g.append(tile(it))); top.append(g); wrap.append(top);
      const cols = document.createElement('div'); cols.className = 'mvCols';
      const play = sec('Durante o jogo'); PLAY.forEach(id => by[id] && play.append(row(by[id])));
      const file = sec('Arquivo'); FILE.forEach(id => by[id] && file.append(row(by[id])));
      cols.append(play, file); wrap.append(cols);
      const used = new Set([...topSix(all), ...PLAY.map(i => by[i]), ...FILE.map(i => by[i])]);
      const rest = all.filter(it => !used.has(it));
      const chip = document.createElement('button'); chip.type = 'button'; chip.className = 'mvChip';
      chip.innerHTML = `<b>Preparar a mesa</b><span>personagens, poses, tema, layout e efeitos · ${rest.length} ajustes</span><i>›</i>`;
      chip.onclick = () => { view = 'prep'; render() };
      wrap.append(chip);
    } else {
      const body = document.createElement('div'); body.className = 'mvPrepBody';
      const left = document.createElement('div'); left.innerHTML = screenSvg(region);
      const leg = document.createElement('div'); leg.className = 'mvLegend';
      REGIONS.forEach(([k, n], i) => { const c = document.createElement('button'); c.type = 'button'; c.className = k === region ? 'on' : ''; c.textContent = `${i + 1} ${n}`; c.onclick = () => { region = k; render() }; leg.append(c) });
      left.append(leg);
      left.querySelectorAll('.hs').forEach(h => { const go = () => { region = h.dataset.r; render() }; h.addEventListener('click', go); h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go() } }) });
      left.querySelector('.frame').addEventListener('click', e => { if (e.target.classList.contains('frame')) { region = 'tema'; render() } });
      const [k, n, sub, re] = REGIONS.find(q => q[0] === region);
      const card = document.createElement('div'); card.className = 'mvCard';
      card.innerHTML = `<h4>${REGIONS.findIndex(q => q[0] === k) + 1} · ${n}</h4><span class="mvSub">${sub}</span>`;
      const list = all.filter(it => re.test(it.b.id) || re.test(it.text));
      list.length ? list.forEach(it => card.append(row(it))) : card.append(Object.assign(document.createElement('p'), { className: 'mvSub', textContent: 'Nada para ajustar aqui.' }));
      if (k === 'tema' || k === 'pers') { const sc = $('menu').querySelector('.mScreens'); if (sc) { const t = document.createElement('div'); t.className = 'mvScreens'; t.append(sc); card.append(t) } }
      body.append(left, card); wrap.append(body);
    }
  }

  // Devolve a faixa de telas ao lugar de origem quando sair da tela de preparo.
  function restoreScreens() { const sc = document.querySelector('.mvScreens .mScreens'), menu = $('menu'); if (sc && menu) menu.prepend(sc) }

  function boot() {
    const menu = $('menu'), btn = $('menuBtn'); if (!menu || !btn) return;
    btn.addEventListener('click', () => setTimeout(() => { if (!menu.hidden) { view = 'main'; query = ''; restoreScreens(); render(); const s = wrap && wrap.querySelector('.mvSearch'); s && s.focus() } }, 20));
    new MutationObserver(() => { if (menu.hidden) { restoreScreens(); view = 'main' } }).observe(menu, { attributes: true, attributeFilter: ['hidden'] });
    const css = document.createElement('style'); css.textContent = `
#app #menu.mv{width:660px;max-height:980px;overflow:auto;padding:24px 28px 26px;display:block}
#app #menu.mv.mvPrep{width:1140px}
#app #menu.mv>:is(.mSearch,.mScreens,.mGrid,button){display:none!important}
#menu .mvWrap{display:flex;flex-direction:column;gap:18px}
#menu .mvHead{display:flex;align-items:center;gap:14px}
#menu .mvHead h4,#menu .mvT h4,#menu .mvCard h4{margin:0;font:italic 700 26px/1 Grenze,serif;color:#3a2410;white-space:nowrap}
#menu .mvT{display:flex;align-items:baseline;gap:10px;margin-bottom:8px}#menu .mvT h4{font-size:22px}
#menu .mvSub{font:italic 500 15px Grenze,serif;color:#7a5a32}
#menu .mvSearch{flex:1;min-width:0;font:500 18px Grenze,serif;color:#2a1a0a;background:#fff6dfcc;border:1.5px solid #8a6a3a99;border-radius:999px;padding:8px 18px;outline:none}
#menu .mvSearch:focus{border-color:#7a1c24}
#menu .mvBack{width:40px;height:40px;border-radius:50%!important;padding:0!important;font:700 26px/1 Grenze,serif!important;display:grid;place-items:center}
#menu .mvGrid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
#menu button.mvTile{display:flex;flex-direction:column;align-items:stretch;gap:4px;padding:8px 8px 10px;text-align:left;border-radius:12px 4px 12px 4px;border:1px solid #8a6a3a;background:#fff6df66;min-height:0}
#menu .mvTile svg{width:100%;height:auto;display:block;border-radius:4px}
#menu .mvTile .tn{font:700 19px Grenze,serif;color:#2b1e12}#menu .mvTile .td{font:italic 500 14px/1.2 Grenze,serif;color:#7a5a32}
#menu .mvTile:hover,#menu .mvRow:hover,#menu .mvChip:hover{outline:2px solid #7a1c24;outline-offset:0}
#menu .mvTile.pin{box-shadow:inset 0 0 0 2px #a8571a}
#menu .mvCols{display:grid;grid-template-columns:1fr 1fr;gap:12px 22px}
#menu .mvSec{display:flex;flex-direction:column;gap:7px}
#menu button.mvRow{display:flex;align-items:center;gap:10px;min-height:44px;text-align:left;font:500 18px Grenze,serif;padding:8px 14px;border-radius:12px 4px 12px 4px;border:1px solid #8a6a3a;background:#fff6df88;color:#2b1e12;width:100%}
#menu .mvRow .nm{flex:1;min-width:0}
#menu .mvRow.p0 .nm{color:#2f55c4}#menu .mvRow.p1 .nm{color:#b4501c}
#menu .sw{width:42px;height:24px;border-radius:12px;background:#8a6a3a55;position:relative;flex:none}
#menu .sw::after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff6df;box-shadow:0 1px 2px #0006;transition:left .15s}
#menu .sw.on{background:#7a1c24}#menu .sw.on::after{left:21px}
#menu .seg{display:flex;border:1px solid #8a6a3a;border-radius:10px 3px 10px 3px;overflow:hidden}
#menu .seg i{font:600 15px Grenze,serif;font-style:normal;padding:4px 10px}#menu .seg i.on{background:#7a1c24;color:#fff4dc}
#menu .dots{display:flex;gap:5px}#menu .dots i{width:11px;height:11px;border-radius:50%;border:1.5px solid #8a6a3a}#menu .dots i.on{background:#7a1c24;border-color:#7a1c24}
#menu .val{font:italic 600 15px Grenze,serif;color:#7a5a32}
#menu kbd{font:700 13px Grenze,serif;color:#7a5a32;border:1px solid #8a6a3a88;border-radius:5px;padding:1px 6px}
#menu button.mvChip{display:flex;align-items:center;gap:12px;padding:13px 16px;border-radius:12px 4px 12px 4px;background:linear-gradient(180deg,#1b2548,#0b1128);color:#f1d28a;border:1px solid #c9a25a;text-align:left;width:100%}
#menu .mvChip b{font:600 19px Grenze,serif;white-space:nowrap}#menu .mvChip span{font:italic 500 15px Grenze,serif;color:#e6d3a8}#menu .mvChip i{margin-left:auto;font:700 22px Grenze,serif;font-style:normal}
#menu .mvResults{display:flex;flex-direction:column;gap:7px}
#menu .mvPrepBody{display:grid;grid-template-columns:640px 1fr;gap:28px;align-items:start}
#menu .mvMap{width:640px;height:360px;display:block;border-radius:6px;box-shadow:0 0 0 2px #2a1a0a}
#menu .mvMap .hs{cursor:pointer}#menu .mvMap .hs rect{fill:#f1d28a10;stroke:#e2bd6acc;stroke-width:2;stroke-dasharray:6 4}
#menu .mvMap .hs circle{fill:#f1d28a}#menu .mvMap .hs text{font:700 13px Grenze,serif;fill:#2a1a0a;text-anchor:middle}
#menu .mvMap .hs text.lab{fill:#f4e8cc;text-anchor:start;font-size:14px;paint-order:stroke;stroke:#0b1128;stroke-width:3px}
#menu .mvMap .hs:hover rect{fill:#f1d28a26}
#menu .mvMap .hs.on rect{stroke:#ff5a4f;stroke-width:3;stroke-dasharray:none;fill:#ff5a4f22}#menu .mvMap .hs.on circle{fill:#ff5a4f}#menu .mvMap .hs.on text:not(.lab){fill:#fff}
#menu .mvMap .frame{cursor:pointer}#menu .mvMap .frame.on{stroke:#ff5a4f}
#menu .mvLegend{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
#menu .mvLegend button{font:600 15px Grenze,serif;padding:5px 12px;border-radius:999px;border:1px solid #8a6a3a;background:#fff6df88;color:#2b1e12}
#menu .mvLegend button.on{background:#7a1c24;color:#fff4dc;border-color:#7a1c24}
#menu .mvCard{display:flex;flex-direction:column;gap:8px}
#menu .mvScreens .mScreens{display:block!important;margin-top:8px}#menu .mvScreens .mRow{flex-wrap:wrap}
`;
    document.head.append(css);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
