import { go, useRoute } from '../router';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useStore } from '../store';
import Avatar from '../components/Avatar';
import { Modal as UiModal, confirmDialog } from '../components/Modal';

// Staff-only console (English only). The server enforces the admin role on every /api/admin route.
const fmtDate = (ms) => (ms ? new Date(ms).toLocaleString() : '—');
const useDebounced = (v, ms = 300) => { const [d, setD] = useState(v); useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]); return d; };

function useList(path, params) {
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const key = JSON.stringify(params);
  const load = useCallback(() => {
    setLoading(true);
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
    return api.get(`${path}?${qs}`).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [path, key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  return { ...data, loading, error, reload: load };
}

function Pager({ page, size, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'flex-end', marginTop: 12 }}>
      <span className="muted">{total} total · page {page} / {pages}</span>
      <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</button>
      <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}

function Modal({ title, onClose, children, wide }) {
  return <UiModal title={title} onClose={onClose} size={wide ? 'lg' : 'md'}>{children}</UiModal>;
}

// ---------------- Overview ----------------
function Overview() {
  const [s, setS] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api.get('/admin/stats').then(setS).catch((e) => setErr(e.message)); }, []);
  const backup = async () => {
    const res = await api.get('/admin/backup', { raw: true });
    if (!res.ok) { setErr('Backup failed'); return; }
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (res.headers.get('content-disposition') || '').match(/filename="?([^";]+)/)?.[1] || 'raven-backup.db';
    a.click(); URL.revokeObjectURL(a.href);
  };
  if (err) return <div className="form-error">{err}</div>;
  if (!s) return <div className="muted">Loading…</div>;
  const max = Math.max(1, ...s.signups.map((d) => d.count));
  const cards = [
    ['Users', s.users.total, `${s.users.newThisWeek} new this week`],
    ['Active this week', s.users.activeThisWeek, `${s.users.active} enabled accounts`],
    ['Questions', s.questions.active, `${s.questions.rw} R&W · ${s.questions.math} Math`],
    ['Answers given', s.activity.answers, s.activity.accuracy != null ? `${s.activity.accuracy}% correct` : 'no data yet'],
    ['Tests finished', s.activity.testsFinished, `${s.activity.testsInProgress} in progress`],
    ['Average score', s.activity.avgScore ?? '—', 'across finished tests'],
    ['Classroom waitlist', s.waitlist ?? 0, 'early-access requests'],
  ];
  return (
    <>
      <div className="grid g3">
        {cards.map(([l, v, f]) => <div className="card" key={l}><div className="stat-label">{l}</div><div className="stat-value">{v}</div><div className="stat-foot">{f}</div></div>)}
      </div>
      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card">
          <h3>Sign-ups, last 14 days</h3>
          <div className="bars">
            {s.signups.map((d) => <div key={d.day} className="bar" title={`${d.day}: ${d.count}`}><i style={{ height: `${(d.count / max) * 100}%` }} /><span>{d.day.slice(8)}</span></div>)}
          </div>
        </div>
        <div className="card">
          <h3>Hardest skills (all students)</h3>
          <div className="muted" style={{ marginBottom: 8 }}>Lowest accuracy, min. 5 answers</div>
          {s.weakestSkills.length === 0 && <div className="muted">Not enough data yet.</div>}
          {s.weakestSkills.map((k) => <div className="row" key={k.skill}><div className="grow ttl">{k.skill}</div><span className="muted">{k.answers} answers</span><b>{k.accuracy}%</b></div>)}
        </div>
      </div>
      <div className="card" style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220 }}><h3>Database backup</h3><div className="muted">Downloads a consistent snapshot of the SQLite database while the app keeps running.</div></div>
        <button className="btn btn-ghost" onClick={backup}>Download backup</button>
      </div>
    </>
  );
}

