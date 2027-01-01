// Fumaça de várias sessões no mesmo arquivo (uma palavra por sessão, lista no diálogo, retomar a sessão certa), no navegador, com roteiro e heróis de MENTIRA. Só desenvolvimento.
// Rodar: NODE_PATH=$(npm root -g) node tests/livro-sessoes-pack.smoke.js
const { chromium } = require('playwright');
const fs = require('fs'), vm = require('vm'), path = require('path'), http = require('http'), os = require('os');
const { webcrypto } = require('node:crypto');
const root = path.join(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end() } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d) } }) });
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++ };
const ctxC = vm.createContext({ console, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array });
vm.runInContext(['jogadores.js', 'livro.js', 'campanha-pack.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n') + '\n;this.C={sealLivro,PACK_FORMAT};', ctxC);
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const FRASE = 'palavra de teste';
const LONGO = 'Uma frase de mentira que abre a cena com calma, e depois outra frase de mentira que segue o fio sem pressa. Aqui mora a palavra de mentira que o livro destaca, e logo adiante uma coisa pequena e estranha de mentira brilha no canto. ' +
  'O vento de mentira passa devagar entre os heróis de mentira, e cada um percebe algo diferente: um cheiro, um som, um calor. Na ponta do pátio há a segunda mentira que também se destaca, e o chão de mentira parece respirar. ' +
  'Ninguém tem pressa de mentira nenhuma, porque o pátio inteiro é feito de mentira e de luz mansa, e o texto continua um pouco mais só para ficar bem comprido como os de verdade ficam.';

const FRASE2 = 'outra palavra de teste';
const livro = (n, titulo) => ({
  formato: 'marzrpg-roteiro', sessao: n, titulo: 'Mentira ' + n,
  cenas: [{ id: 's' + n + 'c1', titulo: 'T', imagem: 'cena-01', lugar: 'Lugar ' + titulo, texto: 'Texto de mentira da sessão ' + n + '.', acoes: [], seguir_manual: true, regra_de_saida: { vai_para: 'fim_s' + n } }],
  fim_da_sessao: { id: 'fim_s' + n, resumo_para_proxima_vez: 'resumo' }, tabelas: {},
});
(async () => {
  const s1 = await ctxC.C.sealLivro(livro(1, 'Um'), FRASE), s2 = await ctxC.C.sealLivro(livro(2, 'Dois'), FRASE2);
  const pack = { formato: ctxC.C.PACK_FORMAT, v: 1, id: 'mentira-varias', nome: 'Campanha de mentira',
    cenas: [{ n: 1, nome: 'Um', imagem: PNG, ancoras: { ana: [15, 78], bia: [38, 80], caio: [62, 78], dani: [85, 80] } }], herois: [], livro: { selado: s1 }, livros: [{ sessao: 2, selado: s2 }] };
  const file = path.join(os.tmpdir(), 'campanha-livro-mentira-varias.json'); fs.writeFileSync(file, JSON.stringify(pack));
  await new Promise(r => srv.listen(0, r));
  const url = 'http://localhost:' + srv.address().port + '/index.html';
  const br = await chromium.launch();
  const pg = await br.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const ctxR = vm.createContext({ localStorage: { getItem: () => null } });
  vm.runInContext(fs.readFileSync(path.join(root, 'jogadores.js'), 'utf8') + fs.readFileSync(path.join(root, 'rules.js'), 'utf8') + ';this.fresh=fresh;', ctxR);
  const st = ctxR.fresh(4); ['Ana', 'Bia', 'Caio', 'Dani'].forEach((n, i) => { const p = st.players[i]; p.name = n; p.locked = true; p.attrs = { F: 1, H: 1, R: 2, A: 0, PdF: 1 }; p.hp = 10; p.mp = 10 });
  await pg.addInitScript(j => { if (!sessionStorage.getItem('s')) { localStorage.setItem('rpg3dt.v1', j); sessionStorage.setItem('s', '1') } }, JSON.stringify(st));
  await pg.goto(url); await pg.waitForTimeout(900);
  const [chooser] = await Promise.all([pg.waitForEvent('filechooser'), pg.evaluate(() => document.getElementById('packOpen').click())]);
  await chooser.setFiles(file); await pg.waitForTimeout(1200);
  const T = f => pg.evaluate(f);
  const abrirDialogo = async () => { await pg.evaluate(() => document.getElementById('livroBtn').click()); await pg.waitForTimeout(400) };
  const palavra = async (w, nome = 'Abrir') => { await pg.locator('.pkBox input').last().fill(w); await pg.getByRole('button', { name: nome, exact: true }).click(); await pg.waitForTimeout(1500) };

  ok(await T(() => !document.getElementById('livroBtn').hidden), 'o botão do livro aparece com livros no arquivo');
  await abrirDialogo();
  await palavra('palavra errada');
  ok((await pg.locator('.pkMsg').textContent()) === 'Palavra errada.', 'palavra que não abre nenhuma sessão: "Palavra errada."');
  await palavra(FRASE2);   // a palavra da sessão 2 abre a sessão 2 mesmo sem a 1 ter aberto
  ok(await pg.locator('#lvHist .lvk').textContent() === 'Lugar Dois · Sessão 2', 'a palavra da sessão 2 abre a sessão 2');
  ok(await T(() => state.livro.id === 'sessao2'), 'o estado guardado é o da sessão 2');
  await T(() => marzLivro.pausar()); await pg.waitForTimeout(200);

  await abrirDialogo();
  ok(await pg.locator('.pkBox h4').count() === 1 && (await pg.locator('.pkBox h4').textContent()) === 'Sessão 2' && (await pg.locator('.pkBox').textContent()).includes('Continuar'), 'com a sessão 2 aberta o diálogo mostra "Sessão 2" com Continuar');
  ok((await pg.locator('.pkBox').textContent()).includes('Outra sessão? Digite a palavra dela.'), 'e pede a palavra da outra');
  await palavra(FRASE);
  ok(await pg.locator('#lvHist .lvk').textContent() === 'Lugar Um · Sessão 1', 'a palavra da sessão 1 abre a sessão 1 (pausando a 2)');
  ok(await T(() => state.livro.id === 'sessao'), 'o estado agora é o da sessão 1');

  await pg.reload(); await pg.waitForTimeout(1800);
  ok(await pg.locator('#lvHist .lvk').textContent() === 'Lugar Um · Sessão 1', 'recarregar volta para a sessão que estava aberta');

  await T(() => marzLivro.pausar()); await abrirDialogo();
  ok(await pg.locator('.pkBox h4').count() === 2, 'com as duas abertas o diálogo lista Sessão 1 e Sessão 2');
  ok(!(await pg.locator('.pkBox').textContent()).includes('Digite a palavra'), 'sem palavra a pedir quando todas já abriram');
  await pg.locator('.lvlivro', { hasText: 'Sessão 2' }).getByRole('button', { name: 'Começar' }).click(); await pg.waitForTimeout(600);
  ok(await pg.locator('#lvHist .lvk').textContent() === 'Lugar Dois · Sessão 2', 'Começar na sessão 2 abre a sessão 2');
  await pg.reload(); await pg.waitForTimeout(1800);
  ok(await pg.locator('#lvHist .lvk').textContent() === 'Lugar Dois · Sessão 2', 'recarregar volta para a sessão 2, não para a 1');
  ok(errs.length === 0, 'sem erro na página' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await br.close(); srv.close(); console.log(fail ? fail + ' FALHAS' : 'tudo certo'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
