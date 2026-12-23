import './settings.css';
import { refreshPlan } from '../planState';
import Install from '../components/Install';
import { useRef, useState } from 'react';
import { useStore, saveSettings, resetAll, logoutEverywhere, uploadAvatar, removeAvatar, changePassword, deleteAccount, logout } from '../store';
import { useT } from '../i18n';
import { Modal, confirmDialog } from '../components/Modal';
import Avatar from '../components/Avatar';
import { Icon } from '../components/Icons';

function AvatarEditor() {
  const t = useT();
  const user = useStore((s) => s.user);
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pick = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError(t('Please choose an image file.')); return; }
    if (file.size > 5 * 1024 * 1024) { setError(t('Image is too large (max 5 MB)')); return; }
    setBusy(true); setError('');
    try { await uploadAvatar(file); } catch (e) { setError(t(e.message)); } finally { setBusy(false); }
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
      <Avatar user={user} size={84} />
      <div style={{ display: 'grid', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => fileRef.current?.click()}><Icon.camera style={{ width: 14 }} /> {t(user.avatarUrl ? 'Change photo' : 'Upload photo')}</button>
          {user.avatarUrl && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => removeAvatar().catch((e) => setError(t(e.message)))}>{t('Remove')}</button>}
        </div>
        <span className="muted">{t('JPG, PNG or WebP, up to 5 MB.')}</span>
        {error && <span className="form-error" style={{ margin: 0 }}>{error}</span>}
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}

function PasswordCard() {
  const t = useT();
  const [cur, setCur] = useState('');
  const [repeat, setRepeat] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (next !== repeat) { setMsg({ bad: true, text: t.lang === 'ru' ? 'Пароли не совпадают' : 'Passwords do not match' }); return; }
    if (next.length < 8) { setMsg({ bad: true, text: t('Password must be at least 8 characters.') }); return; }
    setBusy(true); setMsg(null);
    try { await changePassword(cur, next); setCur(''); setNext(''); setRepeat(''); setMsg({ text: t('Password updated. Other devices were signed out.') }); }
    catch (err) { setMsg({ bad: true, text: t(err.message) }); }
    finally { setBusy(false); }
  };
  return (
    <form className="card" style={{ display: 'grid', gap: 14 }} onSubmit={submit}>
      <h3>{t('Password')}</h3>
      <div className="field"><label htmlFor="cur-pw">{t('Current password')}</label>
        <input id="cur-pw" className="input" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} /></div>
      <div className="field"><label htmlFor="new-pw">{t('New password')}</label>
        <input id="new-pw" className="input" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></div>
      <div className="field"><label htmlFor="repeat-pw">{t.lang === 'ru' ? 'Повторите пароль' : 'Confirm new password'}</label>
        <input id="repeat-pw" className="input" type="password" required maxLength={128} autoComplete="new-password" value={repeat} onChange={e => setRepeat(e.target.value)} /></div>
      {msg && <div className={msg.bad ? 'form-error' : 'form-ok'} role="status">{msg.text}</div>}
      <div><button className="btn btn-ghost btn-sm" disabled={busy || !cur || !next || !repeat}>{t('Update password')}</button></div>
    </form>
  );
}

function DeleteAccount() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true); setErr('');
    try { await deleteAccount(pw); } catch (e) { setErr(t(e.message)); setBusy(false); }
  };
  return (
    <>
      <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} onClick={() => setOpen(true)}>{t('Delete account')}</button>
      {open && (
        <Modal onClose={() => setOpen(false)} size="sm" title={t('Delete your account?')} dismissible={!busy}
          footer={<><button className="btn btn-ghost" onClick={() => setOpen(false)}>{t('Cancel')}</button><button className="btn btn-danger" disabled={!pw || busy} onClick={run}>{t('Delete forever')}</button></>}>
            <p className="ui-modal-text" style={{ marginBottom: 14 }}>{t('This permanently deletes your account and all your progress. Enter your password to confirm.')}</p>
            <input className="input" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder={t('Password')} autoFocus />
            {err && <div className="form-error">{err}</div>}
        </Modal>
      )}
    </>
  );
}



