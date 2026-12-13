import { useStore, deleteSession } from '../store';
import { go } from '../router';

export default function InProgress() {
  const sessions = useStore((s) => s.sessions);
  const open = sessions.filter((x) => x.status === 'in_progress' && x.config.mode !== 'retry');
  const done = sessions.filter((x) => x.status === 'done' && x.config.mode !== 'retry').slice(0, 15);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">In progress</p>
          <h1 className="title">Unfinished tests</h1>
          <p className="subtitle">Tests you saved and exited. Your answers, flags, and remaining time are kept.</p>
        </div>
      </div>

      <div className="card">
        {open.length === 0 && <div className="empty"><h3>No unfinished tests</h3><p>Use Save & Exit during a test to come back to it later.</p><button className="btn btn-gold" onClick={() => go('practice')}>Start a test</button></div>}
        {open.map((x) => {
          const n = Object.values(x.answers).filter((v) => v != null && v !== '').length;
          const left = x.config.minutes ? Math.max(0, x.config.minutes * 60 - x.elapsed) : null;
          return (
            <div key={x.id} className="row">
              <div className="grow">
                <div className="ttl">{x.config.title}</div>
                <div style={{ fontSize: 13, color: 'var(--text-2)', margin: '2px 0 8px' }}>
                  Started {new Date(x.startedAt).toLocaleString()} · {n}/{x.qids.length} answered · question {x.current + 1}
                  {left != null && ` · ${Math.ceil(left / 60)} min left`}
                </div>
                <div className="progress" style={{ maxWidth: 420 }}><span style={{ width: `${(n / x.qids.length) * 100}%` }} /></div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => { if (confirm('Delete this unfinished test?')) deleteSession(x.id); }}>Delete</button>
              <button className="btn btn-gold btn-sm" onClick={() => go('test/' + x.id)}>Resume</button>
            </div>
          );
        })}
      </div>

      {done.length > 0 && (
        <>
          <h2 className="section">Completed</h2>
          <div className="card">
            {done.map((x) => (
              <div key={x.id} className="row">
                <div className="grow">
                  <div className="ttl">{x.config.title}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-2)' }}>{new Date(x.finishedAt).toLocaleString()} · {x.score?.correct}/{x.score?.count} correct</div>
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 600 }} className="gold-text">{x.score?.total}</div>
                <button className="btn btn-ghost btn-sm" onClick={() => go('results/' + x.id)}>View</button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
