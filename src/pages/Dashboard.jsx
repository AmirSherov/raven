import { useEffect, useMemo, useState } from 'react';
import { useStore, streak, bestStreak, daysUntil, skillStats, answeredToday, answersByDay, estimateScore, xpOf, dueMistakes } from '../store';
import { go } from '../router';
import { useT } from '../i18n';
import { LineChart, Heatmap, Ring } from '../components/Charts';
import { Icon } from '../components/Icons';
import { skillIndex } from '../data/taxonomy';
import { subjects, subjectStats } from '../subjects';
import Coach from '../components/Coach';
import ClassesDashboardCard from './classes/DashboardCard';
import { filteredQids, launch, smartQids, weakSkills, startDiagnostic } from '../practice';
import { startSecondChance } from './Results';
import { usePlan, refreshPlan, startTask, todayIso, tasksOn } from '../planState';
import { TaskRow } from './StudyPlan';

function Focus({ resume, next, answered }) {
  const t = useT();
  const diagnostic = !answered && !next;
  const title = resume?.config.title || (next ? t(next.title) : t(diagnostic ? 'SAT diagnostic' : 'Smart drill'));
  const info = resume ? t('{a} of {b} answered', { a: Object.keys(resume.answers).length, b: resume.qids.length })
    : next ? t('{n} questions · ~{m} min', { n: next.count, m: next.minutes })
    : diagnostic ? t('20 questions · 30 min') : t('10 questions · Untimed');
  const start = () => {
    if (resume) return go('test/' + resume.id);
    if (next) return startTask(next, t);
    if (diagnostic) return startDiagnostic(title);
    if (!launch(title, smartQids(), { mode: 'smart', timed: false })) go('practice');
  };
  return <section className="rv-focus">
    <div className="rv-kicker"><Icon.bolt />{t(resume ? 'Continue studying' : next ? "Today's focus" : 'Recommended practice')}</div>
    <h2>{title}</h2>
    <div className="rv-info"><Icon.clock />{info}</div>
    <div className="rv-focus-actions">
      <button className="btn btn-primary" onClick={start}>{t(resume ? 'Resume' : 'Start session')} <Icon.arrow /></button>
      <button className="btn btn-plain" onClick={() => go('plan')}>{t('View plan')}</button>
    </div>
  </section>;
}

function SubjectCards({ stats }) {
  const t = useT();
  return <>
    <div className="rv-heading"><h2>{t('Practice by subject')}</h2><button className="section-link" onClick={() => go('bank')}>{t('Question Bank')} <Icon.arrow /></button></div>
    <div className="rv-subjects">
      {subjects.map((s) => {
        const { skills, attempted, pct } = subjectStats(s, stats);
        const Symbol = Icon[s.icon];
        return <button key={s.id} className={'card rv-subject ' + s.id} onClick={() => go('skills/' + s.id)}>
          <span className="rv-icon"><Symbol /></span>
          <span className="grow"><b>{t(s.name)}</b><small>{skills.length} {t.n(skills.length, 'skill')} · {attempted ? t('{n}% accuracy', { n: pct }) : t('Not started')}</small></span>
          <Icon.arrow />
        </button>;
      })}
    </div>
  </>;
}

function Activity({ attempts, activity }) {
  const t = useT();
  const [range, setRange] = useState(7);
  const days = answersByDay(attempts, range);
  const max = Math.max(5, ...days.map((d) => d.n));
  const count = days.reduce((n, d) => n + d.n, 0);
  return <section className="card">
    <div className="card-head">
      <h3>{t('Practice activity')}</h3>
      <div className="seg seg-sm">{[7, 14, 30].map((n) => <button key={n} aria-pressed={range === n} className={range === n ? 'on' : ''} onClick={() => setRange(n)}>{n}{t('d')}</button>)}</div>
    </div>
    <p className="muted">{count} {t.n(count, 'question')} · {t('Latest answer per question')}</p>
    <div className="rv-bars">{days.map((d, i) => {
      const date = t.date(d.day, { month: 'short', day: 'numeric' });
      return <div key={d.day} title={date + ' · ' + d.n} aria-label={date + ' · ' + d.n}>
        <i style={{ height: Math.max(2, d.n / max * 90) + '%', opacity: d.n ? 1 : 0.24 }} />
        <small>{range === 7 ? t.date(d.day, { weekday: 'short' }) : i % (range === 14 ? 2 : 5) === 0 ? new Date(d.day).getDate() : ''}</small>
      </div>;
    })}</div>
    <Heatmap activity={activity} weeks={16} />
  </section>;
}

