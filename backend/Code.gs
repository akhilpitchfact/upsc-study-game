/**
 * UPSC study game: shared storage in this Google Sheet.
 * Setup: see SETUP.md, section 2. Set the script property PASSCODE before deploying.
 * The whole game state is one JSON document, split across rows of the "data" sheet
 * (a cell holds at most 50,000 characters). A revision number lets phones skip
 * downloads when nothing changed.
 */
const SHEET = 'data';
const CHUNK = 45000;
const COLLECTIONS = ['todos', 'cards'];
const PIB_SHEET = 'pib';
// PIB's English "all releases" feeds; the first that returns mostly English titles wins.
const PIB_FEEDS = [
  'https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3',
  'https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3&reg=3&lang=1',
];
const PIB_KEEP_DAYS = 21;
// If pib.gov.in turns Google's servers away, Google News' feed of pib.gov.in releases is the backup.
const PIB_FALLBACK = 'https://news.google.com/rss/search?q=site:pib.gov.in&hl=en-IN&gl=IN&ceid=IN:en';

function doGet() {
  return out({ ok: true, app: 'upsc-study-game' });
}

function doPost(e) {
  if (!e || !e.postData || e.postData.contents.length > 300000) return out({ error: 'bad request' });
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out({ error: 'bad request' }); }
  const pass = PropertiesService.getScriptProperties().getProperty('PASSCODE');
  if (!pass || req.passcode !== pass) return out({ error: 'passcode' });
  // PIB headlines live on their own sheet and don't touch the game state.
  if (req.action === 'pib') {
    const pl = LockService.getScriptLock();
    pl.waitLock(30000);
    try { return out(pibFeed(!!req.force)); } finally { pl.releaseLock(); }
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const st = load();
    const prevRev = st.rev;
    switch (req.action) {
      case 'get':
        return out(req.rev === st.rev ? { unchanged: true, rev: st.rev } : st);
      case 'savePlayer':
        if (!/^[a-z0-9_-]{1,20}$/.test(String(req.pid)) || typeof req.data !== 'object' || !req.data) return out({ error: 'bad player' });
        st.players[req.pid] = req.data;
        break;
      case 'add': case 'update': case 'remove': {
        if (COLLECTIONS.indexOf(req.col) < 0) return out({ error: 'bad collection' });
        const arr = st[req.col];
        if (req.action === 'add') {
          if (!req.item || typeof req.item.id !== 'string') return out({ error: 'bad item' });
          if (!arr.some(x => x.id === req.item.id)) arr.push(req.item);
        } else if (req.action === 'update') {
          const it = arr.find(x => x.id === req.id);
          if (it) Object.assign(it, req.patch || {});
        } else {
          st[req.col] = arr.filter(x => x.id !== req.id);
        }
        break;
      }
      default:
        return out({ error: 'bad action' });
    }
    st.rev = prevRev + 1;
    save(st);
    return out({ ok: true, rev: st.rev, prevRev: prevRev });
  } finally {
    lock.releaseLock();
  }
}

function sheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
}

function load() {
  const sh = sheet();
  const last = sh.getLastRow();
  const empty = { rev: 0, players: {}, todos: [], cards: [] };
  if (last < 1) return empty;
  const text = sh.getRange(1, 1, last, 1).getValues().map(r => String(r[0])).join('');
  try {
    const st = JSON.parse(text);
    st.players = st.players || {}; st.todos = st.todos || []; st.cards = st.cards || []; st.rev = st.rev || 0;
    return st;
  } catch (err) { return empty; }
}

