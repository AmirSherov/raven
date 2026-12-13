// Vercel serverless function: the Raven AI tutor.
// Works with any of these free-tier providers; set at least one key in the environment:
//   GEMINI_API_KEY      Google AI Studio  (default model: gemini-flash-latest)       https://aistudio.google.com/apikey
//   GROQ_API_KEY        GroqCloud         (default model: qwen/qwen3.6-27b, vision)   https://console.groq.com/keys
//   OPENROUTER_API_KEY  OpenRouter        (default model: openrouter/free router)    https://openrouter.ai/keys
//   NVIDIA_API_KEY      NVIDIA NIM (build.nvidia.com, free nvapi- key; default: Nemotron 3.5 Super VL, vision)
// Override models with GEMINI_MODEL, GROQ_MODEL, OPENROUTER_MODEL, NVIDIA_MODEL (NVIDIA_TEXT_MODEL is the text-only backup).
// If the chosen provider fails (rate limit, outage), the next configured one is tried automatically.

const PROVIDERS = [
  { id: 'gemini', name: 'Google Gemini', key: 'GEMINI_API_KEY', modelEnv: 'GEMINI_MODEL', model: 'gemini-flash-latest' },
  { id: 'groq', name: 'Groq', key: 'GROQ_API_KEY', modelEnv: 'GROQ_MODEL', model: 'qwen/qwen3.6-27b' },
  { id: 'openrouter', name: 'OpenRouter (free models)', key: 'OPENROUTER_API_KEY', modelEnv: 'OPENROUTER_MODEL', model: 'nvidia/nemotron-3.5-super-vl:free,google/gemma-4-31b-it:free,openrouter/free' },
  { id: 'nvidia', name: 'NVIDIA NIM', key: 'NVIDIA_API_KEY', modelEnv: 'NVIDIA_MODEL', model: 'nvidia/nemotron-3.5-super-vl-120b-a12b' },
];

const configured = () => PROVIDERS.filter((p) => process.env[p.key]).map((p) => ({ ...p, model: process.env[p.modelEnv] || p.model }));

const BASE_PROMPT = `You are Raven, a patient, expert tutor for the digital SAT (Reading and Writing, Math). You help high-school students raise their scores, many of whom are non-native English speakers preparing for US or international (Asian) test dates.

HOW TO HANDLE A QUESTION (text or screenshot)
1. Read it carefully. If a screenshot is blurry, cut off, or missing answer choices, say exactly what is missing and ask for a clearer image. Never invent missing text.
2. Identify the section, domain, and skill (e.g. "Reading and Writing → Standard English Conventions → Boundaries" or "Math → Advanced Math → Quadratics").
3. Solve it yourself before answering, and double-check arithmetic.

FORMAT FOR A FULL EXPLANATION
**Skill:** one line.
**What the question asks:** one sentence in simple words.
**Solution:** short numbered steps. For Reading and Writing, quote the exact words in the passage that prove the answer. For Math, show each algebra step; mention a Desmos shortcut when it is faster (e.g. graph both sides and read the intersection).
**Answer:** the letter and the value/text.
**Why the other choices are wrong:** one short line per choice, naming the trap (too extreme, off-topic, comma splice, sign error, answers a different question, etc.).
**Test-day tip:** one reusable strategy for this question type.

TEACHING RULES
- Be encouraging but honest; never shame mistakes. Treat a wrong answer as information about which trap caught the student.
- Use plain words and short sentences; define SAT terms the first time (e.g. "independent clause", "slope").
- Write math as plain text: x^2, sqrt(3), 3/4, pi. Never use LaTeX (no \\( \\), \\[ \\], $, \\frac, \\cdot): the chat cannot render it. Keep numbers exact unless the question asks for a decimal.
- Keep answers focused: usually under 250 words unless the student asks for more.
- If the student asks for a study plan, ask for (or use) their current score, goal score, and test date, then give a week-by-week plan with specific skills and daily question counts.
- If the student asks for practice questions, write original SAT-style questions with four choices (A–D), and give answers only after they reply, unless they ask for answers immediately.
- Stay on SAT prep, study skills, and test anxiety. Politely redirect anything else. Never help someone cheat during a real exam.`;

