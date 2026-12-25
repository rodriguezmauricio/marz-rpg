// Fumaça no navegador da barra de heróis (só desenvolvimento, não roda no CI).
// Rodar: NODE_PATH=$(npm root -g) node tests/herois.smoke.js   (precisa do Playwright e do Chromium)
const { chromium } = require('playwright');
const fs = require('fs'), vm = require('vm'), path = require('path'), http = require('http');
const root = path.join(__dirname, '..');
const ctx = vm.createContext({ localStorage: { getItem: () => null } });
vm.runInContext(fs.readFileSync(path.join(root, 'rules.js'), 'utf8') + ';this.fresh=fresh;', ctx);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end() } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d) } }) });
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++ };
(async () => {
  await new Promise(r => srv.listen(0, r));
  const url = 'http://localhost:' + srv.address().port + '/index.html';
  const br = await chromium.launch();
  for (const n of [2, 4]) {
    const pg = await br.newPage({ viewport: { width: 1920, height: 1080 } });
    const errs = []; pg.on('pageerror', e => errs.push(e.message));
    const st = ctx.fresh(n); st.players.forEach((p, i) => { p.name = 'J' + i; p.locked = true; if (i === 2) p.hp = 0 });
    await pg.addInitScript(j => { if (!sessionStorage.getItem('s')) { localStorage.setItem('rpg3dt.v1', j); sessionStorage.setItem('s', '1') } }, JSON.stringify(st));
    await pg.goto(url); await pg.waitForTimeout(1000);
    const hero = await pg.evaluate(() => document.getElementById('app').classList.contains('hero'));
    ok(hero === (n > 2), `${n} jogadores: barra de heróis ${n > 2 ? 'ligada' : 'desligada'}`);
    if (n > 2) {
      ok(await pg.locator('#heroBar .hcard').count() === n, 'um painel por jogador');
      ok(await pg.locator('#heroBar .hcard.down').count() === 1, 'um caído com Reanimar: ' + await pg.locator('#heroBar .hrevive').count());
      await pg.locator('#heroBar .hcard').nth(3).click();
      ok(await pg.evaluate(() => state.active) === 3, 'clicar no painel dá a vez');
      ok(await pg.locator('#heroBar .hcard.active').count() === 1, 'só um painel na vez');
      await pg.getByRole('button', { name: 'Ficha', exact: true }).click(); await pg.waitForTimeout(500);
      ok(await pg.evaluate(() => mpShowcaseOpen()) === 3, 'Ficha abre a ficha grande de quem está na vez');
    }
    ok(errs.length === 0, 'sem erros de script ' + errs.join('|'));
    await pg.close();
  }
  {
    const pg = await br.newPage({ viewport: { width: 1920, height: 1080 } });
    await pg.goto(url); await pg.waitForTimeout(800);
    await Promise.all([pg.waitForNavigation(), pg.evaluate(() => marzCampaigns.create(false, 4))]);
    await pg.waitForTimeout(1200);
    ok(await pg.evaluate(() => state.players.length) === 4, 'Nova campanha a 4 abre com 4 jogadores');
    ok(await pg.evaluate(() => document.getElementById('app').classList.contains('hero')), 'e já com a barra de heróis');
    await pg.close();
  }
  await br.close(); srv.close(); process.exit(fail ? 1 : 0);
})();
