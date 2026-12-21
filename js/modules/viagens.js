import * as S from '../store.js';
import { esc, today, diffDays, ddmm, icon, brl } from '../util.js';
import { sheet } from '../ui.js';
import { vazio } from './comum.js';

const CORES = ['#3B6FD8', '#B4591A', '#6E4FC0', '#0B7A7A', '#1E6B52'];

export function statusViagem(v) {
  const tr = S.find('trechos', t => t.viagemId === v.id);
  const arq = S.find('arquivos', a => a.viagemId === v.id).length;
  const abertas = S.find('tarefas', t => t.origem?.tipo === 'viagem' && t.origem.id === v.id && !t.feita);
  const ok = (l) => ({ l: '✓ ' + l, c: 'var(--green)', b: 'var(--green-t)' });
  const no = (l) => ({ l: l + ' pendente', c: 'var(--amber-d)', b: '#FFF0E2' });
  const st = [];
  st.push(v.inicio ? ok('Datas') : no('Data'));
  st.push(tr.some(t => t.tipo === 'voo') ? ok('Voo') : no('Voo'));
  st.push(tr.some(t => t.tipo === 'hospedagem') ? ok('Hospedagem') : no('Hospedagem'));
  if ((v.roteiro || []).length) st.push(ok('Roteiro'));
  if (arq) st.push(ok(`${arq} arquivo${arq > 1 ? 's' : ''}`));
  const prox = abertas.sort((a, b) => (a.prazo || '').localeCompare(b.prazo || ''))[0];
  return { st, prox: prox ? prox.titulo.replace(/ — .*$/, '') : (!v.inicio ? 'definir as datas' : null) };
}

export function formViagem(v = null, onSalvo) {
  sheet({
    titulo: v ? 'Editar viagem' : 'Nova viagem',
    campos: [
      { nome: 'nome', rotulo: 'Nome', valor: v?.nome, req: true, ph: 'Férias no Nordeste' },
      { nome: 'destino', rotulo: 'Destino', valor: v?.destino, ph: 'Recife' },
      { nome: 'inicio', rotulo: 'Ida', tipo: 'date', valor: v?.inicio },
      { nome: 'fim', rotulo: 'Volta', tipo: 'date', valor: v?.fim },
      { nome: 'pessoas', rotulo: 'Pessoas', tipo: 'number', valor: v?.pessoas ?? 4 },
      { nome: 'orcamento', rotulo: 'Orçamento previsto (R$)', tipo: 'number', valor: v?.orcamento },
      { nome: 'caixinha', rotulo: 'Já guardado (R$)', tipo: 'number', valor: v?.caixinha }
    ],
    apagar: v ? () => onSalvo?.('apagar') : null,
    onSubmit: (d) => {
      if (d.inicio && d.fim && d.fim < d.inicio) throw new Error('A volta é antes da ida');
      const dados = { ...d, pessoas: Number(d.pessoas) || null, orcamento: Number(d.orcamento) || 0, caixinha: Number(d.caixinha) || 0 };
      const salvo = S.put('viagens', { ...(v || { roteiro: [] }), ...dados, cor: v?.cor || CORES[S.list('viagens').length % CORES.length] });
      onSalvo?.(salvo, v);
    }
  });
}

export default {
  render() {
    const h = today();
    const vs = S.list('viagens');
    const futuras = vs.filter(v => !v.fim || v.fim >= h).sort((a, b) => (a.inicio || '9999').localeCompare(b.inicio || '9999'));
    const passadas = vs.filter(v => v.fim && v.fim < h).sort((a, b) => b.fim.localeCompare(a.fim));
    const card = (v) => {
      const { st, prox } = statusViagem(v);
      const dias = v.inicio ? diffDays(h, v.inicio) : null;
      return `<a href="#/viagem/${v.id}" class="card" style="text-decoration:none;color:inherit">
        <div class="row"><div class="badge" style="background:${v.cor || '#3B6FD8'}"><b>${dias === null ? '—' : dias <= 0 ? 'já' : dias}</b><span>${dias === null || dias > 0 ? 'dias' : 'em curso'}</span></div>
        <div style="flex:1;display:flex;flex-direction:column;gap:2px"><span style="font-size:16px;font-weight:700">${esc(v.nome)}</span>
        <span class="small muted">${esc([v.destino, v.inicio ? `${ddmm(v.inicio)} a ${ddmm(v.fim || v.inicio)}` : 'datas em aberto', v.pessoas ? `${v.pessoas} pessoas` : ''].filter(Boolean).join(' · '))}</span></div></div>
        <div class="row" style="gap:6px;flex-wrap:wrap">${st.map(s => `<span class="tag" style="color:${s.c};background:${s.b}">${s.l}</span>`).join('')}</div>
        ${v.orcamento ? `<div class="small muted">Guardado ${brl(v.caixinha)} de ${brl(v.orcamento)}</div>` : ''}
        ${prox ? `<div class="small" style="font-weight:600;color:var(--amber-d);background:var(--amber-t);border-radius:10px;padding:8px 10px">Próximo passo: ${esc(prox)}</div>` : ''}</a>`;
    };
    return `<h1>Viagens</h1>
      <div class="btns"><button class="btn dark" data-act="nova">${icon('plus', 'sm')}Nova viagem</button></div>
      ${futuras.length ? futuras.map(card).join('') : vazio('Nenhuma viagem planejada ainda.')}
      ${passadas.length ? `<p class="lbl" style="margin-top:6px">Já fomos</p>${passadas.map(v => `<a href="#/viagem/${v.id}" class="card" style="text-decoration:none;color:inherit;flex-direction:row;justify-content:space-between;align-items:center"><span style="display:flex;flex-direction:column"><b style="font-size:14px">${esc(v.nome)}</b><span class="small muted">${ddmm(v.inicio)} a ${ddmm(v.fim)}</span></span>${icon('next')}</a>`).join('')}` : ''}`;
  },
  acts: {
    nova: () => formViagem(null, (v) => { if (v && v !== 'apagar') location.hash = `#/viagem/${v.id}`; })
  }
};
