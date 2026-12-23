import { useState } from 'react';
import { Pace } from '../components/PracticeInsights';
import Coach from '../components/Coach';
import { Icon } from '../components/Icons';
import NextStep from '../components/NextStep';
import { useStore } from '../store';
import { skillIndex } from '../data/taxonomy';
import { go } from '../router';
import { useT } from '../i18n';
import { AttemptView } from './classes/AttemptView';

// Adaptive tests: what each first module led to.
function ModulePath({ session }) {
  const t = useT();
  const routes = session.config.routes;
  if (!routes || !session.modules) return null;
  const part = (m) => { const ids = session.qids.slice(m.start, m.end); return `${ids.filter((q) => session.grades[q]).length}/${ids.length}`; };
  return <section className="card module-path">
    <h3>{t('How the test adapted')}</h3>
    {['rw', 'math'].filter((s) => routes[s]).map((s) => {
      const [first, second] = session.modules.filter((m) => m.section === s);
      const harder = routes[s].level === 'harder';
      return <div key={s} className="module-row">
        <b>{t(s === 'rw' ? 'Reading & Writing' : 'Math')}</b>
        <span>{t('Module 1')} <b className="tnum">{part(first)}</b></span>
        <Icon.arrow />
        <span>{t('Module 2')} <b className="tnum">{part(second)}</b></span>
        <span className={`chip ${harder ? 'accent' : ''}`}>{t(harder ? 'Harder' : 'Easier')}</span>
      </div>;
    })}
    <p className="muted">{t('60% correct in module 1 opens the harder module 2, where the top scores are. The scale takes the difficulty into account and is an estimate, not the official one.')}</p>
  </section>;
}

// Homework whose answers the teacher reveals later: confirm it was sent, show what was answered, keep correctness hidden.
function HiddenResults({ session }) {
  const t = useT();
  const answered = session.qids.filter((q) => session.answers[q] != null && session.answers[q] !== '').length;
  const mins = Math.round((session.elapsed || 0) / 60);
  return (
    <div className="page">
      <div className="page-head"><div>
        <p className="eyebrow">{t('Homework submitted')}</p>
        <h1 className="title">{session.config.title}</h1>
        <p className="subtitle">{t.dateTime(session.finishedAt)} · {mins} {t.n(mins, 'min')}</p>
      </div></div>
      <div className="grid g2">
        <div className="card"><div className="stat-label">{t('Answered')}</div><div className="stat-value">{answered}<small>/ {session.qids.length}</small></div></div>
        <div className="card"><div className="stat-label">{t('Time')}</div><div className="stat-value">{mins}<small> {t.n(mins, 'min')}</small></div></div>
      </div>
      <div className="card tinted" style={{ marginTop: 16 }}>
        <h3>{t('Your teacher will reveal the answers later')}</h3>
        <div className="muted">{t('Your work has been sent. Correct answers and explanations will appear in your class once your teacher allows it.')}</div>
        {session.config.groupId && <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={() => go('classes/' + session.config.groupId)}>{t('Back to class')}</button>}
      </div>
    </div>
  );
}

export default function Results({ id }) {
  const t = useT();
  const session = useStore((s) => s.sessions.find((x) => x.id === id));
  const onboarded = useStore((s) => s.profile.onboarded);
  const [pick, setPick] = useState(null);
  if (session?.config?.mode === 'diagnostic' && !onboarded) { go('onboarding'); return null; }
  if (session?.config.mode === 'homework' && session.status === 'done' && !session.config.reveal) return <HiddenResults session={session} />;
  if (!session || !session.score) return <div className="page"><div className="empty"><h3>{t('Results not found')}</h3><button className="btn btn-primary" onClick={() => go('practice')}>{t('Back to practice')}</button></div></div>;
  const { score } = session;
  const hw = session.config.mode === 'homework';

  const attempt = {
    answers: session.qids.map((q) => ({ q, a: session.answers[q], ok: session.grades[q], t: session.times?.[q], f: session.flagged.includes(q) })),
    correct: score.correct, count: score.count, finishedAt: session.finishedAt,
  };
  const summary = Object.entries(session.skillSummary).map(([id, v]) =>
    t(skillIndex[id]?.name || id) + ' ' + v.correct + '/' + v.total + ' (' + t('Omitted') + ' ' + v.omitted + ')').join(', ');
  const mins = Math.round((session.elapsed || 0) / 60);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{t('Results')}</p>
          <h1 className="title">{session.config.title}</h1>
          <p className="subtitle">{t.dateTime(session.finishedAt)} · {mins} {t.n(mins, 'min')}</p>
        </div>
        <Coach key={id} kind="results" label="Analyze session" context={summary} fallback={summary} />
      </div>

      {hw && (
        <div className="card tinted hw-sent">
          <span className="check on" aria-hidden="true">✓</span>
          <div className="grow"><b>{t('Homework submitted')}</b><div className="muted">{t('Your teacher sees this result and every answer.')}</div></div>
          {session.config.groupId && <button className="btn btn-ghost btn-sm" onClick={() => go('classes/' + session.config.groupId)}>{t('Back to class')}</button>}
        </div>
      )}

      {score.count < 20 || score.math == null || score.rw == null ? (
        <div className="grid g2">
          <div className="card">
            <div className="stat-label">{t('Accuracy')}</div>
            <div className="stat-value">{session.accuracy}%</div>
            <div className="muted">{score.correct} / {score.count} {t('Correct')}</div>
          </div>
          <div className="card">
            <h3>{t('Skills')}</h3>
            {Object.entries(session.skillSummary).map(([skill, v]) => <div className="row" key={skill}>
              <div className="grow">{t(skillIndex[skill]?.name || skill)}</div><b>{v.correct}/{v.total}</b>
            </div>)}
          </div>
        </div>
      ) : <div className="grid g4">
        <div className="card accent">
          <div className="stat-label">{t('Estimated total')}</div>
          <div className="stat-value accent-text">{score.total}</div>
          <div className="stat-foot">{t('400–1600 scale')}</div>
        </div>
        <div className="card">
          <div className="stat-label">{t('Reading & Writing')}</div>
          <div className="stat-value">{score.rw ?? '—'}</div>
          <div className="stat-foot">200–800</div>
        </div>
        <div className="card">
          <div className="stat-label">{t('Math')}</div>
          <div className="stat-value">{score.math ?? '—'}</div>
          <div className="stat-foot">200–800</div>
        </div>
        <div className="card">
          <div className="stat-label">{t('Correct')}</div>
          <div className="stat-value">{score.correct}<small>/ {score.count}</small></div>
          <div className="progress" style={{ marginTop: 12 }}><span style={{ width: `${(score.correct / score.count) * 100}%` }} /></div>
        </div>
      </div>}

      <ModulePath session={session} />
      <NextStep session={session} />

      <h2 className="section">{t('Question review')}</h2>
      <div className="card"><AttemptView key={id} attempt={attempt} own pick={pick} /></div>
      <Pace data={session.pace} single onPick={(index) => setPick({ index })} />
    </div>
  );
}
