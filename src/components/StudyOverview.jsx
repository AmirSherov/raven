import { useLayoutEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { DOMAINS } from '../data/taxonomy';
import { subjects } from '../subjects';
import { filteredQids, launch } from '../practice';
import { todayIso } from '../planState';

export function SkillMap({ stats }) {
  const t = useT();
  const [subject, setSubject] = useState(subjects[0]);
  const [selected, select] = useState(null);
  return <section className="card mastery">
    <div className="card-head">
      <h3>{t('Skill map')}</h3>
      <div className="seg seg-sm">{subjects.map(s => <button key={s.id} aria-pressed={s === subject}
        className={s === subject ? 'on' : ''} onClick={() => { setSubject(s); select(null); }}>{t(s.name)}</button>)}</div>
    </div>
    <p className="muted">{t('Select a skill to practice. Accuracy uses the latest answer per question.')}</p>
    <div className="mastery-grid">{DOMAINS.filter(d => subject.domains.includes(d.id)).map(d =>
      <div key={d.id}><h4>{t(d.name)}</h4>
        {d.skills.map(skill => {
          const v = stats[skill.id];
          const pct = v?.attempted ? Math.round(100 * v.correct / v.attempted) : null;
          const open = selected === skill.id;
          return <div key={skill.id}>
            <button className="mastery-tile" aria-expanded={open} onClick={() => select(open ? null : skill.id)}>
              <span>{t(skill.name)}</span><b>{pct == null ? '—' : pct + '%'}</b>
              <i style={{ width: (pct || 0) + '%', background: pct >= 75 ? 'var(--good)' : 'var(--warn)' }} />
            </button>
            {open && <div className="mastery-detail">
              <span>{v ? t('Correct') + ' · ' + v.correct + '/' + v.attempted : t('Not started')}</span>
              <button className="btn btn-primary btn-sm" onClick={() =>
                launch(t(skill.name), filteredQids({ skill: skill.id }, 5), { mode: 'skill', timed: false })}>{t('Practice five')}</button>
            </div>}
          </div>;
        })}
      </div>)}</div>
  </section>;
}

const dateKey = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');

export function Calendar({ attempts, activity }) {
  const t = useT();
  const today = todayIso();
  const [selected, select] = useState(today);
  const [weeks, setWeeks] = useState(13);
  const scroller = useRef(null);
  useLayoutEffect(() => {
    const el = scroller.current;
    const reveal = () => {
      const active = el.querySelector('[aria-pressed=true]');
      if (active) el.scrollLeft = active.offsetLeft - el.clientWidth / 2;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(el);
    return () => observer.disconnect();
  }, [weeks]);
  const counts = new Map(activity.map(day => [day, 0]));
  for (const attempt of Object.values(attempts)) {
    if (!attempt.lastAt) continue;
    const day = dateKey(new Date(attempt.lastAt));
    counts.set(day, (counts.get(day) || 0) + 1);
  }
  const end = new Date(today + 'T12:00:00');
  const offset = (end.getDay() + 6) % 7;
  const days = Array.from({ length: (weeks - 1) * 7 + offset + 1 }, (_, i) => {
    const date = new Date(end);
    date.setDate(end.getDate() - offset - (weeks - 1) * 7 + i);
    const key = dateKey(date);
    const n = counts.get(key);
    const level = n == null ? 0 : n < 5 ? 1 : n < 10 ? 2 : n < 20 ? 3 : 4;
    const label = t.date(date, { day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' +
      (n === 0 ? t('Active day') : (n || 0) + ' ' + t.n(n || 0, 'question'));
    return { key, label, level, date };
  });
  return <section className="card calendar">
    <div className="card-head"><h3>{t('Practice activity')}</h3>
      <div className="seg seg-sm">{[13, 26, 52].map(w =>
        <button key={w} aria-pressed={weeks === w} className={weeks === w ? 'on' : ''}
          onClick={() => { setWeeks(w); select(today); }}>{w / 13 * 3} {t('mo')}</button>)}</div>
    </div>
    <div className="calendar-body">
    <div className="calendar-days" aria-hidden="true">{[0, 2, 4, 6].map(i =>
      <span key={i}>{t.date(days[i].date, { weekday: 'short' })}</span>)}</div>
    <div className="calendar-scroll" ref={scroller}>
      <div className="calendar-grid" style={{ '--weeks': weeks }}>
        {days.map(({ key, label, level, date }, i) =>
          <button key={key} data-level={level} title={label} aria-label={label} aria-pressed={key === selected}
            onClick={() => select(key)}>
            {i % 7 === 0 && date.getDate() <= 7 && i < (weeks - 2) * 7 &&
              <span>{t.date(date, { month: 'short' })}</span>}
          </button>)}
      </div>
    </div>
    </div>
    <div className="calendar-info"><b aria-live="polite">{days.find(d => d.key === selected)?.label}</b>
      <div>{t('Less')}{[0,1,2,3,4].map(n => <i key={n} data-level={n} />)}{t('More')}</div>
    </div>
    <small>{t('Color shows activity and latest answers per day. Darkest green starts at 20.')}</small>
  </section>;
}
