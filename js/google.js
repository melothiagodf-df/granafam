// Google Agenda via Google Identity Services (token no navegador, sem servidor).
import { CONFIG } from './config.js';
import { addDays } from './util.js';
import { categorizar } from './parse-whatsapp.js';

const API = 'https://www.googleapis.com/calendar/v3';
const SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const TZ = 'America/Sao_Paulo';
const KEY = 'nb-gtoken';
let token = null, client = null;

try { const t = JSON.parse(localStorage.getItem(KEY) || 'null'); if (t && t.exp > Date.now()) token = t; } catch { /* sem token */ }

export const disponivel = () => !!CONFIG.GOOGLE_CLIENT_ID;
export const conectado = () => !!token && token.exp > Date.now();

function carregarGIS() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((ok, fail) => {
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client';
    s.onload = ok; s.onerror = () => fail(new Error('Não carregou o login do Google')); document.head.appendChild(s);
  });
}

export async function conectar(silencioso = false) {
  if (!disponivel()) throw new Error('Falta configurar o GOOGLE_CLIENT_ID');
  await carregarGIS();
  return new Promise((ok, fail) => {
    client = google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.GOOGLE_CLIENT_ID, scope: SCOPE, prompt: silencioso ? '' : undefined,
      callback: (r) => {
        if (r.error) return fail(new Error(r.error));
        token = { v: r.access_token, exp: Date.now() + (r.expires_in - 60) * 1000 };
        localStorage.setItem(KEY, JSON.stringify(token)); ok(true);
      }
    });
    client.requestAccessToken();
  });
}

async function call(path, opts = {}) {
  if (!conectado()) throw new Error('Google Agenda desconectada');
  const r = await fetch(API + path, { ...opts, headers: { Authorization: 'Bearer ' + token.v, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  if (r.status === 401) { token = null; localStorage.removeItem(KEY); throw new Error('Sessão do Google expirou'); }
  if (!r.ok) throw new Error('Google Agenda: ' + r.status);
  return r.status === 204 ? null : r.json();
}

const cal = () => encodeURIComponent(CONFIG.CALENDAR_ID || 'primary');

function corpo(ev) {
  const b = { summary: ev.titulo, description: ev.notas || '', extendedProperties: { private: { nbId: ev.id, nbCat: ev.cat || 'outros' } } };
  if (ev.hora) {
    const ini = `${ev.data}T${ev.hora}:00`;
    const [h, m] = ev.hora.split(':').map(Number);
    const fimH = String(Math.min(h + 1, 23)).padStart(2, '0');
    b.start = { dateTime: ini, timeZone: TZ };
    b.end = { dateTime: `${ev.data}T${fimH}:${String(m).padStart(2, '0')}:00`, timeZone: TZ };
  } else {
    b.start = { date: ev.data };
    b.end = { date: addDays(ev.fim || ev.data, 1) };
  }
  return b;
}

export async function criar(ev) { const r = await call(`/calendars/${cal()}/events`, { method: 'POST', body: JSON.stringify(corpo(ev)) }); return r.id; }
export async function atualizar(ev) { if (!ev.googleId) return; await call(`/calendars/${cal()}/events/${ev.googleId}`, { method: 'PATCH', body: JSON.stringify(corpo(ev)) }); }
export async function apagar(gid) { await call(`/calendars/${cal()}/events/${gid}`, { method: 'DELETE' }); }

// Eventos do Google num intervalo, já no formato do app.
export async function listar(de, ate) {
  const q = new URLSearchParams({ timeMin: `${de}T00:00:00-03:00`, timeMax: `${ate}T23:59:59-03:00`, singleEvents: 'true', orderBy: 'startTime', maxResults: '250' });
  const r = await call(`/calendars/${cal()}/events?${q}`);
  return (r.items || []).filter(i => i.status !== 'cancelled').map(i => {
    const p = i.extendedProperties?.private || {};
    const allDay = !!i.start.date;
    return {
      googleId: i.id, nbId: p.nbId, titulo: i.summary || '(sem título)', cat: p.nbCat || categorizar(i.summary || ''),
      data: allDay ? i.start.date : i.start.dateTime.slice(0, 10),
      hora: allDay ? '' : i.start.dateTime.slice(11, 16),
      fim: allDay ? addDays(i.end.date, -1) : ''
    };
  });
}
