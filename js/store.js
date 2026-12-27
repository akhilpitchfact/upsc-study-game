// Three backends with the same shape:
//  - local: localStorage on this device (demo, or one shared phone/laptop)
//  - sheet: a Google Sheet through Apps Script (backend/Code.gs); free, a few KB per sync, refreshes every minute
//  - firebase: Firestore + Google sign-in, live updates
const FB_VERSION = '10.12.2';

export async function createStore(cfg) {
  if (cfg.mode === 'sheet' && cfg.sheetUrl) return sheetStore(cfg);
  if (cfg.mode === 'firebase' && cfg.firebase && cfg.firebase.apiKey) return firebaseStore(cfg);
  return localStore();
}

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

function localStore() {
  const P = 'upsc-game-v1:';
  const mem = {};   // fallback when localStorage is blocked (private mode, sandboxed previews)
  const read = (k, d) => { try { const v = localStorage.getItem(P + k); if (v) return JSON.parse(v); } catch { /* blocked */ } return k in mem ? mem[k] : d; };
  const write = (k, v) => { mem[k] = v; try { localStorage.setItem(P + k, JSON.stringify(v)); } catch { /* blocked */ } };
  const subs = {};
  const emit = k => (subs[k] || []).forEach(cb => cb(read(k, k.startsWith('player:') ? null : [])));
  const on = (k, cb) => { (subs[k] ||= []).push(cb); return () => { subs[k] = subs[k].filter(f => f !== cb); }; };
  // Other tabs on the same device
  window.addEventListener('storage', e => { if (e.key && e.key.startsWith(P)) emit(e.key.slice(P.length)); });

  const collection = name => ({
    subscribe(cb) { const off = on(name, cb); cb(read(name, [])); return off; },
    async add(item) { const items = read(name, []); items.push({ ...item, id: newId() }); write(name, items); emit(name); },
    async update(id, patch) { write(name, read(name, []).map(i => i.id === id ? { ...i, ...patch } : i)); emit(name); },
    async remove(id) { write(name, read(name, []).filter(i => i.id !== id)); emit(name); },
  });

  return {
    mode: 'local',
    user: null,
    async signIn() {}, async signOut() {},
    subscribePlayer(pid, cb) { const k = 'player:' + pid; const off = on(k, cb); cb(read(k, null)); return off; },
    async savePlayer(pid, data) { write('player:' + pid, data); emit('player:' + pid); },
    todos: collection('todos'),
    cards: collection('cards'),
  };
}

