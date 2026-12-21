import Install from '../components/Install';
import { useRef, useState } from 'react';
import { useStore, updateProfile, resetAll, resolveTheme, setTheme, uploadAvatar, removeAvatar, changePassword, deleteAccount, logout } from '../store';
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
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (next.length < 8) { setMsg({ bad: true, text: t('Password must be at least 8 characters.') }); return; }
    setBusy(true); setMsg(null);
    try { await changePassword(cur, next); setCur(''); setNext(''); setMsg({ text: t('Password updated. Other devices were signed out.') }); }
    catch (err) { setMsg({ bad: true, text: t(err.message) }); }
    finally { setBusy(false); }
  };
  return (
    <form className="card" style={{ maxWidth: 620, marginTop: 16, display: 'grid', gap: 14 }} onSubmit={submit}>
      <h3>{t('Password')}</h3>
      <div className="field"><label htmlFor="cur-pw">{t('Current password')}</label>
        <input id="cur-pw" className="input" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} /></div>
      <div className="field"><label htmlFor="new-pw">{t('New password')}</label>
        <input id="new-pw" className="input" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></div>
      {msg && <div className={msg.bad ? 'form-error' : 'form-ok'} role="status">{msg.text}</div>}
      <div><button className="btn btn-ghost btn-sm" disabled={busy || !cur || !next}>{t('Update password')}</button></div>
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

export default function Settings() {
  const t = useT();
  const p = useStore((s) => s.profile);
  const user = useStore((s) => s.user);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{t('Settings')}</p>
          <h1 className="title">{t('Your plan')}</h1>
          <p className="subtitle">{t('Your goal, test date, and default test form. Progress is saved to your account.')}</p>
        </div>
      </div>
      <div className="card" style={{ display: 'grid', gap: 20, maxWidth: 620 }}>
        <AvatarEditor />
        <div className="field"><label>{t('Name')}</label>
          <input className="input" value={p.name} maxLength={60} onChange={(e) => updateProfile({ name: e.target.value })} /></div>
        <div className="field"><label>{t('Email')}</label>
          <input className="input" value={user.email} disabled /></div>
        <div className="field"><label>{t('Goal score')}: {p.goal}</label>
          <input type="range" min="800" max="1600" step="10" value={p.goal} onChange={(e) => updateProfile({ goal: Number(e.target.value) })} style={{ accentColor: 'var(--accent)', width: '100%' }} /></div>
        <div className="field"><label>{t('Daily goal')}</label>
          <div className="seg">
            {[10, 20, 30, 50, 80].map((v) => (
              <button key={v} className={(p.dailyGoal || 20) === v ? 'on' : ''} onClick={() => updateProfile({ dailyGoal: v })}>{v}</button>
            ))}
          </div>
          <div className="muted">{t('Questions per day. Your ring on the dashboard fills as you practice.')}</div>
        </div>
        <div className="field"><label>{t("Test date")}</label>
          <input className="input" type="date" value={p.examDate} onChange={(e) => e.target.value && updateProfile({ examDate: e.target.value })} /></div>
        <div className="field"><label>{t('Language')}</label>
          <div className="seg">
            {[['en', 'English'], ['ru', 'Русский']].map(([v, l]) => (
              <button key={v} className={(p.lang || 'en') === v ? 'on' : ''} onClick={() => updateProfile({ lang: v })}>{l}</button>
            ))}
          </div>
        </div>
        <div className="field"><label>{t('Appearance')}</label>
          <div className="seg">
            {[['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => (
              <button key={v} className={resolveTheme(p) === v ? 'on' : ''} onClick={() => setTheme(v)}>{t(l)}</button>
            ))}
          </div>
        </div>
        <div className="field"><label>{t("Default test form")}</label>
          <div className="seg">
            {[['US', 'US'], ['Asia', 'Asian'], ['all', 'Both']].map(([v, l]) => (
              <button key={v} className={p.region === v ? 'on' : ''} onClick={() => updateProfile({ region: v })}>{t(l)}</button>
            ))}
          </div>
        </div>
      </div>
      <Install />
      <PasswordCard />
      <div className="card" style={{ maxWidth: 620, marginTop: 16 }}>
        <h3>{t('Account')}</h3>
        <div className="muted" style={{ marginBottom: 12 }}>{t('Signed in as {email}', { email: user.email })}</div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-ghost btn-sm" onClick={logout}>{t('Sign out')}</button>
          <button className="btn btn-ghost btn-sm" style={{ color: 'var(--bad)' }} onClick={async () => { if (await confirmDialog(t('Delete all progress? This cannot be undone.'), { title: t('Reset progress'), confirmLabel: t('Reset progress') })) resetAll(); }}>{t("Reset progress")}</button>
          <DeleteAccount />
        </div>
        <div className="muted" style={{ marginTop: 12 }}>{t("Resetting deletes all tests, answers, mistakes, streaks, and tutor history.")}</div>
      </div>
    </div>
  );
}
