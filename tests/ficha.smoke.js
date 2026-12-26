// Fumaça da ficha pronta e fixa no navegador (mesa e celular), com heróis de MENTIRA. Só desenvolvimento.
// Rodar: NODE_PATH=$(npm root -g) node tests/ficha.smoke.js
const { chromium } = require('playwright');
const fs = require('fs'), vm = require('vm'), path = require('path'), http = require('http'), os = require('os');
const { webcrypto } = require('node:crypto');
const root = path.join(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end() } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d) } }) });
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++ };
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const heroi = (nome, i) => ({ nome, jogadora: 'J' + i, especie: 'Gata', classe: 'Arqueira', retrato: PNG, nivel: 1,
  atributos: { F: 0, H: 3, R: 2, A: 0, PdF: 2 }, pv: { atual: 10, max: 10 }, pm: { atual: 10, max: 10 },
  ataque_basico: { nome: 'Arco', tipo: 'distancia', atributo: 'PdF', custo_pm: 0, dano: 'PdF + 2 = 4' },
  truques: [{ nome: 'Olho de Gato', pm: 1, efeito: 'Enxerga no escuro' }, { nome: 'Salto Grande', pm: 4, efeito: 'Pula longe' }],
  equipamento: [{ item: 'Capa', nota: 'Verde' }], status: { condicoes: ['Curiosa'] }, personalidade: 'Calma.', motivo_inicial: 'Achou um mapa.' });

