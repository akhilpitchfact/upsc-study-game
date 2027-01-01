import { createStore } from './store.js';
import { START_RATING, qRating, delta as eloDelta, title } from './elo.js';
import { getDayPlan as planFor, daysBetween, addDays, PRELIMS, MAINS, SUBJECTS, OPTIONALS, syllabus, topicKey } from './plan.js';
import { loadQuestions, pickRound } from './questions.js';

const DEFAULTS = {
  mode: 'local', timezone: 'Asia/Kolkata', householdId: 'home',
  player: { id: 'akhil', name: 'Akhil', email: '', optional: 'sociology' },
  firebase: {},
};
const BOX_DAYS = [1, 3, 7, 21, 60];           // CA card spaced repetition
// Prelims general-category cutoffs (GS Paper I, out of 200) from UPSC's published marks; CSAT qualifies at 33%.
const CUTOFF = { year: 2025, gs: 92.66, csat: 66.67, past: { 2020: 92.51, 2021: 87.54, 2022: 88.22, 2023: 75.41, 2024: 87.98, 2025: 92.66 } };
const PIB_KEY = 'upsc-game-v1:pib';
const ME_KEY = 'upsc-game-v1:me';

let CFG, store;
const S = {
  view: 'today', me: null, player: null, cards: [],
  analysis: null, qs: [], qsrc: '', round: null, review: null, timer: null, armed: null,
  pib: null, pibState: 'idle', sylOpen: null, sylTab: 'topics',
  learn: { tab: 'lessons', subj: null, i: null, paper: 'pre1', ans: {} }, lessons: {}, syl: null,
  pyqBanks: {}, pyqSub: null, pyqWant: null, pyq: null, pyqOpen: false,
};

const $ = sel => document.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: CFG.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const me = () => S.player;
const fmtDate = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
// Optional: the player's in-app choice, else config, else sociology.
const optionalKey = () => S.player?.optional || CFG.player.optional || 'sociology';
const getDayPlan = d => planFor(d, optionalKey());
const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n);

function freshPlayer() {
  return {
    id: CFG.player.id, name: CFG.player.name, rating: START_RATING, games: 0, correct: 0,
    history: [], recent: [], mistakes: [], subjects: {}, clusters: {}, days: {}, cardBoxes: {}, syllabus: {}, pyq: {}, pyqHeld: {}, pyqLater: false,
    streak: { current: 0, best: 0, last: null, freezes: 0 },
  };
}
const withDefaults = data => ({ ...freshPlayer(), ...(data || {}), streak: { ...freshPlayer().streak, ...(data?.streak || {}) } });
const dayRec = (p, d) => (p.days[d] ||= { blocks: {}, q: 0, c: 0, delta: 0 });
const save = () => store.savePlayer(S.me, me()).catch(e => toast('Save failed: ' + e.message));

// ---------- streak ----------
function markStreak(p, d) {
  const s = p.streak;
  dayRec(p, d).done = true;
  if (s.last === d) return;
  if (!s.last) s.current = 1;
  else {
    const gap = daysBetween(s.last, d) - 1;      // missed days
    if (gap <= 0) s.current += 1;
    else if (gap <= s.freezes) { s.freezes -= gap; s.current += 1; }
    else s.current = 1;
  }
  s.last = d;
  s.best = Math.max(s.best, s.current);
  if (s.current % 7 === 0) s.freezes = Math.min(2, s.freezes + 1);
}
function shownStreak(p, d) {
  const s = p.streak;
  if (!s.last) return 0;
  const gap = daysBetween(s.last, d) - 1;
  return gap <= 0 || gap <= s.freezes ? s.current : 0;
}
function checkDayComplete(p, d) {
  const plan = getDayPlan(d);
  const rec = dayRec(p, d);
  if (plan.blocks.length && plan.blocks.every(b => rec.blocks[b.id])) markStreak(p, d);
}

// ---------- boot ----------
async function loadConfig() {
  let c = {};
  try { c = (await import('../config.js')).default; } catch { /* no config: demo mode */ }
  const cfg = { ...DEFAULTS, ...c, player: { ...DEFAULTS.player, ...c.player } };
  // ?demo opens a device-only copy for trying things without touching the Sheet.
  if (typeof location !== 'undefined' && /[?&]demo\b/.test(location.search || '')) cfg.mode = 'local';
  return cfg;
}

async function boot() {
  CFG = await loadConfig();
  await checkPhone();
  try { store = await createStore(CFG); }
  catch (e) { console.error(e); CFG.mode = 'local'; store = await createStore(CFG); toast('Firebase failed to load. Running on this device only.'); }

  if (store.mode === 'sheet') {
    for (;;) {
      if (!store.hasPasscode()) store.setPasscode(await askPasscode());
      try { await store.connect(); break; }
      catch (e) {
        if (e.message === 'passcode') { askPasscode.wrong = true; continue; }
        toast('Offline. Showing what this phone saved last.'); break;
      }
    }
  }
  if (store.mode === 'firebase') {
    if (!store.user) return renderGate('signin');
    if (!CFG.player.email || CFG.player.email.toLowerCase() !== (store.user.email || '').toLowerCase()) return renderGate('denied');
  }
  S.me = CFG.player.id;

  const { source, questions } = await loadQuestions();
  S.qs = questions; S.qsrc = source;
  try { const r = await fetch('data/analysis.json', { cache: 'no-cache' }); if (r.ok) S.analysis = await r.json(); } catch { /* optional */ }

  store.subscribePlayer(S.me, data => { S.player = withDefaults(data); render(); });
  store.cards.subscribe(items => { S.cards = items; render(); });

  document.body.addEventListener('click', onClick);
  document.body.addEventListener('submit', onSubmit);
  window.addEventListener('hashchange', () => { S.view = location.hash.slice(1) || 'today'; render(); });
  S.view = location.hash.slice(1) || 'today';
  setInterval(tick, 1000);
  render();
}

// The game had two players until Jan 2027. A phone last used by the other one stops here,
// so it can't add rounds to this player's rating by accident.
async function checkPhone() {
  let was = null;
  try { was = localStorage.getItem(ME_KEY); } catch { /* blocked */ }
  if (was && was !== CFG.player.id) {
    $('#nav').hidden = true;
    $('#main').innerHTML = `<section class="card gate"><h2>UPSC 2027</h2>
      <p>This game is now ${esc(CFG.player.name)}'s only, and this phone was last used by the other player. Their saved progress is still in the Google Sheet.</p>
      <button class="btn primary" id="minephone">I'm ${esc(CFG.player.name)}, continue</button></section>`;
    await new Promise(res => $('#minephone').addEventListener('click', res, { once: true }));
  }
  try { localStorage.setItem(ME_KEY, CFG.player.id); } catch { /* blocked */ }
}

function askPasscode() {
  $('#nav').hidden = true;
  $('#main').innerHTML = `<section class="card gate"><h2>UPSC 2027</h2>
    <p>${askPasscode.wrong ? 'That passcode didn\'t work. Try again.' : 'Enter the passcode you set in the Google Sheet script.'}</p>
    <form id="passform" class="stack"><input name="passcode" type="password" autocomplete="current-password" required>
    <button class="btn primary">Continue</button></form></section>`;
  return new Promise(res => {
    $('#passform').addEventListener('submit', e => { e.preventDefault(); res(new FormData(e.target).get('passcode')); }, { once: true });
  });
}

function renderGate(kind) {
  $('#main').innerHTML = kind === 'signin'
    ? `<section class="card gate"><h2>UPSC 2027</h2><p>Sign in with the Google account listed in config.js.</p>
       <button class="btn primary" data-act="signin">Sign in with Google</button></section>`
    : `<section class="card gate"><h2>Not on the list</h2><p>${esc(store.user.email)} isn't the account in config.js.</p>
       <button class="btn" data-act="signout">Sign out</button></section>`;
  $('#nav').hidden = true;
  document.body.addEventListener('click', onClick);
}

// ---------- render ----------
function render() {
  if (!me()) return;
  // keep what's being typed when a sync arrives
  const keep = {};
  document.querySelectorAll('[data-keep]').forEach(el => { keep[el.name] = el.value; });
  const focused = document.activeElement?.name;

  $('#nav').hidden = false;
  if (S.view === 'exam') { S.view = 'learn'; S.learn.tab = 'exam'; }
  const views = { play: viewPlay, learn: viewLearn, syllabus: viewSyllabus, revise: viewRevise, stats: viewStats };
  const TITLES = { play: 'Play', learn: 'Learn', syllabus: 'Syllabus', revise: 'Revise', stats: 'Stats' };
  const v = views[S.view] ? S.view : 'today';   // old #board links land on Today
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + v));
  $('#main').innerHTML = v === 'today' ? viewToday()
    : `<div class="wrap page"><h1 class="page-title">${TITLES[v]}</h1>${views[v]()}${(v === 'play' && (S.round || S.pyq)) || (v === 'revise' && S.review) ? '' : footer()}</div>`;
  const plan = getDayPlan(today()), rec = me().days[today()] || { blocks: {} };
  document.body.dataset.progress = plan.blocks.length && plan.blocks.every(b => rec.blocks[b.id]) ? 'done' : '';

  document.querySelectorAll('[data-keep]').forEach(el => { if (keep[el.name] != null) el.value = keep[el.name]; });
  if (focused) document.querySelector(`[name="${focused}"]`)?.focus();
  tick();
}

