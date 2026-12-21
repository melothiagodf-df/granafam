// Lê texto colado do WhatsApp e encontra compromissos (data, hora, título, categoria).
// Roda no aparelho, sem IA: regras de texto em português. Depois dá pra trocar por Gemini.
import { today, iso, parseISO } from './util.js';

const MESES = { janeiro: 1, fevereiro: 2, marco: 3, março: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
const SEMANA = { domingo: 0, segunda: 1, terca: 2, terça: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6, sábado: 6 };
const CAT_RX = [
  ['medicos', /m[ée]dic|consulta|pediatra|dentista|exame|vacina|cl[ií]nica|hospital|fono|terapia/i],
  ['criancas', /escola|reuni[aã]o (de )?pais|in[ií]cio (das )?f[ée]rias|volta [àa]s aulas|creche|nata[cç][aã]o|aula|bal[ée]|futebol|berç[aá]rio|formatura/i],
  ['viagem', /viagem|voo|aeroporto|hotel|embarque/i],
  ['contas', /venc|boleto|pagar|fatura|mensalidade/i],
  ['feriados', /feriado|carnaval|p[aá]scoa|corpus christi|tiradentes|finados|proclama[cç][aã]o/i],
  ['datas', /dia d[aeo]s (m[aã]es|pais|av[oó]s|crian[cç]as|namorados)|anivers[aá]rio de (namoro|casamento)|bodas/i],
  ['festas', /anivers|festa|churras|almo[cç]o|jantar|confraterniza|casamento|ch[aá] de|batizado|natal|r[eé]veillon|ceia/i]
];

const HEADER = /^\s*\[?(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)[,\s]+(\d{1,2}:\d{2})(?::\d{2})?\]?\s*(?:-\s*)?([^:]{1,40}):\s*/;

function anoPara(m, d, base) {
  const hoje = parseISO(base);
  let y = hoje.getFullYear();
  const cand = new Date(y, m - 1, d);
  if (cand < new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) y++;
  return y;
}
const valida = (y, m, d) => { const x = new Date(y, m - 1, d); return x.getMonth() === m - 1 && x.getDate() === d; };

function acharData(t, base) {
  let m;
  if ((m = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))) {
    const d = +m[1], mo = +m[2]; let y = m[3] ? +m[3] : anoPara(mo, d, base); if (y < 100) y += 2000;
    if (valida(y, mo, d)) return { data: iso(new Date(y, mo - 1, d)), trecho: m[0] };
  }
  if ((m = t.match(/\b(?:dia\s+)?(\d{1,2})\s+de\s+(janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/i))) {
    const d = +m[1], mo = MESES[m[2].toLowerCase()]; const y = anoPara(mo, d, base);
    if (valida(y, mo, d)) return { data: iso(new Date(y, mo - 1, d)), trecho: m[0] };
  }
  if ((m = t.match(/\bdia\s+(\d{1,2})\b/i))) {
    const d = +m[1]; const hb = parseISO(base); let mo = hb.getMonth() + 1, y = hb.getFullYear();
    if (d < hb.getDate()) { mo++; if (mo > 12) { mo = 1; y++; } }
    if (valida(y, mo, d)) return { data: iso(new Date(y, mo - 1, d)), trecho: m[0] };
  }
  if ((m = t.match(/\b(amanh[aã]|hoje|depois de amanh[aã])\b/i))) {
    const off = /depois/i.test(m[1]) ? 2 : /amanh/i.test(m[1]) ? 1 : 0;
    const x = parseISO(base); x.setDate(x.getDate() + off); return { data: iso(x), trecho: m[0] };
  }
  if ((m = t.match(/\b(?:(?:n[oa]|esse|essa|pr[oó]xim[oa])\s+)?(domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado)(?:-feira)?\b/i))) {
    const alvo = SEMANA[m[1].toLowerCase().replace('ç', 'c').replace('á', 'a')] ?? SEMANA[m[1].toLowerCase()];
    const x = parseISO(base); let add = (alvo - x.getDay() + 7) % 7; if (add === 0) add = 7; x.setDate(x.getDate() + add);
    return { data: iso(x), trecho: m[0], fraco: true };
  }
  return null;
}

function acharHora(t) {
  let m;
  if ((m = t.match(/\bmeio[- ]dia\b/i))) return { hora: '12:00', trecho: m[0] };
  if ((m = t.match(/\b(?:[àa]s\s+)?(\d{1,2})[:h](\d{2})\b/i))) return { hora: `${m[1].padStart(2, '0')}:${m[2]}`, trecho: m[0] };
  if ((m = t.match(/\b(?:[àa]s\s+)?(\d{1,2})\s?h(?:s|oras)?\b/i))) return { hora: `${m[1].padStart(2, '0')}:00`, trecho: m[0] };
  if ((m = t.match(/\b[àa]s\s+(\d{1,2})\b/i)) && +m[1] < 24) return { hora: `${m[1].padStart(2, '0')}:00`, trecho: m[0] };
  return null;
}

const COLA = new Set(['é', 'e', 'para', 'pra', 'às', 'as', 'ao', 'à', 'a', 'no', 'na', 'em', 'dia', 'de', 'do', 'da', 'marcado', 'marcada', 'remarcado', 'remarcada', 'será', 'sera', 'vai', 'ser', 'hoje', 'amanhã', 'amanha']);
const COLA_FRENTE = new Set(['às', 'as', 'ao', 'à', 'é', 'e', '§']);
const DIA_SEM = /^(domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado)(-feira)?[,.!]?$/i;

function limparTitulo(t, partes) {
  let s = t;
  partes.filter(Boolean).forEach(p => { s = s.replace(p, ' § '); });
  // Tira palavras de ligação que sobraram em volta da data/hora removida
  const tk = s.split(/\s+/).filter(Boolean);
  const limpo = (w) => w.toLowerCase().replace(/[,.!?]+$/, '');
  for (let i = 0; i < tk.length; i++) {
    if (tk[i] !== '§') continue;
    for (let j = i - 1; j >= 0 && (COLA.has(limpo(tk[j])) || DIA_SEM.test(tk[j]) || tk[j] === '§'); j--) tk[j] = '';
    for (let j = i + 1; j < tk.length && (COLA_FRENTE.has(limpo(tk[j])) || DIA_SEM.test(tk[j]) || /^[,.]$/.test(tk[j])); j++) tk[j] = '';
    tk[i] = '';
  }
  s = tk.filter(w => w && !(partes.some(Boolean) && DIA_SEM.test(w))).join(' ');
  s = s.replace(/^(gente|pessoal|galera|oi|ol[aá]|bom dia|boa tarde|boa noite)[,!.\s]*/i, '')
       .replace(/\b(é|vai ser|ser[aá]|vai ter|teremos|marcad[oa]|confirmad[oa])\b/gi, ' ')
       .replace(/\s+([,.!?])/g, '$1').replace(/[!?.]+\s*$/g, '').replace(/\s{2,}/g, ' ').replace(/^[,\s-]+|[,\s-]+$/g, '').trim();
  if (s.length > 70) s = s.slice(0, 67).trim() + '…';
  return s ? s[0].toUpperCase() + s.slice(1) : '';
}

export function categorizar(t) { for (const [k, rx] of CAT_RX) if (rx.test(t)) return k; return 'outros'; }

export function analisar(texto, base = today()) {
  const linhas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const msgs = [];
  linhas.forEach(l => {
    const h = l.match(HEADER);
    if (h) msgs.push({ autor: h[3].trim(), texto: l.slice(h[0].length) });
    else if (msgs.length && !/^\[?\d{1,2}\/\d{1,2}/.test(l)) msgs[msgs.length - 1].texto += ' ' + l;
    else msgs.push({ autor: '', texto: l });
  });
  const achados = [], semData = [];
  msgs.forEach(({ autor, texto: t }) => {
    if (t.length < 6 || /^<m[ií]dia oculta>|^mensagem apagada/i.test(t)) return;
    const d = acharData(t, base);
    const h = acharHora(d ? t.replace(d.trecho, ' ') : t);
    const cat = categorizar(t);
    const titulo = limparTitulo(t, [d?.trecho, h?.trecho]);
    if (d) achados.push({ data: d.data, hora: h?.hora || '', titulo, cat, autor, original: t, incerto: !!d.fraco });
    else if (cat !== 'outros' || /marcar|combinar|vamos|bora/i.test(t)) semData.push({ titulo: limparTitulo(t, []), cat, autor, original: t });
  });
  return { achados, semData };
}
