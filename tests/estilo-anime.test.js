// Regra fixa: toda imagem do MarzRPG é anime. O bloco de estilo mora em docs/estilo-das-imagens.md;
// este teste garante que os outros guias apontam para ele e que a cópia do prompt não fica velha.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ler = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const bloco = () => (/```text\n([\s\S]*?)\n```/.exec(ler('docs/estilo-das-imagens.md')) || [])[1] || '';

test('o bloco de estilo pede anime e recusa pintura, 3D e foto', () => {
  const b = bloco();
  assert.match(b, /^ART STYLE \(mandatory/);
  for (const t of ['2D anime', 'black ink outline', 'cel shading', 'NEVER', 'painting look', '3D render', 'photorealism']) assert.ok(b.includes(t), 'falta: ' + t);
});

test('o prompt do ChatGPT leva o bloco inteiro, igual ao guia', () => {
  assert.ok(bloco() && ler('docs/prompt-chatgpt.txt').includes(bloco()), 'copie o bloco de docs/estilo-das-imagens.md para o prompt');
});

test('todo guia que fala de imagem aponta para a regra', () => {
  for (const f of ['README.md', 'docs/direcao-de-arte.md', 'docs/conceito-manuscrito.md', 'docs/registro-da-campanha.md', 'docs/briefing-mestre-nevoa-de-alta.md', 'tools/montar-campanha.mjs'])
    assert.ok(ler(f).includes('estilo-das-imagens.md'), f + ' não aponta para docs/estilo-das-imagens.md');
});
