import { useSyncExternalStore } from 'react';
import { api, ApiError, clearTokens, getTokens, setAuthLostHandler, setTokens, TOKENS_STORAGE_KEY } from './api';
import { getQuestion, setQuestions } from './data/bank';
import { refreshOverview } from './pages/classes/classesState';

// ---------------------------------------------------------------------------
// Client state mirrors the server database. Every change is applied locally first (instant UI) and then
// written to the API through a serial queue, so the order of writes is preserved and nothing is lost on a
// flaky connection. The server re-grades answers and tests; it is the source of truth.
// ---------------------------------------------------------------------------

const today = () => new Date().toISOString().slice(0, 10);
const LANG_KEY = 'raven-lang';
const THEME_KEY = 'raven-theme';
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* ignore */ } };

function defaultExamDate() {
  const d = new Date(); d.setDate(d.getDate() + 90);
  return d.toISOString().slice(0, 10);
}

const guessLang = () => lsGet(LANG_KEY) || ((navigator.language || '').toLowerCase().startsWith('ru') ? 'ru' : 'en');

const EMPTY = () => ({
  phase: 'boot', // boot → anon | ready
  user: null,    // { id, email, name, role, avatarUrl, createdAt }
  profile: { name: '', goal: 1500, examDate: defaultExamDate(), region: 'US', lang: guessLang(), theme: lsGet(THEME_KEY) || undefined, dailyGoal: 20 },
  attempts: {},
  bookmarks: {}, // qid -> { note, at }  // qid -> { count, correctCount, last, lastAt }
  mistakes: {},  // qid -> { response, at }
  sessions: [],
  activity: [],  // ISO dates with practice
  sync: { pending: 0, error: null },
});

let state = EMPTY();
const listeners = new Set();

function set(updater) {
  state = typeof updater === 'function' ? updater(state) : { ...state, ...updater };
  listeners.forEach((l) => l());
}

export function useStore(selector = (s) => s) {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => selector(state));
}
export const getState = () => state;

// ---------- server write queue ----------
const queue = [];
let accountEpoch = 0, writeFailures = 0;
let running = false;
let idleWaiters = [];
const keyed = new Map(); // key -> { timer, run } — coalesces rapid edits (typing, sliders)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const setSync = (patch) => set((s) => ({ ...s, sync: { ...s.sync, ...patch } }));

async function runTask(task) {
  const epoch = accountEpoch;
  for (let attempt = 0; ; attempt++) {
    if (epoch !== accountEpoch) return;
    try { await task(); if (epoch !== accountEpoch) return; setSync({ error: null }); return; }
    catch (e) {
      if (epoch !== accountEpoch) return;
      if (e instanceof ApiError && e.status === 0 && attempt < 6) { setSync({ error: 'offline' }); await sleep(Math.min(1000 * 2 ** attempt, 15000)); continue; }
      if (e instanceof ApiError && e.status === 401) return; // signed out: nothing to save to
      writeFailures++;
      console.warn('Save failed', e);
      setSync({ error: e instanceof ApiError && e.status === 0 ? 'offline' : 'failed' });
      if (task !== fetchState && e instanceof ApiError && e.status >= 400 && e.status < 500) resync(); // our copy disagrees with the server: reload it
      return;
    }
  }
}

async function pump() {
  if (running) return;
  running = true;
  while (queue.length) {
    const task = queue.shift();
    await runTask(task);
    setSync({ pending: queue.length + keyed.size });
  }
  running = false;
  idleWaiters.forEach((r) => r()); idleWaiters = [];
}

function enqueue(task) {
  queue.push(task);
  setSync({ pending: queue.length + (running ? 1 : 0) });
  pump();
}

function schedule(key, run, delay = 400) {
  const prev = keyed.get(key);
  if (prev) clearTimeout(prev.timer);
  const entry = { run, timer: setTimeout(() => flushKey(key), delay) };
  keyed.set(key, entry);
  setSync({ pending: queue.length + keyed.size + (running ? 1 : 0) });
}

function flushKey(key) {
  const e = keyed.get(key);
  if (!e) return;
  clearTimeout(e.timer); keyed.delete(key);
  keyedBodies.delete(key);
  if (key === 'profile') profileDirty = {};
  enqueue(e.run);
}

/** Resolves once every queued/debounced write has reached the server. */
export function flushWrites() {
  [...keyed.keys()].forEach(flushKey);
  if (!running && !queue.length) return Promise.resolve();
  return new Promise((r) => idleWaiters.push(r));
}

