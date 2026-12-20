import { useEffect, useMemo, useState } from 'react';
import { useStore, updateProfile, daysUntil, flushWrites } from '../store';
import { useT } from '../i18n';
import { go } from '../router';
import { Icon } from '../components/Icons';
import { getQuestion, isCorrect } from '../data/bank';
import { DOMAINS } from '../data/taxonomy';
import PlanForm, { PLAN_DEFAULTS, upcomingSatDates } from '../components/PlanForm';
import { startDiagnostic } from '../practice';
import { savePlan } from '../planState';

const KEY = 'raven-onboarding-v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* ignore */ } };
export const clearOnboardingDraft = () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } };

// Approximate SAT total-score percentiles (all test takers, recent College Board reports). Labelled as an estimate in the UI.
const PCT = [[400, 0], [600, 1], [700, 3], [800, 10], [900, 23], [1000, 40], [1100, 58], [1200, 74], [1300, 87], [1400, 94], [1500, 98], [1600, 99]];
export function percentileOf(total) {
  for (let i = 1; i < PCT.length; i++) {
    const [a, pa] = PCT[i - 1], [b, pb] = PCT[i];
    if (total <= b) return Math.round(pa + ((total - a) / (b - a)) * (pb - pa));
  }
  return 99;
}

/** 1st, 2nd, 23rd… in English; 1-й, 23-й in Russian. Percentiles under 1 read as "<1st". */
export function ordinal(t, p) {
  if ((t.lang || document.documentElement.lang) === 'ru') return p < 1 ? '<1-й' : `${p}-й`;
  if (p < 1) return '<1st';
  const s = p % 100 >= 11 && p % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[p % 10] || 'th');
  return p + s;
}

function Steps({ step }) {
  const t = useT();
  const names = [t('Goal'), t('Schedule'), t('Diagnostic'), t('Your plan')];
  return (
    <ol className="ob-steps" aria-label={t('Setup steps')}>
      {names.map((n, i) => <li key={n} className={i < step ? 'done' : i === step ? 'on' : ''}><span>{i < step ? <Icon.check /> : i + 1}</span>{n}</li>)}
    </ol>
  );
}

function DiagnosticResult({ session }) {
  const t = useT();
  const sc = session.score;
  const rows = useMemo(() => session.qids.map((id) => getQuestion(id)).filter(Boolean), [session]);
  const byDomain = DOMAINS.map((d) => {
    const qs = rows.filter((q) => q.domain === d.id);
    return { d, n: qs.length, c: qs.filter((q) => isCorrect(q, session.answers[q.id])).length };
  }).filter((x) => x.n);
  const low = Math.max(400, sc.total - 110), high = Math.min(1600, sc.total + 110);
  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="ob-score">
        <div>
          <div className="stat-label">{t('Your starting estimate')}</div>
          <div className="estimate"><b>{sc.total}</b><span>{low}–{high}</span></div>
          <div className="muted" style={{ marginTop: 6 }}>{t('≈ {p} percentile · {c} of {n} correct', { p: ordinal(t, percentileOf(sc.total)), c: sc.correct, n: sc.count })}</div>
        </div>
        <div className="split" style={{ marginTop: 0, minWidth: 240 }}>
          <div><small>{t('Reading & Writing')}</small><b>{sc.rw ?? '—'}</b></div>
          <div><small>{t('Math')}</small><b>{sc.math ?? '—'}</b></div>
        </div>
      </div>
      <div className="group-list">
        {byDomain.map(({ d, n, c }) => (
          <div className="g-row" key={d.id}>
            <div className="grow"><div style={{ fontWeight: 500 }}>{t(d.name)}</div><div className="muted">{t(d.section === 'rw' ? 'Reading & Writing' : 'Math')}</div></div>
            <div className="dots" aria-label={`${c}/${n}`}>{Array.from({ length: n }, (_, i) => <i key={i} className={i < c ? 'on' : ''} />)}</div>
            <b className="tnum" style={{ width: 40, textAlign: 'right' }}>{c}/{n}</b>
          </div>
        ))}
      </div>
      <p className="muted" style={{ margin: 0 }}>{t('Twenty questions give a rough first reading — a range, not a verdict. Every question you answer from now on sharpens the estimate.')}</p>
    </div>
  );
}

