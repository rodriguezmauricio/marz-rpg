// Fumaça do celular (ficha.html) com 4 jogadores, largura de celular. Só desenvolvimento.
// Rodar: NODE_PATH=$(npm root -g) node tests/celular.smoke.js
const { chromium } = require('playwright');
const fs = require('fs'), vm = require('vm'), path = require('path'), http = require('http');
const root = path.join(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end() } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d) } }) });
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++ };
const mesa = names => ({ v: 1, seq: 1, code: 'ABCD', rolling: false, campaign: 'x', scene: 1, sceneName: '', active: 0, attribute: 'H', count: 1, free: false, sides: 6, die: 6, diff: 0, diffMode: 0, fagulhas: 2, extraDie: 0, budget: 7,
  enemy: { on: false, name: '', hp: 0, max: 0, def: 0 }, history: [],
  players: names.map((n, i) => ({ name: n, attrs: { F: 1, H: 2, R: 2, A: 1, PdF: 1 }, hp: i === 2 ? 0 : (i === 1 ? 3 : 10), mp: 6, max: 10, items: '', notes: '', locked: true, rested: false })) });
(async () => {
  await new Promise(r => srv.listen(0, r));
  const url = 'http://localhost:' + srv.address().port + '/ficha.html?sala=ABCD';
  const br = await chromium.launch();
  for (const names of [['A', 'B'], ['Ana', 'Bia', 'Caio', 'Dani']]) {
    const n = names.length;
    const pg = await br.newPage({ viewport: { width: 390, height: 844 } });
    const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.addInitScript(s => {
      window.__S = s; window.__sent = [];
      Object.defineProperty(window, 'MarzNet', { configurable: true, set() {}, get() {
        return { cleanCode: c => String(c || '').toUpperCase().slice(0, 4), isCloud: () => false,
          join: (code, evs, cb, st) => { setTimeout(() => { st && st('online'); cb('__joined'); cb('state', window.__S) }, 50); return { send: (ev, a) => window.__sent.push(a), close() {}, mode: 'local' } } } } });
    }, mesa(names));
    await pg.goto(url); await pg.waitForTimeout(700);
    const labels = await pg.evaluate(() => [...document.querySelectorAll('#pickList button')].map(b => b.textContent));
    ok(JSON.stringify(labels) === JSON.stringify(names), `${n} jogadores: escolher quem é, na ordem da mesa (${labels})`);
    await pg.locator('#pickList button').nth(n - 1).click(); await pg.waitForTimeout(400);
    ok(await pg.evaluate(() => document.getElementById('pick').hidden), 'escolheu e a ficha abriu');
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nada passa da largura do celular (390 px)');
    const tilesIn = await pg.evaluate(() => [...document.querySelectorAll('.acts button')].every(b => b.getBoundingClientRect().right <= innerWidth + 1));
    ok(tilesIn, 'os 6 botões de ação cabem na tela');
    if (n > 2) {
      ok(await pg.evaluate(() => !document.getElementById('reviveBtn').hidden && /Caio/.test(document.getElementById('reviveBtn').textContent)), 'Reanimar aparece com o nome de quem caiu');
      await pg.locator('#reviveBtn').click();
      ok(await pg.evaluate(() => window.__sent.some(a => a.t === 'revive' && a.target === 2 && a.p === 3)), 'Reanimar manda o alvo certo');
      await pg.locator('.acts .fag').click(); await pg.waitForTimeout(300);
      ok(await pg.evaluate(() => /Curar 3 de Caio/.test(document.getElementById('dBody').textContent)), 'Fagulha de cura aponta para quem está com menos Vida (o caído)');
    }
    ok(errs.length === 0, 'sem erros de script ' + errs.join('|'));
    await pg.close();
  }
  await br.close(); srv.close(); process.exit(fail ? 1 : 0);
})();
