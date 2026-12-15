# Meshit — Israeli Boating License Exam Practice

A lightweight, dependency-free web app for practicing the Israeli boating license theory exams (**משיט / Meshit**). The app is in Hebrew (RTL) and English (LTR). It covers the official question bank — about 1,400 questions, including the sign and day-shape images that go with them.

**Live demo: https://allimist.github.io/meshit/**

## Features

- **License selection**: Meshit 11 (personal watercraft), 12 and 13 (motorboats), 20 (passenger vessel for hire) and 30 (coastal skipper). Each license is mapped to its theory exams.
- **Exam and topic picker**: choose an exam, then a topic, with question counts shown for each.
- **Instant feedback**: correct and incorrect answers are highlighted right away, and *disqualifying* answers are flagged.
- **Sign images**: questions that refer to a picture ("תמונה N") show the matching image from `assets/signs/`. Answers that refer to pictures show only the images and their numbers.
- **Vessel-position diagram**: questions that name vessels by letter (A–P, from the "circle of situations") show a small diagram with only those vessels, in their positions and headings.
- **Hebrew / English**: switch language from the header button or Settings. The whole interface and all 1,399 bank questions are translated (`data/questions.en.json`, loaded only when English is chosen); Hebrew stays the source text for image and vessel detection.
- **Extra practice** (not tied to exams), each with one correct answer and three distractors taken from the other items:
  - **International code flags**: 20 flags, with a link to a flag table for checking yourself.
  - **Identifying lights**: 74 light pictures. Meanings not confirmed by the question bank are marked "not verified".
  - **Sound signals**: 17 questions, with and without fog.
- **Progress tracking**: attempts and correct/incorrect counts for each question are saved in `localStorage`.
- **Settings**:
  - Language (Hebrew / English)
  - Switch license
  - Light/dark theme
  - Auto-advance after a correct answer
  - Shuffle question order
  - Shuffle answer order

## Tech Stack

- Plain HTML, CSS and vanilla JavaScript, with no framework and no build step
- Question data in a static JSON file (`data/questions.json`)
- English UI strings and practice translations in `i18n.js`
- Python helper script to regenerate the data from the official `.xls` question bank

## Getting Started

The app loads `data/questions.json` with `fetch`, so you need to serve it over HTTP. Opening `index.html` directly from disk won't work.

```bash
git clone https://github.com/allimist/meshit.git
cd meshit
python3 -m http.server 8000
```

Then open <http://localhost:8000> in your browser.

## Regenerating the Question Data

If you have an updated copy of the question bank (`meshit.xls`), rebuild the JSON:

```bash
pip install xlrd
python3 tools/convert_xls_to_json.py
```

This writes `data/questions.json`.

## Project Structure

```
.
├── index.html                  # App shell
├── app.js                      # Quiz logic, practices, diagrams, settings, progress
├── i18n.js                     # UI strings and English translations
├── style.css                   # Styles (light/dark themes, RTL/LTR)
├── favicon.svg                 # Sailboat icon
├── data/questions.json         # Question bank in Hebrew (generated)
├── data/questions.en.json      # English translation of the bank
├── assets/signs/               # Sign / day-shape images referenced by questions
├── tools/convert_xls_to_json.py# XLS → JSON converter
├── meshit.xls                  # Source question bank
├── circle_of_situations.pdf    # Reference material
└── lights_detection.pdf        # Reference material
```

## Notes

Licenses 21, 40, 50 and 60 appear in the license list but are marked unavailable, because the source dataset has no separate theory-exam tag for them.

## Disclaimer

This is an unofficial study tool and is not affiliated with the Israeli Shipping and Ports Authority. Always check with official sources before your exam.
