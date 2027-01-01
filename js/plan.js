// Daily plan from Dec 14, 2026 to Mains (Aug 20, 2027). Pure functions, no state.
// Dates are 'YYYY-MM-DD' strings in IST.

export const PRELIMS = '2027-05-23';
export const MAINS = '2027-08-20';
// Phases follow upsc/analysis/prelims_analysis_and_plan.md (Dec 13, 2026).
const START = '2026-12-14';       // Monday. Phase 1: base revision, 11 weeks.
// From Jan 1, 2027 the first pass follows Akhil's own subject dates (set Dec 31, 2026) and runs to Apr 11.
// That leaves no separate second pass: mocks and revision start Apr 12, six weeks before Prelims.
const OWN = '2027-01-01';
const P3 = '2027-04-12';          // Phase 3: mocks and revision.
const P2 = P3;                    // Second pass folded into the mock weeks.
const P4 = '2027-05-24';          // Mains + optional.

export function daysBetween(a, b) { // b - a in days
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}
export function addDays(d, n) {
  return new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
}

// match: keywords used to pick questions of this subject from the bank.
export const SUBJECTS = {
  polity: { name: 'Polity', source: 'Laxmikanth', match: ['polity', 'constitution', 'governance'], topics: [
    'Making of the Constitution, Preamble', 'Fundamental Rights', 'DPSP and Fundamental Duties',
    'Parliament: structure and procedure', 'President, VP, PM, Council of Ministers', 'Judiciary: SC, HCs, judicial review',
    'Federalism, Centre-State relations', 'Emergency provisions, amendment procedure', 'Panchayats and municipalities (73rd/74th)',
    'Constitutional bodies: EC, CAG, UPSC, Finance Commission', 'Statutory and non-constitutional bodies', 'Revision + polity PYQs'] },
  economy: { name: 'Economy', source: 'NCERT XI-XII Economics, Ramesh Singh (selective)', match: ['econom', 'banking', 'budget', 'finance'], topics: [
    'National income and growth', 'Money and banking', 'RBI and monetary policy', 'Inflation',
    'Fiscal policy and Budget', 'Taxation and GST', 'External sector: BoP, exchange rate', 'Agriculture and food security',
    'Industry and infrastructure', 'Poverty, employment, inclusion schemes', 'IMF, World Bank, WTO', 'Revision + economy PYQs'] },
  modern: { name: 'Modern History', source: 'Spectrum', match: ['modern', 'freedom', 'national movement'], topics: [
    'Europeans arrive, British expansion, 1857', 'Socio-religious reform movements', 'Early nationalism, Moderates, Extremists, Swadeshi',
    'Gandhian phase: NCM, CDM, QIM', 'Constitutional developments 1909-1947', 'Revision + modern history PYQs'] },
  geography: { name: 'Geography', source: 'NCERT XI-XII, Atlas', match: ['geograph', 'climate', 'ocean', 'river', 'soil'], topics: [
    'Earth interior, rocks', 'Geomorphology: landforms', 'Climatology: atmosphere, winds', 'Oceanography',
    'World physical and resource geography', 'Indian physiography', 'Indian drainage', 'Indian climate and monsoon',
    'Soils and natural vegetation', 'Agriculture and minerals of India', 'Map work: places in news', 'Revision + geography PYQs'] },
  environment: { name: 'Environment', source: 'Shankar IAS Environment', match: ['environment', 'ecology', 'biodiversity', 'conservation'], topics: [
    'Ecology and ecosystems', 'Food chains, biogeochemical cycles', 'Biodiversity: levels, hotspots', 'Conservation: in-situ, ex-situ',
    'Protected areas: NPs, sanctuaries, biosphere reserves', 'Species in news, IUCN, CITES', 'Climate change: science and impacts',
    'UNFCCC, Paris Agreement, other conventions', 'Pollution: air, water, soil, waste', 'Environmental laws and bodies (EPA, NGT, CPCB)',
    'Agriculture, energy and environment', 'Revision + environment PYQs'] },
  ancient: { name: 'Ancient & Medieval', source: 'Old NCERTs (RS Sharma, Satish Chandra)', match: ['ancient', 'medieval'], topics: [
    'Prehistory and Indus Valley', 'Vedic age, Buddhism, Jainism', 'Mauryas and post-Mauryas',
    'Guptas and South Indian kingdoms', 'Delhi Sultanate, Bhakti and Sufi', 'Mughals and Vijayanagara'] },
  culture: { name: 'Art & Culture', source: 'Nitin Singhania (selective), CCRT', match: ['culture', 'architecture', 'dance', 'painting'], topics: [
    'Temple architecture', 'Cave and Indo-Islamic architecture', 'Painting and sculpture', 'Dance, music, theatre',
    'Literature, philosophy, festivals', 'Revision + culture PYQs'] },
  scitech: { name: 'Science & Tech', source: 'Newspaper + NCERT science basics', match: ['science', 'tech', 'space', 'biotech', 'health'], topics: [
    'Space', 'Defence and nuclear', 'Biotech and health', 'IT, AI, emerging tech', 'Basic science in news', 'Revision + S&T PYQs'] },
  ir: { name: 'IR & Schemes', source: 'Newspaper, PIB, monthly compilation', match: ['international', 'relations', 'scheme', 'government'], topics: [
    'India and neighbours', 'Groupings: UN, G20, BRICS, QUAD, SCO', 'International agreements and summits',
    'Government schemes: social sector', 'Government schemes: economy, infra', 'Revision + IR PYQs'] },
  ca: { name: 'Current Affairs', source: 'Monthly compilations', match: ['current', 'dynamic'], topics: [
    'CA compilation: May-Jun 2026', 'CA compilation: Jul-Aug 2026', 'CA compilation: Sep-Oct 2026',
    'CA compilation: Nov-Dec 2026', 'CA compilation: Jan-Feb 2027', 'CA compilation: Mar-Apr 2027'] },
};

