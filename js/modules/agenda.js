import * as S from '../store.js';
import * as G from '../google.js';
import * as R from '../rules.js';
import { esc, today, addDays, wd, parseISO, longDate, ddmm, CATS, catTag, icon, brl } from '../util.js';
import { sheet, rerender, toast } from '../ui.js';
import { vazio } from './comum.js';
import * as B from '../fin/bridge.js';

let dia = today(), filtro = 'todas', sincronizando = false, ultimaSync = 0;

const inicioSemana = (d) => { const x = parseISO(d); const dow = (x.getDay() + 6) % 7; return addDays(d, -dow); };

export function eventosDoDia(d) {
  const evs = S.list('eventos').filter(e => e.data <= d && (e.fim || e.data) >= d);
  const contas = B.pronto() ? B.vencimentos(120).filter(v => v.data === d)
    .map(v => ({ id: 'f-' + v.chave, titulo: `${v.tipo === 'fatura' ? '' : 'Débito: '}${v.titulo} · ${brl(v.valor)}${v.paga ? ' (paga)' : ''}`, cat: 'contas', data: d, virtual: true })) : [];
  return [...evs, ...contas].sort((a, b) => (a.hora || '00:00').localeCompare(b.hora || '00:00'));
}

export const linhaEvento = (e, editavel = true) => {
  const c = CATS[e.cat] || CATS.outros;
  const quando = e.hora || (e.fim && e.fim !== e.data ? `${ddmm(e.data)}` : 'Dia');
  const inner = `<span class="t">${esc(quando)}</span><span class="bar" style="background:${c.cor}"></span>
    <span style="flex:1;display:flex;flex-direction:column;gap:4px;text-align:left"><span style="font-size:14px;font-weight:600">${esc(e.titulo)}</span>${catTag(e.cat)}</span>`;
  return editavel && !e.virtual
    ? `<button class="ev" style="background:none;border:0;padding:0;cursor:pointer;width:100%" data-act="editarEvento" data-id="${e.id}">${inner}</button>`
    : `<div class="ev">${inner}</div>`;
};

function statusGoogle() {
  if (!G.disponivel()) return `<p class="small muted" style="margin:0">Google Agenda ainda não configurada: os compromissos ficam só no app.</p>`;
  if (!G.conectado()) return `<button class="btn line sm" data-act="conectarGoogle">${icon('sync', 'sm')}Conectar Google Agenda</button>`;
  return `<button class="btn line sm" data-act="sincronizar" ${sincronizando ? 'disabled' : ''}>${icon('sync', 'sm')}${sincronizando ? 'Sincronizando…' : 'Sincronizada · atualizar'}</button>`;
}

export async function sincronizar(manual = false) {
  if (!G.conectado() || sincronizando) return;
  sincronizando = true; rerender();
  try {
    const de = addDays(today(), -30), ate = addDays(today(), 180);
    const remotos = await G.listar(de, ate);
    const porGid = new Map(remotos.map(r => [r.googleId, r]));
    S.batch(() => {
      remotos.forEach(r => {
        const local = S.find('eventos', e => e.googleId === r.googleId)[0] || (r.nbId && S.get('eventos', r.nbId));
        if (local) {
          const mud = ['titulo', 'data', 'hora', 'fim'].some(k => (local[k] || '') !== (r[k] || ''));
          if (mud || !local.googleId) S.patch('eventos', local.id, { titulo: r.titulo, data: r.data, hora: r.hora, fim: r.fim || null, googleId: r.googleId });
        } else S.put('eventos', { titulo: r.titulo, data: r.data, hora: r.hora, fim: r.fim || null, cat: r.cat, googleId: r.googleId, origem: { tipo: 'google' } });
      });
      // Apagado no Google → apaga aqui (só dentro da janela consultada)
      S.find('eventos', e => e.googleId && e.data >= de && e.data <= ate && !porGid.has(e.googleId)).forEach(e => S.del('eventos', e.id));
    });
    // Criados aqui sem conexão → manda pro Google
    for (const e of S.find('eventos', e => !e.googleId && e.data >= de)) {
      try { const gid = await G.criar(e); S.patch('eventos', e.id, { googleId: gid }); } catch { /* tenta na próxima */ }
    }
    ultimaSync = Date.now();
    if (manual) toast('Agenda atualizada');
  } catch (x) { toast(x.message); }
  finally { sincronizando = false; rerender(); }
}

