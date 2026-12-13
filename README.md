# Raven SAT

A digital SAT practice platform built with React and webpack, ready to deploy on Vercel. It uses a black and gold theme in the Apple design style.

## Features

- **Dashboard**: goal score ring, days until the test, study streak with an activity heatmap, questions completed, a score-progress line chart with a goal line, focus areas, and the student photos.
- **Practice tests**: Bluebook-style runner with Hard → Easy ordering or a single difficulty, a source filter (Top Tier / DSAT / Bluebook / mixed), US or Asian test forms, a timer, mark for review, choice elimination, and a question navigator.
- **In progress**: use Save & Exit at any point and resume later with your answers, flags, and remaining time kept.
- **Mistakes flow**: shows only your mistakes, with the correct answer hidden. You get a second chance to answer, then a check step, then explanations.
- **Strengths & weaknesses**: radar charts per section, accuracy bars for every skill, and one-click drills for weak skills.
- **Question bank**: 26 official SAT skills across 8 domains, with 120 questions per skill (3,120 total). Filter by section, domain, skill, difficulty, form, source, and status.
- **AI tutor**: paste, drop, or attach a screenshot of a question. Modes: *Explain step by step*, *Hints only*, *Check my answer*, *Similar practice*. Runs on free models from Gemini, Groq, OpenRouter or NVIDIA NIM, and falls back to another provider if one fails.
- **Light / dark theme** switch in the sidebar (it follows the system theme until you choose one), with a layout for phones and tablets: an icon rail, a bottom tab bar, and a More sheet.
- **English / Russian** language switch in the sidebar, the phone top bar, and Settings. SAT questions stay in English, as on the real test.

## Run locally

```powershell
npm install
copy .env.example .env.local   # then add at least one free AI key
npm run dev                    # http://localhost:5173
```

## Deploy to Vercel

1. Push this folder to a Git repository and import it in Vercel. Alternatively, run `npx vercel` from this folder.
2. Vercel reads `vercel.json`: the build command is `npm run build`, the output directory is `dist`, and `api/tutor.js` becomes a serverless function.
3. Under **Project → Settings → Environment Variables**, add at least one of the free AI keys below, then redeploy.

## Free AI models for the tutor

| Provider | Env var | Default model | Get a free key |
|---|---|---|---|
| Google Gemini | `GEMINI_API_KEY` | `gemini-flash-latest` | https://aistudio.google.com/apikey |
| Groq | `GROQ_API_KEY` | `qwen/qwen3.6-27b` (vision) | https://console.groq.com/keys |
| OpenRouter | `OPENROUTER_API_KEY` | `nvidia/nemotron-3.5-super-vl:free`, then `google/gemma-4-31b-it:free`, then `openrouter/free` (a comma-separated list, tried in order) | https://openrouter.ai/keys |
| NVIDIA NIM | `NVIDIA_API_KEY` | `nvidia/nemotron-3.5-super-vl-120b-a12b` (vision) | https://build.nvidia.com (profile → API Keys) |

Set more than one key so the tutor can fall back when a provider hits its free-tier rate limit. Students can pick the model in the tutor page. Free model IDs change over time; override them with `GEMINI_MODEL`, `GROQ_MODEL`, `OPENROUTER_MODEL` or `NVIDIA_MODEL`. The tutor's teaching instructions are in `api/tutor.js` (`BASE_PROMPT`).

## Adding your own questions

The built-in questions are original and generated from templates. They are written in the style of each source, not copied from it. To add questions you have permission to use, for example from Top Tier or DSAT.uz, add them to `src/data/imported.js`. The expected shape is documented in that file. Imported questions appear under the **Imported** source.

Progress is stored in the browser's localStorage.
