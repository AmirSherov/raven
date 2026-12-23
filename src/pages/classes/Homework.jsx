import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../api';
import { useT } from '../../i18n';
import { Icon } from '../../components/Icons';
import Avatar from '../../components/Avatar';
import { Empty, Err, Field, FileChip, LinkList, Modal, fmtWhen, fromLocalInput, toLocalInput } from './shared';
import QuestionPicker from './QuestionPicker';
import HomeworkReport from './HomeworkReport';
import { PctBar, band } from './AttemptView';
import { DOMAINS, skillIndex } from '../../data/taxonomy';
import { confirmDialog } from '../../components/Modal';

export const practiceLabel = (t, p) => {
  if (!p) return '';
  if (p.kind === 'full') return `${t('Full-length practice test')} · ${p.count} ${t.n(p.count, 'question')} · ${p.minutes} ${t.n(p.minutes, 'min')}`;
  if (p.kind === 'half') return `${t('Half practice test')} · ${p.count} ${t.n(p.count, 'question')} · ${p.minutes} ${t.n(p.minutes, 'min')}`;
  if (p.picked) return `${t('Hand-picked questions')} · ${p.count} ${t.n(p.count, 'question')}${p.minutes ? ` · ${p.minutes} ${t.n(p.minutes, 'min')}` : ''}`;
  const what = p.skills?.length ? p.skills.map((k) => t(skillIndex[k]?.name || k)).join(', ') : p.skill ? t(skillIndex[p.skill]?.name || p.skill) : p.domain ? t(DOMAINS.find((d) => d.id === p.domain)?.name || p.domain) : p.section === 'rw' ? t('Reading & Writing') : p.section === 'math' ? t('Math') : t('Mixed');
  return `${what} · ${p.count} ${t.n(p.count, 'question')}${p.minutes ? ` · ${p.minutes} ${t.n(p.minutes, 'min')}` : ''}`;
};

// Picks an in-app question set: the server samples questions matching the filters.
function PracticePicker({ value, onChange }) {
  const t = useT();
  const v = value;
  const set = (patch) => onChange({ ...v, ...patch });
  const domains = DOMAINS.filter((d) => v.section === 'all' || d.section === v.section);
  const skills = v.domain ? (DOMAINS.find((d) => d.id === v.domain)?.skills || []) : domains.flatMap((d) => d.skills);
  const several = v.skills?.length > 0;
  return (
    <div style={{ display: 'grid', gap: 12, padding: 14, borderRadius: 14, background: 'var(--fill-4)' }}>
      {several && <Field label={t('Topics in equal parts')}>
        <div className="ex-topics">
          {v.skills.map((k) => <button type="button" className="chip" key={k} aria-label={`${t('Remove')}: ${t(skillIndex[k]?.name || k)}`} onClick={() => set({ skills: v.skills.filter((x) => x !== k) })}>{t(skillIndex[k]?.name || k)} <Icon.close width="12" height="12" /></button>)}
        </div>
      </Field>}
      <div className="grid g2" style={{ gap: 12 }}>
        {!several && <Field label={t('Section')}>
          <select className="select" value={v.section} onChange={(e) => set({ section: e.target.value, domain: '', skill: '' })}>
            <option value="all">{t('Both sections')}</option><option value="rw">{t('Reading & Writing')}</option><option value="math">{t('Math')}</option>
          </select>
        </Field>}
        <Field label={t('Difficulty')}>
          <select className="select" value={v.difficulty} onChange={(e) => set({ difficulty: e.target.value })}>
            <option value="all">{t('Mixed')}</option><option value="easy">{t('Easy')}</option><option value="medium">{t('Medium')}</option><option value="hard">{t('Hard')}</option>
          </select>
        </Field>
        {!several && <><Field label={t('Domain')}>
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
        </Field></>}
        <Field label={t('Number of questions')}>
          <input className="input" type="number" min="1" max="100" value={v.count} onChange={(e) => set({ count: Math.max(1, Math.min(100, Number(e.target.value) || 1)) })} />
        </Field>
        <MinutesField value={v.minutes} onChange={(minutes) => set({ minutes })} />
      </div>
    </div>
  );
}


