import { useEffect, useRef, useState } from 'react';
import { api } from '../../api';
import { useT } from '../../i18n';
import { Icon } from '../../components/Icons';
import Avatar from '../../components/Avatar';
import { Empty, Err, Field, FileChip, LinkList, Loading, Modal, fmtWhen, fromLocalInput, toLocalInput, useAsync } from './shared';

// ---------- create / edit homework ----------
export function AssignmentEditor({ gid, initial, lessons, onClose, onSaved }) {
  const t = useT();
  const [f, setF] = useState({
    title: initial?.title || '', body: initial?.body || '', links: initial?.links?.map((l) => ({ ...l })) || [],
    dueAt: toLocalInput(initial?.dueAt), lessonId: initial?.lessonId || '',
  });
  const [files, setFiles] = useState(initial?.files || []);
  const [queued, setQueued] = useState([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setLink = (i, patch) => setF({ ...f, links: f.links.map((l, j) => (j === i ? { ...l, ...patch } : l)) });

  const save = async () => {
    setBusy(true); setErr('');
    const body = {
      title: f.title.trim(), body: f.body, dueAt: fromLocalInput(f.dueAt), lessonId: f.lessonId ? Number(f.lessonId) : null,
      links: f.links.filter((l) => l.url.trim()).map((l) => ({ title: l.title.trim(), url: l.url.trim() })),
    };
    try {
      const a = initial ? await api.patch(`/groups/${gid}/assignments/${initial.id}`, body) : await api.post(`/groups/${gid}/assignments`, body);
      for (const file of queued) { const fd = new FormData(); fd.append('file', file); await api.upload(`/groups/${gid}/assignments/${a.id}/files`, fd); }
      onSaved(); onClose();
    } catch (e) { setErr(e.message); setBusy(false); }
  };
  const removeFile = async (file) => {
    try { await api.del(`/groups/${gid}/assignments/${initial.id}/files/${file.id}`); setFiles(files.filter((x) => x.id !== file.id)); onSaved(); } catch (e) { setErr(e.message); }
  };
  const pick = (e) => {
    const picked = [...e.target.files]; e.target.value = '';
    const big = picked.find((x) => x.size > 20 * 1024 * 1024);
    if (big) { setErr(t('File is too large (max 20 MB)') + `: ${big.name}`); return; }
    setErr(''); setQueued([...queued, ...picked].slice(0, 10));
  };

  return (
    <Modal title={initial ? t('Edit homework') : t('New homework')} onClose={onClose} wide>
      <div style={{ display: 'grid', gap: 14 }}>
        <Field label={t('Title')}><input className="input" autoFocus maxLength={160} value={f.title} onChange={set('title')} placeholder={t('e.g. Lesson 5 · Linear equations')} /></Field>
        <Field label={t('Instructions')}><textarea className="input" rows={5} value={f.body} onChange={set('body')} placeholder={t('What should students do? Problem numbers, notes, tips…')} /></Field>
        <div className="grid g2" style={{ gap: 12 }}>
          <Field label={t('Due')}><input className="input" type="datetime-local" value={f.dueAt} onChange={set('dueAt')} /></Field>
          <Field label={t('Lesson')}>
            <select className="select" value={f.lessonId} onChange={set('lessonId')}>
              <option value="">{t('Not tied to a lesson')}</option>
              {lessons.map((l) => <option key={l.id} value={l.id}>{fmtWhen(t, l.startsAt)}{l.title ? ` · ${l.title}` : ''}</option>)}
            </select>
          </Field>
        </div>
        <Field label={t('Links')}>
          <div style={{ display: 'grid', gap: 8 }}>
            {f.links.map((l, i) => (
              <div className="link-row" key={i}>
                <input className="input" value={l.title} maxLength={120} onChange={(e) => setLink(i, { title: e.target.value })} placeholder={t('Title (optional)')} />
                <input className="input" type="url" value={l.url} onChange={(e) => setLink(i, { url: e.target.value })} placeholder="https://" />
                <button type="button" className="icon-btn" onClick={() => setF({ ...f, links: f.links.filter((_, j) => j !== i) })} aria-label={t('Remove')}><Icon.close width="16" height="16" /></button>
              </div>
            ))}
            <div><button type="button" className="btn btn-ghost btn-sm" disabled={f.links.length >= 20} onClick={() => setF({ ...f, links: [...f.links, { title: '', url: '' }] })}>+ {t('Add link')}</button></div>
          </div>
        </Field>
        <Field label={t('Files')} hint={t('PDF, images, documents — up to 20 MB each.')}>
          <div className="link-list">
            {files.map((x) => <FileChip key={x.id} f={x} onRemove={() => removeFile(x)} />)}
            {queued.map((x, i) => <span className="file-chip" key={i}><button type="button"><Icon.practice width="15" height="15" /><span className="file-name">{x.name}</span></button><button type="button" className="file-x" onClick={() => setQueued(queued.filter((_, j) => j !== i))} aria-label={t('Remove')}><Icon.close width="13" height="13" /></button></span>)}
            <button type="button" className="btn btn-ghost btn-sm" disabled={files.length + queued.length >= 10} onClick={() => input.current.click()}>+ {t('Attach files')}</button>
            <input ref={input} type="file" multiple hidden onChange={pick} />
          </div>
        </Field>
        <Err>{err}</Err>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost" onClick={onClose}>{t('Cancel')}</button>
          <button className="btn btn-gold" disabled={busy || !f.title.trim()} onClick={save}>{busy ? t('Saving…') : initial ? t('Save') : t('Assign to group')}</button>
        </div>
      </div>
    </Modal>
  );
}

// ---------- who did it, feedback ----------
function StudentRow({ gid, aid, row, onChanged }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [fb, setFb] = useState(row.feedback || '');
  const [grade, setGrade] = useState(row.grade || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    setBusy(true); setErr('');
    try { await api.put(`/groups/${gid}/assignments/${aid}/progress/${row.id}`, { feedback: fb, grade }); onChanged(); setOpen(false); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const state = row.done ? (row.feedback || row.grade ? 'reviewed' : 'to-review') : 'todo';
  return (
    <div className="sub-row">
      <div className="row" style={{ cursor: 'pointer' }} onClick={() => setOpen(!open)}>
        <Avatar user={row} size={32} />
        <div className="grow"><div className="ttl">{row.name}</div>{row.done && <div className="muted">{t('Done')} · {fmtWhen(t, row.doneAt)}</div>}</div>
        {row.grade && <span className="chip gold">{row.grade}</span>}
        <span className={`chip ${state === 'todo' ? '' : state === 'reviewed' ? 'easy' : 'medium'}`}>{t(state === 'todo' ? 'Not done' : state === 'reviewed' ? 'Reviewed' : 'Needs review')}</span>
      </div>
      {open && (
        <div style={{ padding: '4px 4px 14px 46px', display: 'grid', gap: 10 }}>
          {row.comment ? <div className="bubble"><small>{t('Student note')}</small>{row.comment}</div> : <div className="muted">{row.done ? t('No note from the student.') : t('Has not marked this as done yet.')}</div>}
          <div className="link-row" style={{ gridTemplateColumns: '1fr 110px' }}>
            <input className="input" value={fb} maxLength={4000} onChange={(e) => setFb(e.target.value)} placeholder={t('Feedback for the student')} />
            <input className="input" value={grade} maxLength={16} onChange={(e) => setGrade(e.target.value)} placeholder={t('Grade')} />
          </div>
          <Err>{err}</Err>
          <div><button className="btn btn-gold btn-sm" disabled={busy} onClick={save}>{t('Save feedback')}</button></div>
        </div>
      )}
    </div>
  );
}

export function SubmissionsModal({ gid, a, onClose, onChanged }) {
  const t = useT();
  const { data, error, loading, reload } = useAsync(() => api.get(`/groups/${gid}/assignments/${a.id}/progress`), [gid, a.id]);
  return (
    <Modal title={a.title} onClose={onClose} wide>
      {loading && !data ? <Loading /> : <Err>{error}</Err>}
      {data && (data.length ? data.map((r) => <StudentRow key={r.id} gid={gid} aid={a.id} row={r} onChanged={() => { reload(); onChanged(); }} />) : <div className="muted">{t('No students in this group yet.')}</div>)}
      <div style={{ textAlign: 'right', marginTop: 14 }}><button className="btn btn-ghost" onClick={onClose}>{t('Close')}</button></div>
    </Modal>
  );
}

// ---------- the tab ----------
export default function HomeworkTab({ gid, group, reload }) {
  const t = useT();
  const [edit, setEdit] = useState(null); // assignment | 'new'
  const [view, setView] = useState(null);
  const [err, setErr] = useState('');
  const lessons = group.lessons;
  const remove = async (a) => {
    if (!window.confirm(t('Delete “{name}”? Students will lose access to it.', { name: a.title }))) return;
    try { await api.del(`/groups/${gid}/assignments/${a.id}`); reload(); } catch (e) { setErr(e.message); }
  };
  useEffect(() => { if (view) setView(group.assignments.find((x) => x.id === view.id) || null); }, [group]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 10, flexWrap: 'wrap' }}>
        <div className="muted">{t('Homework is visible to everyone in the group as soon as you assign it.')}</div>
        <button className="btn btn-gold" onClick={() => setEdit('new')}>+ {t('New homework')}</button>
      </div>
      <Err>{err}</Err>
      {!group.assignments.length && <Empty title={t('No homework yet')} text={t('Add text, links and files for your students.')} action={<button className="btn btn-gold" onClick={() => setEdit('new')}>{t('Create homework')}</button>} />}
      <div className="stack">
        {group.assignments.map((a) => {
          const overdue = a.dueAt && a.dueAt < Date.now();
          return (
            <div className="card hw-card" key={a.id}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <h3 style={{ fontSize: 17 }}>{a.title}</h3>
                  <div className="muted">{t('Posted')} {fmtWhen(t, a.createdAt)}{a.dueAt ? ` · ${t('Due')} ${fmtWhen(t, a.dueAt)}` : ''}</div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  {a.toReview > 0 && <span className="chip medium">{t('{n} to review', { n: a.toReview })}</span>}
                  <span className={`chip ${a.total && a.doneCount === a.total ? 'easy' : ''}`}>{a.doneCount}/{a.total} {t('done')}</span>
                  {overdue && a.doneCount < a.total && <span className="chip hard">{t('Overdue')}</span>}
                </div>
              </div>
              {a.body && <p className="pre">{a.body}</p>}
              <LinkList links={a.links} />
              {a.files.length > 0 && <div className="link-list">{a.files.map((x) => <FileChip key={x.id} f={x} />)}</div>}
              <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                <button className="btn btn-outline btn-sm" onClick={() => setView(a)}>{t('Students & feedback')}</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setEdit(a)}>{t('Edit')}</button>
                <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} onClick={() => remove(a)}>{t('Delete')}</button>
              </div>
            </div>
          );
        })}
      </div>
      {edit && <AssignmentEditor gid={gid} initial={edit === 'new' ? null : edit} lessons={lessons} onClose={() => setEdit(null)} onSaved={reload} />}
      {view && <SubmissionsModal gid={gid} a={view} onClose={() => setView(null)} onChanged={reload} />}
    </div>
  );
}
