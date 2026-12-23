// The signed-in student's study plan, shared by the dashboard, the sidebar badge and the Study Plan page.
import { useSyncExternalStore } from 'react';
import { api } from './api';
import { getState } from './store';
import { filteredSet, launch, nextForm, PRESETS, smartSet, startDiagnostic, startForm, startReview, testSet } from './practice';


let state = { data: null, at: 0, error: '' };
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
let inflight = null;

export function refreshPlan(force = false) {
  if (inflight || (!force && Date.now() - state.at < 30000)) return inflight;
  inflight = api.get('/plan').then((data) => { state = { data, at: Date.now(), error: '' }; emit(); })
    .catch((e) => { state = { ...state, error: e.message }; emit(); }).finally(() => { inflight = null; });
  return inflight;
}
export async function savePlan(settings) {
  const data = await api.put('/plan', settings);
  state = { data, at: Date.now(), error: '' }; emit();
  return data;
}
export async function rebuildPlan() {
  const data = await api.post('/plan/rebuild');
  state = { data, at: Date.now(), error: '' }; emit();
}
export async function deletePlan() { await api.del('/plan'); state = { data: { settings: null, tasks: [] }, at: Date.now(), error: '' }; emit(); }
export async function setTaskStatus(id, status) {
  await api.patch(`/plan/tasks/${id}`, { status });
  await refreshPlan(true);
}
export const clearPlan = () => { state = { data: null, at: 0, error: '' }; emit(); };
export const usePlan = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);

export const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const tasksOn = (data, day) => (data?.tasks || []).filter((t) => t.day === day);

/** Open the right practice for a plan task; finishing it checks the task off on the server. */
export function startTask(task, t) {
  const extra = { planTaskId: task.id };
  if (task.kind === 'skill') {
    const set = filteredSet({ skill: task.skill, difficulty: task.difficulty || 'all' }, task.count, true);
    return launch(t(task.title), set, { ...extra, mode: 'plan', autoMinutes: true });
  }
  if (task.kind === 'review') {
    // Questions due today come first, then the oldest open mistakes.
    const { mistakes, learning } = getState();
    const open = Object.entries(mistakes).sort((a, b) => a[1].at - b[1].at).map(([q]) => q);
    const ids = [...new Set([...learning.due, ...open])].slice(0, task.count);
    if (!ids.length) return launch(t('Smart drill'), smartSet(10), { ...extra, mode: 'smart' });
    return startReview(ids, t('Mistake review'), extra);
  }
  if (task.kind === 'test') {
    const full = task.count >= 90;
    const form = full && nextForm();
    if (form) return startForm(form, t, extra);
    const { cfg } = PRESETS[full ? 0 : 1];
    const run = { ...cfg, level: 'all', source: 'all', region: getState().profile.region || 'all', timed: true, title: t(task.title) };
    return launch(t(task.title), testSet(run), { ...run, ...extra });
  }
  return launch(t(task.title), smartSet(task.count || 10), { ...extra, mode: 'smart', autoMinutes: true });
}

/**
 * The one recommendation every screen agrees on: today's next plan task, then reviews that are due,
 * then the diagnostic for a new student, then a smart drill.
 */
export function nextAction(data, learning, t) {
  const task = tasksOn(data, todayIso()).find((x) => x.status === 'todo');
  if (task) {
    return { kind: 'task', task, title: t(task.title), info: t('{n} questions · ~{m} min', { n: task.count, m: task.minutes }), start: () => startTask(task, t) };
  }
  if (learning.due.length) {
    const ids = learning.due.slice(0, 10);
    return { kind: 'review', title: t('Mistake review'), info: t('{n} questions · ~{m} min', { n: ids.length, m: Math.ceil(ids.length * 1.5) }), start: () => startReview(ids, t('Mistake review')) };
  }
  if (!learning.total) return { kind: 'diagnostic', title: t('SAT diagnostic'), info: t('20 questions · 30 min'), start: () => startDiagnostic(t('SAT diagnostic')) };
  return { kind: 'smart', title: t('Smart drill'), info: t('10 questions · Untimed'), start: () => launch(t('Smart drill'), smartSet(), { mode: 'smart', timed: false }) };
}