export default function Dashboard() {
  const t = useT();
  const { profile, sessions, attempts, activity, mistakes, bookmarks, user } = useStore();
  const { data, error } = usePlan();
  useEffect(() => { refreshPlan(true); }, []);
  const today = todayIso();
  const tasks = tasksOn(data, today);
  const next = tasks.find((x) => x.status === 'todo');
  const paused = sessions.filter((x) => x.status === 'in_progress' && x.config.mode !== 'retry');
  const done = sessions.filter((x) => x.status === 'done' && x.config.mode !== 'retry' && x.score).sort((a, b) => a.finishedAt - b.finishedAt);
  const points = done.filter((x) => x.qids.length >= 20 && x.score.math != null && x.score.rw != null)
    .map((x) => ({ value: x.score.total, label: t.date(x.finishedAt, { month: 'short', day: 'numeric' }) }));
  const lastDiag = done.filter((x) => x.config.mode === 'diagnostic').at(-1);
  const due = dueMistakes(mistakes);
  const count = Object.keys(mistakes).length;
  const est = estimateScore(attempts, sessions);
  const xp = xpOf(attempts, sessions);
  const stats = useMemo(() => skillStats(attempts), [attempts]);
  const weak = useMemo(() => weakSkills(attempts).find((w) => w.attempted >= 3 && w.pct < 80), [attempts]);
  const all = Object.values(attempts);
  const accuracy = all.length ? Math.round(100 * all.filter((x) => x.last).length / all.length) : null;
  const goal = profile.dailyGoal || 20;
  const n = answeredToday(attempts);
  const days = daysUntil(profile.examDate);
  const hour = new Date().getHours();
  const greeting = t(hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening');
  const name = profile.name?.trim().split(/\s+/)[0] || t('Student');
  const tip = weak ? t('You got {n}% right in {skill}. Try five more questions on this skill.', { n: weak.pct, skill: t(skillIndex[weak.id].name) })
    : !all.length ? t('Start with the diagnostic so I can find your strongest skills and show you where to focus.')
    : count ? t('Review your missed questions while the steps are fresh. Try them again before reading the solutions.')
    : t('Try a mixed drill to find the skills that need more practice.');
  const metrics = [
    [Icon.fire, 'Streak', streak(activity), t.n(streak(activity), 'day'), t('best {n}', { n: bestStreak(activity) })],
    [Icon.target, 'Accuracy', accuracy == null ? '—' : accuracy + '%', '', t('Latest answer per question')],
    [Icon.bank, 'Questions solved', all.length, '', t('{n} this week', { n: answersByDay(attempts, 7).reduce((a, d) => a + d.n, 0) })],
    [Icon.trophy, 'Level', xp.level, '', t('{a} XP to level {n}', { a: xp.need - xp.into, n: xp.level + 1 })],
  ];
  const review = () => {
    const ids = due.slice(0, 10);
    startSecondChance(ids, Object.fromEntries(ids.map((q) => [q, mistakes[q]?.response ?? null])), t('Mistake review'));
  };
  return <div className="page rv-dashboard">
    <header className="rv-header">
      <div><p>{t.date(new Date(), { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <h1 className="title">{greeting}, <span>{name}</span></h1></div>
      <button className="rv-date" onClick={() => go('settings')}><Icon.calendar />
        <span><b>{profile.examDate < today ? t('Update test date') : t('{n} days until your SAT', { n: days })}</b>
          <small>{t.date(profile.examDate + 'T00:00:00', { month: 'long', day: 'numeric', year: 'numeric' })}</small></span>
      </button>
    </header>

    <div className="rv-columns">
      <Focus resume={paused[0]} next={next} answered={all.length} />
      <section className="card rv-coach">
        <h2><Icon.tutor /> Raven AI</h2>
        <p>{tip}</p>
        {weak && <button className="rv-five" onClick={() => launch(t(skillIndex[weak.id].name), filteredQids({ skill: weak.id }, 5), { mode: 'skill', timed: false })}>{t('Practice five')} <Icon.arrow /></button>}
        <Coach label={all.length ? 'Analyze progress' : 'Help me get started'} fallback={tip} />
      </section>
    </div>

    <div className="card rv-metrics">
      {metrics.map(([Glyph, title, value, unit, sub]) => <div key={title}>
        <span><Glyph />{t(title)}</span>
        <b>{value} <small>{unit}</small></b>
        <small>{sub}</small>
      </div>)}
    </div>
    <SubjectCards stats={stats} />

    <div className="rv-columns rv-lower">
      <div className="rv-stack">
        <section className="card">
          <div className="card-head"><h3>{t("Today's study plan")}</h3><button className="section-link" onClick={() => go('plan')}>{t('Full plan')} <Icon.arrow /></button></div>
          <div className="rv-daily">
            <Ring value={n} max={goal} size={64} stroke={6} label={Math.min(100, Math.round(n / goal * 100)) + '%'} />
            <div><b>{t('Daily goal')}</b><div className="muted">{t('{a} of {b} today', { a: n, b: goal })}</div></div>
            <button className="section-link" onClick={() => go('settings')}>{t('Edit')}</button>
          </div>
          {error && <button className="link-btn" onClick={() => refreshPlan(true)}>{t('Try again')}</button>}
          {data && !data.settings && <button className="btn btn-outline" onClick={() => go('plan')}>{t('Build my study plan')}</button>}
          {data?.settings && !tasks.length && <p className="muted">{t('Rest day')}</p>}
          {tasks.map((x) => <TaskRow key={x.id} task={x} compact />)}
          {paused.slice(1, 4).map((x) => <div key={x.id} className="row"><div className="grow">{x.config.title}</div>
            <button className="btn btn-ghost" onClick={() => go('test/' + x.id)}>{t('Resume')}</button></div>)}
        </section>
        <Activity attempts={attempts} activity={activity} />
        {points.length > 0 && <section className="card"><h3>{t('Score progress')}</h3><LineChart points={points} goal={profile.goal} goalLabel={t('Goal')} /></section>}
      </div>
      <div className="rv-stack">
        <section className="card">
          <div className="card-head"><h3>{t('Score readiness')}</h3><button className="section-link" onClick={() => go('analytics')}>{t('Analytics')} <Icon.arrow /></button></div>
          {est ? <>
            <div className="estimate"><b>{est.total}</b><span>{est.low}–{est.high}</span></div>
            <div className="muted">{t('Goal')} {profile.goal} · {t('Estimated score')}</div>
            <div className="split"><div><small>{t('Reading & Writing')}</small><b>{est.rw ?? '—'}</b></div><div><small>{t('Math')}</small><b>{est.math ?? '—'}</b></div></div>
            <p className="muted">{t(est.partial ? 'Practice both sections for a full estimate.' : 'The total is a live estimate from your answers, not a guarantee.')}</p>
          </> : <>
            <p className="muted">{t('Answer at least 5 questions in a section to unlock your estimate.')}</p>
            <button className="btn btn-outline" onClick={() => startDiagnostic(t('Diagnostic test'))}>{t('Take the diagnostic')}</button>
          </>}
        </section>
        <section className="card"><h3>{t('Review queue')}</h3>
          <div className="row"><div className="grow">{t('{n} open mistakes', { n: count })}</div><button className="section-link" onClick={() => go('mistakes')}>{t('Open')}</button></div>
          {!!due.length && <div className="row"><div className="grow">{t('{n} due for spaced review', { n: due.length })}</div><button className="section-link" onClick={review}>{t('Review')}</button></div>}
          <div className="row"><div className="grow">{t('{n} saved questions', { n: Object.keys(bookmarks || {}).length })}</div><button className="section-link" onClick={() => go('saved')}>{t('Open')}</button></div>
          {lastDiag && <div className="row"><div className="grow">{t('Latest diagnostic')} · {lastDiag.score.total}</div><button className="section-link" onClick={() => go('results/' + lastDiag.id)}>{t('Results')}</button></div>}
        </section>
      </div>
    </div>
    {user.role === 'student' && <ClassesDashboardCard />}
  </div>;
}
