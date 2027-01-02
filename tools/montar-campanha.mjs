#!/usr/bin/env node
// Monta o arquivo de campanha do MarzRPG (para o mestre abrir na mesa) a partir de uma pasta.
// Uso: node tools/montar-campanha.mjs <pasta> <saida.json>
// A pasta tem um campanha.json e as imagens (webp, jpg ou png, de preferência até 1280 px de largura).
// As imagens são sempre anime: o bloco de estilo para o pedido está em docs/estilo-das-imagens.md. Formato:
//   { "id": "minha-campanha", "nome": "Nome",
//     "cenas": [ { "n": 1, "nome": "A ponte", "arquivo": "cena-01.webp", "nota": "texto curto", "inimigo": { "nome": "Sapo", "def": 8, "vida": 10, "dano": 2, "mp": 0 } },
//                { "n": 10, "nome": "Segredo", "arquivo": "cena-10.webp", "selar": "palavra do mestre" } ],
//     "herois": [ { "nome": "Ana", "arquivo": "retrato-ana.webp" } ] }   (opcional: nome e retrato de cada jogador)
// Herói completo (ficha pronta e fixa): acrescente atributos, pv, pm, classe, especie, ataque_basico, truques, equipamento, status.
// "arquivo_corpo" (opcional): imagem do herói inteiro para a ficha grande. Exemplo e limites: tests/ficha.test.js.
// "livro" (opcional): roteiro do livro-jogo (formato marzrpg-livro, ver livro.js), selado com "livro_palavra".
// "livros" (opcional): as outras sessões, cada uma { sessao, livro, livro_palavra, livro_voz } (ver abaixo).
// "livro_voz" (opcional): pasta com manifesto.json e os clipes .wav da narração (id, voz, texto, arquivo). Vira mp3 mono (ffmpeg, "livro_voz_kbps", padrão 32),
//   fica ligado ao texto do roteiro e vai selado com a mesma palavra do livro. O resumo para a próxima vez nunca entra.
// "inimigo" é opcional (um por cena): abre o combate quando a mesa chega na cena.
// "ancoras" é opcional: { "marz": [x, y] ... } em % da imagem (y = pés). Quem aparece na imagem leva as barras no corpo; quem não aparece (sem ponto) fica num cantinho de cima, fora da cena; sem nenhum ponto, a fita da borda.
// Cena com "selar": nome, nota e imagem vão criptografados com aquela palavra (uma palavra por cena).
// Nada daqui deve ir para o repositório do site, que é público: guarde a pasta e a saída fora dele.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { webcrypto } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const [, , dir, out] = process.argv;
if (!dir || !out) { console.error('Uso: node tools/montar-campanha.mjs <pasta> <saida.json>'); process.exit(2) }
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({ console, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array });
vm.runInContext(fs.readFileSync(path.join(root, 'jogadores.js'), 'utf8') + fs.readFileSync(path.join(root, 'livro.js'), 'utf8') + fs.readFileSync(path.join(root, 'voz.js'), 'utf8') + fs.readFileSync(path.join(root, 'campanha-pack.js'), 'utf8') + '\n;this.C={packValidate,sealScene,sealLivro,sealVoz,vzMontar,lvValido,PACK_FORMAT};', ctx);
const C = ctx.C;
const MIME = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };
const spec = JSON.parse(fs.readFileSync(path.join(dir, 'campanha.json'), 'utf8'));
const cenas = [];
for (const c of spec.cenas) {
  let imagem = '';
  if (c.arquivo) {
    const mime = MIME[path.extname(c.arquivo).toLowerCase()];
    if (!mime) throw new Error('Imagem de tipo desconhecido: ' + c.arquivo);
    imagem = `data:${mime};base64,` + fs.readFileSync(path.join(dir, c.arquivo)).toString('base64');
  }
  cenas.push(c.selar
    ? { n: c.n, selada: await C.sealScene({ nome: c.nome, imagem, nota: c.nota, inimigo: c.inimigo, ancoras: c.ancoras }, c.selar) }
    : { n: c.n, nome: c.nome, imagem, nota: c.nota, inimigo: c.inimigo, ancoras: c.ancoras });
}
const dataUrl = f => f ? `data:${MIME[path.extname(f).toLowerCase()]};base64,` + fs.readFileSync(path.join(dir, f)).toString('base64') : '';
const herois = (spec.herois || []).map(h => ({ ...h, arquivo: undefined, arquivo_corpo: undefined, corpo: dataUrl(h.arquivo_corpo), retrato: h.arquivo ? `data:${MIME[path.extname(h.arquivo).toLowerCase()]};base64,` + fs.readFileSync(path.join(dir, h.arquivo)).toString('base64') : '' }));
// Livro-jogo (opcional): "livro": "roteiro.json" e "livro_palavra": "palavra da sessão". Vai selado inteiro; às claras não entra no arquivo.
// Outras sessões (opcional): "livros": [ { "sessao": 2, "livro": "roteiro2.json", "livro_palavra": "outra palavra", "livro_voz": "pasta" } ], cada uma com a sua palavra.
async function montarLivro(l, rotulo) {
  if (!l.livro_palavra) throw new Error(`${rotulo}: livro_palavra é obrigatória: o roteiro só entra selado`);
  const rot = JSON.parse(fs.readFileSync(path.join(dir, l.livro), 'utf8'));
  // Cenas seladas que esta sessão usa: a palavra de cada uma entra dentro do livro selado, e a mesa abre a cena quando o grupo chega nela.
  const liberar = {};
  for (const c of rot.cenas || []) { const m = /(\d+)$/.exec(c.imagem || ''), sc = m && spec.cenas.find(x => x.n === +m[1] && x.selar); if (sc) liberar[sc.n] = sc.selar }
  if (Object.keys(liberar).length) { rot.liberar_cenas = { ...(rot.liberar_cenas || {}), ...liberar }; console.log(`${rotulo}: o livro abre ${Object.keys(liberar).length} cena(s) selada(s) sozinho`) }
  if (!C.lvValido(rot)) throw new Error(`${rotulo}: roteiro do livro inválido (formato, ids de cena ou saídas)`);
  const livro = { selado: await C.sealLivro(rot, l.livro_palavra) };
  if (l.livro_voz) {
    const vdir = path.resolve(dir, l.livro_voz), man = JSON.parse(fs.readFileSync(path.join(vdir, 'manifesto.json'), 'utf8'));
    const kbps = String(Math.max(16, Math.min(96, Number(l.livro_voz_kbps ?? spec.livro_voz_kbps) || 32)));
    const clipes = man.clips.map(c => ({ id: c.id, b64: execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(vdir, c.arquivo), '-ac', '1', '-ar', '24000', '-b:a', kbps + 'k', '-f', 'mp3', '-'], { maxBuffer: 64e6 }).toString('base64') }));
    const m = C.vzMontar(C.lvValido(rot), clipes);
    if (m.conflitos.length) throw new Error(`${rotulo}: mesmo texto com vozes diferentes em: ${m.conflitos.join(', ')}`);
    if (m.faltam.length) console.warn(`${rotulo}: sem voz em ${m.faltam.length} texto(s): ${m.faltam.join(', ')}`);
    if (m.sobram.length) console.warn(`${rotulo}: clipe(s) sem texto no roteiro (ficam de fora, regravar ou tirar): ${m.sobram.join(', ')}`);
    livro.voz = { selado: await C.sealVoz(m.voz, l.livro_palavra) };
    console.log(`${rotulo}: narração com ${m.voz.clipes.length} clipes mp3 (${kbps} kbps)`);
  }
  return livro;
}
const livro = spec.livro ? await montarLivro(spec, 'Sessão 1') : undefined;
const livros = [];
for (const l of spec.livros || []) livros.push({ sessao: l.sessao, ...(await montarLivro(l, `Sessão ${l.sessao}`)) });
const pack = { formato: C.PACK_FORMAT, v: 1, id: spec.id, nome: spec.nome, cenas, herois, ...(livro ? { livro } : {}), ...(livros.length ? { livros } : {}) };
C.packValidate(pack);   // confere antes de gravar
fs.writeFileSync(out, JSON.stringify(pack));
console.log(`Campanha gravada: ${out} (${cenas.length} cenas, ${cenas.filter(c => c.selada).length} seladas, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB)`);
