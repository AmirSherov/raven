import { useEffect, useRef, useState } from 'react';
import { api } from '../../api';
import { useT } from '../../i18n';
import { Icon } from '../../components/Icons';
import Avatar from '../../components/Avatar';
import { Empty, Err, Field, FileChip, LinkList, Loading, Modal, fmtWhen, fromLocalInput, toLocalInput, useAsync } from './shared';
import { DOMAINS, skillIndex } from '../../data/taxonomy';
import { confirmDialog } from '../../components/Modal';

const pct = (sc) => (sc && sc.count ? Math.round((100 * (sc.correct || 0)) / sc.count) : null);
export const practiceLabel = (t, p) => {
  if (!p) return '';
  const what = p.skill ? t(skillIndex[p.skill]?.name || p.skill) : p.domain ? t(DOMAINS.find((d) => d.id === p.domain)?.name || p.domain) : p.section === 'rw' ? t('Reading & Writing') : p.section === 'math' ? t('Math') : t('Mixed');
  return `${what} · ${p.count} ${t.n(p.count, 'question')}${p.minutes ? ` · ${p.minutes} ${t.n(p.minutes, 'min')}` : ''}`;
};

// Picks an in-app question set: the server samples questions matching the filters.
function PracticePicker({ value, onChange }) {
  const t = useT();
  const v = value;
  const set = (patch) => onChange({ ...v, ...patch });
  const domains = DOMAINS.filter((d) => v.section === 'all' || d.section === v.section);
  const skills = v.domain ? (DOMAINS.find((d) => d.id === v.domain)?.skills || []) : domains.flatMap((d) => d.skills);
  return (
    <div style={{ display: 'grid', gap: 12, padding: 14, borderRadius: 14, background: 'var(--fill-4)' }}>
      <div className="grid g2" style={{ gap: 12 }}>
        <Field label={t('Section')}>
          <select className="select" value={v.section} onChange={(e) => set({ section: e.target.value, domain: '', skill: '' })}>
            <option value="all">{t('Both sections')}</option><option value="rw">{t('Reading & Writing')}</option><option value="math">{t('Math')}</option>
          </select>
        </Field>
        <Field label={t('Difficulty')}>
          <select className="select" value={v.difficulty} onChange={(e) => set({ difficulty: e.target.value })}>
            <option value="all">{t('Mixed')}</option><option value="easy">{t('Easy')}</option><option value="medium">{t('Medium')}</option><option value="hard">{t('Hard')}</option>
          </select>
        </Field>
        <Field label={t('Domain')}>
          <select className="select" value={v.domain} onChange={(e) => set({ domain: e.target.value, skill: '' })}>
            <option value="">{t('All domains')}</option>
            {domains.map((d) => <option key={d.id} value={d.id}>{t(d.name)}</option>)}
          </select>
        </Field>
        <Field label={t('Skill')}>
          <select className="select" value={v.skill} onChange={(e) => set({ skill: e.target.value })}>
            <option value="">{t('All skills')}</option>
            {skills.map((k) => <option key={k.id} value={k.id}>{t(k.name)}</option>)}
          </select>
        </Field>
        <Field label={t('Questions')}>
          <input className="input" type="number" min="1" max="100" value={v.count} onChange={(e) => set({ count: Math.max(1, Math.min(100, Number(e.target.value) || 1)) })} />
        </Field>
        <Field label={t('Time limit, min')} hint={t('Leave empty for untimed.')}>
          <input className="input" type="number" min="1" max="240" value={v.minutes || ''} onChange={(e) => set({ minutes: e.target.value ? Math.max(1, Math.min(240, Number(e.target.value))) : null })} />
        </Field>
      </div>
      <div className="muted">{t('Students run this set inside Raven. When they finish, the homework is marked done and you see their score here.')}</div>
    </div>
  );
}

const specOf = (p) => ({ section: p.section || 'all', domain: p.domain || '', skill: p.skill || '', difficulty: p.difficulty || 'all', count: p.count || 10, minutes: p.minutes || null });