function footer() {
  const who = store.mode === 'local'
    ? `<p>Demo mode: data stays on this device. Connect the Google Sheet (SETUP.md) to keep it safe.</p>`
    : store.mode === 'sheet'
      ? `<p>Saved to your Google Sheet.</p>`
      : `<p>Signed in as ${esc(store.user.email)} · <a href="#" data-act="signout">Sign out</a></p>`;
  const bank = S.qsrc.includes('sample') ? `Question bank: ${S.qs.length} sample questions. The full bank replaces it when data/questions.json is added.` : `Question bank: ${S.qs.length} questions.`;
  return `<footer class="foot">${who}<p>${bank}</p>${installHint()}</footer>`;
}

function ring(done, total) {
  const C = 2 * Math.PI * 36, f = total ? done / total : 0;
  return `<div class="ring" role="img" aria-label="${done} of ${total} blocks done"><svg viewBox="0 0 88 88">
    <circle class="track" cx="44" cy="44" r="36"/><circle class="fill" cx="44" cy="44" r="36" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - f)).toFixed(1)}"/></svg>
    <span>${done}/${total}<small>today</small></span></div>`;
}

function viewToday() {
  const d = today(), p = me();
  const plan = getDayPlan(d);
  const rec = dayRec(p, d);
  const toP = Math.max(0, daysBetween(d, PRELIMS));
  const total = plan.blocks.reduce((a, b) => a + b.minutes, 0);
  const doneN = plan.blocks.filter(b => rec.blocks[b.id]).length;
  const next = plan.blocks.find(b => !rec.blocks[b.id]);
  const st = shownStreak(p, d);
  const rest = plan.blocks.filter(b => b !== next);
  return `
  <section class="hero">
    <div class="board" aria-hidden="true"></div>
    <div class="wrap">
      <div class="eyebrow">${esc(plan.phaseName)} · ${fmtDate(d)}</div>
      <div class="hero-num"><span class="num" aria-label="Rating">${p.rating}</span>${rec.delta ? `<span class="delta-chip ${rec.delta > 0 ? 'up' : 'down'}">${signed(rec.delta)} today</span>` : ''}</div>
      <div class="hero-sub"><b>${title(p.rating)}</b> · ${esc((OPTIONALS[optionalKey()] || OPTIONALS.sociology).name)} optional</div>
      <div class="chips">
        <span class="glass stat"><b>${toP}</b> days to Prelims</span>
        <span class="glass stat"><b>🔥 ${st}</b> day streak${p.streak.freezes ? ` · ❄ ${p.streak.freezes}` : ''}</span>
        <span class="glass stat"><b>${total}</b> min today</span>
      </div>
    </div>
  </section>
  <div class="wrap float">
    <section class="glass card next">
      ${ring(doneN, plan.blocks.length)}
      <div>
        <div class="label">${next ? 'Up next' : 'Day complete'}</div>
        <h2>${esc(next ? next.label : plan.title)}</h2>
        <p class="muted">${esc(next ? (next.detail || plan.title) : 'Streak kept. Come back tomorrow.')}</p>
        ${next ? `<div class="bact">${blockAction(next, rec, true)}</div>` : ''}
      </div>
    </section>
    ${plan.warn ? `<p class="warn">Mains with an optional needs roughly 6-8 hours a day for about 10 weeks. Plan time off or leave.</p>` : ''}
    ${rest.length ? `<section class="card"><h2>${esc(plan.title)}</h2>${rest.map(b => blockRow(b, rec, plan)).join('')}</section>` : ''}
    ${footer()}
  </div>`;
}

function blockAction(b, rec, hero = false) {
  const big = hero ? ' big' : '';
  if (rec.blocks[b.id]) return `<span class="ok">Done${b.kind === 'quiz' && rec.delta ? ' · ' + signed(rec.delta) : ''}${b.kind === 'mock' && rec.mock != null ? ' · ' + rec.mock : ''}</span>`;
  if (b.kind === 'quiz') return `<button class="btn primary${big}" data-act="daily">Start round</button>`;
  if (b.kind === 'mock') return `<form class="inline" data-form="mock" data-id="${b.id}"><input name="mock" data-keep type="number" step="0.01" placeholder="Score /200" min="-70" max="200" required><button class="btn${hero ? ' primary' : ''}">Save</button></form>`;
  const t = S.timer && S.timer.id === b.id;
  return `${b.minutes ? `<button class="btn${hero ? ' primary' + big : ''}" data-act="timer" data-id="${b.id}" data-min="${b.minutes}">${t ? (S.timer.running ? 'Pause' : 'Resume') : 'Start ' + b.minutes + ' min'}</button>` : ''}
    ${t ? `<span class="stat glass"><b data-timer>--:--</b></span>` : ''}
    ${b.kind === 'review' ? `<a class="btn" href="#revise">Open cards</a>` : ''}
    ${b.kind === 'ca' ? `<a class="btn" href="#revise">PIB</a>` : ''}
    ${b.key && b.topics?.length && lessonFile(b.key) ? `<button class="btn" data-act="lessonfor" data-id="${b.key}" data-t="${esc(b.topics[0])}">Lesson</button>` : ''}
    <button class="btn" data-act="done" data-id="${b.id}">Done</button>`;
}

function blockRow(b, rec) {
  const done = rec.blocks[b.id];
  return `<div class="block ${done ? 'is-done' : ''}">
    <div class="bhead"><b>${esc(b.label)}</b><span class="muted">${b.minutes ? b.minutes + ' min' : ''}</span></div>
    ${b.detail ? `<p class="muted">${esc(b.detail)}</p>` : ''}
    <div class="bact">${blockAction(b, rec)}</div>
  </div>`;
}

// Current affairs: newest questions first, ones you haven't seen ahead of repeats.
function caQs(p, n = 10) {
  const dyn = S.qs.filter(q => q.type === 'dynamic').sort((a, b) => (b.eventDate || '').localeCompare(a.eventDate || ''));
  const seen = new Set(p.recent);
  return [...dyn.filter(q => !seen.has(q.id)), ...dyn.filter(q => seen.has(q.id))].slice(0, n);
}

// ---------- play ----------
function viewPlay() {
  const r = S.round;
  if (!r && S.pyq) return viewPyq();
  if (!r) {
    const p = me();
    const plan = getDayPlan(today());
    const focus = plan.focus ? SUBJECTS[plan.focus].name : null;
    return `${pyqCard()}<section class="card"><h2>Choose a round</h2>
      <p class="muted">Your rating: <b>${p.rating}</b> (${title(p.rating)}). Right answers against harder questions move it more.</p>
      <div class="stack">
        <button class="btn primary big" data-act="daily">${dayRec(p, today()).blocks.quiz ? 'Another rated round' : "Today's rated round"} (${plan.n || 15})</button>
        ${focus ? `<button class="btn" data-act="practice" data-focus="${plan.focus}">${esc(focus)} round (10)</button>` : ''}
        <button class="btn" data-act="caround" ${caQs(p).length ? '' : 'disabled'}>Current affairs round (${Math.min(10, caQs(p).length)})</button>
        <button class="btn" data-act="mistakes" ${p.mistakes.length ? '' : 'disabled'}>Mistakes round (${p.mistakes.length})</button>
      </div>
      <p class="muted">The current affairs round takes the newest questions first. New ones land in the bank every week.</p></section>`;
  }
  if (r.i >= r.qs.length) {
    const got = r.results.filter(x => x.ok).length, sum = r.results.reduce((a, x) => a + x.d, 0);
    return `<section class="card center"><h2>Round over</h2>
      <div class="big">${got}/${r.qs.length}</div>
      <p>Rating ${signed(sum)} → <b>${me().rating}</b> · ${title(me().rating)}</p>
      <div class="stack"><button class="btn primary" data-act="endround">Back to today</button><button class="btn" data-act="replay">Play again</button></div></section>`;
  }
  const q = r.qs[r.i];
  const picked = r.picked;
  const opts = q.options.map((o, i) => {
    let cls = '';
    if (picked != null) cls = i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim';
    return `<button class="opt ${cls}" data-act="pick" data-i="${i}" ${picked != null ? 'disabled' : ''}><span>${String.fromCharCode(65 + i)}</span>${esc(o)}</button>`;
  }).join('');
  const last = r.results[r.results.length - 1];
  return `<section class="card quiz">
    <div class="meta"><span>${r.i + 1} of ${r.qs.length} · ${esc(q.subject)}${q.year ? ' · ' + esc(q.year) : ''}${q.eventDate && q.type === 'dynamic' ? ' · ' + fmtDate(q.eventDate) : ''}</span><span>You ${me().rating} · Question ${qRating(q)}</span></div>
    <div class="progress"><i style="width:${Math.round(100 * (r.i + (picked != null ? 1 : 0)) / r.qs.length)}%"></i></div>
    <p class="qtext">${esc(q.question).replace(/\n/g, '<br>')}</p>
    <div class="opts">${opts}</div>
    ${picked != null ? `<div class="after">
      <span class="delta ${last.d >= 0 ? 'up' : 'down'}">${signed(last.d)}</span>
      ${q.explanation ? `<p>${esc(q.explanation)}</p>` : ''}
      ${q.source ? `<p class="muted">Source: ${esc(q.source)}</p>` : ''}
      <button class="btn primary" data-act="next">${r.i + 1 < r.qs.length ? 'Next' : 'Finish'}</button></div>` : ''}
    <button class="link" data-act="quit">Quit round</button>
  </section>`;
}

