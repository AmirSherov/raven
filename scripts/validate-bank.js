// Validates backend/seed/questions.json. Exits with code 1 if any error is found.
// Usage: node scripts/validate-bank.js [path]   (add --verbose to list warnings)
const fs = require('fs');
const path = require('path');

const file = process.argv.find((a, k) => k > 1 && !a.startsWith('--')) || path.join(__dirname, '..', 'backend', 'seed', 'questions.json');
const verbose = process.argv.includes('--verbose');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const errors = [];
const warnings = [];
const err = (q, msg) => errors.push(`${q ? q.id : '(bank)'}: ${msg}`);
const warn = (q, msg) => warnings.push(`${q ? q.id : '(bank)'}: ${msg}`);

// ---------------------------------------------------------------- top level
if (typeof data.version !== 'string' || !data.version.trim()) err(null, 'missing top-level "version" string');
if (!Array.isArray(data.domains) || !data.domains.length) err(null, 'missing domains');
if (!Array.isArray(data.sources) || !data.sources.length) err(null, 'missing sources');
if (!Array.isArray(data.questions) || !data.questions.length) err(null, 'missing questions');

const skillMeta = {};
for (const d of data.domains || []) for (const s of d.skills || []) skillMeta[s.id] = { domain: d.id, section: d.section };
const sourceIds = new Set((data.sources || []).map((s) => s.id));