window.addEventListener('beforeunload', (e) => {
  if (keyed.size || queue.length || running) { [...keyed.keys()].forEach(flushKey); e.preventDefault(); e.returnValue = ''; }
});
window.addEventListener('online', () => { if (state.phase === 'ready' && state.sync.error) resync(); });

// ---------- auth & bootstrap ----------
function applyServerState(data) {
  const u = data.user;
  if (data.activeExam) setQuestions([]);
  set((s) => ({
    ...s, phase: 'ready', activeExam: data.activeExam || null,
    user: { id: u.id, email: u.email, name: u.name, role: u.role, avatarUrl: u.avatarUrl, createdAt: u.createdAt },
    profile: profileFromUser(u, s.profile),
    attempts: data.attempts || {}, mistakes: data.mistakes || {}, sessions: data.sessions || [], activity: data.activity || [], bookmarks: data.bookmarks || {},
  }));
  lsSet(LANG_KEY, state.profile.lang);
  lsSet(THEME_KEY, state.profile.theme);
}

function profileFromUser(u, prev) {
  const p = u.profile;
  return { name: u.name, goal: p.goal, examDate: p.examDate || prev.examDate || defaultExamDate(), region: p.region, lang: p.lang, theme: p.theme || undefined, dailyGoal: p.dailyGoal || 20, tutorMode: p.tutorMode, tutorProvider: p.tutorProvider, onboardingDraft: p.onboardingDraft, onboarded: p.onboarded !== false };
}

async function loadBank() {
  const data = await api.get('/questions');
  setQuestions(data.questions);
}

async function bootstrap() {
  const epoch = accountEpoch;
  const data = await api.get('/me/state');
  if (epoch !== accountEpoch) return;
  if (data.activeExam) return applyServerState(data);
  await loadBank();
  if (epoch === accountEpoch) applyServerState(data);
}

// Reload the server's view once all pending writes are done (never overwrite unsent local edits).
export function resync() {
  if (state.phase !== 'ready') return;
  enqueue(fetchState);
}

async function fetchState() {
  const data = await api.get('/me/state');
  if (!keyed.size && !queue.length) applyServerState(data);
}

function toAnon() {
  accountEpoch++; keyedBodies.clear(); profileDirty = {};
  keyed.forEach((e) => clearTimeout(e.timer)); keyed.clear(); queue.length = 0;
  setQuestions([]);
  const lang = state.profile.lang;
  state = { ...EMPTY(), phase: 'anon', profile: { ...EMPTY().profile, lang } };
  listeners.forEach((l) => l());
}

window.addEventListener('storage', (e) => {
  if (e.key !== TOKENS_STORAGE_KEY) return;
  if (e.newValue !== lsGet(TOKENS_STORAGE_KEY)) return;
  const current = getTokens();
  if (!e.newValue) { clearTokens(); return toAnon(); }
  if (!current) return;
  if (current.userId !== state.user?.id) {
    toAnon();
    initAuth();
  }
});

export async function initAuth() {
  setAuthLostHandler(toAnon);
  if (!getTokens()) { toAnon(); return; }
  const epoch = accountEpoch;
  try { await bootstrap(); }
  catch (e) {
    if (epoch !== accountEpoch) return;
    if (e instanceof ApiError && e.status === 0) { set({ phase: 'offline' }); return; }
    if (e instanceof ApiError && e.status === 401) { clearTokens(); toAnon(); return; }
    console.error(e); set({ phase: 'offline' });
  }
}

async function authenticate(path, body) {
  const data = await api.post(path, body, { auth: false });
  setTokens(data);
  await initAuth();
}
export const login = (email, password) => authenticate('/auth/login', { email, password });
export const register = (name, email, password) => authenticate('/auth/register', { name, email, password, lang: state.profile.lang });

export async function logout() {
  const epoch = accountEpoch;
  await flushWrites();
  if (accountEpoch !== epoch) return;
  const t = getTokens();
  if (t) await api.post('/auth/logout', { refreshToken: t.refreshToken }, { auth: false }).catch(() => {});
  clearTokens();
  toAnon();
}

export async function logoutEverywhere() {
  const epoch = accountEpoch;
  await flushWrites();
  if (accountEpoch !== epoch) return;
  await api.post('/auth/logout-all');
  clearTokens();
  toAnon();
}