const clusterWeights = () => S.analysis ? Object.fromEntries(S.analysis.clusters.map(c => [c.cluster, c.total])) : null;

function startRound(kind, focusKey) {
  const p = me();
  const plan = getDayPlan(today());
  let qs;
  if (kind === 'mistakes') qs = pickRound(S.qs, p, { n: Math.min(15, p.mistakes.length), onlyIds: p.mistakes });
  else if (kind === 'ca') qs = caQs(p);
  else {
    const fk = focusKey || plan.focus;
    qs = pickRound(S.qs, p, { n: kind === 'practice' ? 10 : (plan.n || 15), focus: fk ? SUBJECTS[fk].match : null, clusterW: clusterWeights() });
  }
  if (!qs.length) return toast('No questions available.');
  S.pyq = null;
  S.round = { kind, focusKey, qs, i: 0, picked: null, results: [] };
  S.view = 'play'; location.hash = 'play'; render();
}

function pick(i) {
  const r = S.round, q = r.qs[r.i], p = me(), d = today();
  if (r.picked != null) return;
  r.picked = i;
  const ok = i === q.answer;
  const dl = eloDelta(p.rating, qRating(q), ok, p.games);
  p.rating += dl; p.games += 1; if (ok) p.correct += 1;
  const sub = (p.subjects[q.subject] ||= { n: 0, c: 0 }); sub.n += 1; if (ok) sub.c += 1;
  const cl = (p.clusters[q.area || q.subject] ||= { n: 0, c: 0 }); cl.n += 1; if (ok) cl.c += 1;
  p.recent = [...p.recent.filter(x => x !== q.id), q.id].slice(-400);
  p.mistakes = ok ? p.mistakes.filter(x => x !== q.id) : [...p.mistakes.filter(x => x !== q.id), q.id].slice(-200);
  const last = p.history[p.history.length - 1];
  if (last && last.d === d) last.r = p.rating; else p.history = [...p.history, { d, r: p.rating }].slice(-400);
  const rec = dayRec(p, d); rec.q += 1; if (ok) rec.c += 1; rec.delta += dl;
  r.results.push({ id: q.id, ok, d: dl });
  save(); render();
}

function nextQ() {
  const r = S.round;
  r.i += 1; r.picked = null;
  if (r.i >= r.qs.length && r.kind !== 'mistakes') {
    const p = me(), d = today(), rec = dayRec(p, d);
    if (!rec.blocks.quiz) { rec.blocks.quiz = true; markStreak(p, d); }
    save();
  }
  render();
}

// ---------- play: past-year questions ----------
// Real UPSC Prelims questions only, kept apart from the rated bank: no rating change, no mixing.
// player.pyq holds the last option picked per question; right or wrong is read off the bank.
// With "Later" on, picks wait in player.pyqHeld, changeable and unmarked, until they are checked.
// One file per subject, fetched when it is first opened. `n` leaves out questions UPSC dropped.
const PYQS = {
  polity: { code: 'POL', n: 176 }, economy: { code: 'ECO', n: 252 }, geography: { code: 'GEO', n: 161 }, environment: { code: 'ENV', n: 248 },
  ancient: { code: 'ANC', n: 84 }, modern: { code: 'MOD', n: 88 }, culture: { code: 'CUL', n: 65 }, scitech: { code: 'SCI', n: 159 }, ir: { code: 'IRS', n: 158 },
};
const PYQ_KEYS = Object.keys(PYQS);
const pyqKey = () => S.pyqSub ||= (k => PYQS[k] ? k : 'polity')(getDayPlan(today()).subject);
const pyqName = key => SUBJECTS[key].name + ' PYQs';
const pyqIds = (key, rec) => Object.keys(rec).filter(id => id.startsWith(`PYQ-${PYQS[key].code}-`));
function loadPyq(key = pyqKey()) {
  if (S.pyqBanks[key]) return S.pyqBanks[key];
  S.pyqBanks[key] = 'loading';
  fetch(`data/pyq-${key}.json`, { cache: 'no-cache' }).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
    .then(d => { S.pyqBanks[key] = d.questions; if (S.pyqWant?.key === key) openPyqTopic(key, S.pyqWant.t); }).catch(() => { S.pyqBanks[key] = 'error'; }).finally(render);
  return 'loading';
}
// From the Syllabus tab: that topic's questions, as soon as the file is here.
function openPyqTopic(key, t) {
  S.pyqSub = key; S.pyqWant = null; S.pyq = null; S.round = null; S.view = 'play'; location.hash = 'play';
  if (Array.isArray(loadPyq(key))) return startPyq('topic', t);
  if (S.pyqBanks[key] === 'loading') S.pyqWant = { key, t };
  globalThis.scrollTo?.(0, 0); render();
}
// Questions UPSC dropped have no answer, so they are shown but never counted.
function pyqScore(qs) {
  const a = me().pyq, h = me().pyqHeld, live = qs.filter(q => !q.dropped), done = live.filter(q => a[q.id] != null);
  return { total: live.length, done: live.filter(q => a[q.id] != null || h[q.id] != null).length, marked: done.length, held: live.filter(q => h[q.id] != null).length, right: done.filter(q => a[q.id] === q.answer).length };
}
const pyqWrong = qs => qs.filter(q => !q.dropped && me().pyq[q.id] != null && me().pyq[q.id] !== q.answer);
const pyqSwitch = hint => { const l = me().pyqLater; return `<div class="switchrow"><span class="muted">Show answers</span>
  <button class="switch ${l ? 'later' : ''}" role="switch" aria-checked="${l}" aria-label="Show answers later" data-act="pyqmode"><span>Right away</span><span>Later</span></button></div>${hint && l ? `<p class="muted">Later: you check your answers at the end of each syllabus topic, or sooner if you like.</p>` : ''}`; };
