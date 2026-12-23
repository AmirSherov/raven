import { useState } from 'react';
import { useStore, deleteSession } from '../store';
import { band } from './classes/AttemptView';
import { go } from '../router';
import { useT } from '../i18n';
import { confirmDialog } from '../components/Modal';

// A 400–1600 score only means something when both sections were really tested.
export const isFullScore = (x) => x.score?.count >= 20 && x.score.rw != null && x.score.math != null;

export default function InProgress() {
  const t = useT();
  const sessions = useStore((s) => s.sessions);
  const [limit, setLimit] = useState(20);
  const open = sessions.filter((x) => x.status === 'in_progress' && x.config.mode !== 'retry');
  const done = sessions.filter((x) => x.status === 'done' && x.config.mode !== 'retry').sort((a, b) => b.finishedAt - a.finishedAt);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{t('Review and progress')}</p>
          <h1 className="title">{t('History')}</h1>
          <p className="subtitle">{t('Every test and drill. Open one to review your answers or continue where you stopped.')}</p>
        </div>
        {done.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => go('tutor?topic=history')}>{t.lang === 'ru' ? 'Разобрать с AI Tutor' : 'Review with AI Tutor'}</button>}
      </div>

      {open.length > 0 && <h2 className="section">{t('Unfinished tests')}</h2>}
      {(open.length > 0 || !done.length) && <div className="card">
        {open.length === 0 && <div className="empty"><h3>{t('No tests yet')}</h3><p>{t('Finished and saved tests will appear here.')}</p><button className="btn btn-primary" onClick={() => go('practice')}>{t('Start a test')}</button></div>}
        {open.map((x) => {
          const n = Object.values(x.answers).filter((v) => v != null && v !== '').length;
          const left = x.config.minutes ? Math.ceil(Math.max(0, x.config.minutes * 60 - x.elapsed) / 60) : null;
          return (
            <div key={x.id} className="row">
              <div className="grow">
                <div className="ttl">{x.config.title}</div>
                <div style={{ fontSize: 13, color: 'var(--text-2)', margin: '2px 0 8px' }}>
                  {t('Started {date}', { date: t.dateTime(x.startedAt) })} · {t('{a}/{n} answered', { a: n, n: x.qids.length })} · {t('question {i}', { i: x.current + 1 })}
                  {left != null && ` · ${t('{n} min left', { n: left })}`}
                </div>
                <div className="progress" style={{ maxWidth: 420 }}><span style={{ width: `${(n / x.qids.length) * 100}%` }} /></div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-ghost btn-sm" onClick={async () => { if (await confirmDialog(t('Delete this unfinished test?'), { confirmLabel: t('Delete') })) deleteSession(x.id); }}>{t('Delete')}</button>
                <button className="btn btn-primary btn-sm" onClick={() => go('test/' + x.id)}>{t('Resume')}</button>
              </div>
            </div>
          );
        })}
      </div>}

      {done.length > 0 && (
        <>
          <h2 className="section">{t('Completed')}</h2>
          <div className="card">
            {done.slice(0, limit).map((x) => (
              <div key={x.id} className="row">
                <div className="grow">
                  <div className="ttl">{x.config.title}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-2)' }}>{t.dateTime(x.finishedAt)} · {x.score ? t('{a}/{n} correct', { a: x.score.correct, n: x.score.count }) : t('Homework submitted')}</div>
                </div>
                {isFullScore(x) ? <b className="history-score tnum">{x.score.total}</b>
                  : x.accuracy != null && <span className={`chip ${band(x.accuracy)}`}>{x.accuracy}%</span>}
                <button className="btn btn-ghost btn-sm" onClick={() => go('results/' + x.id)}>{t('View')}</button>
              </div>
            ))}
          </div>
          {done.length > limit && <button className="btn btn-ghost" style={{ marginTop: 12 }} onClick={() => setLimit(limit + 20)}>{t('Show more')}</button>}
        </>
      )}
    </div>
  );
}
