import * as S from '../store.js';
import * as R from '../rules.js';
import { esc, ddmm, dtLabel, icon, brl, addDays, diffDays, today } from '../util.js';
import { sheet, rerender, toast } from '../ui.js';
import { formViagem } from './viagens.js';
import { vazio } from './comum.js';
import * as B from '../fin/bridge.js';

let aba = 'resumo';
const TIPOS_ARQ = { embarque: 'Cartão de embarque', passagem: 'Passagem / comprovante', hospedagem: 'Reserva de hospedagem', seguro: 'Seguro viagem', ingresso: 'Ingresso', documento: 'Documento', outro: 'Outro' };

function adivinharTipo(nome) {
  const n = nome.toLowerCase();
  if (/boarding|embarque|bpass/.test(n)) return 'embarque';
  if (/hotel|reserva|booking|airbnb|pousada|hosped/.test(n)) return 'hospedagem';
  if (/seguro|insurance/.test(n)) return 'seguro';
  if (/ingresso|ticket/.test(n)) return 'ingresso';
  if (/passag|e-?ticket|itiner|voo|latam|gol|azul/.test(n)) return 'passagem';
  if (/rg|cnh|passaporte|certid/.test(n)) return 'documento';
  return 'outro';
}

function formTrecho(v, t = null, tipo = 'voo') {
  tipo = t?.tipo || tipo;
  const camposVoo = [
    { nome: 'codigo', rotulo: 'Voo (código)', valor: t?.codigo, ph: 'LA 3412' },
    { nome: 'de', rotulo: 'De', valor: t?.de ?? 'BSB', req: true },
    { nome: 'para', rotulo: 'Para', valor: t?.para, req: true, ph: 'REC' },
    { nome: 'saida', rotulo: 'Saída', tipo: 'datetime-local', valor: t?.saida ?? (v.inicio ? v.inicio + 'T08:00' : ''), req: true }
  ];
  const camposHosp = [
    { nome: 'nome', rotulo: 'Hospedagem', valor: t?.nome, req: true },
    { nome: 'cidade', rotulo: 'Cidade', valor: t?.cidade ?? v.destino },
    { nome: 'entrada', rotulo: 'Entrada', tipo: 'date', valor: t?.entrada ?? v.inicio, req: true },
    { nome: 'saidaH', rotulo: 'Saída', tipo: 'date', valor: t?.saidaH ?? v.fim, req: true },
    { nome: 'valor', rotulo: 'Valor total (R$)', tipo: 'number', valor: t?.valor },
    { nome: 'cancelamento', rotulo: 'Cancelamento grátis até', tipo: 'date', valor: t?.cancelamento }
  ];
  sheet({
    titulo: t ? 'Editar' : tipo === 'voo' ? 'Adicionar voo' : 'Adicionar hospedagem',
    campos: tipo === 'voo' ? camposVoo : camposHosp,
    apagar: t ? () => { R.apagarDerivados('trecho', t.id); S.del('trechos', t.id); } : null,
    onSubmit: (d) => {
      if (tipo === 'hospedagem' && d.saidaH < d.entrada) throw new Error('A saída é antes da entrada');
      if (tipo === 'voo') { d.de = d.de.toUpperCase(); d.para = d.para.toUpperCase(); }
      const novo = S.put('trechos', { ...(t || {}), ...d, tipo, viagemId: v.id, valor: Number(d.valor) || null });
      if (t) { const n = R.cascataTrecho(novo, t); if (n) toast(`${n} item(ns) ligados foram ajustados`); }
      if (tipo === 'hospedagem' && !t) {
        // Fecha a tarefa de reservar hospedagem desta viagem, se existir
        S.find('tarefas', x => x.origem?.tipo === 'viagem' && x.origem.id === v.id && /hosped/i.test(x.titulo) && !x.feita).forEach(x => S.patch('tarefas', x.id, { feita: true, feitaEm: today() }));
        if (d.cancelamento) S.put('lembretes', { texto: `Último dia pra cancelar grátis: ${d.nome}`, quando: addDays(d.cancelamento, -2) + 'T09:00', enviado: false, origem: { tipo: 'trecho', id: novo.id } });
      }
    }
  });
}

