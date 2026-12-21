import { makeRng } from '../../src/data/rng';
import { DOMAINS, skillIndex } from '../../src/data/taxonomy';
import { authored, RW_GENERATORS } from './rw';
import { MATH_GENERATORS } from './math';
import { supplement } from './rw-supplement';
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
  const body = supplement[skillId] && i >= 120 ? authored(rng, supplement[skillId][i - 120]) : gen(rng, i, region, lvl);
  return {
    id, number: i + 1, skill: skillId, domain: meta.domain, section: meta.section,
    difficulty: LEVELS[lvl], region, source, type: body.type || 'mcq', ...body,
  };
}


export function generateAll() {
  const ALL = [];
  for (const d of DOMAINS) {
    for (const s of d.skills) {
      for (let i = 0; i < (supplement[s.id] ? 126 : 180); i++) {
        ALL.push(makeQuestion(s.id, i));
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
