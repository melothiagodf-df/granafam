// Ponte entre o app novo e o módulo de finanças (dados em /nossobolso no Firebase, mesmo formato do app de finanças).
// O motor de ciclos/competência abaixo é cópia fiel do app de finanças — se mudar lá, mude aqui.
import { CONFIG } from '../config.js';

const p2 = n => String(n).padStart(2, '0');
function mk(y, m, d) { const t = new Date(Date.UTC(y, m - 1, 1)); const Y = t.getUTCFullYear(), M = t.getUTCMonth() + 1; const dim = new Date(Date.UTC(Y, M, 0)).getUTCDate(); return Y + '-' + p2(M) + '-' + p2(Math.min(Math.max(d, 1), dim)); }
const parts = s => s.split('-').map(Number);
function addM(c, n) { const [y, m] = parts(c); const t = new Date(Date.UTC(y, m - 1 + n, 1)); return t.getUTCFullYear() + '-' + p2(t.getUTCMonth() + 1); }
function diffM(a, b) { const [ay, am] = parts(a), [by, bm] = parts(b); return (by * 12 + bm) - (ay * 12 + am); }
function addD(s, n) { const [y, m, d] = parts(s); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.getUTCFullYear() + '-' + p2(t.getUTCMonth() + 1) + '-' + p2(t.getUTCDate()); }
const hoje = () => { const n = new Date(); return n.getFullYear() + '-' + p2(n.getMonth() + 1) + '-' + p2(n.getDate()); };

function fechamentoDe(card, iso) { const [y, m, d] = parts(iso); return d <= card.fecha ? mk(y, m, card.fecha) : mk(y, m + 1, card.fecha); }
function vencDoFechamento(card, close) { const [y, m] = parts(close); return card.vence > card.fecha ? mk(y, m, card.vence) : mk(y, m + 1, card.vence); }
function vencDe(card, iso) { return vencDoFechamento(card, fechamentoDe(card, iso)); }
function rawComp(card, comp) { return addM(comp, -(card.compOffset || 0)); }
function faturaDe(card, iso) { return addM(vencDe(card, iso).slice(0, 7), card.compOffset || 0); }
function closeDaFatura(card, comp) { const r = rawComp(card, comp); const [y, m] = parts(r); return card.vence > card.fecha ? mk(y, m, card.fecha) : mk(y, m - 1, card.fecha); }
function vencDaFatura(card, comp) { const r = rawComp(card, comp); const [y, m] = parts(r); return mk(y, m, card.vence); }

let D = null; // { cards, lanc, pagos, reserva, nid, metas }
let ref = null, dbm = null;
const listeners = new Set();
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
export const pronto = () => !!D;

const arr = v => Array.isArray(v) ? v.filter(Boolean) : v ? Object.values(v).filter(Boolean) : [];

export async function conectar(db, mod) {
  dbm = mod; ref = mod.ref(db, 'nossobolso');
  mod.onValue(ref, snap => {
    const v = snap.val();
    D = v ? { ...v, cards: arr(v.cards), lanc: arr(v.lanc), pagos: v.pagos || {}, reserva: v.reserva || {} } : null;
    memo = {}; listeners.forEach(f => f());
  }, e => console.warn('Finanças indisponíveis:', e.message));
}

const cardById = id => D.cards.find(c => c.id === id) || null;
let memo = {};
function occs(comp) {
  if (memo[comp]) return memo[comp];
  const out = [];
  for (const L of D.lanc) {
    const card = cardById(L.conta);
    if (L.tipo === 'gasto') {
      const f = card ? faturaDe(card, L.data) : L.data.slice(0, 7);
      if (f === comp) out.push({ kind: 'gasto', L, valor: L.valor, data: L.data, sinal: -1, conta: card ? card.id : 'conta' });
    } else if (L.tipo === 'parcelado') {
      const f1 = L.fatura1 || (card ? faturaDe(card, L.data) : L.data.slice(0, 7));
      const i = diffM(f1, comp);
      if (i >= 0 && i < L.n) { const v = (L.valores && L.valores[i] != null) ? L.valores[i] : L.valor; out.push({ kind: 'parcela', L, valor: v, sinal: -1, conta: card ? card.id : 'conta' }); }
    } else if (L.tipo === 'fixo') {
      for (let k = -2; k <= 0; k++) {
        const m = addM(comp, k);
        if (m < L.inicio || (L.fim && m > L.fim)) continue;
        const [y, mm] = parts(m); const d = mk(y, mm, L.dia);
        if (card) { if (faturaDe(card, d) === comp) out.push({ kind: 'fixo', L, valor: L.valor, data: d, sinal: -1, conta: card.id }); }
        else if (k === 0) out.push({ kind: 'fixo', L, valor: L.valor, data: d, sinal: -1, conta: 'conta' });
      }
    } else if (L.tipo === 'entrada') {
      const off = L.compOffset || 0, raw = addM(comp, -off);
      if (raw >= L.inicio && (!L.fim || raw <= L.fim)) { const [y, mm] = parts(raw); out.push({ kind: 'entrada', L, valor: L.valor, data: mk(y, mm, L.dia), sinal: 1, conta: 'conta' }); }
    }
  }
  return (memo[comp] = out);
}
function totais(comp) {
  let ent = 0, sai = 0;
  occs(comp).forEach(x => { if (x.sinal > 0) ent += x.valor; else sai += x.valor; });
  return { ent, saidas: sai };
}
export function compAtual() { return D && D.cards.length ? faturaDe(D.cards[0], hoje()) : hoje().slice(0, 7); }

