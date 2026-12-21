import * as S from '../store.js';
import { esc, today, addDays, icon, parseISO, iso } from '../util.js';
import { sheet, rerender, who, pessoasOpts } from '../ui.js';
import { tarefaLinha, actsTarefa, vazio } from './comum.js';

let aba = 'tarefas', quem = 'todos';
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const semanaDe = (d) => { const x = parseISO(d); const dow = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dow); return iso(x); };

function abaTarefas() {
  const h = today(), sem = addDays(h, 6);
  const ts = S.list('tarefas').filter(t => quem === 'todos' || t.resp === quem || t.resp === 'A');
  const abertas = ts.filter(t => !t.feita).sort((a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999'));
  const grupos = [
    ['Atrasadas', abertas.filter(t => t.prazo && t.prazo < h)],
    ['Hoje', abertas.filter(t => t.prazo === h)],
    ['Esta semana', abertas.filter(t => t.prazo > h && t.prazo <= sem)],
    ['Mais pra frente', abertas.filter(t => t.prazo > sem)],
    ['Sem prazo', abertas.filter(t => !t.prazo)],
    ['Feitas nos últimos dias', ts.filter(t => t.feita && t.feitaEm && t.feitaEm >= addDays(h, -3))]
  ].filter(([, l]) => l.length);
  const chips = [['todos', 'Todos'], ['T', 'Thiago'], ['N', 'Nataly']].map(([k, n]) =>
    `<button class="chip ${quem === k ? 'on' : ''}" data-act="quem" data-k="${k}">${n}</button>`).join('');
  return `<div class="chips" style="margin:0">${chips}</div>
    ${grupos.length ? grupos.map(([nome, l]) => `<div class="card" style="gap:2px"><p class="lbl" style="margin-bottom:4px">${nome}</p>${l.map(tarefaLinha).join('')}</div>`).join('') : vazio('Nenhuma tarefa por aqui. Toque no + pra criar.')}`;
}

function freqTexto(r) {
  if (r.freq === 'diaria') return 'Todo dia';
  if (r.freq === 'semanal') return (r.dias || []).sort().map(d => DIAS[d]).join(', ') || 'Semanal';
  if (r.freq === 'mensal') return `Todo dia ${r.diaMes}`;
  return '';
}
function abaRotinas() {
  const rs = S.list('rotinas').sort((a, b) => a.titulo.localeCompare(b.titulo));
  return `<div class="card" style="gap:0"><p class="lbl" style="margin-bottom:4px">Rotina da casa</p>
    ${rs.length ? rs.map(r => `<button class="list-item" style="background:none;border:0;border-bottom:1px solid var(--line2);text-align:left;cursor:pointer;width:100%" data-act="editarRotina" data-id="${r.id}">
      <span style="display:flex;flex-direction:column"><span style="font-weight:600">${esc(r.titulo)}</span><span class="small muted">${esc(freqTexto(r))}</span></span>${who(r.resp)}</button>`).join('') : vazio('Nenhuma rotina ainda.')}
  </div>
  <p class="small muted" style="margin:0 4px">Cada rotina vira tarefa sozinha no dia certo (até 7 dias à frente) e aparece em Hoje.</p>
  <button class="btn soft block" data-act="novaRotina">${icon('plus', 'sm')}Nova rotina</button>`;
}

function abaSemana() {
  const s = semanaDe(today());
  const ms = S.list('metas').filter(m => m.semana === s);
  return `<div class="card"><p class="lbl">Metas da semana</p>
    ${ms.length ? ms.map(m => { const p = Math.min(100, Math.round((m.feito || 0) / (m.alvo || 1) * 100)); return `<div style="display:flex;flex-direction:column;gap:6px">
      <div class="between" style="font-size:14px"><span style="font-weight:600">${esc(m.titulo)}</span>
      <span class="row" style="gap:4px"><button class="btn line sm" data-act="metaMenos" data-id="${m.id}" aria-label="Diminuir">−</button><b style="min-width:44px;text-align:center">${m.feito || 0} de ${m.alvo}</b><button class="btn line sm" data-act="metaMais" data-id="${m.id}" aria-label="Aumentar">+</button></span></div>
      <div class="progress"><div style="width:${p}%;background:var(--green)"></div></div></div>`; }).join('') : vazio('Sem metas pra esta semana.')}
    <button class="btn soft block" data-act="novaMeta">${icon('plus', 'sm')}Nova meta</button></div>`;
}

export default {
  render() {
    const tabs = [['tarefas', 'Tarefas'], ['rotinas', 'Rotinas'], ['semana', 'Semana']].map(([k, n]) => `<button class="${aba === k ? 'on' : ''}" data-act="aba" data-k="${k}">${n}</button>`).join('');
    const corpo = aba === 'tarefas' ? abaTarefas() : aba === 'rotinas' ? abaRotinas() : abaSemana();
    return `<div><h1>Planner</h1><p class="sub">${S.list('tarefas').filter(t => !t.feita).length} tarefas abertas</p></div>
      <div class="seg" role="tablist">${tabs}</div>${corpo}
      <button class="fab" data-act="novaTarefa" aria-label="Nova tarefa">${icon('plus')}</button>`;
  },
  acts: {
    ...actsTarefa,
    aba: ({ k }) => { aba = k; rerender(); },
    quem: ({ k }) => { quem = k; rerender(); },
    novaRotina: () => formRotina(),
    editarRotina: ({ id }) => formRotina(S.get('rotinas', id)),
    novaMeta: () => sheet({ titulo: 'Nova meta da semana', campos: [{ nome: 'titulo', rotulo: 'Meta', req: true, ph: 'Treinar' }, { nome: 'alvo', rotulo: 'Quantas vezes', tipo: 'number', valor: 3, req: true }],
      onSubmit: d => { S.put('metas', { titulo: d.titulo, alvo: Number(d.alvo) || 1, feito: 0, semana: semanaDe(today()) }); } }),
    metaMais: ({ id }) => { const m = S.get('metas', id); S.patch('metas', id, { feito: (m.feito || 0) + 1 }); },
    metaMenos: ({ id }) => { const m = S.get('metas', id); S.patch('metas', id, { feito: Math.max(0, (m.feito || 0) - 1) }); }
  }
};

function formRotina(r = null) {
  sheet({
    titulo: r ? 'Editar rotina' : 'Nova rotina',
    campos: [
      { nome: 'titulo', rotulo: 'Rotina', valor: r?.titulo, req: true, ph: 'Lixo reciclável' },
      { nome: 'freq', rotulo: 'Repete', tipo: 'select', valor: r?.freq ?? 'semanal', opcoes: [{ v: 'diaria', t: 'Todo dia' }, { v: 'semanal', t: 'Em dias da semana' }, { v: 'mensal', t: 'Todo mês' }] },
      { nome: 'dias', rotulo: 'Dias da semana (se semanal)', tipo: 'dias', valor: r?.dias ?? [] },
      { nome: 'diaMes', rotulo: 'Dia do mês (se mensal)', tipo: 'number', valor: r?.diaMes ?? '' },
      { nome: 'resp', rotulo: 'Quem', tipo: 'select', valor: r?.resp ?? 'T', opcoes: pessoasOpts() }
    ],
    apagar: r ? () => {
      S.batch(() => { S.find('tarefas', t => t.origem?.tipo === 'rotina' && t.origem.id === r.id && !t.feita).forEach(t => S.del('tarefas', t.id)); S.del('rotinas', r.id); });
    } : null,
    onSubmit: (d) => {
      if (d.freq === 'semanal' && !d.dias.length) throw new Error('Escolha pelo menos um dia da semana');
      if (d.freq === 'mensal' && !(Number(d.diaMes) >= 1 && Number(d.diaMes) <= 31)) throw new Error('Dia do mês entre 1 e 31');
      S.put('rotinas', { ...(r || {}), ...d, diaMes: Number(d.diaMes) || null, ativa: true });
    }
  });
}
