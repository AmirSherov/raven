import { useMemo } from 'react';
import { useStore, skillStats, createSession } from '../store';
import { DOMAINS } from '../data/taxonomy';
import { filterQuestions } from '../data/bank';
import { Radar, SkillBars } from '../components/Charts';
import { go } from '../router';

const SHORT = { info: 'Information & Ideas', craft: 'Craft & Structure', expression: 'Expression of Ideas', conventions: 'Conventions', algebra: 'Algebra', advanced: 'Advanced Math', psda: 'Data Analysis', geo: 'Geometry & Trig' };

export default function Analytics() {
  const attempts = useStore((s) => s.attempts);
  const st = useMemo(() => skillStats(attempts), [attempts]);

  const skillRows = (d) => d.skills.map((s) => {
    const v = st[s.id];
    return { id: s.id, name: s.name, n: v?.attempted || 0, pct: v?.attempted ? Math.round((v.correct / v.attempted) * 100) : null };
  });
  const domainPct = (d) => {
    let a = 0, c = 0;
    d.skills.forEach((s) => { if (st[s.id]) { a += st[s.id].attempted; c += st[s.id].correct; } });
    return a ? Math.round((c / a) * 100) : null;
  };
  const axes = (section) => DOMAINS.filter((d) => d.section === section).map((d) => ({ short: SHORT[d.id], value: domainPct(d) }));
  const allSkills = DOMAINS.flatMap(skillRows).filter((r) => r.n >= 3);
  const weak = [...allSkills].sort((a, b) => a.pct - b.pct).slice(0, 3);
  const strong = [...allSkills].sort((a, b) => b.pct - a.pct).filter((r) => r.pct >= 60).slice(0, 3);

  const drill = (skill, name) => {
    const pool = filterQuestions({ skill }).filter((q) => !attempts[q.id]?.last);
    const qids = pool.sort(() => Math.random() - 0.5).slice(0, 10).map((q) => q.id);
    const id = createSession({ title: `${name} drill`, minutes: null }, qids);
    go('test/' + id);
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Analytics</p>
          <h1 className="title">Strengths & weaknesses</h1>
          <p className="subtitle">Your accuracy across every digital SAT domain and skill, based on your latest answer to each question.</p>
        </div>
      </div>

      <div className="grid g2">
        {['rw', 'math'].map((sec) => (
          <div key={sec} className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <h3 style={{ alignSelf: 'flex-start' }}>{sec === 'rw' ? 'Reading & Writing' : 'Math'}</h3>
            <div className="muted" style={{ alignSelf: 'flex-start' }}>Domain mastery</div>
            <Radar axes={axes(sec)} />
          </div>
        ))}
      </div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card">
          <h3 className="bad-text">Weak points</h3>
          <div className="muted" style={{ marginBottom: 8 }}>Lowest accuracy (min. 3 questions)</div>
          {weak.length === 0 && <div className="muted">Not enough data yet.</div>}
          {weak.map((r) => (
            <div key={r.id} className="row">
              <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{r.name}</div><div className="muted">{r.pct}% · {r.n} questions</div></div>
              <button className="btn btn-gold btn-sm" onClick={() => drill(r.id, r.name)}>Drill 10</button>
            </div>
          ))}
        </div>
        <div className="card">
          <h3 className="good-text">Strong points</h3>
          <div className="muted" style={{ marginBottom: 8 }}>Highest accuracy</div>
          {strong.length === 0 && <div className="muted">Keep practicing to unlock strengths.</div>}
          {strong.map((r) => (
            <div key={r.id} className="row">
              <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{r.name}</div><div className="muted">{r.n} questions</div></div>
              <span className="good-text" style={{ fontWeight: 600 }}>{r.pct}%</span>
            </div>
          ))}
        </div>
      </div>

      {DOMAINS.map((d) => (
        <div key={d.id}>
          <h2 className="section">{d.name} <span style={{ color: 'var(--text-3)', fontSize: 15, fontWeight: 500 }}>· {d.section === 'rw' ? 'Reading & Writing' : 'Math'}</span></h2>
          <div className="card"><SkillBars rows={skillRows(d)} /></div>
        </div>
      ))}
    </div>
  );
}
