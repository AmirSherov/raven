import { useMemo, useState } from 'react';
import { useStore, recordAnswer, createSession } from '../store';
import { allQuestions, filterQuestions, isCorrect, getQuestion } from '../data/bank';
import { DOMAINS, skillIndex } from '../data/taxonomy';
import { go } from '../router';
import { Passage, Choices, Explanation, QuestionMeta, questionToText } from '../components/QuestionView';
import { Icon } from '../components/Icons';

const PAGE = 30;

function QuestionModal({ q, onClose, onNext }) {
  const [resp, setResp] = useState(null);
  const [checked, setChecked] = useState(false);
  const ok = checked && isCorrect(q, resp);
  const check = () => { recordAnswer(q.id, resp); setChecked(true); };
  const askTutor = () => {
    sessionStorage.setItem('raven-tutor-draft', `Can you explain this SAT question step by step?\n\n${questionToText(q)}`);
    go('tutor');
  };
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" style={{ width: 'min(860px, 100%)' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <QuestionMeta q={q} />
          <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={onClose} aria-label="Close"><Icon.close style={{ width: 16 }} /></button>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 8 }}>#{q.id}</div>
        <Passage q={q} />
        <p className="q-prompt" style={{ marginTop: 14 }}>{q.prompt}</p>
        <Choices q={q} value={resp} onChange={(v) => !checked && setResp(v)} reveal={checked} locked={checked} />
        {checked && (
          <>
            <div style={{ fontWeight: 600, marginTop: 10, color: ok ? 'var(--good)' : 'var(--bad)' }}>{ok ? 'Correct!' : 'Not quite.'}</div>
            <Explanation q={q} onAskTutor={askTutor} />
          </>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
          {!checked
            ? <button className="btn btn-gold" disabled={resp == null || resp === ''} onClick={check}>Check answer</button>
            : <button className="btn btn-gold" onClick={onNext}>Next question</button>}
        </div>
      </div>
    </div>
  );
}