(async () => {
  const ctxC = vm.createContext({ console, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array });
  vm.runInContext(fs.readFileSync(path.join(root, 'jogadores.js'), 'utf8') + fs.readFileSync(path.join(root, 'campanha-pack.js'), 'utf8') + '\n;this.C={PACK_FORMAT,fichaValida};', ctxC);
  const pack = { formato: ctxC.C.PACK_FORMAT, v: 1, id: 'fixa1', nome: 'Campanha de mentira', cenas: [{ n: 1, nome: 'Cena 1', imagem: PNG }], herois: ['Ana', 'Bia', 'Caio', 'Dani'].map(heroi) };
  const file = path.join(os.tmpdir(), 'campanha-fixa-mentira.json'); fs.writeFileSync(file, JSON.stringify(pack));
  await new Promise(r => srv.listen(0, r));
  const base = 'http://localhost:' + srv.address().port;
  const br = await chromium.launch();

  // ── Mesa ──
  const pg = await br.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const ctxR = vm.createContext({ localStorage: { getItem: () => null } });
  vm.runInContext(fs.readFileSync(path.join(root, 'jogadores.js'), 'utf8') + fs.readFileSync(path.join(root, 'rules.js'), 'utf8') + ';this.fresh=fresh;', ctxR);
  await pg.addInitScript(j => { if (!sessionStorage.getItem('s')) { localStorage.setItem('rpg3dt.v1', j); sessionStorage.setItem('s', '1') } }, JSON.stringify(ctxR.fresh(4)));
  await pg.goto(base + '/index.html'); await pg.waitForTimeout(900);
  const [chooser] = await Promise.all([pg.waitForEvent('filechooser'), pg.evaluate(() => document.getElementById('packOpen').click())]);
  await chooser.setFiles(file); await pg.waitForTimeout(1200);
  ok(await pg.evaluate(() => state.players.map(p => p.name).join()) === 'Ana,Bia,Caio,Dani', 'a mesa nasce com os 4 heróis do arquivo');
  ok(await pg.evaluate(() => state.players.every(p => p.locked && p.ficha && p.ficha.fixa && p.hp === 10 && p.mp === 10 && p.attrs.H === 3)), 'fichas prontas, travadas, com atributos, Vida e Mana');
  ok(await pg.evaluate(() => sheetRefs.every(R => R.btnEdit.hidden && R.btnDone.hidden && R.ptsWrap.hidden)), 'sem tela de criar nem Editar ficha');
  await pg.evaluate(() => openSheet(2)); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => document.querySelectorAll('.bs-trick').length) === 2, 'a ficha grande lista os truques');
  ok(await pg.evaluate(() => document.querySelector('.bs-ficha').textContent.includes('Capa')), 'a ficha grande mostra o equipamento');
  await pg.locator('.bs-trick').first().click(); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => state.players[2].mp) === 9, 'usar o truque gasta a Mana dele');
  ok(await pg.evaluate(() => /usou Olho de Gato/.test(state.history[state.history.length - 1].note)), 'e aparece no histórico');
  ok(await pg.evaluate(() => document.querySelector('.bs-trick:nth-child(2)').disabled === false), 'truque de 4 Mana ainda dá com 9 de Mana');
  await pg.evaluate(() => { state.players[2].mp = 3; renderSheets(); openSheet(2) }); await pg.waitForTimeout(400);
  ok(await pg.evaluate(() => document.querySelectorAll('.bs-trick')[1].disabled), 'sem Mana suficiente o truque fica desligado');
  ok(await pg.evaluate(() => { const v = state.players[2].mp; return useTrick(2, 1) === false && state.players[2].mp === v }), 'usar assim mesmo não gasta nada');
  await pg.reload(); await pg.waitForTimeout(900);
  ok(await pg.evaluate(() => state.players[0].ficha && state.players[0].ficha.classe === 'Arqueira' && state.players[0].locked), 'depois de recarregar, a ficha continua pronta e fixa');
  ok(errs.length === 0, 'sem erros na mesa ' + errs.join('|'));

  // ── Celular ──
  const mesaFx = f => ({ v: 1, seq: 1, code: 'ABCD', rolling: false, campaign: 'x', scene: 1, sceneName: '', active: 0, attribute: 'H', count: 1, free: false, sides: 6, die: 6, diff: 0, diffMode: 0, fagulhas: 0, extraDie: 0, budget: 7,
    enemy: { on: false, name: '', hp: 0, max: 0, def: 0 }, history: [],
    players: ['Ana', 'Bia'].map((n, i) => ({ name: n, attrs: { F: 0, H: 3, R: 2, A: 0, PdF: 2 }, hp: 10, mp: i ? 2 : 10, max: 10, items: '', notes: '', locked: true, rested: false, ficha: i === 0 || i === 1 ? f : null })) });
  const ficha = ctxC.C.fichaValida(heroi('Ana', 0));
  for (const [seat, label] of [[0, 'com Mana'], [1, 'com pouca Mana']]) {
    const ph = await br.newPage({ viewport: { width: 390, height: 844 } });
    const pe = []; ph.on('pageerror', e => pe.push(e.message));
    await ph.addInitScript(s => { window.__S = s; window.__sent = []; Object.defineProperty(window, 'MarzNet', { configurable: true, set() {}, get() { return { cleanCode: c => String(c || '').toUpperCase().slice(0, 4), isCloud: () => false, join: (code, evs, cb, st) => { setTimeout(() => { st && st('online'); cb('__joined'); cb('state', window.__S) }, 50); return { send: (ev, a) => window.__sent.push(a), close() {}, mode: 'local' } } } } }) }, mesaFx(JSON.parse(JSON.stringify(ficha))));
    await ph.goto(base + '/ficha.html?sala=ABCD&j=' + seat); await ph.waitForTimeout(800);
    await ph.evaluate(() => openDrawer('ficha')); await ph.waitForTimeout(400);
    ok(await ph.evaluate(() => document.querySelectorAll('#fx button').length) === 2, `celular (${label}): lista os truques`);
    ok(await ph.evaluate(() => /Capa/.test(document.getElementById('fx').textContent) && /Arco/.test(document.getElementById('fx').textContent)), `celular (${label}): mostra ataque básico e equipamento`);
    ok(await ph.evaluate(() => document.getElementById('editB').hidden), `celular (${label}): sem Editar ficha`);
    ok(await ph.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `celular (${label}): nada passa da largura`);
    const off = await ph.evaluate(() => [...document.querySelectorAll('#fx button')].map(b => b.disabled));
    ok(JSON.stringify(off) === JSON.stringify(seat ? [false, true] : [false, false]), `celular (${label}): truque sem Mana suficiente fica desligado (${off})`);
    await ph.locator('#fx button').first().click(); await ph.waitForTimeout(300);
    ok(await ph.evaluate(s => window.__sent.some(a => a.t === 'trick' && a.n === 0 && a.p === s), seat), `celular (${label}): tocar manda o truque certo para a mesa`);
    ok(pe.length === 0, `celular (${label}): sem erros ` + pe.join('|'));
    await ph.close();
  }
  await br.close(); srv.close();
  console.log(fail ? `${fail} FALHAS` : 'tudo certo'); process.exit(fail ? 1 : 0);
})();
