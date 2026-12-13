import { useStore, updateProfile, resetAll } from '../store';

export default function Settings() {
  const p = useStore((s) => s.profile);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Settings</p>
          <h1 className="title">Your plan</h1>
          <p className="subtitle">Your goal, test date, and default test form. Progress is saved in this browser.</p>
        </div>
      </div>
      <div className="card" style={{ display: 'grid', gap: 20, maxWidth: 620 }}>
        <div className="field"><label>Name</label>
          <input className="input" value={p.name} onChange={(e) => updateProfile({ name: e.target.value })} /></div>
        <div className="field"><label>Goal score: {p.goal}</label>
          <input type="range" min="800" max="1600" step="10" value={p.goal} onChange={(e) => updateProfile({ goal: Number(e.target.value) })} style={{ accentColor: '#d4af37' }} /></div>
        <div className="field"><label>Test date</label>
          <input className="input" type="date" value={p.examDate} onChange={(e) => updateProfile({ examDate: e.target.value })} style={{ colorScheme: 'dark' }} /></div>
        <div className="field"><label>Default test form</label>
          <div className="seg">
            {[['US', 'US'], ['Asia', 'Asian'], ['all', 'Both']].map(([v, l]) => (
              <button key={v} className={p.region === v ? 'on' : ''} onClick={() => updateProfile({ region: v })}>{l}</button>
            ))}
          </div>
        </div>
      </div>
      <div className="card" style={{ maxWidth: 620, marginTop: 16 }}>
        <h3>Reset progress</h3>
        <div className="muted" style={{ marginBottom: 12 }}>Deletes all tests, answers, mistakes, streaks, and tutor history in this browser.</div>
        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} onClick={() => confirm('Delete all progress? This cannot be undone.') && resetAll()}>Reset everything</button>
      </div>
    </div>
  );
}