// ---------------- Users ----------------
function UserDetail({ id, me, onClose, onChanged }) {
  const [u, setU] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => api.get(`/admin/users/${id}`).then(setU).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { load(); }, [load]);
  const act = async (fn, msg) => {
    if (msg && !(await confirmDialog(msg))) return;
    setErr('');
    try { await fn(); await load(); onChanged(); } catch (e) { setErr(e.message); }
  };
  if (!u) return <Modal title="User" onClose={onClose}>{err ? <div className="form-error">{err}</div> : <div className="muted">Loading…</div>}</Modal>;
  const pr = u.progress;
  const self = u.id === me.id;
  return (
    <Modal title={u.name} onClose={onClose} wide>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 14 }}>
        <Avatar user={u} size={56} />
        <div><div>{u.email}</div><div className="muted">Joined {fmtDate(Date.parse(u.createdAt))} · last sign-in {fmtDate(u.lastLoginAt)}</div></div>
        <span className={`chip ${u.role === 'admin' ? 'accent' : ''}`} style={{ marginLeft: 'auto' }}>{u.role}</span>
        {!u.isActive && <span className="chip hard">disabled</span>}
      </div>
      <div className="grid g3" style={{ gap: 10 }}>
        {[['Answers', pr.answers], ['Accuracy', pr.accuracy != null ? pr.accuracy + '%' : '—'], ['Questions seen', pr.questionsSeen], ['Best score', pr.bestScore ?? '—'], ['Latest score', pr.latestScore ?? '—'], ['Days active', pr.daysActive]].map(([l, v]) => (
          <div key={l} className="card" style={{ padding: 12 }}><div className="stat-label">{l}</div><div style={{ fontSize: 22, fontWeight: 600 }}>{v}</div></div>
        ))}
      </div>
      <div className="muted" style={{ margin: '10px 0' }}>Goal {u.profile.goal} · exam {u.profile.examDate || '—'} · {pr.sessionsOpen} test(s) in progress</div>
      {err && <div className="form-error">{err}</div>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
        <button className="btn btn-ghost btn-sm" disabled={self} onClick={() => act(() => api.patch(`/admin/users/${id}`, { role: u.role === 'admin' ? 'student' : 'admin' }), `Make ${u.name} ${u.role === 'admin' ? 'a student' : 'an administrator'}?`)}>{u.role === 'admin' ? 'Remove admin' : 'Make admin'}</button>
        <button className="btn btn-ghost btn-sm" disabled={self} onClick={() => act(() => api.patch(`/admin/users/${id}`, { isActive: !u.isActive }))}>{u.isActive ? 'Disable account' : 'Enable account'}</button>
        <button className="btn btn-ghost btn-sm" onClick={() => { const pw = prompt('New password (min. 8 characters):'); if (pw) act(() => api.post(`/admin/users/${id}/reset-password`, { newPassword: pw })); }}>Reset password</button>
        <button className="btn btn-ghost btn-sm" onClick={() => act(() => api.post(`/admin/users/${id}/reset-progress`), `Delete all progress of ${u.name}?`)}>Reset progress</button>
        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} disabled={self} onClick={() => act(async () => { await api.del(`/admin/users/${id}`); onClose(); }, `Permanently delete ${u.name} and all their data?`)}>Delete user</button>
        <button className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }} onClick={onClose}>Close</button>
      </div>
    </Modal>
  );
}

function NewUser({ onClose, onCreated }) {
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'student' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => { try { await api.post('/admin/users', f); onCreated(); onClose(); } catch (e) { setErr(e.message); } };
  return (
    <Modal title="New user" onClose={onClose}>
      <div style={{ display: 'grid', gap: 12 }}>
        <div className="field"><label>Name</label><input className="input" value={f.name} onChange={set('name')} /></div>
        <div className="field"><label>Email</label><input className="input" type="email" value={f.email} onChange={set('email')} /></div>
        <div className="field"><label>Password</label><input className="input" type="text" value={f.password} onChange={set('password')} placeholder="min. 8 characters" /></div>
        <div className="field"><label>Role</label><select className="select" value={f.role} onChange={set('role')}><option value="student">Student</option><option value="admin">Administrator</option></select></div>
        {err && <div className="form-error">{err}</div>}
        <div className="modal-actions" style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={!f.name || !f.email || f.password.length < 8} onClick={save}>Create</button></div>
      </div>
    </Modal>
  );
}