function abaResumo(v) {
  const tr = S.find('trechos', t => t.viagemId === v.id).sort((a, b) => (a.saida || a.entrada || '').localeCompare(b.saida || b.entrada || ''));
  const lig = {
    eventos: S.find('eventos', e => (e.origem?.tipo === 'viagem' && e.origem.id === v.id) || (e.origem?.tipo === 'trecho' && tr.some(t => t.id === e.origem.id))).length,
    tarefas: S.find('tarefas', t => t.origem?.tipo === 'viagem' && t.origem.id === v.id),
    lanc: B.pronto() ? B.previstosDe('viagem', v.id) : [],
    lemb: S.find('lembretes', l => l.origem?.tipo === 'trecho' && tr.some(t => t.id === l.origem.id))
  };
  const voo = (t) => {
    const lembrete = S.find('lembretes', l => l.origem?.tipo === 'trecho' && l.origem.id === t.id)[0];
    return `<button class="card" style="text-align:left;cursor:pointer" data-act="editarTrecho" data-id="${t.id}">
      <div class="between"><p class="lbl">Voo</p><span class="small muted" style="font-weight:700">${esc(t.codigo || '')}</span></div>
      <div class="row"><span style="font-size:22px;font-weight:800">${esc(t.de)}</span><span style="flex:1;height:1px;background:#D5D9D2"></span>${icon('arrow', 'sm')}<span style="flex:1;height:1px;background:#D5D9D2"></span><span style="font-size:22px;font-weight:800">${esc(t.para)}</span></div>
      <div class="small muted">${esc(dtLabel(t.saida))}</div>
      ${lembrete ? `<div class="row small" style="gap:8px;font-weight:600;color:var(--green);background:var(--green-t);border-radius:10px;padding:8px 10px">${icon('bell', 'sm')}Check-in: ${esc(dtLabel(lembrete.quando))}</div>` : ''}</button>`;
  };
  const hosp = (t) => `<button class="card" style="text-align:left;cursor:pointer" data-act="editarTrecho" data-id="${t.id}">
      <p class="lbl">Hospedagem</p><b style="font-size:15px">${esc(t.nome)}</b>
      <span class="small muted">${esc([t.cidade, `${ddmm(t.entrada)} a ${ddmm(t.saidaH)}`, t.valor ? brl(t.valor) : ''].filter(Boolean).join(' · '))}</span>
      ${t.cancelamento ? `<span class="small" style="color:var(--amber-d);font-weight:600">Cancelamento grátis até ${ddmm(t.cancelamento)}</span>` : ''}</button>`;
  const pct = v.orcamento ? Math.min(100, Math.round((v.caixinha || 0) / v.orcamento * 100)) : 0;
  return `${v.orcamento ? `<div class="card"><div class="between small" style="font-weight:600"><span>Guardado ${brl(v.caixinha)} de ${brl(v.orcamento)}</span><span>${pct}%</span></div><div class="progress"><div style="width:${pct}%;background:var(--blue)"></div></div></div>` : ''}
    ${tr.map(t => t.tipo === 'voo' ? voo(t) : hosp(t)).join('')}
    <div class="btns"><button class="btn line sm" data-act="novoTrecho" data-tipo="voo">${icon('plus', 'sm')}Voo</button><button class="btn line sm" data-act="novoTrecho" data-tipo="hospedagem">${icon('plus', 'sm')}Hospedagem</button></div>
    <div class="card"><p class="lbl">Espalhado pelo app</p>
      <a class="between" href="#/agenda" style="text-decoration:none;color:inherit;min-height:40px"><span class="row"><span class="dot" style="background:var(--blue)"></span><span><b style="font-size:14px">Agenda</b><br><span class="small muted">${lig.eventos} compromisso(s)</span></span></span>${icon('next', 'sm')}</a>
      <a class="between" href="#/planner" style="text-decoration:none;color:inherit;min-height:40px"><span class="row"><span class="dot" style="background:var(--green)"></span><span><b style="font-size:14px">Planner</b><br><span class="small muted">${lig.tarefas.filter(t => !t.feita).length} abertas de ${lig.tarefas.length}</span></span></span>${icon('next', 'sm')}</a>
      <a class="between" href="#/dinheiro" style="text-decoration:none;color:inherit;min-height:40px"><span class="row"><span class="dot" style="background:var(--amber)"></span><span><b style="font-size:14px">Dinheiro</b><br><span class="small muted">${lig.lanc.length ? lig.lanc.map(l => `${brl(l.valor)} previsto em ${ddmm(l.data)}`).join(', ') : 'nada previsto'}</span></span></span>${icon('next', 'sm')}</a>
      <div class="row" style="min-height:40px"><span class="dot" style="background:#6E4FC0"></span><span><b style="font-size:14px">Lembretes</b><br><span class="small muted">${lig.lemb.length ? lig.lemb.map(l => esc(dtLabel(l.quando))).join(' · ') : 'nenhum'}</span></span></div>
    </div>`;
}