export async function saveSettings(body) {
  const epoch = accountEpoch;
  await flushWrites();
  if (accountEpoch !== epoch) return;
  const user = await api.patch('/me', body);
  const profile = profileFromUser(user, state.profile);
  lsSet(LANG_KEY, profile.lang);
  lsSet(THEME_KEY, profile.theme);
  set({ profile, user: { ...state.user, name: user.name } });
}

export async function changePassword(currentPassword, newPassword) {
  const data = await api.post('/auth/change-password', { currentPassword, newPassword });
  setTokens(data);
}

export async function deleteAccount(password) {
  await api.post('/me/delete', { password });
  clearTokens();
  toAnon();
}

export async function uploadAvatar(file) {
  const form = new FormData(); form.append('file', file);
  const u = await api.upload('/me/avatar', form);
  set((s) => ({ ...s, user: { ...s.user, avatarUrl: u.avatarUrl } }));
}
export async function removeAvatar() {
  const u = await api.del('/me/avatar');
  set((s) => ({ ...s, user: { ...s.user, avatarUrl: u.avatarUrl } }));
}

// ---------- profile ----------
let profileDirty = {};
export function updateProfile(patch) {
  set((s) => ({ ...s, profile: { ...s.profile, ...patch }, user: s.user && patch.name != null ? { ...s.user, name: patch.name } : s.user }));
  if ('lang' in patch) lsSet(LANG_KEY, patch.lang);
  if ('theme' in patch) lsSet(THEME_KEY, patch.theme);
  if (state.phase !== 'ready') return;
  profileDirty = { ...profileDirty, ...patch };
  const d = profileDirty;
  schedule('profile', async () => {
    const body = {};
    for (const k of ['goal', 'examDate', 'region', 'lang', 'dailyGoal']) if (k in d && d[k]) body[k] = d[k];
    for (const k of ['tutorMode', 'tutorProvider', 'onboardingDraft']) if (k in d) body[k] = d[k];
    if ('theme' in d) body.theme = d.theme || null;
    if ('onboarded' in d) body.onboarded = !!d.onboarded;
    if ('name' in d && d.name.trim()) body.name = d.name.trim();
    if (Object.keys(body).length) await api.patch('/me', body);
  }, 600);
}

// Theme: the saved choice, or the device setting until the student picks one.
const systemTheme = () => (window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
export const resolveTheme = (profile) => profile.theme || systemTheme();
export function setTheme(theme) { updateProfile({ theme }); }
export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f5f5f7' : '#000000');
}

// ---------- practice ledger ----------
function markActive(s) {
  const t = today();
  return s.activity.includes(t) ? s.activity : [...s.activity, t].slice(-400);
}

export async function recordAnswer(qid, response) {
  const { correct, attempt, mistake } = await api.post('/progress/answer?ledger=true', { questionId: qid, response: response ?? null });
  set((s) => {
    const mistakes = { ...s.mistakes };
    if (mistake) mistakes[qid] = mistake;
    else delete mistakes[qid];
    const day = new Date(attempt.lastAt).toISOString().slice(0, 10);
    const activity = s.activity.includes(day) ? s.activity : [...s.activity, day].slice(-400);
    return { ...s, attempts: { ...s.attempts, [qid]: attempt }, mistakes, activity };
  });
  return correct;
}

// ---------- sessions ----------
const newId = () => 's' + [...crypto.getRandomValues(new Uint8Array(7))].map((b) => b.toString(16).padStart(2, '0')).join('');

export function createSession(config, qids) {
  const id = newId();
  const now = Date.now();
  const session = { id, config, qids, answers: {}, flagged: [], eliminated: {}, times: {}, current: 0, elapsed: 0, status: 'in_progress', stage: null, score: null, startedAt: now, updatedAt: now };
  set((s) => ({ ...s, sessions: [session, ...s.sessions].slice(0, 200), activity: markActive(s) }));
  enqueue(() => api.post('/sessions', { id, config, qids }));
  return id;
}

const mapSession = (id, fn) => set((s) => ({ ...s, sessions: s.sessions.map((x) => (x.id === id ? fn(x) : x)) }));

