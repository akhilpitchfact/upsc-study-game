// Loads the question bank and picks rounds. Tolerant of a few field-name variants.
import { qRating } from './elo.js';

const SOURCES = ['data/questions.json', 'data/sample-questions.json'];

export async function loadQuestions() {
  for (const url of SOURCES) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) continue;
      const json = await res.json();
      const arr = Array.isArray(json) ? json : (json.questions || []);
      const seen = new Set();
      const qs = arr.map(normalize).filter(q => q && !seen.has(q.id) && seen.add(q.id));
      if (qs.length) return { source: url, questions: qs };
    } catch (e) { /* try next */ }
  }
  return { source: 'none', questions: [] };
}

const clean = s => String(s ?? '').trim();
// source may be a string or {name, url, date}; current-affairs items add when the event happened.
function sourceText(q) {
  const src = q.source && typeof q.source === 'object' ? clean(q.source.name) : clean(q.source || q.paper || q.origin);
  return [src, q.event_date ? 'event ' + clean(q.event_date) : '', q.verified_on ? 'checked ' + clean(q.verified_on) : ''].filter(Boolean).join(' · ');
}
const norm = s => clean(s).toLowerCase().replace(/\s+/g, ' ');

export function normalize(q, i) {
  if (!q || typeof q !== 'object') return null;
  const text = clean(q.question || q.stem || q.text || q.q);
  let options = q.options || q.choices;
  if (options && !Array.isArray(options) && typeof options === 'object') options = Object.values(options);
  if (!text || !Array.isArray(options) || options.length < 2) return null;
  options = options.map(o => typeof o === 'string' ? o : clean(o.text || o.label || o.value));

  let ans = q.answer ?? q.answerIndex ?? q.answer_index ?? q.correct ?? q.correct_option ?? q.correctOption;
  if (typeof ans === 'string') {
    const s = ans.trim().replace(/^\(|\)$/g, '');
    if (/^[A-Ha-h]$/.test(s)) ans = s.toUpperCase().charCodeAt(0) - 65;
    else if (/^\d+$/.test(s)) ans = Number(s);
    else ans = options.findIndex(o => norm(o) === norm(s));
  }
  if (!Number.isInteger(ans) || ans < 0 || ans >= options.length) return null;

  const type = norm(q.type || q.kind || q.nature);
  return {
    id: clean(q.id) || 'q' + i,
    question: text,
    options,
    answer: ans,
    explanation: clean(q.explanation || q.solution || q.rationale),
    subject: clean(q.subject || q.area || 'General'),
    area: clean(q.sub_subject || q.subSubject || q.cluster),
    topic: clean(q.topic || q.subtopic),
    type: type.includes('dyn') || type.includes('current') ? 'dynamic' : 'static',
    year: q.year || null,
    source: sourceText(q),
    difficulty: q.difficulty,
    eventDate: clean(q.event_date || q.eventDate) || null,
    rating: typeof q.rating === 'number' ? q.rating : undefined,
  };
}

function matches(q, keywords) {
  if (!keywords) return false;
  const hay = norm(q.subject + ' ' + q.area + ' ' + q.topic);
  return keywords.some(k => hay.includes(k));
}

// Weighted random sample without replacement (Efraimidis-Spirakis).
// Weight favours questions near your rating, your focus subject, ones you haven't seen,
// clusterW: past-paper count per cluster (2023-2026). Weak clusters (low accuracy) come up more.
export function pickRound(questions, player, { n = 15, focus = null, onlyIds = null, clusterW = null } = {}) {
  let pool = onlyIds ? questions.filter(q => onlyIds.includes(q.id)) : questions;
  const recent = new Set(player.recent || []);
  const fresh = pool.filter(q => !recent.has(q.id));
  if (!onlyIds && fresh.length >= n) pool = fresh;
  return pool
    .map(q => {
      const gap = Math.abs(qRating(q) - player.rating);
      let w = Math.exp(-gap / 300);
      if (matches(q, focus)) w *= 3;
      if (q.type === 'dynamic') w *= 1.3;
      if (clusterW && q.area) w *= 1 + (clusterW[q.area] || 0) / 20;
      const st = player.clusters?.[q.area || q.subject];
      if (st) w *= 1.5 - (st.c + 1) / (st.n + 2);   // 0.5 (always right) .. 1.5 (always wrong)
      return { q, k: Math.pow(Math.random(), 1 / w) };
    })
    .sort((a, b) => b.k - a.k)
    .slice(0, n)
    .map(x => x.q);
}
