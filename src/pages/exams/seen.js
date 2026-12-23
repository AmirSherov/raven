// Which published exam results this browser has already opened (drives the "results are ready" banner).
const KEY = 'raven-exam-seen';
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
};
export const markSeen = (id) => {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set([...read(), id])].slice(-50)));
  } catch {
    /* private mode: the banner simply stays */
  }
};
export const isNewResult = (x) =>
  x.status === 'finished' && x.statusMe === 'submitted' && x.publishedAt > Date.now() - 7 * 86400000 && !read().includes(x.id);
