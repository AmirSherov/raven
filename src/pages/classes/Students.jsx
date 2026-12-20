import { useEffect, useState } from 'react';
import { api } from '../../api';
import { useT } from '../../i18n';
import Avatar from '../../components/Avatar';
import { Empty, Err, Field, Modal, useCopy, useDebounced } from './shared';

function NewStudent({ gid, onClose, onDone }) {
  const t = useT();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => { setBusy(true); setErr(''); try { await api.post(`/groups/${gid}/members/new`, f); onDone(); onClose(); } catch (e) { setErr(e.message); setBusy(false); } };
  return (
    <Modal title={t('Create student account')} onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <Field label={t('Name')}><input className="input" autoFocus value={f.name} onChange={set('name')} /></Field>
        <Field label={t('Email')}><input className="input" type="email" value={f.email} onChange={set('email')} /></Field>
        <Field label={t('Password')} hint={t('Share it with the student — they can change it in Settings.')}><input className="input" type="text" value={f.password} onChange={set('password')} placeholder={t('min. 8 characters')} /></Field>
        <Err>{err}</Err>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost" onClick={onClose}>{t('Cancel')}</button>
          <button className="btn btn-gold" disabled={busy || !f.name.trim() || !f.email || f.password.length < 8} onClick={save}>{t('Create and add')}</button>
        </div>
      </div>
    </Modal>
  );
}

function AddStudent({ gid, onAdded, onCreate }) {
  const t = useT();
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [found, setFound] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (dq.trim().length < 2) { setFound([]); return undefined; }
    let live = true;
    api.get(`/groups/students?q=${encodeURIComponent(dq)}&group=${gid}`).then((r) => live && setFound(r)).catch(() => {});
    return () => { live = false; };
  }, [dq, gid]);
  const add = async (u) => { setErr(''); try { await api.post(`/groups/${gid}/members`, { userId: u.id }); setQ(''); setFound([]); onAdded(); } catch (e) { setErr(e.message); } };
  const addEmail = async () => { setErr(''); try { await api.post(`/groups/${gid}/members`, { email: q.trim() }); setQ(''); onAdded(); } catch (e) { setErr(e.message); } };
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h3>{t('Add students')}</h3>
      <div className="muted" style={{ marginBottom: 10 }}>{t('Search students who already registered, or create an account for a new one.')}</div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <input className="input" style={{ flex: 1, minWidth: 220 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Name or email…')} onKeyDown={(e) => { if (e.key === 'Enter' && q.includes('@')) addEmail(); }} />
        <button className="btn btn-ghost" onClick={onCreate}>{t('Create new account')}</button>
      </div>
      <Err>{err}</Err>
      {found.length > 0 && (
        <div className="suggest">
          {found.map((u) => (
            <button key={u.id} className="row suggest-row" onClick={() => add(u)}>
              <Avatar user={u} size={30} /><div className="grow" style={{ textAlign: 'left' }}><div className="ttl">{u.name}</div><div className="muted">{u.email}</div></div><span className="chip gold">+ {t('Add')}</span>
            </button>
          ))}
        </div>
      )}
      {dq.trim().length >= 2 && !found.length && q === dq && <div className="muted" style={{ marginTop: 10 }}>{q.includes('@') ? <>{t('No match.')} <button className="btn btn-outline btn-sm" onClick={addEmail}>{t('Add by email')}</button></> : t('No students found.')}</div>}
    </div>
  );
}

function JoinCode({ gid, group, reload }) {
  const t = useT();
  const [copied, copy] = useCopy();
  const [err, setErr] = useState('');
  const regen = async () => { if (!window.confirm(t('Generate a new code? The old one will stop working.'))) return; try { await api.post(`/groups/${gid}/regenerate-code`); reload(); } catch (e) { setErr(e.message); } };
  const toggle = async () => { try { await api.patch(`/groups/${gid}`, { allowJoin: !group.allowJoin }); reload(); } catch (e) { setErr(e.message); } };
  return (
    <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
      <div style={{ flex: 1, minWidth: 220 }}>
        <h3>{t('Join code')}</h3>
        <div className="muted">{group.allowJoin ? t('Students enter this code in “My classes” to join on their own.') : t('Joining with a code is turned off.')}</div>
        <Err>{err}</Err>
      </div>
      <div className={`join-code ${group.allowJoin ? '' : 'off'}`}>{group.joinCode}</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn btn-ghost btn-sm" onClick={() => copy(group.joinCode)}>{copied ? t('Copied') : t('Copy')}</button>
        <button className="btn btn-ghost btn-sm" onClick={regen}>{t('New code')}</button>
        <button className="btn btn-ghost btn-sm" onClick={toggle}>{group.allowJoin ? t('Turn off') : t('Turn on')}</button>
      </div>
    </div>
  );
}

const ago = (t, iso) => {
  if (!iso) return t('Never');
  const d = Math.round((Date.now() - new Date(iso + 'T12:00:00').getTime()) / 86400000);
  return d <= 0 ? t('Today') : d === 1 ? t('Yesterday') : t('{n} days ago', { n: d });
};

export default function StudentsTab({ gid, group, reload }) {
  const t = useT();
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState('');
  const remove = async (u) => { if (!window.confirm(t('Remove {name} from the group?', { name: u.name }))) return; try { await api.del(`/groups/${gid}/members/${u.id}`); reload(); } catch (e) { setErr(e.message); } };
  return (
    <div>
      <JoinCode gid={gid} group={group} reload={reload} />
      <AddStudent gid={gid} onAdded={reload} onCreate={() => setCreating(true)} />
      <Err>{err}</Err>
      {!group.members.length ? <Empty title={t('No students yet')} text={t('Add students above or share the join code.')} /> : (
        <div className="card">
          <div className="table-wrap">
            <table className="table admin-table">
              <thead><tr><th>{t('Student')}</th><th>{t('Homework')}</th><th>{t('Accuracy')}</th><th>{t('Answers')}</th><th>{t('Latest test')}</th><th>{t('Last active')}</th><th /></tr></thead>
              <tbody>
                {group.members.map((u) => {
                  const s = u.stats;
                  return (
                    <tr key={u.id}>
                      <td><div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Avatar user={u} size={32} /><div><b>{u.name}</b><div className="muted">{u.email}</div></div></div></td>
                      <td><span className={`chip ${s.hwTotal && s.hwDone === s.hwTotal ? 'easy' : ''}`}>{s.hwDone}/{s.hwTotal}</span></td>
                      <td>{s.accuracy != null ? <b style={{ color: s.accuracy >= 75 ? 'var(--good)' : s.accuracy < 55 ? 'var(--bad)' : 'inherit' }}>{s.accuracy}%</b> : '—'}</td>
                      <td>{s.answers}</td>
                      <td>{s.latestScore ?? '—'}{s.bestScore && s.bestScore !== s.latestScore ? <span className="muted"> ({t('best')} {s.bestScore})</span> : null}</td>
                      <td>{ago(t, s.lastActive)}{s.daysActive7 > 0 && <div className="muted">{t('{n}/7 days', { n: s.daysActive7 })}</div>}</td>
                      <td style={{ textAlign: 'right' }}><button className="btn btn-ghost btn-sm" onClick={() => remove(u)}>{t('Remove')}</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {creating && <NewStudent gid={gid} onClose={() => setCreating(false)} onDone={reload} />}
    </div>
  );
}
