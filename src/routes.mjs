const simple = new Set('login signup demo dashboard onboarding saved plan practice progress bank mistakes analytics settings admin'.split(' '));
const sessions = new Set(['results', 'retry', 'test']);

export function parseRoute(hash) {
  const raw = hash.replace(/^#\/?/, '');
  const split = raw.indexOf('?');
  const path = (split < 0 ? raw : raw.slice(0, split)).replace(/\/$/, '');
  const query = new URLSearchParams(split < 0 ? '' : raw.slice(split + 1));
  const [name, param, ...rest] = (path || 'dashboard').split('/');
  const number = /^[1-9]\d{0,14}$/.test(param || '');
  const valid = !rest.length && (
    (simple.has(name) && !param) ||
    (sessions.has(name) && /^s[a-f0-9]{14}$/.test(param || '')) ||
    (name === 'skills' && (!param || ['reading', 'writing', 'math'].includes(param))) ||
    (name === 'exam' && number) ||
    (['classes', 'tutor'].includes(name) && (!param || number))
  );
  return { name: valid ? name : 'missing', param: valid ? param : undefined, query, home: !path };
}
