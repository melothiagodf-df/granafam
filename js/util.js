export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
export const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
export const diffDays = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
export const competencia = (s) => s.slice(0, 7);

const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WDL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const wd = (s) => WD[parseISO(s).getDay()];
export const ddmm = (s) => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '';
export const longDate = (s) => { const d = parseISO(s); return `${WDL[d.getDay()]}, ${d.getDate()} de ${MES[d.getMonth()]}`; };
export const monthName = (m) => MES[m];

// datetime local "YYYY-MM-DDTHH:MM"
export const dtShift = (dt, hours) => {
  const [d, t = '00:00'] = dt.split('T');
  const [y, mo, da] = d.split('-').map(Number); const [h, mi] = t.split(':').map(Number);
  const x = new Date(y, mo - 1, da, h, mi); x.setHours(x.getHours() + hours);
  return `${iso(x)}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
};
export const dtLabel = (dt) => { if (!dt) return ''; const [d, t] = dt.split('T'); return `${wd(d).toLowerCase()}, ${ddmm(d)}${t ? ' às ' + t : ''}`; };

export const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const icon = (name, cls = '') => {
  const P = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>',
    check: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    bag: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    next: '<path d="M9 6l6 6-6 6"/>',
    copy: '<rect x="8" y="3" width="12" height="15" rx="2"/><path d="M16 21H6a2 2 0 0 1-2-2V7"/>',
    up: '<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>',
    spark: '<path d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    sync: '<path d="M4 12a8 8 0 0 1 14-5l2-2v6h-6l2-2a5 5 0 1 0 1 6"/>'
  };
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ''}</svg>`;
};

export const CATS = {
  viagem: { nome: 'Viagem', cor: '#3B6FD8', tint: '#E8EEFB' },
  medicos: { nome: 'Médicos', cor: '#C0365E', tint: '#FBE9EF' },
  criancas: { nome: 'Crianças', cor: '#9A6A00', tint: '#FBF1D9' },
  festas: { nome: 'Festas', cor: '#6E4FC0', tint: '#EFEAFA' },
  datas: { nome: 'Datas', cor: '#0B7A7A', tint: '#E2F3F3' },
  feriados: { nome: 'Feriados', cor: '#4B5550', tint: '#ECEEEA' },
  contas: { nome: 'Contas', cor: '#1E6B52', tint: '#E5F1EB' },
  outros: { nome: 'Outros', cor: '#5B655F', tint: '#EEF0EB' }
};
export const catTag = (k) => { const c = CATS[k] || CATS.outros; return `<span class="tag" style="color:${c.cor};background:${c.tint}">${c.nome}</span>`; };
