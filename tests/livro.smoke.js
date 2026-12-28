// Fumaça do livro-jogo na mesa, no navegador, com roteiro e heróis de MENTIRA. Só desenvolvimento.
// Rodar: NODE_PATH=$(npm root -g) node tests/livro.smoke.js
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
const TITULO = 'TITULO-SECRETO-ZZ', FRASE = 'palavra de teste';
const roteiro = {
  formato: 'marzrpg-roteiro', id: 'sessao-mentira', sessao: 1, titulo: 'Mentira', marcas_iniciais: [],
  cenas: [
    { id: 'c1', titulo: TITULO, imagem: 'cena-01', texto: 'Texto de mentira da primeira cena.',
      tocaveis: [{ id: 'pedra', rotulo: 'A pedra', texto: 'Uma pedra de mentira.', efeitos: [{ marca: 'viu_pedra' }] }],
      assuntos: [{ id: 'oi', rotulo: 'Dizer oi', quem: 'ana', falas: [{ quem: 'Ana', texto: 'Oi, pessoal de mentira.' }], efeitos: [] }],
      momentos: [{ heroi: 'bia', pergunta: 'O que Bia faz?', opcoes: [{ id: 'a', rotulo: 'Cantar', texto: 'Bia canta.', efeitos: [{ marca: 'bia_cantou' }] }] }],
      acoes: [
        { id: 'empurrar', rotulo: 'Empurrar a porta', teste: { atributo: 'H', dif: 5 }, resultados: { brilhante: { texto: 'Abriu com estilo.', efeitos: [{ marca: 'porta_aberta' }] }, sucesso: { texto: 'A porta abriu.', efeitos: [{ marca: 'porta_aberta' }, { pv: -1 }] }, falha: { texto: 'Emperrou.', efeitos: [] } } },
        { id: 'truque', rotulo: 'Truque de Caio', heroi: 'caio', custo_pm: 2, resultado: { texto: 'Faísca de mentira.', efeitos: [] } },
      ],
      sai_se: { todas: [{ marca: 'porta_aberta' }, { momentos_feitos: true }] }, regra_de_saida: { vai_para: 'c2', texto_ao_abrir: 'A porta se abre.' } },
    { id: 'c2', titulo: 'Outra', imagem: 'cena-02', texto: 'Um sapo de mentira aparece.',
      inimigo: { nome: 'Sapo de mentira', defesa: 6, vida: 5, dano: 2, desvio: 4 }, resultado_do_combate: { vitoria_por_dano: { texto: 'O sapo caiu.', efeitos: [{ fim_combate: true }] } },
      acoes: [
        { id: 'atacar', rotulo: 'Atacar', tipo: 'ataque', heroi: null, custo_pm: 0 },
        { id: 'lamina', rotulo: 'Lâmina de mentira', heroi: 'ana', truque: 'Lâmina', custo_pm: 2, efeito: { bonus_dano: 2, duracao: 'cena' } }],
      sai_se: { combate_encerrado: true }, regra_de_saida: { vai_para: 'c3' } },
    { id: 'c3', titulo: 'Fim', imagem: 'cena-03', texto: 'Acabou a cena de mentira.', acoes: [], seguir_manual: true, regra_de_saida: { vai_para: 'fim_s1' } },
  ],
  fim_da_sessao: { id: 'fim_s1', resumo_para_proxima_vez: 'resumo secreto ZZ' }, tabelas: {},
};
(async () => {
  const selado = await ctxC.C.sealLivro(JSON.parse(JSON.stringify(roteiro)), FRASE);
  const pack = { formato: ctxC.C.PACK_FORMAT, v: 1, id: 'mentira-livro', nome: 'Campanha de mentira',
    cenas: [{ n: 1, nome: 'Um', imagem: PNG, ancoras: { ana: [15, 78], bia: [38, 80], caio: [62, 78], dani: [85, 80] } }, { n: 2, nome: 'Dois', imagem: PNG, ancoras: { ana: [20, 70], caio: [60, 70] } }, { n: 3, nome: 'Tres', imagem: PNG }],
    herois: [], livro: { selado } };
  const file = path.join(os.tmpdir(), 'campanha-livro-mentira.json'); fs.writeFileSync(file, JSON.stringify(pack));
  const bruto = fs.readFileSync(file, 'utf8');
  ok(!bruto.includes('Texto de mentira') && !bruto.includes(TITULO) && !bruto.includes('Sapo de mentira'), 'o arquivo não entrega nada do roteiro');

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

  ok(await pg.evaluate(() => !document.getElementById('livroBtn').hidden), 'a campanha com livro mostra "Livro da sessão" no menu');
  await pg.evaluate(() => document.getElementById('livroBtn').click()); await pg.waitForTimeout(300);
  await pg.locator('.pkBox input').fill('palavra errada'); await pg.getByRole('button', { name: 'Abrir', exact: true }).click(); await pg.waitForTimeout(1500);
  ok(await pg.locator('.pkMsg').textContent() === 'Palavra errada.' && !(await pg.evaluate(() => document.getElementById('app').classList.contains('lvOn'))), 'palavra errada não abre o livro');
  await pg.locator('.pkBox input').fill('Palavra de TESTE'); await pg.getByRole('button', { name: 'Abrir', exact: true }).click(); await pg.waitForTimeout(1800);
  ok(await pg.evaluate(() => document.getElementById('app').classList.contains('lvOn')), 'a palavra certa (sem acento nem maiúscula) abre o livro');
  ok(await pg.locator('#lvHist .lvk').textContent() === 'Cena 1 · Sessão 1', 'a cena mostra só o número, sem título');
  ok((await pg.locator('#lvHist .lvt').textContent()).includes('Texto de mentira da primeira cena.'), 'o texto da cena aparece sobre a imagem');
  ok(!(await pg.content()).includes(TITULO), 'o título do roteiro não aparece na tela');
  ok(await pg.locator('.lvh').count() === 4, 'barras no corpo: um bloco por herói (a cena tem os 4 pontos)');
  const pos = await pg.evaluate(() => [...document.querySelectorAll('.lvh')].map(h => h.style.left + '/' + h.style.top).join());
  ok(pos === '15%/78%,38%/80%,62%/78%,85%/80%', 'cada herói fica no ponto da cena: ' + pos);
  ok(await pg.locator('.lvb.vida b').first().textContent() === '10', 'o número da vida aparece em cima da barra');
  await pg.screenshot({ path: path.join(os.tmpdir(), 'livro-corpo.png') });

  // + abre a ficha pequena
  await pg.locator('.lvp').nth(1).click(); await pg.waitForTimeout(200);
  ok(await pg.locator('.lvs').count() === 1 && (await pg.locator('.lvs strong').textContent()) === 'Bia', 'o + abre a ficha pequena do herói');
  await pg.locator('.lvs-x').click();
  ok(await pg.locator('.lvs').count() === 0, 'o × fecha a ficha pequena');

  // Escolhas
  await pg.locator('#lvHist .lvgo').click(); await pg.waitForTimeout(200);
  ok(await pg.locator('#lvPainel:visible').count() === 1, 'Escolhas abre o pergaminho');
  ok(await pg.locator('.lvac').count() === 2, 'Fazer lista as duas ações');
  await pg.getByRole('button', { name: 'Trocar o pergaminho de lado' }).click();
  ok(await pg.evaluate(() => document.getElementById('lvPainel').classList.contains('troca') && document.getElementById('lvPainel').getBoundingClientRect().left < 100), 'o ⇄ troca o pergaminho de lado (não cobre quem está do outro lado)');
  await pg.getByRole('button', { name: 'Trocar o pergaminho de lado' }).click();
  await pg.locator('.lvq-b', { hasText: 'Ana' }).click();
  await pg.locator('.lvac', { hasText: 'Empurrar' }).click(); await pg.waitForTimeout(200);
  ok(await pg.locator('.lvd-s').textContent() === 'Teste de Habilidade contra 5 · Ana', 'pede o dado: atributo, dificuldade e quem');
  await pg.locator('.lvd input').fill('abc'); await pg.getByRole('button', { name: 'Usar', exact: true }).click();
  ok((await pg.locator('.lvd-m').textContent()).includes('de 1 a 6'), 'número inválido avisa e não rola');
  await pg.locator('.lvd input').fill('4'); await pg.getByRole('button', { name: 'Usar', exact: true }).click();
  await pg.waitForFunction(() => !window.rolling || true); await pg.waitForTimeout(6000);
  ok(await pg.evaluate(() => marzLivro.current().L.marcas.includes('porta_aberta')), 'o dado digitado (4 + H 1 = 5) passou o teste e o livro marcou a porta');
  console.log(JSON.stringify(await pg.evaluate(() => state.history.slice(-2))));
  ok(await pg.evaluate(() => state.history.at(-1).faces.join() === '4' && state.history.at(-1).total === 5), 'o rolamento entra no histórico com o número digitado');
  ok(await pg.evaluate(() => state.players[0].hp) === 9, 'o efeito de vida do resultado desceu 1 de Vida da Ana');

  // Olhar, conversar, momento
  await pg.locator('.lvtab', { hasText: 'Olhar' }).click(); await pg.locator('.lvac', { hasText: 'A pedra' }).click(); await pg.waitForTimeout(150);
  ok((await pg.locator('#lvPainel .lvr-t').textContent()).includes('pedra de mentira') && await pg.evaluate(() => marzLivro.current().L.marcas.includes('viu_pedra')), 'Olhar: tocar mostra o texto e marca');
  await pg.locator('.lvtab', { hasText: 'Conversar' }).click(); await pg.locator('.lvac', { hasText: 'Dizer oi' }).click(); await pg.waitForTimeout(150);
  ok((await pg.locator('#lvPainel .lvr-f').textContent()).includes('Oi, pessoal'), 'Conversar: assunto mostra a fala');
  await pg.locator('.lvm .lvac', { hasText: 'Cantar' }).click(); await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => marzLivro.current().L.mom.c1.bia === 'a'), 'momento de herói escolhido fica guardado');
  // Mana do truque
  await pg.locator('.lvtab', { hasText: 'Fazer' }).click(); await pg.locator('.lvac', { hasText: 'Truque de Caio' }).click(); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => state.players[2].mp) === 8, 'o truque gasta 2 de Mana do Caio');

  // Saída automática depois da porta
  await pg.waitForTimeout(3600);
  ok(await pg.evaluate(() => marzLivro.current().L.cena) === 'c2', 'a saída vale sozinha (porta aberta) e leva para a cena 2');
  ok(await pg.evaluate(() => state.scene) === 2, 'a imagem da cena 2 vem do arquivo');
  ok(await pg.locator('.lvh').count() === 2 && await pg.locator('#lvHerois.corpo .lvfora .lvf.mini').count() === 2 && await pg.locator('#lvHerois.fita').count() === 0, 'só Ana e Caio aparecem na imagem: barras no corpo para eles, Bia e Dani num cantinho fora da cena');
  ok((await pg.locator('.lvfora .lvf strong').allTextContents()).join() === 'Bia,Dani', 'quem está fora da cena segue a ordem da mesa');
  const fora = await pg.locator('.lvfora').boundingBox(); ok(fora && fora.y < 60 && fora.x + fora.width <= 1920 && fora.x > 1000 && fora.x + fora.width <= 1700, 'o cantinho fica no alto, à direita, sem cobrir os botões do canto');
  ok(await pg.evaluate(() => { const e = state.enemy; return e.on && e.name === 'Sapo de mentira' && e.def === 6 && e.max === 5 && e.desvio === 4 }), 'o inimigo do livro abre o combate com o desvio dele');
  await pg.screenshot({ path: path.join(os.tmpdir(), 'livro-fita.png') });
  await pg.waitForTimeout(3500); await pg.screenshot({ path: path.join(os.tmpdir(), 'livro-combate.png') });
  // Combate no pergaminho: o jogador rola (digita o número do dado dele) e o livro conta
  const parado = () => pg.waitForFunction(() => rolling === false, null, { timeout: 20000 }).then(() => pg.waitForTimeout(400));
  const usarDado = async n => { await pg.locator('.lvd input').fill(String(n)); await pg.getByRole('button', { name: 'Usar', exact: true }).click(); await parado() };
  ok((await pg.locator('.lvtab.on').textContent()) === 'Combate' && await pg.locator('#lvPainel:visible').count() === 1, 'o combate abre o pergaminho já na aba Combate');
  ok((await pg.locator('.lvfoe').textContent()).includes('Sapo de mentira · Vida 5/5 · Defesa 6'), 'a aba mostra o inimigo, a Vida e a Defesa');
  await pg.locator('.lvq-b', { hasText: 'Bia' }).click();
  await pg.locator('.lvac', { hasText: 'Sapo de mentira ataca Bia' }).click();
  ok((await pg.locator('.lvd-s').textContent()).includes('Esquiva de Habilidade contra 4 · Bia'), 'a esquiva pede o dado da Bia contra o desvio do sapo (4)');
  await usarDado(1);
  ok(await pg.evaluate(() => state.players[1].hp) === 8, 'dado 1 (1 + H 1 = 2 contra 4): Bia levou 2 de dano');
  ok((await pg.locator('#lvPainel .lvr-t').textContent()).includes('levou 2 de dano'), 'o resultado conta o que aconteceu');
  await pg.locator('.lvac', { hasText: 'Sapo de mentira ataca Bia' }).click(); await usarDado(6);
  ok(await pg.evaluate(() => state.players[1].hp) === 8, 'dado 6: Bia esquivou, sem dano');
  await pg.locator('.lvq-b', { hasText: 'Ana' }).click();
  await pg.locator('.lvac', { hasText: 'Atacar (Força)' }).click();
  ok((await pg.locator('.lvd-s').textContent()).includes('Ataque de Força contra Defesa 6 · Ana'), 'o ataque pede o dado da Ana contra a Defesa');
  await usarDado(3);
  ok(await pg.evaluate(() => state.enemy.hp) === 5 && (await pg.locator('#lvPainel .lvr-t').textContent()).includes('errou'), 'dado 3 (3 + F 1 = 4 contra 6): errou, o sapo segue com 5 de Vida');
  await pg.locator('.lvac', { hasText: 'Lâmina de mentira' }).click(); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => state.players[0].mp === 8 && marzLivro.current().L.bonus.ana === 2), 'a Lâmina gasta 2 de Mana e guarda +2 de dano para a Ana');
  await pg.locator('.lvac', { hasText: 'Atacar (Força)' }).click(); await usarDado(5);
  await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => state.enemy.hp) === 0, 'dado 5 (5 + 1 = 6 contra 6): acertou, 1 + 2 + 2 da Lâmina = 5 de dano derruba o sapo');
  ok(await pg.evaluate(() => marzLivro.current().L.combateFim), 'inimigo derrotado encerra o combate do livro');
  ok((await pg.locator('#lvHist, #lvPainel').allTextContents()).join(' ').includes('causou 5 de dano'), 'a vitória leva junto a linha do golpe que derrubou');
  await pg.waitForTimeout(3300);
  ok(await pg.evaluate(() => marzLivro.current().L.cena) === 'c3', 'e a saída leva para a cena 3');
  ok(await pg.locator('#lvHerois.fita').count() === 1 && await pg.locator('.lvf').count() === 4 && await pg.locator('.lvfora').count() === 0, 'cena sem pontos cai na fita da borda com os 4 heróis');
  ok(await pg.evaluate(() => !state.enemy.on), 'o combate fecha ao sair da cena do inimigo');

  // Persistência
  await pg.reload(); await pg.waitForTimeout(2500);
  ok(await pg.evaluate(() => !!marzLivro.current() && marzLivro.current().L.cena === 'c3'), 'recarregar a página retoma o livro onde parou');
  // Fim da sessão
  await pg.locator('#lvHist .lvgo').click(); await pg.getByRole('button', { name: /^Seguir/ }).click(); await pg.waitForTimeout(300);
  ok((await pg.locator('#lvHist .lvk').textContent()).startsWith('Sessão') && (await pg.locator('#lvHist .lvt').textContent()).includes('Fim da sessão 1'), 'o fim da sessão mostra o aviso, sem o resumo do mestre');
  ok(!(await pg.content()).includes('resumo secreto'), 'o resumo para a próxima vez não aparece na tela');
  await pg.getByRole('button', { name: 'Pausar o livro' }).click(); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => !document.getElementById('app').classList.contains('lvOn') && state.livro.pausado === true), 'pausar fecha o livro e guarda onde parou');
  ok(errs.length === 0, 'sem erro na página' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await br.close(); srv.close(); console.log(fail ? fail + ' FALHAS' : 'tudo certo'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