function save(st) {
  const sh = sheet();
  const text = JSON.stringify(st);
  const rows = [];
  for (let i = 0; i < text.length; i += CHUNK) rows.push([text.slice(i, i + CHUNK)]);
  sh.clearContents();
  // Plain text format so Sheets never turns a chunk into a number or date.
  sh.getRange(1, 1, rows.length, 1).setNumberFormat('@').setValues(rows);
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- PIB feed ----------
// Run this once from the editor (select refreshPib, press Run) to allow the script to read pib.gov.in.
function refreshPib() {
  const store = pibLoad();
  const today = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
  const log = [];
  let got = null;
  for (const url of PIB_FEEDS.concat([PIB_FALLBACK])) {
    try {
      const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true,
        headers: { 'Accept-Language': 'en-IN,en;q=0.9', 'User-Agent': 'Mozilla/5.0 (compatible; upsc-study-game)' } });
      const code = res.getResponseCode();
      const xml = res.getContentText('UTF-8').replace(/^\uFEFF/, '').trim();
      if (code !== 200 || xml.charAt(0) !== '<' || xml.indexOf('<rss') < 0) { log.push(url.slice(0, 60) + ' -> HTTP ' + code + ', ' + xml.slice(0, 80).replace(/\s+/g, ' ')); continue; }
      const items = XmlService.parse(xml).getRootElement().getChild('channel').getChildren('item').map(it => ({
        title: String(it.getChildText('title') || '').replace(/\s+-\s+(PIB|Press Information Bureau).*$/i, '').trim().slice(0, 300),
        link: String(it.getChildText('link') || '').trim(),
      })).filter(it => it.title && /^https:\/\/((www\.)?pib\.gov\.in|news\.google\.com)\//.test(it.link));
      const latin = items.filter(it => /^[\x00-\x7F‘’“”–—₹]*$/.test(it.title)).length;
      log.push(url.slice(0, 60) + ' -> ' + items.length + ' items, ' + latin + ' in English');
      if (!got || latin > items.length / 2) got = items;
      if (items.length && latin > items.length / 2) break;
    } catch (err) { log.push(url.slice(0, 60) + ' -> ' + String(err).slice(0, 100)); }
  }
  if (got) {
    const known = {}; store.items.forEach(it => { known[it.id] = true; });
    got.forEach(it => {
      const m = it.link.match(/PRID=(\d+)/i);
      const id = m ? m[1] : it.title.slice(0, 80);
      if (!known[id]) { store.items.unshift({ id: id, title: it.title, link: it.link, seen: today }); known[id] = true; }
    });
  }
  const cutoff = Utilities.formatDate(new Date(Date.now() - PIB_KEEP_DAYS * 86400000), 'Asia/Kolkata', 'yyyy-MM-dd');
  store.items = store.items.filter(it => it.seen >= cutoff).slice(0, 400);
  store.fetched = new Date().toISOString();
  store.error = got && got.length ? null : 'PIB feed unreachable';
  pibSave(store);
  log.forEach(l => Logger.log(l));
  Logger.log(got && got.length ? got.length + ' items. First: ' + got[0].title : 'No feed reached');
  return store;
}

// Refreshes at most every 3 hours, whoever opens the app first.
function pibFeed(force) {
  let store = pibLoad();
  const age = store.fetched ? Date.now() - Date.parse(store.fetched) : Infinity;
  if (force || age > 3 * 3600000) { try { store = refreshPib(); } catch (err) { store.error = String(err).slice(0, 200); } }
  const since = Utilities.formatDate(new Date(Date.now() - 7 * 86400000), 'Asia/Kolkata', 'yyyy-MM-dd');
  return { fetched: store.fetched, items: store.items.filter(it => it.seen >= since), error: store.error || null };
}

function pibSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(PIB_SHEET) || ss.insertSheet(PIB_SHEET);
}
function pibLoad() {
  const sh = pibSheet(), last = sh.getLastRow();
  if (last < 1) return { fetched: null, items: [] };
  try { return JSON.parse(sh.getRange(1, 1, last, 1).getValues().map(r => String(r[0])).join('')); }
  catch (err) { return { fetched: null, items: [] }; }
}
function pibSave(store) {
  const sh = pibSheet(), text = JSON.stringify(store), rows = [];
  for (let i = 0; i < text.length; i += CHUNK) rows.push([text.slice(i, i + CHUNK)]);
  sh.clearContents();
  sh.getRange(1, 1, rows.length, 1).setNumberFormat('@').setValues(rows);
}
