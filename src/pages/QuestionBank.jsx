import { Similar } from '../components/PracticeInsights';
import { strategies } from '../subjects';
import Coach from '../components/Coach';
import { useEffect, useMemo, useState } from 'react';
import { useStore, recordAnswer, createSession } from '../store';
import { useT } from '../i18n';
import { allQuestions, filterQuestions, getQuestion } from '../data/bank';
import { DOMAINS, skillIndex } from '../data/taxonomy';
import { go } from '../router';

import { Passage, Choices, Explanation, QuestionMeta } from '../components/QuestionView';
import { Icon } from '../components/Icons';
import { Modal } from '../components/Modal';

const PAGE = 30;

function QuestionModal({ q, onClose, onNext }) {
  const t = useT();
  const [resp, setResp] = useState(null);
  const [checked, setChecked] = useState(false);
  // "Next question" swaps the content inside the same dialog instead of re-opening it.
  useEffect(() => { setResp(null); setChecked(false); document.querySelector('.ui-modal-body')?.scrollTo(0, 0); }, [q.id]);
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const check = async () => {
    setBusy(true); setError('');
    try { setOk(await recordAnswer(q.id, resp)); setChecked(true); }
    catch (e) { setError(t(e.message)); }
    finally { setBusy(false); }
  };
  const askTutor = () => {
    go(`tutor?q=${encodeURIComponent(q.id)}${resp != null && resp !== '' ? `&a=${encodeURIComponent(resp)}` : ''}`);
  };
  return (
    <Modal onClose={onClose} size="xl" label={`#${q.id}`} head={<QuestionMeta q={q} />} subtitle={`#${q.id}`}
      footer={!checked
        ? <button className="btn btn-primary" disabled={busy || resp == null || resp === ''} onClick={check}>{t("Check answer")}</button>
        : <button className="btn btn-primary" onClick={onNext}>{t("Next question")}</button>}>
        {error && <div role="alert" className="form-error">{error}</div>}
        <Passage q={q} />
        <p className="q-prompt" style={{ marginTop: 14 }}>{q.prompt}</p>
        <Choices q={q} value={resp} onChange={(v) => !checked && setResp(v)} reveal={checked} locked={checked || busy} />
          {!checked && <Coach key={q.id} className="hint-action" kind="hint" label="Get a hint" questionId={q.id} fallback={t(strategies[q.skill])} />}
        {checked && (
          <>
            <div style={{ fontWeight: 600, marginTop: 10, color: ok ? 'var(--good)' : 'var(--bad)' }}>{t(ok ? 'Correct!' : 'Not quite.')}</div>
            {!ok && <Similar q={q} />}
            <Explanation q={q} onAskTutor={askTutor} />
          </>
        )}
    </Modal>
  );
}

