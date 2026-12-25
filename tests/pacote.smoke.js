// Fumaça do pacote de campanha no navegador, com uma campanha de MENTIRA. Só desenvolvimento.
// Rodar: NODE_PATH=$(npm root -g) node tests/pacote.smoke.js
const { chromium } = require('playwright');
const fs = require('fs'), vm = require('vm'), path = require('path'), http = require('http'), os = require('os');
const { webcrypto } = require('node:crypto');
const root = path.join(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end() } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d) } }) });
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++ };

const ctxC = vm.createContext({ console, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array });
vm.runInContext(fs.readFileSync(path.join(root, 'campanha-pack.js'), 'utf8') + '\n;this.C={sealScene,PACK_FORMAT};', ctxC);
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const SEGREDO = 'ZZ-nome-que-nao-pode-vazar';
(async () => {
  const cenas = [];
  const FERA = { nome: 'Fera ZZ-oculta', def: 11, vida: 17, dano: 4, mp: 3 };
  for (let n = 1; n <= 12; n++) cenas.push(n === 11 || n === 12
    ? { n, selada: await ctxC.C.sealScene({ nome: n === 11 ? SEGREDO : 'Outra surpresa', imagem: PNG, nota: 'n', inimigo: n === 11 ? FERA : null }, n === 11 ? 'lua de teste' : 'sol de teste') }
    : { n, nome: 'Cena de mentira ' + n, imagem: PNG, nota: 'nota ' + n, inimigo: n === 3 ? { nome: 'Sapo de mentira', def: 9, vida: 12, dano: 3, mp: 2 } : null });
  const pack = { formato: ctxC.C.PACK_FORMAT, v: 1, id: 'mentira1', nome: 'Campanha de mentira', cenas, herois: [{ nome: 'Zeca', retrato: PNG }, { nome: 'Zita', retrato: PNG }, { nome: 'Zoe', retrato: PNG }, { nome: 'Zuzu', retrato: PNG }] };
  const file = path.join(os.tmpdir(), 'campanha-mentira.json'); fs.writeFileSync(file, JSON.stringify(pack));
  ok(!fs.readFileSync(file, 'utf8').includes(SEGREDO) && !fs.readFileSync(file, 'utf8').includes('ZZ-oculta'), 'o arquivo da campanha não contém o nome da cena selada nem o do inimigo dela');

  await new Promise(r => srv.listen(0, r));
  const url = 'http://localhost:' + srv.address().port + '/index.html';
  const br = await chromium.launch();
  const pg = await br.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const ctxR = vm.createContext({ localStorage: { getItem: () => null } });
  vm.runInContext(fs.readFileSync(path.join(root, 'jogadores.js'), 'utf8') + fs.readFileSync(path.join(root, 'rules.js'), 'utf8') + ';this.fresh=fresh;', ctxR);
  const st = ctxR.fresh(4); st.players.forEach((p, i) => { p.name = 'J' + i; p.locked = true });
  await pg.addInitScript(j => { if (!sessionStorage.getItem('s')) { localStorage.setItem('rpg3dt.v1', j); sessionStorage.setItem('s', '1') } }, JSON.stringify(st));
  await pg.goto(url); await pg.waitForTimeout(900);

  const [chooser] = await Promise.all([pg.waitForEvent('filechooser'), pg.evaluate(() => document.getElementById('packOpen').click())]);
  await chooser.setFiles(file); await pg.waitForTimeout(1200);
  ok(await pg.evaluate(() => state.pack) === 'mentira1' && await pg.evaluate(() => state.sceneMax) === 12, 'abrir o arquivo liga a campanha e abre para 12 cenas');
  ok(await pg.evaluate(() => document.getElementById('sceneName').textContent) === 'Cena de mentira 1', 'a cena 1 mostra o nome do arquivo');
  ok(await pg.evaluate(() => state.players.every(p => /^data:image/.test(p.png))), 'os retratos dos heróis vêm do arquivo');
  ok(await pg.evaluate(() => state.players.map(p => p.name).join()) === 'J0,J1,J2,J3', 'nomes já escritos na mesa não são trocados');
  ok(await pg.evaluate(() => /Cena de mentira/.test(document.getElementById('scene').textContent)), 'o título da cena aparece na tela (barra de heróis)');
  ok(!(await pg.content()).includes(SEGREDO), 'a tela não entrega o nome da cena selada');

  ok(!(await pg.evaluate(() => state.enemy.on)), 'cena 1 sem inimigo: combate fechado');
  await pg.evaluate(() => setScene(3)); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => { const e = state.enemy; return e.on && e.name === 'Sapo de mentira' && e.def === 9 && e.max === 12 && e.hp === 12 && e.dmg === 3 && e.mpMax === 2 }), 'cena com inimigo abre o combate com os números do arquivo');
  ok(await pg.evaluate(() => document.getElementById('enemyName').value) === 'Sapo de mentira', 'o nome do inimigo aparece no painel');
  await pg.evaluate(() => setScene(4)); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => !state.enemy.on), 'ao ir para uma cena sem inimigo, o combate que a cena anterior abriu fecha');
  await pg.evaluate(() => { setEnemy('lobo'); renderEnemy() }); await pg.evaluate(() => setScene(2)); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => state.enemy.on && state.enemy.preset === 'lobo'), 'combate aberto à mão pelo mestre não é fechado pela troca de cena');
  await pg.evaluate(() => { state.enemy.on = false; renderEnemy() });
  await pg.evaluate(() => setScene(7)); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => state.scene) === 7, 'ir para a cena 7');
  ok(await pg.evaluate(() => /url\(/.test(document.getElementById('background').style.backgroundImage)), 'a imagem da cena vem do arquivo');
  await pg.evaluate(() => setScene(11)); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => state.scene) === 7, 'a cena selada não abre sem a palavra');
  ok(await pg.locator('.pkBox input').count() === 1, 'pede a palavra do mestre');
  await pg.locator('.pkBox input').fill('palavra errada'); await pg.getByRole('button', { name: 'Abrir', exact: true }).click(); await pg.waitForTimeout(900);
  ok(/Palavra errada/.test(await pg.locator('.pkMsg').textContent()), 'palavra errada avisa e não abre');
  ok(await pg.evaluate(() => state.scene) === 7, 'continua na cena 7');
  await pg.locator('.pkBox input').fill('  LUA de teste '); await pg.getByRole('button', { name: 'Abrir', exact: true }).click(); await pg.waitForTimeout(1500);
  ok(await pg.evaluate(() => state.scene) === 11, 'a palavra certa abre e vai para a cena 11');
  ok(await pg.evaluate(() => document.getElementById('sceneName').textContent) === SEGREDO, 'o nome da cena aparece só depois de revelada');
  ok(await pg.evaluate(() => state.enemy.on && state.enemy.name === 'Fera ZZ-oculta' && state.enemy.max === 17), 'o inimigo da cena selada só entra depois da palavra');
  await pg.evaluate(() => setScene(12)); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => state.scene) === 11 && await pg.locator('.pkBox input').count() === 1, 'a palavra de uma cena não abre as outras seladas');
  await pg.evaluate(() => document.getElementById('modal').close());

  await pg.evaluate(() => marzPacote.picker()); await pg.waitForTimeout(200);
  ok(await pg.locator('.pkTile').count() === 12 && await pg.locator('.pkTile.lock').count() === 1, 'a lista mostra 12 cenas e só a 12 ainda selada');
  ok(!(await pg.locator('.pkBox').textContent()).includes('Outra surpresa'), 'a lista não entrega o nome da cena que ainda está selada');
  await pg.locator('.pkTile').nth(1).click(); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => state.scene) === 2, 'tocar numa cena da lista vai até ela');

  await pg.reload(); await pg.waitForTimeout(1500);
  ok(await pg.evaluate(() => state.pack) === 'mentira1' && await pg.evaluate(() => document.getElementById('sceneName').textContent) === 'Cena de mentira 2', 'ao recarregar a campanha volta sozinha do navegador');
  await pg.evaluate(() => setScene(11)); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => state.scene) === 11, 'a cena já revelada continua aberta depois de recarregar');

  await pg.evaluate(() => document.getElementById('packClose').click()); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => state.pack === '' && state.sceneMax === 10 && state.scene <= 10), 'voltar para a Academia limpa o pacote');
  ok(await pg.evaluate(() => document.getElementById('sceneName').textContent) !== 'Cena de mentira 1', 'nomes da Academia de volta');
  ok(errs.length === 0, 'sem erros de script ' + errs.join('|'));
  await br.close(); srv.close(); process.exit(fail ? 1 : 0);
})();