const SOCIOLOGY = [
  'P1: Sociology as a discipline, modernity', 'P1: Sociology as science, positivism', 'P1: Research methods and analysis',
  'P1: Karl Marx', 'P1: Emile Durkheim', 'P1: Max Weber', 'P1: Parsons and Merton', 'P1: Mead, symbolic interactionism',
  'P1: Stratification and mobility', 'P1: Work and economic life', 'P1: Politics and society', 'P1: Religion and society',
  'P1: Kinship, family, marriage', 'P1: Social change in modern society', 'P1: Science, technology and social change',
  'P2: Perspectives on Indian society (Ghurye, Dumont, Srinivas)', 'P2: Caste system', 'P2: Tribal communities',
  'P2: Rural and agrarian social structure', 'P2: Industrialisation and urbanisation', 'P2: Social movements',
  'P2: Population dynamics', 'P2: Challenges of social transformation', 'Thinkers revision + answer writing',
  'Paper 1 PYQ practice', 'Paper 2 PYQ practice'];

// Weeks per subject follow the 2023-2026 Prelims question counts (upsc/data/pyq_topic_map_2023_2026.csv):
// economy, environment, polity, geography carry the most; modern history only ~4 questions a year.
const HISTORY = [
  'P1: Sources and prehistory', 'P1: Indus Valley Civilisation', 'P1: Megalithic cultures, Vedic period',
  'P1: Mahajanapadas, Buddhism, Jainism', 'P1: Mauryan Empire', 'P1: Kushanas, Satavahanas, Sangam age',
  'P1: Guptas and Vakatakas', 'P1: Regional states 750-1200 (Cholas, Rajputs, Palas)', 'P1: Early medieval society, economy, culture',
  'P1: Delhi Sultanate', 'P1: Bhakti and Sufi movements', 'P1: Vijayanagara and Bahmanis', 'P1: Mughals: Babur to Aurangzeb',
  'P1: Mughal economy, society, art', 'P1: 18th century: decline and regional states', 'P2: British expansion, colonial economy',
  'P2: Early resistance, 1857, social reform', 'P2: Nationalism: Moderates to Gandhi', 'P2: Gandhian era, Left, revolutionaries, communal politics',
  'P2: Independence, Partition, consolidation after 1947', 'P2: Enlightenment, American and French revolutions',
  'P2: Industrialisation, nationalism in Europe', 'P2: Imperialism, colonialism, World Wars', 'P2: Russian and Chinese revolutions, Cold War',
  'P2: Decolonisation, European unity, collapse of USSR', 'Map work + Paper 1 and 2 PYQ practice'];

// Each player's optional subject. Add more here if needed.
export const OPTIONALS = {
  sociology: { name: 'Sociology', source: 'IGNOU notes / Haralambos', topics: SOCIOLOGY },
  history: { name: 'History', source: 'Old NCERTs, Upinder Singh, Satish Chandra, Bipan Chandra, Norman Lowe', topics: HISTORY },
};

// Phase 1 study days (Mon-Sat) per subject, from the analysis: Polity 2 wk, Economy 2, Geography 2,
// Environment 1.5, History + Art & Culture 2 (ancient first), S&T 1, IR 0.5. 66 days = 11 weeks x 6.
const P1_SEGMENTS = [['polity', 12], ['economy', 12], ['geography', 12], ['environment', 9],
  ['ancient', 5], ['modern', 4], ['culture', 3], ['scitech', 6], ['ir', 3]];
