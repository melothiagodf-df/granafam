// Peças usadas por mais de um módulo.
import * as S from '../store.js';
import { esc, ddmm, today, addDays, icon } from '../util.js';
import { who, box, sheet, pessoasOpts, toast } from '../ui.js';
import * as B from '../fin/bridge.js';

export function origemTexto(o) {
  if (!o) return '';
  if (o.tipo === 'rotina') return 'Rotina';
  if (o.tipo === 'viagem') { const v = S.get('viagens', o.id); return v ? `Da viagem ${v.nome}` : 'De uma viagem'; }
  if (o.tipo === 'trecho') return 'De um voo';
  if (o.tipo === 'evento') { const e = S.get('eventos', o.id); return e ? `Da agenda · ${ddmm(e.data)}` : 'Da agenda'; }
  if (o.tipo === 'fatura') return 'Do Dinheiro';
  if (o.tipo === 'whatsapp') return 'Do WhatsApp';
  return '';
}

export function tarefaLinha(t) {
  const sub = [origemTexto(t.origem), t.prazo ? ddmm(t.prazo) : ''].filter(Boolean).join(' · ');
  return `<div class="row">
    <button class="check" data-act="toggleTarefa" data-id="${t.id}" aria-pressed="${!!t.feita}" style="flex:1">
      ${box(t.feita)}
      <span style="flex:1;display:flex;flex-direction:column">
        <span style="font-size:14px;font-weight:500" class="${t.feita ? 'done-t' : ''}">${esc(t.titulo)}</span>
        ${sub ? `<span class="small muted">${esc(sub)}</span>` : ''}
      </span>
    </button>
    <button class="iconbtn" data-act="editarTarefa" data-id="${t.id}" aria-label="Editar ${esc(t.titulo)}">${who(t.resp)}</button>
  </div>`;
}

export const actsTarefa = {
  toggleTarefa: ({ id }) => {
    const t = S.get('tarefas', id); if (!t) return;
    S.patch('tarefas', id, { feita: !t.feita, feitaEm: !t.feita ? today() : null });
    // Pagou a fatura pela tarefa → marca como paga nas finanças também
    if (!t.feita && t.origem?.tipo === 'fatura' && B.pronto()) {
      const [cardId, comp] = t.origem.id.split('|');
      B.marcarPaga(cardId, comp).then(() => toast('Fatura marcada como paga no Dinheiro')).catch(() => {});
    }
  },
  editarTarefa: ({ id }) => formTarefa(S.get('tarefas', id)),
  novaTarefa: () => formTarefa()
};

export function formTarefa(t = null) {
  sheet({
    titulo: t ? 'Editar tarefa' : 'Nova tarefa',
    campos: [
      { nome: 'titulo', rotulo: 'O que fazer', valor: t?.titulo, req: true },
      { nome: 'prazo', rotulo: 'Prazo', tipo: 'date', valor: t?.prazo ?? today() },
      { nome: 'resp', rotulo: 'Quem', tipo: 'select', valor: t?.resp ?? 'T', opcoes: pessoasOpts() }
    ],
    apagar: t ? () => S.del('tarefas', t.id) : null,
    onSubmit: (d) => { S.put('tarefas', { ...(t || { feita: false }), ...d, editado: !!t?.origem || t?.editado }); }
  });
}

export const vazio = (txt) => `<p class="empty">${esc(txt)}</p>`;
export const proximos = (n) => addDays(today(), n);
export { icon };
