// Fumaça do roteiro versão 2 na mesa, no navegador, com roteiro e heróis de MENTIRA. Só desenvolvimento.
// Rodar: NODE_PATH=$(npm root -g) node tests/livro-v2.smoke.js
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
const sair = (vai, extra = []) => ({ pergunta: 'Fazem mais alguma coisa de mentira aqui?', opcoes: [{ id: 'olhar', rotulo: 'Olhar de perto' }, ...extra, { id: 'seguir', rotulo: 'Seguir adiante', vai_para: vai }, { id: 'ideia', rotulo: 'Outra ideia (contar ao mestre)' }] });
const roteiro = {
  formato: 'marzrpg-livro', id: 'sessao-mentira-v2', sessao: 1, titulo: 'Mentira', marcas_iniciais: [],
  cenas: [
    { id: 'c1', titulo: 'T1', imagem: 'cena-01', lugar: 'O Pátio de Mentira', texto: LONGO, enfase: ['palavra de mentira', 'segunda mentira'],
      tocaveis: [{ id: 'pedra', rotulo: 'A pedra', texto: 'Uma pedra de mentira.', efeitos: [{ marca: 'viu_pedra' }] }], assuntos: [], momentos: [], acoes: [{ id: 'olhar_ao_redor', rotulo: 'Olhar ao redor', heroi: null, custo_pm: 0, teste: null, resultado: { texto: 'Nada de mentira.', efeitos: [{ marca: 'olhou' }] } }],
      antes_de_sair: sair('c2', [{ id: 'pip', rotulo: 'Perguntar mais ao guia' }]), seguir_manual: true, regra_de_saida: { vai_para: 'c2', texto_ao_abrir: 'A porta de mentira se abriu.' } },
    { id: 'c2', titulo: 'T2', imagem: 'cena-02', lugar: 'A Torre de Mentira', partida: 'Vocês saem do pátio de mentira.', chegada: 'Vocês chegaram à torre de mentira. O que a distingue é um relógio parado.',
      texto: 'Uma torre de mentira, curta.', enfase: ['relógio'], acoes: [], antes_de_sair: sair('fim_s1'), seguir_manual: true, regra_de_saida: { vai_para: 'fim_s1' } },
  ],
  importantes_da_noite: [{ id: 'guia', tipo: 'pessoa', onde: 'c1', descricao_longa: 'c1.texto', volta_depois: 'volta' }],
  fim_da_sessao: { id: 'fim_s1', resumo_para_proxima_vez: 'resumo' }, tabelas: {},
};
(async () => {
  const selado = await ctxC.C.sealLivro(JSON.parse(JSON.stringify(roteiro)), FRASE);
  const pack = { formato: ctxC.C.PACK_FORMAT, v: 1, id: 'mentira-livro-v2', nome: 'Campanha de mentira',
    cenas: [{ n: 1, nome: 'Um', imagem: PNG, ancoras: { ana: [15, 78], bia: [38, 80], caio: [62, 78], dani: [85, 80] } }, { n: 2, nome: 'Dois', imagem: PNG, ancoras: { ana: [20, 70], caio: [60, 70] } }], herois: [], livro: { selado } };
  const file = path.join(os.tmpdir(), 'campanha-livro-mentira-v2.json'); fs.writeFileSync(file, JSON.stringify(pack));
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

  // 1. lugar, ênfase, coisa marcada
  ok(await pg.locator('#lvHist .lvk').textContent() === 'O Pátio de Mentira · Sessão 1', 'o lugar aparece na tela (um nome só)');
  ok(await pg.locator('#lvHist .lvt.lento').count() === 1, 'coisa marcada: o texto chega devagar');
  ok(await pg.locator('#lvHist .lvw').count() > 40, 'a revelação lenta é palavra por palavra');
  ok(await pg.locator('#lvHist .lvE').count() === 5, 'as palavras de ênfase estão marcadas (3 + 2 palavras)');
  ok(await pg.getByRole('button', { name: 'Reagiram ▸' }).count() === 1 && await pg.getByRole('button', { name: 'Escolhas ▸' }).count() === 0, 'espera a reação do grupo antes das escolhas');
  ok(await T(() => document.getElementById('lvPainel').hidden), 'o pergaminho de escolhas não abre antes da reação');
  await pg.waitForTimeout(500); await pg.screenshot({ path: tmp('v2-1-lento.png') });
  const tx0 = await pg.locator('#lvHist .lvt').textContent();
  ok(tx0.includes('Ninguém tem pressa de mentira nenhuma'), 'o texto inteiro está lá (só aparece aos poucos)');
  const sobe = await T(() => { const t = document.querySelector('#lvHist .lvt'); return t.scrollHeight > t.clientHeight + 2 });
  ok(!sobe, 'o texto longo cabe na caixa sem rolar');
  ok(await T(() => marzLivro.paraFone().acoes.length === 0), 'celular: enquanto a mesa espera a reação, nenhuma ação aparece');
  await T(() => marzLivro.fone(0, { k: 'acao', a: 'olhar_ao_redor' }));
  ok(!(await T(() => state.livro.marcas.includes('olhou'))), 'celular: pedido feito durante a espera é ignorado');
  await pg.getByRole('button', { name: 'Reagiram ▸' }).click(); await pg.waitForTimeout(250);
  ok(await T(() => marzLivro.paraFone().acoes.length === 1), 'celular: depois da reação a ação aparece');
  ok(await pg.locator('#lvHist .lvw').count() === 0 && await pg.getByRole('button', { name: 'Escolhas ▸' }).count() === 1, 'depois da reação o texto fica inteiro e as escolhas abrem');
  await pg.screenshot({ path: tmp('v2-2-texto.png') });

  // 2. seguir → pergunta antes de sair
  await pg.getByRole('button', { name: 'Escolhas ▸' }).click(); await pg.waitForTimeout(200);
  await pg.getByRole('button', { name: 'Seguir ▸' }).click(); await pg.waitForTimeout(250);
  ok(await pg.locator('.lvsair-p').textContent() === 'Fazem mais alguma coisa de mentira aqui?', 'Seguir faz a pergunta antes de mudar de lugar');
  ok(await pg.locator('.lvsair .lvac').count() === 4, 'as 4 opções aparecem');
  ok(await pg.locator('.lvsair .lvr-t').textContent() === 'A porta de mentira se abriu.', 'o texto de "a saída abriu" aparece uma vez, antes da pergunta');
  ok(await T(() => marzLivro.paraFone().acoes.length === 0), 'celular: com a pergunta aberta, nenhuma ação aparece');
  ok(await pg.locator('#lvHist .lvk').textContent() === 'O Pátio de Mentira · Sessão 1', 'enquanto pergunta, o grupo continua no mesmo lugar');
  await pg.screenshot({ path: tmp('v2-3-pergunta.png') });

  // 3. outra opção: fica na cena
  await pg.locator('.lvsair .lvac', { hasText: 'Olhar de perto' }).click(); await pg.waitForTimeout(250);
  ok(await pg.locator('.lvsair').count() === 0 && await pg.locator('.lvtab.on').textContent() === 'Olhar', 'escolher "olhar" fecha a pergunta e abre a aba Olhar, na mesma cena');
  ok(await pg.locator('#lvHist .lvk').textContent() === 'O Pátio de Mentira · Sessão 1', 'ficou na cena');
  await pg.getByRole('button', { name: 'Seguir ▸' }).click(); await pg.waitForTimeout(250);
  ok(await pg.locator('.lvsair .lvr-t').count() === 0, 'perguntar de novo não repete o texto de "a saída abriu"');

  // 4. outra ideia
  await pg.locator('.lvsair .lvac', { hasText: 'Outra ideia' }).click(); await pg.waitForTimeout(250);
  ok(await pg.locator('.lvideia textarea').count() === 1, '"outra ideia" abre a caixa livre');
  await pg.getByRole('button', { name: 'Anotar para o mestre' }).click(); await pg.waitForTimeout(150);
  ok(await pg.locator('.lvdica').last().textContent() === 'Escreva a ideia.', 'ideia vazia não é anotada');
  await pg.locator('.lvsair .lvac', { hasText: 'Outra ideia' }).click(); await pg.waitForTimeout(150);
  await pg.locator('.lvideia textarea').fill('subir na torre <b>x</b>'); await pg.getByRole('button', { name: 'Anotar para o mestre' }).click(); await pg.waitForTimeout(200);
  ok(await pg.locator('.lvsair .lvdica').textContent() === 'Anotado para o mestre.' && await pg.locator('.lvsair b').count() === 0, 'a ideia é anotada (como texto, sem virar HTML) e a pergunta segue aberta');
  const ideias = await T(() => JSON.parse(localStorage.getItem('rpg3dt.v1')).livro.ideias);
  ok(ideias.length === 1 && ideias[0].texto === 'subir na torre <b>x</b>' && ideias[0].cena === 'c1', 'a ideia fica guardada no estado da mesa');

  // 5. a pergunta sobrevive a recarregar a página
  await pg.reload(); await pg.waitForTimeout(1800);
  ok(await pg.locator('.lvsair-p').count() === 1, 'recarregar não perde a pergunta aberta');

  // 6. seguir: partida, chegada, cena
  await pg.locator('.lvsair .lvac', { hasText: 'Seguir adiante' }).click(); await pg.waitForTimeout(300);
  ok(await pg.locator('#lvHist .lvk').textContent() === 'A caminho' && (await pg.locator('#lvHist .lvt').textContent()) === 'Vocês saem do pátio de mentira.', 'primeiro a partida, sozinha');
  ok(await pg.getByRole('button', { name: 'Continuar ▸' }).count() === 1 && await pg.getByRole('button', { name: 'Escolhas ▸' }).count() === 0, 'durante a viagem só há Continuar');
  ok(await T(() => marzLivro.paraFone().acoes.length === 0 && marzLivro.paraFone().mom.length === 0), 'celular: durante a viagem nada aparece');
  await pg.screenshot({ path: tmp('v2-4-partida.png') });
  await pg.reload(); await pg.waitForTimeout(1800);
  ok(await pg.locator('#lvHist .lvk').textContent() === 'A caminho', 'recarregar no meio da viagem volta para a mesma batida');
  await pg.getByRole('button', { name: 'Continuar ▸' }).click(); await pg.waitForTimeout(250);
  ok(await pg.locator('#lvHist .lvk').textContent() === 'A Torre de Mentira' && (await pg.locator('#lvHist .lvt').textContent()).startsWith('Vocês chegaram'), 'depois a chegada, com o nome do lugar');
  await pg.screenshot({ path: tmp('v2-5-chegada.png') });
  await pg.getByRole('button', { name: 'Continuar ▸' }).click(); await pg.waitForTimeout(300);
  ok(await pg.locator('#lvHist .lvk').textContent() === 'A Torre de Mentira · Sessão 1' && (await pg.locator('#lvHist .lvt').textContent()).includes('Uma torre de mentira, curta.'), 'por último a cena');

  // 7. última cena: pergunta e fim
  await pg.getByRole('button', { name: 'Escolhas ▸' }).click(); await pg.getByRole('button', { name: 'Seguir ▸' }).click(); await pg.waitForTimeout(250);
  await pg.locator('.lvsair .lvac', { hasText: 'Seguir adiante' }).click(); await pg.waitForTimeout(300);
  ok((await pg.locator('#lvHist .lvt').textContent()).startsWith('Fim da sessão'), 'seguir da última cena fecha a sessão');
  ok(errs.length === 0, 'sem erro na página' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await br.close(); srv.close(); console.log(fail ? fail + ' FALHAS' : 'tudo certo'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
