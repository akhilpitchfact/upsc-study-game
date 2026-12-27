#!/usr/bin/env bash
# Copies the question bank from ../data/questions.json into this app and checks it loads.
set -euo pipefail
cd "$(dirname "$0")"
SRC="../data/questions.json"
[ -f "$SRC" ] || { echo "No $SRC yet. The app keeps using data/sample-questions.json."; exit 0; }
cp "$SRC" data/questions.json
node build-analysis.mjs
node --input-type=module -e "
import fs from 'node:fs';
import { normalize } from './js/questions.js';
const j = JSON.parse(fs.readFileSync('data/questions.json', 'utf8'));
const arr = Array.isArray(j) ? j : (j.questions || []);
const ok = arr.map(normalize).filter(Boolean);
console.log('Loaded ' + ok.length + ' of ' + arr.length + ' questions.');
if (ok.length < arr.length) console.log('Skipped ' + (arr.length - ok.length) + ': missing question, options or a valid answer.');
"
