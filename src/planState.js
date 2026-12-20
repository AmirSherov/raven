// The signed-in student's study plan, shared by the dashboard, the sidebar badge and the Study Plan page.
import { useSyncExternalStore } from 'react';
import { api } from './api';
import { getState } from './store';
import { filteredQids, launch, minutesFor, smartQids } from './practice';
import { startSecondChance } from './pages/Results';
import { buildTest } from './pages/Practice';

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
  const t = await api.patch(`/plan/tasks/${id}`, { status });
  if (state.data) { state = { ...state, data: { ...state.data, tasks: state.data.tasks.map((x) => (x.id === id ? t : x)) } }; emit(); }
}
export const clearPlan = () => { state = { data: null, at: 0, error: '' }; emit(); };
export const usePlan = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);

export const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const tasksOn = (data, day) => (data?.tasks || []).filter((t) => t.day === day);

/** Open the right practice for a plan task; finishing it checks the task off on the server. */
export function startTask(task, t) {
  const extra = { planTaskId: task.id };
  if (task.kind === 'skill') {
    const qids = filteredQids({ skill: task.skill, difficulty: task.difficulty || 'all' }, task.count);
    const fallback = qids.length >= Math.min(5, task.count) ? qids : filteredQids({ skill: task.skill }, task.count);
    return launch(t(task.title), fallback, { ...extra, mode: 'plan', minutes: minutesFor(fallback) });
  }
  if (task.kind === 'review') {
    const { mistakes } = getState();
    const ids = Object.entries(mistakes).sort((a, b) => a[1].at - b[1].at).slice(0, task.count).map(([q]) => q);
    if (!ids.length) return launch(t('Smart drill'), smartQids(10), { ...extra, mode: 'smart' });
    startSecondChance(ids, Object.fromEntries(ids.map((q) => [q, mistakes[q]?.response ?? null])), t('Mistake review'), extra);
    return true;
  }
  if (task.kind === 'test') {
    const full = task.count >= 90;
    const cfg = full ? { section: 'full', rwCount: 54, mathCount: 44, minutes: 134 } : { section: 'full', rwCount: 27, mathCount: 22, minutes: 67 };
    const run = { ...cfg, level: 'all', source: 'all', region: getState().profile.region || 'all', timed: true, title: t(task.title) };
    return launch(t(task.title), buildTest(run), { ...run, ...extra });
  }
  const qids = smartQids(task.count || 10);
  return launch(t(task.title), qids, { ...extra, mode: 'smart', minutes: minutesFor(qids) });
}
