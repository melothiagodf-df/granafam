import { icon, esc } from './util.js';
import { CONFIG } from './config.js';

export const TABS = [
  { r: 'hoje', nome: 'Hoje', ic: 'home' },
  { r: 'agenda', nome: 'Agenda', ic: 'cal' },
  { r: 'dinheiro', nome: 'Dinheiro', ic: 'wallet' },
  { r: 'planner', nome: 'Planner', ic: 'check' },
  { r: 'viagens', nome: 'Viagens', ic: 'bag' }
];

export function renderNav(rota) {
  const ativa = { lote: 'agenda', viagem: 'viagens' }[rota] || rota;
  document.getElementById('nav').innerHTML = `<div class="nav-in">${TABS.map(t =>
    `<a href="#/${t.r}" class="${t.r === ativa ? 'on' : ''}" ${t.r === ativa ? 'aria-current="page"' : ''}>${icon(t.ic)}${t.nome}</a>`).join('')}</div>`;
}

export const rerender = () => window.dispatchEvent(new Event('nb:render'));

let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// Folha de baixo com formulário. campos: [{nome, rotulo, tipo, valor, opcoes, req}]
export function sheet({ titulo, campos = [], html = '', enviar = 'Salvar', apagar = null, onSubmit }) {
  const root = document.getElementById('sheet-root');
  const campo = (c) => {
    const id = 'f-' + c.nome, v = c.valor ?? '';
    if (c.tipo === 'select') return `<label class="f" for="${id}">${esc(c.rotulo)}<select id="${id}" name="${c.nome}">${c.opcoes.map(o => `<option value="${esc(o.v)}" ${String(o.v) === String(v) ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select></label>`;
    if (c.tipo === 'textarea') return `<label class="f" for="${id}">${esc(c.rotulo)}<textarea id="${id}" name="${c.nome}" ${c.req ? 'required' : ''} placeholder="${esc(c.ph || '')}">${esc(v)}</textarea></label>`;
    if (c.tipo === 'dias') return `<fieldset class="f" style="border:0;padding:0;margin:0"><legend style="font-size:13px;font-weight:600;margin-bottom:6px">${esc(c.rotulo)}</legend><div class="chips" style="margin:0">${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d, i) => `<label class="chip"><input type="checkbox" name="${c.nome}" value="${i}" ${(v || []).includes(i) ? 'checked' : ''}> ${d}</label>`).join('')}</div></fieldset>`;
    return `<label class="f" for="${id}">${esc(c.rotulo)}<input id="${id}" name="${c.nome}" type="${c.tipo || 'text'}" value="${esc(v)}" ${c.req ? 'required' : ''} ${c.step ? `step="${c.step}"` : ''} inputmode="${c.tipo === 'number' ? 'decimal' : 'text'}" placeholder="${esc(c.ph || '')}"></label>`;
  };
  root.innerHTML = `<div class="sheet-bg" data-close><form class="sheet" role="dialog" aria-modal="true" aria-label="${esc(titulo)}" novalidate>
    <div class="between"><h2>${esc(titulo)}</h2><button type="button" class="iconbtn" data-close aria-label="Fechar"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    ${html}${campos.map(campo).join('')}
    <p class="err" hidden></p>
    <button class="btn green block" type="submit">${esc(enviar)}</button>
    ${apagar ? `<button class="btn line block" type="button" data-del>${icon('trash', 'sm')}Apagar</button>` : ''}
  </form></div>`;
  const bg = root.firstElementChild, form = bg.querySelector('form'), err = form.querySelector('.err');
  const fechar = () => { root.innerHTML = ''; };
  bg.addEventListener('click', e => { if (e.target.hasAttribute?.('data-close') || e.target.closest('button[data-close]')) fechar(); });
  form.querySelector('[data-del]')?.addEventListener('click', () => { if (confirm('Apagar mesmo?')) { apagar(); fechar(); } });
  form.addEventListener('input', () => { err.hidden = true; });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(form), dados = {};
    campos.forEach(c => { dados[c.nome] = c.tipo === 'dias' ? fd.getAll(c.nome).map(Number) : (fd.get(c.nome) ?? '').toString().trim(); });
    const falta = campos.find(c => c.req && !dados[c.nome]);
    if (falta) { err.textContent = `Preencha: ${falta.rotulo}`; err.hidden = false; form.querySelector(`[name="${falta.nome}"]`)?.focus(); return; }
    try { const r = await onSubmit(dados, form); if (r !== false) fechar(); }
    catch (x) { err.textContent = x.message || 'Algo deu errado'; err.hidden = false; }
  });
  setTimeout(() => form.querySelector('input,select,textarea')?.focus(), 50);
}

export const pessoasOpts = () => CONFIG.PESSOAS.map(p => ({ v: p.id, t: p.nome })).concat([{ v: 'A', t: 'Os dois' }]);
export const who = (id) => `<span class="who ${esc(id || 'A')}" title="${esc((CONFIG.PESSOAS.find(p => p.id === id) || { nome: 'Os dois' }).nome)}">${esc(id === 'A' || !id ? '2' : id)}</span>`;
export const box = (on) => `<span class="box ${on ? 'on' : ''}" aria-hidden="true">${on ? '✓' : ''}</span>`;
