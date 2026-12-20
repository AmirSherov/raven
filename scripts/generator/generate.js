import { makeRng } from '../../src/data/rng';
import { DOMAINS, skillIndex, QUESTIONS_PER_SKILL } from '../../src/data/taxonomy';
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


export function generateAll() {
  const ALL = [];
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
  return ALL;
}