// Marks the held picks of these questions and returns the ones just marked.
function checkPyq(qs) {
  const p = me(), got = qs.filter(q => p.pyqHeld[q.id] != null);
  got.forEach(q => { p.pyq[q.id] = p.pyqHeld[q.id]; if (S.pyq?.redo) S.pyq.redo[q.id] = p.pyqHeld[q.id]; delete p.pyqHeld[q.id]; });
  return got;
}
function pyqCard() {
  const key = pyqKey(), name = pyqName(key), qs = loadPyq(), p = me();
  const pickSub = `<div class="row wrapchips subs">${PYQ_KEYS.map(k => { const n = pyqIds(k, { ...p.pyq, ...p.pyqHeld }).length; return `<button class="chip ${k === key ? 'on' : ''}" data-act="pyqsub" data-id="${k}">${esc(SUBJECTS[k].name)}${n ? ` <small>${n}/${PYQS[k].n}</small>` : ''}</button>`; }).join('')}</div>`;
  if (qs === 'loading') return `<section class="card"><h2>${name}</h2>${pickSub}<p class="muted">Loading questions…</p></section>`;
  if (qs === 'error') return `<section class="card"><h2>${name}</h2>${pickSub}<p class="muted">Couldn't load the questions. Check your connection.</p><button class="btn" data-act="pyqretry">Try again</button></section>`;
  const s = pyqScore(qs), wrong = pyqWrong(qs).length, left = s.total - s.done;
  const years = [...new Set(qs.map(q => q.year))].sort();
  const topics = [...new Set(qs.map(q => q.syllabus))];   // the file is in syllabus order
  return `<section class="card"><div class="row between"><h2>${name}</h2><span class="muted">${s.done}/${s.total} done${s.marked ? ` · ${s.right} right` : ''}</span></div>${pickSub}
    <p class="muted">${qs.length} real Prelims questions, ${years[0]}-${years[years.length - 1]}, with UPSC's answers. Nothing else mixed in, and your rating doesn't move.${qs.length > s.total ? ` UPSC dropped ${qs.length - s.total}; they show but don't count.` : ''}${qs.some(q => q.explanation) ? ' The short reasons are written by Claude, not UPSC.' : ''}</p>
    <div class="progress"><i style="width:${Math.round(100 * s.done / s.total)}%"></i></div>
    ${pyqSwitch(true)}
    <div class="stack">
      <button class="btn primary big" data-act="pyqstart" data-set="all">${!s.done ? 'Start with topic 1' : left ? `Continue (${left} left)` : 'Look through all'}</button>
      ${s.held ? `<button class="btn" data-act="pyqcheck">Check ${s.held} waiting answer${s.held > 1 ? 's' : ''}</button>` : ''}
      ${wrong ? `<button class="btn" data-act="pyqstart" data-set="wrong">Redo wrong ones (${wrong})</button>` : ''}
      <button class="btn" data-act="pyqopen" aria-expanded="${S.pyqOpen}">${S.pyqOpen ? 'Hide topics and years' : 'Pick a topic or year'}</button>
    </div>
    ${S.pyqOpen ? `<h3>By syllabus topic</h3>${topics.map(t => { const x = pyqScore(qs.filter(q => q.syllabus === t)); return `<button class="sylrow" data-act="pyqstart" data-set="topic" data-v="${esc(t)}"><span>${esc(t)}</span><span class="muted">${x.done}/${x.total}${x.marked ? ` · ${x.right} right` : ''}</span>
        <span class="bar"><i style="width:${Math.round(100 * x.done / (x.total || 1))}%"></i></span></button>`; }).join('')}
      <h3>By year</h3><div class="row wrapchips">${years.map(y => { const x = pyqScore(qs.filter(q => q.year === y)); return `<button class="chip" data-act="pyqstart" data-set="year" data-v="${y}">${y} <small>${x.done}/${x.total}</small></button>`; }).join('')}</div>
      ${s.done ? `<div class="row">${S.armed === 'pyq' ? `<button class="btn danger" data-act="pyqreset">Clear all ${s.done} answers</button>` : `<button class="link" data-act="arm" data-id="pyq">Start over</button>`}</div>` : ''}` : ''}</section>`;
}
function startPyq(set, v) {
  const key = pyqKey(), all = S.pyqBanks[key];
  if (!Array.isArray(all)) return;
  const qs = set === 'wrong' ? pyqWrong(all) : set === 'year' ? all.filter(q => q.year === Number(v)).sort((a, b) => a.paperQ - b.paperQ) : set === 'topic' ? all.filter(q => q.syllabus === v) : all;
  if (!qs.length) return;
  // Open at the first unanswered one. A redo hides old answers until each is picked again.
  const redo = set === 'wrong' ? {} : null;
  const first = redo ? 0 : qs.findIndex(q => !q.dropped && me().pyq[q.id] == null && me().pyqHeld[q.id] == null);
  S.round = null;
  S.pyq = { key, name: set === 'wrong' ? 'Wrong ones' : set === 'all' ? pyqName(key) : String(v), qs, i: Math.max(0, first), redo, grouped: set === 'all' };
  globalThis.scrollTo?.(0, 0); render();
}
// The full set runs topic by topic; in Later mode each syllabus topic is checked as one group.
// A single year, a single topic or a redo is one group.
function pyqGroup(i) {
  const { qs, grouped } = S.pyq;
  if (!grouped) return [0, qs.length];
  let a = i, b = i + 1;
  while (a > 0 && qs[a - 1].syllabus === qs[i].syllabus) a--;
  while (b < qs.length && qs[b].syllabus === qs[i].syllabus) b++;
  return [a, b];
}
function gotoPyq(i, next) {
  const r = S.pyq;
  r.batch = null; r.stop = null;
  if (next && me().pyqLater) { const g = pyqGroup(i - 1); if (g[1] === i && pyqScore(r.qs.slice(...g)).held) r.stop = g; }
  r.i = i;
}
function viewPyqStop() {
  const r = S.pyq, [from, to] = r.stop || [0, r.qs.length], qs = r.qs.slice(from, to), s = pyqScore(qs);
  const name = r.grouped && r.stop ? qs[0].syllabus : r.name;
  const last = `<button class="btn" data-act="pyqgoto" data-i="${Math.min(r.i, to) - 1}">← Back to question ${Math.min(r.i, to)}</button>`;
  const quit = `<button class="btn" data-act="pyqquit">Back to PYQs</button>`;
  if (s.held) return `<section class="card center"><h2>${esc(name)}</h2>
    <p>${s.held} answer${s.held > 1 ? 's' : ''} waiting to be checked${s.done < s.total ? `, ${s.total - s.done} skipped` : ''}. You can still go back and change them.</p>
    <div class="stack"><button class="btn primary big" data-act="pyqcheck">Check answers</button>${last}${quit}</div></section>`;
  // After a check, score just those answers. Otherwise score the whole set.
  const go = r.stop && r.i < to ? r.i : to;
  const b = r.batch, t = pyqScore(b || qs), left = s.total - s.done, a = me().pyq;
  return `<section class="card center"><h2>${esc(name)}${b ? ': checked' : ': end of the set'}</h2>
    <div class="big">${t.right}/${t.marked}</div><p>right of those answered${left ? `. ${left} skipped` : ''}.</p>
    ${b ? `<p class="muted">Tap a number to see the question.</p><div class="row marks">${b.map(q => { const i = r.qs.indexOf(q), ok = a[q.id] === q.answer; return `<button class="chip ${ok ? 'good' : 'bad'}" data-act="pyqgoto" data-i="${i}" aria-label="Question ${i + 1}, ${ok ? 'right' : 'wrong'}">${ok ? '✓' : '✗'} ${i + 1}</button>`; }).join('')}</div>` : ''}
    <div class="stack">${r.qs[go] ? `<button class="btn primary big" data-act="pyqgoto" data-i="${go}">${go < to ? 'Carry on' : 'Next: ' + esc(r.qs[go].syllabus)}</button>` : ''}${b ? '' : last}${quit}</div></section>`;
}
function viewPyq() {
  const r = S.pyq, q = r.qs[r.i], a = r.redo || me().pyq;
  if (r.stop || !q) return viewPyqStop();
  const waiting = pyqScore(r.qs.slice(...pyqGroup(r.i))).held;
  const held = me().pyqHeld[q.id], picked = held ?? a[q.id], shown = held == null && picked != null;
  const opts = q.options.map((o, i) => {
    const cls = !shown ? (i === held ? 'sel' : '') : i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim';
    return `<button class="opt ${cls}" data-act="pyqpick" data-i="${i}" ${held != null ? `aria-pressed="${i === held}"` : ''} ${shown || q.dropped ? 'disabled' : ''}><span>${String.fromCharCode(65 + i)}</span>${esc(o)}</button>`;
  }).join('');
  return `<section class="card quiz">
    <div class="meta"><span>${r.i + 1} of ${r.qs.length} · UPSC ${q.year} · Q${q.paperQ}</span><span>${esc(q.syllabus)}</span></div>
    <div class="progress"><i style="width:${Math.round(100 * (r.i + (picked != null ? 1 : 0)) / r.qs.length)}%"></i></div>
    ${pyqSwitch()}
    <p class="qtext">${esc(q.question).replace(/\n/g, '<br>')}</p>
    <div class="opts">${opts}</div>
    ${q.dropped ? `<p class="warn">UPSC dropped this question, so it has no official answer.</p>`
      : shown ? `<p class="${picked === q.answer ? 'ok' : 'muted'}">${picked === q.answer ? 'Right.' : `Wrong. UPSC's answer is ${String.fromCharCode(65 + q.answer)}.`}${q.year === 2026 ? ' (Provisional key.)' : ''}</p>
        ${q.explanation ? `<p>${esc(q.explanation)}</p>` : ''}
        ${lessonFile(r.key) && topicsOf(r.key).includes(q.syllabus) ? `<button class="link" data-act="lessonfor" data-id="${r.key}" data-t="${esc(q.syllabus)}">Lesson: ${esc(q.syllabus)}</button>` : ''}` : ''}
    <div class="row between lnav">
      ${r.i ? `<button class="btn" data-act="pyqgoto" data-i="${r.i - 1}">← Back</button>` : '<span></span>'}
      <button class="btn ${picked != null || q.dropped ? 'primary' : ''}" data-act="pyqgoto" data-next="1" data-i="${r.i + 1}">${r.i + 1 === r.qs.length ? 'Finish' : picked != null || q.dropped ? 'Next' : 'Skip'}</button></div>
    <div class="row between"><button class="link" data-act="pyqquit">All PYQs</button>${waiting ? `<button class="link" data-act="pyqnow">Check ${waiting} now</button>` : ''}</div>
  </section>`;
}
function pickPyq(i) {
  const r = S.pyq, q = r.qs[r.i];
  const p = me();
  if (q.dropped || (p.pyqHeld[q.id] == null && (r.redo || p.pyq)[q.id] != null)) return;
  p.pyqHeld[q.id] = i;
  if (!p.pyqLater) checkPyq([q]);
  save(); render();
}

// ---------- revise: PIB headlines ----------
// The Sheet script reads pib.gov.in (refreshed at most every 3 hours); this phone keeps a copy for the day.
function loadPib(force = false) {
  if (!store.pib || S.pibState === 'loading' || (S.pibState !== 'idle' && !force)) return;
  if (!force) {
    try {
      const c = JSON.parse(localStorage.getItem(PIB_KEY) || 'null');
      if (c && c.day === today() && Date.now() - c.at < 3 * 3600000) { S.pib = c.data; S.pibState = 'ok'; return; }
    } catch { /* no cache */ }
  }
  S.pibState = 'loading';
  store.pib(force).then(data => {
    S.pib = data; S.pibState = 'ok';
    try { localStorage.setItem(PIB_KEY, JSON.stringify({ day: today(), at: Date.now(), data })); } catch { /* full */ }
  }).catch(e => { S.pibState = e.message === 'bad action' ? 'old' : 'err'; }).finally(render);
}
function pibCard() {
  if (!store.pib) return `<section class="card"><h2>PIB</h2><p class="muted">PIB headlines show here once the Google Sheet is connected. Until then: <a href="https://pib.gov.in/allRel.aspx" target="_blank" rel="noopener">pib.gov.in</a>.</p></section>`;
  if (S.pibState === 'old') return `<section class="card"><h2>PIB</h2><p class="muted">The Sheet script needs its update before PIB headlines can show. SETUP.md, step 2b, has the two clicks.</p></section>`;
  if (S.pibState === 'err') return `<section class="card"><h2>PIB</h2><p class="muted">Couldn't reach the Sheet for PIB headlines.</p><button class="btn" data-act="pibretry">Try again</button></section>`;
  if (!S.pib) return `<section class="card"><h2>PIB</h2><p class="muted">Loading headlines…</p></section>`;
  const items = S.pib.items || [], d = today();
  const fresh = items.filter(x => x.seen === d), list = (fresh.length >= 5 ? fresh : items).slice(0, 15);
  return `<section class="card"><div class="row between"><h2>PIB ${fresh.length ? 'today' : 'this week'}</h2><span class="muted">${items.length} in 7 days</span></div>
    <p class="muted">Pick what fits the syllabus: schemes, reports, bodies, places, firsts. Turn each into a card.${items.some(x => /news\.google\.com/.test(x.link)) ? ' pib.gov.in turned the Sheet away, so these come from Google News and open through it.' : ''}</p>
    ${list.length ? list.map(x => `<div class="item pib"><a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.title)}</a>
      <button class="chip" data-act="pibcard" data-id="${esc(x.id)}">Card</button></div>`).join('') : '<p class="muted">No releases yet. PIB posts through the day.</p>'}
  </section>`;
}

