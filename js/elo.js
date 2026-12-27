// Chess-style rating. Each question has a rating; you "play" it.
export const START_RATING = 1200;

// difficulty 1..5 -> 900..1700, unless the question carries its own rating.
export function qRating(q) {
  if (typeof q.rating === 'number') return q.rating;
  const d = Math.min(5, Math.max(1, Number(q.difficulty) || 3));
  return 700 + d * 200;
}

export function expected(player, question) {
  return 1 / (1 + Math.pow(10, (question - player) / 400));
}

// Fast movement at first, then it settles, like a provisional chess rating.
export function kFactor(games) {
  return games < 30 ? 40 : games < 150 ? 24 : 16;
}

export function delta(player, question, correct, games) {
  return Math.round(kFactor(games) * ((correct ? 1 : 0) - expected(player, question)));
}

const TITLES = [
  [2000, 'Grandmaster'], [1800, 'International Master'], [1600, 'Master'],
  [1400, 'Candidate Master'], [1200, 'Club player'], [1000, 'Beginner'], [0, 'Novice'],
];
export function title(r) {
  return TITLES.find(([min]) => r >= min)[1];
}
