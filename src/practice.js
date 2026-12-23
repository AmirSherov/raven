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

export const PRESETS = [
  { title: 'Full-length practice', desc: 'Reading & Writing 54 + Math 44 · 2 h 14 min', cfg: { section: 'full', rwCount: 54, mathCount: 44, minutes: 134 } },
  { title: 'Half test', desc: 'One module each · 27 + 22 questions · 67 min', cfg: { section: 'full', rwCount: 27, mathCount: 22, minutes: 67 } },
  { title: 'Reading & Writing module', desc: '27 questions · 32 min', cfg: { section: 'rw', count: 27, minutes: 32 } },
  { title: 'Math module', desc: '22 questions · 35 min', cfg: { section: 'math', count: 22, minutes: 35 } },
];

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

/** One of the numbered, non-overlapping full tests. */
export function startForm(number, t, { timed = true, ...extra } = {}) {
  const title = t('Practice test {n}', { n: number });
  const cfg = { ...PRESETS[0].cfg, formNumber: number, timed, title, level: 'all', region: 'all', source: 'all', ...extra };
  if (!timed) cfg.minutes = null;
  return launch(title, { kind: 'form', number }, cfg);
}

/** The first numbered test this student has not opened yet, or null when all are used. */
export function nextForm({ sessions, learning } = getState()) {
  const used = new Set(sessions.map((s) => s.config.formNumber));
  for (let n = 1; n <= learning.formCount; n++) if (!used.has(n)) return n;
  return null;
}

/**
 * Retry questions with the answers hidden. `prev` holds the wrong answer (null = left blank) of each open mistake;
 * questions missing from it were already fixed and are back for spaced review.
 */
export function startSecondChance(qids, prev, title, extra = {}) {
  return launch(title, qids, { mode: 'retry', prev, ...extra });
}

export function startReview(ids, title, extra) {
  const { mistakes } = getState();
  return startSecondChance(ids, Object.fromEntries(ids.filter((q) => mistakes[q]).map((q) => [q, mistakes[q].response ?? null])), title, extra);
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
