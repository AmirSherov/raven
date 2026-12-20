import { skillIndex } from './taxonomy';

// The question bank lives in the database; it is downloaded once after sign-in (see store.js) and kept in memory.
let ALL = [];
let BY_ID = new Map();

export function setQuestions(list) {
  ALL = list.filter((q) => skillIndex[q.skill]);
  BY_ID = new Map(ALL.map((q) => [q.id, q]));
}

export function allQuestions() { return ALL; }
export function getQuestion(id) { return BY_ID.get(id); }

export function filterQuestions({ section, domain, skill, difficulty, region, source } = {}) {
  return ALL.filter((q) =>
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
