import { Pace, Similar } from '../components/PracticeInsights';
import Coach from '../components/Coach';
import { useStore, createSession } from '../store';
import { getQuestion, isCorrect } from '../data/bank';
import { skillIndex } from '../data/taxonomy';
import { go } from '../router';
import { useT } from '../i18n';

export function startSecondChance(qids, prev, title, extra = {}) {
  const id = createSession({ mode: 'retry', title, prev, ...extra }, qids);
  go('retry/' + id);
}

export const fmtSecs = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : `${Math.round(s)}s`);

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
  if (session?.config?.mode === 'diagnostic' && !onboarded) { go('onboarding'); return null; }
  if (!session || !session.score) return <div className="page"><div className="empty"><h3>{t('Results not found')}</h3><button className="btn btn-primary" onClick={() => go('practice')}>{t('Back to practice')}</button></div></div>;
  const { score } = session;
  const hw = session.config.mode === 'homework';
  if (hw && session.config.reveal === false) return <HiddenResults session={session} />;
  const rows = session.qids.map((qid, i) => {
    const q = getQuestion(qid);
    return { i, q, resp: session.answers[qid], ok: q && isCorrect(q, session.answers[qid]) };
  }).filter((r) => r.q);
  const wrong = rows.filter((r) => !r.ok);
  const counts = {};
  for (const r of rows) {
    const key = t(skillIndex[r.q.skill].name);
    const v = (counts[key] ||= { correct: 0, total: 0, omitted: 0 });
    v.total++;
    if (r.ok) v.correct++;
    if (r.resp == null || r.resp === '') v.omitted++;
  }
  const summary = Object.entries(counts).map(([key, v]) => key + ' ' + v.correct + '/' + v.total + ' (' + t('Omitted') + ' ' + v.omitted + ')').join(', ');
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
            <div className="stat-value">{Math.round(100 * score.correct / score.count)}%</div>
            <div className="muted">{score.correct} / {score.count} {t('Correct')}</div>
          </div>
          <div className="card">
            <h3>{t('Skills')}</h3>
            {Object.entries(counts).map(([skill, v]) => <div className="row" key={skill}>
              <div className="grow">{skill}</div><b>{v.correct}/{v.total}</b>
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

      <Pace sessions={[session]} single />
      {wrong.length > 0 && (
        <div className="card accent" style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h3>{t('Second chance: {n} {m}', { n: wrong.length, m: t.n(wrong.length, 'mistake') })}</h3>
            <div className="muted">{t('Correct answers stay hidden. Try each one again, check your work, and then read the explanations.')}</div>
          </div>
          <button className="btn btn-primary" onClick={() => startSecondChance(wrong.map((r) => r.q.id), Object.fromEntries(wrong.map((r) => [r.q.id, r.resp ?? null])), `${t('Second chance')} · ${session.config.title}`)}>{t('Start mini test')}</button>
        </div>
      )}

      <h2 className="section">{t('Your answers')}</h2>
      <div className="card">
        {rows.map((r) => {
          const blank = r.resp == null || r.resp === '';
          return (
            <div key={r.q.id} id={'answer-' + r.i} className="row result-answer">
              <div className="q-num" style={{ background: r.ok ? 'var(--good)' : blank ? 'var(--surface-3)' : 'var(--bad)', color: blank && !r.ok ? 'var(--text)' : '#fff' }}>{r.i + 1}</div>
              <div className="grow">
                <div className="ttl" style={{ fontSize: 14 }}>{t(skillIndex[r.q.skill].name)}</div>
                <div className="clamp">{r.q.prompt}</div>
              </div>
              {session.times?.[r.q.id] > 0 && <span className="muted tnum" title={t('Time spent')}>{fmtSecs(session.times[r.q.id])}</span>}
              <span className={`chip ${r.q.difficulty} hide-sm`}>{t(r.q.difficulty)}</span>
              <span className="row-status" style={{ color: r.ok ? 'var(--good)' : 'var(--bad)' }}>
                {r.ok ? t('Correct') : blank ? t('Omitted') : `${t('Incorrect')} (${r.q.type === 'spr' ? r.resp : String.fromCharCode(65 + Number(r.resp))})`}
              </span>
              <button className="section-link" onClick={() => go('tutor?q=' + encodeURIComponent(r.q.id) + (blank ? '' : '&a=' + encodeURIComponent(r.resp)))}>{t('Explain')}</button>
              {!r.ok && <Similar q={r.q} exclude={session.qids} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
