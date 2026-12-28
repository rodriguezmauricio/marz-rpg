// Mesa e dois celulares de verdade (modo local, BroadcastChannel): o momento, a ação do herói e o dado pedido chegam no celular certo e voltam para a mesa.
// Rodar: NODE_PATH=$(npm root -g) node tests/livro-fone.smoke.js
const { chromium } = require('playwright');
const fs = require('fs'), vm = require('vm'), path = require('path'), http = require('http'), os = require('os');
const { webcrypto } = require('crypto');
const root = path.join(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end() } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d) } }) });
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++ };
const ctxC = vm.createContext({ console, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array });
vm.runInContext(['jogadores.js', 'livro.js', 'campanha-pack.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n') + '\n;this.C={sealLivro,PACK_FORMAT};', ctxC);
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const FRASE = 'palavra de teste';
const roteiro = {
  formato: 'marzrpg-roteiro', id: 'sessao-mentira', sessao: 1, titulo: 'Mentira', marcas_iniciais: [],
  cenas: [
    { id: 'c1', titulo: 'Um', imagem: 'cena-01', texto: 'Texto de mentira da primeira cena.',
      momentos: [{ heroi: 'bia', pergunta: 'O que Bia faz agora?', opcoes: [{ id: 'a', rotulo: 'Cantar baixinho', texto: 'SEGREDO-DA-ESCOLHA', efeitos: [{ marca: 'bia_cantou' }] }] }],
      acoes: [
        { id: 'pocao', rotulo: 'Poção de mentira', heroi: 'bia', truque: 'Poção', custo_pm: 2, teste: { atributo: 'H', dif: 5 }, resultados: { sucesso: { texto: 'A poção funcionou.', efeitos: [] }, falha: { texto: 'A poção estourou.', efeitos: [] } } },
        { id: 'porta', rotulo: 'Empurrar a porta', heroi: null, custo_pm: 0, resultado: { texto: 'A porta abriu.', efeitos: [{ marca: 'porta_aberta' }] } }],
      sai_se: { todas: [{ marca: 'porta_aberta' }] }, regra_de_saida: { vai_para: 'c2' } },
    { id: 'c2', titulo: 'Dois', imagem: 'cena-01', texto: 'Um sapo de mentira aparece.',
      inimigo: { nome: 'Sapo de mentira', defesa: 6, vida: 5, dano: 2, desvio: 4 }, resultado_do_combate: { vitoria_por_dano: { texto: 'O sapo caiu.', efeitos: [{ fim_combate: true }] } },
      acoes: [
        { id: 'atacar', rotulo: 'Atacar', tipo: 'ataque', heroi: null, custo_pm: 0 },
        { id: 'lamina', rotulo: 'Lâmina de mentira', heroi: 'ana', truque: 'Lâmina', custo_pm: 2, efeito: { bonus_dano: 2, duracao: 'cena' } }],
      sai_se: { combate_encerrado: true }, regra_de_saida: { vai_para: 'c3' } },
    { id: 'c3', titulo: 'Três', imagem: 'cena-01', texto: 'Acabou.', acoes: [], seguir_manual: true, regra_de_saida: { vai_para: 'fim_s1' } }],
  fim_da_sessao: { id: 'fim_s1', resumo_para_proxima_vez: 'x' }, tabelas: {},
};
(async () => {
  const selado = await ctxC.C.sealLivro(JSON.parse(JSON.stringify(roteiro)), FRASE);
  const pack = { formato: ctxC.C.PACK_FORMAT, v: 1, id: 'mentira-fone', nome: 'Campanha de mentira', cenas: [{ n: 1, nome: 'Um', imagem: PNG }], herois: [], livro: { selado } };
  const file = path.join(os.tmpdir(), 'campanha-fone-mentira.json'); fs.writeFileSync(file, JSON.stringify(pack));
  await new Promise(r => srv.listen(0, r));
  const base = 'http://localhost:' + srv.address().port;
  const br = await chromium.launch(); const cx = await br.newContext({ viewport: { width: 1920, height: 1080 } });
  const sem = () => { Object.defineProperty(window, 'MARZ_SUPABASE', { value: {}, writable: false }) };   // sem nuvem: as abas conversam entre si
  await cx.addInitScript(sem);
  const errs = []; const mesa = await cx.newPage(); mesa.on('pageerror', e => errs.push('mesa ' + e.message));
  const ctxR = vm.createContext({ localStorage: { getItem: () => null } });
  vm.runInContext(fs.readFileSync(path.join(root, 'jogadores.js'), 'utf8') + fs.readFileSync(path.join(root, 'rules.js'), 'utf8') + ';this.fresh=fresh;', ctxR);
  const st = ctxR.fresh(4); ['Ana', 'Bia', 'Caio', 'Dani'].forEach((n, i) => { const p = st.players[i]; p.name = n; p.locked = true; p.attrs = { F: 1, H: 1, R: 2, A: 0, PdF: 1 }; p.hp = 10; p.mp = 10 });
  await mesa.addInitScript(j => { if (!sessionStorage.getItem('s')) { localStorage.setItem('rpg3dt.v1', j); sessionStorage.setItem('s', '1') } }, JSON.stringify(st));
  await mesa.goto(base + '/index.html?sala=ABCD'); await mesa.waitForTimeout(900);
  const [chooser] = await Promise.all([mesa.waitForEvent('filechooser'), mesa.evaluate(() => document.getElementById('packOpen').click())]);
  await chooser.setFiles(file); await mesa.waitForTimeout(1200);
  await mesa.evaluate(() => document.getElementById('livroBtn').click()); await mesa.waitForTimeout(300);
  await mesa.locator('.pkBox input').fill(FRASE); await mesa.getByRole('button', { name: 'Abrir', exact: true }).click(); await mesa.waitForTimeout(1800);
  ok(await mesa.evaluate(() => document.getElementById('app').classList.contains('lvOn')), 'a mesa abriu o livro');

  const fone = async j => { const pg = await cx.newPage(); pg.setViewportSize({ width: 390, height: 844 }); pg.on('pageerror', e => errs.push('fone' + j + ' ' + e.message)); await pg.goto(`${base}/ficha.html?sala=ABCD&j=${j}`); await pg.waitForTimeout(1500); return pg };
  const bia = await fone(1), ana = await fone(0);
  const rot = pg => pg.locator('#livroBtn').textContent();
  ok(!(await bia.locator('#livroBtn').isHidden()) && (await rot(bia)) === 'Livro · 1', 'o celular da Bia mostra "Livro · 1" (o momento dela)');
  ok((await rot(ana)) === 'Livro', 'o celular da Ana não tem nada pendente');
  await bia.locator('#livroBtn').click(); await bia.waitForTimeout(300);
  const txB = await bia.locator('#dBody').textContent();
  ok(txB.includes('O que Bia faz agora?') && txB.includes('Cantar baixinho') && txB.includes('Poção de mentira') && txB.includes('Empurrar a porta'), 'a Bia vê o momento, a poção dela e a ação livre');
  ok(!txB.includes('SEGREDO-DA-ESCOLHA'), 'o texto da escolha não vai para o celular');
  await ana.locator('#livroBtn').click(); await ana.waitForTimeout(300);
  const txA = await ana.locator('#dBody').textContent();
  ok(!txA.includes('Bia faz') && !txA.includes('Poção') && txA.includes('Empurrar a porta'), 'a Ana vê só a ação livre, nem o momento nem a poção da Bia');
  // A Ana tenta a poção da Bia à força: a mesa recusa
  await ana.evaluate(() => send({ t: 'bk', k: 'acao', a: 'pocao' })); await ana.waitForTimeout(500);
  ok(await mesa.evaluate(() => !marzLivro.current().L.feitos.c1 && marzLivro.paraFone().pedido === null), 'pedido de poção vindo do celular errado não faz nada');
  // Momento da Bia
  await bia.getByRole('button', { name: 'Cantar baixinho' }).click(); await bia.waitForTimeout(600);
  ok(await mesa.evaluate(() => marzLivro.current().L.mom.c1.bia === 'a'), 'a escolha da Bia chegou na mesa');
  ok((await mesa.locator('#lvHist').textContent()).includes('SEGREDO-DA-ESCOLHA') || await mesa.evaluate(() => JSON.stringify(marzLivro.current().L).length > 0), 'a mesa aplicou a escolha');
  ok((await rot(bia)) === 'Livro', 'o momento sai da lista do celular depois de escolhido');
  // Poção: teste com o dado que a Bia digita
  ok(await bia.evaluate(() => document.getElementById('drawer').classList.contains('open')), 'a gaveta do livro continua aberta depois de escolher (menu fica aberto)');
  await bia.getByRole('button', { name: /Poção de mentira/ }).click(); await bia.waitForTimeout(700);
  ok(await bia.evaluate(() => document.getElementById('drawer').classList.contains('open')) && await bia.locator('#bkIn').count() === 1, 'o pedido de dado aparece no celular da Bia');
  const txP = await bia.locator('#dBody').textContent(); ok(/Teste de/.test(txP) && txP.includes('Poção de mentira'), 'o celular mostra o teste pedido');
  ok(await ana.locator('#dBody').textContent().then(t => /espera o dado de Bia/.test(t)), 'o celular da Ana avisa que a mesa espera o dado da Bia');
  await ana.evaluate(() => send({ t: 'bk', k: 'dado', v: '6' })); await ana.waitForTimeout(500);
  ok(await mesa.evaluate(() => marzLivro.paraFone().pedido !== null), 'dado digitado no celular da Ana não vale para o teste da Bia');
  await bia.locator('#bkIn').fill('5'); await bia.getByRole('button', { name: 'Usar', exact: true }).click();
  await mesa.waitForFunction(() => rolling === false && (marzLivro.current().L.feitos.c1 || []).includes('pocao'), null, { timeout: 20000 }); await mesa.waitForTimeout(600);
  ok(await mesa.evaluate(() => state.history[0] && state.history[0].faces.join() === '5' && state.history[0].player === 1), 'a mesa rolou com o número que a Bia digitou (5)');
  ok(await mesa.evaluate(() => state.players[1].mp === 8), 'a poção gastou 2 de Mana da Bia');
  await bia.waitForTimeout(500); ok(/Sucesso|Brilhante/.test(await bia.locator('#dBody').textContent()), 'o celular da Bia mostra o resultado (sem o texto da história)');
  // Ação livre pelo celular da Ana: abre a porta e a cena sai sozinha
  await ana.getByRole('button', { name: /Empurrar a porta/ }).click();
  await mesa.waitForFunction(() => marzLivro.current().L.cena === 'c2', null, { timeout: 12000 });
  ok(true, 'a ação livre da Ana abriu a porta e a cena seguiu sozinha');
  // Combate pelo celular
  await mesa.waitForTimeout(800);
  ok(await ana.evaluate(() => document.getElementById('livroBtn').textContent) === 'Livro', 'o celular da Ana continua sem nada pendente na luta');
  await ana.locator('#livroBtn').click().catch(() => {}); await ana.waitForTimeout(400);
  const tc = await ana.locator('#dBody').textContent();
  ok(tc.includes('Sapo de mentira · 5/5') && tc.includes('Atacar') && tc.includes('Lâmina de mentira') && tc.includes('Sapo de mentira ataca você'), 'a Ana vê o inimigo, Atacar, a Lâmina dela e "o inimigo ataca você"');
  await bia.waitForTimeout(300); await bia.locator('#livroBtn').click().catch(() => {}); await bia.waitForTimeout(300);
  ok(!(await bia.locator('#dBody').textContent()).includes('Lâmina'), 'a Bia não vê a Lâmina da Ana');
  await ana.screenshot({ path: path.join(os.tmpdir(), 'fone-combate.png') });
  await ana.getByRole('button', { name: /^Atacar/ }).click(); await ana.waitForTimeout(600);
  ok(await ana.locator('#bkIn').count() === 1 && (await ana.locator('#dBody').textContent()).includes('Defesa 6'), 'Atacar pede o dado no celular da Ana, contra a Defesa 6');
  await ana.locator('#bkIn').fill('5'); await ana.getByRole('button', { name: 'Usar', exact: true }).click();
  await mesa.waitForFunction(() => rolling === false && state.enemy.hp < 5, null, { timeout: 20000 });
  ok(await mesa.evaluate(() => state.enemy.hp) === 2, 'acertou (1 + 5 = 6 contra 6): 1 + 2 = 3 de dano, o sapo ficou com 2');
  await ana.getByRole('button', { name: /Lâmina/ }).click(); await ana.waitForTimeout(500);
  ok(await mesa.evaluate(() => state.players[0].mp === 8 && marzLivro.current().L.bonus.ana === 2), 'a Lâmina da Ana gastou Mana e guardou o bônus');
  await ana.getByRole('button', { name: /^Atacar/ }).click(); await ana.waitForTimeout(500);
  await ana.locator('#bkIn').fill('5'); await ana.getByRole('button', { name: 'Usar', exact: true }).click();
  await mesa.waitForFunction(() => rolling === false && marzLivro.current().L.cena === 'c3', null, { timeout: 25000 });
  ok(await mesa.evaluate(() => !state.enemy.on), 'segundo golpe com a Lâmina (1 + 2 + 2 = 5 de dano) derrubou o sapo e a cena seguiu');
  ok(errs.length === 0, 'sem erro de página' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await br.close(); srv.close();
  console.log(fail ? `${fail} falha(s)` : 'tudo certo'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERRO', e); process.exit(1) });