// Navigation/timer/stage changes. Other fields (status, finishedAt) are server-owned and set by finishSession.
export function updateSession(id, patch) {
  mapSession(id, (x) => ({ ...x, ...patch, updatedAt: Date.now() }));
  const body = {};
  for (const k of ['current', 'elapsed', 'stage', 'moduleState', 'highlights']) if (k in patch && patch[k] != null) body[k] = patch[k];
  if (!Object.keys(body).length) return;
  const key = 'sess:' + id;
  const merged = { ...(keyedBodies.get(key) || {}), ...body };
  keyedBodies.set(key, merged);
  schedule(key, () => api.patch('/sessions/' + id, merged), 1500);
}
const keyedBodies = new Map();

function patchQuestion(id, qid, body) {
  const key = `q:${id}:${qid}`;
  const merged = { ...(keyedBodies.get(key) || {}), ...body };
  keyedBodies.set(key, merged);
  schedule(key, () => api.put(`/sessions/${id}/questions/${qid}`, merged), 350);
}

// Merge into nested session maps against the latest state (never a stale render closure).
export function setSessionAnswer(id, qid, value) {
  mapSession(id, (x) => ({ ...x, answers: { ...x.answers, [qid]: value }, updatedAt: Date.now() }));
  patchQuestion(id, qid, { answer: value === '' || value == null ? null : String(value) });
}
/** Adds seconds the student spent on one question (sent as a cumulative total, so retries never double-count). */
export function addQuestionTime(id, qid, secs) {
  if (!(secs > 0)) return;
  const cur = state.sessions.find((x) => x.id === id);
  if (!cur || cur.status !== 'in_progress') return;
  const total = Math.min(6 * 3600, Math.round((cur.times?.[qid] || 0) + secs));
  mapSession(id, (x) => ({ ...x, times: { ...(x.times || {}), [qid]: total } }));
  patchQuestion(id, qid, { timeSpent: total });
}
export function toggleSessionFlag(id, qid) {
  const cur = state.sessions.find((x) => x.id === id);
  if (!cur) return;
  const flagged = !cur.flagged.includes(qid);
  mapSession(id, (x) => ({ ...x, flagged: flagged ? [...x.flagged, qid] : x.flagged.filter((f) => f !== qid) }));
  patchQuestion(id, qid, { flagged });
}
export function toggleEliminated(id, qid, i) {
  const cur = state.sessions.find((x) => x.id === id);
  if (!cur) return;
  const set1 = new Set(cur.eliminated?.[qid] || []);
  set1.has(i) ? set1.delete(i) : set1.add(i);
  const list = [...set1].sort();
  mapSession(id, (x) => ({ ...x, eliminated: { ...x.eliminated, [qid]: list } }));
  patchQuestion(id, qid, { eliminated: list });
}

export function deleteSession(id) {
  set((s) => ({ ...s, sessions: s.sessions.filter((x) => x.id !== id) }));
  enqueue(() => api.del('/sessions/' + id));
}

// Wait for pending answers and display only the grade returned by the server.
export async function finishSession(id, { stage } = {}) {
  const epoch = accountEpoch;
  const failures = writeFailures;
  await flushWrites();
  if (epoch !== accountEpoch || failures !== writeFailures || state.sync.error) throw new Error('Save failed');
  const session = state.sessions.find((x) => x.id === id);
  if (!session || session.status === 'done') return;
  const done = await api.post(`/sessions/${id}/finish`, { elapsed: session.elapsed, stage });
  mapSession(id, () => done);
  resync();
  if (session.config.assignmentId) refreshOverview(true);
}

export async function resetAll() {
  const epoch = accountEpoch;
  await flushWrites();
  if (accountEpoch !== epoch) return;
  await api.del('/me/progress');
  set((s) => ({ ...s, attempts: {}, mistakes: {}, sessions: [], activity: [] }));
  resync();
}

// ---------- bookmarks ----------
export function toggleBookmark(qid) {
  const on = !!state.bookmarks[qid];
  set((s) => {
    const bookmarks = { ...s.bookmarks };
    if (on) delete bookmarks[qid]; else bookmarks[qid] = { note: '', at: Date.now() };
    return { ...s, bookmarks };
  });
  enqueue(() => (on ? api.del('/bookmarks/' + encodeURIComponent(qid)) : api.put('/bookmarks/' + encodeURIComponent(qid), { note: '' })));
  return !on;
}

