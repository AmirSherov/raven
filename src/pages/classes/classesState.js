// Homework/lessons summary for the signed-in student, shared by the nav badge and the dashboard card.
import { useSyncExternalStore } from 'react';
import { api } from '../../api';

// Homework prepared on another page (exam results), opened by the class page.
let draft = null;
export const setHomeworkDraft = (x) => { draft = x; };
export const homeworkDraft = (gid) => (draft?.groupId === gid ? draft : null);

let state = { data: null, at: 0 };
const listeners = new Set();
let inflight = null;

export function refreshOverview(force = false) {
  if (inflight || (!force && Date.now() - state.at < 60000)) return inflight;
  inflight = api.get('/classes/overview').then((data) => { state = { data, at: Date.now() }; listeners.forEach((l) => l()); })
    .catch(() => {}).finally(() => { inflight = null; });
  return inflight;
}
export const clearOverview = () => { state = { data: null, at: 0 }; listeners.forEach((l) => l()); };
export const useOverview = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state.data);
