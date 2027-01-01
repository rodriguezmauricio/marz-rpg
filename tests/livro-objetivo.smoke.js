// Objetivo sempre na tela e lista de fatos, no navegador, com roteiro e heróis de MENTIRA. Base: livro-v2.smoke.js.
// Fumaça do roteiro versão 2 na mesa, no navegador, com roteiro e heróis de MENTIRA. Só desenvolvimento.
// Rodar: NODE_PATH=$(npm root -g) node tests/livro-objetivo.smoke.js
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
  formato: 'marzrpg-livro', id: 'sessao-mentira-obj', sessao: 1, titulo: 'Mentira', objetivo: 'Levar a luz de mentira até a torre.', marcas_iniciais: [],
  cenas: [
    { id: 'c1', titulo: 'T1', imagem: 'cena-01', lugar: 'O Pátio de Mentira', texto: LONGO, enfase: ['palavra de mentira', 'segunda mentira'], fatos: ['O guia de mentira sabe o caminho.', 'A luz está apagada.'],
      tocaveis: [{ id: 'pedra', rotulo: 'A pedra', texto: 'Uma pedra de mentira.', efeitos: [{ marca: 'viu_pedra' }] }], assuntos: [], momentos: [], acoes: [{ id: 'olhar_ao_redor', rotulo: 'Olhar ao redor', heroi: null, custo_pm: 0, teste: null, resultado: { texto: 'Nada de mentira.', efeitos: [{ marca: 'olhou' }] } }],
      antes_de_sair: sair('c2', [{ id: 'pip', rotulo: 'Perguntar mais ao guia' }]), seguir_manual: true, regra_de_saida: { vai_para: 'c2', texto_ao_abrir: 'A porta de mentira se abriu.' } },
    { id: 'c2', titulo: 'T2', imagem: 'cena-02', lugar: 'A Torre de Mentira', partida: 'Vocês saem do pátio de mentira.', chegada: 'Vocês chegaram à torre de mentira. O que a distingue é um relógio parado.',
      texto: 'Uma torre de mentira, curta.', objetivo: 'Acender a luz no alto da torre.', fatos: ['A porta da torre está aberta.'], enfase: ['relógio'], acoes: [], antes_de_sair: sair('fim_s1'), seguir_manual: true, regra_de_saida: { vai_para: 'fim_s1' } },
  ],
  importantes_da_noite: [{ id: 'guia', tipo: 'pessoa', onde: 'c1', descricao_longa: 'c1.texto', volta_depois: 'volta' }],
  fim_da_sessao: { id: 'fim_s1', resumo_para_proxima_vez: 'resumo' }, tabelas: {},
};
(async () => {
  const selado = await ctxC.C.sealLivro(JSON.parse(JSON.stringify(roteiro)), FRASE);
  const pack = { formato: ctxC.C.PACK_FORMAT, v: 1, id: 'mentira-livro-obj', nome: 'Campanha de mentira',
    cenas: [{ n: 1, nome: 'Um', imagem: PNG, ancoras: { ana: [15, 78], bia: [38, 80], caio: [62, 78], dani: [85, 80] } }, { n: 2, nome: 'Dois', imagem: PNG, ancoras: { ana: [20, 70], caio: [60, 70] } }], herois: [], livro: { selado } };
  const file = path.join(os.tmpdir(), 'campanha-livro-mentira-obj.json'); fs.writeFileSync(file, JSON.stringify(pack));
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

  // 1. objetivo no mesmo lugar desde o começo; fatos só da cena vista
  ok(await pg.locator('#lvHist .lvobj').count() === 1 && (await pg.locator('#lvHist .lvobj').textContent()) === 'Objetivo: Levar a luz de mentira até a torre.', 'o objetivo aparece no pergaminho desde a primeira cena');
  const box = async () => pg.locator('#lvHist .lvobj').evaluate(e => { const r = e.getBoundingClientRect(); return Math.round(r.left) + ',' + Math.round(r.width) });
  const caixa1 = await box();
  ok(await pg.getByRole('button', { name: /^Fatos/ }).count() === 1, 'há um botão Fatos');
  ok(await pg.locator('.lvfatos').count() === 0, 'a lista começa fechada');
  await pg.getByRole('button', { name: /^Fatos/ }).click(); await pg.waitForTimeout(200);
  const itens = await pg.locator('.lvfatos li').allTextContents();
  ok(itens.length === 2 && itens[0] === 'O guia de mentira sabe o caminho.', 'a lista mostra os fatos da cena vista');
  ok(!itens.join(' ').includes('porta da torre'), 'nenhum fato de cena que ainda não veio');
  await pg.screenshot({ path: tmp('obj-1-fatos.png') });
  await pg.getByRole('button', { name: /^Fatos/ }).click(); await pg.waitForTimeout(150);
  ok(await pg.locator('.lvfatos').count() === 0, 'clicar de novo fecha a lista');
  // 2. seguir ate a torre: o objetivo muda no mesmo lugar e entram os fatos novos
  await pg.getByRole('button', { name: 'Reagiram ▸' }).click(); await pg.waitForTimeout(250);
  await pg.getByRole('button', { name: 'Escolhas ▸' }).click(); await pg.waitForTimeout(200);
  await pg.getByRole('button', { name: 'Seguir ▸' }).click(); await pg.waitForTimeout(250);
  await pg.locator('.lvsair .lvac', { hasText: 'Seguir adiante' }).click(); await pg.waitForTimeout(300);
  await pg.getByRole('button', { name: 'Continuar ▸' }).click(); await pg.waitForTimeout(300);
  await pg.getByRole('button', { name: 'Continuar ▸' }).click().catch(() => {}); await pg.waitForTimeout(300);
  ok((await pg.locator('#lvHist .lvobj').textContent()) === 'Objetivo: Acender a luz no alto da torre.', 'o objetivo trocou com a cena que o troca');
  ok((await box()) === caixa1, 'e fica no mesmo lugar da tela');
  await pg.getByRole('button', { name: /^Fatos/ }).click(); await pg.waitForTimeout(200);
  const itens2 = await pg.locator('.lvfatos li').allTextContents();
  ok(itens2.length === 3 && itens2[2] === 'A porta da torre está aberta.', 'os fatos novos entram no fim da lista');
  await pg.screenshot({ path: tmp('obj-2-torre.png') });
  // 3. recarregar nao perde o objetivo
  await pg.reload(); await pg.waitForTimeout(1800);
  ok((await pg.locator('#lvHist .lvobj').textContent()) === 'Objetivo: Acender a luz no alto da torre.', 'recarregar mantém o objetivo e as cenas vistas');
  ok(errs.length === 0, 'sem erros de página ' + errs.join('|'));
  console.log(fail ? 'FALHOU ' + fail : 'TUDO OK'); await br.close(); srv.close(); process.exit(fail ? 1 : 0);
})();