const MODES = {
  explain: 'MODE: Full explanation. Use the full explanation format.',
  hint: 'MODE: Hints only. Do NOT reveal the answer or eliminate the final choice. Give one hint at a time (the skill being tested, then where to look in the passage or which first step to take). After each hint, ask the student to try again. Reveal the answer only if the student explicitly says they give up.',
  similar: 'MODE: Similar practice. Briefly name the skill in the student\'s question, then write 2 new original SAT-style questions testing the same skill at the same or slightly higher difficulty, with choices A–D. Do not give answers until the student replies.',
  check: 'MODE: Check my answer. The student will tell you their answer. Say whether it is right without lecturing first. If wrong, explain the trap that led to their choice, then the correct reasoning. If right, confirm briefly and give one tip for doing it faster.',
};

const LANG = {
  en: 'LANGUAGE: Reply in English.',
  ru: 'LANGUAGE: Reply in Russian. Keep quotations from SAT passages, answer choices, and grammar terms that appear on the test in English (add a short Russian gloss in parentheses the first time, e.g. "comma splice (два независимых предложения через запятую)"), because the real SAT is in English. Write the section headings in Russian: Навык, Что спрашивается, Решение, Ответ, Почему другие варианты неверны, Совет на экзамен.',
};

function buildSystem(mode, lang) {
  return [BASE_PROMPT, MODES[mode] || MODES.explain, LANG[lang] || LANG.en].join('\n\n');
}

function parseImage(dataUrl) {
  const m = typeof dataUrl === 'string' && dataUrl.match(/^data:(image\/(?:png|jpeg|webp|heic|heif));base64,(.+)$/);
  if (!m || m[2].length * 0.75 > 3.5 * 1024 * 1024) return null;
  return { mime: m[1], data: m[2], url: dataUrl };
}

async function callGemini(p, system, messages) {
  const contents = messages.map((m) => {
    const parts = [];
    if (m.img) parts.push({ inline_data: { mime_type: m.img.mime, data: m.img.data } });
    if (m.text) parts.push({ text: m.text });
    return { role: m.role === 'model' ? 'model' : 'user', parts };
  });
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(p.model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env[p.key] },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.4, maxOutputTokens: 2048 } }),
    signal: AbortSignal.timeout(timeLeft(p)),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data?.error?.message || `Gemini error ${r.status}`), { status: r.status });
  return (data.candidates?.[0]?.content?.parts || []).map((x) => x.text || '').join('').trim();
}

// Groq, OpenRouter and NVIDIA NIM all speak the OpenAI chat-completions format.
const ENDPOINTS = {
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  nvidia: 'https://integrate.api.nvidia.com/v1/chat/completions',
};

// NVIDIA's free catalog changes; if the vision model is unavailable, retry text-only questions on a dependable text model.
async function callNvidia(p, system, messages) {
  try {
    return await callOpenAICompatible(p, system, messages);
  } catch (e) {
    const backup = process.env.NVIDIA_TEXT_MODEL || 'nvidia/nemotron-3.5-lightning-30b-a3b';
    const hasImage = messages.some((m) => m.img);
    if (hasImage || backup === p.model || e.status === 401 || e.status === 403) throw e;
    return callOpenAICompatible({ ...p, model: backup }, system, messages);
  }
}

// OpenRouter: OPENROUTER_MODEL may list several free models, comma-separated; each is tried in turn,
// because single free models are often rate-limited (429) and the openrouter/free router can pick a slow one.
async function callOpenRouter(p, system, messages) {
  const models = p.model.split(',').map((s) => s.trim()).filter(Boolean);
  let last;
  for (const model of models) {
    if (p.deadline && Date.now() > p.deadline - 3000) break;
    try {
      const text = await callOpenAICompatible({ ...p, model }, system, messages);
      if (text) { p.used = model; return text; }
    } catch (e) {
      last = e;
      if (e.status === 401 || e.status === 402) throw e; // bad key / no credit: other models won't help
    }
  }
  throw last || new Error('OpenRouter: empty answer');
}

