// Narração do livro-jogo (sem tela). Cada texto do roteiro tem um clipe de voz.
// O arquivo da campanha guarda só chave -> clipe; o texto não vai junto. Tudo vai selado com a palavra da sessão.
const VZ_FORMATO = 'marzrpg-voz', VZ_B64 = /^[A-Za-z0-9+/]+={0,2}$/;

// Chave do texto: ignora maiúscula, espaço a mais e quebra de linha. Dois hashes de 32 bits juntos.
function vzChave(texto) {
  const s = String(texto || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x9e3779b9;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ c, 0x85ebca6b) >>> 0; b = (b ^ (b >>> 13)) >>> 0 }
  return (a.toString(36).padStart(7, '0') + b.toString(36).padStart(7, '0'));
}

// id do clipe -> texto do roteiro. O resumo para a próxima vez entra na lista (para o aviso), mas a mesa nunca o mostra.
function vzTextos(rot) {
  const o = {}, put = (id, t) => { if (typeof t === 'string' && t.trim()) o[id] = t };
  for (const c of rot.cenas) {
    put(`${c.id}.partida`, c.partida);
    put(`${c.id}.chegada`, c.chegada);
    put(`${c.id}.texto`, c.texto);
    if (c.sair) put(`${c.id}.antes_de_sair`, c.sair.pergunta);
    if (c.quebra_cabeca) put(`${c.id}.em_jogo`, c.quebra_cabeca.em_jogo);
    c.texto_se.forEach((t, n) => put(`${c.id}.texto_se.${n}`, t.texto));
    c.tocaveis.forEach(t => put(`${c.id}.tocavel.${t.id}`, t.texto));
    c.assuntos.forEach(s => s.falas.forEach((f, n) => put(`${c.id}.assunto.${s.id}.${n}`, f.texto)));
    c.momentos.forEach(m => m.opcoes.forEach(op => put(`${c.id}.momento.${m.heroi}.${op.id}`, op.texto)));
    c.acoes.forEach(a => {
      if (a.resultados) for (const nv of ['brilhante', 'sucesso', 'falha']) a.resultados[nv] && put(`${c.id}.acao.${a.id}.${nv}`, a.resultados[nv].texto);
      else if (a.resultado) put(`${c.id}.acao.${a.id}`, a.resultado.texto);
    });
    if (c.vitoria) put(`${c.id}.combate.vitoria_por_dano`, c.vitoria.texto);
    put(`${c.id}.abrir`, c.texto_ao_abrir);
  }
  put('fim.resumo', rot.fim.resumo);
  return o;
}

// Liga os clipes (id + áudio em base64) aos textos do roteiro. Devolve a voz pronta e os avisos:
// faltam = ids do roteiro sem clipe, sobram = clipes sem texto no roteiro, conflitos = mesmo texto com áudios diferentes.
function vzMontar(rot, clipes) {
  const textos = vzTextos(rot), chaves = {}, lista = [], faltam = [], sobram = [], conflitos = [];
  const doId = new Map(clipes.map(c => [c.id, c.b64]));
  for (const id of Object.keys(textos)) {
    if (id === 'fim.resumo') continue;
    if (!doId.has(id)) { faltam.push(id); continue }
    const b64 = doId.get(id), k = vzChave(textos[id]);
    if (k in chaves) { if (lista[chaves[k]] !== b64) conflitos.push(id); continue }
    let i = lista.indexOf(b64); if (i < 0) { i = lista.length; lista.push(b64) }
    chaves[k] = i;
  }
  for (const c of clipes) if (!(c.id in textos)) sobram.push(c.id);
  return { voz: { formato: VZ_FORMATO, v: 1, chaves, clipes: lista }, faltam, sobram, conflitos };
}

function vzValido(raw) {
  if (!raw || typeof raw !== 'object' || raw.formato !== VZ_FORMATO || !raw.chaves || typeof raw.chaves !== 'object' || !Array.isArray(raw.clipes)) return null;
  if (raw.clipes.length > 400 || !raw.clipes.every(c => typeof c === 'string' && c.length > 0 && c.length < 6e6 && VZ_B64.test(c))) return null;
  const chaves = {};
  for (const [k, i] of Object.entries(raw.chaves)) { if (!/^[a-z0-9]{8,16}$/.test(k) || !Number.isInteger(i) || i < 0 || i >= raw.clipes.length) return null; chaves[k] = i }
  return { formato: VZ_FORMATO, v: 1, chaves, clipes: raw.clipes.slice() };
}

// Índices dos clipes dos textos, na ordem. O que não tem clipe fica de fora.
function vzIndices(voz, textos) {
  if (!voz || !voz.chaves) return [];
  return textos.map(t => t && t.trim() ? voz.chaves[vzChave(t)] : undefined).filter(i => i !== undefined);
}
// Clipes (base64) dos textos, na ordem.
const vzFila = (voz, textos) => vzIndices(voz, textos).map(i => voz.clipes[i]);

// Texto da cena em partes (uma por clipe): o texto fixo e os trechos que a história já liberou.
function vzPartesCena(cena, L, ctx = {}) {
  return [cena.texto, ...cena.texto_se.filter(t => lvCond(t.se, L, ctx, cena)).map(t => t.texto)].filter(Boolean);
}