export function setBookmarkNote(qid, note) {
  set((s) => ({ ...s, bookmarks: { ...s.bookmarks, [qid]: { at: Date.now(), ...s.bookmarks[qid], note } } }));
  schedule('bm:' + qid, () => api.put('/bookmarks/' + encodeURIComponent(qid), { note: (state.bookmarks[qid]?.note || '').slice(0, 4000) }), 700);
}

// ---------- derived ----------
const DAY_MS = 86400000;
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** Distinct questions answered since local midnight (bank checks and finished tests). */
export function answeredToday(attempts) {
  const from = startOfToday();
  let n = 0;
  for (const a of Object.values(attempts)) if (a.lastAt >= from) n++;
  return n;
}

/** Answers per day for the last `days` days (oldest first), from the per-question ledger. */
export function answersByDay(attempts, days = 14) {
  const from = startOfToday() - (days - 1) * DAY_MS;
  const out = Array.from({ length: days }, (_, i) => ({ day: from + i * DAY_MS, n: 0 }));
  for (const a of Object.values(attempts)) {
    if (!a.lastAt || a.lastAt < from) continue;
    const i = Math.floor((a.lastAt - from) / DAY_MS);
    if (out[i]) out[i].n++;
  }
  return out;
}

const DIFF_W = { easy: 0.8, medium: 1, hard: 1.25 };

/**
 * Predicted SAT score with an honest range. Blends recent full/half tests with bank accuracy
 * (difficulty-weighted); the range narrows as evidence grows.
 */
export function estimateScore(attempts, sessions) {
  const sec = { rw: { w: 0, c: 0, n: 0 }, math: { w: 0, c: 0, n: 0 } };
  for (const [qid, a] of Object.entries(attempts)) {
    const q = getQuestion(qid) || a.examMeta; if (!q) continue;
    const w = DIFF_W[q.difficulty] || 1;
    const p = sec[q.section]; p.w += w; p.n += 1; if (a.last) p.c += w;
  }
  const fromBank = (p) => (p.n >= 5 ? 200 + 600 * Math.min(1, p.c / p.w) : null);
  const tests = sessions.filter((x) => x.status === 'done' && x.score && x.config.mode !== 'retry' && x.qids.length >= 20)
    .sort((a, b) => b.finishedAt - a.finishedAt).slice(0, 3);
  const testAvg = (k) => { const v = tests.map((x) => x.score[k]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const part = (k) => {
    const b = fromBank(sec[k]); const t = testAvg(k);
    if (b == null && t == null) return null;
    if (b == null) return t; if (t == null) return b;
    return t * 0.6 + b * 0.4;
  };
  const rw = part('rw'), math = part('math');
  if (rw == null && math == null) return null;
  const round10 = (v) => Math.round(v / 10) * 10;
  const r = round10(rw ?? math), m = round10(math ?? rw);
  const evidence = sec.rw.n + sec.math.n + tests.length * 60;
  const spread = Math.max(30, Math.round(140 - Math.sqrt(evidence) * 6) / 10 * 10);
  const total = r + m;
  return {
    total, rw: rw == null ? null : r, math: math == null ? null : m,
    low: Math.max(400, round10(total - spread)), high: Math.min(1600, round10(total + spread)),
    evidence, tests: tests.length, partial: rw == null || math == null,
  };
}

/** XP: 10 per correct answer, 3 per wrong one, 50 per finished test. Levels grow by 250 XP each. */
export function xpOf(attempts, sessions) {
  let xp = 0;
  for (const a of Object.values(attempts)) xp += a.correctCount * 10 + (a.count - a.correctCount) * 3;
  xp += sessions.filter((x) => x.status === 'done' && x.config.mode !== 'retry').length * 50;
  const level = Math.floor(Math.sqrt(xp / 125)) + 1;
  const base = 125 * (level - 1) ** 2, next = 125 * level ** 2;
  return { xp, level, into: xp - base, need: next - base };
}

/** Mistakes at least a day old: due for a spaced second look (recall works best after a short gap). */
export function dueMistakes(mistakes) {
  const now = Date.now();
  return Object.entries(mistakes).filter(([, m]) => now - m.at >= DAY_MS).map(([qid]) => qid);
}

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
    const q = getQuestion(qid) || a.examMeta; if (!q) continue;
    const s = (out[q.skill] ||= { attempted: 0, correct: 0, answers: 0, correctAnswers: 0 });
    s.attempted += 1;
    if (a.last) s.correct += 1;
    s.answers += a.count; s.correctAnswers += a.correctCount;
  }
  return out;
}
