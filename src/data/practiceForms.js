import { makeRng } from './rng';

// Module quotas mirror the live exam blueprint. Rotate extra slots between skills.
const modules = [
  [
    [7, 'central', 'coe-text', 'coe-quant', 'inference'],
    [8, 'wic', 'structure', 'cross', 'wic', 'structure'],
    [5, 'transitions', 'synthesis', 'transitions', 'transitions', 'synthesis', 'transitions', 'transitions'],
    [7, 'boundaries', 'fss'],
  ],
  [
    [8, 'lin-eq', 'lin-fn', 'systems', 'lin-ineq'],
    [8, 'quadratic', 'exponential', 'equiv'],
    [3, 'percent', 'ratio', 'stats', 'prob'],
    [3, 'area', 'triangles', 'circles', 'trig'],
  ],
];
const levels = ['easy', 'medium', 'hard'];

export function practiceForms(questions) {
  const rng = makeRng('raven-practice-v1');
  const pools = new Map();
  const seen = new Set();
  const sorted = questions.filter(q => q.source !== 'imported').sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  for (const q of rng.shuffle(sorted)) {
    const stem = q.passage || JSON.stringify([q.prompt, q.table]);
    if (seen.has(stem)) continue;
    seen.add(stem);
    if (!pools.has(q.skill)) pools.set(q.skill, []);
    pools.get(q.skill).push(q);
  }

  const forms = [];
  for (let n = 0; n < 12; n++) {
    const ids = [];
    const investigations = new Set();
    for (const section of modules) {
      for (let m = 0; m < 2; m++) {
        const items = [];
        const offset = 2 * n + m;
        for (const [count, ...skills] of section) {
          for (let j = 0; j < count; j++) {
            const skill = skills[(offset * count + j) % skills.length];
            const pool = pools.get(skill);
            if (!pool?.length) return forms;
            const level = levels[(items.length + offset) % 3];
            const fresh = q => !q.investigation || !investigations.has(q.investigation);
            let index = pool.findIndex(q => q.difficulty === level && fresh(q));
            if (index < 0) index = pool.findIndex(fresh);
            const [q] = pool.splice(Math.max(0, index), 1);
            if (q.investigation) investigations.add(q.investigation);
            items.push(q);
          }
        }
        items.sort((a, b) => levels.indexOf(a.difficulty) - levels.indexOf(b.difficulty));
        ids.push(...items.map(q => q.id));
      }
    }
    forms.push(ids);
  }
  return forms;
}
