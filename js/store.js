// Camada de dados. Com Firebase configurado: Realtime Database no nó CONFIG.DB_ROOT,
// sincronizado entre os aparelhos. Sem Firebase: guarda no próprio navegador (modo teste).
import { CONFIG } from './config.js';
import { uid } from './util.js';

const COLS = ['tarefas', 'rotinas', 'viagens', 'trechos', 'eventos', 'arquivos', 'lembretes', 'sugestoes', 'metas'];
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const LS_KEY = 'nosso-bolso-v2';

const listeners = new Set();
const state = Object.fromEntries(COLS.map(c => [c, {}]));
let fb = null; // { db, ref, set, update, remove, auth, ... }
export const session = { mode: 'local', user: null, ready: false };

const emit = () => listeners.forEach(fn => fn());
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

function loadLocal() {
  try { const raw = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); COLS.forEach(c => state[c] = raw[c] || {}); } catch { /* vazio */ }
}
function saveLocal() { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch { /* cota */ } }

export async function init() {
  if (!CONFIG.FIREBASE) { loadLocal(); session.mode = 'local'; session.ready = true; emit(); return session; }
  let initializeApp, dbm, authm;
  try {
    [{ initializeApp }, dbm, authm] = await Promise.all([
      import(FB + 'firebase-app.js'), import(FB + 'firebase-database.js'), import(FB + 'firebase-auth.js')
    ]);
  } catch (e) {
    session.mode = 'firebase'; session.error = 'Sem conexão com o servidor. Confira a internet e abra de novo.';
    session.ready = true; emit(); return session;
  }
  const app = initializeApp(CONFIG.FIREBASE);
  const db = dbm.getDatabase(app);
  const auth = authm.getAuth(app);
  fb = { db, auth, ...dbm, ...authm };
  session.mode = 'firebase';
  await authm.getRedirectResult(auth).catch(() => null);
  return new Promise(resolve => {
    authm.onAuthStateChanged(auth, user => {
      session.user = user;
      if (!user) { session.ready = true; emit(); resolve(session); return; }
      import('./fin/bridge.js').then(B => B.conectar(db, dbm));
      dbm.onValue(dbm.ref(db, CONFIG.DB_ROOT), snap => {
        const v = snap.val() || {};
        COLS.forEach(c => state[c] = v[c] || {});
        session.ready = true; emit(); resolve(session);
      }, err => { session.error = err.message; session.ready = true; emit(); resolve(session); });
    });
  });
}

export async function login() {
  if (!fb) return;
  const p = new fb.GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return standalone ? fb.signInWithRedirect(fb.auth, p) : fb.signInWithPopup(fb.auth, p);
}
export async function logout() { if (fb) await fb.signOut(fb.auth); }

export const list = (col) => Object.values(state[col] || {});
export const get = (col, id) => (state[col] || {})[id];
export const find = (col, pred) => list(col).filter(pred);

function persist(col, id, value) {
  if (fb) {
    const r = fb.ref(fb.db, `${CONFIG.DB_ROOT}/${col}/${id}`);
    return (value === null ? fb.remove(r) : fb.set(r, value)).catch(e => console.error('Falha ao salvar', e));
  }
  saveLocal();
}

export function put(col, obj) {
  const item = { ...obj, id: obj.id || uid(), atualizado: Date.now() };
  if (!item.criado) item.criado = Date.now();
  state[col][item.id] = item; persist(col, item.id, item); emit();
  return item;
}
export function patch(col, id, partial) {
  const cur = get(col, id); if (!cur) return null;
  return put(col, { ...cur, ...partial });
}
export function del(col, id) {
  if (!state[col][id]) return;
  delete state[col][id]; persist(col, id, null); emit();
}
// Guarda um arquivo: Firebase Storage quando configurado; senão, dentro do próprio registro (até ~1,5 MB).
export async function subirArquivo(file, pasta) {
  if (fb && CONFIG.FIREBASE.storageBucket) {
    const st = await import(FB + 'firebase-storage.js');
    const storage = st.getStorage();
    const r = st.ref(storage, `${CONFIG.DB_ROOT}/${pasta}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`);
    await st.uploadBytes(r, file, { contentType: file.type });
    return { url: await st.getDownloadURL(r), caminho: r.fullPath };
  }
  if (file.size > 1.5 * 1024 * 1024) throw new Error('Arquivo grande demais para o modo local (máx. 1,5 MB)');
  const url = await new Promise((ok, fail) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = fail; fr.readAsDataURL(file); });
  return { url, caminho: null };
}

// Grava vários de uma vez (um único render no fim).
export function batch(fn) {
  const saved = [...listeners]; listeners.clear();
  try { fn(); } finally { saved.forEach(l => listeners.add(l)); emit(); }
}
