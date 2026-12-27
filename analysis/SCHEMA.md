# UPSC question bank: file format (questions.json)

Owner: the "Analyse UPSC past papers and build a question bank" task. The study game reads this file; it should not edit it.
Last built: 2026-12-13. 124 questions (109 static, 15 current affairs).

## Top level
| field | type | meaning |
|---|---|---|
| schema_version | int | 1. Bumped only if a field is renamed or removed. New optional fields can appear without a bump. |
| generated_on | date | Build date (YYYY-MM-DD). |
| exam | string | "UPSC CSE Prelims GS Paper I". |
| target_exam_date | date | 2027-05-23. |
| count | int | Number of questions. |
| questions | array | The questions, described below. |

## Question object
| field | type | meaning |
|---|---|---|
| id | string | Stable id, e.g. `POL-S-004` (subject code, S = static or C = current, running number). Ids never change or get reused, so streaks and history can key on them. |
| subject | string | One of: Polity, Economy, Geography, Environment, History, Art & Culture, Science & Tech, International Relations, Schemes & Govt bodies, Misc & Security. |
| topic | string | Short topic name, e.g. "Pardoning power". |
| cluster | string | Topic cluster that matches `cluster` in `pyq_cluster_summary.csv`, so the game can weight practice by how often a cluster appears in recent papers. |
| type | "static" or "current" | Static = book knowledge. Current = depends on news; has `event_date` and `verified_on`. |
| difficulty | int 1-5 | 1 easy to 5 very hard. |
| rating | int | Elo-style starting rating for the question: 1000, 1200, 1400, 1600, 1800 for difficulty 1-5. The game may update it from answers. |
| format | string | "single" (plain MCQ), "statements" (numbered statements, choose the right combination), "pairs" (how many pairs are matched). Keep option order fixed for "statements" and "pairs", since UPSC options follow a set pattern. "single" options can be shuffled. |
| question | string | Question text. Lines are separated by `\n`; render them as line breaks. |
| options | array of 4 strings | Choices in stored order. |
| answer | int 0-3 | Index of the correct option in `options` (stored order). |
| explanation | string | One to three sentences shown after answering. |
| source | object | `{name, url, date}`. Static questions cite the article, Act or standard book (url and date null). Current questions carry the dated primary or news source. |
| event_date | date or "YYYY-MM" | Current only. When the event happened. |
| verified_on | date | Current only. When the fact was checked against the source. |

## Suggested use in the game
- Daily set: about 20 questions, drawn by cluster weight from `pyq_cluster_summary.csv` (total_4yr) and biased toward clusters where the player's accuracy is low.
- Elo: player starts at 1200. Expected score E = 1 / (1 + 10^((q_rating - p_rating)/400)); update player by K x (result - E) with K = 32 early, 16 later.
- Current-affairs questions older than about 18 months before the exam matter less; the game can down-weight by event_date.

## Companion data files (same folder)
- `pyq_topic_map_2023_2026.csv`: every Prelims GS-I question from 2023-2026, tagged by subject, cluster, topic and static/current. 400 rows.
- `pyq_cluster_summary.csv`: counts per cluster per year with a trend label.
- `subject_counts_2015_2026.csv`: subject-wise counts per year from two coaching analyses (fortuneias.com, legacyias.com). Their category definitions differ, so compare within one source.