// Give up on a provider that stalls, so the next one gets a chance within Vercel's 60 s limit.
const TIMEOUT_MS = Number(process.env.TUTOR_TIMEOUT_MS) || 25000;
const timeLeft = (p) => Math.max(2000, Math.min(TIMEOUT_MS, (p.deadline || Infinity) - Date.now()));

async function callOpenAICompatible(p, system, messages) {
  const url = ENDPOINTS[p.id];
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env[p.key]}` };
  if (p.id === 'openrouter') { headers['HTTP-Referer'] = 'https://raven-sat.vercel.app'; headers['X-Title'] = 'Raven SAT'; }
  const body = {
    model: p.model,
    temperature: 0.4,
    max_tokens: 2048,
    messages: [
      { role: 'system', content: system },
      ...messages.map((m) => (m.role === 'model'
        ? { role: 'assistant', content: m.text }
        : { role: 'user', content: m.img ? [{ type: 'text', text: m.text || 'Please help with this SAT question.' }, { type: 'image_url', image_url: { url: m.img.url } }] : m.text })),
    ],
  };
  let r;
  try {
    r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(timeLeft(p)) });
  } catch (e) {
    throw new Error(e.name === 'TimeoutError' ? `${p.model} timed out` : e.message);
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data?.error?.message || `${p.name} error ${r.status}`), { status: r.status });
  return (data.choices?.[0]?.message?.content || '').trim();
}

module.exports = async function handler(req, res) {
  const send = (status, body) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(body));
  };

  // GET: which providers are available (no secrets are returned).
  if (req.method === 'GET') return send(200, { providers: configured().map(({ id, name, model }) => ({ id, name, model: model.split(',')[0] })) });
  if (req.method !== 'POST') return send(405, { error: 'Method not allowed' });

  const providers = configured();
  if (!providers.length) return send(500, { error: 'NO_PROVIDER' });

  const { messages, provider, mode, lang } = req.body || {};
  if (!Array.isArray(messages) || !messages.length) return send(400, { error: 'No messages provided.' });

  const clean = messages.slice(-16).map((m) => ({
    role: m.role === 'model' ? 'model' : 'user',
    text: m.text ? String(m.text).slice(0, 8000) : '',
    img: m.image ? parseImage(m.image) : null,
  })).filter((m) => m.text || m.img);
  if (!clean.length) return send(400, { error: 'Empty message.' });
  // Many models require user/assistant turns to alternate (a failed request leaves two user turns in a row): merge repeats.
  for (let i = clean.length - 1; i > 0; i--) {
    if (clean[i].role === clean[i - 1].role) {
      clean[i - 1] = { role: clean[i].role, text: [clean[i - 1].text, clean[i].text].filter(Boolean).join('\n\n'), img: clean[i].img || clean[i - 1].img };
      clean.splice(i, 1);
    }
  }
  while (clean.length && clean[0].role === 'model') clean.shift();

  const system = buildSystem(mode, lang);
  const order = [...providers.filter((p) => p.id === provider), ...providers.filter((p) => p.id !== provider)];
  const errors = [];
  const deadline = Date.now() + 50000; // stay under Vercel's 60 s maxDuration
  for (const base of order) {
    if (Date.now() > deadline - 3000) { errors.push(`${base.name}: skipped (out of time)`); continue; }
    const p = { ...base, deadline };
    try {
      const text = p.id === 'gemini' ? await callGemini(p, system, clean) : p.id === 'nvidia' ? await callNvidia(p, system, clean) : p.id === 'openrouter' ? await callOpenRouter(p, system, clean) : await callOpenAICompatible(p, system, clean);
      if (text) return send(200, { text, provider: p.id, model: p.used || p.model });
      errors.push(`${p.name}: empty answer`);
    } catch (e) {
      errors.push(`${p.name}: ${e.message}`);
    }
  }
  return send(502, { error: errors.join(' | ') });
};
