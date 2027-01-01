// Fumaça de cena selada que o livro da sessão abre sozinho quando o grupo chega nela (e o aviso de cena selada quando o livro não tem a palavra), no navegador, com roteiro e heróis de MENTIRA. Só desenvolvimento.
// Rodar: NODE_PATH=$(npm root -g) node tests/livro-selada.smoke.js
const { chromium } = require('playwright');
const fs = require('fs'), vm = require('vm'), path = require('path'), http = require('http'), os = require('os');
const { webcrypto } = require('node:crypto');
const root = path.join(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end() } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d) } }) });
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++ };
const ctxC = vm.createContext({ console, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array });
vm.runInContext(['jogadores.js', 'livro.js', 'campanha-pack.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n') + '\n;this.C={sealLivro,PACK_FORMAT,sealScene};', ctxC);
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const FRASE = 'palavra de teste';
const LONGO = 'Uma frase de mentira que abre a cena com calma, e depois outra frase de mentira que segue o fio sem pressa. Aqui mora a palavra de mentira que o livro destaca, e logo adiante uma coisa pequena e estranha de mentira brilha no canto. ' +
  'O vento de mentira passa devagar entre os heróis de mentira, e cada um percebe algo diferente: um cheiro, um som, um calor. Na ponta do pátio há a segunda mentira que também se destaca, e o chão de mentira parece respirar. ' +
  'Ninguém tem pressa de mentira nenhuma, porque o pátio inteiro é feito de mentira e de luz mansa, e o texto continua um pouco mais só para ficar bem comprido como os de verdade ficam.';

const SELO = 'selo de mentira';
const livro = liberar => ({
  formato: 'marzrpg-roteiro', sessao: 2, titulo: 'Mentira', ...(liberar ? { liberar_cenas: { 2: SELO } } : {}),
  cenas: [
    { id: 'c1', titulo: 'T1', imagem: 'cena-01', lugar: 'Lugar Um', texto: 'Texto de mentira um.', acoes: [], seguir_manual: true, regra_de_saida: { vai_para: 'c2' } },
    { id: 'c2', titulo: 'T2', imagem: 'cena-02', lugar: 'Lugar Dois', texto: 'Texto de mentira dois.', acoes: [], seguir_manual: true, regra_de_saida: { vai_para: 'fim_s2' } }],
  fim_da_sessao: { id: 'fim_s2', resumo_para_proxima_vez: 'resumo' }, tabelas: {},
});
(async () => {
  const selada = await ctxC.C.sealScene({ nome: 'Nome secreto de mentira', imagem: PNG, nota: '', ancoras: { ana: [20, 70], caio: [60, 70] } }, SELO);
  const mkPack = async (id, liberar) => ({ formato: ctxC.C.PACK_FORMAT, v: 1, id, nome: 'Campanha de mentira',
    cenas: [{ n: 1, nome: 'Um', imagem: PNG }, { n: 2, selada }], herois: [], livro: { selado: await ctxC.C.sealLivro(livro(liberar), FRASE) } });
  const fA = path.join(os.tmpdir(), 'campanha-selada-a.json'), fB = path.join(os.tmpdir(), 'campanha-selada-b.json');
  fs.writeFileSync(fA, JSON.stringify(await mkPack('mentira-selada-a', true))); fs.writeFileSync(fB, JSON.stringify(await mkPack('mentira-selada-b', false)));
  await new Promise(r => srv.listen(0, r));
  const url = 'http://localhost:' + srv.address().port + '/index.html';
  const br = await chromium.launch();
  const ctxR = vm.createContext({ localStorage: { getItem: () => null } });
  vm.runInContext(fs.readFileSync(path.join(root, 'jogadores.js'), 'utf8') + fs.readFileSync(path.join(root, 'rules.js'), 'utf8') + ';this.fresh=fresh;', ctxR);
  const st = ctxR.fresh(4); ['Ana', 'Bia', 'Caio', 'Dani'].forEach((n, i) => { const p = st.players[i]; p.name = n; p.locked = true; p.attrs = { F: 1, H: 1, R: 2, A: 0, PdF: 1 }; p.hp = 10; p.mp = 10 });
  const rodar = async (file, rotulo, depois) => {
    const pg = await br.newPage({ viewport: { width: 1920, height: 1080 } });
    const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.addInitScript(j => { if (!sessionStorage.getItem('s')) { localStorage.setItem('rpg3dt.v1', j); sessionStorage.setItem('s', '1') } }, JSON.stringify(st));
    await pg.goto(url); await pg.waitForTimeout(900);
    const [chooser] = await Promise.all([pg.waitForEvent('filechooser'), pg.evaluate(() => document.getElementById('packOpen').click())]);
    await chooser.setFiles(file); await pg.waitForTimeout(1200);
    await pg.evaluate(() => document.getElementById('livroBtn').click()); await pg.waitForTimeout(300);
    await pg.locator('.pkBox input').fill(FRASE); await pg.getByRole('button', { name: 'Abrir', exact: true }).click(); await pg.waitForTimeout(1800);
    await pg.getByRole('button', { name: 'Escolhas ▸' }).click(); await pg.waitForTimeout(200);
    await pg.getByRole('button', { name: 'Seguir ▸' }).click(); await pg.waitForTimeout(1800);
    await depois(pg);
    ok(errs.length === 0, rotulo + ': sem erro na página' + (errs.length ? ': ' + errs.join(' | ') : ''));
    await pg.close();
  };
  await rodar(fA, 'livro com a palavra da cena', async pg => {
    ok(await pg.locator('#lvHist .lvk').textContent() === 'Lugar Dois · Sessão 2', 'chegou na cena selada');
    ok(await pg.evaluate(() => !document.getElementById('modal').open), 'o aviso "cena selada" não aparece: o livro abriu a cena sozinho');
    ok(await pg.evaluate(() => document.getElementById('sceneName').textContent) === 'Nome secreto de mentira', 'a cena abriu com o nome dela');
    ok(await pg.evaluate(() => state.scene === 2), 'a imagem trocou para a cena 2');
  });
  await rodar(fB, 'livro sem a palavra da cena', async pg => {
    ok(await pg.locator('#lvHist .lvk').textContent() === 'Lugar Dois · Sessão 2', 'chegou na cena selada');
    ok(await pg.evaluate(() => document.getElementById('modal').open && document.querySelector('#modal h3').textContent === 'Cena 2 selada'), 'sem a palavra no livro, o mestre ainda vê o aviso de cena selada');
  });
  await br.close(); srv.close(); console.log(fail ? fail + ' FALHAS' : 'tudo certo'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