// Livre para gastar na competência atual (mesma conta da tela Início das finanças).
export function livre(comp = compAtual()) {
  if (!D) return null;
  const t = totais(comp);
  return { comp, valor: t.ent - t.saidas - (D.reserva.mensal || 0), entradas: t.ent };
}

// Faturas e contas em conta que vencem entre hoje e +dias.
export function vencimentos(dias = 45) {
  if (!D) return [];
  const h = hoje(), lim = addD(h, dias), c0 = h.slice(0, 7), ev = [];
  for (let k = -1; k <= 2; k++) {
    const m = addM(c0, k);
    D.cards.forEach(cd => {
      const itens = occs(m).filter(x => x.sinal < 0 && x.conta === cd.id);
      const total = itens.reduce((a, x) => a + x.valor, 0);
      const venc = vencDaFatura(cd, m), close = closeDaFatura(cd, m);
      if (total > 0 && venc >= h && venc <= lim && !ev.some(e => e.chave === cd.id + '|' + m))
        ev.push({ chave: cd.id + '|' + m, tipo: 'fatura', titulo: 'Fatura ' + cd.nome, data: venc, valor: total, paga: !!D.pagos[cd.id + '|' + m], aberta: h <= close, cardId: cd.id, comp: m });
    });
    occs(m).filter(x => x.conta === 'conta' && x.kind === 'fixo' && x.data >= h && x.data <= lim)
      .forEach(x => { const ch = 'fixo:' + x.L.id + ':' + x.data; if (!ev.some(e => e.chave === ch)) ev.push({ chave: ch, tipo: 'fixo', titulo: x.L.desc, data: x.data, valor: x.valor }); });
  }
  return ev.sort((a, b) => a.data.localeCompare(b.data));
}

// ---------- Previstos que vêm dos outros módulos (ex.: viagem) ----------
// Entram como "gasto" futuro em Conta/Pix, marcados com nbOrigem, pra o app de finanças já descontar do mês.
export const previstosDe = (tipo, id) => D ? D.lanc.filter(L => L.nbOrigem && L.nbOrigem.tipo === tipo && L.nbOrigem.id === id) : [];

async function mexer(fn) {
  if (!ref) throw new Error('Finanças ainda não conectadas');
  await dbm.runTransaction(ref, cur => {
    if (!cur) return cur;
    const lanc = arr(cur.lanc);
    const r = fn({ ...cur, lanc, nid: cur.nid || (Math.max(0, ...lanc.map(l => +l.id || 0)) + 1) });
    return { ...r, _updated: Date.now() };
  });
}
export const adicionarPrevisto = ({ desc, valor, data, cat = 'Lazer', origem }) => mexer(c => {
  const L = { id: c.nid, tipo: 'gasto', desc: 'Previsto: ' + desc, valor: +valor, conta: 'conta', data, cat, quadrante: 'agora', quem: 'T', previsto: true, nbOrigem: origem };
  return { ...c, nid: c.nid + 1, lanc: [...c.lanc, L] };
});
export const atualizarPrevisto = (origem, campos) => mexer(c => ({
  ...c, lanc: c.lanc.map(L => L.nbOrigem && L.nbOrigem.tipo === origem.tipo && L.nbOrigem.id === origem.id && L.previsto
    ? { ...L, ...(campos.desc ? { desc: 'Previsto: ' + campos.desc } : {}), ...(campos.valor ? { valor: +campos.valor } : {}), ...(campos.data ? { data: campos.data } : {}) } : L)
}));
export const removerPrevisto = (origem) => mexer(c => ({ ...c, lanc: c.lanc.filter(L => !(L.nbOrigem && L.nbOrigem.tipo === origem.tipo && L.nbOrigem.id === origem.id && L.previsto)) }));
export const marcarPaga = (cardId, comp) => dbm.set(dbm.child(ref, `pagos/${cardId}|${comp}`), true);