function MinutesField({ value, onChange }) {
  const t = useT();
  return (
    <Field label={t('Time limit, min')} hint={t('Leave empty for untimed.')}>
      <input className="input" type="number" min="1" max="240" value={value || ''} onChange={(e) => onChange(e.target.value ? Math.max(1, Math.min(240, Number(e.target.value))) : null)} />
    </Field>
  );
}

const specOf = (p) => ({ section: p.section && p.section !== 'full' ? p.section : 'all', domain: p.domain || '', skill: p.skill || '', skills: p.skills || [], difficulty: p.difficulty || 'all', count: p.count || 10, minutes: p.minutes || null });
const modeOf = (p) => (!p ? 'off' : p.kind === 'full' || p.kind === 'half' ? 'test' : p.picked ? 'pick' : 'topic');

// ---------- create / edit homework ----------
export function AssignmentEditor({ gid, initial, lessons, members, onClose, onSaved }) {
  const t = useT();
  const base = initial?.practice || initial?.presetPractice || null;
  const [f, setF] = useState({
    title: initial?.title || '', body: initial?.body || '', links: initial?.links?.map((l) => ({ ...l })) || [],
    dueAt: toLocalInput(initial?.dueAt), lessonId: initial?.lessonId || '',
  });
  const [files, setFiles] = useState(initial?.files || []);
  const [mode, setMode] = useState(modeOf(base));
  const [topic, setTopic] = useState(specOf(base || {}));
  const [picked, setPicked] = useState(base?.picked ? [...base.qids] : []);
  const [pickMinutes, setPickMinutes] = useState(base?.picked ? base.minutes || null : null);
  const [testKind, setTestKind] = useState(base?.kind === 'half' ? 'half' : 'full');
  // An existing set is kept as is (students may already be working on it) until the teacher changes it.
  const [locked, setLocked] = useState(!!initial?.practice);
  const [assignTo, setAssignTo] = useState(initial?.assigneeIds?.length ? 'some' : 'all');
  const [chosen, setChosen] = useState(new Set(initial?.assigneeIds || []));
  const [maxAttempts, setMaxAttempts] = useState(initial?.maxAttempts || '');
  const [showAnswers, setShowAnswers] = useState(initial?.showAnswers || 'submit');
  const [queued, setQueued] = useState([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setLink = (i, patch) => setF({ ...f, links: f.links.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  const isEdit = !!initial?.id;

  const practiceBody = () => {
    if (mode === 'topic') return { kind: 'set', ...topic, domain: topic.domain || null, skill: topic.skill || null };
    if (mode === 'pick') return { kind: 'set', qids: picked, count: picked.length, minutes: pickMinutes };
    if (mode === 'test') return { kind: testKind };
    return null;
  };
  const invalid = !f.title.trim() || (mode === 'pick' && !locked && !picked.length) || (assignTo === 'some' && !chosen.size) || (showAnswers === 'due' && !f.dueAt && mode !== 'off');

  const save = async () => {
    setBusy(true); setErr('');
    const body = {
      title: f.title.trim(), body: f.body, dueAt: fromLocalInput(f.dueAt), lessonId: f.lessonId ? Number(f.lessonId) : null,
      links: f.links.filter((l) => l.url.trim()).map((l) => ({ title: l.title.trim(), url: l.url.trim() })),
      assigneeIds: assignTo === 'some' ? [...chosen] : null, maxAttempts: mode !== 'off' && maxAttempts ? Number(maxAttempts) : null, showAnswers,
    };
    if (mode === 'off') { if (initial?.practice) body.practice = null; }
    else if (!locked) body.practice = practiceBody();
    try {
      const a = isEdit ? await api.patch(`/groups/${gid}/assignments/${initial.id}`, body) : await api.post(`/groups/${gid}/assignments`, body);
      for (const file of queued) { const fd = new FormData(); fd.append('file', file); await api.upload(`/groups/${gid}/assignments/${a.id}/files`, fd); }
      onSaved(); onClose();
    } catch (e) { setErr(e.message); setBusy(false); }
  };
  const removeFile = async (file) => {
    try { await api.del(`/groups/${gid}/assignments/${initial.id}/files/${file.id}`); setFiles(files.filter((x) => x.id !== file.id)); onSaved(); } catch (e) { setErr(e.message); }
  };
  const pick = (e) => {
    const list = [...e.target.files]; e.target.value = '';
    const big = list.find((x) => x.size > 20 * 1024 * 1024);
    if (big) { setErr(t('File is too large (max 20 MB)') + `: ${big.name}`); return; }
    setErr(''); setQueued([...queued, ...list].slice(0, 10));
  };
  const toggleStudent = (id) => { const n = new Set(chosen); n.has(id) ? n.delete(id) : n.add(id); setChosen(n); };

  return (
    <Modal title={isEdit ? t('Edit homework') : t('New homework')} onClose={onClose} wide>
      <div style={{ display: 'grid', gap: 16 }}>
        <Field label={t('Title')}><input className="input" autoFocus maxLength={160} value={f.title} onChange={set('title')} placeholder={t('e.g. Lesson 5 · Linear equations')} /></Field>

        <Field label={t('Questions from Raven')}>
          <div className="seg">
            {[['off', t('None')], ['topic', t('By topic')], ['pick', t('Choose questions')], ['test', t('Practice test')]].map(([v, l]) => (
              <button type="button" key={v} className={mode === v ? 'on' : ''} onClick={() => { setMode(v); setLocked(!!initial?.practice && v === modeOf(initial.practice)); }}>{l}</button>
            ))}
          </div>
          {mode !== 'off' && locked && (
            <div className="practice-box" style={{ marginTop: 4 }}>
              <span className="plan-icon"><Icon.bolt /></span>
              <div className="grow"><b>{practiceLabel(t, initial.practice)}</b><div className="muted">{t('Students already see this exact set.')}</div></div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLocked(false)}>{mode === 'pick' ? t('Change questions') : t('Pick new questions')}</button>
            </div>
          )}
          {mode === 'topic' && !locked && <><PracticePicker value={topic} onChange={setTopic} /><div className="muted">{t('Raven picks random questions that match. Every student gets the same set.')}</div></>}
          {mode === 'pick' && !locked && (
            <div style={{ display: 'grid', gap: 10 }}>
              <QuestionPicker value={picked} onChange={setPicked} />
              <div style={{ maxWidth: 260 }}><MinutesField value={pickMinutes} onChange={setPickMinutes} /></div>
            </div>
          )}
          {mode === 'test' && !locked && (
            <div className="test-kinds">
              {[['full', t('Full-length practice test'), t('Reading & Writing 54 + Math 44 · 2 h 14 min, timed modules like Bluebook')], ['half', t('Half practice test'), t('One module each · 27 + 22 questions · 67 min')]].map(([k, title, desc]) => (
                <button type="button" key={k} className={`test-kind ${testKind === k ? 'on' : ''}`} onClick={() => setTestKind(k)}>
                  <b>{title}</b><span className="muted">{desc}</span>
                </button>
              ))}
            </div>
          )}
        </Field>

        {mode !== 'off' && (
          <div className="grid g2" style={{ gap: 12 }}>
            <Field label={t('Attempts allowed')} hint={t('The best attempt counts. You can grant an extra try to one student later.')}>
              <select className="select" value={maxAttempts} onChange={(e) => setMaxAttempts(e.target.value)}>
                <option value="">{t('Unlimited')}</option>{[1, 2, 3, 5].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </Field>
            <Field label={t('Show correct answers to students')} hint={showAnswers === 'due' && !f.dueAt ? <span className="warn-text">{t('Set a due date for this option.')}</span> : null}>
              <select className="select" value={showAnswers} onChange={(e) => setShowAnswers(e.target.value)}>
                <option value="submit">{t('Right after they submit')}</option><option value="due">{t('After the due date')}</option><option value="never">{t('Never (only you see them)')}</option>
              </select>
            </Field>
          </div>
        )}

        <Field label={t('Who gets it')}>
          <div className="seg">
            <button type="button" className={assignTo === 'all' ? 'on' : ''} onClick={() => setAssignTo('all')}>{t('Whole group')} · {members.length}</button>
            <button type="button" className={assignTo === 'some' ? 'on' : ''} onClick={() => setAssignTo('some')}>{t('Selected students')}{assignTo === 'some' ? ` · ${chosen.size}` : ''}</button>
          </div>
          {assignTo === 'some' && (
            <div className="who-list">
              {!members.length && <div className="muted">{t('No students in this group yet.')}</div>}
              {members.map((m) => (
                <label key={m.id} className={`who ${chosen.has(m.id) ? 'on' : ''}`}>
                  <input type="checkbox" checked={chosen.has(m.id)} onChange={() => toggleStudent(m.id)} />
                  <Avatar user={m} size={24} /><span>{m.name}</span>
                </label>
              ))}
            </div>
          )}
          {assignTo === 'some' && <div className="muted">{t('Only the selected students see this homework. Students who join later do not get it.')}</div>}
        </Field>

        <div className="grid g2" style={{ gap: 12 }}>
          <Field label={t('Due')}><input className="input" type="datetime-local" value={f.dueAt} onChange={set('dueAt')} /></Field>
          <Field label={t('Lesson')}>
            <select className="select" value={f.lessonId} onChange={set('lessonId')}>
              <option value="">{t('Not tied to a lesson')}</option>
              {lessons.map((l) => <option key={l.id} value={l.id}>{fmtWhen(t, l.startsAt)}{l.title ? ` · ${l.title}` : ''}</option>)}
            </select>
          </Field>
        </div>
        <Field label={t('Instructions')}><textarea className="input" rows={4} value={f.body} onChange={set('body')} placeholder={t('What should students do? Problem numbers, notes, tips…')} /></Field>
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
        <div className="modal-actions" style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', alignItems: 'center' }}>
          {mode === 'pick' && !locked && <span className="muted" style={{ marginRight: 'auto' }}>{t('Questions selected: {n}', { n: picked.length })}</span>}
          <button className="btn btn-ghost" onClick={onClose}>{t('Cancel')}</button>
          <button className="btn btn-primary" disabled={busy || invalid} onClick={save}>
            {busy ? t('Saving…') : isEdit ? t('Save') : assignTo === 'some' ? t('Assign to {n} students', { n: chosen.size }) : t('Assign to group')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ---------- the tab ----------
const FILTERS = [['all', 'All'], ['open', 'Active'], ['review', 'To review'], ['past', 'Past due']];

export default function HomeworkTab({ gid, group, reload, preset, clearPreset, onAssignSkill }) {
  const t = useT();
  const [edit, setEdit] = useState(null); // assignment | 'new' | { presetPractice, title, assigneeIds }
  useEffect(() => { if (preset) { setEdit(preset); clearPreset?.(); } }, [preset]); // eslint-disable-line react-hooks/exhaustive-deps
  const [view, setView] = useState(null);
  const [filter, setFilter] = useState('all');
  const [err, setErr] = useState('');
  const names = useMemo(() => Object.fromEntries(group.members.map((m) => [m.id, m.name])), [group.members]);
  const remove = async (a) => {
    if (!await confirmDialog(t('Delete “{name}”? Students will lose access to it.', { name: a.title }))) return;
    try { await api.del(`/groups/${gid}/assignments/${a.id}`); reload(); } catch (e) { setErr(e.message); }
  };
  const duplicate = (a) => setEdit({
    title: `${a.title} (${t('copy')})`, body: a.body, links: a.links, dueAt: null, assigneeIds: a.assigneeIds, maxAttempts: a.maxAttempts, showAnswers: a.showAnswers,
    presetPractice: a.practice || null,
  });
  useEffect(() => { if (view) setView(group.assignments.find((x) => x.id === view.id) || null); }, [group]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = Date.now();
  const list = group.assignments.filter((a) => {
    if (filter === 'open') return (!a.dueAt || a.dueAt >= now) && a.doneCount < a.total;
    if (filter === 'review') return a.toReview > 0;
    if (filter === 'past') return a.dueAt && a.dueAt < now;
    return true;
  });
  const reviewTotal = group.assignments.reduce((n, a) => n + (a.toReview || 0), 0);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 10, flexWrap: 'wrap' }}>
        <div className="seg">
          {FILTERS.map(([v, l]) => <button key={v} className={filter === v ? 'on' : ''} onClick={() => setFilter(v)}>{t(l)}{v === 'review' && reviewTotal ? ` · ${reviewTotal}` : ''}</button>)}
        </div>
        <button className="btn btn-primary" onClick={() => setEdit('new')}>+ {t('New homework')}</button>
      </div>
      <Err>{err}</Err>
      {!group.assignments.length && <Empty title={t('No homework yet')} text={t('Assign questions from the bank, a full practice test, or text, links and files.')} action={<button className="btn btn-primary" onClick={() => setEdit('new')}>{t('Create homework')}</button>} />}
      {group.assignments.length > 0 && !list.length && <div className="card muted">{t('Nothing here.')}</div>}
      <div className="stack">
        {list.map((a) => {
          const overdue = a.dueAt && a.dueAt < now;
          const who = a.assigneeIds?.length ? a.assigneeIds.map((id) => names[id]).filter(Boolean) : null;
          return (
            <div className="card hw-card" key={a.id}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <h3 style={{ fontSize: 17 }}>{a.title}</h3>
                  <div className="muted">{t('Posted')} {fmtWhen(t, a.createdAt)}{a.dueAt ? ` · ${t('Due')} ${fmtWhen(t, a.dueAt)}` : ''}</div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  {who ? <span className="chip accent" title={who.join(', ')}><Icon.users />{who.length <= 2 ? who.join(', ') : t('{n} students', { n: who.length })}</span> : null}
                  {a.toReview > 0 && <span className="chip medium">{t('{n} to review', { n: a.toReview })}</span>}
                  {overdue && a.doneCount < a.total && <span className="chip hard">{t('Overdue')}</span>}
                </div>
              </div>
              {a.body && <p className="pre">{a.body}</p>}
              {a.practice && (
                <div className="practice-box">
                  <span className="plan-icon"><Icon.bolt /></span>
                  <div className="grow"><b>{practiceLabel(t, a.practice)}</b>
                    <div className="muted">{[a.maxAttempts ? t('{n} attempts', { n: a.maxAttempts }) : t('Unlimited attempts'), t(a.showAnswers === 'due' ? 'Answers after due date' : a.showAnswers === 'never' ? 'Answers hidden from students' : 'Answers after submitting')].join(' · ')}</div>
                  </div>
                </div>
              )}
              <LinkList links={a.links} />
              {a.files.length > 0 && <div className="link-list">{a.files.map((x) => <FileChip key={x.id} f={x} />)}</div>}
              <div className="hw-stats">
                <div className="hw-stat grow">
                  <small>{t('Done')}</small>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div className="progress" style={{ flex: 1, maxWidth: 220 }}><span style={{ width: `${a.total ? (100 * a.doneCount) / a.total : 0}%` }} /></div>
                    <b className="tnum">{a.doneCount}/{a.total}</b>
                    {a.late > 0 && <span className="muted">{t('{n} late', { n: a.late })}</span>}
                  </div>
                </div>
                {a.practice && <div className="hw-stat">
                  <small>{t('Average score')}</small>
                  {a.avgPct != null ? <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><PctBar value={a.avgPct} width={80} /><b className={`tnum ${band(a.avgPct)}-text`}>{a.avgPct}%</b></div> : <span className="muted">{t('No results yet')}</span>}
                </div>}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                <button className="btn btn-primary btn-sm" onClick={() => setView(a)}><Icon.analytics />{t('Results & feedback')}</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setEdit(a)}>{t('Edit')}</button>
                <button className="btn btn-ghost btn-sm" onClick={() => duplicate(a)}>{t('Duplicate')}</button>
                <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} onClick={() => remove(a)}>{t('Delete')}</button>
              </div>
            </div>
          );
        })}
      </div>
      {edit && <AssignmentEditor gid={gid} initial={edit === 'new' ? null : edit} lessons={group.lessons} members={group.members} onClose={() => setEdit(null)} onSaved={reload} />}
      {view && <HomeworkReport gid={gid} a={view} onClose={() => setView(null)} onChanged={reload} onAssignSkill={onAssignSkill ? (skill) => { setView(null); onAssignSkill(skill); } : null} onEdit={() => { const a = view; setView(null); setEdit(a); }} />}
    </div>
  );
}