function Options({ label, choices, value, change }) {
  return <div className="field"><span>{label}</span>
    <div className="seg" role="group" aria-label={label}>
      {choices.map(([id, text]) => <button type="button" key={id} aria-pressed={value === id}
        className={value === id ? 'on' : ''} onClick={() => change(id)}>{text}</button>)}
    </div>
  </div>;
}

export default function Settings() {
  const t = useT();
  const ru = t.lang === 'ru';
  const profile = useStore(s => s.profile);
  const user = useStore(s => s.user);
  const [changes, setChanges] = useState({});
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [tab, setTab] = useState('profile');
  const p = { ...profile, ...changes };
  const busy = status === 'busy';
  const dirty = Object.keys(changes).length > 0;
  const change = key => value => {
    setStatus(''); setError('');
    setChanges(old => {
      const next = { ...old, [key]: value };
      if ((profile[key] ?? null) === value) delete next[key];
      return next;
    });
  };
  const save = async e => {
    e.preventDefault();
    if (!p.name.trim()) { setTab('profile'); setError(ru ? 'Укажите имя' : 'Name is required'); return; }
    setStatus('busy'); setError('');
    try {
      await saveSettings(changes);
      if ('goal' in changes || 'examDate' in changes) refreshPlan(true);
      setChanges({}); setStatus('saved');
    }
    catch (err) { setStatus(''); setError(t(err.message)); }
  };
  const everywhere = ru ? 'Выйти на всех устройствах' : 'Sign out everywhere';
  const endSessions = async () => {
    if (!await confirmDialog(ru ? 'Включая это устройство?' : 'Include this device?', { title: everywhere, confirmLabel: t('Sign out') })) return;
    setStatus('busy');
    try { await logoutEverywhere(); }
    catch (err) { setStatus(''); setError(t(err.message)); }
  };
  const sections = [
    ['profile', ru ? 'Профиль' : 'Profile', Icon.users],
    ['study', t('Your plan'), Icon.target],
    ['display', ru ? 'Интерфейс' : 'Preferences', Icon.settings],
    ['security', ru ? 'Безопасность' : 'Security', Icon.admin],
  ];
  return <div className="page settings-page">
    <header className="page-head"><div><p className="eyebrow">{t('Account')}</p><h1 className="title">{t('Settings')}</h1></div></header>
    <div className="settings-grid">
      <nav aria-label={t('Settings')} className="settings-nav">
        {sections.map(([id, title, Glyph]) => <button key={id} aria-current={tab === id ? 'page' : undefined}
          onClick={() => { setTab(id); setError(''); if (!busy) setStatus(''); }}><Glyph />{title}</button>)}
      </nav>
      <div className="settings-body">
        {tab === 'security' ? <>
          <PasswordCard />
          <section className="card"><h3>{ru ? 'Активные сеансы' : 'Sessions'}</h3>
            <p className="muted">{t('Signed in as {email}', { email: user.email })}</p>
            <div className="settings-row">
              <button className="btn btn-ghost btn-sm" disabled={busy} onClick={logout}>{t('Sign out')}</button>
              <button className="btn btn-ghost btn-sm" disabled={busy} onClick={endSessions}>{everywhere}</button>
            </div>
          </section>
          <section className="card"><h3>{ru ? 'Удаление данных' : 'Delete data'}</h3>
            <p className="muted">{t('Resetting deletes all tests, answers, mistakes, streaks, and tutor history.')}</p>
            <div className="settings-row">
              <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} disabled={busy} onClick={async () => {
                if (await confirmDialog(t('Delete all progress? This cannot be undone.'), { title: t('Reset progress'), confirmLabel: t('Reset progress') })) {
                  setStatus('busy');
                  try { await resetAll(); refreshPlan(true); }
                  catch (err) { setError(t(err.message)); }
                  finally { setStatus(''); }
                }
              }}>{t('Reset progress')}</button>
              <DeleteAccount />
            </div>
          </section>
        </> : <>
          {tab === 'profile' && <section className="card"><AvatarEditor /></section>}
          <form className="card" onSubmit={save}>
            <fieldset disabled={busy}>
              <h3>{sections.find(([id]) => id === tab)[1]}</h3>
              {tab === 'profile' && <>
                <div className="field"><label htmlFor="profile-name">{t('Name')}</label>
                  <input id="profile-name" className="input" required value={p.name} maxLength={60} onChange={e => change('name')(e.target.value)} /></div>
                <div className="field"><label htmlFor="profile-email">{t('Email')}</label>
                  <input id="profile-email" className="input" value={user.email} readOnly /></div>
              </>}
              {tab === 'study' && <>
                <div className="field"><label htmlFor="score">{t('Goal score')} <strong>{p.goal}</strong></label>
                  <input id="score" type="range" min="400" max="1600" step="10" value={p.goal} onChange={e => change('goal')(+e.target.value)} /></div>
                <Options label={t('Daily goal')} value={p.dailyGoal} change={change('dailyGoal')} choices={[10,20,30,50,80].map(n => [n,n])} />
                <div className="muted">{t('Questions per day. Your ring on the dashboard fills as you practice.')}</div>
                <div className="field"><label htmlFor="exam-date">{t('Test date')}</label>
                  <input id="exam-date" className="input" type="date" required value={p.examDate} onChange={e => change('examDate')(e.target.value)} /></div>
                <Options label={t('Default test form')} value={p.region} change={change('region')} choices={[['US','US'],['Asia',t('Asian')],['all',t('Both')]]} />
              </>}
              {tab === 'display' && <>
                <Options label={t('Language')} value={p.lang} change={change('lang')} choices={[['en','English'],['ru','Русский']]} />
                <Options label={t('Appearance')} value={p.theme ?? null} change={change('theme')} choices={[[null,ru ? 'Системная' : 'System'],['light',t('Light')],['dark',t('Dark')]]} />
                <div className="field"><label htmlFor="tutor-mode">{ru ? 'Режим AI Tutor для новых чатов' : 'AI Tutor mode for new chats'}</label>
                  <select id="tutor-mode" className="select" value={p.tutorMode} onChange={e => change('tutorMode')(e.target.value)}>
                    {[['explain','Explain'],['hint','Hints only'],['check','Check my answer'],['similar','Similar practice']].map(([v,l]) => <option key={v} value={v}>{t(l)}</option>)}
                  </select></div>
                <label className="field">
                  <span><input type="checkbox" checked={!!p.tutorContext} onChange={e => change('tutorContext')(e.target.checked)} /> {ru ? 'Добавлять учебную сводку в чат AI Tutor' : 'Include a study summary in AI Tutor chats'}</span>
                  <small className="muted">{ru ? 'Модель получит цель, срок до экзамена, статистику навыков и ближайшие задания. Имя, почта и заметки в сводку не входят.' : 'The model receives your goal, days to the exam, skill statistics and upcoming tasks. The summary excludes your name, email and notes.'}</small>
                </label>
              </>}
              <div className="settings-row settings-save">
                <span role="status" className="muted">{busy ? t('Saving…') : status === 'saved' ? (ru ? 'Изменения сохранены' : 'Changes saved') : dirty ? (ru ? 'Есть изменения' : 'Unsaved changes') : ''}</span>
                {dirty && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setChanges({}); setError(''); }}>{t('Cancel')}</button>}
                <button className="btn btn-primary btn-sm" disabled={!dirty}>{t('Save')}</button>
              </div>
            </fieldset>
          </form>
          {tab === 'display' && <Install />}
        </>}
        {error && <div className="form-error" role="alert">{error}</div>}
      </div>
    </div>
  </div>;
}
