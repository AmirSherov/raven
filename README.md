# Raven SAT

A digital SAT practice platform built with React and webpack, ready to deploy on Vercel. It uses a black and gold theme in the Apple design style.

## Features

- **Dashboard**: goal score ring, days until the test, study streak with an activity heatmap, questions completed, a score-progress line chart with a goal line, focus areas, and the student photos.
- **Practice tests**: Bluebook-style runner with Hard → Easy ordering or a single difficulty, a source filter (Top Tier / DSAT / Bluebook / mixed), US or Asian test forms, a timer, mark for review, choice elimination, and a question navigator.
- **In progress**: use Save & Exit at any point and resume later with your answers, flags, and remaining time kept.
- **Mistakes flow**: shows only your mistakes, with the correct answer hidden. You get a second chance to answer, then a check step, then explanations.
- **Strengths & weaknesses**: radar charts per section, accuracy bars for every skill, and one-click drills for weak skills.
- **Question bank**: 26 official SAT skills across 8 domains, with 120 questions per skill (3,120 total). Filter by section, domain, skill, difficulty, form, source, and status.
- **AI tutor (Gemini)**: paste, drop, or attach a screenshot of a question and get a step-by-step explanation.

## Run locally

```powershell
npm install
copy .env.example .env.local   # then put your Gemini key in .env.local
npm run dev                    # http://localhost:5173
```

## Deploy to Vercel

1. Push this folder to a Git repository and import it in Vercel. Alternatively, run `npx vercel` from this folder.
2. Vercel reads `vercel.json`: the build command is `npm run build`, the output directory is `dist`, and `api/tutor.js` becomes a serverless function.
3. Under **Project → Settings → Environment Variables**, add `GEMINI_API_KEY`. You can also set `GEMINI_MODEL`, which defaults to `gemini-2.5-flash`.

## Adding your own questions

The built-in questions are original and generated from templates. They are written in the style of each source, not copied from it. To add questions you have permission to use, for example from Top Tier or DSAT.uz, add them to `src/data/imported.js`. The expected shape is documented in that file. Imported questions appear under the **Imported** source.

Progress is stored in the browser's localStorage.
