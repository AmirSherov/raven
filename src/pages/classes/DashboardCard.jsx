import { useEffect } from 'react';
import { go } from '../../router';
import { useT } from '../../i18n';
import { refreshOverview, useOverview } from './classesState';
import { fmtTime, fmtWhen, relDay } from './shared';

// Home-screen summary for students in a class: next lessons and homework that is still open.
export default function ClassesDashboardCard() {
  const t = useT();
  const o = useOverview();
  useEffect(() => { refreshOverview(); }, []);
  if (!o || (!o.lessons.length && !o.homework.length)) return null;
  return (
    <div className="grid g2" style={{ marginTop: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h3>{t('Upcoming lessons')}</h3><button className="btn btn-ghost btn-sm" onClick={() => go('classes')}>{t('All classes')}</button></div>
        {!o.lessons.length && <div className="muted" style={{ marginTop: 8 }}>{t('No lessons scheduled yet.')}</div>}
        {o.lessons.map((l) => (
          <div className="row" key={l.id} style={{ cursor: 'pointer' }} onClick={() => go('classes/' + l.groupId)}>
            <div className="lesson-date"><b>{relDay(t, l.startsAt)}</b><span>{fmtTime(t, l.startsAt)}</span></div>
            <div className="grow"><div className="ttl">{l.title || l.groupName}</div><div className="muted">{l.title ? l.groupName : ''}</div></div>
            {l.meetingUrl && <a className="btn btn-outline btn-sm" href={l.meetingUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>{t('Join')}</a>}
          </div>
        ))}
      </div>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h3>{t('Homework to do')}{o.openHomework > 0 && <span className="nav-badge" style={{ position: 'static', marginLeft: 8 }}>{o.openHomework}</span>}</h3></div>
        {!o.homework.length && <div className="muted" style={{ marginTop: 8 }}>{t('All caught up!')}</div>}
        {o.homework.map((h) => (
          <div className="row" key={h.id} style={{ cursor: 'pointer' }} onClick={() => go('classes/' + h.groupId)}>
            <div className="grow"><div className="ttl">{h.title}</div><div className="muted">{h.groupName}</div></div>
            {h.dueAt ? <span className={`chip ${h.dueAt < Date.now() ? 'hard' : ''}`}>{h.dueAt < Date.now() ? t('Overdue') : fmtWhen(t, h.dueAt)}</span> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
