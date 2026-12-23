import { Similar } from '../components/PracticeInsights';
import { useState } from 'react';
import NextStep from '../components/NextStep';
import { useStore, updateSession, finishSession, setSessionAnswer } from '../store';
import { getQuestion } from '../data/bank';
import { go } from '../router';
import { Passage, Choices, Explanation, QuestionMeta } from '../components/QuestionView';
import { useT } from '../i18n';

/**
 * Mistake review flow:
 *  1. "retry"     – only the mistakes; the previous wrong answer is shown and blocked, the correct answer is hidden.
 *  2. "checked"   – shows which retries are now right or still wrong (still no correct answer).
 *  3. "explained" – reveals the correct answer and explanation for every question.
 */
export default function SecondChance({ id }) {
  const session = useStore((s) => s.sessions.find((x) => x.id === id));
  const [submission, setSubmission] = useState('');
  const [idx, setIdx] = useState(0);
  const [finished, setFinished] = useState(false);
  const t = useT();
  if (!session) return <div className="page"><div className="empty"><h3>{t('Review not found')}</h3><button className="btn btn-primary" onClick={() => go('mistakes')}>{t('Back to mistakes')}</button></div></div>;

  const stage = session.stage || 'retry';
  const prev = session.config.prev || {};
  const qs = session.qids.map(getQuestion).filter(Boolean);
  const q = qs[idx];
  const back = session.config.from ? 'results/' + session.config.from : 'mistakes';
  if (!q) return <div className="page"><div className="empty"><h3>{t('Review not found')}</h3><button className="btn btn-primary" onClick={() => go(back)}>{t('Back')}</button></div></div>;
  const resp = session.answers[q.id];
  const answered = qs.filter((x) => session.answers[x.id] != null && session.answers[x.id] !== '').length;
  const fixedCount = session.fixedCount || 0;

  const blocked = prev[q.id] != null && prev[q.id] !== '' ? (q.type === 'spr' ? [prev[q.id]] : [Number(prev[q.id])]) : [];

  const check = async () => {
    setSubmission('pending');
    try { await finishSession(id, { stage: 'checked' }); }
    catch { setSubmission('failed'); return; }
    setSubmission('');
    setIdx(0);
  };
  if (submission) return <div className="page"><div className="empty" role="status">
    {submission === 'pending' ? <div className="spinner" /> : <button className="btn btn-primary" onClick={check}>{t('Try again')}</button>}
  </div></div>;
  if (finished) {
    const left = qs.length - fixedCount;
    return (
      <div className="page review-done">
        <div className="page-head"><div>
          <p className="eyebrow">{session.config.title}</p>
          <h1 className="title">{t('Fixed {a} of {n}', { a: fixedCount, n: qs.length })}</h1>
          <p className="subtitle">{t(left ? 'Questions you missed again return tomorrow. Fixed ones come back later to check that they stuck.' : 'These questions will come back later to check that they stuck.')}</p>
        </div>
          <button className="btn btn-ghost" onClick={() => go(back)}>{t(session.config.from ? 'Back to test results' : 'Back to mistakes')}</button>
        </div>
        <NextStep session={session} />
      </div>
    );
  }
  const askTutor = () => {
    go(`tutor?q=${encodeURIComponent(q.id)}${resp != null && resp !== '' ? `&a=${encodeURIComponent(resp)}` : ''}`);
  };

  const status = (x) => {
    if (stage === 'retry') return session.answers[x.id] != null && session.answers[x.id] !== '' ? 'answered' : '';
    return session.grades?.[x.id] ? 'ok' : 'bad';
  };

  return (
    <div className="runner">
      <div className="runner-top">
        <div className="runner-title">
          <div>{session.config.title}</div>
          <div style={{ fontSize: 12, color: 'var(--text-2)' }}>
            {stage === 'retry' && t('Second chance · correct answers hidden')}
            {stage === 'checked' && t('Checked · {a}/{n} fixed', { a: fixedCount, n: qs.length })}
            {stage === 'explained' && t('Explanations')}
          </div>
        </div>
        <div className="seg" style={{ justifySelf: 'center' }}>
          {['retry', 'checked', 'explained'].map((s, k) => (
            <button key={s} className={stage === s ? 'on' : ''} disabled style={{ cursor: 'default' }}>{k + 1}. {t(s === 'retry' ? 'Retry' : s === 'checked' ? 'Check' : 'Explain')}</button>
          ))}
        </div>
        <div className="runner-actions">
          <button className="btn btn-ghost btn-sm" onClick={() => go(back)}>{t('Exit')}</button>
          {stage === 'retry' && <button className="btn btn-primary btn-sm" disabled={!answered} onClick={check}>{t('Check answers')}</button>}
          {stage === 'checked' && <button className="btn btn-primary btn-sm" onClick={() => { updateSession(id, { stage: 'explained' }); setIdx(0); }}>{t('Show explanations')}</button>}
        </div>
      </div>

      <div className="review-strip">
        {qs.map((x, i) => {
          const st = status(x);
          return (
            <button key={x.id} className={`navcell ${i === idx ? 'current' : ''} ${st === 'answered' ? 'answered' : ''}`} style={{ width: 38, flex: 'none', ...(st === 'ok' ? { borderColor: 'var(--good)', color: 'var(--good)', borderStyle: 'solid' } : st === 'bad' ? { borderColor: 'var(--bad)', color: 'var(--bad)', borderStyle: 'solid' } : {}) }} onClick={() => setIdx(i)}>{i + 1}</button>
          );
        })}
      </div>

      <div className={`runner-body ${q.passage && q.section === 'rw' ? '' : 'single'}`}>
        {q.passage && q.section === 'rw' && <div className="pane"><Passage q={q} /></div>}
        <div className="pane">
          <div style={{ marginBottom: 14 }}><QuestionMeta q={q} /></div>
          {!(q.passage && q.section === 'rw') && <Passage q={q} />}
          <p className="q-prompt">{q.prompt}</p>
          {stage === 'retry' && blocked.length > 0 && <p style={{ fontSize: 13, color: 'var(--bad)', margin: '0 0 12px' }}>{t('Your first answer was incorrect. Choose again.')}</p>}
          {stage === 'retry' && blocked.length === 0 && <p style={{ fontSize: 13, color: 'var(--text-2)', margin: '0 0 12px' }}>{t(q.id in prev ? 'You left this one blank last time.' : 'You fixed this one before. Check that it stuck.')}</p>}
          <Choices
            q={q} value={resp} blocked={stage === 'retry' ? blocked : []}
            onChange={(v) => setSessionAnswer(id, q.id, v)}
            locked={stage !== 'retry'} reveal={stage === 'explained'}
          />
          {stage === 'checked' && (
            <div className="explain" style={{ borderColor: session.grades?.[q.id] ? 'var(--good)' : 'var(--bad)' }}>
              <h4 style={{ color: session.grades?.[q.id] ? 'var(--good)' : 'var(--bad)' }}>{t(session.grades?.[q.id] ? 'Fixed. Nice work.' : 'Still incorrect.')}</h4>
              <div className="muted">{t(session.grades?.[q.id] ? 'This question has been removed from your mistakes.' : 'The answer will be shown in the explanation step.')}</div>
            </div>
          )}
          {stage === 'explained' && <Similar q={q} exclude={session.qids} />}
          {stage === 'explained' && <Explanation q={q} onAskTutor={askTutor} />}
        </div>
      </div>

      <div className="runner-bottom">
        <span style={{ fontSize: 13, color: 'var(--text-2)' }}>{t('{i} of {n}', { i: idx + 1, n: qs.length })}</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>{t('Back')}</button>
          {idx < qs.length - 1
            ? <button className="btn btn-primary" onClick={() => setIdx(idx + 1)}>{t('Next')}</button>
            : stage === 'retry'
              ? <button className="btn btn-primary" disabled={!answered} onClick={check}>{t('Check answers')}</button>
              : stage === 'checked'
                ? <button className="btn btn-primary" onClick={() => { updateSession(id, { stage: 'explained' }); setIdx(0); }}>{t('Show explanations')}</button>
                : <button className="btn btn-primary" onClick={() => setFinished(true)}>{t('Done')}</button>}
        </div>
      </div>
    </div>
  );
}
