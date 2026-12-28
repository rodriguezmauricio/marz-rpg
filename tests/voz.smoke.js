// Fumaça da narração do livro-jogo, no navegador, com roteiro e clipes de MENTIRA (tons de ffmpeg). Só desenvolvimento.
// Rodar: NODE_PATH=$(npm root -g) node tests/voz.smoke.js   (precisa de ffmpeg)
const { chromium } = require('playwright');
const fs = require('fs'), vm = require('vm'), path = require('path'), http = require('http'), os = require('os');
const { execFileSync } = require('child_process');
const { webcrypto } = require('node:crypto');
const root = path.join(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end() } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d) } }) });
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++ };
const ctxC = vm.createContext({ console, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array });
vm.runInContext(['jogadores.js', 'livro.js', 'voz.js', 'campanha-pack.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n') + '\n;this.C={sealLivro,sealVoz,vzMontar,lvValido,PACK_FORMAT};', ctxC);
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const FRASE = 'palavra de teste';
const roteiro = {
  formato: 'marzrpg-roteiro', id: 'sessao-voz', sessao: 1, titulo: 'Mentira', marcas_iniciais: [],
  cenas: [
    { id: 'c1', titulo: 'Um', imagem: 'cena-01', texto: 'Primeira cena de mentira.',
      tocaveis: [{ id: 'pedra', rotulo: 'A pedra', texto: 'Uma pedra de mentira.', efeitos: [{ marca: 'viu_pedra' }] }],
      acoes: [], sai_se: { marca: 'viu_pedra' }, regra_de_saida: { vai_para: 'c2', texto_ao_abrir: 'A porta se abre.' } },
    { id: 'c2', titulo: 'Dois', imagem: 'cena-02', texto: 'Segunda cena de mentira.', acoes: [], seguir_manual: true, regra_de_saida: { vai_para: 'fim_s1' } }],
  fim_da_sessao: { id: 'fim_s1', resumo_para_proxima_vez: 'resumo secreto' }, tabelas: {},
};
// Um tom por clipe; o da pedra dura 4 s para provar que a cena espera a voz acabar antes de sair sozinha.
const tom = (seg, hz) => execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `sine=frequency=${hz}:duration=${seg}`, '-ac', '1', '-ar', '24000', '-b:a', '32k', '-f', 'mp3', '-']).toString('base64');
const CL = { 'c1.texto': tom(0.6, 300), 'c1.tocavel.pedra': tom(4, 400), 'c1.abrir': tom(0.6, 500), 'c2.texto': tom(0.6, 600), 'fim.resumo': tom(0.6, 700) };
(async () => {
  const rotV = ctxC.C.lvValido(JSON.parse(JSON.stringify(roteiro)));
  const m = ctxC.C.vzMontar(rotV, Object.entries(CL).map(([id, b64]) => ({ id, b64 })));
  ok(m.faltam.length === 0 && m.sobram.length === 0 && !m.voz.clipes.includes(CL['fim.resumo']), 'montar: nada falta, nada sobra e o resumo fica de fora');
  const selado = await ctxC.C.sealLivro(JSON.parse(JSON.stringify(roteiro)), FRASE);
  const vozSel = await ctxC.C.sealVoz(m.voz, FRASE);
  const pack = { formato: ctxC.C.PACK_FORMAT, v: 1, id: 'mentira-voz', nome: 'Campanha de mentira',
    cenas: [{ n: 1, nome: 'Um', imagem: PNG }, { n: 2, nome: 'Dois', imagem: PNG }], herois: [], livro: { selado, voz: { selado: vozSel } } };
  const file = path.join(os.tmpdir(), 'campanha-voz-mentira.json'); fs.writeFileSync(file, JSON.stringify(pack));
  const bruto = fs.readFileSync(file, 'utf8');
  ok(!bruto.includes(CL['c1.texto'].slice(0, 60)) && !bruto.includes('Primeira cena'), 'o arquivo não entrega nem o texto nem o áudio');

  await new Promise(r => srv.listen(0, r));
  const url = 'http://localhost:' + srv.address().port + '/index.html';
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await br.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const ctxR = vm.createContext({ localStorage: { getItem: () => null } });
  vm.runInContext(fs.readFileSync(path.join(root, 'jogadores.js'), 'utf8') + fs.readFileSync(path.join(root, 'rules.js'), 'utf8') + ';this.fresh=fresh;', ctxR);
  const st = ctxR.fresh(4); ['Ana', 'Bia', 'Caio', 'Dani'].forEach((n, i) => { const p = st.players[i]; p.name = n; p.locked = true; p.attrs = { F: 1, H: 1, R: 2, A: 0, PdF: 1 }; p.hp = 10; p.mp = 10 });
  await pg.addInitScript(j => {
    if (!sessionStorage.getItem('s')) { localStorage.setItem('rpg3dt.v1', j); sessionStorage.setItem('s', '1') }
    // Espia o player: guarda a ordem dos clipes tocados e quando cada um terminou (os tons são distintos pela duração).
    window.__tocou = []; window.__fim = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__tocou.push(this.src); this.addEventListener('ended', () => window.__fim.push(this.src), { once: true }); return play.call(this) };
  }, JSON.stringify(st));
  await pg.goto(url); await pg.waitForTimeout(900);
  const [chooser] = await Promise.all([pg.waitForEvent('filechooser'), pg.evaluate(() => document.getElementById('packOpen').click())]);
  await chooser.setFiles(file); await pg.waitForTimeout(1200);

  await pg.evaluate(() => document.getElementById('livroBtn').click()); await pg.waitForTimeout(300);
  await pg.locator('.pkBox input').fill(FRASE); await pg.getByRole('button', { name: 'Abrir', exact: true }).click(); await pg.waitForTimeout(3500);
  ok(await pg.evaluate(() => document.getElementById('app').classList.contains('lvOn')), 'a palavra abre o livro');
  ok(await pg.evaluate(() => window.__tocou.length === 1), 'o texto da primeira cena toca sozinho (1 clipe)');
  ok(await pg.evaluate(() => window.__fim.length === 1), 'o clipe da cena chega ao fim (o áudio decodifica de verdade)');
  ok(await pg.locator('.lvvoz .lvvb').count() === 2, 'aparecem o botão da narração e "Ouvir de novo"');

  await pg.getByRole('button', { name: 'Ouvir de novo' }).click(); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => window.__tocou.length === 2 && window.__tocou[1] === window.__tocou[0]), '"Ouvir de novo" repete o clipe da cena');
  await pg.waitForTimeout(900);

  // Desliga: nada toca ao tocar na pedra. Liga de novo e toca.
  await pg.locator('.lvvoz .lvvb').first().click();
  ok(await pg.locator('.lvvoz .lvvb').count() === 1 && (await pg.locator('.lvvoz .lvvb').first().getAttribute('aria-pressed')) === 'false', 'desligada: só sobra o botão para ligar');
  await pg.locator('.lvvoz .lvvb').first().click();
  ok(await pg.evaluate(() => localStorage.getItem('marzrpg.voz')) === '1', 'a escolha de ligar fica guardada no navegador');
  await pg.waitForTimeout(900);

  const antes = await pg.evaluate(() => window.__tocou.length);
  await pg.getByRole('button', { name: /Escolhas/ }).click(); await pg.getByRole('tab', { name: 'Olhar' }).click();
  const t0 = Date.now(); await pg.getByRole('button', { name: 'A pedra' }).click(); await pg.waitForTimeout(300);
  ok(await pg.evaluate(a => window.__tocou.length === a + 1, antes), 'tocar na pedra toca o clipe da pedra');
  await pg.waitForTimeout(3300 - (Date.now() - t0));
  ok((await pg.locator('#lvHist .lvk').textContent()).startsWith('Cena 1'), 'a saída automática espera a voz acabar (aos 3,3 s ainda é a cena 1)');
  await pg.waitForTimeout(2600);
  ok((await pg.locator('#lvHist .lvk').textContent()).startsWith('Cena 2'), 'quando a voz acaba, a cena sai sozinha');
  await pg.waitForTimeout(600);
  const ordem = await pg.evaluate(() => window.__tocou.slice(-3));
  ok(ordem.length === 3 && new Set(ordem).size === 3, '"A porta se abre" e depois o texto da cena 2, cada um no seu clipe: ' + ordem.length + ' clipes novos');

  // Recarrega: o livro continua e a voz vem do navegador (sem digitar a palavra de novo).
  await pg.reload(); await pg.waitForTimeout(1500);
  ok(await pg.evaluate(() => document.getElementById('app').classList.contains('lvOn')), 'depois de recarregar o livro volta sozinho');
  ok(await pg.locator('.lvvoz .lvvb').count() >= 1, 'e a narração também (guardada no navegador)');
  ok(errs.length === 0, 'sem erros na página' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await br.close(); srv.close();
  console.log(fail ? `\n${fail} FALHA(S)` : '\ntudo certo'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
