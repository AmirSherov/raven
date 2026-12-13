import { makeRng } from './rng';
import { DOMAINS, skillIndex, QUESTIONS_PER_SKILL } from './taxonomy';
import { RW_GENERATORS } from './rw';
import { MATH_GENERATORS } from './math';
import imported from './imported';

const LEVELS = ['easy', 'medium', 'hard'];
const SOURCES = ['toptier', 'dsat', 'bluebook'];

function makeQuestion(skillId, i) {
  const meta = skillIndex[skillId];
  const id = `${skillId}-${String(i + 1).padStart(3, '0')}`;
  const rng = makeRng(id);
  const lvl = i % 3;
  const region = Math.floor(i / 3) % 2 === 0 ? 'US' : 'Asia';
  const source = SOURCES[Math.floor(i / 6) % 3];
  const gen = meta.section === 'rw' ? RW_GENERATORS[skillId] : MATH_GENERATORS[skillId];
  const body = gen(rng, i, region, lvl);
  return {
    id, number: i + 1, skill: skillId, domain: meta.domain, section: meta.section,
    difficulty: LEVELS[lvl], region, source, type: body.type || 'mcq', ...body,
  };
}

let ALL = null;
let BY_ID = null;

export function allQuestions() {
  if (ALL) return ALL;
  ALL = [];
  for (const d of DOMAINS) {
    for (const s of d.skills) {
      for (let i = 0; i < QUESTIONS_PER_SKILL; i++) {
        try { ALL.push(makeQuestion(s.id, i)); } catch (e) { console.error('Question generation failed', s.id, i, e); }
      }
    }
  }
  for (const q of imported) {
    const meta = skillIndex[q.skill];
    if (!meta) continue;
    ALL.push({ type: 'mcq', region: 'US', difficulty: 'medium', ...q, domain: meta.domain, section: meta.section, source: 'imported' });
  }
  BY_ID = new Map(ALL.map((q) => [q.id, q]));
  return ALL;
}

export function getQuestion(id) {
  if (!BY_ID) allQuestions();
  return BY_ID.get(id);
}

export function filterQuestions({ section, domain, skill, difficulty, region, source } = {}) {
  return allQuestions().filter((q) =>
    (!section || section === 'all' || q.section === section) &&
    (!domain || domain === 'all' || q.domain === domain) &&
    (!skill || skill === 'all' || q.skill === skill) &&
    (!difficulty || difficulty === 'all' || q.difficulty === difficulty) &&
    (!region || region === 'all' || q.region === region) &&
    (!source || source === 'all' || q.source === source));
}

export function isCorrect(q, response) {
  if (response === undefined || response === null || response === '') return false;
  if (q.type === 'spr') {
    const norm = (v) => {
      const s = String(v).trim().replace(/\s+/g, '').replace('−', '-');
      if (/^-?\d+\/\d+$/.test(s)) { const [n, d] = s.split('/').map(Number); return d ? n / d : NaN; }
      return Number(s);
    };
    const a = norm(q.answer), r = norm(response);
    return !Number.isNaN(a) && Math.abs(a - r) < 1e-6;
  }
  return Number(response) === Number(q.answer);
}

export function answerLabel(q) {
  return q.type === 'spr' ? q.answer : String.fromCharCode(65 + q.answer);
}
