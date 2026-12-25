// MarzRPG · Barra de heróis (orbes) para 3 ou mais jogadores.
// Com 3+ jogadores a cena ocupa a tela toda e os painéis dos heróis ficam embaixo:
// retrato no meio, orbe de Vida (vermelho) à esquerda, orbe de Mana (azul) à direita.
// Com 2 jogadores (ou solo) nada muda: as fichas grandes de sempre.
// A lógica pura (heroPanels, useHeroBar, orbFill) fica em rules.js e é testada em tests/regras.test.js.
(function () {
  const app = document.getElementById('app');
  if (!app || typeof heroPanels !== 'function') return;

  const bar = document.createElement('section');
  bar.id = 'heroBar'; bar.className = 'ui'; bar.setAttribute('aria-label', 'Heróis');
  const dock = document.createElement('div');
  dock.id = 'heroDock'; dock.className = 'ui';
  const toggles = {};
  for (const [k, label, title] of [
    ['dice', 'Rolar dados', 'Mostra ou esconde os dados e a dificuldade (Espaço rola direto)'],
    ['sheet', 'Ficha', 'Abre a ficha grande de quem está na vez (edita atributos, descansa)'],
    ['hist', 'Rolamentos', 'Mostra ou esconde o histórico de rolagens'],
    ['map', 'Mapa', 'Mostra ou esconde o mapa de cenas']]) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mini'; b.dataset.k = k; b.textContent = label; b.title = title;
    b.setAttribute('aria-pressed', 'false');
    b.onclick = k === 'sheet' ? () => openSheet(state.active) : () => flip(k);
    dock.append(b); toggles[k] = b;
  }
  app.append(bar, dock);

  function flip(k, on) {
    const cls = 'hero-' + k;
    app.classList.toggle(cls, on === undefined ? !app.classList.contains(cls) : on);
    toggles[k].setAttribute('aria-pressed', String(app.classList.contains(cls)));
  }

  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e };

  function orb(kind, fill, text, label) {
    const o = mk('div', 'horb ' + kind);
    o.style.setProperty('--f', (fill * 100).toFixed(1) + '%');
    o.append(mk('b', '', text));
    o.setAttribute('role', 'img'); o.setAttribute('aria-label', label);
    return o;
  }

  function render() {
    const n = state.players.length, on = useHeroBar(n);
    app.classList.toggle('hero', on);
    app.dataset.heroN = on ? n : '';
    if (!on) { bar.replaceChildren(); return }
    const panels = heroPanels(state.players, state.active);
    bar.style.setProperty('--n', n);
    bar.replaceChildren(...panels.map(h => {
      const p = state.players[h.i];
      const card = mk('article', 'hcard' + (h.active ? ' active' : '') + (h.down ? ' down' : ''));
      card.dataset.i = h.i; card.style.setProperty('--pc', h.color);
      const who = h.name || 'Jogador ' + (h.i + 1);
      card.append(
        orb('life', h.hpFill, h.hp + '/' + h.max, `Vida de ${who}: ${h.hp} de ${h.max}`),
        (() => {
          const ring = mk('div', 'hring');
          if (p.png) { const im = mk('img'); im.alt = ''; im.src = p.png; ring.append(im) }
          else ring.append(mk('span', 'hini', (who.trim()[0] || '?').toUpperCase()));
          return ring;
        })(),
        orb('mana', h.mpFill, h.mp + '/' + h.max, `Mana de ${who}: ${h.mp} de ${h.max}`),
        (() => {
          const plate = mk('div', 'hplate');
          plate.append(mk('strong', '', who));
          plate.append(mk('span', 'htag', h.down ? 'Caído' : h.active ? 'Sua vez' : ''));
          return plate;
        })());
      if (h.down) {
        const r = mk('button', 'hrevive', 'Reanimar');
        r.type = 'button'; r.title = 'Outro herói testa Habilidade contra 8. Sucesso: volta com 1 de Vida.';
        r.onclick = e => { e.stopPropagation(); revive(h.i) };
        card.querySelector('.hplate').append(r);
      }
      card.onclick = () => setActive(h.i);
      return card;
    }));
  }

  // Segue o que já existe: toda vez que as fichas são redesenhadas, a barra também.
  const base = renderSheets;
  renderSheets = function () { base(); render() };
  render();

  const css = document.createElement('style');
  css.textContent = `
  #heroBar,#heroDock{display:none}
  #app.hero #sheets,#app.hero #actors,#app.hero #mapBox,#app.hero #game,#app.hero #histBox,#app.hero #enemy.off{display:none!important}
  #app.hero.hero-map #mapBox{display:block!important;left:360px!important;top:200px!important;width:1200px!important;height:560px!important;z-index:12!important}
  #app.hero.hero-dice #game{display:grid!important;left:516px!important;top:560px!important}
  #app.hero.hero-hist #histBox{display:block!important;left:auto!important;right:26px!important;top:250px!important;width:470px!important;height:300px!important}
  #app.hero #scene textarea{width:100%;box-sizing:border-box}
  #app.hero #scene{left:250px!important;right:auto!important;top:128px!important;width:370px;align-items:flex-start;transform:none;padding:8px 20px 10px;border-radius:14px 4px 14px 4px;background:#0b1128c4}
  #app.hero #scene h1{font-size:0}
  #app.hero #scene h1 #sceneNum{font-size:32px}
  #app.hero #scene .rule{display:none}
  #app.hero #heroBar{display:grid;position:absolute;left:26px;right:26px;top:836px;height:226px;gap:18px;grid-template-columns:repeat(var(--n),minmax(0,1fr));z-index:5}
  #app.hero #fagDock{top:112px!important;left:auto!important;right:26px!important;translate:0 0!important}
  #app.hero #heroDock{display:flex;position:absolute;left:50%;transform:translateX(-50%);top:792px;gap:10px;z-index:6;padding:6px 12px;border-radius:14px 4px 14px 4px;background:#0b1128c0}
  #app.hero.combate #heroDock{left:auto;right:26px;transform:none}
  #heroDock .mini[aria-pressed="true"]{background:#fffaf0;box-shadow:0 0 0 2px #e2bd6a}
  #heroBar .hcard{position:relative;display:grid;grid-template-columns:1fr 150px 1fr;grid-template-rows:150px auto;column-gap:6px;align-items:center;justify-items:center;padding:12px 14px 10px;
    background:linear-gradient(180deg,#0b1128d9,#0b1128f2);color:#f6ecd2;cursor:pointer;
    border-radius:26px 8px 26px 8px;box-shadow:inset 0 0 0 1px #e2bd6a66,inset 0 0 0 4px #0b1128,inset 0 0 0 5px #e2bd6a33,0 14px 30px #000b;--pc:#e2bd6a}
  #heroBar .hcard:nth-child(even){border-radius:8px 26px 8px 26px}
  #heroBar .hcard.active{box-shadow:inset 0 0 0 2px #f8e4a8c0,inset 0 0 0 4px #0b1128,0 0 0 2px #0b1128,0 0 0 5px var(--pc),0 0 34px color-mix(in srgb,var(--pc) 60%,transparent),0 14px 30px #000b}
  #heroBar .hring{width:144px;height:144px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#1a2147;
    box-shadow:0 0 0 5px var(--pc),0 0 0 8px #0b1128,0 0 0 9px #e2bd6a88}
  #heroBar .hring img{width:100%;height:100%;object-fit:cover}
  #heroBar .hring .hini{font:700 64px Grenze,serif;color:var(--pc)}
  #heroBar .horb{position:relative;width:92px;height:92px;border-radius:50%;overflow:hidden;display:grid;place-items:center;
    background:linear-gradient(to top,var(--c) var(--f),#0b1128 var(--f));box-shadow:0 0 0 3px #0b1128,0 0 0 4px #e2bd6a99,inset 0 0 14px #000a}
  #heroBar .horb.life{--c:#d8383a}
  #heroBar .horb.mana{--c:#3f78e8}
  #heroBar .horb b{font:700 26px Grenze,serif;color:#fff;text-shadow:0 1px 3px #000,0 0 6px #000;letter-spacing:.3px}
  #heroBar .hplate{grid-column:1/-1;display:flex;align-items:baseline;justify-content:center;gap:12px;margin-top:8px;padding:2px 20px 4px;border-radius:12px 3px 12px 3px;background:#ffffff10;min-width:60%}
  #heroBar .hplate strong{font:600 34px Grenze,serif;color:#fdf3dc;letter-spacing:.5px}
  #heroBar .hplate .htag{font:700 16px Grenze,serif;letter-spacing:.14em;text-transform:uppercase;color:var(--pc)}
  #heroBar .hcard.down{filter:saturate(.45)}
  #heroBar .hcard.down .hring{filter:grayscale(1)}
  #heroBar .hcard.down .plate .tag{color:#ff8a8c}
  #heroBar .hrevive{font:600 17px Grenze,serif;padding:4px 12px;border-radius:8px;border:1px solid #7a141d;color:#fff;background:linear-gradient(180deg,#c3313c,#7a141d)}
  #heroBar .hrevive:disabled{opacity:.5}
  #app.hero.combate #histBox:not(.expanded){display:block!important;left:auto!important;right:26px!important;top:250px!important;width:470px!important;height:300px!important}`;
  document.head.append(css);
})();
