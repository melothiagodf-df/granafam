import * as S from '../store.js';
import * as R from '../rules.js';
import * as G from '../google.js';
import { analisar } from '../parse-whatsapp.js';
import { esc, ddmm, wd, CATS, icon, addDays, today } from '../util.js';
import { rerender, toast } from '../ui.js';

let texto = '', res = null, fora = new Set(), viraram = new Set(), salvando = false;

export default {
  render() {
    const n = res ? res.achados.filter((_, i) => !fora.has(i)).length : 0;
    const cats = (sel, i) => `<select data-change="cat" data-i="${i}" aria-label="Categoria" style="border:1px solid var(--line);border-radius:10px;padding:6px 8px;font-size:12px;font-weight:700;background:#fff">${Object.entries(CATS).map(([k, c]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${c.nome}</option>`).join('')}</select>`;
    return `<div class="topbar"><a class="iconbtn" href="#/agenda" aria-label="Voltar para Agenda">${icon('back')}</a><h2>Colar do WhatsApp</h2></div>
      <label class="f" for="cola">Cole aqui as mensagens<textarea id="cola" data-change="texto" placeholder="[20/12 21:14] Mãe: almoço de Natal aqui em casa dia 25 ao meio-dia!">${esc(texto)}</textarea></label>
      <button class="btn dark block" data-act="ler">${icon('spark', 'sm')}Encontrar compromissos</button>
      ${res ? `
        <p class="row" style="margin:0;font-size:13px;font-weight:600;color:var(--green)">${icon('spark', 'sm')}Encontrei ${res.achados.length} compromisso${res.achados.length === 1 ? '' : 's'}${res.semData.length ? ` e ${res.semData.length} sem data` : ''}</p>
        ${res.achados.map((a, i) => `<div class="card" style="opacity:${fora.has(i) ? .5 : 1}">
          <div class="row" style="align-items:flex-start">
            <div style="width:54px;flex-shrink:0;text-align:center;background:var(--bg);border-radius:12px;padding:6px 0">
              <div style="font-size:16px;font-weight:800">${ddmm(a.data)}</div><div class="small muted" style="font-weight:600">${a.hora || wd(a.data)}</div></div>
            <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px">
              <input data-change="titulo" data-i="${i}" value="${esc(a.titulo)}" aria-label="Título" style="border:0;border-bottom:1px dashed var(--line);font-size:14px;font-weight:700;padding:2px 0;background:transparent;width:100%;min-width:0">
              <div class="row" style="gap:8px">${cats(a.cat, i)}${a.incerto ? '<span class="small" style="color:var(--amber-d);font-weight:600">confira a data</span>' : ''}</div>
            </div>
            <button class="iconbtn" style="margin:-8px -10px 0 0" data-act="fora" data-i="${i}" aria-pressed="${!fora.has(i)}" aria-label="Incluir ou tirar"><span class="box ${fora.has(i) ? '' : 'on'}">${fora.has(i) ? '' : '✓'}</span></button>
          </div>
          <p class="small muted" style="margin:0">${esc(a.autor ? a.autor + ': ' : '')}${esc(a.original.slice(0, 110))}</p>
        </div>`).join('')}
        ${res.semData.map((s, i) => `<div class="card dashed"><b style="font-size:14px">"${esc(s.titulo)}"</b>
          <span class="small muted">Sem data definida. Virar tarefa pra combinar?</span>
          ${viraram.has(i) ? '<span class="small" style="color:var(--green);font-weight:700">Virou tarefa ✓</span>' : `<button class="btn line sm" style="align-self:flex-start" data-act="virarTarefa" data-i="${i}">Virar tarefa</button>`}</div>`).join('')}
        <button class="btn green block" data-act="criar" ${!n || salvando ? 'disabled' : ''}>${salvando ? 'Criando…' : n ? `Criar ${n} na agenda${G.conectado() ? ' do Google' : ''}` : 'Nada selecionado'}</button>
      ` : ''}`;
  },
  acts: {
    texto: (_, el) => { texto = el.value; },
    ler: () => {
      texto = document.getElementById('cola').value;
      if (!texto.trim()) { toast('Cole o texto primeiro'); return; }
      res = analisar(texto); fora = new Set(); viraram = new Set(); rerender();
    },
    fora: ({ i }) => { i = +i; fora.has(i) ? fora.delete(i) : fora.add(i); rerender(); },
    cat: ({ i }, el) => { res.achados[+i].cat = el.value; },
    titulo: ({ i }, el) => { res.achados[+i].titulo = el.value; },
    virarTarefa: ({ i }) => {
      const s = res.semData[+i];
      S.put('tarefas', { titulo: `Combinar data: ${s.titulo}`, prazo: addDays(today(), 7), resp: 'T', feita: false, origem: { tipo: 'whatsapp' } });
      viraram.add(+i); rerender();
    },
    criar: async () => {
      salvando = true; rerender();
      const lista = res.achados.filter((_, i) => !fora.has(i));
      for (const a of lista) await R.criarEvento({ titulo: a.titulo || 'Compromisso', data: a.data, hora: a.hora, cat: a.cat, origem: { tipo: 'whatsapp' } });
      toast(`${lista.length} compromisso${lista.length === 1 ? '' : 's'} criado${lista.length === 1 ? '' : 's'}`);
      texto = ''; res = null; salvando = false; location.hash = '#/agenda';
    }
  }
};
