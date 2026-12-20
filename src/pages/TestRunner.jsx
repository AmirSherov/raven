import { strategies } from '../subjects';
import Coach from '../components/Coach';
import { useEffect, useRef, useState } from 'react';
import { useStore, updateSession, finishSession, setSessionAnswer, toggleSessionFlag, toggleEliminated, addQuestionTime } from '../store';
import { getQuestion } from '../data/bank';
import { go } from '../router';
import { Passage, Choices, QuestionMeta } from '../components/QuestionView';
import { Icon } from '../components/Icons';
import { useT } from '../i18n';
import { Modal } from '../components/Modal';
import { DesmosPanel, ReferenceSheet, HighlightPassage } from '../components/SatTools';

const MOD_SIZE = { rw: 27, math: 22 };
const MOD_MIN = { rw: 32, math: 35 };
const BREAK_MIN = 10;

/** Full/half tests and the diagnostic run like Bluebook: timed modules per section, no going back to a finished module. */
export function modulesOf(session) {
  const c = session.config;
  if (!(c.section === 'full' || c.mode === 'diagnostic')) return null;
  const mods = [];
  let i = 0;
  const qs = session.qids.map((id) => getQuestion(id)?.section || 'rw');
  while (i < qs.length) {
    const sec = qs[i];
    let j = i;
    while (j < qs.length && qs[j] === sec) j++;
    const n = j - i;
    const chunks = Math.max(1, Math.round(n / MOD_SIZE[sec]));
    const size = Math.ceil(n / chunks);
    for (let k = 0; k < chunks; k++) {
      const a = i + k * size, b = Math.min(j, a + size);
      if (a < b) mods.push({ section: sec, start: a, end: b, minutes: Math.max(5, Math.round((MOD_MIN[sec] * (b - a)) / MOD_SIZE[sec])) });
    }
    i = j;
  }
  let secNo = 0, modNo = 0, prev = null;
  for (const m of mods) { if (m.section !== prev) { secNo += 1; modNo = 0; prev = m.section; } modNo += 1; m.sectionNo = secNo; m.moduleNo = modNo; }
  return mods;
}
const modKey = (id) => 'raven-mod-' + id;
const loadMod = (id) => { try { return JSON.parse(localStorage.getItem(modKey(id))) || { m: 0, el: 0 }; } catch { return { m: 0, el: 0 }; } };
const saveMod = (id, v) => { try { localStorage.setItem(modKey(id), JSON.stringify(v)); } catch { /* ignore */ } };

const fmtTime = (s) => {
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0');
};

