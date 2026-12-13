import { useState } from 'react';
import { useStore, updateSession, recordAnswer, setSessionAnswer } from '../store';
import { getQuestion, isCorrect } from '../data/bank';
import { go } from '../router';
import { Passage, Choices, Explanation, QuestionMeta, questionToText } from '../components/QuestionView';

/**
 * Mistake review flow:
 *  1. "retry"     – only the mistakes; the previous wrong answer is shown and blocked, the correct answer is hidden.
 *  2. "checked"   – shows which retries are now right or still wrong (still no correct answer).
 *  3. "explained" – reveals the correct answer and explanation for every question.
 */
export default function SecondChance({ id }) {
  const session = useStore((s) => s.sessions.find((x) => x.id === id));
  const [idx, setIdx] = useState(0);
  if (!session) return <div className="page"><div className="empty"><h3>Review not found</h3><button className="btn btn-gold" onClick={() => go('mistakes')}>Back to mistakes</button></div></div>;

  const stage = session.stage || 'retry';
  const prev = session.config.prev || {};
  const qs = session.qids.map(getQuestion).filter(Boolean);
  const q = qs[idx];
  const resp = session.answers[q.id];
  const answered = qs.filter((x) => session.answers[x.id] != null && session.answers[x.id] !== '').length;
  const fixedCount = qs.filter((x) => isCorrect(x, session.answers[x.id])).length;

  const blocked = prev[q.id] != null && prev[q.id] !== '' ? (q.type === 'spr' ? [prev[q.id]] : [Number(prev[q.id])]) : [];

  const check = () => {
    for (const x of qs) recordAnswer(x.id, session.answers[x.id]);
    updateSession(id, { stage: 'checked', status: 'done', finishedAt: Date.now() });
    setIdx(0);
  };
  const askTutor = () => {
    sessionStorage.setItem('raven-tutor-draft', `Can you explain this SAT question step by step? I answered ${q.type === 'spr' ? resp : String.fromCharCode(65 + Number(resp))}.\n\n${questionToText(q)}`);
    go('tutor');
  };

  const status = (x) => {
    if (stage === 'retry') return session.answers[x.id] != null && session.answers[x.id] !== '' ? 'answered' : '';
    return isCorrect(x, session.answers[x.id]) ? 'ok' : 'bad';
  };

  return (
    <div className="runner">
      <div className="runner-top">
        <div>
          <div style={{ fontWeight: 600 }}>{session.config.title}</div>
          <div style={{ fontSize: 12, color: 'var(--text-2)' }}>
            {stage === 'retry' && 'Second chance · correct answers hidden'}
            {stage === 'checked' && `Checked · ${fixedCount}/${qs.length} fixed`}
            {stage === 'explained' && 'Explanations'}
          </div>
        </div>
        <div className="seg" style={{ justifySelf: 'center' }}>
          {['retry', 'checked', 'explained'].map((s, k) => (
            <button key={s} className={stage === s ? 'on' : ''} disabled style={{ cursor: 'default' }}>{k + 1}. {s === 'retry' ? 'Retry' : s === 'checked' ? 'Check' : 'Explain'}</button>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => go('mistakes')}>Exit</button>
          {stage === 'retry' && <button className="btn btn-gold btn-sm" disabled={!answered} onClick={check}>Check answers</button>}
          {stage === 'checked' && <button className="btn btn-gold btn-sm" onClick={() => { updateSession(id, { stage: 'explained' }); setIdx(0); }}>Show explanations</button>}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, padding: '14px 24px', borderBottom: '1px solid var(--hairline)', flexWrap: 'wrap' }}>
        {qs.map((x, i) => {
          const st = status(x);
          return (
            <button key={x.id} className={`navcell ${i === idx ? 'current' : ''} ${st === 'answered' ? 'answered' : ''}`} style={{ width: 38, ...(st === 'ok' ? { borderColor: 'var(--good)', color: 'var(--good)', borderStyle: 'solid' } : st === 'bad' ? { borderColor: 'var(--bad)', color: 'var(--bad)', borderStyle: 'solid' } : {}) }} onClick={() => setIdx(i)}>{i + 1}</button>
          );
        })}
      </div>

      <div className={`runner-body ${q.passage && q.section === 'rw' ? '' : 'single'}`}>
        {q.passage && q.section === 'rw' && <div className="pane"><Passage q={q} /></div>}
        <div className="pane">
          <div style={{ marginBottom: 14 }}><QuestionMeta q={q} /></div>
          {!(q.passage && q.section === 'rw') && <Passage q={q} />}
          <p className="q-prompt">{q.prompt}</p>
          {stage === 'retry' && blocked.length > 0 && <p style={{ fontSize: 13, color: 'var(--bad)', margin: '0 0 12px' }}>Your first answer was incorrect. Choose again.</p>}
          {stage === 'retry' && blocked.length === 0 && <p style={{ fontSize: 13, color: 'var(--text-2)', margin: '0 0 12px' }}>You left this one blank last time.</p>}
          <Choices
            q={q} value={resp} blocked={stage === 'retry' ? blocked : []}
            onChange={(v) => setSessionAnswer(id, q.id, v)}
            locked={stage !== 'retry'} reveal={stage === 'explained'}
          />
          {stage === 'checked' && (
            <div className="explain" style={{ borderColor: isCorrect(q, resp) ? 'var(--good)' : 'var(--bad)' }}>
              <h4 style={{ color: isCorrect(q, resp) ? 'var(--good)' : 'var(--bad)' }}>{isCorrect(q, resp) ? 'Fixed. Nice work.' : 'Still incorrect.'}</h4>
              <div className="muted">{isCorrect(q, resp) ? 'This question has been removed from your mistakes.' : 'The answer will be shown in the explanation step.'}</div>
            </div>
          )}
          {stage === 'explained' && <Explanation q={q} onAskTutor={askTutor} />}
        </div>
      </div>

      <div className="runner-bottom">
        <span style={{ fontSize: 13, color: 'var(--text-2)' }}>{idx + 1} of {qs.length}</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>Back</button>
          {idx < qs.length - 1
            ? <button className="btn btn-gold" onClick={() => setIdx(idx + 1)}>Next</button>
            : stage === 'retry'
              ? <button className="btn btn-gold" disabled={!answered} onClick={check}>Check answers</button>
              : stage === 'checked'
                ? <button className="btn btn-gold" onClick={() => { updateSession(id, { stage: 'explained' }); setIdx(0); }}>Show explanations</button>
                : <button className="btn btn-gold" onClick={() => go('mistakes')}>Done</button>}
        </div>
      </div>
    </div>
  );
}
