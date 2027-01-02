// MarzRPG · tela de entrada: monta a tela com a lógica de entrada.js (testada) e leva para a mesa.
(function () {
  const $ = id => document.getElementById(id);
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v } catch (e) { return d } };
  const NOMES = {
    solo: { t: 'Solo', d: 'Você, o mestre e uma história só sua.', n: 1 },
    casais: { t: 'Casais', d: 'Dois jogadores, dois celulares, uma mesa.', n: 2 },
    grupos: { t: 'Grupos', d: 'De três a seis pessoas ao redor da mesma tela.', n: 4 },
  };
  const MODO_KEY = 'rpg3dt.entrada.modo';
  const cur = read('rpg3dt.v1', null);
  const idx = enCampanhas(read('rpg3dt.camps', null), cur);
  const estados = {};
  idx.list.forEach(c => { estados[c.id] = c.id === idx.current ? cur : read('rpg3dt.camp.' + c.id, null) });
  let saved = null; try { saved = localStorage.getItem(MODO_KEY) } catch (e) {}
  let modo = enModoInicial(idx, saved);
  let camada = 0;

  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e };

  function fundo(src) {
    const a = $('bgA'), b = $('bgB'), novo = camada ? a : b, velho = camada ? b : a;
    novo.style.backgroundImage = 'url(' + src + ')'; novo.classList.add('on'); velho.classList.remove('on'); camada ^= 1;
  }

  function portas() {
    const box = $('portas'); box.replaceChildren();
    const capas = enLista(modo, idx, estados).capas;
    EN_MODOS.forEach(m => {
      const b = el('button', 'porta scrap'); b.type = 'button'; b.dataset.modo = m; b.setAttribute('aria-pressed', String(m === modo));
      const f = el('span', 'foto'); f.style.backgroundImage = 'url(' + capas[m] + ')';
      const marcas = el('span', 'marcas'); marcas.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < NOMES[m].n; i++) marcas.append(el('i', 'marca'));
      const t = el('b', 'tit', NOMES[m].t), d = el('small', '', NOMES[m].d);
      b.append(f, t, marcas, d);
      b.onclick = () => escolher(m);
      box.append(b);
    });
  }

  function aventuras() {
    const L = enLista(modo, idx, estados), box = $('avs'); box.replaceChildren();
    $('avTit').textContent = 'Aventuras ' + ({ solo: 'solo', casais: 'para casais', grupos: 'para grupos' })[modo];
    L.itens.forEach(it => {
      const a = el('article', 'av ' + it.tipo);
      const f = el('span', 'f'); f.style.backgroundImage = 'url(' + it.capa + ')';
      const t = el('div', 't'); t.append(el('b', '', it.titulo));
      let rot = 'Começar';
      if (it.tipo === 'continuar') {
        rot = 'Continuar';
        t.append(el('small', '', it.feito > 1 ? it.feito + ' de ' + it.total + ' cenas visitadas' : 'Ainda no começo'));
        if (it.total) { const br = el('span', 'barra marz'); br.setAttribute('role', 'img'); br.setAttribute('aria-label', it.feito + ' de ' + it.total + ' cenas'); const i = el('i'); i.style.width = Math.round(100 * it.feito / it.total) + '%'; br.append(i); t.append(br) }
      } else t.append(el('small', '', it.sub));
      const btn = el('button', 'a', it.tipo === 'breve' ? 'Em breve' : rot); btn.type = 'button';
      if (it.tipo === 'breve') btn.disabled = true;
      else btn.onclick = () => ir(it);
      a.append(f, t, btn); box.append(a);
    });
  }

  function escolher(m, primeira) {
    modo = m; try { localStorage.setItem(MODO_KEY, m) } catch (e) {}
    portas(); aventuras(); fundo(enLista(modo, idx, estados).capas[m]);
    if (!primeira) { const p = document.querySelector('.porta[aria-pressed=true]'); p && p.focus({ preventScroll: true }) }
  }

  function ir(item) {
    const e = enEntrega(item); if (!e) return;
    try { localStorage.setItem(EN_ENTREGA, e) } catch (err) { return }
    location.href = 'index.html';
  }

  $('codigo').addEventListener('submit', ev => {
    ev.preventDefault();
    const c = enCodigo($('cod').value), erro = $('codErro');
    if (!enCodigoOk(c)) { erro.textContent = 'O código tem 4 letras ou mais.'; return }
    erro.textContent = ''; location.href = 'ficha.html?sala=' + encodeURIComponent(c);
  });
  $('cod').addEventListener('input', e => { e.target.value = enCodigo(e.target.value); $('codErro').textContent = '' });

  // Atalhos só como extra: 1, 2 e 3 trocam o modo (tudo também tem botão).
  addEventListener('keydown', e => {
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    const i = '123'.indexOf(e.key); if (i >= 0) escolher(EN_MODOS[i]);
  });

  escolher(modo, true);
  window.marzEntrada = { modo: () => modo, escolher };
})();
