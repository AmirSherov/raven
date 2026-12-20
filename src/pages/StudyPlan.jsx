import { subjects } from '../subjects';
import { skillIndex } from '../data/taxonomy';
import Coach from '../components/Coach';
import { useEffect, useMemo, useState } from 'react';
import { useStore, daysUntil, updateProfile } from '../store';
import { useT } from '../i18n';
import { Icon } from '../components/Icons';
import { Modal, confirmDialog } from '../components/Modal';
import PlanForm, { PLAN_DEFAULTS } from '../components/PlanForm';
import { usePlan, refreshPlan, savePlan, rebuildPlan, setTaskStatus, startTask, todayIso, deletePlan } from '../planState';
import { notificationsSupported, notificationPermission, askNotifications } from '../reminders';


const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromIso = (s) => new Date(s + 'T00:00:00');
const mondayOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

export function TaskRow({ task, compact }) {
  const t = useT();

  const subject = subjects.find((s) => s.domains.includes(skillIndex[task.skill]?.domain));
  const done = task.status === 'done';
  const dim = task.status === 'skipped' || task.status === 'missed';
  const sub = task.kind === 'test'
    ? t('{n} questions · {m} min · timed', { n: task.count, m: task.minutes })
    : t('{n} questions · ~{m} min', { n: task.count, m: task.minutes });
  return (
    <div className={`plan-item task ${done ? 'done' : ''} ${dim ? 'dim' : ''}`}>
      <button className="task-check" aria-label={t(done ? 'Mark as not done' : 'Mark as done')} aria-pressed={done}
        onClick={() => setTaskStatus(task.id, done ? 'todo' : 'done')}>{done && <Icon.check />}</button>
      <span className="task-kind">{t(task.kind === 'skill' ? (subject?.name || (task.section === 'rw' ? 'Reading & Writing' : 'Math')) : task.kind === 'test' ? (task.count >= 90 ? 'Full test' : 'Half practice test') : task.kind === 'review' ? 'Review' : 'Check-in')}</span>
      <div className="grow">
        <div className="ttl">{t(task.title)}</div>
        <div className="muted">
          {sub}
          {task.difficulty && task.difficulty !== 'all' && <> · {t(task.difficulty)}</>}
          {done && task.result && <> · <b className="tnum">{task.result.correct}/{task.result.count}</b></>}
          {task.status === 'missed' && <> · {t('missed')}</>}
          {task.status === 'skipped' && <> · {t('skipped')}</>}
        </div>
      </div>
      {!done && !compact && task.status !== 'skipped' && (
        <button className="btn btn-ghost btn-sm" onClick={() => setTaskStatus(task.id, 'skipped')} title={t('Skip')} aria-label={t('Skip')}>{t('Skip')}</button>
      )}
      {!done && <button className={`btn btn-sm ${task.kind === 'test' ? 'btn-primary' : 'btn-outline'}`} onClick={() => startTask(task, t)}><Icon.play />{t(task.kind === 'test' ? 'Take the test' : 'Start')}</button>}
    </div>
  );
}

function Settings({ initial, onClose }) {
  const t = useT();
  const profile = useStore((s) => s.profile);
  const [v, setV] = useState({ ...PLAN_DEFAULTS, ...(initial || {}) });
  const [exam, setExam] = useState(profile.examDate || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    setBusy(true); setErr('');
    try {
      if (exam && exam !== profile.examDate) { updateProfile({ examDate: exam }); await new Promise((r) => setTimeout(r, 700)); }
      await savePlan(v); onClose();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal onClose={onClose} size="lg" title={t('Plan settings')} dismissible={!busy}
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>{t('Cancel')}</button>
        <button className="btn btn-primary" disabled={busy || !v.days.length} onClick={save}>{busy ? t('Saving…') : t('Save and rebuild')}</button>
      </>}>
        <div className="field" style={{ marginBottom: 18 }}>
          <label htmlFor="plan-exam">{t('Test day')}</label>
          <input id="plan-exam" className="input" type="date" value={exam} onChange={(e) => setExam(e.target.value)} style={{ maxWidth: 200 }} />
        </div>
        <PlanForm value={v} onChange={setV} compact />
        {err && <div className="form-error">{err}</div>}
    </Modal>
  );
}

