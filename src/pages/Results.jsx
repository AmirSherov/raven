import { useStore, createSession } from '../store';
import { getQuestion, isCorrect } from '../data/bank';
import { skillIndex } from '../data/taxonomy';
import { go } from '../router';

export function startSecondChance(qids, prev, title) {
  const id = createSession({ mode: 'retry', title, prev }, qids);
  go('retry/' + id);
}

export default function Results({ id }) {
  const session = useStore((s) => s.sessions.find((x) => x.id === id));
  if (!session || !session.score) return <div className="page"><div className="empty"><h3>Results not found</h3><button className="btn btn-gold" onClick={() => go('practice')}>Back to practice</button></div></div>;
  const { score } = session;
  const rows = session.qids.map((qid, i) => {
    const q = getQuestion(qid);
    return { i, q, resp: session.answers[qid], ok: q && isCorrect(q, session.answers[qid]) };
  }).filter((r) => r.q);
  const wrong = rows.filter((r) => !r.ok);
  const mins = Math.round((session.elapsed || 0) / 60);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Results</p>
          <h1 className="title">{session.config.title}</h1>
          <p className="subtitle">{new Date(session.finishedAt).toLocaleString()} · {mins} min</p>
        </div>
      </div>

      <div className="grid g4">
        <div className="card gold">
          <div className="stat-label">Estimated total</div>
          <div className="stat-value gold-text">{score.total}</div>
          <div className="stat-foot">400–1600 scale</div>
        </div>
        <div className="card">
          <div className="stat-label">Reading & Writing</div>
          <div className="stat-value">{score.rw ?? '—'}</div>
          <div className="stat-foot">200–800</div>
        </div>
        <div className="card">
          <div className="stat-label">Math</div>
          <div className="stat-value">{score.math ?? '—'}</div>
          <div className="stat-foot">200–800</div>
        </div>
        <div className="card">
          <div className="stat-label">Correct</div>
          <div className="stat-value">{score.correct}<small>/ {score.count}</small></div>
          <div className="progress" style={{ marginTop: 12 }}><span style={{ width: `${(score.correct / score.count) * 100}%` }} /></div>
        </div>
      </div>

      {wrong.length > 0 && (
        <div className="card gold" style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 240 }}>
            <h3>Second chance: {wrong.length} mistake{wrong.length > 1 ? 's' : ''}</h3>
            <div className="muted">Correct answers stay hidden. Try each one again, check your work, and then read the explanations.</div>
          </div>
          <button className="btn btn-gold" onClick={() => startSecondChance(wrong.map((r) => r.q.id), Object.fromEntries(wrong.map((r) => [r.q.id, r.resp ?? null])), `Second chance · ${session.config.title}`)}>Start mini test</button>
        </div>
      )}

      <h2 className="section">Your answers</h2>
      <div className="card">
        {rows.map((r) => (
          <div key={r.q.id} className="row">
            <div className="q-num" style={{ background: r.ok ? 'var(--good)' : r.resp == null || r.resp === '' ? 'var(--surface-3)' : 'var(--bad)', color: r.resp == null && !r.ok ? 'var(--text)' : '#000' }}>{r.i + 1}</div>
            <div className="grow">
              <div className="ttl" style={{ fontSize: 14 }}>{skillIndex[r.q.skill].name}</div>
              <div className="clamp">{r.q.prompt}</div>
            </div>
            <span className={`chip ${r.q.difficulty}`}>{r.q.difficulty}</span>
            <span style={{ width: 120, textAlign: 'right', fontSize: 13, color: r.ok ? 'var(--good)' : 'var(--bad)', fontWeight: 600 }}>
              {r.ok ? 'Correct' : r.resp == null || r.resp === '' ? 'Omitted' : `Incorrect (${r.q.type === 'spr' ? r.resp : String.fromCharCode(65 + Number(r.resp))})`}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
