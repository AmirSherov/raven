import { useMemo } from 'react';
import { getQuestion, filterQuestions } from '../data/bank';
import { skillIndex } from '../data/taxonomy';
import { useStore } from '../store';
import { useT } from '../i18n';
import { launch } from '../practice';
import { similarIds, timing } from '../insights.mjs';
import { go } from '../router';

export function Similar({ q, exclude }) {
  const t = useT();
  const attempts = useStore(s => s.attempts);
  const ids = useMemo(() => similarIds(q, filterQuestions({ skill: q.skill }), attempts, exclude), [q, attempts, exclude]);
  if (!ids.length) return null;
  return <button className="btn btn-sm btn-outline similar-btn" onClick={() =>
    launch(t('Similar questions') + ' · ' + t(skillIndex[q.skill].name), ids, { mode: 'skill', timed: false })}>
    {t('Similar questions')} · {ids.length}
  </button>;
}

const duration = s => Math.floor(Math.round(s) / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');

export function Pace({ sessions, since, single = false }) {
  const t = useT();
  const rows = useMemo(() => timing(sessions, getQuestion, since), [sessions, since]);
  if (!rows.length && single) return null;
  return <section className="card pace">
    <h3>{t('Time analysis')}</h3>
    {!rows.length ? <p className="muted">{t('No recorded question times in this period.')}</p> : <>
      <div className="pace-grid">{['rw', 'math'].map(section => {
        const group = rows.filter(r => r.q.section === section);
        if (!group.length) return null;
        const avg = group.reduce((sum, r) => sum + r.seconds, 0) / group.length;
        return <div key={section}>
          <b>{t(section === 'rw' ? 'Reading & Writing' : 'Math')}</b>
          <p><strong>{duration(avg)}</strong> {t('Average time')} · {t('SAT pace')} {duration(group[0].target)}</p>
          <small>{t('Longer than average SAT pace · {n} of {total}', { n: group.filter(r => r.seconds > r.target).length, total: group.length })}</small>
        </div>;
      })}</div>
      <h4>{t('Most time spent')}</h4>
      {rows.slice(0, 5).map(({ q, seconds, target, index, session }) =>
        <button className="pace-item" key={session.id + q.id} onClick={() => {
          if (single) document.getElementById('answer-' + index)?.scrollIntoView({ block: 'center' });
          else go('results/' + session.id);
        }}>
          <span>{!single && t.date(session.finishedAt, { month: 'short', day: 'numeric' }) + ' · '}#{index + 1} · {t(skillIndex[q.skill].name)}</span>
          <i><i style={{ width: (seconds / rows[0].seconds * 100) + '%', background: seconds > target ? 'var(--warn)' : 'var(--good)' }} /></i>
          <b>{duration(seconds)}</b>
        </button>)}
      <small>{t('Active time per question in minutes and seconds. SAT pace is the module average, not a limit.')}</small>
    </>}
  </section>;
}