export default function QuestionBank() {
  const attempts = useStore((s) => s.attempts);
  const defRegion = useStore((s) => s.profile.region);
  const [f, setF] = useState({ section: 'all', domain: 'all', skill: 'all', difficulty: 'all', region: defRegion || 'all', source: 'all', status: 'all' });
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(null);
  const set = (k, v) => { setF((p) => ({ ...p, [k]: v, ...(k === 'section' ? { domain: 'all', skill: 'all' } : k === 'domain' ? { skill: 'all' } : {}) })); setPage(0); };

  const list = useMemo(() => filterQuestions(f).filter((q) => {
    const a = attempts[q.id];
    if (f.status === 'new') return !a;
    if (f.status === 'correct') return a?.last;
    if (f.status === 'incorrect') return a && !a.last;
    return true;
  }), [f, attempts]);

  const counts = useMemo(() => {
    const c = {};
    for (const q of allQuestions()) {
      if (f.region !== 'all' && q.region !== f.region) continue;
      c[q.skill] = (c[q.skill] || 0) + 1;
    }
    return c;
  }, [f.region]);

  const domains = DOMAINS.filter((d) => f.section === 'all' || d.section === f.section);
  const skills = f.domain === 'all' ? [] : DOMAINS.find((d) => d.id === f.domain).skills;
  const shown = list.slice(page * PAGE, page * PAGE + PAGE);
  const openIdx = open ? list.findIndex((q) => q.id === open) : -1;

  const practiceThese = () => {
    const qids = [...list].sort(() => Math.random() - 0.5).slice(0, 15).map((q) => q.id);
    const title = f.skill !== 'all' ? skillIndex[f.skill].name : f.domain !== 'all' ? DOMAINS.find((d) => d.id === f.domain).name : 'Question bank set';
    const id = createSession({ title: `${title} · ${qids.length} questions`, section: f.section, minutes: null }, qids);
    go('test/' + id);
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Question bank</p>
          <h1 className="title">{allQuestions().length.toLocaleString()} questions</h1>
          <p className="subtitle">Every digital SAT domain and skill, with instant checking and explanations.</p>
        </div>
      </div>

      <div className="grid g4" style={{ marginBottom: 24 }}>
        {DOMAINS.map((d) => {
          const total = d.skills.reduce((a, s) => a + (counts[s.id] || 0), 0);
          const done = Object.keys(attempts).filter((id) => skillIndex[id.replace(/-\d+$/, '')]?.domain === d.id).length;
          return (
            <button key={d.id} className={`card qcard ${f.domain === d.id ? 'gold' : ''}`} style={{ textAlign: 'left' }} onClick={() => { setF((p) => ({ ...p, section: d.section, domain: d.id, skill: 'all' })); setPage(0); }}>
              <div className="stat-label" style={{ color: 'var(--gold)' }}>{d.section === 'rw' ? 'Reading & Writing' : 'Math'}</div>
              <h3 style={{ marginTop: 6 }}>{d.name}</h3>
              <div className="muted">{d.skills.length} skills · {total} questions</div>
              <div className="progress" style={{ marginTop: 10 }}><span style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
            </button>
          );
        })}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="toolbar" style={{ margin: 0 }}>
          <div className="field"><label>Section</label>
            <select className="select" value={f.section} onChange={(e) => set('section', e.target.value)}>
              <option value="all">All sections</option><option value="rw">Reading & Writing</option><option value="math">Math</option>
            </select></div>
          <div className="field"><label>Domain</label>
            <select className="select" value={f.domain} onChange={(e) => set('domain', e.target.value)}>
              <option value="all">All domains</option>{domains.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select></div>
          <div className="field"><label>Skill</label>
            <select className="select" value={f.skill} onChange={(e) => set('skill', e.target.value)} disabled={!skills.length}>
              <option value="all">All skills</option>{skills.map((s) => <option key={s.id} value={s.id}>{s.name} ({counts[s.id] || 0})</option>)}
            </select></div>
          <div className="field"><label>Difficulty</label>
            <select className="select" value={f.difficulty} onChange={(e) => set('difficulty', e.target.value)}>
              <option value="all">All</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </select></div>
          <div className="field"><label>Form</label>
            <select className="select" value={f.region} onChange={(e) => set('region', e.target.value)}>
              <option value="all">US + Asian</option><option value="US">US</option><option value="Asia">Asian</option>
            </select></div>
          <div className="field"><label>Source</label>
            <select className="select" value={f.source} onChange={(e) => set('source', e.target.value)}>
              <option value="all">All</option><option value="toptier">Top Tier</option><option value="dsat">DSAT</option><option value="bluebook">Bluebook</option><option value="imported">Imported</option>
            </select></div>
          <div className="field"><label>Status</label>
            <select className="select" value={f.status} onChange={(e) => set('status', e.target.value)}>
              <option value="all">All</option><option value="new">Not attempted</option><option value="correct">Correct</option><option value="incorrect">Incorrect</option>
            </select></div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div className="muted" style={{ color: 'var(--text-2)' }}>{list.length} matching questions</div>
        <button className="btn btn-gold btn-sm" disabled={!list.length} onClick={practiceThese}>Practice 15 from this set</button>
      </div>

      <div className="card">
        {shown.length === 0 && <div className="empty"><h3>No questions match</h3><p>Try clearing a filter.</p></div>}
        {shown.map((q) => {
          const a = attempts[q.id];
          return (
            <div key={q.id} className="row qcard" onClick={() => setOpen(q.id)} style={{ cursor: 'pointer' }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', flex: 'none', background: !a ? 'var(--surface-3)' : a.last ? 'var(--good)' : 'var(--bad)' }} />
              <div className="grow">
                <div className="ttl" style={{ fontSize: 14 }}>{skillIndex[q.skill].name} <span style={{ color: 'var(--text-3)', fontWeight: 400 }}>· #{q.number}</span></div>
                <div className="clamp">{(q.passage ? q.passage.replace(/<\/?u>/g, '') + ' ' : '') + q.prompt}</div>
              </div>
              <span className="chip">{q.region === 'US' ? 'US' : 'Asia'}</span>
              <span className={`chip ${q.difficulty}`}>{q.difficulty}</span>
            </div>
          );
        })}
      </div>
      {list.length > PAGE && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 16, alignItems: 'center' }}>
          <button className="btn btn-ghost btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
          <span style={{ fontSize: 13, color: 'var(--text-2)' }}>Page {page + 1} of {Math.ceil(list.length / PAGE)}</span>
          <button className="btn btn-ghost btn-sm" disabled={(page + 1) * PAGE >= list.length} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}

      {open && getQuestion(open) && (
        <QuestionModal key={open} q={getQuestion(open)} onClose={() => setOpen(null)}
          onNext={() => { const next = list[(openIdx + 1) % list.length] || list[0]; setOpen(next && next.id !== open ? next.id : null); }} />
      )}
    </div>
  );
}
