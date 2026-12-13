import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { getQuestion } from '../data/bank';
import { DOMAINS, skillIndex } from '../data/taxonomy';
import { startSecondChance } from './Results';
import photo3 from '../assets/student-3.jpg';

export default function Mistakes() {
  const mistakes = useStore((s) => s.mistakes);
  const [domain, setDomain] = useState('all');

  const items = useMemo(() => Object.entries(mistakes)
    .map(([qid, m]) => ({ q: getQuestion(qid), ...m }))
    .filter((x) => x.q && (domain === 'all' || x.q.domain === domain))
    .sort((a, b) => b.at - a.at), [mistakes, domain]);

  const bySkill = useMemo(() => {
    const g = {};
    for (const it of items) (g[it.q.skill] ||= []).push(it);
    return Object.entries(g).sort((a, b) => b[1].length - a[1].length);
  }, [items]);

  const start = (list, title) => {
    const chosen = list.slice(0, 20);
    startSecondChance(chosen.map((x) => x.q.id), Object.fromEntries(chosen.map((x) => [x.q.id, x.response ?? null])), title);
  };

  return (
    <div className="page">
      <section className="banner">
        <div className="banner-copy">
          <p className="eyebrow">Mistakes</p>
          <h1 className="title">Fix your mistakes</h1>
          <p className="subtitle">You won't see the correct answer first. Retry each question, check, and then read the explanation.</p>
        </div>
        <img src={photo3} alt="Student giving a thumbs up" />
      </section>

      <div className="card gold" style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div className="stat-label">Open mistakes</div>
          <div className="stat-value">{items.length}</div>
          <div className="stat-foot">A question leaves this list once you answer it correctly.</div>
        </div>
        <select className="select" value={domain} onChange={(e) => setDomain(e.target.value)}>
          <option value="all">All domains</option>
          {DOMAINS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <button className="btn btn-gold btn-lg" disabled={!items.length} onClick={() => start(items, `Mistake mini test · ${Math.min(20, items.length)} questions`)}>
          Start mini test{items.length > 20 ? ' (20)' : ''}
        </button>
      </div>

      {items.length === 0 && <div className="card"><div className="empty"><h3>No mistakes to review</h3><p>Questions you answer incorrectly in tests and the question bank show up here.</p></div></div>}

      {bySkill.map(([skill, list]) => (
        <div key={skill} className="card" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
            <div style={{ flex: 1 }}>
              <h3>{skillIndex[skill].name}</h3>
              <div className="muted">{list.length} mistake{list.length > 1 ? 's' : ''}</div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => start(list, `${skillIndex[skill].name} · second chance`)}>Retry this skill</button>
          </div>
          {list.slice(0, 5).map((it) => (
            <div key={it.q.id} className="row">
              <span className={`chip ${it.q.difficulty}`}>{it.q.difficulty}</span>
              <div className="grow"><div className="clamp">{it.q.prompt}</div></div>
              <span style={{ fontSize: 12, color: 'var(--text-3)' }}>{new Date(it.at).toLocaleDateString()}</span>
            </div>
          ))}
          {list.length > 5 && <div className="muted" style={{ paddingTop: 8 }}>+ {list.length - 5} more</div>}
        </div>
      ))}
    </div>
  );
}