// First-run setup for new students: goal & test date → weekly availability → 20-question diagnostic → plan.
export default function Onboarding() {
  const t = useT();
  const profile = useStore((s) => s.profile);
  const user = useStore((s) => s.user);
  const sessions = useStore((s) => s.sessions);
  const draft = load();
  const diag = sessions.find((x) => x.id === draft.diagnosticId) || sessions.filter((x) => x.config.mode === 'diagnostic').sort((a, b) => b.startedAt - a.startedAt)[0];
  const diagDone = diag?.status === 'done' && diag.score;
  const [step, setStep] = useState(diagDone ? 3 : draft.step || 0);
  const [goal, setGoal] = useState(draft.goal || profile.goal || 1400);
  const [exam, setExam] = useState(draft.exam ?? profile.examDate ?? '');
  const [plan, setPlan] = useState({ ...PLAN_DEFAULTS, ...(draft.plan || {}) });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { save({ ...load(), step, goal, exam, plan }); }, [step, goal, exam, plan]);
  useEffect(() => { if (diagDone && step < 3) setStep(3); }, [diagDone]); // eslint-disable-line react-hooks/exhaustive-deps

  const dates = upcomingSatDates(3);
  const name = (user?.name || '').split(' ')[0];

  const next = () => {
    if (step === 0) updateProfile({ goal, ...(exam ? { examDate: exam } : {}) });
    setStep(step + 1);
  };
  const runDiagnostic = () => {
    const ok = startDiagnostic(t('Diagnostic test'));
    if (!ok) setErr(t('No questions match these filters.'));
  };
  const finish = async (withPlan) => {
    setBusy(true); setErr('');
    try {
      await flushWrites();
      if (withPlan) await savePlan(plan);
      updateProfile({ onboarded: true });
      await flushWrites();
      clearOnboardingDraft();
      go(withPlan ? 'plan' : 'dashboard');
    } catch (e) { setErr(e.message); setBusy(false); }
  };
  const skip = async () => { updateProfile({ onboarded: true }); await flushWrites(); clearOnboardingDraft(); go('dashboard'); };

  return (
    <div className="ob">
      <header className="ob-top">
        <div className="brand" style={{ padding: 0 }}>
          <div className="brand-mark"><svg width="20" height="20" viewBox="0 0 64 64"><path d="M10 42c7-2 11-9 15-15 3-5 8-9 14-9 3 0 5 1 7 3l6 1-6 3c0 9-6 17-16 19l-4 7-2-6c-5 0-9-1-14-3z" fill="currentColor" /></svg></div>
          <div className="brand-name">Raven <span>SAT</span></div>
        </div>
        <Steps step={step} />
        <button className="btn btn-plain btn-sm" onClick={skip}>{t('Skip for now')}</button>
      </header>

      <main className="ob-main">
        {step === 0 && (
          <section className="ob-card">
            <p className="eyebrow">{t('Welcome{name}', { name: name ? `, ${name}` : '' })}</p>
            <h1 className="title">{t('Let’s set your target.')}</h1>
            <p className="subtitle">{t('Two minutes of setup, then a short diagnostic. We use both to build a plan that fits your calendar.')}</p>
            <div className="field" style={{ marginTop: 28 }}>
              <label htmlFor="ob-goal">{t('Target score')}</label>
              <div className="ob-goal"><b className="tnum">{goal}</b><span className="muted">{t('≈ {p} percentile', { p: ordinal(t, percentileOf(goal)) })}</span></div>
              <input id="ob-goal" type="range" min="800" max="1600" step="10" value={goal} onChange={(e) => setGoal(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--accent)' }} />
            </div>
            <div className="field" style={{ marginTop: 22 }}>
              <label>{t('When is your SAT?')}</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {dates.map((d) => (
                  <button type="button" key={d} className={`day-pill wide ${exam === d ? 'on' : ''}`} onClick={() => setExam(d)}>
                    {t.date(d + 'T00:00:00', { month: 'long', day: 'numeric', year: 'numeric' })}
                  </button>
                ))}
                <input className="input" type="date" value={exam && !dates.includes(exam) ? exam : ''} onChange={(e) => setExam(e.target.value)} aria-label={t('Another date')} style={{ maxWidth: 180 }} />
              </div>
              <div className="muted">{exam ? t('{n} days to go. Official dates: check collegeboard.org.', { n: daysUntil(exam) }) : t('Not scheduled yet? Pick a likely date — you can change it any time.')}</div>
            </div>
            <div className="ob-actions"><button className="btn btn-primary btn-lg" onClick={next}>{t('Continue')}</button></div>
          </section>
        )}

        {step === 1 && (
          <section className="ob-card">
            <p className="eyebrow">{t('Your week')}</p>
            <h1 className="title">{t('How much time do you have?')}</h1>
            <p className="subtitle">{t('Be honest — a plan you can keep beats an ambitious one you skip. Raven fills each study day with the right mix of skill sets, mistake reviews and practice tests.')}</p>
            <div style={{ marginTop: 28 }}><PlanForm value={plan} onChange={setPlan} /></div>
            <div className="ob-actions">
              <button className="btn btn-ghost btn-lg" onClick={() => setStep(0)}>{t('Back')}</button>
              <button className="btn btn-primary btn-lg" disabled={!plan.days.length} onClick={next}>{t('Continue')}</button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="ob-card">
            <p className="eyebrow">{t('Diagnostic')}</p>
            <h1 className="title">{t('20 questions to find your level.')}</h1>
            <p className="subtitle">{t('10 Reading & Writing and 10 Math questions across every domain, in the same format as the real digital SAT. About 30 minutes, calculator included.')}</p>
            <div className="group-list" style={{ marginTop: 24 }}>
              {[[Icon.clock, t('30-minute timer'), t('You can hide it, like in Bluebook.')], [Icon.analytics, t('Desmos calculator and reference sheet'), t('Available on every Math question.')], [Icon.target, t('Your first score estimate'), t('Shown right after you submit, with a range by section.')]].map(([I, a, b]) => (
                <div className="g-row" key={a}><span className="plan-icon"><I /></span><div className="grow"><div style={{ fontWeight: 600 }}>{a}</div><div className="muted">{b}</div></div></div>
              ))}
            </div>
            {diag && diag.status === 'in_progress' && <div className="form-ok" style={{ marginTop: 16 }}>{t('You have a diagnostic in progress.')}</div>}
            {err && <div className="form-error">{err}</div>}
            <div className="ob-actions">
              <button className="btn btn-ghost btn-lg" onClick={() => setStep(1)}>{t('Back')}</button>
              {diag && diag.status === 'in_progress'
                ? <button className="btn btn-primary btn-lg" onClick={() => go('test/' + diag.id)}><Icon.play />{t('Resume diagnostic')}</button>
                : <button className="btn btn-primary btn-lg" onClick={runDiagnostic}><Icon.play />{t('Start diagnostic')}</button>}
            </div>
            <button className="btn btn-plain btn-sm" style={{ marginTop: 10 }} onClick={() => setStep(3)}>{t('Skip the diagnostic')}</button>
          </section>
        )}

        {step === 3 && (
          <section className="ob-card">
            <p className="eyebrow">{t('Your plan')}</p>
            <h1 className="title">{diagDone ? t('Here’s where you start.') : t('Ready to build your plan.')}</h1>
            <p className="subtitle">{diagDone
              ? t('Goal {g}. Your plan starts with the skills that cost you the most points.', { g: goal })
              : t('Without a diagnostic the plan starts balanced and adapts as soon as you answer questions.')}</p>
            {diagDone && <div style={{ marginTop: 24 }}><DiagnosticResult session={diag} /></div>}
            {err && <div className="form-error">{err}</div>}
            <div className="ob-actions">
              {!diagDone && <button className="btn btn-ghost btn-lg" onClick={() => setStep(2)}>{t('Take the diagnostic')}</button>}
              <button className="btn btn-primary btn-lg" disabled={busy} onClick={() => finish(true)}>{busy ? t('Building…') : t('Build my study plan')}</button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
