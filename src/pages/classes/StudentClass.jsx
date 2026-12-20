import { useState } from 'react';
import { api } from '../../api';
import { go } from '../../router';
import { useT } from '../../i18n';
import { LessonRow } from './Lessons';
import { refreshOverview } from './classesState';
import { Err, FileChip, Loading, LinkList, fmtWhen, scheduleText, useAsync } from './shared';
import { AttemptView, ScoreChip } from './AttemptView';
import { AttendanceChip, RateText } from './Attendance';
import { Icon } from '../../components/Icons';
import { startHomework } from '../../practice';
import { practiceLabel } from './Homework';
import { Modal, confirmDialog } from '../../components/Modal';

// The student's own runs of a homework practice set, answer by answer (correctness shown as the teacher allows).
function MyAttempts({ gid, a, onClose }) {
  const t = useT();
  const { data, error } = useAsync(() => api.get(`/classes/${gid}/assignments/${a.id}/attempts`), [gid, a.id]);
  const [pick, setPick] = useState(null);
  const list = data?.attempts || [];
  const shown = list.find((x) => x.id === pick) || list[list.length - 1];
  return (
    <Modal title={a.title} subtitle={t('Your answers')} onClose={onClose} size="lg">
      <Err>{error}</Err>
      {!data && !error && <Loading />}
      {data && !list.length && <div className="muted">{t('You have not finished this practice set yet.')}</div>}
      {data && !data.revealAnswers && list.length > 0 && (
        <div className="card tinted" style={{ marginBottom: 12 }}>
          <b>{data.showAnswers === 'due' ? t('Correct answers will appear after the due date.') : t('Your teacher keeps the correct answers hidden for this homework.')}</b>
          <div className="muted">{t('You can still see what you answered and how long each question took.')}</div>
        </div>
      )}
      {list.length > 1 && (
        <div className="seg" style={{ marginBottom: 12 }}>
          {list.map((x, i) => <button key={x.id} className={shown?.id === x.id ? 'on' : ''} onClick={() => setPick(x.id)}>{t('Try {n}', { n: i + 1 })}{x.pct != null ? ` · ${x.pct}%` : ''}</button>)}
        </div>
      )}
      {shown && <AttemptView key={shown.id} attempt={shown} reveal={data.revealAnswers} />}
    </Modal>
  );
}

function dueText(t, ms) {
  const d = ms - Date.now();
  if (d < 0) return null;
  const h = Math.round(d / 3600000);
  if (h < 1) return t('Due in less than an hour');
  if (h < 24) return t('Due in {n} h', { n: h });
  const days = Math.round(h / 24);
  return t('Due in {n} {d}', { n: days, d: t.n(days, 'day') });
}

