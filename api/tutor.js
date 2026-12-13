// Vercel serverless function: AI tutor backed by Google Gemini.
// Requires GEMINI_API_KEY (and optionally GEMINI_MODEL) in the environment.
const SYSTEM = `You are Raven, an expert digital SAT tutor for Reading and Writing and Math.
- When a student sends a question (as text or a screenshot), first restate what is being asked in one line.
- Explain the solution step by step, naming the SAT skill being tested (for example "Boundaries", "Linear functions").
- For multiple-choice questions, explain why the correct choice is right AND why each wrong choice is wrong.
- Give a short, reusable strategy or shortcut at the end ("Test-day tip").
- Use plain text with simple formatting. Write math inline like x^2, sqrt(3), 3/4.
- If an image is unreadable, say so and ask for a clearer screenshot.
- Stay focused on SAT preparation and studying; politely redirect unrelated requests.`;

const MAX_IMAGE_BYTES = 3.5 * 1024 * 1024;

module.exports = async function handler(req, res) {
  const send = (status, body) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(body));
  };
  if (req.method !== 'POST') return send(405, { error: 'Method not allowed' });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return send(500, { error: 'The AI tutor is not configured yet. Add GEMINI_API_KEY to the environment (see README).' });
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  const { messages } = req.body || {};
  if (!Array.isArray(messages) || !messages.length) return send(400, { error: 'No messages provided.' });

  const contents = [];
  for (const m of messages.slice(-16)) {
    const parts = [];
    if (m.image && typeof m.image === 'string') {
      const match = m.image.match(/^data:(image\/(?:png|jpeg|webp|heic|heif));base64,(.+)$/);
      if (match && match[2].length * 0.75 <= MAX_IMAGE_BYTES) parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
    }
    if (m.text) parts.push({ text: String(m.text).slice(0, 8000) });
    if (parts.length) contents.push({ role: m.role === 'model' ? 'model' : 'user', parts });
  }
  if (!contents.length) return send(400, { error: 'Empty message.' });

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents,
        generationConfig: { temperature: 0.4, maxOutputTokens: 2048 },
      }),
    });
    const data = await r.json();
    if (!r.ok) return send(r.status, { error: data?.error?.message || 'Gemini request failed.' });
    const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
    return send(200, { text: text || 'Sorry, I could not produce an answer for that. Try rephrasing or sending a clearer screenshot.' });
  } catch (e) {
    return send(502, { error: 'Could not reach Gemini: ' + e.message });
  }
};
