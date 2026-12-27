// Two backends with the same shape:
//  - local: localStorage on this device (demo, or one shared phone/laptop)
//  - firebase: Firestore + Google sign-in, so both of you see the same board live
const FB_VERSION = '10.12.2';

export async function createStore(cfg) {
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
