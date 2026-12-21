import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { practiceForms } from '../src/data/practiceForms.js';
import { BANK_SIZE } from '../src/data/taxonomy.js';

const { questions } = JSON.parse(readFileSync(new URL('../backend/seed/questions.json', import.meta.url)));
const generated = questions.filter(q => q.source !== 'imported');
assert.equal(generated.length, BANK_SIZE);
// Fresh installation: reserve the original exam items and the last 15 in expanded pools.
const bank = generated.filter(q => q.number <= 90 || (q.number > 120 && q.number <= 165))
  .map(q => ({ ...q, ...q.extra }));
assert.equal(bank.length, 3120);
const byId = new Map(bank.map(q => [q.id, q]));
const forms = practiceForms(bank);
assert.equal(forms.length, 12);
assert.deepEqual(forms, practiceForms(bank.slice().reverse()));
assert.equal(new Set(forms.flat()).size, 1176);
const stems = new Set();
for (const ids of forms) {
  const items = ids.map(id => byId.get(id));
  assert.equal(items.length, 98);
  const studies = items.map(q => q.investigation).filter(Boolean);
  assert.equal(new Set(studies).size, studies.length);
  for (const q of items) {
    const stem = q.passage || JSON.stringify([q.prompt, q.table]);
    assert(!stems.has(stem), q.id);
    stems.add(stem);
  }
  for (const level of ['easy', 'medium', 'hard']) {
    assert(items.filter(q => q.difficulty === level).length >= 31);
  }
  for (const [start, end, quotas] of [
    [0, 27, { info: 7, craft: 8, expression: 5, conventions: 7 }],
    [27, 54, { info: 7, craft: 8, expression: 5, conventions: 7 }],
    [54, 76, { algebra: 8, advanced: 8, psda: 3, geo: 3 }],
    [76, 98, { algebra: 8, advanced: 8, psda: 3, geo: 3 }],
  ]) {
    const module = items.slice(start, end);
    for (const [domain, count] of Object.entries(quotas)) {
      assert.equal(module.filter(q => q.domain === domain).length, count);
    }
  }
}
console.log('12 full tests, 48 modules, 1176 distinct questions.');
