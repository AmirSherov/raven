import { useEffect, useState, useSyncExternalStore } from 'react';
import { api, ApiError, clearTokens, getTokens, setAuthLostHandler, setTokens, TOKENS_STORAGE_KEY } from './api';
import { getQuestion, setQuestions, cacheQuestions } from './data/bank';
import { refreshOverview } from './pages/classes/classesState';

// The server owns grades, practice selection and progress. Debounce edits while
// the tab is open. Only locale, appearance and the sign-in marker survive locally.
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

// Broadcast only invalidations. Each tab fetches its own authenticated snapshot.
const changes = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('raven-progress') : null;
const announce = () => {
  if (state.user) changes?.postMessage({ user: state.user.id });
};
let refreshTimer;
function refreshAfterChange() {
  clearTimeout(refreshTimer);
  const epoch = accountEpoch;
  refreshTimer = setTimeout(() => {
    if (epoch !== accountEpoch || state.phase !== 'ready' || state.activeExam) return;
    if (/^#\/(test|retry|exam)\//.test(location.hash)) return;
    if (running || keyed.size) return refreshAfterChange();
    resync();
  }, 450);
}
changes?.addEventListener('message', ({ data }) => {
  if (state.user && data?.user === state.user.id) refreshAfterChange();
});
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > 60000) refreshAfterChange();
});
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
    try {
      await task();
      if (epoch !== accountEpoch) return;
      if (task !== fetchState) announce();
      setSync({ error: null });
      return;
    }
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
    ...s, learning: data.learning, phase: 'ready', activeExam: data.activeExam || null,
    user: { id: u.id, email: u.email, name: u.name, role: u.role, avatarUrl: u.avatarUrl, createdAt: u.createdAt },
    profile: profileFromUser(u, s.profile),
    attempts: data.attempts || {}, mistakes: data.mistakes || {}, sessions: data.sessions || [], activity: data.activity || [], bookmarks: data.bookmarks || {},
  }));
  lsSet(LANG_KEY, state.profile.lang);
  lsSet(THEME_KEY, state.profile.theme);
}

function profileFromUser(u, prev) {
  const p = u.profile;
  return { name: u.name, goal: p.goal, examDate: p.examDate || prev.examDate || defaultExamDate(), region: p.region, lang: p.lang, theme: p.theme || undefined, dailyGoal: p.dailyGoal || 20, scoreCollapsed: p.scoreCollapsed, tutorContext: p.tutorContext, tutorMode: p.tutorMode, tutorProvider: p.tutorProvider, onboardingDraft: p.onboardingDraft, onboarded: p.onboarded !== false };
}

export async function loadQuestions(ids) {
  const missing = [...new Set(ids)].filter(id => id && !getQuestion(id));
  const epoch = accountEpoch;
  for (let i = 0; i < missing.length; i += 500) {
    const { questions } = await api.post('/questions/batch', missing.slice(i, i + 500));
    if (accountEpoch !== epoch || state.activeExam) return;
    cacheQuestions(questions);
  }
}

export function useQuestions(ids) {
  const key = JSON.stringify(ids);
  const [, render] = useState(0);
  useEffect(() => {
    let active = true;
    const wanted = JSON.parse(key);
    if (wanted.some(id => !getQuestion(id))) {
      loadQuestions(wanted).then(() => { if (active) render(n => n + 1); }).catch(() => {});
    }
    return () => { active = false; };
  }, [key]);
  return ids.map(getQuestion).filter(Boolean);
}

async function hydrate(data) {
  if (data.activeExam) return;
  await loadQuestions([...data.sessions.flatMap(s => s.qids), ...Object.keys(data.bookmarks), ...Object.keys(data.mistakes), ...data.learning.due]);
}

async function bootstrap() {
  const epoch = accountEpoch;
  const data = await api.get('/me/state');
  if (epoch !== accountEpoch) return;
  if (data.activeExam) return applyServerState(data);
  await hydrate(data);
  if (epoch === accountEpoch) applyServerState(data);
}

// Reload the server's view once all pending writes are done (never overwrite unsent local edits).
export function resync() {
  if (state.phase !== 'ready') return;
  if (!queue.includes(fetchState)) enqueue(fetchState);
}

async function fetchState() {
  const epoch = accountEpoch;
  const data = await api.get('/me/state');
  if (!keyed.size && !queue.length) {
    await hydrate(data);
    if (epoch === accountEpoch && !keyed.size && !queue.length) applyServerState(data);
  }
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
  announce();
  if ('examDate' in body || 'dailyGoal' in body) resync();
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
    for (const k of ['tutorMode', 'tutorProvider', 'onboardingDraft', 'scoreCollapsed']) if (k in d) body[k] = d[k];
    if ('theme' in d) body.theme = d.theme || null;
    if ('onboarded' in d) body.onboarded = !!d.onboarded;
    if ('name' in d && d.name.trim()) body.name = d.name.trim();
    if (Object.keys(body).length) await api.patch('/me', body);
    if ('examDate' in body || 'dailyGoal' in body) resync();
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
export async function recordAnswer(qid, response) {
  const { correct, attempt, mistake } = await api.post('/progress/answer?ledger=true', { questionId: qid, response: response ?? null });
  set((s) => {
    const mistakes = { ...s.mistakes };
    if (mistake) mistakes[qid] = mistake;
    else delete mistakes[qid];
    return { ...s, attempts: { ...s.attempts, [qid]: attempt }, mistakes };
  });
  resync();
  announce();
  return correct;
}

// ---------- sessions ----------
// Only a successfully persisted session can enter the runner.
export async function createSession(config, source, autoMinutes = false) {
  const epoch = accountEpoch;
  await flushWrites();
  if (epoch !== accountEpoch) return null;
  const input = Array.isArray(source) ? { qids: source } : { selection: source };
  const session = await api.post('/sessions', { config, ...input, autoMinutes });
  await loadQuestions(session.qids);
  if (epoch !== accountEpoch) return null;
  set(s => ({ ...s, sessions: [session, ...s.sessions].slice(0, 200) }));
  announce();
  return session.id;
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
  enqueue(async () => { await api.del('/sessions/' + id); resync(); });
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
  announce();
  resync();
  if (session.config.assignmentId) refreshOverview(true);
}

/** Close module `index` of an adaptive test: the server grades it and returns the test with its second module chosen. */
export async function finishModule(id, index) {
  const epoch = accountEpoch;
  const failures = writeFailures;
  await flushWrites();
  if (epoch !== accountEpoch || failures !== writeFailures || state.sync.error) throw new Error('Save failed');
  const next = await api.post(`/sessions/${id}/modules/${index}/finish`);
  await loadQuestions(next.qids);
  if (epoch !== accountEpoch) return;
  mapSession(id, () => next);
}

export async function resetAll() {
  const epoch = accountEpoch;
  await flushWrites();
  if (accountEpoch !== epoch) return;
  await api.del('/me/progress');
  announce();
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

// Live preview for the unsaved onboarding date.
export function daysUntil(dateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((new Date(dateStr + 'T00:00:00') - today) / 86400000));
}
