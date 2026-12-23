// Shared pieces for reviewing homework work: status / score chips, one question in full, and a whole attempt answer by answer.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../../i18n';
import { useQuestions, useStore } from '../../store';
import { getQuestion } from '../../data/bank';
import { skillIndex } from '../../data/taxonomy';
import { Passage, Choices, Explanation } from '../../components/QuestionView';
import { Icon } from '../../components/Icons';
import BookmarkButton from '../../components/Bookmark';
import { Similar } from '../../components/PracticeInsights';
import { go } from '../../router';
import { fmtWhen } from './shared';

export const fmtSecs = (s) => {
  if (s == null) return '—';
  s = Math.round(s);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}:${String(s % 60).padStart(2, '0')}`;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export const band = (p) => (p == null ? '' : p >= 75 ? 'easy' : p < 50 ? 'hard' : 'medium');
export const pctOf = (c, n) => (n ? Math.round((100 * (c || 0)) / n) : null);

/** A student's answer as shown to people: a letter for multiple choice, the typed value otherwise. */
export function answerText(q, a) {
  if (a == null || a === '') return '—';
  if (!q || q.type === 'spr') return String(a);
  const i = Number(a);
  return Number.isInteger(i) ? String.fromCharCode(65 + i) : String(a);
}
export const correctText = (q) => (q ? (q.type === 'spr' ? String(q.answer) : String.fromCharCode(65 + Number(q.answer))) : '—');

/** Answered correctly after the attempt that contained the mistake. */
export const isFixed = (entry, since) => !!entry?.last && entry.lastAt > since;

const STATUS = {
  todo: ['Not done', ''], overdue: ['Overdue', 'hard'], done: ['Needs review', 'medium'], late: ['Late · needs review', 'medium'], reviewed: ['Reviewed', 'easy'],
};
export function StatusChip({ status, practice }) {
  const t = useT();
  const [label, cls] = STATUS[status] || STATUS.todo;
  // Auto-graded practice sets do not strictly need a review: call them "Submitted".
  const text = practice && (status === 'done' || status === 'late') ? (status === 'late' ? t('Submitted late') : t('Submitted')) : t(label);
  return <span className={`chip ${practice && status === 'done' ? 'easy' : cls}`}>{text}</span>;
}

export function ScoreChip({ correct, count, pct }) {
  const p = pct ?? pctOf(correct, count);
  if (p == null) return null;
  return <span className={`chip ${band(p)}`}>{count != null ? `${correct}/${count} · ` : ''}{p}%</span>;
}

/** Thin horizontal bar with a percentage (used for questions, skills, distribution). */
export function PctBar({ value, width = 120 }) {
  return (
    <span className="pct-bar" style={{ width }}>
      <i className={band(value)} style={{ width: `${value ?? 0}%` }} />
    </span>
  );
}

/** One question in full: passage, prompt, choices with the student's answer marked, and (if allowed) the explanation. */
export function QuestionDetail({ qid, answer, reveal = true, children, showAnswer = true }) {
  const t = useT();
  const [q] = useQuestions([qid]);
  if (!q) return <div className="muted">{t('This question is no longer in the bank.')} (#{qid})</div>;
  return (
    <div className="q-detail">
      <Passage q={q} />
      <p className="q-prompt" style={{ marginTop: q.passage || q.table ? 14 : 0 }}>{q.prompt}</p>
      {showAnswer && <Choices q={q} value={answer ?? null} onChange={() => {}} reveal={reveal} locked />}
      {children}
      {reveal && <Explanation q={q} onAskTutor={() => go('tutor?q=' + encodeURIComponent(q.id) + (answer != null && answer !== '' ? '&a=' + encodeURIComponent(answer) : ''))} />}
    </div>
  );
}

/**
 * A student's own question. A mistake that is still open keeps its answer hidden until they ask for it,
 * so it can still be solved again honestly.
 */
export function StudyQuestion({ q, answer, hidden, exclude }) {
  const t = useT();
  const [shown, setShown] = useState(!hidden);
  const blank = answer == null || answer === '';
  const actions = (
    <div className="q-actions">
      {!shown && <button className="btn btn-primary btn-sm" onClick={() => setShown(true)}>{t('Show answer and explanation')}</button>}
      <Similar q={q} exclude={exclude} />
      <BookmarkButton qid={q.id} />
    </div>
  );
  if (shown) return <QuestionDetail qid={q.id} answer={answer}>{actions}</QuestionDetail>;
  return (
    <div className="q-detail">
      <Passage q={q} />
      <p className="q-prompt" style={{ marginTop: q.passage || q.table ? 14 : 0 }}>{q.prompt}</p>
      <Choices q={q} value={null} onChange={() => {}} locked blocked={blank ? [] : [q.type === 'spr' ? answer : Number(answer)]} />
      {actions}
    </div>
  );
}

/**
 * Every answer of one attempt. `reveal` = false hides correctness (homework whose answers the teacher shows later).
 * `classAvg` optionally maps qid -> class average seconds, to spot questions the student rushed or got stuck on.
 * `own` is the student reviewing their practice: answers to open mistakes stay hidden, fixed ones are marked.
 * `pick` = { index } opens that question (a new object each time).
 */
export function AttemptView({ attempt, reveal = true, classAvg, own = false, pick }) {
  const t = useT();
  const [filter, setFilter] = useState(own && attempt.correct < attempt.count ? 'wrong' : 'all');
  const [open, setOpen] = useState(null);
  const jump = useRef(null);
  const ledger = useStore((s) => s.attempts);
  const fixed = (r) => own && r.ok === false && isFixed(ledger[r.qid], attempt.finishedAt);
  useEffect(() => {
    if (!pick) return;
    setFilter('all');
    setOpen(pick.index);
    jump.current = pick.index;
  }, [pick]);
  // Scroll only once the full list with that question open is on the page.
  useEffect(() => {
    if (jump.current == null || filter !== 'all' || open !== jump.current) return;
    document.getElementById('answer-' + jump.current)?.scrollIntoView({ block: 'start' });
    jump.current = null;
  });
  const loaded = useQuestions((attempt.answers || []).map(x => x.q));
  const rows = useMemo(() => (attempt.answers || []).map((x, i) => {
    const q = getQuestion(x.q);
    const blank = x.a == null || x.a === '';
    const ok = reveal ? (x.ok ?? null) : null;
    return { ...x, qid: x.q, i, q, blank, ok };
  }), [attempt, reveal, loaded.length]);
  const times = rows.filter((r) => r.t > 0).map((r) => r.t);
  const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null;
  const wrong = rows.filter((r) => r.ok === false && !r.blank).length;
  const omitted = rows.filter((r) => r.blank).length;
  const flagged = rows.filter((r) => r.f).length;
  let list = rows;
  if (filter === 'wrong') list = rows.filter((r) => r.ok === false);
  if (filter === 'omitted') list = rows.filter((r) => r.blank);
  if (filter === 'flagged') list = rows.filter((r) => r.f);
  if (filter === 'slow') list = rows.filter((r) => r.t > 0).sort((a, b) => b.t - a.t).slice(0, 10);

  const bySkill = {};
  if (reveal) for (const r of rows) {
    if (!r.q) continue;
    const v = (bySkill[r.q.skill] ||= { n: 0, ok: 0 });
    v.n += 1; if (r.ok) v.ok += 1;
  }
  const skills = Object.entries(bySkill).map(([id, v]) => ({ id, ...v, pct: pctOf(v.ok, v.n) })).sort((a, b) => a.pct - b.pct);
  const strip = own ? skills.filter((s) => s.pct < 75).slice(0, 6) : skills; // students: only what to work on

  return (
    <div className="attempt-view">
      {!own && <div className="mini-stats">
        {reveal && <div><small>{t('Score')}</small><b>{attempt.correct}/{attempt.count}</b><span className={`${band(attempt.pct)}-text`}>{attempt.pct}%</span></div>}
        {reveal && <div><small>{t('Wrong')}</small><b>{wrong}</b></div>}
        <div><small>{t('Skipped')}</small><b>{omitted}</b></div>
        <div><small>{t('Time')}</small><b>{fmtSecs(attempt.elapsed)}</b>{avg != null && <span className="muted">{t('{s} per question', { s: fmtSecs(avg) })}</span>}</div>
        <div><small>{t('Finished')}</small><b style={{ fontSize: 14 }}>{fmtWhen(t, attempt.finishedAt)}</b>{attempt.late && <span className="chip hard">{t('Late')}</span>}</div>
      </div>}

      {reveal && skills.length > 1 && strip.length > 0 && (
        <div className="skill-strip">
          {strip.map((s) => (
            <span key={s.id} className={`chip ${band(s.pct)}`} title={t(skillIndex[s.id]?.name || s.id)}>{t(skillIndex[s.id]?.name || s.id)} · {s.ok}/{s.n}</span>
          ))}
        </div>
      )}

      <div className="seg" style={{ margin: '14px 0 8px' }}>
        <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>{t('All')} · {rows.length}</button>
        {reveal && <button className={filter === 'wrong' ? 'on' : ''} onClick={() => setFilter('wrong')}>{t('Mistakes')} · {wrong + omitted}</button>}
        <button className={filter === 'omitted' ? 'on' : ''} onClick={() => setFilter('omitted')}>{t('Skipped')} · {omitted}</button>
        {flagged > 0 && <button className={filter === 'flagged' ? 'on' : ''} onClick={() => setFilter('flagged')}>{t('Flagged')} · {flagged}</button>}
        {times.length > 0 && <button className={filter === 'slow' ? 'on' : ''} onClick={() => setFilter('slow')}>{t('Slowest')}</button>}
      </div>

      {!list.length && <div className="muted" style={{ padding: 12 }}>{t('Nothing here.')}</div>}
      <div className="ans-list">
        {list.map((r) => {
          const isOpen = open === r.i;
          const slow = classAvg?.[r.qid] && r.t > classAvg[r.qid] * 1.8;
          return (
            <div key={r.i} id={'answer-' + r.i} className={`ans-row ${isOpen ? 'open' : ''}`}>
              <button className="ans-head" onClick={() => setOpen(isOpen ? null : r.i)} aria-expanded={isOpen}>
                <span className={`q-num ${r.blank ? 'blank' : r.ok === true ? 'ok' : r.ok === false ? 'bad' : ''}`}>{r.i + 1}</span>
                <span className="grow">
                  <span className="ttl">{r.q ? t(skillIndex[r.q.skill]?.name || r.q.skill) : `#${r.qid}`}</span>
                  <span className="muted clamp1">{own && r.q?.passage ? r.q.passage.replace(/<\/?u>/g, '') : r.q?.prompt}</span>
                </span>
                {r.f && <span className="chip" title={t('Flagged')}><Icon.flag />{t('Flagged')}</span>}
                {r.q && <span className={`chip ${r.q.difficulty} hide-sm`}>{t(r.q.difficulty[0].toUpperCase() + r.q.difficulty.slice(1))}</span>}
                {fixed(r) && <span className="chip easy">{t('Fixed')}</span>}
                <span className="ans-pair">
                  <span className={r.blank ? 'muted' : r.ok === false ? 'bad-text' : r.ok ? 'good-text' : ''}>{r.blank ? t('Skipped') : answerText(r.q, r.a)}</span>
                  {reveal && !own && r.ok === false && r.q && <span className="muted"> → {correctText(r.q)}</span>}
                </span>
                <span className={`tnum ans-time ${slow ? 'warn-text' : 'muted'}`} title={t('Time spent')}>{r.t ? fmtSecs(r.t) : ''}</span>
                <Icon.chevron width="8" height="13" className="ans-chev" />
              </button>
              {isOpen && <div className="ans-body">{own && r.q ? <StudyQuestion q={r.q} answer={r.a} hidden={r.ok === false && !fixed(r)} exclude={attempt.answers.map((x) => x.q)} />
                : <QuestionDetail qid={r.qid} answer={r.a} reveal={reveal} />}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