// ---------- revise: CA cards ----------
function dueCards() {
  const d = today(), boxes = me().cardBoxes;
  return S.cards.filter(c => { const b = boxes[c.id]; return !b || b.due <= d; });
}

function viewRevise() {
  const rv = S.review;
  if (rv) {
    const c = rv.cards[rv.i];
    if (!c) return `<section class="card center"><h2>Review done</h2><p>${rv.got}/${rv.cards.length} remembered.</p>
      <div class="stack">${me().mistakes.length ? `<button class="btn primary" data-act="mistakes">Mistakes round (${me().mistakes.length})</button>` : ''}<button class="btn" data-act="endreview">Back</button></div></section>`;
    return `<section class="card flash"><div class="muted">${rv.i + 1}/${rv.cards.length} · ${esc(c.subject || 'Current affairs')}</div>
      <p class="qtext">${esc(c.front)}</p>
      ${rv.show ? `<p class="answer">${esc(c.back)}</p>
        <div class="row"><button class="btn" data-act="card" data-ok="0">Missed</button><button class="btn primary" data-act="card" data-ok="1">Got it</button></div>`
      : `<button class="btn primary" data-act="show">Show answer</button>`}
      <button class="link" data-act="endreview">Stop</button></section>`;
  }
  const due = dueCards();
  const subjOpts = Object.entries(SUBJECTS).map(([k, s]) => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join('');
  const recent = [...S.cards].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 15);
  loadPib();
  return `${pibCard()}<section class="card"><div class="row between"><h2>CA cards</h2><span class="muted">${S.cards.length} in all</span></div>
    <button class="btn primary wide" data-act="review" ${due.length ? '' : 'disabled'}>Review ${due.length} due</button>
    <p class="muted">Cards come back after 1, 3, 7, 21 and 60 days. A miss sends a card back to day 1.</p></section>
  <section class="card"><h2>Add a card</h2>
    <form data-form="card" class="stack">
      <input name="front" id="cardfront" data-keep maxlength="300" placeholder="Prompt, e.g. Which body publishes the Global Gender Gap Report?" required>
      <input name="back" data-keep maxlength="300" placeholder="Answer, e.g. World Economic Forum" required>
      <select name="subject" data-keep><option value="Current affairs">Current affairs</option>${subjOpts}</select>
      <button class="btn">Add card</button>
    </form></section>
  ${recent.length ? `<section class="card"><h2>Recent</h2>${recent.map(c => `<div class="item"><div><b>${esc(c.front)}</b><br><span class="muted">${esc(c.back)}</span></div>
    ${c.addedBy === S.me ? delBtn('delcard', c.id) : ''}</div>`).join('')}</section>` : ''}`;
}

function gradeCard(ok) {
  const rv = S.review, c = rv.cards[rv.i], p = me(), d = today();
  const cur = p.cardBoxes[c.id]?.box ?? -1;
  const box = ok ? Math.min(BOX_DAYS.length - 1, cur + 1) : 0;
  p.cardBoxes[c.id] = { box, due: addDays(d, ok ? BOX_DAYS[box] : 1) };
  if (ok) rv.got += 1;
  rv.i += 1; rv.show = false;
  if (rv.i >= rv.cards.length) { const rec = dayRec(p, d); if (getDayPlan(d).blocks.some(b => b.id === 'review')) { rec.blocks.review = true; checkDayComplete(p, d); } }
  save(); render();
}

const delBtn = (act, id) => S.armed === id
  ? `<button class="btn danger" data-act="${act}" data-id="${id}">Delete</button>`
  : `<button class="x" data-act="arm" data-id="${id}" aria-label="Delete">×</button>`;
// ---------- stats ----------
function chart() {
  const all = me().history;
  if (all.length < 2) return '<p class="muted">The chart starts after a couple of days of play.</p>';
  const d0 = all.reduce((m, x) => x.d < m ? x.d : m, all[0].d), d1 = today();
  const span = Math.max(1, daysBetween(d0, d1));
  const rs = all.map(x => x.r).concat(START_RATING);
  const lo = Math.min(...rs) - 30, hi = Math.max(...rs) + 30;
  const W = 320, H = 140, pad = 4;
  const X = d => pad + (W - 2 * pad) * daysBetween(d0, d) / span;
  const Y = r => H - pad - (H - 2 * pad) * (r - lo) / (hi - lo);
  const line = `<polyline class="ln ln0" points="${[{ d: d0, r: START_RATING }, ...all].map(x => `${X(x.d).toFixed(1)},${Y(x.r).toFixed(1)}`).join(' ')}"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Rating history">
    <line class="base" x1="0" x2="${W}" y1="${Y(START_RATING)}" y2="${Y(START_RATING)}"/>${line}</svg>
    <div class="legend"><span class="lg0">Now ${me().rating}</span><span class="muted">${fmtDate(d0)} – today</span></div>`;
}
function heat(p) {
  const d = today(), cells = [];
  const monday = addDays(d, -((daysBetween('2026-12-14', d) % 7 + 7) % 7));
  const start = addDays(monday, -77);   // 12 columns of Mon..Sun
  for (let i = 0; i < 84; i++) {
    const day = addDays(start, i);
    const rec = p.days[day];
    const cls = day > d ? 'fut' : rec?.done ? 'h2' : rec && (rec.q || Object.keys(rec.blocks).length) ? 'h1' : '';
    cells.push(`<i class="${cls}" title="${day}"></i>`);
  }
  return `<div class="heat">${cells.join('')}</div>`;
}
function viewStats() {
  const p = me();
  const acc = p.games ? Math.round(100 * p.correct / p.games) : 0;
  const subs = Object.entries(p.subjects).sort((a, b) => b[1].n - a[1].n);
  return `<section class="card"><h2>Rating</h2>${chart()}</section>
  <section class="card"><h2>Record</h2>
    <div class="grid4"><div><b>${p.games}</b><span>answered</span></div><div><b>${acc}%</b><span>accuracy</span></div>
    <div><b>${p.streak.best}</b><span>best streak</span></div><div><b>${p.streak.freezes}</b><span>freezes</span></div></div>
    <p class="muted">A 7-day streak earns a freeze (max 2). A freeze covers one missed day.</p>
    <h3>Last 12 weeks</h3>${heat(p)}
    <h3>Optional subject</h3>
    <div class="row">${Object.entries(OPTIONALS).map(([k, o]) => `<button class="chip ${optionalKey() === k ? 'on' : ''}" data-act="optional" data-id="${k}">${esc(o.name)}</button>`).join('')}</div>
    <p class="muted">Sets the optional blocks in your plan.</p></section>
  ${subs.length ? `<section class="card"><h2>By subject</h2><table class="tbl">${subs.map(([s, v]) => `<tr><td>${esc(s)}</td><td>${v.c}/${v.n}</td><td><div class="bar"><i style="width:${Math.round(100 * v.c / v.n)}%"></i></div></td></tr>`).join('')}</table></section>` : ''}
  ${mockCard(p)}`;
}

function coverage(p) {
  const secs = syllabus(optionalKey());
  const pre = secs.filter(s => s.key !== 'optional');
  const all = pre.flatMap(s => s.topics.map(t => topicKey(s.key, t)));
  return { secs, pct: all.length ? Math.round(100 * all.filter(k => p.syllabus[k]).length / all.length) : 0 };
}
// Topics of one subject. PYQ topics the plan doesn't list come last, without a tick.
function sylTopics(s, p) {
  const bank = PYQS[s.key] ? loadPyq(s.key) : null, qs = Array.isArray(bank) ? bank : [];
  const extra = [...new Set(qs.map(q => q.syllabus))].filter(t => !s.topics.includes(t));
  const has = lessonFile(s.key);
  return `<div class="syltopics">${bank === 'loading' ? '<p class="muted">Loading PYQs…</p>' : ''}${[...s.topics, ...extra].map(t => {
    const k = topicKey(s.key, t), mine = qs.filter(q => q.syllabus === t), x = pyqScore(mine), plan = s.topics.includes(t);
    return `<div class="sylline">${plan ? `<label class="check"><input type="checkbox" data-act="topic" data-id="${esc(k)}" ${p.syllabus[k] ? 'checked' : ''}><span>${esc(t)}${p.syllabus[k] ? ` <small class="muted">${fmtDate(p.syllabus[k])}</small>` : ''}</span></label>` : `<span>${esc(t)}</span>`}
      ${(has && plan) || x.total ? `<div class="row">${has && plan ? `<button class="chip" data-act="lessonfor" data-id="${s.key}" data-t="${esc(t)}">Lesson</button>` : ''}${x.total ? `<button class="chip" data-act="pyqtopic" data-id="${s.key}" data-t="${esc(t)}">PYQs <small>${x.done}/${x.total}${x.marked ? ` · ${x.right} right` : ''}</small></button>` : ''}</div>` : ''}</div>`; }).join('')}</div>`;
}
function syllabusCard(p) {
  const { secs, pct } = coverage(p);
  const rows = secs.map(s => {
    const done = s.topics.filter(t => p.syllabus[topicKey(s.key, t)]).length, open = S.sylOpen === s.key;
    return `<button class="sylrow" data-act="syl" data-id="${s.key}" aria-expanded="${open}"><span>${esc(s.name)}</span><span class="muted">${done}/${s.topics.length}</span>
      <span class="bar"><i style="width:${Math.round(100 * done / s.topics.length)}%"></i></span></button>
      ${open ? sylTopics(s, p) : ''}`;
  }).join('');
  return `<section class="card"><div class="row between"><h2>Your coverage</h2><span class="muted">Prelims ${pct}%</span></div>
    <p class="muted">Topics tick themselves when you mark a study block Done. Tap a subject for its topics, lessons and past questions.</p>${rows}</section>`;
}

