import { useMemo, useState } from 'react';
import { useT } from '../i18n';
import { useStore, skillStats } from '../store';
import { go } from '../router';
import { Icon } from '../components/Icons';
import Coach from '../components/Coach';
import { subjects, subjectStats, strategies } from '../subjects';
import { DOMAINS } from '../data/taxonomy';
import { filteredQids, launch, smartQids } from '../practice';

export default function Skills({ subjectId }) {
  const t = useT();
  const attempts = useStore((s) => s.attempts);
  const stats = useMemo(() => skillStats(attempts), [attempts]);
  const subject = subjects.find((s) => s.id === subjectId) || subjects[0];
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [count, setCount] = useState(5);
  const [error, setError] = useState(false);
  const matches = (skill) => {
    const v = stats[skill.id];
    return (filter === 'all' || (filter === 'new' ? !v : v && v.correct < v.attempted))
      && t(skill.name).toLowerCase().includes(search.trim().toLowerCase());
  };
  const domains = DOMAINS.filter((d) => subject.domains.includes(d.id));
  const { skills, attempted, pct } = subjectStats(subject, stats);
  const start = (skill) => {
    const qids = skill ? filteredQids({ skill: skill.id }, count) : smartQids(count, { domains: subject.domains });
    setError(!launch(t(skill?.name || subject.name), qids, { timed: false, mode: 'skill' }));
  };

  return <div className={'page skills-page ' + subject.id}>
    <div className="page-head">
      <div><p className="eyebrow">{t('Skill practice')}</p><h1 className="title">{t(subject.name)}</h1>
        <p className="subtitle">{skills.length} {t.n(skills.length, 'skill')} · {attempted} {t.n(attempted, 'question')}
          {pct != null && ' · ' + t('{n}% accuracy', { n: pct })}</p></div>
      <div className="skill-actions">
        <select className="select" aria-label={t('Questions')} value={count} onChange={(e) => setCount(Number(e.target.value))}>
          {[5, 10, 15].map((n) => <option value={n} key={n}>{n} {t.n(n, 'question')}</option>)}
        </select>
        <button className="btn btn-primary" onClick={() => start()}>{t('Smart drill')} <Icon.arrow /></button>
      </div>
    </div>
    <div className="skill-actions">
      <div className="seg">{subjects.map((s) => <button key={s.id} className={s === subject ? 'on' : ''} aria-pressed={s === subject}
        onClick={() => { setSearch(''); setFilter('all'); go('skills/' + s.id); }}>{t(s.name)}</button>)}</div>
      <input type="search" className="input" value={search} placeholder={t('Search skills')} aria-label={t('Search skills')} onChange={(e) => setSearch(e.target.value)} />
      <select className="select" aria-label={t('Progress')} value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="all">{t('All skills')}</option><option value="new">{t('Not started')}</option><option value="review">{t('With mistakes')}</option>
      </select>
    </div>
    {error && <p role="alert">{t('No questions match these filters.')}</p>}
    {!skills.some(matches) && <div className="empty">{t('No matching skills')}</div>}
    {domains.map((d) => d.skills.some(matches) && <section key={d.id}>
      <h2 className="section">{t(d.name)}</h2>
      <div className="grid g2">{d.skills.filter(matches).map((skill) => {
        const v = stats[skill.id];
        const strategy = t(strategies[skill.id]);
        return <article className="card skill-tile" key={skill.id}>
          <div className="card-head"><h3>{t(skill.name)}</h3><span className="chip">{v ? v.correct + '/' + v.attempted + ' ' + t('Correct') : t('Not started')}</span></div>
          <p>{strategy}</p>
          <div className="skill-actions">
            <button className="btn btn-outline" onClick={() => start(skill)}>{t('Practice')} <Icon.arrow /></button>
            <Coach kind="skill" label="Teach me" context={t(skill.name)} fallback={strategy} />
          </div>
        </article>;
      })}</div>
    </section>)}
  </div>;
}
