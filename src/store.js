import { useSyncExternalStore } from 'react';
import { getQuestion, isCorrect } from './data/bank';

const KEY = 'raven-sat-v1';
const today = () => new Date().toISOString().slice(0, 10);

const DEFAULT = {
  profile: { name: 'Student', goal: 1500, examDate: defaultExamDate(), region: 'US' },
  attempts: {},   // qid -> { correct, count, last, lastAt }
  mistakes: {},   // qid -> { response, at }
  sessions: [],   // practice tests
  activity: [],   // ISO dates with practice
  tutor: [],      // chat history
};

function defaultExamDate() {
  const d = new Date(); d.setDate(d.getDate() + 90);
  return d.toISOString().slice(0, 10);
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const s = JSON.parse(raw);
    return { ...DEFAULT, ...s, profile: { ...DEFAULT.profile, ...s.profile } };
  } catch { return DEFAULT; }
}

let state = load();
const listeners = new Set();

function set(updater) {
  state = typeof updater === 'function' ? updater(state) : { ...state, ...updater };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('Could not save progress', e); }
  listeners.forEach((l) => l());
}

export function useStore(selector = (s) => s) {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => selector(state));
}
export const getState = () => state;

// ---------- actions ----------
export function updateProfile(patch) { set((s) => ({ ...s, profile: { ...s.profile, ...patch } })); }

// Theme: the saved choice, or the device setting until the student picks one.
const systemTheme = () => (window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
export const resolveTheme = (profile) => profile.theme || systemTheme();
export function setTheme(theme) { updateProfile({ theme }); }
export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f5f5f7' : '#000000');
}

function markActive(s) {
  const t = today();
  return s.activity.includes(t) ? s.activity : [...s.activity, t].slice(-400);
}

// Record an answer to the attempts/mistakes ledger.
export function recordAnswer(qid, response) {
  const q = getQuestion(qid);
  if (!q) return false;
  const ok = isCorrect(q, response);
  set((s) => {
    const prev = s.attempts[qid] || { count: 0, correctCount: 0 };
    const attempts = { ...s.attempts, [qid]: { count: prev.count + 1, correctCount: prev.correctCount + (ok ? 1 : 0), last: ok, lastAt: Date.now() } };
    const mistakes = { ...s.mistakes };
    if (ok) delete mistakes[qid]; else mistakes[qid] = { response, at: Date.now() };
    return { ...s, attempts, mistakes, activity: markActive(s) };
  });
  return ok;
}

export function createSession(config, qids) {
  const id = 's' + Date.now().toString(36);
  const session = {
    id, config, qids, answers: {}, flagged: [], eliminated: {}, current: 0,
    elapsed: 0, status: 'in_progress', startedAt: Date.now(), updatedAt: Date.now(),
  };
  set((s) => ({ ...s, sessions: [session, ...s.sessions].slice(0, 200), activity: markActive(s) }));
  return id;
}

export function updateSession(id, patch) {
  set((s) => ({ ...s, sessions: s.sessions.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: Date.now() } : x)) }));
}

// Merge into nested session maps against the latest state (never a stale render closure).
export function setSessionAnswer(id, qid, value) {
  set((s) => ({ ...s, sessions: s.sessions.map((x) => (x.id === id ? { ...x, answers: { ...x.answers, [qid]: value }, updatedAt: Date.now() } : x)) }));
}
export function toggleSessionFlag(id, qid) {
  set((s) => ({ ...s, sessions: s.sessions.map((x) => (x.id === id ? { ...x, flagged: x.flagged.includes(qid) ? x.flagged.filter((f) => f !== qid) : [...x.flagged, qid] } : x)) }));
}
export function toggleEliminated(id, qid, i) {
  set((s) => ({
    ...s,
    sessions: s.sessions.map((x) => {
      if (x.id !== id) return x;
      const cur = new Set(x.eliminated?.[qid] || []);
      cur.has(i) ? cur.delete(i) : cur.add(i);
      return { ...x, eliminated: { ...x.eliminated, [qid]: [...cur] } };
    }),
  }));
}

export function deleteSession(id) {
  set((s) => ({ ...s, sessions: s.sessions.filter((x) => x.id !== id) }));
}

const WEIGHT = { easy: 1, medium: 1.3, hard: 1.6 };

export function scoreSession(session) {
  const per = { rw: { got: 0, tot: 0, n: 0, c: 0 }, math: { got: 0, tot: 0, n: 0, c: 0 } };
  for (const qid of session.qids) {
    const q = getQuestion(qid); if (!q) continue;
    const w = WEIGHT[q.difficulty];
    const ok = isCorrect(q, session.answers[qid]);
    const p = per[q.section];
    p.tot += w; p.n += 1;
    if (ok) { p.got += w; p.c += 1; }
  }
  const scaled = (p) => (p.n ? Math.round((200 + 600 * (p.got / p.tot)) / 10) * 10 : null);
  const rw = scaled(per.rw), math = scaled(per.math);
  // Single-section tests project the other section at the same level.
  const total = rw == null && math == null ? 400 : (rw ?? math) + (math ?? rw);
  return { rw, math, total, correct: per.rw.c + per.math.c, count: per.rw.n + per.math.n };
}

export function finishSession(id) {
  const session = state.sessions.find((x) => x.id === id);
  if (!session) return;
  // Retry (second-chance) sessions only update the ledger; they don't count toward score history.
  for (const qid of session.qids) recordAnswer(qid, session.answers[qid]);
  const score = scoreSession(session);
  updateSession(id, { status: 'done', finishedAt: Date.now(), score });
}

export function addTutorMessage(msg) {
  // Keep screenshots only on the newest few messages so localStorage doesn't fill up.
  set((s) => {
    const list = [...s.tutor, { ...msg, at: Date.now() }].slice(-60);
    return { ...s, tutor: list.map((m, i) => (i < list.length - 4 && m.image ? { ...m, image: undefined, text: m.text + ' [screenshot]' } : m)) };
  });
}
export function clearTutor() { set((s) => ({ ...s, tutor: [] })); }

export function resetAll() { set(DEFAULT); }

// ---------- derived ----------
export function streak(activity) {
  const set1 = new Set(activity);
  let n = 0;
  const d = new Date();
  if (!set1.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
  while (set1.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export function bestStreak(activity) {
  const days = [...new Set(activity)].sort();
  let best = 0, cur = 0, prev = null;
  for (const day of days) {
    const t = new Date(day).getTime();
    cur = prev !== null && t - prev === 86400000 ? cur + 1 : 1;
    best = Math.max(best, cur); prev = t;
  }
  return best;
}

export function daysUntil(dateStr) {
  const t = new Date(dateStr + 'T00:00:00').getTime();
  const now = new Date(); now.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((t - now.getTime()) / 86400000));
}

// Skill-level accuracy across every attempted question.
export function skillStats(attempts) {
  const out = {};
  for (const [qid, a] of Object.entries(attempts)) {
    const q = getQuestion(qid); if (!q) continue;
    const s = (out[q.skill] ||= { attempted: 0, correct: 0, answers: 0, correctAnswers: 0 });
    s.attempted += 1;
    if (a.last) s.correct += 1;
    s.answers += a.count; s.correctAnswers += a.correctCount;
  }
  return out;
}