function abaRoteiro(v) {
  const n = v.inicio && v.fim ? diffDays(v.inicio, v.fim) + 1 : Math.max(1, ...(v.roteiro || []).map(r => r.dia), 1);
  const dias = Array.from({ length: Math.min(n, 30) }, (_, i) => i + 1);
  return dias.map(d => {
    const itens = (v.roteiro || []).filter(r => r.dia === d);
    return `<div class="card" style="flex-direction:row;gap:14px"><div style="width:44px;text-align:center;flex-shrink:0"><div class="small muted" style="font-weight:700">DIA</div><div style="font-size:20px;font-weight:800;color:var(--blue)">${d}</div>${v.inicio ? `<div class="small muted">${ddmm(addDays(v.inicio, d - 1))}</div>` : ''}</div>
      <div style="flex:1;display:flex;flex-direction:column;gap:8px">${itens.map(r => `<button style="background:none;border:0;padding:0;text-align:left;cursor:pointer" data-act="editarRoteiro" data-rid="${r.rid}"><b style="font-size:14px">${esc(r.titulo)}</b>${r.texto ? `<br><span class="small muted">${esc(r.texto)}</span>` : ''}</button>`).join('')}
      <button class="btn line sm" style="align-self:flex-start" data-act="novoRoteiro" data-dia="${d}">${icon('plus', 'sm')}Programação</button></div></div>`;
  }).join('');
}

