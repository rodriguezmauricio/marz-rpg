// Fumaça das sessões 2 a 4 na mesa (enigma com pistas, olhar antes, luta só se escolherem lutar, final por escolha, fatos do começo), no navegador, com roteiro e heróis de MENTIRA. Só desenvolvimento.
// Rodar: NODE_PATH=$(npm root -g) node tests/livro-sessoes.smoke.js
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

const roteiro = {
  formato: 'marzrpg-roteiro', sessao: 2, titulo: 'Mentira', fatos_iniciais: ['Ana tem uma vela de mentira.', 'Bia conhece o atalho de mentira.'],
  cenas: [
    { id: 'c1', titulo: 'T1', imagem: 'cena-01', lugar: 'O Salão de Mentira', texto: 'Um salão de mentira, com três portas de mentira.',
      tocaveis: [{ id: 'estante', rotulo: 'A estante', texto: 'A estante de mentira fala de azul.' }, { id: 'placa', rotulo: 'A placa', texto: 'A placa de mentira fala da ponta.' }],
      quebra_cabeca: { pistas: ['Pista de mentira um.', 'Pista de mentira dois.', 'Pista de mentira três.'], em_jogo: 'Vocês têm três portas de mentira. Falta só escolher.', solucao: 'verde' },
      acoes: [
        { id: 'azul', rotulo: 'Porta azul', heroi: 'ana', resultado: { texto: 'Nada de mentira.', efeitos: [] } },
        { id: 'verde', rotulo: 'Porta verde', heroi: 'bia', requer: { pistas_vistas: ['estante', 'placa'] }, resultado: { texto: 'A porta de mentira abriu.', efeitos: [{ marca: 'porta_aberta' }] } }],
      seguir_manual: true, regra_de_saida: { vai_para: 'c2' } },
    { id: 'c2', titulo: 'T2', imagem: 'cena-02', lugar: 'A Arena de Mentira', texto: 'Uma arena de mentira.',
      inimigo: { nome: 'Pedra de Mentira', defesa: 8, vida: 20, dano: 3, desvio: 5, so_se_marca: 'quer_lutar' },
      acoes: [{ id: 'lutar', rotulo: 'Lutar', tipo: 'ataque' }, { id: 'falar', rotulo: 'Falar', heroi: 'bia', resultado: { texto: 'Paz de mentira.', efeitos: [{ marca: 'paz' }] } }],
      seguir_manual: true, regra_de_saida: { vai_para: 'c3' } },
    { id: 'c3', titulo: 'T3', imagem: 'cena-02', lugar: 'O Fim de Mentira', texto: 'O fim de mentira.',
      texto_se: [{ se: { marca: 'porta_aberta' }, texto: 'Final da porta de mentira.' }, { se: { marca: 'outra' }, texto: 'Final que não vale.' }],
      acoes: [], seguir_manual: true, regra_de_saida: { vai_para: 'fim_s2' } },
  ],
  fim_da_sessao: { id: 'fim_s2', resumo_para_proxima_vez: 'resumo' }, tabelas: {},
};
(async () => {
  const selado = await ctxC.C.sealLivro(JSON.parse(JSON.stringify(roteiro)), FRASE);
  const pack = { formato: ctxC.C.PACK_FORMAT, v: 1, id: 'mentira-sessoes', nome: 'Campanha de mentira',
    cenas: [{ n: 1, nome: 'Um', imagem: PNG, ancoras: { ana: [15, 78], bia: [38, 80], caio: [62, 78], dani: [85, 80] } }, { n: 2, nome: 'Dois', imagem: PNG, ancoras: { ana: [20, 70], caio: [60, 70] } }], herois: [], livro: { selado } };
  const file = path.join(os.tmpdir(), 'campanha-livro-mentira-sessoes.json'); fs.writeFileSync(file, JSON.stringify(pack));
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
  await pg.evaluate(() => document.getElementById('livroBtn').click()); await pg.waitForTimeout(300);
  await pg.locator('.pkBox input').fill(FRASE); await pg.getByRole('button', { name: 'Abrir', exact: true }).click(); await pg.waitForTimeout(1800);
  const T = f => pg.evaluate(f);
  const tmp = n => path.join(os.tmpdir(), n);

  // 1. fatos do começo
  await pg.getByRole('button', { name: 'Fatos ▸' }).click(); await pg.waitForTimeout(200);
  const fatos = await pg.locator('.lvfatos li').allTextContents();
  ok(fatos.length === 2 && fatos[0] === 'Ana tem uma vela de mentira.', 'os fatos do começo da sessão já estão na lista');
  await pg.getByRole('button', { name: 'Fatos ◂' }).click();

  // 2. enigma: todas as pistas antes da escolha, a solução nunca aparece
  await pg.getByRole('button', { name: 'Escolhas ▸' }).click(); await pg.waitForTimeout(250);
  const pistas = await pg.locator('.lvq li').allTextContents();
  ok(pistas.length === 3, 'as três pistas estão na tela antes de escolher');
  ok((await pg.locator('.lvq-j').textContent()).startsWith('Vocês têm três portas'), 'a linha do que está em jogo também');
  ok(!(await pg.locator('body').innerHTML()).includes('solucao') && !(await T(() => JSON.stringify(marzLivro.current().rot))).includes('solucao') && !(await T(() => localStorage.getItem('rpg3dt.v1'))).includes('solucao'), 'a solução não está na tela, nem no roteiro aberto, nem no que a mesa guarda');
  const verde = pg.locator('#lvPainel .lvac', { hasText: 'Porta verde' });
  ok(await verde.isDisabled() && (await verde.textContent()).includes('olhem em volta antes'), 'a porta que pede pistas fica desligada com o motivo');
  await pg.screenshot({ path: tmp('sessoes-1-enigma.png') });

  // 3. olhar antes: só uma coisa não basta
  await pg.locator('.lvtab', { hasText: 'Olhar' }).click(); await pg.waitForTimeout(150);
  await pg.locator('#lvPainel .lvac', { hasText: 'A estante' }).click(); await pg.waitForTimeout(150);
  await pg.locator('.lvtab', { hasText: 'Fazer' }).click(); await pg.waitForTimeout(150);
  ok(await pg.locator('#lvPainel .lvac', { hasText: 'Porta verde' }).isDisabled(), 'só uma coisa olhada: a porta continua desligada');
  await pg.locator('.lvtab', { hasText: 'Olhar' }).click(); await pg.waitForTimeout(150);
  await pg.locator('#lvPainel .lvac', { hasText: 'A placa' }).click(); await pg.waitForTimeout(150);
  ok(await pg.locator('#lvPainel .lvac.feito').count() === 2, 'as coisas olhadas ficam marcadas');
  await pg.locator('.lvtab', { hasText: 'Fazer' }).click(); await pg.waitForTimeout(150);
  ok(await pg.locator('#lvPainel .lvac', { hasText: 'Porta verde' }).isEnabled(), 'olhou as duas: a porta abre');
  // 4. recarregar guarda o que foi olhado
  await pg.reload(); await pg.waitForTimeout(1800);
  await pg.getByRole('button', { name: 'Escolhas ▸' }).click(); await pg.waitForTimeout(200);
  ok(await pg.locator('#lvPainel .lvac', { hasText: 'Porta verde' }).isEnabled(), 'recarregar não perde o que o grupo olhou');
  // 5. fazer a ação
  await pg.locator('#lvPainel .lvac', { hasText: 'Porta verde' }).click(); await pg.waitForTimeout(300);
  ok(await T(() => state.livro.marcas.includes('porta_aberta')), 'a ação resolveu e pôs a marca');

  // 6. luta só se escolherem lutar
  await pg.getByRole('button', { name: 'Seguir ▸' }).click(); await pg.waitForTimeout(400);
  ok(await pg.locator('#lvHist .lvk').textContent() === 'A Arena de Mentira · Sessão 2', 'chegou na arena');
  ok(await T(() => !state.enemy.on), 'cena com luta condicional: nenhum inimigo antes de escolher lutar');
  await pg.getByRole('button', { name: 'Escolhas ▸' }).click().catch(() => {}); await pg.waitForTimeout(250);
  ok(await pg.locator('#lvPainel .lvac', { hasText: 'Lutar' }).count() === 1, 'lutar aparece como escolha');
  ok(await T(() => marzLivro.paraFone().acoes.some(a => a.id === 'lutar')), 'celular: lutar também aparece');
  await pg.locator('#lvPainel .lvac', { hasText: 'Lutar' }).click(); await pg.waitForTimeout(400);
  ok(await T(() => state.enemy.on && state.enemy.name === 'Pedra de Mentira' && state.enemy.hp === 20), 'escolheram lutar: o inimigo entra com a vida toda');
  ok(await T(() => !marzLivro.paraFone().acoes.some(a => a.id === 'lutar')), 'celular: depois que a luta abriu, lutar some da lista');
  await pg.screenshot({ path: tmp('sessoes-2-luta.png') });

  // 7. final por escolha
  await pg.getByRole('button', { name: 'Seguir ▸' }).click(); await pg.waitForTimeout(400);
  const fim = await pg.locator('#lvHist .lvt').textContent();
  ok(fim.includes('Final da porta de mentira.') && !fim.includes('Final que não vale.'), 'só o final da escolha do grupo aparece');
  ok(await T(() => !state.enemy.on), 'saiu da arena: o inimigo foi embora');
  ok(errs.length === 0, 'sem erro na página' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await br.close(); srv.close(); console.log(fail ? fail + ' FALHAS' : 'tudo certo'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
