import { skillIndex } from '../data/taxonomy';

import { useT } from '../i18n';
import { launch } from '../practice';

import { go } from '../router';

export function Similar({ q, exclude }) {
  const t = useT();
  return <button className="btn btn-sm btn-outline similar-btn" onClick={() =>
    launch(t('Similar questions') + ' · ' + t(skillIndex[q.skill].name),
      { kind: 'similar', questionId: q.id, exclude }, { mode: 'skill', timed: false })}>
    {t('Similar questions')}
  </button>;
}

const duration = s => Math.floor(Math.round(s) / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');

export function Pace({ data, single = false }) {
  const t = useT();
  const rows = data.longest;
  if (!rows.length && single) return null;
  return <section className="card pace">
    <h3>{t('Time analysis')}</h3>
    {!rows.length ? <p className="muted">{t('No recorded question times in this period.')}</p> : <>
      <div className="pace-grid">{['rw', 'math'].map(section => {
        const group = data.groups[section];
        if (!group) return null;
        return <div key={section}>
          <b>{t(section === 'rw' ? 'Reading & Writing' : 'Math')}</b>
          <p><strong>{duration(group.average)}</strong> {t('Average time')} · {t('SAT pace')} {duration(group.target)}</p>
          <small>{t('Longer than average SAT pace · {n} of {total}', { n: group.slow, total: group.total })}</small>
        </div>;
      })}</div>
      <h4>{t('Most time spent')}</h4>
      {rows.map(({ skill, seconds, target, index, sessionId, finishedAt }) =>
        <button className="pace-item" key={sessionId + '-' + index} onClick={() => {
          if (single) document.getElementById('answer-' + index)?.scrollIntoView({ block: 'center' });
          else go('results/' + sessionId);
        }}>
          <span>{!single && t.date(finishedAt, { month: 'short', day: 'numeric' }) + ' · '}#{index + 1} · {t(skillIndex[skill]?.name || skill)}</span>
          <i><i style={{ width: (seconds / rows[0].seconds * 100) + '%', background: seconds > target ? 'var(--warn)' : 'var(--good)' }} /></i>
          <b>{duration(seconds)}</b>
        </button>)}
      <small>{t('Active time per question in minutes and seconds. SAT pace is the module average, not a limit.')}</small>
    </>}
  </section>;
}