function Create() {
  const t = useT();
  const [v, setV] = useState(PLAN_DEFAULTS);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <div className="page">
      <div className="page-head"><div><p className="eyebrow">{t('Your adaptive roadmap')}</p><h1 className="title">{t('Build your study plan')}</h1>
        <p className="subtitle">{t('Tell Raven when you can study. It lays out every day until your test and adapts as your results change.')}</p></div><Coach kind="plan" label="Help me plan" /></div>
      <div className="card" style={{ maxWidth: 760 }}>
        <PlanForm value={v} onChange={setV} />
        {err && <div className="form-error">{err}</div>}
        <div style={{ marginTop: 22 }}>
          <button className="btn btn-primary btn-lg" disabled={busy || !v.days.length} onClick={async () => { setBusy(true); try { await savePlan(v); } catch (e) { setErr(e.message); } setBusy(false); }}>
            {busy ? t('Building…') : t('Build my study plan')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function StudyPlan() {
  const t = useT();
  const profile = useStore((s) => s.profile);
  const { data, error } = usePlan();
  const [settings, setSettings] = useState(false);
  const [week, setWeek] = useState(null);
  const [view, setView] = useState('list');
  const [perm, setPerm] = useState(notificationPermission());
  useEffect(() => { refreshPlan(true); }, []);

  const today = todayIso();
  const tasks = data?.tasks || [];
  const startMonday = mondayOf(new Date());
  const weeks = useMemo(() => {
    const last = tasks.length ? fromIso(tasks[tasks.length - 1].day) : addDays(startMonday, 6);
    const n = Math.max(1, Math.ceil((mondayOf(last) - startMonday) / (7 * 86400000)) + 1);
    return Array.from({ length: Math.min(n, 30) }, (_, i) => {
      const from = addDays(startMonday, i * 7), to = addDays(from, 6);
      const ts = tasks.filter((x) => x.day >= iso(from) && x.day <= iso(to));
      const done = ts.filter((x) => x.status === 'done').length;
      return { i, from, to, ts, pct: ts.length ? Math.round((done / ts.length) * 100) : 0 };
    });
  }, [tasks]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return <div className="page"><div className="skeleton" style={{ height: 180 }} />{error && <div className="form-error">{error}</div>}</div>;
  if (!data.settings) return <Create />;

  const firstOpen = weeks.findIndex((x) => x.ts.some((y) => y.day >= today));
  const wi = week ?? Math.max(0, firstOpen);
  const w = weeks[Math.min(wi, weeks.length - 1)];
  const todayTasks = tasks.filter((x) => x.day === today);
  const focus = todayTasks.find((x) => x.status === 'todo') || tasks.find((x) => x.day >= today && x.status === 'todo');
  const thisWeek = weeks[0];
  const weekQ = thisWeek.ts.reduce((a, x) => a + x.count, 0);
  const weekDoneQ = thisWeek.ts.filter((x) => x.status === 'done').reduce((a, x) => a + (x.result?.count || x.count), 0);
  const weekMin = thisWeek.ts.reduce((a, x) => a + x.minutes, 0);
  const missed = tasks.filter((x) => x.status === 'missed' && x.day >= iso(addDays(new Date(), -7))).length;
  const health = missed >= 4 ? 'Recovery mode' : missed >= 1 ? 'Slightly behind' : 'On track';
  const days = daysUntil(profile.examDate);
  const byDay = {};
  for (const x of w.ts) (byDay[x.day] = byDay[x.day] || []).push(x);
  const dayKeys = Array.from({ length: 7 }, (_, i) => iso(addDays(w.from, i)));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{t('Your adaptive roadmap')}</p>
          <h1 className="title">{t('Your study plan')}</h1>
          <p className="subtitle">{t('Rebuilt every day from your latest results · created {d}', { d: t.date(data.createdAt, { month: 'short', day: 'numeric' }) })}</p>
        </div>
        <div className="hero-actions" style={{ marginTop: 0 }}>
          <Coach kind="plan" label="Review my plan" fallback={focus && t(focus.title)} />
          <button className="btn btn-ghost" onClick={() => rebuildPlan()}><Icon.refresh />{t('Rebuild')}</button>
          <button className="btn btn-outline" onClick={() => setSettings(true)}><Icon.settings />{t('Plan settings')}</button>
        </div>
      </div>

      <div className="card focus-card">
        <div className="grow">
          <p className="eyebrow" style={{ marginBottom: 4 }}>{focus?.day === today ? t("Today's focus") : <>{t('Up next')}{focus && ' · ' + t.date(focus.day + 'T00:00:00', { weekday: 'long', month: 'short', day: 'numeric' })}</>}</p>
          {focus ? <>
            <h2 className="focus-title">{t(focus.title)}</h2>
            <span className="chip">{focus.kind === 'test' ? t('Timed · start when you can focus') : t('{n} questions · ~{m} min', { n: focus.count, m: focus.minutes })}</span>
          </> : <h2 className="focus-title">{t('All done for today')}</h2>}
        </div>
        {focus && <button className="btn btn-primary btn-lg" onClick={() => startTask(focus, t)}>{t(focus.kind === 'test' ? 'Open practice test' : 'Start session')} <Icon.arrow /></button>}
        <div className="focus-foot"><b>{t('This week')}</b> · {t('{q} questions answered · {n} tasks done', { q: weekDoneQ, n: thisWeek.ts.filter((x) => x.status === 'done').length })}</div>
      </div>

      {notificationsSupported() && perm === 'default' && data.settings.reminderTime && (
        <div className="notice">
          <Icon.clock />
          <div className="grow">{t('Get a reminder at {time} on study days while Raven is open in a tab.', { time: data.settings.reminderTime })}</div>
          <button className="btn btn-outline btn-sm" onClick={async () => setPerm(await askNotifications())}>{t('Turn on reminders')}</button>
        </div>
      )}

      <div className="plan-layout">
        <div className="card">
          <div className="card-head">
            <div>
              <h3 style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
                {wi === 0 ? t('This week') : t('Week {n}', { n: wi + 1 })}
                <span className="muted" style={{ fontWeight: 400, fontSize: 14 }}>{t.date(w.from, { month: 'short', day: 'numeric' })} – {t.date(w.to, { month: 'short', day: 'numeric' })}</span>
                {wi === 0 && missed > 0 && <span className="chip warn">{t('{n} to catch up', { n: missed })}</span>}
              </h3>
            </div>
            <div className="seg" role="radiogroup" aria-label={t('View')}>
              <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}>{t('List')}</button>
              <button className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')}>{t('Grid')}</button>
            </div>
          </div>
          <div className="progress" style={{ margin: '4px 0 6px' }}><span style={{ width: `${w.pct}%` }} /></div>
          <div className="muted" style={{ textAlign: 'right', fontSize: 13 }}>{t('{a} of {b} tasks · {q} questions', { a: w.ts.filter((x) => x.status === 'done').length, b: w.ts.length, q: w.ts.reduce((a, x) => a + x.count, 0) })}</div>
          <div className="week-tabs" role="tablist">
            {weeks.map((x) => (
              <button key={x.i} role="tab" aria-selected={x.i === wi} className={x.i === wi ? 'on' : ''} onClick={() => setWeek(x.i)}>
                <b>{x.i === 0 ? t('This week') : `${t.date(x.from, { month: 'short', day: 'numeric' })}`}</b>
                <small>{x.i === 0 ? t('{p}% done', { p: x.pct }) : t('{n} tasks', { n: x.ts.length })}</small>
              </button>
            ))}
          </div>

          {view === 'list' ? (
            <div className="day-list">
              {dayKeys.filter((d) => byDay[d]).map((d) => (
                <div key={d} className={`day-block ${d === today ? 'today' : ''} ${d < today ? 'past' : ''}`}>
                  <div className="day-label">
                    <small>{t.date(fromIso(d), { weekday: 'short' })}</small>
                    <b className="tnum">{fromIso(d).getDate()}</b>
                    {d === today && <span className="chip accent">{t('Today')}</span>}
                  </div>
                  <div className="day-tasks">{byDay[d].map((x) => <TaskRow key={x.id} task={x} />)}</div>
                </div>
              ))}
              {!w.ts.length && <div className="empty"><h3>{t('Rest week')}</h3><p>{t('No study days scheduled in this week.')}</p></div>}
            </div>
          ) : (
            <div className="week-grid">
              {dayKeys.map((d) => (
                <div key={d} className={`wg-day ${d === today ? 'today' : ''}`}>
                  <div className="wg-head"><small>{t.date(fromIso(d), { weekday: 'short' })}</small><b>{fromIso(d).getDate()}</b></div>
                  {(byDay[d] || []).map((x) => (
                    <button key={x.id} className={`wg-task k-${x.section || x.kind} ${x.status}`} onClick={() => x.status !== 'done' && startTask(x, t)} title={t(x.title)}>
                      <span>{t(x.title)}</span><small>{x.minutes} {t('min')}</small>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        <aside style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <div className="card">
            <div className="stat-label">{t('Test day')}</div>
            <div className="stat-value">{days}<small>{t('days to test day · {d}', { d: t.date(profile.examDate + 'T00:00:00', { month: 'short', day: 'numeric' }) })}</small></div>
            <div className="hr" />
            <div className="kv"><span>{t('Plan health')}</span><b className={missed >= 4 ? 'bad-text' : missed ? 'warn-text' : 'good-text'}>{t(health)}</b></div>
            <div className="kv"><span>{t('This week')}</span><b className="tnum">{t('{a} / {b} questions · {h} h', { a: weekDoneQ, b: weekQ, h: Math.round((weekMin / 60) * 10) / 10 })}</b></div>
            <div className="progress" style={{ marginTop: 8 }}><span style={{ width: `${weekQ ? Math.min(100, (weekDoneQ / weekQ) * 100) : 0}%` }} /></div>
          </div>
          <div className="card">
            <h3>{t('How the plan adapts')}</h3>
            <ul className="bullets">
              <li>{t('Weakest skills come first, at a difficulty one step above your accuracy.')}</li>
              <li>{t('Open mistakes trigger review sessions every other study day.')}</li>
              <li>{t('Practice tests follow your cadence, with a final full test a week before the exam.')}</li>
              <li>{t('Missed days are not piled on — the plan re-spreads the work.')}</li>
            </ul>
            <button className="btn btn-plain btn-sm" style={{ marginTop: 6 }} onClick={async () => { if (await confirmDialog(t('Delete your study plan? Finished work stays in your history.'), { title: t('Delete plan'), confirmLabel: t('Delete plan') })) deletePlan(); }}>{t('Delete plan')}</button>
          </div>
        </aside>
      </div>
      {settings && <Settings initial={data.settings} onClose={() => setSettings(false)} />}
    </div>
  );
}
