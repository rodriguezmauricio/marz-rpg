// MarzRPG · Tela de entrada (2 jan 2027). Lógica pura: o modo (solo, casais, grupos), a lista de aventuras
// de cada modo e a entrega para a mesa. A tela fica em entrada.html. Testes: tests/entrada.test.js.
// Não guarda nada do roteiro: só nome da campanha, cena e cenas visitadas (o que a mesa já guarda no navegador).
const EN_MODOS = ['solo', 'casais', 'grupos'];
const EN_CAPAS = { solo: 'img/cena-7.webp', casais: 'img/cena-3.webp', grupos: 'img/cena-2.webp' };
const EN_NOVAS = {
  solo: { titulo: 'Uma história só sua', sub: 'Nasce enquanto você joga. O mestre conduz, você decide.', criar: { solo: true, n: 2, nome: 'Nova campanha solo' } },
  casais: { titulo: 'A Academia da Névoa', sub: 'Dez cenas para dois. Começa no portão da Academia.', criar: { solo: false, n: 2, nome: 'A Academia da Névoa' } },
  grupos: { titulo: 'A Academia da Névoa', sub: 'Dez cenas para quatro, ao redor da mesma tela.', criar: { solo: false, n: 4, nome: 'A Academia da Névoa' } },
};
const EN_BREVE = { titulo: 'A Estrada da Lanterna', sub: 'Um mundo novo, pintado para a noite de jogo.', capa: 'img/cena-8.webp' };

const enModoDe = c => !c ? 'casais' : c.solo ? 'solo' : (+c.n > 2 ? 'grupos' : 'casais');

function enProgresso(s) {
  if (!s || typeof s !== 'object' || !(s.sceneMax > 0)) return null;
  const total = Math.trunc(s.sceneMax), v = s.visited && typeof s.visited === 'object' ? s.visited : {};
  let feito = 0;
  for (let n = 1; n <= total; n++) if (v[n]) feito++;
  return { feito, total };
}

// idxBruto = o que campanhas.js guarda em 'rpg3dt.camps'; atual = a campanha aberta ('rpg3dt.v1').
function enCampanhas(idxBruto, atual) {
  let list = idxBruto && Array.isArray(idxBruto.list)
    ? idxBruto.list.filter(c => c && typeof c === 'object' && typeof c.id === 'string' && c.id) : [];
  let current = idxBruto && typeof idxBruto.current === 'string' ? idxBruto.current : '';
  if (!list.length && atual && typeof atual === 'object') {
    list = [{ id: 'c1', name: typeof atual.campaign === 'string' && atual.campaign ? atual.campaign : 'Campanha', solo: false }];
    current = 'c1';
  }
  if (list.length && !list.some(c => c.id === current)) current = list[0].id;
  return { current, list };
}

function enCapaDe(c, s, modo) {
  const n = s && Number.isInteger(s.scene) ? s.scene : 0;
  return s && !s.pack && n >= 1 && n <= 10 ? 'img/cena-' + n + '.webp' : EN_CAPAS[modo];
}

function enLista(modo, idxBruto, estados) {
  if (!EN_MODOS.includes(modo)) modo = 'casais';
  const idx = enCampanhas(idxBruto, null), itens = [];
  for (const c of idx.list) {
    if (enModoDe(c) !== modo) continue;
    const s = estados && estados[c.id], p = enProgresso(s);
    itens.push({ tipo: 'continuar', id: c.id, titulo: String(c.name || 'Campanha'), feito: p ? p.feito : 0, total: p ? p.total : 0,
      capa: enCapaDe(c, s, modo), aberta: c.id === idx.current });
  }
  itens.sort((a, b) => (b.aberta - a.aberta) || (b.feito - a.feito));
  const nova = EN_NOVAS[modo], jaTem = itens.length > 0;
  // Com uma partida para continuar, a nova não repete o nome dela: vira "Nova partida".
  itens.push({ tipo: 'nova', titulo: jaTem ? 'Nova partida' : nova.titulo, sub: jaTem ? nova.titulo + ', do começo. ' + nova.sub : nova.sub,
    capa: EN_CAPAS[modo], criar: { ...nova.criar } });
  itens.push({ tipo: 'breve', ...EN_BREVE });
  return { modo, itens, capas: { ...EN_CAPAS } };
}

function enModoInicial(idxBruto, salvo) {
  if (EN_MODOS.includes(salvo)) return salvo;
  const idx = enCampanhas(idxBruto, null), c = idx.list.find(x => x.id === idx.current);
  return c ? enModoDe(c) : 'casais';
}

// Entrega: a tela de entrada deixa um bilhete no navegador e a mesa (campanhas.js) lê e age.
const EN_ENTREGA = 'rpg3dt.entrega';
function enEntrega(item) {
  if (!item) return null;
  if (item.tipo === 'continuar' && typeof item.id === 'string') return JSON.stringify({ v: 1, abrir: item.id });
  if (item.tipo === 'nova' && item.criar) return JSON.stringify({ v: 1, criar: item.criar });
  return null;
}
function enLerEntrega(raw) {
  let o; try { o = JSON.parse(raw) } catch (e) { return null }
  if (!o || typeof o !== 'object' || o.v !== 1) return null;
  if (typeof o.abrir === 'string') return /^[\w-]{1,40}$/.test(o.abrir) ? { abrir: o.abrir } : null;
  if (o.criar && typeof o.criar === 'object') {
    const n = Math.max(2, Math.min(6, Number.isFinite(+o.criar.n) ? Math.trunc(+o.criar.n) : NaN));
    if (!Number.isFinite(n)) return null;
    return { criar: { solo: !!o.criar.solo, n, nome: typeof o.criar.nome === 'string' ? o.criar.nome.slice(0, 60) : '' } };
  }
  return null;
}

const enCodigo = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const enCodigoOk = v => enCodigo(v).length >= 4;