function Users() {
  const me = useStore((s) => s.user);
  const [q, setQ] = useState(''); const dq = useDebounced(q);
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const [creating, setCreating] = useState(false);
  useEffect(() => setPage(1), [dq, role]);
  const { items, total, loading, error, reload } = useList('/admin/users', { q: dq, role, page, size: 20 });
  return (
    <div className="card">
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <input className="input" style={{ flex: 1, minWidth: 200 }} placeholder="Search name or email…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="select" style={{ width: 150 }} value={role} onChange={(e) => setRole(e.target.value)}><option value="">All roles</option><option value="student">Students</option><option value="admin">Admins</option></select>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>New user</button>
      </div>
      {error && <div className="form-error">{error}</div>}
      <div className="table-wrap">
        <table className="table admin-table">
          <thead><tr><th>User</th><th>Role</th><th>Answers</th><th>Tests</th><th>Last sign-in</th><th>Status</th></tr></thead>
          <tbody>
            {items.map((u) => (
              <tr key={u.id} onClick={() => setOpen(u.id)} style={{ cursor: 'pointer', opacity: loading ? 0.6 : 1 }}>
                <td><div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Avatar user={u} size={30} /><div><b>{u.name}</b><div className="muted">{u.email}</div></div></div></td>
                <td>{u.role}</td><td>{u.answers}</td><td>{u.testsDone}</td><td>{fmtDate(u.lastLoginAt)}</td>
                <td>{u.isActive ? <span className="chip easy">active</span> : <span className="chip hard">disabled</span>}</td>
              </tr>
            ))}
            {!items.length && !loading && <tr><td colSpan={6} className="muted">No users found.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} size={20} total={total} onPage={setPage} />
      {open && <UserDetail id={open} me={me} onClose={() => setOpen(null)} onChanged={reload} />}
      {creating && <NewUser onClose={() => setCreating(false)} onCreated={reload} />}
    </div>
  );
}

// ---------------- Questions ----------------
const BLANK = { skill: '', difficulty: 'medium', region: 'US', source: 'imported', type: 'mcq', passage: '', prompt: '', choices: ['', '', '', ''], answer: 0, explanation: '', isActive: true };

function QuestionEditor({ initial, skills, onClose, onSaved }) {
  const [f, setF] = useState(initial ? { ...BLANK, ...initial, choices: initial.choices || ['', '', '', ''], passage: initial.passage || '', answer: initial.type === 'mcq' ? Number(initial.answer) : initial.answer } : { ...BLANK, skill: skills[0]?.id || '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    setBusy(true); setErr('');
    const body = { id: initial?.id, skill: f.skill, difficulty: f.difficulty, region: f.region, source: f.source, type: f.type, passage: f.passage || null, prompt: f.prompt, choices: f.type === 'mcq' ? f.choices : null, answer: f.type === 'mcq' ? Number(f.answer) : String(f.answer), explanation: f.explanation, extra: initial?.extra ?? null, isActive: f.isActive, examOnly: !!f.examOnly };
    try {
      if (initial) await api.put(`/admin/questions/${initial.id}`, body); else await api.post('/admin/questions', { ...body, id: undefined });
      onSaved(); onClose();
    } catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <Modal title={initial ? `Edit ${initial.id}` : 'New question'} onClose={onClose} wide>
      <div style={{ display: 'grid', gap: 12 }}>
        <div className="grid g3" style={{ gap: 10 }}>
          <div className="field"><label>Skill</label><select className="select" value={f.skill} onChange={set('skill')}>{skills.map((s) => <option key={s.id} value={s.id}>{s.section.toUpperCase()} · {s.name}</option>)}</select></div>
          <div className="field"><label>Difficulty</label><select className="select" value={f.difficulty} onChange={set('difficulty')}><option>easy</option><option>medium</option><option>hard</option></select></div>
          <div className="field"><label>Type</label><select className="select" value={f.type} onChange={set('type')}><option value="mcq">Multiple choice</option><option value="spr">Student-produced</option></select></div>
          <div className="field"><label>Form</label><select className="select" value={f.region} onChange={set('region')}><option value="US">US</option><option value="Asia">Asia</option></select></div>
          <div className="field"><label>Source</label><select className="select" value={f.source} onChange={set('source')}>{['imported', 'toptier', 'dsat', 'bluebook'].map((x) => <option key={x}>{x}</option>)}</select></div>
          <label><input type="checkbox" checked={!!f.examOnly} onChange={e => setF({...f, examOnly: e.target.checked})}/> Exam only</label>
          <div className="field"><label>Visible</label><select className="select" value={f.isActive ? '1' : '0'} onChange={(e) => setF({ ...f, isActive: e.target.value === '1' })}><option value="1">Active</option><option value="0">Hidden</option></select></div>
        </div>
        <div className="field"><label>Passage (optional)</label><textarea className="input" rows={4} value={f.passage} onChange={set('passage')} /></div>
        <div className="field"><label>Question</label><textarea className="input" rows={2} value={f.prompt} onChange={set('prompt')} /></div>
        {f.type === 'mcq' ? (
          <div className="field"><label>Choices — select the correct one</label>
            {f.choices.map((c, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="radio" name="correct" checked={Number(f.answer) === i} onChange={() => setF({ ...f, answer: i })} style={{ accentColor: 'var(--accent)' }} />
                <b>{String.fromCharCode(65 + i)}</b>
                <input className="input" value={c} onChange={(e) => setF({ ...f, choices: f.choices.map((x, j) => (j === i ? e.target.value : x)) })} />
              </div>
            ))}
          </div>
        ) : <div className="field"><label>Correct answer (number or fraction, e.g. 3/4)</label><input className="input" value={f.answer} onChange={set('answer')} style={{ width: 200 }} /></div>}
        <div className="field"><label>Explanation</label><textarea className="input" rows={3} value={f.explanation} onChange={set('explanation')} /></div>
        {initial?.extra && <div className="muted">This question also has extra data (table / formatting) that is preserved.</div>}
        {err && <div className="form-error">{err}</div>}
        <div className="modal-actions" style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy || !f.prompt.trim() || !f.skill} onClick={save}>Save</button></div>
      </div>
    </Modal>
  );
}