function abaArquivos(v) {
  const arqs = S.find('arquivos', a => a.viagemId === v.id).sort((a, b) => b.criado - a.criado);
  return `<label class="btn soft block" style="min-height:56px;border-style:dashed">${icon('up', 'sm')}Enviar PDF ou foto<input type="file" accept="application/pdf,image/*" data-change="upload" hidden></label>
    ${arqs.length ? arqs.map(a => `<div class="card" style="flex-direction:row;align-items:center"><div style="width:40px;height:48px;border-radius:8px;background:#F0F2ED;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;color:var(--muted);flex-shrink:0">${esc((a.nome.split('.').pop() || '').toUpperCase().slice(0, 4))}</div>
      <div style="flex:1;display:flex;flex-direction:column;gap:4px;min-width:0"><a href="${esc(a.url)}" target="_blank" rel="noopener" style="font-size:14px;font-weight:600;color:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.nome)}</a>
      <select data-change="tipoArq" data-id="${a.id}" aria-label="Tipo do arquivo" style="align-self:flex-start;border:0;font-size:11px;font-weight:700;color:var(--blue);background:var(--blue-t);border-radius:99px;padding:3px 8px">${Object.entries(TIPOS_ARQ).map(([k, n]) => `<option value="${k}" ${a.tipo === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <button class="iconbtn" data-act="apagarArq" data-id="${a.id}" aria-label="Apagar ${esc(a.nome)}">${icon('trash', 'sm')}</button></div>`).join('') : vazio('Nenhum arquivo ainda. Reservas, cartões de embarque, seguro…')}`;
}

export default {
  render([id]) {
    const v = S.get('viagens', id);
    if (!v) return `<div class="topbar"><a class="iconbtn" href="#/viagens" aria-label="Voltar">${icon('back')}</a></div>${vazio('Viagem não encontrada.')}`;
    const tabs = [['resumo', 'Resumo'], ['roteiro', 'Roteiro'], ['arquivos', 'Arquivos']].map(([k, n]) => `<button class="${aba === k ? 'on' : ''}" data-act="aba" data-k="${k}">${n}</button>`).join('');
    return `<div class="trip-head" style="background:${v.cor || 'var(--blue)'}">
        <div class="between"><a class="iconbtn" href="#/viagens" aria-label="Voltar para Viagens" style="color:#fff;margin-left:-12px">${icon('back')}</a>
        <button class="iconbtn" style="color:#fff" data-act="editar" aria-label="Editar viagem">${icon('edit')}</button></div>
        <p style="margin:0;font-size:13px;font-weight:600;opacity:.9">${v.inicio ? `${ddmm(v.inicio)} a ${ddmm(v.fim || v.inicio)}` : 'Datas em aberto'}${v.pessoas ? ` · ${v.pessoas} pessoas` : ''}</p>
        <h1 style="color:#fff">${esc(v.nome)}</h1>${v.destino ? `<p style="margin:0;font-weight:600;opacity:.9">${esc(v.destino)}</p>` : ''}
        <div class="seg" style="margin-top:6px">${tabs}</div></div>
      ${aba === 'resumo' ? abaResumo(v) : aba === 'roteiro' ? abaRoteiro(v) : abaArquivos(v)}`;
  },
  aoAbrir() { aba = 'resumo'; },
  acts: {
    aba: ({ k }) => { aba = k; rerender(); },
    editar: (_, __, [id]) => formViagem(S.get('viagens', id), (novo, antes) => {
      if (novo === 'apagar') {
        R.apagarDerivados('viagem', id);
        S.batch(() => { S.find('trechos', t => t.viagemId === id).forEach(t => { R.apagarDerivados('trecho', t.id); S.del('trechos', t.id); }); S.find('arquivos', a => a.viagemId === id).forEach(a => S.del('arquivos', a.id)); S.del('viagens', id); });
        location.hash = '#/viagens'; return;
      }
      const n = R.cascataViagem(novo, antes); if (n) toast(`${n} item(ns) ligados foram ajustados`);
    }),
    novoTrecho: ({ tipo }, _, [id]) => formTrecho(S.get('viagens', id), null, tipo),
    editarTrecho: ({ id: tid }, _, [id]) => formTrecho(S.get('viagens', id), S.get('trechos', tid)),
    novoRoteiro: ({ dia }, _, [id]) => formRoteiro(S.get('viagens', id), Number(dia)),
    editarRoteiro: ({ rid }, _, [id]) => { const v = S.get('viagens', id); formRoteiro(v, null, (v.roteiro || []).find(r => r.rid === rid)); },
    upload: async (_, el, [id]) => {
      const f = el.files[0]; if (!f) return;
      toast('Enviando…');
      const { url, caminho } = await S.subirArquivo(f, `viagens/${id}`);
      const tipo = adivinharTipo(f.name);
      S.put('arquivos', { viagemId: id, nome: f.name, url, caminho, tipo, mime: f.type });
      toast(`Guardado como ${TIPOS_ARQ[tipo]}`);
      const v = S.get('viagens', id);
      if (tipo === 'embarque' || tipo === 'passagem') { if (!S.find('trechos', t => t.viagemId === id && t.tipo === 'voo').length) setTimeout(() => formTrecho(v, null, 'voo'), 400); }
      if (tipo === 'hospedagem') { if (!S.find('trechos', t => t.viagemId === id && t.tipo === 'hospedagem').length) setTimeout(() => formTrecho(v, null, 'hospedagem'), 400); }
    },
    tipoArq: ({ id }, el) => S.patch('arquivos', id, { tipo: el.value }),
    apagarArq: ({ id }) => { if (confirm('Apagar este arquivo?')) S.del('arquivos', id); }
  }
};

function formRoteiro(v, dia, item = null) {
  sheet({
    titulo: item ? 'Editar programação' : `Dia ${dia}`,
    campos: [{ nome: 'titulo', rotulo: 'Programação', valor: item?.titulo, req: true, ph: 'Praia de Carneiros' }, { nome: 'texto', rotulo: 'Detalhes', valor: item?.texto }],
    apagar: item ? () => S.patch('viagens', v.id, { roteiro: v.roteiro.filter(r => r.rid !== item.rid) }) : null,
    onSubmit: (d) => {
      const rot = [...(v.roteiro || [])];
      if (item) Object.assign(rot.find(r => r.rid === item.rid), d);
      else rot.push({ rid: Math.random().toString(36).slice(2, 8), dia, ...d });
      S.patch('viagens', v.id, { roteiro: rot });
    }
  });
}