export default function TestRunner({ id }) {
  const t = useT();
  const session = useStore((s) => s.sessions.find((x) => x.id === id));
  const [showNav, setShowNav] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [hideTimer, setHideTimer] = useState(false);
  const elapsedRef = useRef(session?.elapsed || 0);
  const [, tick] = useState(0);
  const mods = session ? modulesOf(session) : null;
  const modRef = useRef(loadMod(id)); // { m: module index, el: seconds used in it, brk: break seconds left | undefined, review: bool }
  const [tool, setTool] = useState({ calc: false, ref: false, hl: false });
  const [warned, setWarned] = useState(false);

  const onboarded = useStore((st) => st.profile.onboarded);
  const curMod = mods ? mods[Math.min(modRef.current.m, mods.length - 1)] : null;
  const remSec = curMod ? curMod.minutes * 60 - modRef.current.el : session?.config.minutes ? session.config.minutes * 60 - elapsedRef.current : null;
  const fiveLeft = remSec === 300;
  useEffect(() => {
    if (!fiveLeft) return undefined;
    setWarned(true);
    const tm = setTimeout(() => setWarned(false), 6000);
    return () => clearTimeout(tm);
  }, [fiveLeft]);
  // Time on each question: counted while it is on screen and the tab is visible, flushed when the question changes.
  const qClock = useRef({ qid: null, since: 0 });
  const flushClock = () => {
    const c = qClock.current;
    if (c.qid && c.since) addQuestionTime(id, c.qid, (Date.now() - c.since) / 1000);
    qClock.current = { qid: c.qid, since: document.hidden ? 0 : Date.now() };
  };
  const finishNow = () => { flushClock(); qClock.current = { qid: null, since: 0 }; updateSession(id, { elapsed: elapsedRef.current }); finishSession(id); go(session.config.mode === 'diagnostic' && !onboarded ? 'onboarding' : 'results/' + id); };
  const setMod = (patch) => { modRef.current = { ...modRef.current, ...patch }; saveMod(id, modRef.current); tick((n) => n + 1); };
  const nextModule = () => {
    const m = modRef.current.m;
    if (m >= mods.length - 1) { finishNow(); return; }
    const breakFirst = mods[m + 1].section !== mods[m].section && session.config.section === 'full';
    setMod({ m: m + 1, el: 0, review: false, brk: breakFirst ? BREAK_MIN * 60 : undefined });
    updateSession(id, { current: mods[m + 1].start, elapsed: elapsedRef.current });
    setWarned(false);
  };

  useEffect(() => {
    if (!session || session.status !== 'in_progress') return;
    const timer = setInterval(() => {
      elapsedRef.current += 1;
      if (elapsedRef.current % 10 === 0) updateSession(id, { elapsed: elapsedRef.current });
      if (mods) {
        const st = modRef.current;
        if (st.brk != null) {
          const left = st.brk - 1;
          if (left <= 0) setMod({ brk: undefined }); else setMod({ brk: left });
          return;
        }
        const el = st.el + 1;
        setMod({ el });
        if (session.config.timed !== false && el >= mods[st.m].minutes * 60) nextModule();
        return;
      }
      tick((n) => n + 1);
      if (session.config.minutes && elapsedRef.current >= session.config.minutes * 60) {
        clearInterval(timer);
        finishNow();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [id, session?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const liveQid = (() => {
    if (!session || session.status !== 'in_progress') return null;
    const m = mods ? mods[Math.min(modRef.current.m, mods.length - 1)] : null;
    const i = m ? Math.max(m.start, Math.min(m.end - 1, session.current)) : session.current;
    return modRef.current.brk != null ? null : session.qids[i];
  })();
  useEffect(() => {
    flushClock();
    qClock.current = { qid: liveQid, since: liveQid && !document.hidden ? Date.now() : 0 };
  }, [liveQid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onVis = () => { if (document.hidden) flushClock(); else if (qClock.current.qid) qClock.current.since = Date.now(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { document.removeEventListener('visibilitychange', onVis); flushClock(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!session) return <div className="page"><div className="empty"><h3>{t('Test not found')}</h3><button className="btn btn-primary" onClick={() => go('practice')}>{t('Back to practice')}</button></div></div>;
  if (session.status === 'done') { go('results/' + id); return null; }

  const mod = mods ? mods[Math.min(modRef.current.m, mods.length - 1)] : null;
  const idx = mod ? Math.max(mod.start, Math.min(mod.end - 1, session.current)) : session.current;
  const qid = session.qids[idx];
  const q = getQuestion(qid);
  const answer = session.answers[qid];
  const struck = session.eliminated?.[qid] || [];
  const flagged = session.flagged.includes(qid);
  const remaining = mod ? mod.minutes * 60 - modRef.current.el : session.config.minutes ? session.config.minutes * 60 - elapsedRef.current : null;
  const lo = mod ? mod.start : 0, hi = mod ? mod.end - 1 : session.qids.length - 1;
  const answeredCount = Object.keys(session.answers).filter((k) => session.answers[k] !== '' && session.answers[k] != null).length;
  const twoPane = q && (q.passage || q.table) && q.section === 'rw';

  const setCurrent = (n) => updateSession(id, { current: Math.max(lo, Math.min(hi, n)), elapsed: elapsedRef.current });
  const isMath = q?.section === 'math';
  const toggleTool = (k) => setTool((x) => ({ ...x, [k]: !x[k] }));
  const answerQ = (v) => setSessionAnswer(id, qid, v);
  const strike = (i) => toggleEliminated(id, qid, i);
  const toggleFlag = () => toggleSessionFlag(id, qid);
  const saveExit = () => { updateSession(id, { elapsed: elapsedRef.current }); go('progress'); };
  const submit = () => finishNow();

  if (mods && modRef.current.brk != null) {
    return (
      <div className="runner">
        <div className="break-screen">
          <p className="eyebrow">{t('Break')}</p>
          <div className="break-timer tnum">{fmtTime(modRef.current.brk)}</div>
          <h2>{t('Take a 10-minute break')}</h2>
          <p className="muted">{t('Stand up, drink some water. The next section starts when the timer ends — or now, if you are ready.')}</p>
          <button className="btn btn-primary btn-lg" onClick={() => setMod({ brk: undefined })}>{t('Resume testing')}</button>
        </div>
      </div>
    );
  }

  return (
    <div className={`runner ${tool.calc && isMath ? 'calc-open' : ''} ${tool.ref && isMath ? 'ref-open' : ''}`}>
      <div className="runner-top">
        <div className="runner-title">
          <div>{mod ? t('Section {s}, Module {m}: {name}', { s: mod.sectionNo, m: mod.moduleNo, name: t(mod.section === 'rw' ? 'Reading and Writing' : 'Math') }) : session.config.title}</div>
          <div style={{ fontSize: 12, color: 'var(--text-2)' }}>{mod ? session.config.title : t(q?.section === 'rw' ? 'Reading and Writing' : 'Math')} · {t('{a}/{n} answered', { a: answeredCount, n: session.qids.length })}</div>
        </div>
        <div className={`timer ${remaining != null && remaining <= 300 ? 'low' : ''}`}>
          {remaining != null ? (hideTimer ? '— : —' : fmtTime(remaining)) : fmtTime(elapsedRef.current)}
          {remaining != null && <button className="link-btn" style={{ display: 'block', margin: '0 auto', fontSize: 11 }} onClick={() => setHideTimer(!hideTimer)}>{t(hideTimer ? 'Show' : 'Hide')}</button>}
        </div>
        <div className="runner-actions">
          {isMath && <button className={`tool-btn ${tool.calc ? 'on' : ''}`} onClick={() => toggleTool('calc')} aria-pressed={tool.calc}><Icon.calc />{t('Calculator')}</button>}
          {isMath && <button className={`tool-btn ${tool.ref ? 'on' : ''}`} onClick={() => toggleTool('ref')} aria-pressed={tool.ref}><Icon.formula />{t('Reference')}</button>}
          {!isMath && q?.passage && !q.passageHtml && <button className={`tool-btn ${tool.hl ? 'on' : ''}`} onClick={() => toggleTool('hl')} aria-pressed={tool.hl} title={t('Select text in the passage to highlight it')}><Icon.highlight />{t('Highlight')}</button>}
          <button className="btn btn-ghost btn-sm" onClick={saveExit}>{t('Save & Exit')}</button>
          <button className="btn btn-outline btn-sm" onClick={() => setConfirm(true)}>{t('Submit')}</button>
        </div>
      </div>

      {q && (
        <div className={`runner-body ${twoPane ? '' : 'single'}`}>
          {twoPane && <div className="pane">{q.passage && !q.passageHtml ? <><HighlightPassage text={q.passage} sessionId={id} qid={qid} enabled={tool.hl} />{q.table && <Passage q={{ ...q, passage: null }} />}</> : <Passage q={q} />}</div>}
          <div className="pane">
            <div className="q-head">
              <div className="q-num">{idx + 1}</div>
              <button className={`btn btn-sm ${flagged ? 'btn-outline' : 'btn-ghost'}`} onClick={toggleFlag}>
                <Icon.flag style={{ width: 14 }} /> {t(flagged ? 'Marked for review' : 'Mark for review')}
              </button>
              {!mods && <div style={{ marginLeft: 'auto' }}><span className={`chip ${q.difficulty}`}>{t(q.difficulty)}</span></div>}
            </div>
            {!twoPane && <Passage q={q} />}
            <p className="q-prompt">{q.prompt}</p>
            <Choices q={q} value={answer} onChange={answerQ} struck={struck} onStrike={q.type !== 'spr' ? strike : null} />
          {!mods && !session.config.minutes && !session.config.timed && session.config.mode !== 'homework' && <Coach key={q.id} className="hint-action" kind="hint" label="Get a hint" questionId={q.id} fallback={t(strategies[q.skill])} />}
          </div>
        </div>
      )}

      <div className="runner-bottom">
        <div className="runner-meta">{q && !mods && <QuestionMeta q={{ ...q, source: null }} />}</div>
        <button className="btn btn-ghost btn-sm" onClick={() => setShowNav(true)}>{t('Question {i} of {n}', { i: idx + 1, n: session.qids.length })} ▾</button>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost" disabled={idx === 0} onClick={() => setCurrent(idx - 1)}>{t('Back')}</button>
          {idx < hi
            ? <button className="btn btn-primary" onClick={() => setCurrent(idx + 1)}>{t('Next')}</button>
            : mods ? <button className="btn btn-primary" onClick={() => setMod({ review: true })}>{t('Review module')}</button>
              : <button className="btn btn-primary" onClick={() => setConfirm(true)}>{t('Finish')}</button>}
        </div>
      </div>

      {showNav && (
        <Modal onClose={() => setShowNav(false)} title={t('Questions')} subtitle={mod ? t('Section {s}, Module {m}', { s: mod.sectionNo, m: mod.moduleNo }) : null}>
            <div className="legend" style={{ marginBottom: 14 }}><span><i style={{ background: 'var(--accent-soft)', border: '1px solid var(--accent-3)' }} />{t('Answered')}</span><span><i style={{ background: 'var(--bad)', borderRadius: 6 }} />{t('For review')}</span></div>
            <div className="navgrid">
              {session.qids.map((x, i) => (i < lo || i > hi) ? null : (
                <button key={x} className={`navcell ${session.answers[x] != null && session.answers[x] !== '' ? 'answered' : ''} ${i === idx ? 'current' : ''} ${session.flagged.includes(x) ? 'flag' : ''}`}
                  onClick={() => { setCurrent(i); setShowNav(false); }}>{i + 1}</button>
              ))}
            </div>
        </Modal>
      )}

      {mods && modRef.current.review && (
        <Modal onClose={() => setMod({ review: false })} title={t('Check your work')} subtitle={t('Section {s}, Module {m}', { s: mod.sectionNo, m: mod.moduleNo })}
          footer={<>
            <button className="btn btn-ghost" onClick={() => setMod({ review: false })}>{t('Keep working')}</button>
            <button className="btn btn-primary" onClick={nextModule}>{modRef.current.m >= mods.length - 1 ? t('Submit') : t('Next module')}</button>
          </>}>
            <p className="ui-modal-text" style={{ marginBottom: 14 }}>{t('On test day you can’t return to this module once you move on. Unanswered: {n}.', { n: session.qids.slice(lo, hi + 1).filter((x) => session.answers[x] == null || session.answers[x] === '').length })}</p>
            <div className="navgrid">
              {session.qids.slice(lo, hi + 1).map((x, k) => (
                <button key={x} className={`navcell ${session.answers[x] != null && session.answers[x] !== '' ? 'answered' : ''} ${session.flagged.includes(x) ? 'flag' : ''}`}
                  onClick={() => { setCurrent(lo + k); setMod({ review: false }); }}>{lo + k + 1}</button>
              ))}
            </div>
        </Modal>
      )}

      {warned && <div className="toast" role="status">{t('5 minutes left in this module')}</div>}
      <DesmosPanel open={tool.calc && isMath} onClose={() => toggleTool('calc')} sessionId={id} />
      <ReferenceSheet open={tool.ref && isMath} onClose={() => toggleTool('ref')} />

      {confirm && (
        <Modal onClose={() => setConfirm(false)} size="sm" title={t('Submit this test?')}
          footer={<>
            <button className="btn btn-ghost" onClick={() => setConfirm(false)}>{t('Keep working')}</button>
            <button className="btn btn-ghost" onClick={saveExit}>{t('Save & Exit')}</button>
            <button className="btn btn-primary" onClick={submit}>{t('Submit')}</button>
          </>}>
            <p className="ui-modal-text">
              {t('You answered {a} of {n} questions.', { a: answeredCount, n: session.qids.length })}
              {session.flagged.length > 0 && ' ' + t('{n} marked for review.', { n: session.flagged.length })}
              {answeredCount < session.qids.length && ' ' + t('Unanswered questions count as incorrect.')}
            </p>
        </Modal>
      )}
    </div>
  );
}