// ---------- create / edit homework ----------
export function AssignmentEditor({ gid, initial, lessons, onClose, onSaved }) {
  const t = useT();
  const [f, setF] = useState({
    title: initial?.title || '', body: initial?.body || '', links: initial?.links?.map((l) => ({ ...l })) || [],
    dueAt: toLocalInput(initial?.dueAt), lessonId: initial?.lessonId || '',
  });
  const [files, setFiles] = useState(initial?.files || []);
  const [practiceOn, setPracticeOn] = useState(!!initial?.practice || !!initial?.presetPractice);
  const [practice, setPractice] = useState(specOf(initial?.practice || initial?.presetPractice || {}));
  const [resample, setResample] = useState(!initial?.practice);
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
    if (!practiceOn) { if (initial?.practice) body.practice = null; }
    else if (resample) body.practice = { ...practice, domain: practice.domain || null, skill: practice.skill || null };
    try {
      const a = initial?.id ? await api.patch(`/groups/${gid}/assignments/${initial.id}`, body) : await api.post(`/groups/${gid}/assignments`, body);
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
    <Modal title={initial?.id ? t('Edit homework') : t('New homework')} onClose={onClose} wide>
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
        <Field label={t('Practice set')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button type="button" className="switch" role="switch" aria-checked={practiceOn} onClick={() => setPracticeOn(!practiceOn)} aria-label={t('Attach questions from the bank')} />
            <span>{t('Attach questions from the bank')}</span>
          </div>
          {practiceOn && initial?.practice && !resample && (
            <div className="practice-box" style={{ marginTop: 4 }}>
              <div className="grow"><b>{practiceLabel(t, initial.practice)}</b><div className="muted">{t('Students already see this exact set.')}</div></div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setResample(true)}>{t('Pick new questions')}</button>
            </div>
          )}
          {practiceOn && resample && <PracticePicker value={practice} onChange={setPractice} />}
        </Field>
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
        <div className="modal-actions" style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost" onClick={onClose}>{t('Cancel')}</button>
          <button className="btn btn-primary" disabled={busy || !f.title.trim()} onClick={save}>{busy ? t('Saving…') : initial?.id ? t('Save') : t('Assign to group')}</button>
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
        {row.score && <span className={`chip ${pct(row.score) >= 75 ? 'easy' : pct(row.score) < 50 ? 'hard' : 'medium'}`}>{row.score.correct}/{row.score.count} · {pct(row.score)}%</span>}
        {row.grade && <span className="chip accent">{row.grade}</span>}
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
          <div><button className="btn btn-primary btn-sm" disabled={busy} onClick={save}>{t('Save feedback')}</button></div>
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
export default function HomeworkTab({ gid, group, reload, preset, clearPreset }) {
  const t = useT();
  const [edit, setEdit] = useState(null); // assignment | 'new' | { presetPractice, title }
  useEffect(() => { if (preset) { setEdit(preset); clearPreset?.(); } }, [preset]); // eslint-disable-line react-hooks/exhaustive-deps
  const [view, setView] = useState(null);
  const [err, setErr] = useState('');
  const lessons = group.lessons;
  const remove = async (a) => {
    if (!await confirmDialog(t('Delete “{name}”? Students will lose access to it.', { name: a.title }))) return;
    try { await api.del(`/groups/${gid}/assignments/${a.id}`); reload(); } catch (e) { setErr(e.message); }
  };
  useEffect(() => { if (view) setView(group.assignments.find((x) => x.id === view.id) || null); }, [group]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 10, flexWrap: 'wrap' }}>
        <div className="muted">{t('Homework is visible to everyone in the group as soon as you assign it.')}</div>
        <button className="btn btn-primary" onClick={() => setEdit('new')}>+ {t('New homework')}</button>
      </div>
      <Err>{err}</Err>
      {!group.assignments.length && <Empty title={t('No homework yet')} text={t('Add text, links and files for your students.')} action={<button className="btn btn-primary" onClick={() => setEdit('new')}>{t('Create homework')}</button>} />}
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
              {a.practice && (
                <div className="practice-box">
                  <span className="plan-icon"><Icon.bolt /></span>
                  <div className="grow"><b>{t('Practice set')}</b><div className="muted">{practiceLabel(t, a.practice)}</div></div>
                </div>
              )}
              <LinkList links={a.links} />
              {a.files.length > 0 && <div className="link-list">{a.files.map((x) => <FileChip key={x.id} f={x} />)}</div>}
              <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                <button className="btn btn-primary btn-sm" onClick={() => setView(a)}>{t('Students & feedback')}</button>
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
