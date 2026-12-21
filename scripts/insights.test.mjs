import test from 'node:test';
import assert from 'node:assert/strict';
import { similarIds, timing } from '../src/insights.mjs';

const source = { id: 'a', skill: 'area', section: 'math', difficulty: 'hard', type: 'spr' };
const question = (id, props) => ({ ...source, id, ...props });

test('similar practice skips the original set, stays on skill and prioritizes new matches', () => {
  const pool = [source, question('b'), question('c', { difficulty: 'easy' }),
    question('d', { type: 'mcq' }), question('e'), question('f'), question('g', { skill: 'ratio' })];
  assert.deepEqual(similarIds(source, pool, { b: { lastAt: 1 } }, ['e']), ['f', 'd', 'c']);
  assert.deepEqual(similarIds(source, [source, question('b')], {}), ['b']);
  assert.deepEqual(similarIds(source, [source], {}), []);
});

test('pace uses recorded seconds in completed sessions and independent section targets', () => {
  const session = { status: 'done', finishedAt: 10, qids: ['a', 'b', 'c', 'deleted'],
    times: { a: 30, b: 85, deleted: 90 }, config: {} };
  const bank = { a: source, b: question('b', { section: 'rw' }), c: question('c') };
  const rows = timing([session, { ...session, finishedAt: 4 }, { ...session, status: 'in_progress' },
    { ...session, config: { mode: 'retry' } }], id => bank[id], 5);
  assert.deepEqual(rows.map(r => [r.index, r.seconds, r.target]), [[1, 85, 1920 / 27], [0, 30, 2100 / 22]]);
});