const NUM = /^-?\d+(\.\d+)?$/;
const FRAC = /^-?\d+\/\d+$/;
const BAD_TEXT = /\bundefined\b|\bNaN\b|\[object |\bnull\b|\$\{|Infinity/;
const STOP = new Set('about above after again against their there these those which while would could should other being because before between during under until where whose with within without from into than that this have been were what when they them then also only more most such very each some many much text texts based according researchers researcher choice study studies found finding findings shows suggest suggests'.split(' '));
const words = (s) => (String(s).toLowerCase().replace(/[’']s\b/g, '').match(/[a-z][a-z'-]{4,}/g) || []).filter((w) => !STOP.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, ''));

const ids = new Set();
const seen = new Map();
const counts = {};
let spr = 0, mathTotal = 0;

for (const q of data.questions || []) {
  const req = ['id', 'number', 'skill', 'domain', 'section', 'difficulty', 'region', 'source', 'type', 'prompt', 'answer', 'explanation'];
  for (const k of req) if (q[k] === undefined || q[k] === null || q[k] === '') err(q, `missing field "${k}"`);
  if (ids.has(q.id)) err(q, 'duplicate id'); ids.add(q.id);
  const meta = skillMeta[q.skill];
  if (!meta) { err(q, `unknown skill "${q.skill}"`); continue; }
  if (q.source !== 'imported') {
    if (!new RegExp(`^${q.skill}-\\d{3}$`).test(q.id)) err(q, 'id must have the form <skill>-NNN');
    else if (Number(q.id.slice(-3)) !== q.number) err(q, 'number does not match id');
  }
  if (q.domain !== meta.domain) err(q, `domain ${q.domain} != ${meta.domain}`);
  if (q.section !== meta.section) err(q, `section ${q.section} != ${meta.section}`);
  if (!['easy', 'medium', 'hard'].includes(q.difficulty)) err(q, `bad difficulty ${q.difficulty}`);
  if (!['US', 'Asia'].includes(q.region)) err(q, `bad region ${q.region}`);
  if (!sourceIds.has(q.source)) err(q, `unknown source ${q.source}`);
  if (!['mcq', 'spr'].includes(q.type)) err(q, `bad type ${q.type}`);
  if (typeof q.explanation !== 'string' || q.explanation.trim().length < 20) err(q, 'explanation missing or too short');

  const extra = q.extra || {};
  const allText = [q.passage, q.prompt, q.explanation, ...(q.choices || [])].filter(Boolean).join(' | ');
  if (BAD_TEXT.test(allText)) err(q, `suspicious text (undefined/NaN/template leak): ${allText.match(BAD_TEXT)[0]}`);
  if (/\s{3,}|  [a-z]/.test(q.prompt)) warn(q, 'irregular whitespace in prompt');

  if (q.type === 'mcq') {
    if (!Array.isArray(q.choices) || q.choices.length !== 4) err(q, 'mcq must have exactly 4 choices');
    else {
      if (q.choices.some((c) => typeof c !== 'string' || !c.trim())) err(q, 'empty choice');
      if (new Set(q.choices.map((c) => String(c).trim().toLowerCase())).size !== 4) err(q, 'duplicate choices');
      if (q.section === 'math') {
        const vals = q.choices.map((c) => String(c).replace(/−/g, '-')).filter((c) => NUM.test(c) || FRAC.test(c)).map((c) => (FRAC.test(c) ? c.split('/').reduce((a, b) => a / b) : Number(c)));
        if (new Set(vals.map((v) => v.toFixed(6))).size !== vals.length) err(q, 'two choices have the same numeric value');
      }
    }
    if (!/^[0-3]$/.test(String(q.answer))) err(q, `mcq answer must be an index 0-3, got ${q.answer}`);
    // The explanation names the keyed letter; it must match the answer index.
    const m = q.explanation && q.explanation.match(/^Choice ([A-D]) is the best answer/);
    if (m && m[1] !== String.fromCharCode(65 + Number(q.answer))) err(q, `explanation keys choice ${m[1]} but answer is ${String.fromCharCode(65 + Number(q.answer))}`);
  } else if (q.type === 'spr') {
    const a = String(q.answer).replace('−', '-');
    if (!NUM.test(a) && !FRAC.test(a)) err(q, `spr answer does not parse as a number or fraction: ${q.answer}`);
    if (FRAC.test(a) && Number(a.split('/')[1]) === 0) err(q, 'spr answer has zero denominator');
    if (a.replace('-', '').length > 6) err(q, `spr answer too long for the answer grid: ${q.answer}`);
    if (q.choices && q.choices.length) err(q, 'spr item must not have choices');
  }

  if (extra.table) {
    const t = extra.table;
    if (!Array.isArray(t.headers) || !Array.isArray(t.rows) || !t.rows.length) err(q, 'malformed table');
    else if (t.rows.some((row) => row.length !== t.headers.length)) err(q, 'table row length does not match headers');
  }
  if (q.section === 'rw') {
    if (!q.passage) err(q, 'RW item without passage');
    else {
      const n = (q.passage.replace(/<\/?u>/g, '').match(/\S+/g) || []).length;
      if (n > 220) warn(q, `long passage (${n} words)`);
      if (n < (['boundaries', 'fss'].includes(q.skill) ? 5 : 12)) err(q, `passage too short (${n} words)`);
      if (/<u>/.test(q.passage) && !extra.passageHtml) err(q, 'passage uses <u> but passageHtml is not set');
      if (/______/.test(q.passage) === false && /completes the text/.test(q.prompt) && !/______/.test(q.prompt)) err(q, 'completion prompt but no blank in passage');
    }
    // Topic consistency: in passage-based reading items, every choice should share vocabulary with the
    // passage/prompt (a choice about an unrelated topic is a broken distractor).
    // Choices that are abstract by design (descriptions of structure/function, text relationships, or new
    // hypothetical findings) are exempt.
    const abstract = /structure|function|purpose|relates to Text 1|finding, if true|quotation|evidence/.test(q.prompt);
    if (['central', 'inference', 'structure', 'cross', 'synthesis', 'coe-text'].includes(q.skill) && q.choices && !abstract) {
      const pool = new Set(words(`${q.passage} ${q.prompt}`));
      q.choices.forEach((c, k) => {
        const w = words(c);
        if (w.length >= 4) {
          const share = w.filter((x) => pool.has(x)).length / w.length;
          const others = new Set(q.choices.filter((_, j) => j !== k).flatMap(words));
          if (share === 0 && w.length >= 5 && !w.some((x) => others.has(x))) warn(q, `choice ${String.fromCharCode(65 + k)} shares no vocabulary with the passage or the other choices (likely off-topic distractor)`);
          else if (share === 0) warn(q, `choice ${String.fromCharCode(65 + k)} shares no vocabulary with the passage`);
          else if (share < 0.15) warn(q, `choice ${String.fromCharCode(65 + k)} has low overlap with the passage (${Math.round(share * 100)}%)`);
        }
      });
    }
  }

  const key = `${q.passage || ''}\n${q.prompt}\n${JSON.stringify(extra.table || '')}\n${(q.choices || []).slice().sort().join('|')}`;
  if (seen.has(key)) err(q, `duplicate of ${seen.get(key)} (same passage, prompt and choices)`); else seen.set(key, q.id);
  const key2 = `${q.passage || ''}\n${q.prompt}`;
  if (q.section === 'rw' && seen.has(`pp:${key2}`)) err(q, `same passage and prompt as ${seen.get(`pp:${key2}`)}`); else seen.set(`pp:${key2}`, q.id);

  counts[q.skill] = counts[q.skill] || { easy: 0, medium: 0, hard: 0, spr: 0 };
  counts[q.skill][q.difficulty] = (counts[q.skill][q.difficulty] || 0) + 1;
  if (q.type === 'spr') counts[q.skill].spr++;
  if (q.section === 'math' && q.source !== 'imported') { mathTotal++; if (q.type === 'spr') spr++; }
}

for (const s of Object.keys(skillMeta)) {
  const c = counts[s];
  if (!c) { err(null, `skill ${s} has no questions`); continue; }
  const tot = c.easy + c.medium + c.hard;
  const expected = skillMeta[s].section === 'math' || s === 'coe-quant' ? 180 : 126;
  if (tot < expected) err(null, `skill ${s} has ${tot} questions (expected ${expected})`);
  if (Math.max(c.easy, c.medium, c.hard) - Math.min(c.easy, c.medium, c.hard) > 1) err(null, `skill ${s} difficulty split is unbalanced: ${c.easy}/${c.medium}/${c.hard}`);
}
const sprShare = mathTotal ? spr / mathTotal : 0;
if (mathTotal && (sprShare < 0.18 || sprShare > 0.33)) err(null, `math SPR share ${(sprShare * 100).toFixed(1)}% is outside 18–33%`);

// ---------------------------------------------------------------- report
console.log(`Bank ${file}\nversion: ${data.version}  questions: ${(data.questions || []).length}`);
console.log('\nskill            easy  medium  hard  total  spr');
for (const s of Object.keys(skillMeta)) {
  const c = counts[s] || { easy: 0, medium: 0, hard: 0, spr: 0 };
  console.log(`${s.padEnd(16)} ${String(c.easy).padStart(4)}  ${String(c.medium).padStart(6)}  ${String(c.hard).padStart(4)}  ${String(c.easy + c.medium + c.hard).padStart(5)}  ${String(c.spr).padStart(3)}`);
}
console.log(`\nMath SPR share: ${spr}/${mathTotal} = ${(sprShare * 100).toFixed(1)}%`);
console.log(`Warnings: ${warnings.length}${verbose ? '' : ' (use --verbose to list)'}`);
if (verbose) warnings.forEach((w) => console.log('  warn', w));
if (errors.length) {
  console.log(`\nERRORS: ${errors.length}`);
  errors.slice(0, 200).forEach((e) => console.log('  ', e));
  process.exit(1);
}
console.log('\nOK: bank is valid.');
