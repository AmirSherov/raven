import { useMemo } from 'react';
import { useStore, streak, bestStreak, daysUntil, skillStats } from '../store';
import { go } from '../router';
import { useT } from '../i18n';
import { LineChart, Ring, Heatmap } from '../components/Charts';
import { Icon } from '../components/Icons';
import { allQuestions } from '../data/bank';
import { skillIndex } from '../data/taxonomy';
import ClassesDashboardCard from './classes/DashboardCard';
import photo1 from '../assets/student-1.jpg';

export default function Dashboard() {
  const t = useT();
  const s = useStore();
  const { profile, sessions, attempts, activity, mistakes } = s;
  const done = sessions.filter((x) => x.status === 'done' && x.config.mode !== 'retry' && x.score).sort((a, b) => a.finishedAt - b.finishedAt);
  const inProgress = sessions.filter((x) => x.status === 'in_progress' && x.config.mode !== 'retry');
  const points = done.map((x) => ({ value: x.score.total, label: t.date(x.finishedAt, { month: 'short', day: 'numeric' }) }));
  const latest = points.length ? points[points.length - 1].value : null;
  const best = points.length ? Math.max(...points.map((p) => p.value)) : null;
  const cur = streak(activity);
  const bestS = bestStreak(activity);
  const answered = Object.keys(attempts).length;
  const total = allQuestions().length;
  const days = daysUntil(profile.examDate);
  const mistakeCount = Object.keys(mistakes).length;

  const focus = useMemo(() => {
    const st = skillStats(attempts);
    return Object.entries(st).filter(([, v]) => v.attempted >= 3)
      .map(([id, v]) => ({ id, name: skillIndex[id].name, pct: Math.round((v.correct / v.attempted) * 100) }))
      .sort((a, b) => a.pct - b.pct);
  }, [attempts]);

  const hour = new Date().getHours();
  const greet = t(hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening');
  const name = profile.name === 'Student' ? t('Student') : profile.name;

  return (
    <div className="page">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">{greet}, {name}</p>
          <h1 className="title">{t('Aim for')} <span className="gold-text">{profile.goal}</span>.<br />{t("Practice like it's test day.")}</h1>
          <p className="subtitle">
            {t('{n} {days} until your SAT', { n: days, days: t.n(days, 'day') })} · {cur > 0 ? t('{n}-day streak', { n: cur }) : t('Start a streak today')}
          </p>
          <div className="hero-actions">
            <button className="btn btn-gold btn-lg" onClick={() => go('practice')}>{t('Start practice test')}</button>
            {inProgress[0]
              ? <button className="btn btn-ghost btn-lg" onClick={() => go('test/' + inProgress[0].id)}>{t('Resume test')}</button>
              : <button className="btn btn-ghost btn-lg" onClick={() => go('bank')}>{t('Open question bank')}</button>}
          </div>
        </div>
        <div className="hero-photos">
          <img src={photo1} alt={t('Student studying in a black hoodie')} />
        </div>
      </section>

      {s.user?.role === 'student' && <ClassesDashboardCard />}

      <div className="grid g4" style={{ marginTop: 16 }}>
        <div className="card gold" style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <Ring value={latest ? latest - 400 : 0} max={profile.goal - 400} size={96} stroke={10} label={latest ?? '—'} sub={t('latest')} />
          <div style={{ minWidth: 0 }}>
            <div className="stat-label">{t('Goal score')}</div>
            <div className="stat-value" style={{ fontSize: 32 }}>{profile.goal}</div>
            <div className="stat-foot">{latest ? (latest >= profile.goal ? t('Goal reached 🎉') : t('{n} to go', { n: profile.goal - latest })) : t('Take a test to measure')}</div>
          </div>
        </div>
        <div className="card">
          <div className="stat-label"><Icon.calendar style={{ width: 14, verticalAlign: -2, marginRight: 6 }} />{t('Days left')}</div>
          <div className="stat-value">{days}<small>{t.n(days, 'day')}</small></div>
          <div className="stat-foot">{t('Test on {date}', { date: t.date(profile.examDate + 'T00:00:00', { month: 'long', day: 'numeric', year: 'numeric' }) })}</div>
        </div>
        <div className="card">
          <div className="stat-label"><Icon.fire style={{ width: 14, verticalAlign: -2, marginRight: 6, color: 'var(--gold)' }} />{t('Streak')}</div>
          <div className="stat-value">{cur}<small>{t.n(cur, 'day')}</small></div>
          <div className="stat-foot">{t('Best: {n} {days}', { n: bestS, days: t.n(bestS, 'day') })}</div>
        </div>
        <div className="card">
          <div className="stat-label"><Icon.target style={{ width: 14, verticalAlign: -2, marginRight: 6 }} />{t('Questions done')}</div>
          <div className="stat-value">{answered}<small>/ {total}</small></div>
          <div className="progress" style={{ marginTop: 12 }}><span style={{ width: `${(answered / total) * 100}%` }} /></div>
        </div>
      </div>

      <div className="grid g3" style={{ marginTop: 16 }}>
        <div className="card span2">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
            <div>
              <h3>{t('Score progress')}</h3>
              <div className="muted">{points.length ? t('{n} completed {tests} · best {best}', { n: points.length, tests: t.n(points.length, 'test'), best }) : t('Complete a practice test to start your graph')}</div>
            </div>
            <div className="legend"><span><i style={{ background: 'var(--gold)' }} />{t('Estimated score')}</span><span><i style={{ background: 'transparent', border: '1px dashed var(--gold)' }} />{t('Goal')}</span></div>
          </div>
          {points.length
            ? <LineChart points={points} goal={profile.goal} goalLabel={t('Goal')} />
            : <div className="empty"><h3>{t('No scores yet')}</h3><p>{t('Your progress line appears here after your first test.')}</p><button className="btn btn-gold" onClick={() => go('practice')}>{t('Take a test')}</button></div>}
        </div>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
          <div>
            <div className="stat-label" style={{ color: 'var(--gold-ink)' }}>{t('Study streak')}</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 600, margin: '4px 0 10px' }}>
              {cur > 0 ? t('{n} {days} strong', { n: cur, days: t.n(cur, 'day') }) : t('Day one starts now')}
            </div>
            <Heatmap activity={activity} weeks={16} />
          </div>
        </div>
      </div>

      <div className="grid g3" style={{ marginTop: 16 }}>
        <div className="card">
          <h3>{t('Focus areas')}</h3>
          <div className="muted" style={{ marginBottom: 12 }}>{t('Your weakest skills (min. 3 questions)')}</div>
          {focus.length === 0 && <div className="muted">{t('Answer a few questions to see where to focus.')}</div>}
          {focus.slice(0, 4).map((f) => (
            <div key={f.id} className="row">
              <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{t(f.name)}</div></div>
              <span className={f.pct < 50 ? 'bad-text' : f.pct < 75 ? 'gold-text' : 'good-text'} style={{ fontWeight: 600 }}>{f.pct}%</span>
            </div>
          ))}
          {focus.length > 0 && <button className="btn btn-outline btn-sm" style={{ marginTop: 12 }} onClick={() => go('analytics')}>{t('See full breakdown')}</button>}
        </div>
        <div className="card">
          <h3>{t('In progress')}</h3>
          <div className="muted" style={{ marginBottom: 12 }}>{t('Saved tests you can finish')}</div>
          {inProgress.length === 0 && <div className="muted">{t('Nothing paused. Use Save & Exit inside any test to pick it up later.')}</div>}
          {inProgress.slice(0, 3).map((x) => {
            const n = Object.keys(x.answers).length;
            return (
              <div key={x.id} className="row">
                <div className="grow">
                  <div className="ttl" style={{ fontSize: 14 }}>{x.config.title}</div>
                  <div className="progress" style={{ marginTop: 6 }}><span style={{ width: `${(n / x.qids.length) * 100}%` }} /></div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => go('test/' + x.id)}>{t('Resume')}</button>
              </div>
            );
          })}
        </div>
        <div className="card gold">
          <h3>{t('Mistakes to fix')}</h3>
          <div className="stat-value">{mistakeCount}</div>
          <div className="stat-foot" style={{ marginBottom: 14 }}>{t('Retry them without seeing the answer, then read the explanation.')}</div>
          <button className="btn btn-gold btn-sm" disabled={!mistakeCount} onClick={() => go('mistakes')}>{t('Review mistakes')}</button>
        </div>
      </div>
    </div>
  );
}