export default function QuestionBank() {
  const t = useT();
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
    const titleT = t(title);
    const id = createSession({ title: `${titleT} · ${qids.length} ${t.n(qids.length, 'question')}`, section: f.section, minutes: null }, qids);
    go('test/' + id);
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{t("Question bank")}</p>
          <h1 className="title">{allQuestions().length.toLocaleString(t.locale)} {t.n(allQuestions().length, 'question')}</h1>
          <p className="subtitle">{t("Every digital SAT domain and skill, with instant checking and explanations.")}</p>
        </div>
      </div>

      <div className="grid g4" style={{ marginBottom: 24 }}>
        {DOMAINS.map((d) => {
          const total = d.skills.reduce((a, s) => a + (counts[s.id] || 0), 0);
          const done = Object.keys(attempts).filter((id) => skillIndex[id.replace(/-\d+$/, '')]?.domain === d.id).length;
          return (
            <button key={d.id} className={`card qcard ${f.domain === d.id ? 'accent' : ''}`} style={{ textAlign: 'left' }} onClick={() => { setF((p) => ({ ...p, section: d.section, domain: d.id, skill: 'all' })); setPage(0); }}>
              <div className="stat-label" style={{ color: 'var(--accent)' }}>{t(d.section === 'rw' ? 'Reading & Writing' : 'Math')}</div>
              <h3 style={{ marginTop: 6 }}>{t(d.name)}</h3>
              <div className="muted">{d.skills.length} {t.n(d.skills.length, 'skill')} · {total} {t.n(total, 'question')}</div>
              <div className="progress" style={{ marginTop: 10 }}><span style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
            </button>
          );
        })}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="toolbar" style={{ margin: 0 }}>
          <div className="field"><label>{t("Section")}</label>
            <select className="select" value={f.section} onChange={(e) => set('section', e.target.value)}>
              <option value="all">{t("All sections")}</option><option value="rw">{t("Reading & Writing")}</option><option value="math">{t("Math")}</option>
            </select></div>
          <div className="field"><label>{t("Domain")}</label>
            <select className="select" value={f.domain} onChange={(e) => set('domain', e.target.value)}>
              <option value="all">{t("All domains")}</option>{domains.map((d) => <option key={d.id} value={d.id}>{t(d.name)}</option>)}
            </select></div>
          <div className="field"><label>{t("Skill")}</label>
            <select className="select" value={f.skill} onChange={(e) => set('skill', e.target.value)} disabled={!skills.length}>
              <option value="all">{t("All skills")}</option>{skills.map((s) => <option key={s.id} value={s.id}>{t(s.name)} ({counts[s.id] || 0})</option>)}
            </select></div>
          <div className="field"><label>{t("Difficulty")}</label>
            <select className="select" value={f.difficulty} onChange={(e) => set('difficulty', e.target.value)}>
              <option value="all">{t("All")}</option><option value="easy">{t("Easy")}</option><option value="medium">{t("Medium")}</option><option value="hard">{t("Hard")}</option>
            </select></div>
          <div className="field"><label>{t("Form")}</label>
            <select className="select" value={f.region} onChange={(e) => set('region', e.target.value)}>
              <option value="all">{t("US + Asian")}</option><option value="US">{t("US")}</option><option value="Asia">{t("Asian")}</option>
            </select></div>
          <div className="field"><label>{t("Source")}</label>
            <select className="select" value={f.source} onChange={(e) => set('source', e.target.value)}>
              <option value="all">{t("All")}</option><option value="toptier">{t("Top Tier")}</option><option value="dsat">{t("DSAT")}</option><option value="bluebook">{t("Bluebook")}</option><option value="imported">{t("Imported")}</option>
            </select></div>
          <div className="field"><label>{t("Status")}</label>
            <select className="select" value={f.status} onChange={(e) => set('status', e.target.value)}>
              <option value="all">{t("All")}</option><option value="new">{t("Not attempted")}</option><option value="correct">{t("Correct")}</option><option value="incorrect">{t("Incorrect")}</option>
            </select></div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div className="muted" style={{ color: 'var(--text-2)' }}>{t('{n} matching questions', { n: list.length })}</div>
        <button className="btn btn-primary btn-sm" disabled={!list.length} onClick={practiceThese}>{t("Practice 15 from this set")}</button>
      </div>

      <div className="card">
        {shown.length === 0 && <div className="empty"><h3>{t("No questions match")}</h3><p>{t("Try clearing a filter.")}</p></div>}
        {shown.map((q) => {
          const a = attempts[q.id];
          return (
            <div key={q.id} className="row qcard" onClick={() => setOpen(q.id)} style={{ cursor: 'pointer' }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', flex: 'none', background: !a ? 'var(--surface-3)' : a.last ? 'var(--good)' : 'var(--bad)' }} />
              <div className="grow">
                <div className="ttl" style={{ fontSize: 14 }}>{t(skillIndex[q.skill].name)} <span style={{ color: 'var(--text-3)', fontWeight: 400 }}>· #{q.number}</span></div>
                <div className="clamp">{(q.passage ? q.passage.replace(/<\/?u>/g, '') + ' ' : '') + q.prompt}</div>
              </div>
              <span className="chip hide-sm">{q.region === 'US' ? 'US' : t('Asia')}</span>
              <span className={`chip ${q.difficulty}`}>{t(q.difficulty)}</span>
            </div>
          );
        })}
      </div>
      {list.length > PAGE && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 16, alignItems: 'center' }}>
          <button className="btn btn-ghost btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>{t("Previous")}</button>
          <span style={{ fontSize: 13, color: 'var(--text-2)' }}>{t('Page {i} of {n}', { i: page + 1, n: Math.ceil(list.length / PAGE) })}</span>
          <button className="btn btn-ghost btn-sm" disabled={(page + 1) * PAGE >= list.length} onClick={() => setPage(page + 1)}>{t("Next")}</button>
        </div>
      )}

      {open && getQuestion(open) && (
        <QuestionModal q={getQuestion(open)} onClose={() => setOpen(null)}
          onNext={() => { const next = list[(openIdx + 1) % list.length] || list[0]; setOpen(next && next.id !== open ? next.id : null); }} />
      )}
    </div>
  );
}
