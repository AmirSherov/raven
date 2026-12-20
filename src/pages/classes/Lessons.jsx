import { useState } from 'react';
import { Icon } from '../../components/Icons';
import { api } from '../../api';
import { useT } from '../../i18n';
import { Empty, Err, Field, Modal, fmtDay, fmtTime, fromLocalInput, relDay, toLocalInput } from './shared';
import { confirmDialog } from '../../components/Modal';
import { AttendanceSheet } from './Attendance';

function LessonEditor({ gid, group, initial, onClose, onSaved }) {
  const t = useT();
  const next = new Date(Date.now() + 86400000); next.setMinutes(0, 0, 0);
  const [f, setF] = useState({
    title: initial?.title || '', startsAt: toLocalInput(initial?.startsAt ?? next.getTime()), duration: initial?.duration || group.schedule?.[0]?.duration || 90,
    meetingUrl: initial ? initial.meetingUrl || '' : group.meetingUrl || '', notes: initial?.notes || '', isCancelled: !!initial?.isCancelled,
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    setBusy(true); setErr('');
    const body = { title: f.title.trim(), startsAt: fromLocalInput(f.startsAt), duration: Number(f.duration) || 90, meetingUrl: f.meetingUrl.trim() || null, notes: f.notes, isCancelled: f.isCancelled };
    try { initial ? await api.patch(`/groups/${gid}/lessons/${initial.id}`, body) : await api.post(`/groups/${gid}/lessons`, body); onSaved(); onClose(); }
    catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <Modal title={initial ? t('Edit lesson') : t('New lesson')} onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <Field label={t('Topic')}><input className="input" autoFocus maxLength={120} value={f.title} onChange={set('title')} placeholder={t('e.g. Linear equations')} /></Field>
        <div className="grid g2" style={{ gap: 12 }}>
          <Field label={t('Starts')}><input className="input" type="datetime-local" value={f.startsAt} onChange={set('startsAt')} /></Field>
          <Field label={t('Duration (min)')}><input className="input" type="number" min="15" max="480" step="5" value={f.duration} onChange={set('duration')} /></Field>
        </div>
        <Field label={t('Lesson link (Zoom, Meet…)')}><input className="input" type="url" value={f.meetingUrl} onChange={set('meetingUrl')} placeholder="https://" /></Field>
        <Field label={t('Notes for students')} hint={t('Plan, materials or a summary — shown to the group.')}><textarea className="input" rows={4} value={f.notes} onChange={set('notes')} /></Field>
        {initial && <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={f.isCancelled} onChange={(e) => setF({ ...f, isCancelled: e.target.checked })} style={{ accentColor: 'var(--accent)' }} />{t('This lesson is cancelled')}</label>}
        <Err>{err}</Err>
        <div className="modal-actions" style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost" onClick={onClose}>{t('Cancel')}</button>
          <button className="btn btn-primary" disabled={busy || !f.startsAt} onClick={save}>{t('Save')}</button>
        </div>
      </div>
    </Modal>
  );
}

export function LessonRow({ l, children }) {
  const t = useT();
  const past = l.startsAt + l.duration * 60000 < Date.now();
  return (
    <div className={`lesson-row ${past ? 'past' : ''} ${l.isCancelled ? 'cancelled' : ''}`}>
      <div className="lesson-date"><b>{relDay(t, l.startsAt)}</b><span>{fmtTime(t, l.startsAt)}–{fmtTime(t, l.startsAt + l.duration * 60000)}</span></div>
      <div className="grow">
        <div className="ttl">{l.title || t('Lesson')} {l.isCancelled && <span className="chip hard">{t('Cancelled')}</span>}</div>
        {l.notes && <div className="muted pre-clamp">{l.notes}</div>}
      </div>
      {children}
    </div>
  );
}

export default function LessonsTab({ gid, group, reload }) {
  const t = useT();
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const [sheet, setSheet] = useState(null);
  const now = Date.now();
  const n = group.members.length;
  const upcoming = group.lessons.filter((l) => l.startsAt + l.duration * 60000 >= now);
  const past = group.lessons.filter((l) => l.startsAt + l.duration * 60000 < now).reverse();
  const generate = async () => {
    setBusy(true); setErr('');
    try { const r = await api.post(`/groups/${gid}/lessons/generate`, { weeks: 4 }); if (!r.created) setErr(t('Nothing to add: the next 4 weeks are already planned.')); reload(); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const remove = async (l) => { if (!await confirmDialog(t('Delete this lesson?'))) return; try { await api.del(`/groups/${gid}/lessons/${l.id}`); reload(); } catch (e) { setErr(e.message); } };
  const cancel = async (l) => { try { await api.patch(`/groups/${gid}/lessons/${l.id}`, { isCancelled: !l.isCancelled }); reload(); } catch (e) { setErr(e.message); } };
  const row = (l) => (
    <LessonRow key={l.id} l={l}>
      {!l.isCancelled && l.startsAt <= now + 15 * 60000 && n > 0 && (
        l.attendance?.marked
          ? <button className="btn btn-ghost btn-sm" onClick={() => setSheet(l)} title={t('Attendance')}><Icon.users />{l.attendance.present + l.attendance.late}/{n}{l.attendance.absent ? <span style={{ color: 'var(--bad)', fontWeight: 700 }}>&nbsp;· {t('{n} absent', { n: l.attendance.absent })}</span> : ''}</button>
          : <button className="btn btn-outline btn-sm" onClick={() => setSheet(l)}><Icon.check />{t('Take attendance')}</button>
      )}
      {l.meetingUrl && !l.isCancelled && <a className="btn btn-outline btn-sm" href={l.meetingUrl} target="_blank" rel="noopener noreferrer">{t('Open link')}</a>}
      <button className="btn btn-ghost btn-sm" onClick={() => setEdit(l)}>{t('Edit')}</button>
      <button className="btn btn-ghost btn-sm" onClick={() => cancel(l)}>{l.isCancelled ? t('Restore') : t('Cancel lesson')}</button>
      <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} onClick={() => remove(l)}>{t('Delete')}</button>
    </LessonRow>
  );
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
        <div className="muted">{t('Lessons appear in the students’ schedule and on their home screen.')}</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-ghost" disabled={busy || !group.schedule.length} title={group.schedule.length ? '' : t('Add days and times to the weekly schedule first')} onClick={generate}>{t('Plan next 4 weeks')}</button>
          <button className="btn btn-primary" onClick={() => setEdit('new')}>+ {t('New lesson')}</button>
        </div>
      </div>
      <Err>{err}</Err>
      {!group.lessons.length && <Empty title={t('No lessons yet')} text={t('Set a weekly schedule in Settings and plan lessons automatically, or add one by hand.')} />}
      {upcoming.length > 0 && <div className="card">{upcoming.map(row)}</div>}
      {past.length > 0 && (
        <>
          <button className="btn btn-ghost btn-sm" style={{ margin: '16px 0 10px' }} onClick={() => setShowPast(!showPast)}>{showPast ? t('Hide past lessons') : t('Past lessons ({n})', { n: past.length })}</button>
          {showPast && <div className="card">{past.map(row)}</div>}
        </>
      )}
      {sheet && <AttendanceSheet gid={gid} lesson={sheet} onClose={() => setSheet(null)} onSaved={reload} />}
      {edit && <LessonEditor gid={gid} group={group} initial={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={reload} />}
    </div>
  );
}
