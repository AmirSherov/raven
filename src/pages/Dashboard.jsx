import { useEffect, useMemo, useState } from 'react';
import { useStore, streak, bestStreak, daysUntil, skillStats, answeredToday, answersByDay, estimateScore, xpOf, dueMistakes } from '../store';
import { go } from '../router';
import { useT } from '../i18n';
import { LineChart, Ring, Heatmap } from '../components/Charts';
import { Icon } from '../components/Icons';
import { allQuestions } from '../data/bank';
import { skillIndex } from '../data/taxonomy';
import ClassesDashboardCard from './classes/DashboardCard';
import { refreshOverview, useOverview } from './classes/classesState';
import { launch, smartQids, startHomework, weakSkills, minutesFor } from '../practice';
import { startSecondChance } from './Results';
import { usePlan, refreshPlan, startTask, todayIso } from '../planState';
import { TaskRow } from './StudyPlan';
import { percentileOf, ordinal } from './Onboarding';

function Countdown({ date }) {
  const t = useT();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(id); }, []);
  const ms = Math.max(0, new Date(date + 'T08:00:00') - now);
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return (
    <div className="countdown" aria-label={t('{n} days until your SAT', { n: d })}>
      <div className="muted" style={{ fontSize: 13 }}>{t('Until the SAT')}</div>
      <div className="cd-row"><b className="tnum">{d}</b><small>{t('days')}</small><b className="tnum">{h}</b><small>{t('hrs')}</small><b className="tnum">{m}</b><small>{t('min')}</small></div>
      <div className="muted" style={{ fontSize: 13 }}>{t.date(date + 'T00:00:00', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
    </div>
  );
}

function TodayPlan() {
  const t = useT();
  const { data } = usePlan();
  useEffect(() => { refreshPlan(); }, []);
  const today = todayIso();
  if (data && !data.settings) {
    return (
      <div className="card focus-card">
        <div className="grow">
          <p className="eyebrow" style={{ marginBottom: 4 }}>{t("Today's study plan")}</p>
          <h2 className="focus-title">{t('No plan yet')}</h2>
          <div className="muted">{t('Tell Raven when you can study and get a day-by-day plan until test day.')}</div>
        </div>
        <button className="btn btn-primary btn-lg" onClick={() => go('plan')}>{t('Build my study plan')} <Icon.arrow /></button>
      </div>
    );
  }
  const tasks = (data?.tasks || []);
  const todays = tasks.filter((x) => x.day === today);
  const next = todays.find((x) => x.status === 'todo') || tasks.find((x) => x.day > today && x.status === 'todo');
  const rest = todays.filter((x) => x !== next);
  const weekStart = new Date(); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const ws = `${weekStart.getFullYear()}-${String(weekStart.getMonth() + 1).padStart(2, '0')}-${String(weekStart.getDate()).padStart(2, '0')}`;
  const weekDone = tasks.filter((x) => x.day >= ws && x.day <= today && x.status === 'done');
  return (
    <div className="card focus-card">
      <div className="card-head" style={{ width: '100%', marginBottom: 0 }}>
        <h3>{t("Today's study plan")}</h3>
        <div className="muted" style={{ fontSize: 13 }}>{t.date(new Date(), { weekday: 'short', month: 'short', day: 'numeric' })} · <button className="section-link" onClick={() => go('plan')}>{t('Full plan')}</button></div>
      </div>
      {!data ? <div className="skeleton" style={{ height: 90, width: '100%' }} /> : next ? (
        <div className="focus-next">
          <div className="grow">
            <p className="eyebrow" style={{ marginBottom: 4 }}>{t('Up next')} · {t(next.kind === 'test' ? 'Practice test' : next.kind === 'review' ? 'Review' : next.section === 'rw' ? 'Reading & Writing' : 'Math')}{next.day !== today ? ' · ' + t.date(next.day + 'T00:00:00', { weekday: 'short' }) : ''}</p>
            <h2 className="focus-title">{t(next.title)}</h2>
            <span className="chip">{t('{n} questions · ~{m} min', { n: next.count, m: next.minutes })}</span>
          </div>
          <button className="btn btn-primary btn-lg" onClick={() => startTask(next, t)}>{t('Start session')} <Icon.arrow /></button>
        </div>
      ) : <div className="focus-next"><h2 className="focus-title">{todays.length ? t('All done for today') : t('Rest day')}</h2></div>}
      {rest.length > 0 && <div style={{ width: '100%' }}>{rest.map((x) => <TaskRow key={x.id} task={x} compact />)}</div>}
      <div className="focus-foot"><b>{t('This week')}</b> · {t('{q} questions answered · {n} tasks done', { q: weekDone.reduce((a, x) => a + (x.result?.count || x.count), 0), n: weekDone.length })}
        <button className="section-link" style={{ marginLeft: 'auto' }} onClick={() => go('analytics')}>{t('Skill progress')} →</button></div>
    </div>
  );
}

function Volume({ attempts, activity }) {
  const t = useT();
  const [range, setRange] = useState(14);
  const [metric, setMetric] = useState('n');
  const days = useMemo(() => answersByDay(attempts, range), [attempts, range]);
  const all = Object.values(attempts);
  const inRange = all.filter((a) => a.lastAt >= Date.now() - range * 86400000);
  const acc = inRange.length ? Math.round((inRange.filter((a) => a.last).length / inRange.length) * 100) : null;
  const active = activity.filter((d) => new Date(d + 'T00:00:00') >= Date.now() - range * 86400000).length;
  const max = Math.max(5, ...days.map((d) => d.n));
  return (
    <div className="card">
      <div className="card-head">
        <h3>{t('Volume')}</h3>
        <div className="seg seg-sm" role="radiogroup" aria-label={t('Range')}>
          {[[7, '7d'], [14, '14d'], [30, '30d'], [90, '90d']].map(([v, l]) => <button key={v} className={range === v ? 'on' : ''} onClick={() => setRange(v)}>{l}</button>)}
        </div>
      </div>
      <div className="metric-tabs">
        <button className={metric === 'n' ? 'on' : ''} onClick={() => setMetric('n')}><small>{t('Questions')}</small><b className="tnum">{inRange.length}</b></button>
        <div><small>{t('Accuracy')}</small><b className="tnum">{acc == null ? '—' : acc + '%'}</b></div>
        <div><small>{t('Active days')}</small><b className="tnum">{active}</b></div>
      </div>
      <div className="bars" style={{ height: 140, gap: range > 30 ? 1 : 4 }}>
        {days.map((d) => <div className="bar" key={d.day} title={`${t.date(d.day, { month: 'short', day: 'numeric' })}: ${d.n}`}><i style={{ height: `${(d.n / max) * 100}%` }} /></div>)}
      </div>
      <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>{t('Questions answered each day.')}</div>
    </div>
  );
}

const WEEK = 7 * 86400000;

function PlanItem({ icon: Ico, title, sub, action, onClick, done }) {
  return (
    <div className={`plan-item ${done ? 'done' : ''}`}>
      <span className="plan-icon">{done ? <Icon.check /> : <Ico />}</span>
      <div className="grow"><div className="ttl">{title}</div>{sub && <div className="muted">{sub}</div>}</div>
      {!done && action && <button className="btn btn-ghost btn-sm" onClick={onClick}>{action}</button>}
    </div>
  );
}

function ScoreEstimate({ est, goal }) {
  const t = useT();
  const pos = (v) => `${((v - 400) / 1200) * 100}%`;
  if (!est) {
    return (
      <div className="card">
        <h3>{t('Predicted score')}</h3>
        <div className="muted" style={{ margin: '6px 0 16px' }}>{t('Answer at least 5 questions in a section to unlock your estimate.')}</div>
        <button className="btn btn-primary btn-sm" onClick={() => go('practice')}>{t('Take a diagnostic')}</button>
      </div>
    );
  }
  return (
    <div className="card">
      <div className="card-head" style={{ marginBottom: 8 }}>
        <div><h3>{t('Predicted score')}</h3><div className="muted">{t('A range, not a promise · based on {n} answers', { n: est.evidence })}</div></div>
      </div>
      <div className="estimate"><b>{est.total}</b><span>{est.low}–{est.high}</span></div>
      <div className="range-bar" aria-hidden="true">
        <i style={{ left: pos(est.low), width: `calc(${pos(est.high)} - ${pos(est.low)})` }} />
        <em style={{ left: pos(goal) }} title={t('Goal')} />
      </div>
      <div className="range-scale"><span>400</span><span>{t('Goal')} {goal}</span><span>1600</span></div>
      <div className="split">
        <div><small>{t('Reading & Writing')}</small><b>{est.rw ?? '—'}</b></div>
        <div><small>{t('Math')}</small><b>{est.math ?? '—'}</b></div>
      </div>
      {est.partial && <div className="muted" style={{ marginTop: 10 }}>{t('Practice both sections for a full estimate.')}</div>}
    </div>
  );
}

export default function Dashboard() {
  const t = useT();
  const s = useStore();
  const overview = useOverview();
  useEffect(() => { if (s.user?.role === 'student') refreshOverview(); }, [s.user?.role]);
  const { profile, sessions, attempts, activity, mistakes } = s;
  const done = sessions.filter((x) => x.status === 'done' && x.config.mode !== 'retry' && x.score).sort((a, b) => a.finishedAt - b.finishedAt);
  const inProgress = sessions.filter((x) => x.status === 'in_progress' && x.config.mode !== 'retry');
  const points = done.filter((x) => x.qids.length >= 20).map((x) => ({ value: x.score.total, label: t.date(x.finishedAt, { month: 'short', day: 'numeric' }) }));
  const best = points.length ? Math.max(...points.map((p) => p.value)) : null;
  const cur = streak(activity);
  const bestS = bestStreak(activity);
  const answered = Object.keys(attempts).length;
  const total = allQuestions().length;
  const days = daysUntil(profile.examDate);
  const mistakeCount = Object.keys(mistakes).length;
  const goalToday = profile.dailyGoal || 20;
  const today = answeredToday(attempts);
  const est = useMemo(() => estimateScore(attempts, sessions), [attempts, sessions]);
  const xp = useMemo(() => xpOf(attempts, sessions), [attempts, sessions]);
  const week = useMemo(() => answersByDay(attempts, 14), [attempts]);
  const weekMax = Math.max(5, ...week.map((d) => d.n));
  const due = useMemo(() => dueMistakes(mistakes), [mistakes]);
  const all = Object.values(attempts);
  const accuracy = all.length ? Math.round((all.filter((a) => a.last).length / all.length) * 100) : null;
  const thisWeek = all.filter((a) => a.lastAt >= Date.now() - WEEK).length;
  const lastDiag = done.filter((x) => x.config.mode === 'diagnostic').slice(-1)[0];
  const weak = useMemo(() => weakSkills(attempts).filter((w) => w.attempted > 0).slice(0, 3), [attempts]);

  const focus = useMemo(() => {
    const st = skillStats(attempts);
    return Object.entries(st).filter(([, v]) => v.attempted >= 3)
      .map(([id, v]) => ({ id, name: skillIndex[id].name, pct: Math.round((v.correct / v.attempted) * 100) }))
      .sort((a, b) => a.pct - b.pct);
  }, [attempts]);

  const hour = new Date().getHours();
  const greet = t(hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening');
  const name = profile.name === 'Student' ? t('Student') : profile.name;

  // ---- today's plan: a short, ordered list built from what actually needs doing
  const startOfDay = new Date().setHours(0, 0, 0, 0);
  const smartDoneToday = sessions.some((x) => x.config.mode === 'smart' && x.status === 'done' && x.finishedAt >= startOfDay);
  const recentFull = done.some((x) => x.qids.length >= 40 && x.finishedAt > Date.now() - WEEK);
  const plan = [];
  (overview?.homework || []).filter((h) => h.practice).slice(0, 2).forEach((h) => plan.push({
    key: 'hw' + h.id, icon: Icon.users, title: h.title, sub: `${h.groupName} · ${t('{n} {q}', { n: h.practice.count, q: t.n(h.practice.count, 'question') })}`,
    action: t('Start'), onClick: () => startHomework(h),
  }));
  if (inProgress[0]) plan.push({ key: 'resume', icon: Icon.clock, title: t('Finish “{name}”', { name: inProgress[0].config.title }), sub: t('{a} of {b} answered', { a: Object.keys(inProgress[0].answers).length, b: inProgress[0].qids.length }), action: t('Resume'), onClick: () => go('test/' + inProgress[0].id) });
  plan.push({
    key: 'smart', icon: Icon.bolt, title: t('Smart drill · 10 questions'), done: smartDoneToday,
    sub: weak.length ? t('Targets {skills}', { skills: weak.map((w) => t(skillIndex[w.id]?.name)).join(', ') }) : t('Mixes skills to find your weak spots'),
    action: t('Start'), onClick: () => { const q = smartQids(10); if (!launch(t('Smart drill'), q, { mode: 'smart', minutes: minutesFor(q) })) go('practice'); },
  });
  if (due.length) plan.push({ key: 'mist', icon: Icon.refresh, title: t('Second look at {n} {m}', { n: Math.min(due.length, 10), m: t.n(Math.min(due.length, 10), 'mistake') }), sub: t('Spaced review beats re-reading'), action: t('Start review'), onClick: () => { const ids = due.slice(0, 10); startSecondChance(ids, Object.fromEntries(ids.map((q) => [q, mistakes[q]?.response ?? null])), t('Spaced review · {n} {q}', { n: ids.length, q: t.n(ids.length, 'question') })); } });
  if (!recentFull) plan.push({ key: 'full', icon: Icon.practice, title: t('Weekly practice test'), sub: t('A full or half test keeps your score estimate honest'), action: t('Choose'), onClick: () => go('practice') });

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{t('Welcome back')}</p>
          <h1 className="title">{t('Hey, {name}.', { name: (name || '').split(' ')[0] })}</h1>
          <p className="subtitle">{t('Here’s how your prep is looking.')}</p>
        </div>
        <Countdown date={profile.examDate} />
      </div>

      <div className="stat-strip">
        <div><div className="stat-label">{t('Streak')}</div><div className="stat-value">{cur}<small>{t.n(cur, 'day')}</small></div><div className="stat-foot">{t('best {n}', { n: bestS })}</div></div>
        <div><div className="stat-label">{t('Level')}</div>
          <div className="stat-value"><span className="level-badge" style={{ marginRight: 8 }}>{xp.level}</span></div>
          <div className="progress" style={{ marginTop: 6 }}><span style={{ width: `${(xp.into / xp.need) * 100}%` }} /></div>
          <div className="stat-foot tnum">{t('{a} XP to level {n}', { a: xp.need - xp.into, n: xp.level + 1 })}</div></div>
        <div><div className="stat-label">{t('Accuracy')}</div><div className="stat-value">{accuracy == null ? '—' : accuracy}<small>{accuracy == null ? '' : '%'}</small></div><div className="stat-foot">{t('last answer on each question')}</div></div>
        <div><div className="stat-label">{t('Questions solved')}</div><div className="stat-value">{answered}</div><div className="stat-foot">{t('{n} this week', { n: thisWeek })} · {t('{a} of {b} today', { a: today, b: goalToday })}</div></div>
      </div>

      <div className="dash-grid">
        <div className="dash-col">
          <div className="card">
            <h3>{t('Score readiness')}</h3>
            {est ? <>
              <div className="estimate" style={{ marginTop: 8 }}><b>{est.total}</b><span>{est.low}–{est.high}</span></div>
              <div className="muted">{t('Estimated range {a}–{b}', { a: est.low, b: est.high })}<br />{t('Estimated {p} percentile', { p: ordinal(t, percentileOf(est.total)) })}</div>
              <div className="range-bar" aria-hidden="true">
                <i style={{ left: `${((est.low - 400) / 1200) * 100}%`, width: `${((est.high - est.low) / 1200) * 100}%` }} />
                <em style={{ left: `${((profile.goal - 400) / 1200) * 100}%` }} title={t('Goal')} />
              </div>
              <div className="range-scale"><span>400</span><span>{t('Goal')} {profile.goal}</span><span>1600</span></div>
              <div className="split">
                <div><small>{t('Math')}</small><b>{est.math ?? '—'}</b></div>
                <div><small>{t('Reading & Writing')}</small><b>{est.rw ?? '—'}</b></div>
              </div>
              <p className="muted" style={{ fontSize: 13, marginBottom: 0 }}>{t('The total is a live estimate from your answers, not a guarantee.')}</p>
            </> : <>
              <div className="muted" style={{ margin: '6px 0 16px' }}>{t('Answer at least 5 questions in a section to unlock your estimate.')}</div>
              <button className="btn btn-primary btn-sm" onClick={() => go('onboarding')}>{t('Take the diagnostic')}</button>
            </>}
          </div>

          <div className="card">
            <h3>{t('Review queue')}</h3>
            <div className="queue">
              <div className="row"><div className="grow"><div className="ttl">{t('{n} open mistakes', { n: mistakeCount })}</div><div className="muted">{t('Redo them while the reasoning is fresh')}</div></div>
                <button className="section-link" disabled={!mistakeCount} onClick={() => go('mistakes')}>{t('Redo')}</button></div>
              <div className="row"><div className="grow"><div className="ttl">{t('{n} due for spaced review', { n: due.length })}</div><div className="muted">{t('Missed at least a day ago')}</div></div>
                <button className="section-link" disabled={!due.length} onClick={() => { const ids = due.slice(0, 10); startSecondChance(ids, Object.fromEntries(ids.map((q) => [q, mistakes[q]?.response ?? null])), t('Spaced review · {n} {q}', { n: ids.length, q: t.n(ids.length, 'question') })); }}>{t('Review')}</button></div>
              <div className="row"><div className="grow"><div className="ttl">{t('{n} saved questions', { n: Object.keys(s.bookmarks || {}).length })}</div><div className="muted">{t('Bookmarked to revisit')}</div></div>
                <button className="section-link" onClick={() => go('saved')}>{t('Open')}</button></div>
              {lastDiag && <div className="row"><div className="grow"><div className="ttl">{t('Latest diagnostic')}</div><div className="muted">{t('{s} · {c} of {n} correct', { s: lastDiag.score.total, c: lastDiag.score.correct, n: lastDiag.score.count })}</div></div>
                <button className="section-link" onClick={() => go('results/' + lastDiag.id)}>{t('Results')}</button></div>}
            </div>
          </div>
        </div>

        <div className="dash-col">
          {s.user?.role === 'student' && <TodayPlan />}
          <div className="card">
            <h3>{t('Pick up where you left off')}</h3>
            {inProgress.length === 0 && <div className="muted" style={{ marginTop: 6 }}>{t('Nothing is half-finished. Anything you pause — a focused set or a practice test — waits for you here.')}</div>}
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
          <Volume attempts={attempts} activity={activity} />
        </div>
      </div>

      {s.user?.role === 'student' && <ClassesDashboardCard />}

      <div className="grid g3" style={{ marginTop: 16 }}>
        <div className="card span2">
          <div className="card-head">
            <div>
              <h3>{t('Score progress')}</h3>
              <div className="muted">{points.length ? t('{n} completed {tests} · best {best}', { n: points.length, tests: t.n(points.length, 'test'), best }) : t('Complete a practice test to start your graph')}</div>
            </div>
            <div className="legend"><span><i style={{ background: 'var(--accent)' }} />{t('Estimated score')}</span><span><i style={{ background: 'transparent', border: '1px dashed var(--accent)' }} />{t('Goal')}</span></div>
          </div>
          {points.length
            ? <LineChart points={points} goal={profile.goal} goalLabel={t('Goal')} />
            : <div className="empty"><div className="empty-icon"><Icon.analytics /></div><h3>{t('No scores yet')}</h3><p>{t('Your progress line appears here after your first test.')}</p><button className="btn btn-primary" onClick={() => go('practice')}>{t('Take a test')}</button></div>}
        </div>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <h3>{t('Last 14 days')}</h3>
            <div className="muted">{t('Questions answered per day')}</div>
            <div className="bars" style={{ height: 110 }}>
              {week.map((d) => (
                <div className="bar" key={d.day} title={`${t.date(d.day, { month: 'short', day: 'numeric' })}: ${d.n}`}>
                  <i style={{ height: `${(d.n / weekMax) * 100}%`, opacity: d.n >= goalToday ? 1 : 0.45 }} />
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="stat-label" style={{ marginBottom: 8 }}>{cur > 0 ? t('{n} {days} strong', { n: cur, days: t.n(cur, 'day') }) : t('Day one starts now')}</div>
            <Heatmap activity={activity} weeks={16} />
          </div>
        </div>
      </div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card">
          <h3>{t('Focus areas')}</h3>
          <div className="muted" style={{ marginBottom: 8 }}>{t('Your weakest skills (min. 3 questions)')}</div>
          {focus.length === 0 && <div className="muted">{t('Answer a few questions to see where to focus.')}</div>}
          {focus.slice(0, 4).map((f) => (
            <div key={f.id} className="row">
              <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{t(f.name)}</div></div>
              <span className={`tnum ${f.pct < 50 ? 'bad-text' : f.pct < 75 ? 'warn-text' : 'good-text'}`} style={{ fontWeight: 600 }}>{f.pct}%</span>
            </div>
          ))}
          {focus.length > 0 && <button className="btn btn-ghost btn-sm" style={{ marginTop: 12 }} onClick={() => go('analytics')}>{t('See full breakdown')}</button>}
        </div>
      </div>
    </div>
  );
}
