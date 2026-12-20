// Building practice sets from the bank: smart (weak-skill) drills, filtered drills, and launching them.
import { createSession, getState, skillStats } from './store';
import { allQuestions, filterQuestions } from './data/bank';
import { makeRng } from './data/rng';
import { go } from './router';

const rng = () => makeRng('p' + Date.now() + Math.random());

/** Prefer questions never answered, then ones answered wrong last time, then the rest. */
function freshFirst(pool, n, attempts) {
  const r = rng();
  const unseen = r.shuffle(pool.filter((q) => !attempts[q.id]));
  const wrong = r.shuffle(pool.filter((q) => attempts[q.id] && !attempts[q.id].last));
  const rest = r.shuffle(pool.filter((q) => attempts[q.id]?.last));
  return [...unseen, ...wrong, ...rest].slice(0, n);
}

/** Weakest skills first (accuracy with a confidence prior), as [{ id, pct, attempted }]. */
export function weakSkills(attempts, { section, domains } = {}) {
  const st = skillStats(attempts);
  const skills = [...new Set(allQuestions().filter((q) => (!section || section === 'all' || q.section === section) && (!domains || domains.includes(q.domain))).map((q) => q.skill))];
  return skills.map((id) => {
    const v = st[id] || { attempted: 0, correct: 0 };
    // Bayesian-ish: unseen skills sit at 60% so they get explored but proven-weak skills come first.
    const score = (v.correct + 3) / (v.attempted + 5);
    return { id, attempted: v.attempted, pct: v.attempted ? Math.round((v.correct / v.attempted) * 100) : null, score };
  }).sort((a, b) => a.score - b.score);
}

/**
 * Smart drill: spreads `count` questions over the 3 weakest skills (half / third / rest),
 * picking difficulty one notch above what the student handles in each skill.
 */
export function smartQids(count = 10, { section = 'all', domains } = {}) {
  const { attempts } = getState();
  const weak = weakSkills(attempts, { section, domains }).slice(0, 3);
  if (!weak.length) return [];
  const shares = weak.length === 1 ? [count] : weak.length === 2 ? [Math.ceil(count * 0.6), Math.floor(count * 0.4)] : [Math.ceil(count / 2), Math.ceil(count / 3)];
  if (weak.length === 3) shares.push(count - shares[0] - shares[1]);
  const out = [];
  weak.forEach((s, i) => {
    const level = s.pct == null || s.pct < 50 ? ['easy', 'medium'] : s.pct < 80 ? ['medium', 'hard'] : ['hard'];
    let pool = filterQuestions({ skill: s.id }).filter((q) => level.includes(q.difficulty));
    if (pool.length < shares[i]) pool = filterQuestions({ skill: s.id });
    out.push(...freshFirst(pool.filter((q) => !out.includes(q.id)), shares[i], attempts).map((q) => q.id));
  });
  return rng().shuffle(out);
}

export function filteredQids(filters, count) {
  const { attempts } = getState();
  return freshFirst(filterQuestions(filters), count, attempts).map((q) => q.id);
}

/** Create a session and open the test runner. Returns false when there is nothing to practice. */
export function launch(title, qids, { minutes = null, ...config } = {}) {
  if (!qids.length) return false;
  const id = createSession({ title, minutes, ...config }, qids);
  go('test/' + id);
  return true;
}

export const minutesFor = (qids) => {
  const by = new Map(allQuestions().map((q) => [q.id, q]));
  return Math.max(1, Math.round(qids.reduce((m, id) => m + (by.get(id)?.section === 'math' ? 1.6 : 1.2), 0)));
};

/** May the student see correct answers of this homework right after finishing? (mirrors the server's rule) */
export function homeworkReveals(a) {
  const mode = a.showAnswers || 'submit';
  if (mode === 'never') return false;
  if (mode === 'due') return !!a.dueAt && Date.now() >= a.dueAt;
  return true;
}

/** Run the question set attached to a homework assignment; finishing it auto-submits the homework. */
export function startHomework(a, groupId) {
  const p = a.practice;
  if (!p?.qids?.length) return false;
  const full = p.kind === 'full' || p.kind === 'half';
  return launch(a.title, p.qids, {
    mode: 'homework', assignmentId: a.id, groupId: groupId ?? a.groupId, minutes: p.minutes || null, timed: !!p.minutes,
    reveal: homeworkReveals(a), ...(full ? { section: 'full' } : {}),
  });
}

// ---------- diagnostic ----------
const DIAG_PATTERN = ['medium', 'easy', 'hard', 'medium'];

/** 10 Reading & Writing + 10 Math questions spread over every domain, mostly medium difficulty. */
export function diagnosticQids() {
  const { attempts } = getState();
  const r = rng();
  const out = [];
  for (const section of ['rw', 'math']) {
    const domains = r.shuffle([...new Set(allQuestions().filter((q) => q.section === section).map((q) => q.domain))]);
    const per = domains.map((_, i) => Math.floor(10 / domains.length) + (i < 10 % domains.length ? 1 : 0));
    domains.forEach((dom, di) => {
      for (let k = 0; k < per[di]; k++) {
        const level = DIAG_PATTERN[(di + k) % DIAG_PATTERN.length];
        let pool = filterQuestions({ section, domain: dom, difficulty: level }).filter((q) => !out.includes(q.id));
        if (!pool.length) pool = filterQuestions({ section, domain: dom }).filter((q) => !out.includes(q.id));
        const pick = freshFirst(pool, 1, attempts)[0];
        if (pick) out.push(pick.id);
      }
    });
  }
  return out;
}

export function startDiagnostic(title) {
  const qids = diagnosticQids();
  return launch(title, qids, { mode: 'diagnostic', minutes: 30, timed: true });
}
