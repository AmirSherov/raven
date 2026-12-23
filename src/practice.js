import { createSession, getState } from './store';
import { go } from './router';

export const smartSet = (count = 10, filters = {}) => ({ kind: 'smart', filters, count });
export const filteredSet = (filters, count, relax = false) => ({ kind: 'filtered', filters, count, relax });

export function testSet(cfg) {
  const { section, level, region, source } = cfg;
  return {
    kind: 'test', descending: level === 'hard-easy',
    filters: { region, source, difficulty: level === 'hard-easy' ? 'all' : level },
    rwCount: section === 'full' ? cfg.rwCount : section === 'rw' ? cfg.count : 0,
    mathCount: section === 'full' ? cfg.mathCount : section === 'math' ? cfg.count : 0,
  };
}

let starting = false;
export async function launch(title, source, { autoMinutes = false, minutes = null, ...config } = {}) {
  if (starting) return false;
  starting = true;
  const origin = location.hash;
  try {
    const id = await createSession({ title, minutes, ...config }, source, autoMinutes);
    if (!id || location.hash !== origin) return false;
    go((config.mode === 'retry' ? 'retry/' : 'test/') + id);
    return true;
  } catch (e) {
    if (e.status !== 401 && e.status !== 423) {
      const ru = getState().profile.lang === 'ru';
      alert(e.status === 422 ? (ru ? 'Нет заданий по этим фильтрам.' : 'No matching questions.') : e.message);
    }
    return false;
  } finally { starting = false; }
}

export function startHomework(a, groupId) {
  const p = a.practice;
  if (!p?.qids?.length) return false;
  return launch(a.title, p.qids, {
    mode: 'homework', assignmentId: a.id, groupId: groupId ?? a.groupId, minutes: p.minutes || null,
    timed: !!p.minutes,
  });
}

export function startDiagnostic(title) {
  return launch(title, { kind: 'diagnostic' }, { mode: 'diagnostic', minutes: 30, timed: true });
}
