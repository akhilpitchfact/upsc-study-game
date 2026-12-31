# UPSC 2027 — setup

Static site. No build step. Three ways to run it:

- **Local (default):** works as soon as you open it. Data stays in that browser. Fine for trying it out.
- **Google Sheet:** you and Abhini each use your own phone; ratings, streaks, the board and CA cards sync through a Sheet in your Google account, within a minute.
- **Firebase (appendix):** same, with Google sign-in and live updates.

## 1. Try it locally (2 minutes)

```bash
cd upsc/app
python3 -m http.server 8080
# open http://localhost:8080
```

Opening `index.html` directly from the file system won't work (browsers block module imports from `file://`).

## 2. Share between two phones: Google Sheet (5 minutes)

Free, runs on your Google account, a few KB per sync. Each phone checks for the other's changes every minute and whenever the app is reopened.

1. Open https://sheets.new and name the sheet **UPSC game data**.
2. **Extensions → Apps Script.** Delete what's there, paste all of `backend/Code.gs`, and Save.
3. **Project Settings (gear) → Script properties → Add script property:** name `PASSCODE`, value any phrase you and Abhini will both type once. Save.
4. **Deploy → New deployment →** type **Web app**. Execute as **Me**, Who has access **Anyone**. Deploy, then allow access when Google asks (Advanced → Go to project, since it's your own script).
5. Copy the **Web app URL** (ends in `/exec`).
6. Create `config.js` from `config.example.js` with `mode: 'sheet'` and `sheetUrl: '<that URL>'`, and push it (or send the URL to Claude to do it).
7. Each of you opens the game, types the passcode once and picks your name under **Playing as**.

"Anyone" means anyone with the URL can reach the script, but every request needs the passcode. The passcode is never in the repo; it lives only in the script's properties and on your two phones. To change it, edit the script property; both phones will ask again.

If you change `Code.gs` later: **Deploy → Manage deployments → Edit → Version: New version**, so the URL stays the same.

### 2b. Turn on PIB headlines (2 minutes, once)

The Sheet script reads PIB's press-release feed from pib.gov.in and keeps three weeks of headlines on a sheet called `pib`. It refreshes at most every 3 hours, whenever one of you opens the Revise tab.

1. Open the Sheet → **Extensions → Apps Script.** Select all, paste the new `backend/Code.gs`, Save.
2. In the function menu next to **Run**, pick **refreshPib** and press **Run**. Google asks again for access because the script now reads an outside site: Review permissions → your account → Advanced → Go to project → Allow. The log at the bottom shows how many headlines it read.
3. **Deploy → Manage deployments → pencil (Edit) → Version: New version → Deploy.** The URL stays the same.

## 3. Deploy to GitHub Pages (current)

Repo: `akhilpitchfact/upsc-study-game`. It was created private.

1. Repo **Settings → General → Danger Zone → Change visibility → Public**. GitHub Pages on a private repo needs a paid plan; skip this if the account has one. Nothing in the app is secret.
2. Repo **Settings → Pages**: Source **Deploy from a branch**, branch **main**, folder **/ (root)**, Save.
3. Live in a minute or two at `https://akhilpitchfact.github.io/upsc-study-game/`.

With the Google Sheet, nothing else is needed on the hosting side.

## 3a. Deploy to Firebase Hosting (alternative)

Same Firebase project as the shared board, as a new Hosting site so your other sites stay untouched. Free.

```bash
npm install -g firebase-tools
firebase login
cd upsc/app
firebase hosting:sites:create upsc-2027 --project YOUR_PROJECT_ID
firebase target:apply hosting upsc upsc-2027 --project YOUR_PROJECT_ID
firebase deploy --only hosting:upsc,firestore:rules --project YOUR_PROJECT_ID
```

Live at `https://upsc-2027.web.app` (pick another id if that one is taken). Add that domain to Authentication > Authorized domains (step 2.2) and to the key's referrers (step 2.7).

## 3b. Deploy to Netlify

Either:

- **Drag and drop:** app.netlify.com → Add new site → Deploy manually → drop the `app` folder.
- **CLI:**
  ```bash
  cd upsc/app
  npx netlify-cli deploy --dir . --prod
  ```

Then add the Netlify domain to Firebase authorized domains (step 2.2) and the key's referrers (step 2.7).

Vercel works the same way: `npx vercel --prod` from `upsc/app` (choose "Other", no build command, output `.`).

## 4. Question bank

The app loads `data/questions.json` if it exists, otherwise `data/sample-questions.json` (39 sample questions). `data/questions.json` now holds the 124-question bank.
When the past-paper analysis writes `upsc/data/questions.json`, run:

```bash
bash sync-questions.sh
```

Then redeploy. Accepted shape per question (extra fields are ignored):

```json
{ "id": "pyq-2023-gs1-14", "subject": "Polity", "topic": "Parliament",
  "type": "static | dynamic", "year": 2023, "source": "UPSC CSE Prelims 2023 GS1",
  "difficulty": 1-5, "question": "...", "options": ["...", "...", "...", "..."],
  "answer": 0, "explanation": "..." }
```

`answer` can be a 0-based index, a letter (`"b"`), or the exact option text. `options` can be an array of strings or of `{ "text": ... }`. A question with its own `rating` (e.g. 1350) uses that instead of `difficulty`.

## Past-paper analysis

`analysis/` holds the Prelims analysis and plan (Word and Markdown), the 2023-2026 question-by-question topic map, cluster counts, 2015-2026 subject counts and the question bank's format (SCHEMA.md). `node build-analysis.mjs` turns the CSVs into `data/analysis.json`, which feeds the Exam tab and the quiz weighting. The daily plan in `js/plan.js` follows the plan in the analysis.

## How the game works

- **Rating:** starts at 1200. Each question has a rating (difficulty 1–5 → 900–1700). Elo formula: beat a harder question, gain more; miss an easy one, lose more. Moves fast for the first 30 answers, then settles.
- **Titles:** Novice < 1000 < Beginner < 1200 < Club player < 1400 < Candidate Master < 1600 < Master < 1800 < International Master < 2000 < Grandmaster.
- **Streak:** a day counts when you finish the rated round, or every block on days without one. A 7-day streak earns a freeze (max 2); a freeze covers one missed day.
- **CA cards:** either of you adds a prompt/answer; both get it. Each person reviews on their own schedule: 1, 3, 7, 21, 60 days. A miss resets to day 1.
- **Board:** shared to-dos, assign to either or both, optional due date.
- **Optional:** per person (Akhil sociology, Abhini history), set in config.js or the Stats tab. Post-Prelims optional blocks follow it.
- **Plan:** from the analysis. Daily: news 25 min, game quiz 15 (20 questions), subject 80. Base revision Dec 14 – Apr 11, following Akhil's subject dates from Jan 1 (Polity Jan 1–24, History Jan 25–Feb 14, Geography Feb 15–28, Economy Mar 1–21, Environment Mar 22–28, IR Mar 29–Apr 4, S&T Apr 5–11); mocks Apr 12 – May 22 (GS Wed and Sun, CSAT Sat); Sundays before that are 100-question tests. The optional waits until after Prelims, then Mains + optional to Aug 19.
- **Current affairs round:** 10 questions from the bank's current-affairs set, newest event first, unseen ones before repeats. New questions arrive weekly.
- **Daily duel:** the same 10 questions for both of you, picked from the date. One go a day; leaving early counts as it stands. You can't see the other's score until you've played. Higher score wins; a tie goes to the faster finish. Rated like any round, but it doesn't tick the quiz block.
- **PIB:** today's PIB headlines in the Revise tab, with a Card button that starts a CA card from the headline. The News block links there.
- **Syllabus:** every Prelims topic in the plan, plus your optional, in Stats. Marking a study block Done ticks its topics; tap a subject to tick by hand. Shows both players' Prelims coverage.
- **Mocks:** logged scores on a chart against the 2025 general cutoff (92.66 for GS Paper I) and the CSAT qualifying mark (66.67). Past cutoffs: 2020 92.51, 2021 87.54, 2022 88.22, 2023 75.41, 2024 87.98.
- **Learn:** a lesson for every topic in the plan (Prelims subjects and Sociology), each with the idea in one line, a plain explanation, an everyday example, must-know facts, UPSC traps and a quick check. Today's study block has a Lesson button. Marking a lesson learned ticks the syllabus tracker. The Syllabus view lists UPSC's official syllabus lines for Prelims, Mains and your optional, each tickable. Exam trends (the past-paper analysis) moved here too.
- **Quiz weighting:** questions near your rating, from today's subject, from clusters that appear most in 2023-2026 papers, and from clusters you get wrong.

## Files

```
index.html, styles.css
js/app.js        UI
js/plan.js       daily plan and syllabus rotation
js/elo.js        rating maths
js/questions.js  bank loader and round picker
js/store.js      localStorage / Firestore
config.example.js  copy to config.js
firestore.rules
netlify.toml, vercel.json
data/sample-questions.json
sync-questions.sh
```

## Appendix: Firebase instead of the Sheet (live updates, more setup)

Use your existing Firebase project. Don't create a new one.

1. **Firebase console → Build → Authentication → Sign-in method:** enable **Google**.
2. **Authentication → Settings → Authorized domains:** add your Netlify domain (e.g. `upsc-ak.netlify.app`) once you have it. `localhost` is there by default.
3. **Build → Firestore Database:** create it if the project doesn't have one (production mode, region `asia-south1`).
4. **Firestore → Rules:** paste `firestore.rules`, edit the two email lines, Publish.
   The rules allow only your two verified Google accounts, and each of you can write only your own rating doc.
5. **Project settings → General → Your apps → Add app → Web.** Copy `apiKey`, `authDomain`, `projectId`, `appId`.
6. Copy `config.example.js` to `config.js` and fill it in:

```js
export default {
  mode: 'firebase',
  timezone: 'Asia/Kolkata',
  householdId: 'home',
  players: [
    { id: 'akhil', name: 'Akhil', email: 'YOUR_GOOGLE_EMAIL', optional: 'sociology' },
    { id: 'abhini', name: 'Abhini', email: 'ABHINI_GOOGLE_EMAIL', optional: 'history' },
  ],
  firebase: { apiKey: '...', authDomain: '...', projectId: '...', appId: '...' },
};
```

The player `id`s must match the ones in `firestore.rules`.

7. **Lock the API key** (Google Cloud console → APIs & Services → Credentials → the "Browser key"):
   Application restriction = HTTP referrers: `https://YOUR-SITE.netlify.app/*`, `http://localhost:8080/*`.
   API restriction = Identity Toolkit API, Cloud Firestore API, Token Service API.

About "no hardcoded keys": the Firebase web config is a public identifier, not a secret. Every Firebase web app ships it to the browser. Protection comes from the rules (step 4) and the referrer lock (step 7). Nothing in this app needs a real secret, so there's no Cloud Function or Secret Manager entry.

Cost: two people, ~50 reads/writes a day each. Well inside the free Spark quota.

