import { useEffect, useRef, useState } from 'react';
import { useStore, updateSession, finishSession, setSessionAnswer, toggleSessionFlag, toggleEliminated } from '../store';
import { getQuestion } from '../data/bank';
import { go } from '../router';
import { Passage, Choices, QuestionMeta } from '../components/QuestionView';
import { Icon } from '../components/Icons';
import { useT } from '../i18n';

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

  useEffect(() => {
    if (!session || session.status !== 'in_progress') return;
    const t = setInterval(() => {
      elapsedRef.current += 1;
      tick((n) => n + 1);
      if (elapsedRef.current % 10 === 0) updateSession(id, { elapsed: elapsedRef.current });
      if (session.config.minutes && elapsedRef.current >= session.config.minutes * 60) {
        clearInterval(t);
        updateSession(id, { elapsed: elapsedRef.current });
        finishSession(id); go('results/' + id);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [id, session?.status]);

  if (!session) return <div className="page"><div className="empty"><h3>{t('Test not found')}</h3><button className="btn btn-gold" onClick={() => go('practice')}>{t('Back to practice')}</button></div></div>;
  if (session.status === 'done') { go('results/' + id); return null; }

  const idx = session.current;
  const qid = session.qids[idx];
  const q = getQuestion(qid);
  const answer = session.answers[qid];
  const struck = session.eliminated?.[qid] || [];
  const flagged = session.flagged.includes(qid);
  const remaining = session.config.minutes ? session.config.minutes * 60 - elapsedRef.current : null;
  const answeredCount = Object.keys(session.answers).filter((k) => session.answers[k] !== '' && session.answers[k] != null).length;
  const twoPane = q && (q.passage || q.table) && q.section === 'rw';

  const setCurrent = (n) => updateSession(id, { current: Math.max(0, Math.min(session.qids.length - 1, n)), elapsed: elapsedRef.current });
  const answerQ = (v) => setSessionAnswer(id, qid, v);
  const strike = (i) => toggleEliminated(id, qid, i);
  const toggleFlag = () => toggleSessionFlag(id, qid);
  const saveExit = () => { updateSession(id, { elapsed: elapsedRef.current }); go('progress'); };
  const submit = () => { updateSession(id, { elapsed: elapsedRef.current }); finishSession(id); go('results/' + id); };

  return (
    <div className="runner">
      <div className="runner-top">
        <div className="runner-title">
          <div>{session.config.title}</div>
          <div style={{ fontSize: 12, color: 'var(--text-2)' }}>{t(q?.section === 'rw' ? 'Reading and Writing' : 'Math')} · {t('{a}/{n} answered', { a: answeredCount, n: session.qids.length })}</div>
        </div>
        <div className="timer">
          {remaining != null ? (hideTimer ? '— : —' : fmtTime(remaining)) : fmtTime(elapsedRef.current)}
          {remaining != null && <button className="link-btn" style={{ display: 'block', margin: '0 auto', fontSize: 11 }} onClick={() => setHideTimer(!hideTimer)}>{t(hideTimer ? 'Show' : 'Hide')}</button>}
        </div>
        <div className="runner-actions">
          <button className="btn btn-ghost btn-sm" onClick={saveExit}>{t('Save & Exit')}</button>
          <button className="btn btn-outline btn-sm" onClick={() => setConfirm(true)}>{t('Submit')}</button>
        </div>
      </div>

      {q && (
        <div className={`runner-body ${twoPane ? '' : 'single'}`}>
          {twoPane && <div className="pane"><Passage q={q} /></div>}
          <div className="pane">
            <div className="q-head">
              <div className="q-num">{idx + 1}</div>
              <button className={`btn btn-sm ${flagged ? 'btn-outline' : 'btn-ghost'}`} onClick={toggleFlag}>
                <Icon.flag style={{ width: 14 }} /> {t(flagged ? 'Marked for review' : 'Mark for review')}
              </button>
              <div style={{ marginLeft: 'auto' }}><span className={`chip ${q.difficulty}`}>{t(q.difficulty)}</span></div>
            </div>
            {!twoPane && <Passage q={q} />}
            <p className="q-prompt">{q.prompt}</p>
            <Choices q={q} value={answer} onChange={answerQ} struck={struck} onStrike={q.type !== 'spr' ? strike : null} />
          </div>
        </div>
      )}

      <div className="runner-bottom">
        <div className="runner-meta">{q && <QuestionMeta q={{ ...q, source: null }} />}</div>
        <button className="btn btn-ghost btn-sm" onClick={() => setShowNav(true)}>{t('Question {i} of {n}', { i: idx + 1, n: session.qids.length })} ▾</button>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost" disabled={idx === 0} onClick={() => setCurrent(idx - 1)}>{t('Back')}</button>
          {idx < session.qids.length - 1
            ? <button className="btn btn-gold" onClick={() => setCurrent(idx + 1)}>{t('Next')}</button>
            : <button className="btn btn-gold" onClick={() => setConfirm(true)}>{t('Finish')}</button>}
        </div>
      </div>

      {showNav && (
        <div className="modal-back" onClick={() => setShowNav(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ margin: 0 }}>{t('Questions')}</h3>
              <div className="legend"><span><i style={{ background: 'var(--gold-soft)', border: '1px solid var(--gold-3)' }} />{t('Answered')}</span><span><i style={{ background: 'var(--bad)', borderRadius: 6 }} />{t('For review')}</span></div>
            </div>
            <div className="navgrid">
              {session.qids.map((x, i) => (
                <button key={x} className={`navcell ${session.answers[x] != null && session.answers[x] !== '' ? 'answered' : ''} ${i === idx ? 'current' : ''} ${session.flagged.includes(x) ? 'flag' : ''}`}
                  onClick={() => { setCurrent(i); setShowNav(false); }}>{i + 1}</button>
              ))}
            </div>
          </div>
        </div>
      )}

      {confirm && (
        <div className="modal-back" onClick={() => setConfirm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0, fontFamily: 'var(--font-display)', fontSize: 22 }}>{t('Submit this test?')}</h3>
            <p style={{ color: 'var(--text-2)' }}>
              {t('You answered {a} of {n} questions.', { a: answeredCount, n: session.qids.length })}
              {session.flagged.length > 0 && ' ' + t('{n} marked for review.', { n: session.flagged.length })}
              {answeredCount < session.qids.length && ' ' + t('Unanswered questions count as incorrect.')}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 18, flexWrap: 'wrap' }}>
              <button className="btn btn-ghost" onClick={() => setConfirm(false)}>{t('Keep working')}</button>
              <button className="btn btn-ghost" onClick={saveExit}>{t('Save & Exit')}</button>
              <button className="btn btn-gold" onClick={submit}>{t('Submit')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
