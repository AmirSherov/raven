import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute } from '../src/routes.mjs';

test('deep links preserve query strings and session ids', () => {
  assert.equal(parseRoute('#/test/s123456789abcde').param, 's123456789abcde');
  assert.equal(parseRoute('#/tutor?q=abc?a').query.get('q'), 'abc?a');
  assert.equal(parseRoute('#/classes/12').name, 'classes');
  assert.equal(parseRoute('#/').home, true);
});
test('rejects missing ids, extra segments and invalid routes', () => {
  for (const hash of ['#/test', '#/test/1', '#/exam/-1', '#/admin/foo', '#/classes/1/test', '#/constructor', '#/tutor/abc']) {
    assert.equal(parseRoute(hash).name, 'missing', hash);
  }
});
