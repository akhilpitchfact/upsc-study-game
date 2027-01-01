# UPSC 2027 study game — project brief

Read this first when continuing work in a Claude Project or Claude Code.

## What it is
A single-player daily study game for UPSC CSE 2027 (Prelims 23 May 2027, Mains from 20 Aug 2027).
Player: Akhil (optional: Sociology). Live at
https://akhilpitchfact.github.io/upsc-study-game/ (GitHub Pages, repo akhilpitchfact/upsc-study-game, branch main, root).

## Stack
- Static site, no build step, vanilla ES modules. Must stay fast on low-end Android and light on data.
- Sync: Google Sheet + Apps Script web app (`backend/Code.gs`), passcode in Script Properties and on each phone only.
  Whole state is one JSON doc chunked in sheet `data`, column A. `rev` lets polls return `{unchanged:true}`.
- PIB: `Code.gs` action `pib` fetches the PIB RSS (`RssMain.aspx?ModId=6&Lang=1&Regid=3`) with UrlFetchApp, at most every 3 hours, into sheet `pib`; the client caches it per day (`upsc-game-v1:pib`).
- PWA: `manifest.webmanifest`, `sw.js` (bump `VERSION` on every release), icons in `icons/`.
- Firebase code still exists in `js/store.js` as an unused option.

## Files
| File | Role |
|---|---|
| `js/app.js` | All screens (Today, Play, Learn, Syllabus, Revise, Stats), events, streaks, current-affairs round, PIB card, syllabus tracker, mock chart, install prompt |
| `js/plan.js` | Day-by-day plan: base revision Dec 14–Apr 11 (from Jan 1 it follows Akhil's own dates in `OWN_SCHEDULE`: Polity Jan 1–24, History Jan 25–Feb 14, Geography Feb 15–28, Economy Mar 1–21, Environment Mar 22–28, IR Mar 29–Apr 4 as a fill-in, S&T Apr 5–11), mocks Apr 12–May 22, Mains + optional after |
| `js/elo.js` | Rating: start 1200, question rating from difficulty 1–5 (or its own `rating`), K 40/24/16 |
| `js/questions.js` | Loads `data/questions.json`, normalises fields, picks rounds weighted by rating gap, today's subject, cluster frequency and the player's weak clusters |
| `js/store.js` | `local`, `sheet`, `firebase` stores with one interface |
| `styles.css` | Design tokens: 8 px grid (`--s1`…`--s12`), type scale major third (`--t-xs`…`--t-display`), glass layers, ambient light |
| `data/lessons/*.json` | 93 plain-language lessons, one per plan topic (Prelims subjects + Sociology optional): idea, explanation, everyday example, facts, traps, hook, quick check. Keyed by the exact topic names in `js/plan.js` |
| `data/syllabus.json` | Official UPSC syllabus lines: Prelims GS I, CSAT, Essay, Mains GS I-IV, Sociology and History optionals, with links to lesson subjects |
| `data/questions.json` | 124-question bank; format in `analysis/SCHEMA.md` |
| `data/pyq-polity.json` | 178 real Polity Prelims questions, 2013-2026. Answers match UPSC's own Series A keys for every year (2026 is UPSC's provisional key); 2 dropped ones have `answer: null, dropped: true`. `explanation` is written by Claude, not UPSC. `syllabus` matches the topic names in `js/plan.js`, plus 'State government', which the plan lacks; the file is in that order. Shown only in Play → PYQs and the Syllabus tab, never mixed into rated rounds. |
| `data/pyq-<key>.json` | The other 1,222 questions of GS Paper I, 2013-2026, same format, one file per `js/plan.js` subject key (modern, ancient, culture, geography, economy, environment, scitech, ir), fetched only when opened. All answers match UPSC's Series A keys; 7 dropped. No explanations yet. Topics the plan lacks come last in each file ('Capital markets and investment', 'Governance and administration'...). Counts without the dropped ones live in `PYQS` in `js/app.js` |
| `data/analysis.json` | Built by `node build-analysis.mjs` from `analysis/*.csv`; feeds the Exam tab and quiz weighting |
| `analysis/` | Prelims analysis and plan (Word + Markdown), 2023–26 topic map, cluster and subject counts |
| `config.js` | Live config: `mode: 'sheet'`, `sheetUrl` |

## Design rules
- One number matters on Today: the player's rating, full-bleed hero. Everything else floats below on glass.
- Spacing only from the 8 px tokens; type only from the scale tokens. Dark first, light via `prefers-color-scheme`.
- Respect `prefers-reduced-motion`. Keep `backdrop-filter` fallbacks.
- UI copy: dry, direct, short.

## Conventions
- Never put the passcode or any secret in the repo. The Sheet URL is fine (passcode guards it).
- `?demo` in the URL runs device-only mode for testing.
- Changing `backend/Code.gs` needs a new Apps Script deployment version (Deploy → Manage deployments → Edit → New version).
- After changing app files, bump `VERSION` in `sw.js` so installed phones update.

## Open items
- Add the weekly current-affairs questions to `data/questions.json` (keep the schema), then `node build-analysis.mjs` if the CSVs changed.
- PIB: pib.gov.in returns 403 to Apps Script, so `refreshPib` falls back to Google News' RSS of pib.gov.in (English, confirmed Dec 29). The Apps Script still needs Deploy → Manage deployments → pencil → New version → Deploy once.
- Player data added Jan 2027: `pyq` (PYQ id → option index last picked), `pyqLater` (the Right away / Later switch) and `pyqHeld` (picks made in Later mode, not marked until checked, one syllabus topic at a time). PYQs don't change the rating, streak or mistakes list.
- Player data added Dec 2026: `syllabus` (`subjectKey|topic` → date), `days[d].mockKind` (`gs`/`csat`).
- History optional lessons are not written yet; the Learn tab shows its syllabus only.
- Syllabus tab (Jan 2027): the topic tracker moved here from Stats and UPSC's official lines from Learn; each topic links to its lesson and PYQs.
- Learn tab replaced the Exam tab; `#exam` still opens the exam trends inside Learn. Official-syllabus ticks are stored in `player.syllabus` as `off:<paperId>:<lineIndex>`.
- Ideas not built: offline answer queue, push reminders; lesson checks after 3/7/21 days, ~300 harder questions rated to 2000 (bank repeats past ~1600), Sunday weak-topic review, offline lessons.

## Handoff (Jan 1, 2027)
- Colours are navy and teal (`styles.css` tokens); icons are `icons/navy-*.png`.
- `js/plan.js` follows Akhil's subject dates from Jan 1 (`OWN_SCHEDULE`); mocks from Apr 12. `own-dates` is merged.
- Single-player since Jan 1, 2027: Abhini, the daily duel and the shared board were removed from the app (config key is now `player`, not `players`).
- Abhini's record (`players.abhini`), the old `todos` and past `days[d].duel` entries stay in the Google Sheet `data` tab at Akhil's request. The app never writes them, and `Code.gs` must keep passing them through. Don't delete them without asking.
- CA cards she added stay in the deck. A phone last used as Abhini (`upsc-game-v1:me`) is stopped by `checkPhone()` so it can't play on Akhil's record.