function mockCard(p) {
  const all = Object.entries(p.days).filter(([, r]) => r.mock != null).sort(([a], [b]) => a.localeCompare(b));
  if (!all.length) return `<section class="card"><h2>Mocks</h2><p class="muted">Sunday tests and the April-May mocks show here against the ${CUTOFF.year} cutoff of ${CUTOFF.gs}.</p></section>`;
  const gs = all.filter(([, r]) => r.mockKind !== 'csat').slice(-20), cs = all.filter(([, r]) => r.mockKind === 'csat').slice(-20);
  const last = gs[gs.length - 1];
  const gap = last ? +(last[1].mock - CUTOFF.gs).toFixed(2) : null;
  return `<section class="card"><div class="row between"><h2>Mocks</h2>${last ? `<span class="delta-chip ${gap >= 0 ? 'up' : 'down'}">${gap >= 0 ? '+' : '−'}${Math.abs(gap)} vs cutoff</span>` : ''}</div>
    ${gs.length ? mockChart(gs, CUTOFF.gs, `${CUTOFF.year} cutoff ${CUTOFF.gs}`, 'GS Paper I') : ''}
    ${cs.length ? mockChart(cs, CUTOFF.csat, `Qualifying ${CUTOFF.csat}`, 'CSAT') : ''}
    <p class="muted">General category. Past cutoffs: ${Object.entries(CUTOFF.past).map(([y, v]) => y + ' ' + v).join(', ')}. Aim 10-15 above the line.</p></section>`;
}
function mockChart(rows, line, lineLabel, name) {
  const W = 320, H = 150, pl = 28, pr = 8, pt = 10, pb = 18;
  const vals = rows.map(([, r]) => r.mock).concat(line);
  const lo = Math.max(-70, Math.floor((Math.min(...vals) - 10) / 10) * 10), hi = Math.min(200, Math.ceil((Math.max(...vals) + 10) / 10) * 10);
  const X = i => pl + (rows.length === 1 ? (W - pl - pr) / 2 : (W - pl - pr) * i / (rows.length - 1));
  const Y = v => H - pb - (H - pt - pb) * (v - lo) / (hi - lo || 1);
  const pts = rows.map(([, r], i) => `${X(i).toFixed(1)},${Y(r.mock).toFixed(1)}`).join(' ');
  return `<h3>${esc(name)} <span class="muted">last ${rows[rows.length - 1][1].mock}</span></h3>
    <svg viewBox="0 0 ${W} ${H}" class="chart mock" role="img" aria-label="${esc(name)} mock scores against ${esc(lineLabel)}">
    <line class="cut" x1="${pl}" x2="${W - pr}" y1="${Y(line).toFixed(1)}" y2="${Y(line).toFixed(1)}"/>
    <text class="axis" x="${W - pr}" y="${(Y(line) - 4).toFixed(1)}" text-anchor="end">${esc(lineLabel)}</text>
    <text class="axis" x="0" y="${(Y(hi) + 4).toFixed(1)}">${hi}</text><text class="axis" x="0" y="${Y(lo).toFixed(1)}">${lo}</text>
    ${rows.length > 1 ? `<polyline class="ln ln0" points="${pts}"/>` : ''}
    ${rows.map(([d, r], i) => `<circle class="${r.mock >= line ? 'pt up' : 'pt down'}" cx="${X(i).toFixed(1)}" cy="${Y(r.mock).toFixed(1)}" r="4"><title>${fmtDate(d)}: ${r.mock}</title></circle>`).join('')}
    <text class="axis" x="${pl}" y="${H - 4}">${fmtDate(rows[0][0])}</text>${rows.length > 1 ? `<text class="axis" x="${W - pr}" y="${H - 4}" text-anchor="end">${fmtDate(rows[rows.length - 1][0])}</text>` : ''}
    </svg>`;
}


