import * as S from './store.js';
import * as R from './rules.js';
import { renderNav, toast } from './ui.js';
import { icon } from './util.js';
import { CONFIG } from './config.js';
import hoje from './modules/hoje.js';
import agenda from './modules/agenda.js';
import lote from './modules/lote.js';
import planner from './modules/planner.js';
import viagens from './modules/viagens.js';
import viagem from './modules/viagem.js';
import dinheiro, { mostrarFinancas } from './modules/dinheiro.js';
import * as B from './fin/bridge.js';

const MODS = { hoje, agenda, lote, planner, viagens, viagem, dinheiro };
const view = document.getElementById('view');
let atual = { rota: 'hoje', params: [] };

function lerRota() {
  const [rota = 'hoje', ...params] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return { rota: MODS[rota] ? rota : 'hoje', params };
}

function telaLogin() {
  document.getElementById('nav').innerHTML = '';
  view.innerHTML = `<div style="min-height:70dvh;display:flex;flex-direction:column;justify-content:center;gap:16px">
    <h1>Nosso Bolso</h1><p class="sub">Entre com a conta Google da família.</p>
    ${S.session.error ? `<p class="err">${S.session.error}</p>` : ''}
    <button class="btn green block" data-login>Entrar com Google</button></div>`;
  view.querySelector('[data-login]').onclick = () => S.login().catch(e => toast(e.message));
}

export function render() {
  if (S.session.mode === 'firebase' && !S.session.user) return telaLogin();
  const { rota, params } = atual;
  const mod = MODS[rota];
  renderNav(rota);
  if (rota !== 'dinheiro') mostrarFinancas(false);
  const y = window.scrollY;
  view.innerHTML = mod.render(params);
  if (rota === atual._ultima) window.scrollTo(0, y);
  atual._ultima = rota;
  mod.depois?.(view, params);
}

function navegar() {
  atual = { ...lerRota(), _ultima: atual._ultima };
  render();
  if (atual.rota !== atual._prev) { window.scrollTo(0, 0); view.focus({ preventScroll: true }); }
  atual._prev = atual.rota;
  MODS[atual.rota].aoAbrir?.(atual.params);
}

// Ações: qualquer elemento com data-act chama MODS[rota].acts[act]
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.closest('#sheet-root form')) return;
  const mod = MODS[atual.rota];
  const fn = mod.acts?.[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  try { await fn(el.dataset, el, atual.params); } catch (x) { console.error(x); toast(x.message || 'Algo deu errado'); }
});
document.addEventListener('change', async (e) => {
  const el = e.target.closest('[data-change]');
  if (!el) return;
  const fn = MODS[atual.rota].acts?.[el.dataset.change];
  if (fn) try { await fn(el.dataset, el, atual.params); } catch (x) { toast(x.message); }
});

let regrasTimer;
function rodarRegras() {
  clearTimeout(regrasTimer);
  regrasTimer = setTimeout(() => { R.gerarRotinas(); R.limparSugestoes(); R.gerarSugestoes(); }, 300);
}

S.onChange(() => { render(); if (S.session.ready && (S.session.mode === 'local' || S.session.user)) rodarRegras(); });
window.addEventListener('hashchange', navegar);
window.addEventListener('nb:render', render);
B.onChange(() => { if (atual.rota !== 'dinheiro') render(); rodarRegras(); });

(async () => {
  view.innerHTML = `<p class="sub">Carregando…</p>`;
  await S.init();
  navegar();
  if (S.session.mode === 'local') console.info('Nosso Bolso em modo local (sem Firebase configurado).');
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();

export const modoLocal = () => S.session.mode === 'local';
export { CONFIG, icon };
