import { useEffect } from 'react';
import { useStore } from '../store';
import { go } from '../router';
import { useT } from '../i18n';
import { LineChart, Ring } from '../components/Charts';
import { Icon } from '../components/Icons';
import { skillIndex } from '../data/taxonomy';
import { subjects, subjectStats } from '../subjects';
import { Calendar, SkillMap } from '../components/StudyOverview';
import Coach from '../components/Coach';
import ClassesDashboardCard from './classes/DashboardCard';
import { filteredSet, launch, smartSet, startDiagnostic } from '../practice';
import { startSecondChance } from './Results';
import { usePlan, refreshPlan, startTask, todayIso, tasksOn } from '../planState';
import { TaskRow } from './StudyPlan';

function Focus({ resume, next, answered, tasks }) {
  const t = useT();
  const completed = tasks.filter(task => task.status === 'done').length;
  const diagnostic = !answered && !next;
  const title = resume?.config.title || (next ? t(next.title) : t(diagnostic ? 'SAT diagnostic' : 'Smart drill'));
  const info = resume ? t('{a} of {b} answered', { a: Object.keys(resume.answers).length, b: resume.qids.length })
    : next ? t('{n} questions · ~{m} min', { n: next.count, m: next.minutes })
    : diagnostic ? t('20 questions · 30 min') : t('10 questions · Untimed');
  const start = () => {
    if (resume) return go((resume.config.mode === 'retry' ? 'retry/' : 'test/') + resume.id);
    if (next) return startTask(next, t);
    if (diagnostic) return startDiagnostic(title);
    return launch(title, smartSet(), { mode: 'smart', timed: false });
  };
  return <section className="rv-focus">
    <div className="rv-kicker"><Icon.bolt />{t(resume ? 'Continue studying' : completed && completed === tasks.length ? 'Daily plan complete' : "Today's focus")}</div>
    {!!tasks.length && <div className="focus-progress">
      <span>{t('Tasks today: {n} of {total}', { n: completed, total: tasks.length })}</span>
      <progress aria-label={t("Today's study plan")} max={tasks.length} value={completed} />
    </div>}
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

export default function Dashboard() {
  const t = useT();
  const { profile, sessions, learning, mistakes, bookmarks, user } = useStore();
  const { data, error } = usePlan();
  useEffect(() => { refreshPlan(true); }, []);
  const today = todayIso();
  const tasks = tasksOn(data, today);
  const next = tasks.find((x) => x.status === 'todo');
  const paused = sessions.filter((x) => x.status === 'in_progress' && x.config.mode !== 'retry');
  const resume = next
    ? sessions.find(x => x.status === 'in_progress' && x.config.planTaskId === next.id)
    : paused[0];
  const done = sessions.filter((x) => x.status === 'done' && x.config.mode !== 'retry' && x.score).sort((a, b) => a.finishedAt - b.finishedAt);
  const period = learning.periods[0];
  const points = period.points.map(x => ({ value: x.score.total, label: t.date(x.at, { month: 'short', day: 'numeric' }) }));
  const lastDiag = done.filter(x => x.config.mode === 'diagnostic').at(-1);
  const { due, estimate: est, xp, focus: weak, accuracy, today: n, daysLeft: days, total } = learning;
  const count = Object.keys(mistakes).length;
  const goal = profile.dailyGoal || 20;
  const hour = new Date().getHours();
  const greeting = t(hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening');
  const name = profile.name?.trim().split(/\s+/)[0] || t('Student');
  const tip = weak ? t('You got {n}% right in {skill}. Try five more questions on this skill.', { n: weak.pct, skill: t(skillIndex[weak.id].name) })
    : !total ? t('Start with the diagnostic so I can find your strongest skills and show you where to focus.')
    : count ? t('Review your missed questions while the steps are fresh. Try them again before reading the solutions.')
    : t('Try a mixed drill to find the skills that need more practice.');
  const metrics = [
    [Icon.fire, 'Streak', learning.streak, t.n(learning.streak, 'day'), t('best {n}', { n: learning.bestStreak })],
    [Icon.target, 'Accuracy', accuracy == null ? '—' : accuracy + '%', '', t('Latest answer per question')],
    [Icon.bank, 'Questions solved', total, '', t('{n} this week', { n: learning.week })],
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
      <Focus resume={resume} tasks={tasks} next={next} answered={total} />
      <section className="card score-goal">
        <div className="card-head"><h3>{t('Score readiness')}</h3><button className="section-link" onClick={() => go('analytics')}>{t('Analytics')} <Icon.arrow /></button></div>
        {(!est || est.partial) && <div className="goal-line">{t('Goal')} <b>{profile.goal}</b></div>}
        {est && !est.partial && <>
          <div className="goal-line"><b>{est.total}</b><span>{t('Goal')} <b>{profile.goal}</b></span></div>
          <progress aria-label={t('Goal')} max={profile.goal - 400} value={Math.max(0, est.total - 400)} />
          <b>{est.total >= profile.goal ? t('Goal reached') : t('{n} points to goal', { n: profile.goal - est.total })}</b>
        </>}
        {est ? <>
          {!est.partial && <p className="muted">{t('Estimated score')} · {est.low}–{est.high}</p>}
          <div className="split"><div><small>{t('Reading & Writing')}</small><b>{est.rw ?? '—'}</b></div><div><small>{t('Math')}</small><b>{est.math ?? '—'}</b></div></div>
          <p className="muted">{t(est.partial ? 'Practice both sections for a full estimate.' : 'The total is a live estimate from your answers, not a guarantee.')}</p>
        </> : <>
          <p className="muted">{t('Answer at least 5 questions in a section to unlock your estimate.')}</p>
          <button className="btn btn-outline" onClick={() => startDiagnostic(t('Diagnostic test'))}>{t('Take the diagnostic')}</button>
        </>}
      </section>
    </div>

    <div className="card rv-metrics">
      {metrics.map(([Glyph, title, value, unit, sub]) => <div key={title}>
        <span><Glyph />{t(title)}</span>
        <b>{value} <small>{unit}</small></b>
        <small>{sub}</small>
      </div>)}
    </div>

    <div className="rv-columns rv-lower">
      <div className="rv-stack">
        <section className="card">
          <div className="card-head"><h3>{t("Today's study plan")}</h3><button className="section-link" onClick={() => go('plan')}>{t('Full plan')} <Icon.arrow /></button></div>
          <div className="rv-daily">
            <Ring value={n} max={goal} size={64} stroke={6} label={learning.dailyPct + '%'} />
            <div><b>{t('Daily goal')}</b><div className="muted">{t('{a} of {b} today', { a: n, b: goal })}</div></div>
            <button className="section-link" onClick={() => go('settings')}>{t('Edit')}</button>
          </div>
          {error && <button className="link-btn" onClick={() => refreshPlan(true)}>{t('Try again')}</button>}
          {data && !data.settings && <button className="btn btn-outline" onClick={() => go('plan')}>{t('Build my study plan')}</button>}
          {data?.settings && !tasks.length && <p className="muted">{t('Rest day')}</p>}
          {tasks.map((x) => <TaskRow key={x.id} task={x} compact />)}
          {paused.filter(x => x !== resume).slice(0, 3).map((x) => <div key={x.id} className="row"><div className="grow">{x.config.title}</div>
            <button className="btn btn-ghost" onClick={() => go('test/' + x.id)}>{t('Resume')}</button></div>)}
        </section>
        <Calendar byDay={learning.byDay} />
        {points.length > 0 && <section className="card"><h3>{t('Score progress')}</h3><LineChart points={points} goal={profile.goal} goalLabel={t('Goal')} /></section>}
      </div>
      <div className="rv-stack">
        <section className="card rv-coach">
          <h2><Icon.tutor /> Raven AI</h2>
          <p>{tip}</p>
          {weak && <button className="rv-five" onClick={() => launch(t(skillIndex[weak.id].name), filteredSet({ skill: weak.id }, 5), { mode: 'skill', timed: false })}>{t('Practice five')} <Icon.arrow /></button>}
          <Coach label={total ? 'Analyze progress' : 'Help me get started'} fallback={tip} />
        </section>
        <section className="card"><h3>{t('Review queue')}</h3>
          <div className="row"><div className="grow">{t('{n} open mistakes', { n: count })}</div><button className="section-link" onClick={() => go('mistakes')}>{t('Open')}</button></div>
          {!!due.length && <div className="row"><div className="grow">{t('{n} due for spaced review', { n: due.length })}</div><button className="section-link" onClick={review}>{t('Review')}</button></div>}
          <div className="row"><div className="grow">{t('{n} saved questions', { n: Object.keys(bookmarks || {}).length })}</div><button className="section-link" onClick={() => go('saved')}>{t('Open')}</button></div>
          {lastDiag && <div className="row"><div className="grow">{t('Latest diagnostic')} · {lastDiag.score.total}</div><button className="section-link" onClick={() => go('results/' + lastDiag.id)}>{t('Results')}</button></div>}
        </section>
      </div>
    </div>
    <SkillMap stats={period.skills} />
    <SubjectCards stats={period.subjects} />
    {user.role === 'student' && <ClassesDashboardCard />}
  </div>;
}