// Phase 2 second pass: days per subject (Mon, Wed, Thu, Sat; Tue and Fri are CSAT).
const P2_SEGMENTS = [['economy', 4], ['polity', 3], ['geography', 3], ['environment', 3], ['ancient', 2], ['modern', 2],
  ['culture', 1], ['scitech', 3], ['ir', 2], ['ca', 4]];

// His dates: [subject keys, first day, last day]. Topics are spread over the Mon-Sat study days in the range.
// Mar 29-Apr 4 was left free; it holds IR and schemes until he says otherwise.
const OWN_SCHEDULE = [
  [['polity'], '2027-01-01', '2027-01-24'],
  [['ancient', 'culture', 'modern'], '2027-01-25', '2027-02-14'],
  [['geography'], '2027-02-15', '2027-02-28'],
  [['economy'], '2027-03-01', '2027-03-21'],
  [['environment'], '2027-03-22', '2027-03-28'],
  [['ir'], '2027-03-29', '2027-04-04'],
  [['scitech'], '2027-04-05', '2027-04-11'],
];
const isSunday = d => new Date(d + 'T00:00:00Z').getUTCDay() === 0;
function studyDays(a, b) { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) if (!isSunday(d)) out.push(d); return out; }
function ownDay(d) {
  for (const [keys, a, b] of OWN_SCHEDULE) {
    if (d < a || d > b) continue;
    const days = studyDays(a, b), j = days.indexOf(d);
    const all = keys.flatMap(k => SUBJECTS[k].topics.map(t => [k, t]));
    const lo = Math.floor(j * all.length / days.length), hi = Math.max(lo + 1, Math.floor((j + 1) * all.length / days.length));
    const part = all.slice(lo, hi), key = part[0][0];
    return { key, topics: part.filter(x => x[0] === key).map(x => x[1]) };
  }
  return null;
}

// Which segment and topics fall on study day i (0-based) of a phase.
function segmentDay(segments, i) {
  let k = 0;
  for (const [key, days] of segments) {
    if (i < k + days) {
      const j = i - k, t = SUBJECTS[key].topics;
      const a = Math.floor(j * t.length / days), b = Math.max(a + 1, Math.floor((j + 1) * t.length / days));
      return { key, topics: t.slice(a, b) };
    }
    k += days;
  }
  const [key] = segments[segments.length - 1];
  return { key, topics: ['Catch-up: weakest cluster on the Exam tab'] };
}
const studyIndex = (from, d) => { const n = daysBetween(from, d); return n - Math.floor(n / 7); }; // skips Sundays

const GS_PAPERS = ['GS1: history, society, geography', 'GS2: polity, governance, IR', 'GS3: economy, environment, S&T, security',
  'GS4: ethics case study', 'GS2: polity, governance, IR', 'GS3: economy, environment, S&T, security'];

const block = (id, kind, label, minutes, detail = '', extra = {}) => ({ id, kind, label, minutes, detail, ...extra });

