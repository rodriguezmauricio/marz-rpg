// Fumaça da tela de entrada no navegador, com campanhas de MENTIRA guardadas no navegador. Só desenvolvimento.
// Rodar: NODE_PATH=$(npm root -g) node tests/entrada.smoke.js   (guarda PNGs em $ENTRADA_SHOTS, se existir)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const root = path.join(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end() } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d) } });
});
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++ };
const est = (scene, vis, max = 10) => ({ scene, sceneMax: max, pack: '', visited: Object.fromEntries(vis.map(n => [n, true])) });

(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch();
  const sem = process.env.ENTRADA_SHOTS; if (sem) fs.mkdirSync(sem, { recursive: true });
  const novo = async (w, h, semear) => {
    const c = await br.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); const erros = [];
    p.on('pageerror', e => erros.push(String(e))); p.on('response', r => r.status() >= 400 && erros.push(r.status() + ' ' + r.url()));
    await p.goto(base + '/entrada.html', { waitUntil: 'domcontentloaded' });
    if (semear) { await p.evaluate(s => { for (const k in s) localStorage.setItem(k, JSON.stringify(s[k])) }, semear); await p.reload({ waitUntil: 'domcontentloaded' }) }
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);
    return { c, p, erros };
  };
  const semente = {
    'rpg3dt.camps': { current: 'c1', list: [{ id: 'c1', name: 'A Academia da Névoa', solo: false, n: 2 }, { id: 'c2', name: 'Só minha', solo: true }, { id: 'c3', name: 'Mesa de quatro', solo: false, n: 4 }] },
    'rpg3dt.v1': { ...est(3, [1, 2, 3]), campaign: 'A Academia da Névoa', players: [{}, {}] },
    'rpg3dt.camp.c2': est(1, [1]), 'rpg3dt.camp.c3': est(5, [1, 2, 3, 4, 5]),
  };

  // 1. Primeira visita, sem nada salvo: três portas, e "Casais" aberto
  let t = await novo(1440, 900);
  ok(await t.p.locator('.porta').count() === 3, 'três portas (solo, casais, grupos)');
  ok(await t.p.locator('.porta[aria-pressed=true] .tit').innerText() === 'Casais', 'sem nada salvo abre em Casais');
  ok(await t.p.locator('.av.nova').count() === 1 && await t.p.locator('.av.breve').count() === 1 && await t.p.locator('.av.continuar').count() === 0, 'sem campanhas: uma nova e uma em breve');
  ok(t.erros.length === 0, 'sem erro no console: ' + t.erros.join('|')); await t.c.close();

  // 2. Com campanhas salvas: continuar com progresso; trocar de modo troca a lista; o modo fica lembrado
  t = await novo(1440, 900, semente);
  ok(await t.p.locator('.av.continuar .t b').first().innerText() === 'A Academia da Névoa', 'casais: continua a campanha aberta');
  ok((await t.p.locator('.av.continuar .t small').first().innerText()).startsWith('3 de 10'), 'mostra 3 de 10 cenas visitadas');
  if (sem) await t.p.screenshot({ path: path.join(sem, 'entrada-1440-casais.png') });
  await t.p.locator('.porta[data-modo=solo]').click(); await t.p.waitForTimeout(800);
  ok(await t.p.locator('.av.continuar .t b').first().innerText() === 'Só minha', 'solo: lista só as campanhas solo');
  ok((await t.p.locator('.av.continuar .t small').first().innerText()) === 'Ainda no começo', 'solo recém-criada: "Ainda no começo"');
  await t.p.keyboard.press('3'); await t.p.waitForTimeout(800);
  ok(await t.p.locator('.av.continuar .t b').first().innerText() === 'Mesa de quatro', 'tecla 3 abre Grupos');
  if (sem) await t.p.screenshot({ path: path.join(sem, 'entrada-1440-grupos.png') });
  await t.p.reload({ waitUntil: 'domcontentloaded' }); await t.p.waitForTimeout(500);
  ok(await t.p.locator('.porta[aria-pressed=true] .tit').innerText() === 'Grupos', 'o último modo fica lembrado');
  ok(t.erros.length === 0, 'sem erro no console (2): ' + t.erros.join('|')); await t.c.close();

  // 3. Código da mesa: curto dá aviso, bom leva ao celular
  t = await novo(1440, 900);
  await t.p.fill('#cod', 'ab'); await t.p.click('#codGo');
  ok((await t.p.locator('#codErro').innerText()).includes('4'), 'código curto mostra aviso');
  await t.p.fill('#cod', 'ab-12 x'); ok(await t.p.inputValue('#cod') === 'AB12X', 'o campo limpa o código');
  await Promise.all([t.p.waitForURL(/ficha\.html\?sala=AB12X/), t.p.click('#codGo')]); ok(true, 'código bom leva a ficha.html?sala=AB12X');
  await t.c.close();

  // 4. De ponta a ponta: "Começar" cria a campanha nova NA MESA; "Continuar" abre a escolhida
  t = await novo(1440, 900);
  await t.p.locator('.porta[data-modo=grupos]').click();
  await Promise.all([t.p.waitForURL(/index\.html|\/$/), t.p.locator('.av.nova .a').click()]);
  await t.p.waitForLoadState('load'); await t.p.waitForTimeout(1500);
  let lista = await t.p.evaluate(() => JSON.parse(localStorage.getItem('rpg3dt.camps')));
  let atual = lista.list.find(c => c.id === lista.current);
  ok(atual && atual.n === 4 && !atual.solo && atual.name === 'A Academia da Névoa', 'Começar em Grupos cria campanha de 4 na mesa: ' + JSON.stringify(atual));
  ok(await t.p.evaluate(() => localStorage.getItem('rpg3dt.entrega')) === null, 'o bilhete é apagado depois de usado');
  ok(await t.p.locator('#entradaBtn').count() === 1, 'a mesa tem o botão "Tela de entrada"');
  await Promise.all([t.p.waitForURL(/entrada\.html/), t.p.evaluate(() => document.getElementById('entradaBtn').click())]);
  await t.p.waitForTimeout(700);
  ok(await t.p.locator('.porta[aria-pressed=true] .tit').innerText() === 'Grupos', 'voltando à entrada, abre em Grupos');
  ok(await t.p.locator('.av.continuar').count() === 1, 'a campanha criada aparece para continuar');
  await t.c.close();

  // 5. Larguras: nada cortado na horizontal, e o celular com alvos de toque de 44 px
  for (const [w, h, nome] of [[1920, 1080, '1920'], [2560, 1080, '2560-ultrawide'], [1440, 900, '1440'], [390, 844, '390-celular']]) {
    t = await novo(w, h, semente);
    const m = await t.p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
    ok(m.sw <= m.iw + 1, nome + ': sem rolagem lateral (' + m.sw + ' de ' + m.iw + ')');
    if (w < 760) {
      const menor = await t.p.evaluate(() => Math.min(...[...document.querySelectorAll('button,input')].filter(e => !e.disabled && e.offsetParent).map(e => e.getBoundingClientRect().height)));
      ok(menor >= 44, nome + ': alvo de toque mínimo ' + Math.round(menor) + 'px');
    } else {
      const fora = await t.p.evaluate(() => [...document.querySelectorAll('.porta,.faixa,.codigo,.topo')].filter(e => { const r = e.getBoundingClientRect(); return r.bottom > innerHeight + 1 || r.right > innerWidth + 1 }).map(e => e.className));
      ok(fora.length === 0, nome + ': tudo dentro da tela ' + fora.join(','));
      const bate = await t.p.evaluate(() => { const r = document.querySelector('.rodape').getBoundingClientRect();
        return [...document.querySelectorAll('.av, .av *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.height && !(b.right <= r.left || b.left >= r.right || b.bottom <= r.top || b.top >= r.bottom) }).length });
      ok(bate === 0, nome + ': o rodapé não cobre nenhuma aventura (' + bate + ')');
    }
    if (sem) await t.p.screenshot({ path: path.join(sem, 'entrada-' + nome + '.png'), fullPage: w < 760 });
    await t.c.close();
  }
  await br.close(); srv.close();
  console.log(fail ? fail + ' FALHA(S)' : 'tudo certo'); process.exit(fail ? 1 : 0);
})();