// ---------- learn: lessons, official syllabus, exam trends ----------
const LESSON_FILES = ['polity', 'economy', 'geography', 'environment', 'ancient', 'modern', 'culture', 'scitech', 'ir', 'sociology'];
// The tracker files the optional under 'optional'; its lessons live in the optional's own file.
const lessonFile = key => { const f = key === 'optional' ? optionalKey() : key; return LESSON_FILES.includes(f) ? f : null; };
const subjName = key => key === 'optional' ? (OPTIONALS[optionalKey()] || OPTIONALS.sociology).name + ' (optional)' : SUBJECTS[key]?.name || key;
function loadLessons(key) {
  const f = lessonFile(key);
  if (!f || S.lessons[f]) return S.lessons[f] || null;
  S.lessons[f] = 'loading';
  fetch(`data/lessons/${f}.json`, { cache: 'no-cache' }).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
    .then(d => {
      S.lessons[f] = d.lessons;
      const L = S.learn;
      if (L.want && L.subj && lessonFile(L.subj) === f) { const i = d.lessons.findIndex(l => l.t === L.want); if (i >= 0) L.i = i; L.want = null; }
    }).catch(() => { S.lessons[f] = 'error'; }).finally(render);
  return 'loading';
}
function loadSyllabus() {
  if (S.syl) return S.syl;
  S.syl = 'loading';
  fetch('data/syllabus.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
    .then(d => { S.syl = d; }).catch(() => { S.syl = 'error'; }).finally(render);
  return 'loading';
}
const learnKeys = () => [...Object.keys(SUBJECTS).filter(k => k !== 'ca'), 'optional'];
const topicsOf = key => key === 'optional' ? (OPTIONALS[optionalKey()] || OPTIONALS.sociology).topics : SUBJECTS[key].topics.filter(t => !t.startsWith('Revision'));

function viewLearn() {
  const L = S.learn;
  const tabs = [['lessons', 'Lessons'], ['exam', 'Exam trends']];
  const seg = `<div class="row seg">${tabs.map(([k, n]) => `<button class="chip ${L.tab === k ? 'on' : ''}" data-act="ltab" data-id="${k}">${n}</button>`).join('')}</div>`;
  if (L.tab === 'exam') return seg + viewExam();
  if (L.subj && L.i != null) return viewLesson();
  if (L.subj) return seg + viewSubject();
  return seg + viewLessonHome();
}

function todaysLesson() {
  const b = getDayPlan(today()).blocks.find(x => x.key && x.topics?.length && lessonFile(x.key));
  return b ? { key: b.key, t: b.topics[0] } : null;
}
function viewLessonHome() {
  const p = me(), tl = todaysLesson();
  const rows = learnKeys().map(k => {
    const ts = topicsOf(k), done = ts.filter(t => p.syllabus[topicKey(k, t)]).length, has = !!lessonFile(k);
    return `<button class="sylrow" data-act="lsubj" data-id="${k}"><span>${esc(subjName(k))}${has ? '' : ' <small class="muted">syllabus only</small>'}</span><span class="muted">${done}/${ts.length}</span>
      <span class="bar"><i style="width:${Math.round(100 * done / ts.length)}%"></i></span></button>`;
  }).join('');
  return `${tl ? `<section class="glass card next"><div><div class="label">Today's lesson</div><h2>${esc(tl.t)}</h2>
      <p class="muted">${esc(subjName(tl.key))}. Ten minutes before the books: the idea, an everyday example, the traps.</p>
      <div class="bact"><button class="btn primary" data-act="lessonfor" data-id="${tl.key}" data-t="${esc(tl.t)}">Open lesson</button></div></div></section>` : ''}
    <section class="card"><h2>Subjects</h2><p class="muted">Each lesson: the idea in one line, plain explanation, an everyday example, must-know facts, UPSC traps and a quick check. Counts show topics you've marked learned.</p>${rows}</section>`;
}
function viewSubject() {
  const key = S.learn.subj, p = me(), ls = loadLessons(key), ts = topicsOf(key);
  const back = `<button class="link" data-act="lhome">← All subjects</button>`;
  if (!lessonFile(key)) return `<section class="card">${back}<h2>${esc(subjName(key))}</h2><p class="muted">Lessons for this subject aren't written yet. The official syllabus is in the Syllabus tab.</p>
    ${ts.map(t => `<div class="item"><span>${esc(t)}</span></div>`).join('')}</section>`;
  if (ls === 'loading') return `<section class="card">${back}<p class="muted">Loading lessons…</p></section>`;
  if (ls === 'error') return `<section class="card">${back}<p class="muted">Couldn't load the lessons. Check your connection.</p></section>`;
  return `<section class="card">${back}<h2>${esc(subjName(key))}</h2>
    ${PYQS[key] ? `<button class="btn wide" data-act="pyqgo" data-id="${key}">${esc(pyqName(key))}, 2013-2026</button>` : ''}
    ${ls.map((l, i) => { const d = p.syllabus[topicKey(key, l.t)]; return `<button class="sylrow lrow" data-act="lopen" data-id="${i}"><span>${esc(l.t)}</span><span class="${d ? 'ok' : 'muted'}">${d ? 'Learned' : 'Open'}</span></button>`; }).join('')}
    ${ts.filter(t => !ls.some(l => l.t === t)).map(t => `<div class="item"><span class="muted">${esc(t)}: practice day, no lesson</span></div>`).join('')}</section>`;
}
function viewLesson() {
  const L = S.learn, key = L.subj, p = me(), ls = loadLessons(key);
  if (!Array.isArray(ls)) return `<section class="card"><p class="muted">${ls === 'error' ? "Couldn't load the lesson." : 'Loading lesson…'}</p></section>`;
  const l = ls[L.i]; if (!l) { L.i = null; return viewSubject(); }
  const k = topicKey(key, l.t), d = p.syllabus[k];
  const checks = (l.q || []).map((q, qi) => {
    const a = L.ans[qi];
    return `<div class="lcheck"><p><b>${esc(q.q)}</b></p><div class="opts">${q.o.map((o, i) => {
      const cls = a == null ? '' : i === q.a ? 'right' : i === a ? 'wrong' : 'dim';
      return `<button class="opt ${cls}" data-act="lcheck" data-id="${qi}" data-i="${i}" ${a != null ? 'disabled' : ''}><span>${String.fromCharCode(65 + i)}</span>${esc(o)}</button>`; }).join('')}</div>
      ${a != null ? `<p class="muted">${a === q.a ? 'Right. ' : 'Not quite. '}${esc(q.w)}</p>` : ''}</div>`;
  }).join('');
  const canPractise = SUBJECTS[key] && key !== 'optional';
  return `<article class="card lesson">
    <button class="link" data-act="lback">← ${esc(subjName(key))}</button>
    <div class="eyebrow">${esc(subjName(key))} · ${L.i + 1} of ${ls.length}</div>
    <h2>${esc(l.t)}</h2>
    <p class="idea">${esc(l.idea)}</p>
    ${(l.plain || []).map(x => `<p>${esc(x)}</p>`).join('')}
    <div class="glass eg"><div class="label">Think of it like this</div><p>${esc(l.eg)}</p></div>
    <h3>Must know</h3><ul class="facts">${(l.facts || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    ${l.traps?.length ? `<h3>${key === 'optional' ? 'Watch out in answers' : 'UPSC traps'}</h3><ul class="traps">${l.traps.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${l.hook ? `<p class="hook"><span class="label">Memory hook</span> ${esc(l.hook)}</p>` : ''}
    ${l.ask ? `<p class="ask">${esc(l.ask)}</p>` : ''}
    ${checks ? `<h3>Quick check</h3>${checks}` : ''}
    ${l.read ? `<p class="muted">Read next: ${esc(l.read)}</p>` : ''}
    <div class="stack">
      <button class="btn ${d ? '' : 'primary'}" data-act="llearn" data-id="${esc(k)}">${d ? `Learned on ${fmtDate(d)} · undo` : 'Mark as learned'}</button>
      ${canPractise ? `<button class="btn" data-act="practice" data-focus="${key}">Practise ${esc(subjName(key))} questions (10)</button>` : ''}
    </div>
    <div class="row between lnav">
      ${L.i > 0 ? `<button class="link" data-act="lopen" data-id="${L.i - 1}">← Previous</button>` : '<span></span>'}
      ${L.i + 1 < ls.length ? `<button class="link" data-act="lopen" data-id="${L.i + 1}">Next →</button>` : '<span></span>'}
    </div>
  </article>`;
}
// ---------- syllabus: topics to tick, with each one's lesson and PYQs; UPSC's own lines ----------
function viewSyllabus() {
  const tabs = [['topics', 'By topic'], ['official', 'Official lines']];
  return `<div class="row seg">${tabs.map(([k, n]) => `<button class="chip ${S.sylTab === k ? 'on' : ''}" data-act="syltab" data-id="${k}">${n}</button>`).join('')}</div>${S.sylTab === 'official' ? viewOfficial() : syllabusCard(me())}`;
}
function viewOfficial() {
  const syl = loadSyllabus(), p = me();
  if (syl === 'loading') return `<section class="card"><p class="muted">Loading the syllabus…</p></section>`;
  if (syl === 'error') return `<section class="card"><p class="muted">Couldn't load the syllabus. Check your connection.</p></section>`;
  const papers = [...syl.papers, ...(syl.optional[optionalKey()] || [])];
  const cur = papers.find(x => x.id === S.learn.paper) || papers[0];
  const doneOf = pp => pp.items.filter((_, i) => p.syllabus[`off:${pp.id}:${i}`]).length;
  const chips = papers.map(pp => `<button class="chip ${pp.id === cur.id ? 'on' : ''}" data-act="lpaper" data-id="${pp.id}">${esc(pp.stage === 'Optional' ? pp.name.split(':')[0] : pp.stage === 'Prelims' ? pp.name.replace('GS Paper ', 'Prelims ') : pp.name.split(':')[0])} <small>${doneOf(pp)}/${pp.items.length}</small></button>`).join('');
  return `<section class="card"><h2>Official syllabus</h2><p class="muted">The exact syllabus lines from UPSC's notice. Tick a line once you've covered it.</p>
    <div class="row wrapchips">${chips}</div></section>
  <section class="card"><div class="eyebrow">${esc(cur.stage)}</div><h2>${esc(cur.name)}</h2><p class="muted">${esc(cur.about)} ${doneOf(cur)} of ${cur.items.length} lines covered.</p>
    ${cur.items.map((it, i) => { const k = `off:${cur.id}:${i}`; return `<div class="sylline"><label class="check"><input type="checkbox" data-act="otick" data-id="${k}" ${p.syllabus[k] ? 'checked' : ''}><span>${esc(it.t)}</span></label>
      ${it.links?.length ? `<div class="row">${it.links.filter(x => x === 'sociology' ? optionalKey() === 'sociology' : SUBJECTS[x] && x !== 'ca').map(x => `<button class="chip" data-act="lsubj" data-id="${x === 'sociology' ? 'optional' : x}">${esc(x === 'sociology' ? 'Sociology lessons' : SUBJECTS[x].name + ' lessons')}</button>`).join('')}</div>` : ''}</div>`; }).join('')}
    <p class="muted">${esc(syl.source)}</p></section>`;
}

// ---------- exam: past-paper analysis ----------
function viewExam() {
  const a = S.analysis;
  if (!a) return `<section class="card"><h2>Exam trends</h2><p class="muted">data/analysis.json isn't there. Run sync-questions.sh.</p></section>`;
  const p = me();
  const max = Math.max(...a.subjects.map(x => x.recent || 0));
  const bars = a.subjects.map(x => `<tr><td>${esc(x.name)}</td><td><b>${x.recent ?? '–'}</b> <span class="muted">${x.early ?? '–'}</span></td>
    <td><div class="bar"><i style="width:${Math.round(100 * (x.recent || 0) / max)}%"></i></div></td></tr>`).join('');
  const acc = c => { const st = p.clusters[c.cluster]; return st && st.n ? `${st.c}/${st.n}` : '–'; };
  const top = a.clusters.slice(0, 12).map(c => `<tr><td>${esc(c.cluster)}<br><span class="muted">${esc(c.subject)}</span></td>
    <td><b>${c.total}</b> <span class="muted">${esc(c.trend)}</span></td><td>${acc(c)}</td></tr>`).join('');
  const weak = a.clusters.filter(c => c.total >= 6).map(c => ({ c, st: p.clusters[c.cluster] }))
    .filter(x => x.st && x.st.n >= 5 && x.st.c / x.st.n < 0.6)
    .sort((x, y) => (y.c.total * (1 - y.st.c / y.st.n)) - (x.c.total * (1 - x.st.c / x.st.n))).slice(0, 3);
  return `<section class="card"><h2>Prelims in short</h2>
    <p>Six subjects carry about 80 of 100 questions: Polity, Economy, Environment, Geography, Science & Tech, History. None can be skipped.</p>
    <p>News now shows up inside subject questions, mostly S&T, Environment and IR, from the last 2-3 years.</p>
    <p>Statement and pairs questions dominate. Exact knowledge wins; half-knowledge loses marks.</p>
    <p>Two focused hours a day is enough for Prelims, not for the optional too. Park the optional until after May 23.</p></section>
  <section class="card"><h2>Your weak spots</h2>${weak.length
    ? weak.map(x => `<div class="item"><div><b>${esc(x.c.cluster)}</b><br><span class="muted">${x.st.c}/${x.st.n} right · ${x.c.total} questions in 4 papers</span></div></div>`).join('')
    : '<p class="muted">Answer at least 5 questions in a cluster to see it here. Quiz rounds already lean toward high-yield and weak clusters.</p>'}</section>
  <section class="card"><h2>Questions per paper</h2><p class="muted">Average, 2023-2026 in bold, 2015-2020 in grey. Legacy IAS counts.</p>
    <table class="tbl">${bars}</table></section>
  <section class="card"><h2>Most-asked clusters, 2023-2026</h2><p class="muted">Questions across 4 papers, trend, and your score.</p>
    <table class="tbl">${top}</table>
    <p class="muted">Full write-up: <a href="analysis/UPSC_2027_Prelims_analysis_and_plan.docx">Prelims analysis and plan (Word)</a></p></section>`;
}

// ---------- events ----------
async function onClick(e) {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act, id = el.dataset.id;
  if (el.tagName === 'A') e.preventDefault();
  const p = me(), d = S.me ? today() : null;
  switch (act) {
    case 'signin': return store.signIn().catch(err => toast(err.message));
    case 'signout': return store.signOut();
    case 'daily': return startRound('daily');
    case 'practice': return startRound('practice', el.dataset.focus);
    case 'mistakes': S.review = null; return startRound('mistakes');
    case 'replay': return startRound(S.round.kind, S.round.focusKey);
    case 'pick': return pick(Number(el.dataset.i));
    case 'next': return nextQ();
    case 'quit': S.round = null; return render();
    case 'endround': S.round = null; S.view = 'today'; location.hash = 'today'; return render();
    case 'timer': {
      if (S.timer?.id === id) {
        const t = S.timer;
        if (t.running) { t.left = t.end - Date.now(); t.running = false; } else { t.end = Date.now() + t.left; t.running = true; }
      } else S.timer = { id, end: Date.now() + Number(el.dataset.min) * 60000, running: true, left: 0 };
      return render();
    }
    case 'done': {
      dayRec(p, d).blocks[id] = true;
      const blk = getDayPlan(d).blocks.find(b => b.id === id);
      if (blk?.topics && blk.key) for (const t of blk.topics) p.syllabus[topicKey(blk.key, t)] ||= d;
      if (S.timer?.id === id) S.timer = null;
      checkDayComplete(p, d); save(); return render();
    }
    case 'review': S.review = { cards: dueCards().sort(() => Math.random() - 0.5).slice(0, 40), i: 0, show: false, got: 0 }; return render();
    case 'show': S.review.show = true; return render();
    case 'card': return gradeCard(el.dataset.ok === '1');
    case 'endreview': S.review = null; return render();
    case 'arm': S.armed = id; render(); setTimeout(() => { if (S.armed === id) { S.armed = null; render(); } }, 4000); return;
    case 'delcard': S.armed = null; await store.cards.remove(id); return;
    case 'optional': p.optional = id; save(); return render();
    case 'install': if (installEvt) { installEvt.prompt(); installEvt = null; } return render();
    case 'caround': return startRound('ca');
    case 'pyqgo': S.pyqSub = id; S.round = null; S.pyq = null; S.view = 'play'; location.hash = 'play'; globalThis.scrollTo?.(0, 0); return render();
    case 'pyqretry': delete S.pyqBanks[pyqKey()]; return render();
    case 'pyqsub': S.pyqSub = id; S.pyqWant = null; S.armed = null; return render();
    case 'pyqtopic': return openPyqTopic(id, el.dataset.t);
    case 'pyqopen': S.pyqOpen = !S.pyqOpen; return render();
    case 'pyqstart': return startPyq(el.dataset.set, el.dataset.v);
    case 'pyqpick': return pickPyq(Number(el.dataset.i));
    case 'pyqgoto': gotoPyq(Number(el.dataset.i), !!el.dataset.next); globalThis.scrollTo?.(0, 0); return render();
    case 'pyqquit': S.pyq = null; globalThis.scrollTo?.(0, 0); return render();
    // Going back to "Right away" marks the question on screen; other waiting answers keep until checked.
    case 'pyqmode': p.pyqLater = !p.pyqLater; if (!p.pyqLater && S.pyq?.qs[S.pyq.i]) checkPyq([S.pyq.qs[S.pyq.i]]); save(); return render();
    case 'pyqnow': S.pyq.stop = pyqGroup(S.pyq.i); S.pyq.i += 1; globalThis.scrollTo?.(0, 0); return render();
    case 'pyqcheck': {
      const r = S.pyq;
      if (r) r.batch = checkPyq(r.stop ? r.qs.slice(...r.stop) : r.qs);
      else { const qs = checkPyq(S.pyqBanks[pyqKey()]); S.pyq = { key: pyqKey(), name: 'Waiting answers', qs, i: qs.length, redo: null, batch: qs }; }
      save(); globalThis.scrollTo?.(0, 0); return render();
    }
    case 'pyqreset': S.armed = null; for (const rec of [p.pyq, p.pyqHeld]) for (const x of pyqIds(pyqKey(), rec)) delete rec[x]; save(); return render();
    case 'pibretry': S.pibState = 'idle'; return loadPib(true);
    case 'pibcard': {
      const it = S.pib?.items?.find(x => x.id === id), f = document.getElementById('cardfront');
      if (it && f) { f.value = it.title.slice(0, 300); f.closest('form').querySelector('[name=subject]').value = 'Current affairs'; f.scrollIntoView({ behavior: 'smooth', block: 'center' }); f.focus(); toast('Rewrite it as a question, add the answer, save.'); }
      return;
    }
    case 'syltab': S.sylTab = id; return render();
    case 'syl': S.sylOpen = S.sylOpen === id ? null : id; return render();
    case 'ltab': S.learn.tab = id; S.learn.subj = null; S.learn.i = null; return render();
    case 'lhome': S.learn.subj = null; S.learn.i = null; return render();
    case 'lsubj': S.learn = { ...S.learn, tab: 'lessons', subj: id, i: null }; S.view = 'learn'; location.hash = 'learn'; globalThis.scrollTo?.(0, 0); return render();
    case 'lback': S.learn.i = null; return render();
    case 'lopen': S.learn.i = Number(id); S.learn.ans = {}; globalThis.scrollTo?.(0, 0); return render();
    case 'lessonfor': {
      S.learn = { ...S.learn, tab: 'lessons', subj: id, i: null, ans: {}, want: el.dataset.t };
      S.view = 'learn'; location.hash = 'learn'; globalThis.scrollTo?.(0, 0);
      const ls = loadLessons(id);
      if (Array.isArray(ls)) { const i = ls.findIndex(l => l.t === el.dataset.t); S.learn.i = i >= 0 ? i : null; }
      return render();
    }
    case 'lcheck': S.learn.ans[id] = Number(el.dataset.i); return render();
    case 'llearn': if (p.syllabus[id]) delete p.syllabus[id]; else p.syllabus[id] = d; save(); return render();
    case 'lpaper': S.learn.paper = id; return render();
    case 'otick': if (p.syllabus[id]) delete p.syllabus[id]; else p.syllabus[id] = d; save(); return render();
    case 'topic': {
      if (p.syllabus[id]) delete p.syllabus[id]; else p.syllabus[id] = d;
      save(); return render();
    }
  }
}

async function onSubmit(e) {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  const v = Object.fromEntries(new FormData(f));
  const p = me(), d = today();
  try {
    if (f.dataset.form === 'card') {
      await store.cards.add({ front: v.front.trim().slice(0, 300), back: v.back.trim().slice(0, 300), subject: v.subject, addedBy: S.me, createdAt: Date.now(), date: d });
      toast('Card added.');
    } else if (f.dataset.form === 'mock') {
      const rec = dayRec(p, d); rec.mock = Number(v.mock); rec.blocks[f.dataset.id] = true;
      rec.mockKind = /csat/i.test(getDayPlan(d).blocks.find(b => b.id === f.dataset.id)?.label || '') ? 'csat' : 'gs';
      checkDayComplete(p, d); await save();
    }
    f.querySelectorAll('[data-keep]').forEach(el => { if (el.tagName === 'INPUT') el.value = ''; });
    f.reset();
    render();
  } catch (err) { toast('Failed: ' + err.message); }
}

function tick() {
  const el = document.querySelector('[data-timer]');
  if (!S.timer) return;
  const t = S.timer;
  const left = Math.max(0, t.running ? t.end - Date.now() : t.left);
  if (el) el.textContent = `${String(Math.floor(left / 60000)).padStart(2, '0')}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
  if (t.running && left === 0) {
    t.running = false; t.left = 0;
    navigator.vibrate?.(400);
    toast('Time. Mark the block done when you are.');
  }
}

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 3000);
}

// ---------- installable app ----------
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; render(); });
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(err => console.warn('sw', err));
  // A new version took over: reload once, unless a round, review or timer is running.
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; }
    if (S.round || S.pyq || S.review || S.timer) toast('Update ready. It loads next time you open the app.');
    else location.reload();
  });
}
const standalone = () => (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
function installHint() {
  if (standalone()) return '';
  if (installEvt) return `<button class="btn" data-act="install">Install app</button>`;
  if (/iphone|ipad/i.test(navigator.userAgent)) return `<p>Install: tap Share, then Add to Home Screen.</p>`;
  return '';
}

boot().catch(e => { console.error(e); $('#main').innerHTML = `<section class="card"><h2>Something broke</h2><p>${esc(e.message)}</p></section>`; });
