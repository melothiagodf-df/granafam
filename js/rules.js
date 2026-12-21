// Motor de integração: regras fixas que olham os dados e propõem (ou geram) itens nos outros módulos.
// Sugestão = proposta que a família aceita ou recusa. Geração automática só para rotinas.
import * as S from './store.js';
import { CONFIG } from './config.js';
import { today, addDays, parseISO, dtShift, dtLabel, ddmm, competencia, brl } from './util.js';
import * as G from './google.js';
import * as B from './fin/bridge.js';

const origemDe = (tipo, id) => ({ tipo, id });
const temOrigem = (col, tipo, id, extra = () => true) =>
  S.find(col, x => x.origem && x.origem.tipo === tipo && x.origem.id === id && extra(x)).length > 0;

// ---------- Regras de sugestão ----------
const REGRAS = [
  // Viagem → evento na agenda
  (st) => S.list('viagens').filter(v => v.inicio && !temOrigem('eventos', 'viagem', v.id)).map(v => ({
    chave: `viagem-evento:${v.id}`, regra: 'viagem-evento',
    texto: `Colocar "${v.nome}" na agenda (${ddmm(v.inicio)} a ${ddmm(v.fim || v.inicio)})?`, cta: 'Pôr na agenda',
    acao: { tipo: 'evento', dados: { titulo: v.nome, cat: 'viagem', data: v.inicio, fim: v.fim, origem: origemDe('viagem', v.id) } }
  })),
  // Viagem → tarefas padrão
  (st) => S.list('viagens').filter(v => !temOrigem('tarefas', 'viagem', v.id)).map(v => {
    const prazo = v.inicio ? addDays(v.inicio, -60) : addDays(today(), 14);
    const p = prazo < today() ? addDays(today(), 7) : prazo;
    return {
      chave: `viagem-tarefas:${v.id}`, regra: 'viagem-tarefas',
      texto: `Criar as tarefas de "${v.nome}": passagens, hospedagem e documentos?`, cta: 'Criar tarefas',
      acao: { tipo: 'tarefas', dados: ['Comprar passagens', 'Reservar hospedagem', 'Conferir documentos'].map(t => ({ titulo: `${t} — ${v.nome}`, prazo: p, resp: 'T', origem: origemDe('viagem', v.id) })) }
    };
  }),
  // Viagem com orçamento → gasto previsto no Dinheiro (no mês da viagem)
  (st) => !B.pronto() ? [] : S.list('viagens').filter(v => Number(v.orcamento) > 0 && v.inicio && !B.previstosDe('viagem', v.id).length).map(v => ({
    chave: `viagem-provisao:${v.id}`, regra: 'viagem-provisao',
    texto: `Prever ${brl(v.orcamento)} de "${v.nome}" no Dinheiro, em ${competencia(v.inicio).split('-').reverse().join('/')}?`, cta: 'Prever gasto',
    acao: { tipo: 'previsto', dados: { desc: v.nome, valor: Number(v.orcamento), data: v.inicio, origem: origemDe('viagem', v.id) } }
  })),
  // Voo → lembrete de check-in
  (st) => S.list('trechos').filter(t => t.tipo === 'voo' && t.saida && !temOrigem('lembretes', 'trecho', t.id)).map(t => {
    const quando = dtShift(t.saida, -CONFIG.CHECKIN_HORAS);
    return {
      chave: `voo-checkin:${t.id}`, regra: 'voo-checkin',
      texto: `Voo ${t.de}→${t.para}: te lembrar do check-in ${dtLabel(quando)}?`, cta: 'Lembrar',
      acao: { tipo: 'lembrete', dados: { texto: `Fazer check-in do voo ${t.codigo || ''} ${t.de}→${t.para}`.replace(/\s+/g, ' '), quando, origem: origemDe('trecho', t.id) } }
    };
  }),
  // Voo → evento com horário
  (st) => S.list('trechos').filter(t => t.tipo === 'voo' && t.saida && !temOrigem('eventos', 'trecho', t.id)).map(t => ({
    chave: `voo-evento:${t.id}`, regra: 'voo-evento',
    texto: `Pôr o voo ${t.de}→${t.para} (${dtLabel(t.saida)}) na agenda?`, cta: 'Pôr na agenda',
    acao: { tipo: 'evento', dados: { titulo: `Voo ${t.de} → ${t.para}${t.codigo ? ' · ' + t.codigo : ''}`, cat: 'viagem', data: t.saida.slice(0, 10), hora: t.saida.slice(11, 16), origem: origemDe('trecho', t.id) } }
  })),
  // Aniversário → tarefa de presente
  (st) => S.list('eventos').filter(e => /anivers/i.test(e.titulo) && e.data >= today() && !temOrigem('tarefas', 'evento', e.id)).map(e => ({
    chave: `aniver-presente:${e.id}`, regra: 'aniver-presente',
    texto: `${e.titulo} em ${ddmm(e.data)}: criar a tarefa de comprar presente?`, cta: 'Criar tarefa',
    acao: { tipo: 'tarefas', dados: [{ titulo: `Comprar presente — ${e.titulo.replace(/^anivers[aá]rio\s*(d[aeo]s?)?\s*/i, '')}`, prazo: addDays(e.data, -1), resp: 'N', origem: origemDe('evento', e.id) }] }
  })),
  // Fatura fechada (ou conta fixa) vencendo em até 10 dias → tarefa de pagar
  (st) => !B.pronto() ? [] : B.vencimentos(10).filter(v => v.tipo === 'fatura' && !v.paga && !v.aberta && !temOrigem('tarefas', 'fatura', v.chave)).map(v => ({
    chave: `fatura-pagar:${v.chave}`, regra: 'fatura-pagar',
    texto: `${v.titulo} (${brl(v.valor)}) vence ${ddmm(v.data)}: criar a tarefa de pagar?`, cta: 'Criar tarefa',
    acao: { tipo: 'tarefas', dados: [{ titulo: `Pagar ${v.titulo} · ${brl(v.valor)}`, prazo: v.data, resp: 'T', origem: origemDe('fatura', v.chave) }] }
  }))
];

