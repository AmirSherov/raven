import { Similar } from '../components/PracticeInsights';
import { strategies } from '../subjects';
import Coach from '../components/Coach';
import { useEffect, useState } from 'react';
import { useStore, recordAnswer, loadQuestions } from '../store';
import { useT } from '../i18n';
import { launch, filteredSet } from '../practice';
import { api } from '../api';
import { cacheQuestions, getQuestion } from '../data/bank';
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

  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const query = JSON.stringify([f, page]);
  useEffect(() => {
    const ctrl = new AbortController();
    setError('');
    api.post('/questions/page?page=' + page, f, { signal: ctrl.signal }).then(data => {
      if (ctrl.signal.aborted) return;
      if (page && !data.questions.length) { setPage(page - 1); return; }
      cacheQuestions(data.questions);
      setResult({ ...data, query });
    }).catch(e => { if (!ctrl.signal.aborted) setError(e.message); });
    return () => ctrl.abort();
  }, [query, f, page, attempts, retry]);
  const current = result?.query === query ? result : null;
  const { questions: shown = [], counts = {}, total: matches = 0, bankTotal = 0 } = current || {};
  const domains = DOMAINS.filter((d) => f.section === 'all' || d.section === f.section);
  const skills = f.domain === 'all' ? [] : DOMAINS.find((d) => d.id === f.domain).skills;
  const nextQuestion = async () => {
    const index = shown.findIndex(q => q.id === open);
    const id = shown[index + 1]?.id || current?.nextId;
    if (!id || id === open) return setOpen(null);
    try {
      await loadQuestions([id]);
      if (index === shown.length - 1) setPage((page + 1) * PAGE < matches ? page + 1 : 0);
      setOpen(id);
    } catch (e) { setOpen(null); setError(e.message); }
  };

  const practiceThese = () => {
    const title = f.skill !== 'all' ? skillIndex[f.skill].name : f.domain !== 'all' ? DOMAINS.find((d) => d.id === f.domain).name : 'Question bank set';
    const titleT = t(title);
    return launch(titleT, filteredSet(f, 15), { section: f.section });
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{t("Question bank")}</p>
          <h1 className="title">{bankTotal.toLocaleString(t.locale)} {t.n(bankTotal, 'question')}</h1>
          <p className="subtitle">{t("Every digital SAT domain and skill, with instant checking and explanations.")}</p>
        </div>
      </div>

      <div className="grid g4" style={{ marginBottom: 24 }}>
        {DOMAINS.map((d) => {
          const total = current?.domains[d.id] || 0;
          const done = current?.done[d.id] || 0;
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
        <div className="muted" style={{ color: 'var(--text-2)' }}>{t('{n} matching questions', { n: matches })}</div>
        <button className="btn btn-primary btn-sm" disabled={!matches} onClick={practiceThese}>{t("Practice 15 from this set")}</button>
      </div>

      <div className="card">
        {error && <button className="btn btn-ghost" onClick={() => setRetry(n => n + 1)}>{t(error)} · {t('Try again')}</button>}
        {!current && !error && <div className="spinner" />}
        {current && shown.length === 0 && <div className="empty"><h3>{t("No questions match")}</h3><p>{t("Try clearing a filter.")}</p></div>}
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
      {matches > PAGE && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 16, alignItems: 'center' }}>
          <button className="btn btn-ghost btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>{t("Previous")}</button>
          <span style={{ fontSize: 13, color: 'var(--text-2)' }}>{t('Page {i} of {n}', { i: page + 1, n: Math.ceil(matches / PAGE) })}</span>
          <button className="btn btn-ghost btn-sm" disabled={(page + 1) * PAGE >= matches} onClick={() => setPage(page + 1)}>{t("Next")}</button>
        </div>
      )}

      {open && getQuestion(open) && (
        <QuestionModal q={getQuestion(open)} onClose={() => setOpen(null)}
          onNext={nextQuestion} />
      )}
    </div>
  );
}