export function formEvento(e = null, base = {}) {
  const v = { ...base, ...(e || {}) };
  sheet({
    titulo: e ? 'Editar compromisso' : 'Novo compromisso',
    campos: [
      { nome: 'titulo', rotulo: 'O que', valor: v.titulo, req: true, ph: 'Pediatra dos gêmeos' },
      { nome: 'data', rotulo: 'Data', tipo: 'date', valor: v.data ?? dia, req: true },
      { nome: 'hora', rotulo: 'Hora (vazio = dia inteiro)', tipo: 'time', valor: v.hora },
      { nome: 'fim', rotulo: 'Até (se durar vários dias)', tipo: 'date', valor: v.fim },
      { nome: 'cat', rotulo: 'Categoria', tipo: 'select', valor: v.cat ?? 'outros', opcoes: Object.entries(CATS).map(([k, c]) => ({ v: k, t: c.nome })) }
    ],
    apagar: e ? () => { if (e.googleId && G.conectado()) G.apagar(e.googleId).catch(() => {}); R.apagarDerivados('evento', e.id); S.del('eventos', e.id); } : null,
    onSubmit: async (d) => {
      if (d.fim && d.fim < d.data) throw new Error('A data final é antes da inicial');
      const dados = { ...d, fim: d.fim || null };
      if (e) {
        const novo = S.patch('eventos', e.id, { ...dados, editado: !!e.origem && e.origem.tipo !== 'google' ? true : e.editado });
        if (novo.googleId && G.conectado()) G.atualizar(novo).catch(x => toast(x.message));
      } else {
        await R.criarEvento(dados);
        toast(G.conectado() ? 'Criado no Google Agenda' : 'Compromisso criado');
      }
    }
  });
}

export default {
  aoAbrir() { if (G.conectado() && Date.now() - ultimaSync > 5 * 60000) sincronizar(); },
  render() {
    const ini = inicioSemana(dia);
    const semana = Array.from({ length: 7 }, (_, i) => addDays(ini, i));
    const dias = semana.map(d => {
      const tem = eventosDoDia(d).length > 0, on = d === dia;
      return `<button class="${on ? 'on' : ''}" data-act="dia" data-d="${d}" aria-pressed="${on}" aria-label="${longDate(d)}">
        <span class="wd">${wd(d)}</span><span class="n">${+d.slice(8)}</span>
        <span class="dot" style="width:5px;height:5px;background:${tem ? (on ? '#fff' : 'var(--green)') : 'transparent'}"></span></button>`;
    }).join('');
    const chips = [['todas', 'Tudo', '#17201C'], ...Object.entries(CATS).map(([k, c]) => [k, c.nome, c.cor])].map(([k, n, cor]) =>
      `<button class="chip ${filtro === k ? 'on' : ''}" data-act="filtro" data-k="${k}"><span class="dot" style="background:${cor}"></span>${n}</button>`).join('');
    const itens = eventosDoDia(dia).filter(e => filtro === 'todas' || e.cat === filtro);
    const prox = S.list('eventos').filter(e => ['datas', 'feriados', 'festas', 'viagem'].includes(e.cat) && e.data > today() && e.data <= addDays(today(), 90))
      .sort((a, b) => a.data.localeCompare(b.data)).slice(0, 6);
    return `<div class="between"><div><h1>Agenda da família</h1><p class="sub">${G.conectado() ? 'Tudo aqui é salvo no Google Agenda' : 'Compromissos da família'}</p></div></div>
      <div>${statusGoogle()}</div>
      <div class="btns"><button class="btn dark" data-act="novoEvento">${icon('plus', 'sm')}Novo compromisso</button>
        <a class="btn soft" href="#/lote">${icon('copy', 'sm')}Colar do WhatsApp</a></div>
      <div class="between"><button class="iconbtn" data-act="semana" data-n="-7" aria-label="Semana anterior">${icon('back')}</button>
        <b style="font-size:14px">${ddmm(semana[0])} a ${ddmm(semana[6])}</b>
        <button class="iconbtn" data-act="semana" data-n="7" aria-label="Próxima semana">${icon('next')}</button></div>
      <div class="days">${dias}</div>
      <div class="chips">${chips}</div>
      <div class="card" style="gap:14px"><p class="lbl">${esc(longDate(dia))}</p>${itens.length ? itens.map(e => linhaEvento(e)).join('') : vazio('Nada marcado. Dia livre.')}</div>
      ${prox.length ? `<div class="card"><p class="lbl">Próximas datas importantes</p>${prox.map(e => `<div class="between" style="font-size:14px"><span style="font-weight:600">${esc(e.titulo)}</span><span class="muted">${ddmm(e.data)} · ${(CATS[e.cat] || CATS.outros).nome}</span></div>`).join('')}</div>` : ''}`;
  },
  acts: {
    dia: ({ d }) => { dia = d; rerender(); },
    semana: ({ n }) => { dia = addDays(dia, Number(n)); rerender(); },
    filtro: ({ k }) => { filtro = k; rerender(); },
    novoEvento: () => formEvento(),
    editarEvento: ({ id }) => formEvento(S.get('eventos', id)),
    conectarGoogle: async () => { await G.conectar(); toast('Google Agenda conectada'); await sincronizar(); },
    sincronizar: () => sincronizar(true)
  }
};