export function getDayPlan(d, optional = 'sociology') {
  const opt = OPTIONALS[optional] || OPTIONALS.sociology;
  const OT = opt.topics;
  const dow = (daysBetween(START, d) % 7 + 7) % 7; // 0 = Monday
  if (d < START) {
    return { phase: 0, phaseName: 'Setup', title: 'Placement round and book list', blocks: [
      block('quiz', 'quiz', 'Placement round', 20, '15 questions. Sets your starting rating.'),
      block('setup', 'study', 'Gather sources', 40, 'Laxmikanth, Spectrum, NCERTs (VI-XII), one newspaper, one monthly CA compilation.'),
      block('ca', 'ca', 'Current affairs', 30, "Read today's paper. Add 3 CA cards."),
    ], n: 15 };
  }
  const news = block('ca', 'ca', 'News', 25, 'Newspaper summary or PIB. Note facts by subject; add 3 CA cards.');
  const quiz = block('quiz', 'quiz', 'Game quiz', 15, '20 questions, weighted to high-yield and weak clusters.');
  const sundayTest = (phase, phaseName) => ({ phase, phaseName, title: '100-question test', blocks: [
    block('mock', 'mock', '100-question test (offline)', 120, 'A past paper (2013 on) or a full mock, 2 hours, OMR sheet. Log your score.'),
  ], n: 0 });
  if (d < P2) {
    if (dow === 6) return sundayTest(1, 'Base revision');
    const { key, topics } = (d >= OWN && ownDay(d)) || segmentDay(P1_SEGMENTS, studyIndex(START, d));
    const s = SUBJECTS[key];
    return { phase: 1, phaseName: 'Base revision', title: s.name + ': ' + topics.join('; '), subject: key, blocks: [
      news, quiz,
      block('static', 'study', s.name, 80, topics.join('; ') + '. Source: ' + s.source + '. Last day of a subject: its past questions.', { key, topics }),
    ], n: 20, focus: key };
  }
  if (d < P3) {
    if (dow === 6) return sundayTest(2, 'Second pass');
    if (dow === 1 || dow === 4) {
      return { phase: 2, phaseName: 'Second pass', title: 'CSAT practice', blocks: [
        news, quiz, block('csat', 'study', 'CSAT', 80, 'One timed CSAT set: comprehension, quant, reasoning. It qualifies at 33 per cent; 2023 and 2026 were tough.'),
      ], n: 20 };
    }
    const n = daysBetween(P2, d), i = Math.floor(n / 7) * 4 + [0, null, 1, 2, null, 3][dow];
    const { key, topics } = segmentDay(P2_SEGMENTS, i);
    const s = SUBJECTS[key];
    const extra = key === 'economy' ? ' Include Union Budget 2027-28 and the Economic Survey.' : '';
    return { phase: 2, phaseName: 'Second pass', title: 'Second pass: ' + s.name, subject: key, blocks: [
      block('ca', 'ca', 'News', 25, 'Newspaper, plus one month of a CA compilation (from Jan 2025 on).'), quiz,
      block('static', 'study', 'Second pass: ' + s.name, 80, topics.join('; ') + '. Faster than the first pass; finish with past questions.' + extra, { key, topics }),
    ], n: 20, focus: key };
  }
  if (d < PRELIMS && daysBetween(d, PRELIMS) <= 3) {
    return { phase: 3, phaseName: 'Final days', title: 'Light revision. Sleep on time.', blocks: [
      quiz, block('review', 'review', 'Cards + mistakes', 60, 'Your short notes and mistakes only. No mocks now.'),
    ], n: 20 };
  }
  if (d < PRELIMS) {
    if (dow === 2 || dow === 6) {
      return { phase: 3, phaseName: 'Mocks', title: 'Full GS Paper I mock', blocks: [
        block('mock', 'mock', 'GS Paper I mock (offline)', 120, '100 questions, 2 hours. Log your score, then list every wrong answer.'),
      ], n: 0 };
    }
    if (dow === 5) {
      return { phase: 3, phaseName: 'Mocks', title: 'CSAT paper', blocks: [
        block('mock', 'mock', 'CSAT paper (offline)', 120, '80 questions, 2 hours. Log your score.'),
      ], n: 0 };
    }
    return { phase: 3, phaseName: 'Mocks', title: 'Revise from your notes and mistakes', blocks: [
      news, quiz, block('review', 'review', 'Cards + mistakes', 80, 'Only your own notes, due CA cards and the mistakes round. No new books.'),
    ], n: 20 };
  }
  if (d === PRELIMS) {
    return { phase: 3, phaseName: 'Prelims', title: 'Prelims today', blocks: [
      block('exam', 'study', 'Exam', 0, 'GS Paper I in the morning, CSAT after lunch. Check the admit card for timings. No new study.'),
    ], n: 0 };
  }
  if (d < MAINS) {
    const studyDay = daysBetween(P4, d) - Math.floor(daysBetween(P4, d) / 7);
    const soc = OT[Math.min(OT.length - 1, Math.floor(studyDay * OT.length / 74))];
    if (dow === 6) {
      return { phase: 4, phaseName: 'Mains + optional', title: 'Essay + ' + opt.name, warn: true, blocks: [
        block('essay', 'study', 'Essay', 60, 'One essay, 3 hours if you can spare it; else outline two.'),
        block('soc', 'study', opt.name, 60, soc, { key: 'optional', topics: [soc] }),
      ], n: 0 };
    }
    return { phase: 4, phaseName: 'Mains + optional', title: opt.name + ': ' + soc, warn: true, blocks: [
      block('answer', 'study', 'Answer writing', 40, GS_PAPERS[dow] + '. Two answers, timed.'),
      block('soc', 'study', opt.name, 50, soc, { key: 'optional', topics: [soc] }),
      block('ca', 'ca', 'Current affairs', 30, 'Newspaper. Add 3 CA cards.'),
    ], n: 0 };
  }
  return { phase: 5, phaseName: 'Mains', title: 'Mains is on', blocks: [], n: 0 };
}

// Syllabus tracker: every topic the plan covers, by subject, plus the player's optional.
const SYLLABUS_ORDER = ['polity', 'economy', 'geography', 'environment', 'ancient', 'modern', 'culture', 'scitech', 'ir', 'ca'];
export function syllabus(optional = 'sociology') {
  const opt = OPTIONALS[optional] || OPTIONALS.sociology;
  return [
    ...SYLLABUS_ORDER.map(k => ({ key: k, name: SUBJECTS[k].name, topics: SUBJECTS[k].topics.filter(t => !t.startsWith('Revision')) })),
    { key: 'optional', name: opt.name + ' (optional)', topics: opt.topics },
  ];
}
export const topicKey = (key, topic) => key + '|' + topic;
