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

function doGet() {
  return out({ ok: true, app: 'upsc-study-game' });
}

function doPost(e) {
  if (!e || !e.postData || e.postData.contents.length > 300000) return out({ error: 'bad request' });
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out({ error: 'bad request' }); }
  const pass = PropertiesService.getScriptProperties().getProperty('PASSCODE');
  if (!pass || req.passcode !== pass) return out({ error: 'passcode' });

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
