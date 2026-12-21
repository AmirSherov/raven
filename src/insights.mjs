export function similarIds(source, pool, attempts, exclude = []) {
  const blocked = new Set([source.id, ...exclude]);
  const rank = q => (attempts[q.id] ? 4 : 0) + (source.difficulty === q.difficulty ? 0 : 2)
    + (q.type === source.type ? 0 : 1);
  return pool.filter(q => q.skill === source.skill && !blocked.has(q.id))
    .sort((a, b) => rank(a) - rank(b) || (attempts[a.id]?.lastAt || 0) - (attempts[b.id]?.lastAt || 0))
    .slice(0, 3).map(q => q.id);
}

export function timing(sessions, lookup, since = 0) {
  const rows = [];
  for (const session of sessions) {
    if (session.status !== 'done' || session.finishedAt < since || session.config.mode === 'retry') continue;
    session.qids.forEach((id, index) => {
      const q = lookup(id);
      const seconds = session.times?.[id];
      if (!q || !(seconds > 0)) return;
      const target = q.section === 'math' ? 35 * 60 / 22 : 32 * 60 / 27;
      rows.push({ q, seconds, target, index, session });
    });
  }
  return rows.sort((a, b) => b.seconds - a.seconds);
}