function Questions() {
  const [selected, select] = useState([]);
  const move = async reserve => {
    if (!await confirmDialog((reserve ? 'Reserve for exams' : 'Release for practice') + ' · ' + selected.length + '?')) return;
    try { await api.post('/admin/questions/pool?reserve=' + reserve, selected); select([]); reload(); }
    catch (e) { alert(e.message); }
  };
  const [skills, setSkills] = useState([]);
  const [q, setQ] = useState(''); const dq = useDebounced(q);
  const [filters, setFilters] = useState({ section: '', skill: '', difficulty: '', source: '', active: '' });
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState(null); // question | 'new'
  useEffect(() => { api.get('/admin/skills').then(setSkills).catch(() => {}); }, []);
  useEffect(() => setPage(1), [dq, filters]);
  const { items, total, loading, error, reload } = useList('/admin/questions', { q: dq, ...filters, page, size: 20 });
  const setF = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });
  const remove = async (x) => {
    if (!await confirmDialog(`Delete ${x.id}?`)) return;
    try { await api.del(`/admin/questions/${x.id}`); reload(); } catch (e) { alert(e.message); }
  };
  const toggle = async (x) => {
    try { await api.put(`/admin/questions/${x.id}`, { id: x.id, skill: x.skill, difficulty: x.difficulty, region: x.region, source: x.source, type: x.type, passage: x.passage, prompt: x.prompt, choices: x.choices, answer: x.type === 'mcq' ? Number(x.answer) : x.answer, explanation: x.explanation, extra: x.extra, isActive: !x.isActive }); reload(); } catch (e) { alert(e.message); }
  };
  return (
    <div className="card">
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <input className="input" style={{ flex: 1, minWidth: 200 }} placeholder="Search id, passage or question…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="select" style={{ width: 130 }} value={filters.section} onChange={setF('section')}><option value="">All sections</option><option value="rw">Reading &amp; Writing</option><option value="math">Math</option></select>
        <select className="select" style={{ width: 190 }} value={filters.skill} onChange={setF('skill')}><option value="">All skills</option>{skills.filter((s) => !filters.section || s.section === filters.section).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <select className="select" style={{ width: 130 }} value={filters.difficulty} onChange={setF('difficulty')}><option value="">Any level</option><option>easy</option><option>medium</option><option>hard</option></select>
        <select className="select" style={{ width: 130 }} value={filters.active} onChange={setF('active')}><option value="">Any status</option><option value="true">Active</option><option value="false">Hidden</option></select>
        {selected.length > 0 && <><button className="btn btn-outline" onClick={() => move(true)}>Exam only · {selected.length}</button>
          <button className="btn btn-outline" onClick={() => move(false)}>Release to practice</button></>}
        <button className="btn btn-primary" onClick={() => setEdit('new')}>New question</button>
      </div>
      {error && <div className="form-error">{error}</div>}
      <div className="table-wrap">
        <table className="table admin-table">
          <thead><tr><th>ID</th><th>Question</th><th>Level</th><th>Source</th><th>Status</th><th /></tr></thead>
          <tbody>
            {items.map((x) => (
              <tr key={x.id} style={{ opacity: loading ? 0.6 : x.isActive ? 1 : 0.55 }}>
                <td style={{ whiteSpace: 'nowrap' }}><input type="checkbox" aria-label={x.id} checked={selected.includes(x.id)} onChange={() => select(old => old.includes(x.id) ? old.filter(id => id !== x.id) : [...old, x.id])}/> {x.id}</td>
                <td style={{ maxWidth: 420 }}><div className="clamp">{x.prompt}</div></td>
                <td><span className={`chip ${x.difficulty}`}>{x.difficulty}</span></td><td>{x.source}</td>
                <td>{x.isActive ? x.examOnly ? 'exam only' : 'active' : 'hidden'}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => setEdit(x)}>Edit</button>{' '}
                  <button className="btn btn-ghost btn-sm" onClick={() => toggle(x)}>{x.isActive ? 'Hide' : 'Show'}</button>{' '}
                  <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} onClick={() => remove(x)}>Delete</button>
                </td>
              </tr>
            ))}
            {!items.length && !loading && <tr><td colSpan={6} className="muted">No questions found.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} size={20} total={total} onPage={setPage} />
      {edit && skills.length > 0 && <QuestionEditor initial={edit === 'new' ? null : edit} skills={skills} onClose={() => setEdit(null)} onSaved={reload} />}
    </div>
  );
}

