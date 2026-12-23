// Shown after every finished session: closes the loop from a result to the next useful thing to do.
import { useEffect } from 'react';
import { useStore } from '../store';
import { go } from '../router';
import { useT } from '../i18n';
import { Icon } from './Icons';
import { startSecondChance } from '../practice';
import { nextAction, refreshPlan, tasksOn, todayIso, usePlan } from '../planState';
import { isFixed } from '../pages/classes/AttemptView';

export default function NextStep({ session }) {
  const t = useT();
  const { data } = usePlan();
  const learning = useStore((s) => s.learning);
  const attempts = useStore((s) => s.attempts);
  useEffect(() => { refreshPlan(true); }, [session.id]);

  const { config, grades = {}, finishedAt } = session;
  const missed = config.mode === 'retry' ? [] : session.qids.filter((q) => grades[q] === false);
  const open = missed.filter((q) => !isFixed(attempts[q], finishedAt));
  // The plan and review queue refresh a moment after the session ends: leave out what was just finished.
  const plan = data && { ...data, tasks: (data.tasks || []).map((x) => (x.id === config.planTaskId ? { ...x, status: 'done' } : x)) };
  const fresh = Date.now() - finishedAt < 300000;
  const due = fresh ? learning.due.filter((q) => !session.qids.includes(q)) : learning.due;
  const today = tasksOn(plan, todayIso());
  const done = today.filter((x) => x.status === 'done').length;
  const left = today.some((x) => x.status === 'todo');
  const action = nextAction(plan, { ...learning, due }, t);

  const batch = open.slice(0, 20);
  const fix = open.length > 0 && {
    title: t('Second chance: {n} {m}', { n: open.length, m: t.n(open.length, 'mistake') }),
    info: t('Try them again before reading the explanations.'),
    label: t('Start mini test') + (open.length > batch.length ? ` · ${batch.length}` : ''),
    start: () => startSecondChance(batch, Object.fromEntries(batch.map((q) => [q, session.answers[q] ?? null])), `${t('Second chance')} · ${config.title}`, { from: session.id }),
  };
  const complete = today.length > 0 && !left && {
    title: t('Daily plan complete'), info: t('Everything planned for today is done.'), label: t('Dashboard'), start: () => go('dashboard'),
  };
  const main = fix || complete || { ...action, label: t('Start session') };

  return (
    <section className="card next-step" aria-label={t('Next step')}>
      <div className="grow">
        <p className="eyebrow">{t('Next step')}</p>
        <h2>{main.title}</h2>
        <p className="muted">{main.info}</p>
        {!fix && missed.length > 0 && <p className="good-text next-note"><Icon.check />{t('Every mistake from this session is fixed.')}</p>}
      </div>
      <div className="next-actions">
        <button className="btn btn-primary btn-lg" onClick={main.start}>{main.label} <Icon.arrow /></button>
        {fix && left && <button className="btn btn-plain btn-sm" onClick={action.start}>{t('Next in plan: {name}', { name: action.title })}</button>}
      </div>
      {today.length > 0 && <div className="next-plan">
        <span>{t('Tasks today: {n} of {total}', { n: done, total: today.length })}</span>
        <div className="progress"><span style={{ width: `${(done / today.length) * 100}%` }} /></div>
      </div>}
    </section>
  );
}