function sheetStore(cfg) {
  const P = 'upsc-game-v1:';
  const get = k => { try { return localStorage.getItem(P + k); } catch { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(P + k) : localStorage.setItem(P + k, v); } catch { /* blocked */ } };
  let pass = get('passcode');
  let st = { rev: -1, players: {}, todos: [], cards: [] };
  try { const c = JSON.parse(get('sheetcache') || 'null'); if (c && c.players) st = c; } catch { /* none */ }
  const subs = { todos: [], cards: [], players: {} };
  const emit = () => {
    subs.todos.forEach(f => f(st.todos)); subs.cards.forEach(f => f(st.cards));
    Object.entries(subs.players).forEach(([pid, fs]) => fs.forEach(f => f(st.players[pid] || null)));
  };
  const cache = () => set('sheetcache', JSON.stringify(st));

  async function call(body) {
    // text/plain avoids a CORS preflight, which Apps Script can't answer.
    const res = await fetch(cfg.sheetUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...body, passcode: pass }) });
    const j = await res.json();
    if (j.error === 'passcode') { pass = null; set('passcode', null); throw new Error('passcode'); }
    if (j.error) throw new Error(j.error);
    return j;
  }
  async function pull() {
    const j = await call({ action: 'get', rev: st.rev });
    if (j.unchanged) return;
    st = { rev: j.rev, players: j.players || {}, todos: j.todos || [], cards: j.cards || [] };
    Object.assign(st.players, pending);   // keep this phone's unsent progress
    cache(); emit();
  }
  // Writes apply on this phone first, then go to the Sheet. If the other phone wrote in between, re-download.
  let queue = Promise.resolve();
  function write(body) {
    queue = queue.then(async () => {
      try { const j = await call(body); if (j.prevRev !== st.rev) await pull(); else { st.rev = j.rev; cache(); } }
      catch (e) { console.warn('sync', e); if (e.message === 'passcode') location.reload(); }
    });
    return queue;
  }
  const pending = {}; let timer = null;
  const pullQueued = () => { queue = queue.then(() => pull().catch(() => {})); };
  function flushPlayers() { timer = null; Object.entries(pending).forEach(([pid, data]) => { delete pending[pid]; write({ action: 'savePlayer', pid, data }); }); }

  setInterval(() => { if (document.visibilityState === 'visible' && pass) pullQueued(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && pass) pullQueued(); });
  window.addEventListener('pagehide', () => { if (timer) { clearTimeout(timer); flushPlayers(); } });

  const collection = name => ({
    subscribe(cb) { subs[name].push(cb); cb(st[name]); return () => { subs[name] = subs[name].filter(f => f !== cb); }; },
    async add(item) { const it = { ...item, id: newId() }; st[name] = [...st[name], it]; cache(); emit(); await write({ action: 'add', col: name, item: it }); },
    async update(id, patch) { st[name] = st[name].map(i => i.id === id ? { ...i, ...patch } : i); cache(); emit(); await write({ action: 'update', col: name, id, patch }); },
    async remove(id) { st[name] = st[name].filter(i => i.id !== id); cache(); emit(); await write({ action: 'remove', col: name, id }); },
  });

  return {
    mode: 'sheet',
    user: null,
    hasPasscode: () => !!pass,
    setPasscode(p) { pass = String(p || '').trim(); set('passcode', pass); },
    // First download. Throws 'passcode' if it's wrong; other errors mean offline (cached data is used).
    async connect() { await pull(); },
    // Latest PIB releases, read by the Sheet script from pib.gov.in (refreshed at most every 3 hours).
    async pib(force = false) { return call({ action: 'pib', force }); },
    async signIn() {}, async signOut() {},
    subscribePlayer(pid, cb) { (subs.players[pid] ||= []).push(cb); cb(st.players[pid] || null); return () => {}; },
    async savePlayer(pid, data) {
      st.players[pid] = JSON.parse(JSON.stringify(data)); cache();
      pending[pid] = st.players[pid];
      clearTimeout(timer); timer = setTimeout(flushPlayers, 2000);   // batch a quiz's answers into one sync
    },
    todos: collection('todos'),
    cards: collection('cards'),
  };
}

async function firebaseStore(cfg) {
  const base = `https://www.gstatic.com/firebasejs/${FB_VERSION}/`;
  const [appMod, authMod, fs] = await Promise.all([
    import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js'),
  ]);
  const app = appMod.initializeApp(cfg.firebase);
  const auth = authMod.getAuth(app);
  let db;
  try {
    // Offline cache: repeat visits load from the device, good on slow networks.
    db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
  } catch { db = fs.getFirestore(app); }

  try { await authMod.getRedirectResult(auth); } catch (e) { console.warn(e); }
  const user = await new Promise(res => { const off = authMod.onAuthStateChanged(auth, u => { off(); res(u); }); });
  const hid = cfg.householdId || 'home';

  const collection = name => {
    const ref = fs.collection(db, 'households', hid, name);
    return {
      subscribe(cb) {
        return fs.onSnapshot(fs.query(ref, fs.orderBy('createdAt')),
          snap => cb(snap.docs.map(d => ({ ...d.data(), id: d.id }))),
          err => console.error(name, err));
      },
      async add(item) { await fs.addDoc(ref, item); },
      async update(id, patch) { await fs.updateDoc(fs.doc(ref, id), patch); },
      async remove(id) { await fs.deleteDoc(fs.doc(ref, id)); },
    };
  };

  return {
    mode: 'firebase',
    user,
    async signIn() {
      const provider = new authMod.GoogleAuthProvider();
      try { await authMod.signInWithPopup(auth, provider); }
      catch (e) { if (String(e.code).includes('popup')) return authMod.signInWithRedirect(auth, provider); throw e; }
      location.reload();
    },
    async signOut() { await authMod.signOut(auth); location.reload(); },
    subscribePlayer(pid, cb) {
      return fs.onSnapshot(fs.doc(db, 'households', hid, 'players', pid),
        snap => cb(snap.exists() ? snap.data() : null), err => console.error('player', err));
    },
    async savePlayer(pid, data) { await fs.setDoc(fs.doc(db, 'households', hid, 'players', pid), data); },
    todos: collection('todos'),
    cards: collection('cards'),
  };
}