// ---------------- Classroom waitlist ----------------
function Waitlist() {
  const [page, setPage] = useState(1);
  const { items, total, loading, error, reload } = useList('/admin/waitlist', { page, size: 50 });
  const [err, setErr] = useState('');
  const remove = async (w) => {
    if (!await confirmDialog(`Remove ${w.email} from the waitlist?`)) return;
    try { await api.del(`/admin/waitlist/${w.id}`); reload(); } catch (e) { setErr(e.message); }
  };
  const copy = () => navigator.clipboard?.writeText(items.map((w) => w.email).join(', '));
  return (
    <div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
        <div className="muted" style={{ flex: 1, minWidth: 220 }}>Teachers, tutors and schools who asked for early access to Raven Classroom from the landing page.</div>
        <button className="btn btn-ghost btn-sm" disabled={!items.length} onClick={copy}>Copy emails</button>
      </div>
      {(error || err) && <div className="form-error">{error || err}</div>}
      <div className="table-wrap">
        <table className="table admin-table">
          <thead><tr><th>Email</th><th>Language</th><th>Joined</th><th /></tr></thead>
          <tbody>
            {items.map((w) => (
              <tr key={w.id} style={{ opacity: loading ? 0.6 : 1 }}>
                <td><b>{w.email}</b></td><td>{w.lang.toUpperCase()}</td><td>{fmtDate(w.createdAt)}</td>
                <td style={{ textAlign: 'right' }}><button className="btn btn-ghost btn-sm" onClick={() => remove(w)}>Remove</button></td>
              </tr>
            ))}
            {!items.length && !loading && <tr><td colSpan={4} className="muted">Nobody on the waitlist yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} size={50} total={total} onPage={setPage} />
    </div>
  );
}

export default function Admin() {
  const requested = useRoute().query.get('tab');
  const tab = ['users', 'questions', 'waitlist'].includes(requested) ? requested : 'overview';
  const setTab = value => go('admin?tab=' + value);
  return (
    <div className="page">
      <div className="page-head">
        <div><p className="eyebrow">Administration</p><h1 className="title">Control panel</h1><p className="subtitle">Students, question bank and system health.</p></div>
        <div className="seg">{[['overview', 'Overview'], ['users', 'Users'], ['questions', 'Questions'], ['waitlist', 'Waitlist']].map(([v, l]) => <button key={v} className={tab === v ? 'on' : ''} onClick={() => setTab(v)}>{l}</button>)}</div>
      </div>
      {tab === 'overview' && <Overview />}
      {tab === 'users' && <Users />}
      {tab === 'questions' && <Questions />}
      {tab === 'waitlist' && <Waitlist />}
    </div>
  );
}