export function gerarSugestoes() {
  const existentes = new Set(S.list('sugestoes').map(s => s.chave));
  const novas = REGRAS.flatMap(r => r()).filter(s => !existentes.has(s.chave));
  if (!novas.length) return 0;
  S.batch(() => novas.forEach(s => S.put('sugestoes', { ...s, estado: 'nova' })));
  return novas.length;
}

// Sugestões cuja origem sumiu deixam de valer.
export function limparSugestoes() {
  S.list('sugestoes').filter(s => s.estado === 'nova').forEach(s => {
    const o = s.acao?.dados?.origem || s.acao?.dados?.[0]?.origem;
    if (!o) return;
    const col = { viagem: 'viagens', trecho: 'trechos', evento: 'eventos' }[o.tipo];
    if (col && !S.get(col, o.id)) S.del('sugestoes', s.id);
  });
}

// ---------- Aplicar ações ----------
export async function aplicar(acao) {
  const d = acao.dados;
  if (acao.tipo === 'evento') return criarEvento(d);
  if (acao.tipo === 'tarefas') { S.batch(() => d.forEach(t => S.put('tarefas', { feita: false, ...t }))); return; }
  if (acao.tipo === 'previsto') { await B.adicionarPrevisto(d); return; }
  if (acao.tipo === 'lembrete') { S.put('lembretes', { enviado: false, ...d }); return; }
}

export async function aceitar(sug) {
  await aplicar(sug.acao);
  S.patch('sugestoes', sug.id, { estado: 'aceita' });
}
export const recusar = (sug) => S.patch('sugestoes', sug.id, { estado: 'recusada' });

