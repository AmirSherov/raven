import { useState } from 'react';
import { api } from '../../api';
import { go } from '../../router';
import { useT } from '../../i18n';
import { LessonRow } from './Lessons';
import { refreshOverview } from './classesState';
import { Err, FileChip, Loading, LinkList, fmtWhen, scheduleText, useAsync } from './shared';
import { Icon } from '../../components/Icons';
import { startHomework } from '../../practice';
import { practiceLabel } from './Homework';
import { confirmDialog } from '../../components/Modal';

function Homework({ gid, a, onChanged }) {
  const t = useT();
  const m = a.mine;
  const [note, setNote] = useState(m.comment || '');
  const [open, setOpen] = useState(!m.done);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const overdue = !m.done && a.dueAt && a.dueAt < Date.now();
  const soon = !m.done && a.dueAt && !overdue && a.dueAt - Date.now() < 86400000 * 2;
  const mark = async (done) => {
    setBusy(true); setErr('');
    try { await api.put(`/classes/${gid}/assignments/${a.id}/progress`, { done, comment: note }); onChanged(); refreshOverview(true); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div className={`card hw-card ${m.done ? 'is-done' : ''}`}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', cursor: 'pointer' }} onClick={() => setOpen(!open)}>
        <span className={`check ${m.done ? 'on' : ''}`} aria-hidden="true">{m.done ? '✓' : ''}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 style={{ fontSize: 17 }}>{a.title}</h3>
          <div className="muted">{t('Posted')} {fmtWhen(t, a.createdAt)}{a.dueAt ? ` · ${t('Due')} ${fmtWhen(t, a.dueAt)}` : ''}</div>
        </div>
        {m.score && <span className="chip">{m.score.correct}/{m.score.count}</span>}
        {m.grade && <span className="chip accent">{m.grade}</span>}
        {overdue && <span className="chip hard">{t('Overdue')}</span>}
        {soon && <span className="chip medium">{t('Due soon')}</span>}
        {m.done && !m.grade && <span className="chip easy">{t('Done')}</span>}
      </div>
      {open && (
        <div style={{ marginTop: 10 }}>
          {a.body && <p className="pre">{a.body}</p>}
          {a.practice && (
            <div className="practice-box">
              <span className="plan-icon"><Icon.bolt /></span>
              <div className="grow">
                <b>{t('Practice set')}</b>
                <div className="muted">{practiceLabel(t, a.practice)}</div>
                {m.score && <div className="muted">{t('Your result: {a}/{b}', { a: m.score.correct, b: m.score.count })}{m.score.attempts > 1 ? ` · ${t('best of {n} tries', { n: m.score.attempts })}` : ''}</div>}
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => startHomework(a, gid)}><Icon.play />{m.score ? t('Try again') : t('Start')}</button>
            </div>
          )}
          <LinkList links={a.links} />
          {a.files.length > 0 && <div className="link-list">{a.files.map((x) => <FileChip key={x.id} f={x} />)}</div>}
          {m.feedback && <div className="bubble teacher"><small>{t('Teacher’s feedback')}</small>{m.feedback}</div>}
          <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
            <textarea className="input" rows={2} maxLength={4000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('Note for your teacher (optional): answers, questions, what was hard…')} />
            <Err>{err}</Err>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {m.done
                ? <><button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => mark(true)}>{t('Update note')}</button><button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => mark(false)}>{t('Mark as not done')}</button></>
                : <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => mark(true)}>{t('Mark as done')}</button>}
            </div>
          </div>
        </div>
      )}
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
      {!g.assignments.length && <div className="card muted">{t('No homework yet. Your teacher will post it here.')}</div>}
      <div className="stack">
        {open.map((a) => <Homework key={a.id} gid={gid} a={a} onChanged={reload} />)}
        {done.map((a) => <Homework key={a.id} gid={gid} a={a} onChanged={reload} />)}
      </div>

      <h2 className="section-h">{t('Lessons')}</h2>
      {!g.lessons.length && <div className="card muted">{t('No lessons scheduled yet.')}</div>}
      {upcoming.length > 0 && <div className="card">{upcoming.map((l) => (
        <LessonRow key={l.id} l={l}>{l.meetingUrl && !l.isCancelled && <a className="btn btn-outline btn-sm" href={l.meetingUrl} target="_blank" rel="noopener noreferrer">{t('Join')}</a>}</LessonRow>
      ))}</div>}
      {past.length > 0 && (
        <>
          <button className="btn btn-ghost btn-sm" style={{ margin: '16px 0 10px' }} onClick={() => setShowPast(!showPast)}>{showPast ? t('Hide past lessons') : t('Past lessons ({n})', { n: past.length })}</button>
          {showPast && <div className="card">{past.map((l) => <LessonRow key={l.id} l={l} />)}</div>}
        </>
      )}
      <div style={{ marginTop: 32 }}><button className="btn btn-ghost btn-sm" onClick={leave}>{t('Leave group')}</button></div>
    </div>
  );
}
