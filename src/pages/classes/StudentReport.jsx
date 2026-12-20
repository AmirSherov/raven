import { api } from '../../api';
import { useT } from '../../i18n';
import Avatar from '../../components/Avatar';
import { Modal } from '../../components/Modal';
import { Heatmap, LineChart, SkillBars } from '../../components/Charts';
import { DOMAINS } from '../../data/taxonomy';
import { Err, Loading, fmtWhen, useAsync } from './shared';

const pct = (sc) => (sc && sc.count ? Math.round((100 * (sc.correct || 0)) / sc.count) : null);

// Side panel a teacher opens from the roster: the whole picture of one student.
export default function StudentReport({ gid, uid, onClose, onAssign }) {
  const t = useT();
  const { data: r, error } = useAsync(() => api.get(`/groups/${gid}/members/${uid}/report`), [gid, uid]);

  const skillRows = (d) => d.skills.map((s) => {
    const v = r?.skills?.[s.id];
    return { id: s.id, name: s.name, n: v?.attempted || 0, pct: v?.attempted ? Math.round((v.correct / v.attempted) * 100) : null };
  });
  const allRows = r ? DOMAINS.flatMap(skillRows).filter((x) => x.n >= 3).sort((a, b) => a.pct - b.pct) : [];
  const tests = r ? r.tests.filter((x) => x.score?.count >= 20).slice().reverse() : [];

  return (
    <Modal onClose={onClose} variant="drawer" label={r?.name || t('Student')}
      head={<div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        {r && <Avatar user={r} size={40} />}
        <div style={{ minWidth: 0 }}><div style={{ fontWeight: 600, fontSize: 17 }}>{r?.name || '…'}</div><div className="muted">{r?.email}</div></div>
      </div>}>
        <div className="drawer-body" style={{ padding: 0 }}>
          <Err>{error}</Err>
          {!r && !error && <Loading />}
          {r && (
            <>
              <div className="grid g4" style={{ gap: 10 }}>
                <div className="card tinted"><div className="stat-label">{t('Accuracy')}</div><div className="stat-value" style={{ fontSize: 26 }}>{r.stats.accuracy != null ? `${r.stats.accuracy}%` : '—'}</div></div>
                <div className="card tinted"><div className="stat-label">{t('Latest test')}</div><div className="stat-value" style={{ fontSize: 26 }}>{r.stats.latestScore ?? '—'}</div><div className="stat-foot">{t('Goal')} {r.goal ?? '—'}</div></div>
                <div className="card tinted"><div className="stat-label">{t('Homework')}</div><div className="stat-value" style={{ fontSize: 26 }}>{r.stats.hwDone}/{r.stats.hwTotal}</div></div>
                <div className="card tinted"><div className="stat-label">{t('Open mistakes')}</div><div className="stat-value" style={{ fontSize: 26 }}>{r.mistakes}</div></div>
              </div>

              <div className="card">
                <div className="card-head" style={{ marginBottom: 8 }}>
                  <div><h3>{t('Activity')}</h3><div className="muted">{t('{n}/7 days', { n: r.stats.daysActive7 })} · {t('{n} answers', { n: r.stats.answers })}{r.examDate ? ` · ${t('Test on {date}', { date: t.date(r.examDate + 'T00:00:00', { month: 'short', day: 'numeric', year: 'numeric' }) })}` : ''}</div></div>
                </div>
                <Heatmap activity={r.activity} weeks={26} />
              </div>

              {tests.length > 0 && (
                <div className="card">
                  <h3>{t('Score progress')}</h3>
                  <LineChart points={tests.map((x) => ({ value: x.score.total, label: t.date(x.finishedAt, { month: 'short', day: 'numeric' }) }))} goal={r.goal} goalLabel={t('Goal')} height={200} />
                </div>
              )}

              <div className="card">
                <div className="card-head" style={{ marginBottom: 8 }}>
                  <div><h3>{t('Weakest skills')}</h3><div className="muted">{t('Lowest accuracy (min. 3 questions)')}</div></div>
                </div>
                {!allRows.length && <div className="muted">{t('Not enough data yet.')}</div>}
                {allRows.slice(0, 5).map((x) => (
                  <div className="row" key={x.id}>
                    <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{t(x.name)}</div><div className="muted">{x.n} {t.n(x.n, 'question')}{r.mistakesBySkill[x.id] ? ` · ${r.mistakesBySkill[x.id]} ${t.n(r.mistakesBySkill[x.id], 'mistake')}` : ''}</div></div>
                    <span className={`tnum ${x.pct < 50 ? 'bad-text' : x.pct < 75 ? 'warn-text' : 'good-text'}`} style={{ fontWeight: 600 }}>{x.pct}%</span>
                    {onAssign && <button className="btn btn-ghost btn-sm" onClick={() => onAssign(x.id)}>{t('Assign practice')}</button>}
                  </div>
                ))}
              </div>

              <div className="card">
                <h3>{t('Homework')}</h3>
                {!r.homework.length && <div className="muted">{t('No homework yet')}</div>}
                {r.homework.map((h) => {
                  const overdue = !h.done && h.dueAt && h.dueAt < Date.now();
                  return (
                    <div className="row" key={h.id}>
                      <span className={`check ${h.done ? 'on' : ''}`} aria-hidden="true">{h.done ? '✓' : ''}</span>
                      <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{h.title}</div><div className="muted">{h.dueAt ? `${t('Due')} ${fmtWhen(t, h.dueAt)}` : t('No due date')}</div></div>
                      {h.score && <span className="chip">{h.score.correct}/{h.score.count} · {pct(h.score)}%</span>}
                      {h.grade && <span className="chip accent">{h.grade}</span>}
                      {overdue && <span className="chip hard">{t('Overdue')}</span>}
                    </div>
                  );
                })}
              </div>

              <div className="card">
                <h3>{t('Tests and drills')}</h3>
                {!r.tests.length && <div className="muted">{t('No finished tests yet.')}</div>}
                {r.tests.slice(0, 12).map((x) => (
                  <div className="row" key={x.id}>
                    <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{x.title || t('Practice')}</div><div className="muted">{fmtWhen(t, x.finishedAt)} · {x.score.correct}/{x.score.count}</div></div>
                    <b className="tnum">{x.score.count >= 20 ? x.score.total : `${pct(x.score)}%`}</b>
                  </div>
                ))}
              </div>

              <details className="card">
                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{t('All skills')}</summary>
                {DOMAINS.map((d) => (
                  <div key={d.id} style={{ marginTop: 16 }}>
                    <div className="muted" style={{ marginBottom: 8, fontWeight: 600 }}>{t(d.name)}</div>
                    <SkillBars rows={skillRows(d)} />
                  </div>
                ))}
              </details>
            </>
          )}
        </div>
    </Modal>
  );
}