export async function criarEvento(d) {
  const ev = S.put('eventos', { cat: 'outros', ...d });
  if (G.conectado()) {
    try { const gid = await G.criar(ev); if (gid) S.patch('eventos', ev.id, { googleId: gid }); }
    catch (e) { console.warn('Google Agenda', e); }
  }
  return ev;
}

// ---------- Rotinas → tarefas (automático, hoje e amanhã: o resto da semana fica só na aba Rotinas) ----------
function rotinaCai(r, dia) {
  const d = parseISO(dia);
  if (r.freq === 'semanal') return (r.dias || []).includes(d.getDay());
  if (r.freq === 'mensal') return d.getDate() === Number(r.diaMes);
  if (r.freq === 'diaria') return true;
  return false;
}
export function gerarRotinas() {
  const novas = [];
  const ini = today();
  for (let i = 0; i < 2; i++) {
    const dia = addDays(ini, i);
    S.list('rotinas').filter(r => r.ativa !== false && rotinaCai(r, dia)).forEach(r => {
      const chave = `${r.id}:${dia}`;
      if (!S.find('tarefas', t => t.origem?.tipo === 'rotina' && t.origem.chave === chave).length)
        novas.push({ titulo: r.titulo, prazo: dia, resp: r.resp || 'T', feita: false, origem: { tipo: 'rotina', id: r.id, chave } });
    });
  }
  if (novas.length) S.batch(() => novas.forEach(t => S.put('tarefas', t)));
}

// ---------- Cascata: mudou a data da viagem ----------
export function cascataViagem(v, antes) {
  if (!antes || (antes.inicio === v.inicio && antes.fim === v.fim && antes.nome === v.nome && antes.orcamento === v.orcamento)) return 0;
  let n = 0;
  if (B.pronto() && B.previstosDe('viagem', v.id).length) {
    B.atualizarPrevisto({ tipo: 'viagem', id: v.id }, { desc: v.nome, valor: Number(v.orcamento) || null, data: v.inicio }).catch(e => console.warn(e));
    n++;
  }
  S.batch(() => {
    S.find('eventos', e => e.origem?.tipo === 'viagem' && e.origem.id === v.id && !e.editado).forEach(e => {
      S.patch('eventos', e.id, { titulo: v.nome, data: v.inicio, fim: v.fim }); n++;
      if (e.googleId && G.conectado()) G.atualizar({ ...e, titulo: v.nome, data: v.inicio, fim: v.fim }).catch(() => {});
    });
  });
  return n;
}
export function cascataTrecho(t, antes) {
  if (!antes || antes.saida === t.saida) return 0;
  let n = 0;
  S.batch(() => {
    S.find('lembretes', l => l.origem?.tipo === 'trecho' && l.origem.id === t.id && !l.editado).forEach(l => { S.patch('lembretes', l.id, { quando: dtShift(t.saida, -CONFIG.CHECKIN_HORAS), enviado: false }); n++; });
    S.find('eventos', e => e.origem?.tipo === 'trecho' && e.origem.id === t.id && !e.editado).forEach(e => { S.patch('eventos', e.id, { data: t.saida.slice(0, 10), hora: t.saida.slice(11, 16) }); n++; });
  });
  return n;
}

// Apaga em cascata o que foi gerado por um item (e não editado à mão).
export function apagarDerivados(tipo, id) {
  if (B.pronto() && B.previstosDe(tipo, id).length) B.removerPrevisto({ tipo, id }).catch(e => console.warn(e));
  S.batch(() => ['eventos', 'tarefas', 'lembretes'].forEach(col =>
    S.find(col, x => x.origem?.tipo === tipo && x.origem.id === id && !x.editado).forEach(x => {
      if (col === 'eventos' && x.googleId && G.conectado()) G.apagar(x.googleId).catch(() => {});
      S.del(col, x.id);
    })));
}
