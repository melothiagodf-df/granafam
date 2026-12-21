import * as S from '../store.js';
import * as R from '../rules.js';
import { esc, today, addDays, longDate, ddmm, diffDays, dtLabel, icon, brl, wd, monthName } from '../util.js';
import { toast } from '../ui.js';
import { tarefaLinha, actsTarefa, formTarefa } from './comum.js';
import { eventosDoDia, linhaEvento } from './agenda.js';
import { formEvento } from './agenda.js';
import * as B from '../fin/bridge.js';

function saudacao() {
  const h = new Date().getHours();
  const nome = S.session.user?.displayName?.split(' ')[0];
  return (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite') + (nome ? `, ${esc(nome)}` : '');
}

export default {
  render() {
    const h = today();
    const sugs = S.find('sugestoes', s => s.estado === 'nova').sort((a, b) => a.criado - b.criado);
    const lembs = S.find('lembretes', l => !l.enviado && l.quando && l.quando.slice(0, 10) <= addDays(h, 1)).sort((a, b) => a.quando.localeCompare(b.quando));
    const tarefas = S.find('tarefas', t => !t.feita && t.prazo && t.prazo <= h).sort((a, b) => a.prazo.localeCompare(b.prazo));
    const feitasHoje = S.find('tarefas', t => t.feita && t.feitaEm === h && t.prazo && t.prazo <= h);
    const agenda = [0, 1, 2].flatMap(i => { const d = addDays(h, i); return eventosDoDia(d).map(e => ({ ...e, _d: d })); }).slice(0, 6);
    const viagem = S.list('viagens').filter(v => v.inicio && v.inicio >= h).sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
    const fin = B.pronto() ? B.livre() : null;
    const venc = B.pronto() ? B.vencimentos(7).filter(v => !v.paga)[0] : null;
    const quando = (d) => d === h ? 'Hoje' : d === addDays(h, 1) ? 'Amanhã' : wd(d);

    return `<div><p class="sub" style="margin:0">${longDate(h)}</p><h1 style="margin-top:4px">${saudacao()}</h1></div>
      ${S.session.mode === 'local' ? `<div class="card warm"><p class="small" style="margin:0">Modo teste: os dados ficam só neste aparelho até o Firebase ser configurado.</p></div>` : ''}

      ${fin ? `<a class="hero" href="#/dinheiro" style="${fin.valor < 0 ? 'background:#8A3B17' : ''}"><div class="between"><span style="font-size:13px;font-weight:600;opacity:.85">Livre para gastar em ${monthName(+fin.comp.slice(5) - 1)}</span><span class="small" style="font-weight:600;background:rgba(255,255,255,.16);padding:4px 10px;border-radius:99px">Dinheiro</span></div>
        <span class="big">${fin.valor < 0 ? '−' : ''}${brl(Math.abs(fin.valor))}</span>
        ${venc ? `<div class="pill"><div class="small" style="opacity:.85">Próximo vencimento</div><b style="font-size:14px">${esc(venc.titulo)} · ${ddmm(venc.data)} · ${brl(venc.valor)}</b></div>` : ''}</a>` : S.session.mode === 'firebase' ? `<a class="hero" href="#/dinheiro"><span style="font-size:13px;font-weight:600;opacity:.85">Dinheiro</span><span class="small">Carregando finanças…</span></a>` : ''}

      ${lembs.length ? `<div class="card" style="background:#F3F0FC;border-color:#DCD3F5"><p class="lbl" style="color:#4B3894">Lembretes</p>
        ${lembs.map(l => `<div class="between"><span class="row" style="gap:10px">${icon('bell', 'sm')}<span><b style="font-size:14px">${esc(l.texto)}</b><br><span class="small muted">${esc(dtLabel(l.quando))}</span></span></span>
        <button class="btn line sm" data-act="lembreteOk" data-id="${l.id}">Feito</button></div>`).join('')}</div>` : ''}

      ${sugs.length ? `<div class="card warm"><p class="lbl row" style="color:var(--amber-d);gap:6px">${icon('spark', 'sm')}O app sugere</p>
        ${sugs.slice(0, 4).map(s => `<div style="display:flex;flex-direction:column;gap:8px;padding-bottom:10px;border-bottom:1px solid #F3DCC6">
          <span style="font-size:14px;font-weight:600;line-height:1.4">${esc(s.texto)}</span>
          <div class="row" style="gap:8px"><button class="btn dark sm" data-act="aceitar" data-id="${s.id}">${esc(s.cta)}</button><button class="btn line sm" data-act="recusar" data-id="${s.id}">Agora não</button></div></div>`).join('')}
        ${sugs.length > 4 ? `<span class="small muted">+${sugs.length - 4} sugestões depois destas</span>` : ''}</div>` : ''}

      <div class="card" style="gap:12px"><div class="between"><p class="lbl">Agenda da família</p><a href="#/agenda" class="small" style="font-weight:600;text-decoration:none">Abrir</a></div>
        ${agenda.length ? agenda.map(e => linhaEvento({ ...e, hora: e._d === h ? e.hora : (e.hora ? `${quando(e._d)} ${e.hora}` : quando(e._d)) }, false)).join('') : '<p class="empty">Nada nos próximos 3 dias.</p>'}</div>

      <div class="card" style="gap:2px"><div class="between" style="margin-bottom:4px"><p class="lbl">Tarefas de hoje${tarefas.length + feitasHoje.length ? ` · ${feitasHoje.length} de ${tarefas.length + feitasHoje.length}` : ''}</p><a href="#/planner" class="small" style="font-weight:600;text-decoration:none">Planner</a></div>
        ${tarefas.length + feitasHoje.length ? [...tarefas, ...feitasHoje].map(tarefaLinha).join('') : '<p class="empty">Nada pendente pra hoje.</p>'}</div>

      ${viagem ? `<a href="#/viagem/${viagem.id}" class="card" style="text-decoration:none;color:inherit;flex-direction:row;align-items:center;gap:14px">
        <div class="badge" style="background:${viagem.cor || 'var(--blue)'}"><b>${diffDays(h, viagem.inicio)}</b><span>dias</span></div>
        <div><p class="lbl">Próxima viagem</p><b style="font-size:15px">${esc(viagem.nome)}</b><br><span class="small muted">${ddmm(viagem.inicio)} a ${ddmm(viagem.fim || viagem.inicio)}</span></div></a>` : ''}

      <button class="fab" data-act="rapido" aria-label="Adicionar">${icon('plus')}</button>`;
  },
  acts: {
    ...actsTarefa,
    aceitar: async ({ id }) => { const s = S.get('sugestoes', id); if (s) { await R.aceitar(s); toast('Feito'); } },
    recusar: ({ id }) => { const s = S.get('sugestoes', id); if (s) R.recusar(s); },
    lembreteOk: ({ id }) => S.patch('lembretes', id, { enviado: true }),
    rapido: () => {
      const root = document.getElementById('sheet-root');
      root.innerHTML = `<div class="sheet-bg" data-x><div class="sheet" role="dialog" aria-modal="true" aria-label="Adicionar"><h2>Adicionar</h2>
        <button class="btn line block" data-o="tarefa">${icon('check', 'sm')}Tarefa</button>
        <button class="btn line block" data-o="evento">${icon('cal', 'sm')}Compromisso</button>
        <a class="btn line block" href="#/lote" data-o="lote">${icon('copy', 'sm')}Colar do WhatsApp</a>
        <a class="btn line block" href="#/viagens" data-o="viagem">${icon('bag', 'sm')}Viagem</a></div></div>`;
      root.firstElementChild.addEventListener('click', e => {
        const o = e.target.closest('[data-o]')?.dataset.o;
        if (e.target.hasAttribute('data-x') || o) root.innerHTML = '';
        if (o === 'tarefa') formTarefa(); if (o === 'evento') formEvento();
      });
    }
  }
};