function Homework({ gid, a, onChanged }) {
  const t = useT();
  const m = a.mine;
  const [note, setNote] = useState(m.comment || '');
  const [open, setOpen] = useState(!m.done || !!(m.feedback && !m.grade));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);
  const [review, setReview] = useState(false);
  const overdue = !m.done && a.dueAt && a.dueAt < Date.now();
  const soon = !m.done && a.dueAt && !overdue && a.dueAt - Date.now() < 86400000 * 2;
  const tries = m.attempts || 0;
  const outOfTries = m.attemptsAllowed != null && tries >= m.attemptsAllowed;
  const mark = async (done) => {
    setBusy(true); setErr(''); setSaved(false);
    try { await api.put(`/classes/${gid}/assignments/${a.id}/progress`, { done, comment: note }); setSaved(true); onChanged(); refreshOverview(true); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const showScore = m.score && a.revealAnswers;
  return (
    <div className={`card hw-card ${m.done ? 'is-done' : ''}`}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', cursor: 'pointer' }} onClick={() => setOpen(!open)}>
        <span className={`check ${m.done ? 'on' : ''}`} aria-hidden="true">{m.done ? '✓' : ''}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 style={{ fontSize: 17 }}>{a.title}</h3>
          <div className="muted">{t('Posted')} {fmtWhen(t, a.createdAt)}{a.dueAt ? ` · ${t('Due')} ${fmtWhen(t, a.dueAt)}` : ''}</div>
        </div>
        {showScore && <ScoreChip correct={m.score.correct} count={m.score.count} />}
        {m.grade && <span className="chip accent">{m.grade}</span>}
        {m.feedback && !m.grade && <span className="chip accent">{t('Feedback')}</span>}
        {overdue && <span className="chip hard">{t('Overdue')}</span>}
        {soon && <span className="chip medium">{dueText(t, a.dueAt)}</span>}
        {m.done && m.status === 'late' && <span className="chip medium">{t('Submitted late')}</span>}
        {m.done && !m.grade && m.status !== 'late' && <span className="chip easy">{t('Done')}</span>}
      </div>
      {open && (
        <div style={{ marginTop: 10 }}>
          {m.feedback && <div className="bubble teacher"><small>{t('Teacher’s feedback')}{m.reviewedAt ? ` · ${fmtWhen(t, m.reviewedAt)}` : ''}</small>{m.feedback}</div>}
          {a.body && <p className="pre">{a.body}</p>}
          {a.practice && (
            <div className="practice-box">
              <span className="plan-icon"><Icon.bolt /></span>
              <div className="grow">
                <b>{practiceLabel(t, a.practice)}</b>
                <div className="muted">
                  {showScore ? t('Your result: {a}/{b}', { a: m.score.correct, b: m.score.count }) + (tries > 1 ? ` · ${t('best of {n} tries', { n: tries })}` : '') : m.score ? t('Submitted · the teacher will reveal the answers') : t('Not started yet')}
                </div>
                <div className="muted">
                  {m.attemptsAllowed != null ? t('Attempts: {a} of {b}', { a: tries, b: m.attemptsAllowed }) : tries ? t('Attempts: {a}', { a: tries }) : t('Unlimited attempts')}
                  {a.practice.minutes ? ` · ${t('Time limit {n} min', { n: a.practice.minutes })}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {tries > 0 && <button className="btn btn-ghost btn-sm" onClick={() => setReview(true)}><Icon.eye />{t('Review answers')}</button>}
                {!outOfTries && <button className="btn btn-primary btn-sm" onClick={() => startHomework(a, gid)}><Icon.play />{tries ? t('Try again') : t('Start')}</button>}
                {outOfTries && <span className="chip">{t('No attempts left')}</span>}
              </div>
            </div>
          )}
          <LinkList links={a.links} />
          {a.files.length > 0 && <div className="link-list">{a.files.map((x) => <FileChip key={x.id} f={x} />)}</div>}
          <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
            <textarea className="input" rows={2} maxLength={4000} value={note} onChange={(e) => { setNote(e.target.value); setSaved(false); }} placeholder={t('Note for your teacher (optional): answers, questions, what was hard…')} />
            <Err>{err}</Err>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {a.practice
                ? <button className="btn btn-ghost btn-sm" disabled={busy || note === (m.comment || '')} onClick={() => mark(m.done)}>{t('Send note')}</button>
                : m.done
                  ? <><button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => mark(true)}>{t('Update note')}</button><button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => mark(false)}>{t('Mark as not done')}</button></>
                  : <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => mark(true)}>{t('Mark as done')}</button>}
              {saved && <span className="good-text" style={{ fontSize: 13 }}>{t('Saved')}</span>}
              {a.practice && !m.done && <span className="muted" style={{ fontSize: 13 }}>{t('Finishing the practice set marks this homework as done.')}</span>}
            </div>
          </div>
        </div>
      )}
      {review && <MyAttempts gid={gid} a={a} onClose={() => setReview(false)} />}
    </div>
  );
}

export default function StudentClass({ id }) {
  const t = useT();
  const gid = Number(id);
  const { data: g, error, reload } = useAsync(() => api.get(`/classes/${gid}`), [gid]);
  const [showPast, setShowPast] = useState(false);
  if (error && !g) return <div className="page"><button className="btn btn-ghost btn-sm" onClick={() => go('classes')}>← {t('My classes')}</button><div style={{ height: 14 }} /><Err>{error}</Err></div>;
  if (!g) return <div className="page"><Loading /></div>;
  const now = Date.now();
  const open = g.assignments.filter((a) => !a.mine.done);
  const done = g.assignments.filter((a) => a.mine.done);
  open.sort((a, b) => (a.dueAt || Infinity) - (b.dueAt || Infinity));
  const upcoming = g.lessons.filter((l) => l.startsAt + l.duration * 60000 >= now);
  const past = g.lessons.filter((l) => l.startsAt + l.duration * 60000 < now).reverse();
  const leave = async () => {
    if (!await confirmDialog(t('Leave “{name}”?', { name: g.name }))) return;
    try { await api.post(`/classes/${gid}/leave`); refreshOverview(true); go('classes'); } catch (e) { alert(e.message); }
  };
  return (
    <div className="page">
      <button className="btn btn-plain btn-sm" style={{ paddingLeft: 0 }} onClick={() => go('classes')}>‹ {t('My classes')}</button>
      <div className={`class-hero gc-${g.color}`} style={{ marginTop: 14 }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h1 className="title" style={{ fontSize: 32 }}>{g.name}</h1>
          {g.description && <p className="subtitle" style={{ fontSize: 15 }}>{g.description}</p>}
          <div className="class-meta"><span>{t('Teacher')}: <b>{g.teacher?.name}</b></span><span>{scheduleText(t, g.schedule)}</span>{g.schedule.length > 0 && <span className="muted">({g.timezone.replace(/_/g, ' ')})</span>}</div>
        </div>
        <div className="class-next">
          <small>{t('Next lesson')}</small>
          {g.nextLesson ? <><b>{fmtWhen(t, g.nextLesson.startsAt)}</b>{g.nextLesson.title && <span>{g.nextLesson.title}</span>}{g.nextLesson.meetingUrl && <a className="btn btn-primary btn-sm" href={g.nextLesson.meetingUrl} target="_blank" rel="noopener noreferrer">{t('Join lesson')}</a>}</> : <b>—</b>}
        </div>
      </div>

      <h2 className="section-h">{t('Homework')}{open.length > 0 && <span className="nav-badge" style={{ position: 'static', marginLeft: 10 }}>{open.length}</span>}</h2>
      {g.assignments.length > 0 && (() => {
        const scored = done.filter((a) => a.mine.score?.count && a.revealAnswers);
        const avg = scored.length ? Math.round(scored.reduce((n, a) => n + (100 * a.mine.score.correct) / a.mine.score.count, 0) / scored.length) : null;
        const late = g.assignments.filter((a) => a.mine.status === 'overdue').length;
        return (
          <div className="grid g3" style={{ gap: 10, marginBottom: 14 }}>
            <div className="card tinted"><div className="stat-label">{t('Done')}</div><div className="stat-value" style={{ fontSize: 24 }}>{done.length}<small>/ {g.assignments.length}</small></div></div>
            <div className="card tinted"><div className="stat-label">{t('Average score')}</div><div className="stat-value" style={{ fontSize: 24 }}>{avg != null ? `${avg}%` : '—'}</div></div>
            <div className="card tinted"><div className="stat-label">{t('Overdue')}</div><div className={`stat-value ${late ? 'bad-text' : ''}`} style={{ fontSize: 24 }}>{late}</div></div>
          </div>
        );
      })()}
      {!g.assignments.length && <div className="card muted">{t('No homework yet. Your teacher will post it here.')}</div>}
      <div className="stack">
        {open.map((a) => <Homework key={a.id} gid={gid} a={a} onChanged={reload} />)}
        {done.length > 0 && open.length > 0 && <div className="muted" style={{ margin: '6px 2px 0', fontWeight: 600 }}>{t('Done')}</div>}
        {done.map((a) => <Homework key={a.id} gid={gid} a={a} onChanged={reload} />)}
      </div>

      <h2 className="section-h">{t('Lessons')}{g.attendance?.marked > 0 && <span className="muted" style={{ fontSize: 15, fontWeight: 500, marginLeft: 12 }}>{t('Attendance')} <RateText rate={g.attendance.rate} /></span>}</h2>
      {!g.lessons.length && <div className="card muted">{t('No lessons scheduled yet.')}</div>}
      {upcoming.length > 0 && <div className="card">{upcoming.map((l) => (
        <LessonRow key={l.id} l={l}>{l.meetingUrl && !l.isCancelled && <a className="btn btn-outline btn-sm" href={l.meetingUrl} target="_blank" rel="noopener noreferrer">{t('Join')}</a>}</LessonRow>
      ))}</div>}
      {past.length > 0 && (
        <>
          <button className="btn btn-ghost btn-sm" style={{ margin: '16px 0 10px' }} onClick={() => setShowPast(!showPast)}>{showPast ? t('Hide past lessons') : t('Past lessons ({n})', { n: past.length })}</button>
          {showPast && <div className="card">{past.map((l) => <LessonRow key={l.id} l={l}><AttendanceChip status={l.myAttendance} /></LessonRow>)}</div>}
        </>
      )}
      <div style={{ marginTop: 32 }}><button className="btn btn-ghost btn-sm" onClick={leave}>{t('Leave group')}</button></div>
    </div>
  );
}
