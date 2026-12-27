// Daily plan from Dec 14, 2026 to Mains (Aug 20, 2027). Pure functions, no state.
// Dates are 'YYYY-MM-DD' strings in IST.

export const PRELIMS = '2027-05-23';
export const MAINS = '2027-08-20';
const START = '2026-12-14';       // Monday. Phase 1 starts.
const P2 = '2027-03-15';          // Monday. Prelims revision + mocks.
const P3 = '2027-05-17';          // Final week.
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

const P1_WEEKS = ['polity', 'polity', 'economy', 'economy', 'geography', 'geography', 'environment', 'environment',
  'modern', 'ancient', 'culture', 'scitech', 'ir'];
const P2_WEEKS = [['polity'], ['economy'], ['modern', 'ancient', 'culture'], ['geography'], ['environment', 'scitech'],
  ['ca'], ['polity', 'economy'], ['modern', 'geography'], ['environment', 'scitech', 'ir']];
const GS_PAPERS = ['GS1: history, society, geography', 'GS2: polity, governance, IR', 'GS3: economy, environment, S&T, security',
  'GS4: ethics case study', 'GS2: polity, governance, IR', 'GS3: economy, environment, S&T, security'];

const block = (id, kind, label, minutes, detail = '') => ({ id, kind, label, minutes, detail });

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
  if (d < P2) {
    const w = Math.floor(daysBetween(START, d) / 7);
    if (dow === 6) {
      return { phase: 1, phaseName: 'Foundation', title: opt.name + ' + weekly review', subject: null, blocks: [
        block('soc', 'study', opt.name, 90, OT[Math.min(w, OT.length - 1)] + '. Source: ' + opt.source + '.'),
        block('quiz', 'quiz', 'Weekly review round', 30, "20 questions, weighted to this week's subject."),
      ], n: 20, focus: P1_WEEKS[w] };
    }
    const key = P1_WEEKS[w];
    const s = SUBJECTS[key];
    const firstWeek = P1_WEEKS.indexOf(key);
    const topic = s.topics[Math.min((w - firstWeek) * 6 + dow, s.topics.length - 1)];
    return { phase: 1, phaseName: 'Foundation', title: s.name + ': ' + topic, subject: key, blocks: [
      block('quiz', 'quiz', 'Rated round', 20, '15 questions.'),
      block('static', 'study', s.name, 50, topic + '. Source: ' + s.source + '.'),
      block('ca', 'ca', 'Current affairs', 30, 'Newspaper. Add 3 CA cards, each linked to a static topic.'),
      block('review', 'review', 'Cards + mistakes', 20, 'Due CA cards, then your mistakes.'),
    ], n: 15, focus: key };
  }
  if (d < P3) {
    const w = Math.floor(daysBetween(P2, d) / 7);
    if (dow === 6) {
      return { phase: 2, phaseName: 'Revision + mocks', title: 'Full mock', blocks: [
        block('mock', 'mock', 'Full GS mock (offline)', 120, '100 questions, 2 hours, OMR sheet. Log your score.'),
      ], n: 0 };
    }
    const keys = P2_WEEKS[Math.min(w, P2_WEEKS.length - 1)];
    const all = keys.flatMap(k => SUBJECTS[k].topics.filter(t => !t.startsWith('Revision')));
    const per = Math.ceil(all.length / 6);
    const today = all.slice(dow * per, dow * per + per);
    const names = keys.map(k => SUBJECTS[k].name).join(', ');
    return { phase: 2, phaseName: 'Revision + mocks', title: 'Second reading: ' + names, subject: keys[0], blocks: [
      block('quiz', 'quiz', 'Rated round', 30, '20 questions.'),
      block('static', 'study', 'Revision: ' + names, 45, (today.join('; ') || 'Catch-up') + '. Then 1 PYQ set.'),
      block('ca', 'ca', 'Current affairs', 25, 'Newspaper + monthly compilation.'),
      block('review', 'review', 'Cards + mistakes', 20, 'Due CA cards, then your mistakes.'),
    ], n: 20, focus: keys[0] };
  }
  if (d < PRELIMS) {
    return { phase: 3, phaseName: 'Final week', title: 'Light revision. Sleep on time.', blocks: [
      block('quiz', 'quiz', 'Rated round', 20, '15 questions.'),
      block('mock', 'mock', 'Half mock (offline)', 60, '50 questions in 60 minutes. Log your score.'),
      block('review', 'review', 'Revision', 40, 'Due CA cards, mistakes, your own short notes.'),
    ], n: 15 };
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
        block('soc', 'study', opt.name, 60, soc),
      ], n: 0 };
    }
    return { phase: 4, phaseName: 'Mains + optional', title: opt.name + ': ' + soc, warn: true, blocks: [
      block('answer', 'study', 'Answer writing', 40, GS_PAPERS[dow] + '. Two answers, timed.'),
      block('soc', 'study', opt.name, 50, soc),
      block('ca', 'ca', 'Current affairs', 30, 'Newspaper. Add 3 CA cards.'),
    ], n: 0 };
  }
  return { phase: 5, phaseName: 'Mains', title: 'Mains is on', blocks: [], n: 0 };
}

