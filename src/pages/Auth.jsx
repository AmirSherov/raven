import { useEffect, useState } from 'react';
import { login, register, updateProfile, setTheme, useStore, resolveTheme } from '../store';
import { useT } from '../i18n';
import { Icon } from '../components/Icons';
import { go } from '../router';
import photo from '../assets/student-2.jpg';

export default function Auth({ initialMode = 'login' }) {
  const t = useT();
  const profile = useStore((s) => s.profile);
  const theme = resolveTheme(profile);
  const [mode, setMode] = useState(initialMode);
  useEffect(() => { setMode(initialMode); setError(''); }, [initialMode]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const signup = mode === 'register';

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    if (signup && password.length < 8) { setError(t('Password must be at least 8 characters.')); return; }
    setBusy(true);
    try { await (signup ? register(name.trim(), email.trim(), password) : login(email.trim(), password)); }
    catch (err) { setError(t(err.message)); setBusy(false); }
  };

  return (
    <div className="auth">
      <div className="auth-art" style={{ backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.15), rgba(0,0,0,0.78)), url(${photo})` }}>
        <button type="button" className="brand auth-home" onClick={() => go('')} aria-label={t('Back to home')}><div className="brand-mark"><svg width="22" height="22" viewBox="0 0 64 64"><path d="M10 42c7-2 11-9 15-15 3-5 8-9 14-9 3 0 5 1 7 3l6 1-6 3c0 9-6 17-16 19l-4 7-2-6c-5 0-9-1-14-3z" fill="currentColor" /></svg></div><div className="brand-name" style={{ color: '#fff' }}>Raven <span>SAT</span></div></button>
        <div>
          <h2>{t('Practice like it\'s test day.')}</h2>
          <p>{t('Full-length digital SAT tests, a question bank, mistake tracking and an AI tutor. Your progress is saved to your account.')}</p>
        </div>
      </div>
      <div className="auth-form-wrap">
        <div className="auth-tools">
          <button className="btn btn-ghost btn-sm auth-back" onClick={() => go('')}>← {t('Back to home')}</button>
          <button className="icon-btn" onClick={() => updateProfile({ lang: profile.lang === 'ru' ? 'en' : 'ru' })} aria-label="Language">{profile.lang === 'ru' ? 'RU' : 'EN'}</button>
          <button className="icon-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={t('Appearance')}>{theme === 'dark' ? <Icon.sun /> : <Icon.moon />}</button>
        </div>
        <form className="auth-card" onSubmit={submit} noValidate>
          <h1 className="title" style={{ fontSize: 30, marginBottom: 6 }}>{signup ? t('Create your account') : t('Welcome back')}</h1>
          <p className="subtitle" style={{ marginBottom: 22 }}>{signup ? t('Start tracking your SAT progress.') : t('Sign in to continue your practice.')}</p>
          {signup && (
            <div className="field"><label htmlFor="name">{t('Name')}</label>
              <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} required autoFocus /></div>
          )}
          <div className="field"><label htmlFor="email">{t('Email')}</label>
            <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" required autoFocus={!signup} /></div>
          <div className="field"><label htmlFor="password">{t('Password')}</label>
            <div className="pw-wrap">
              <input id="password" className="input" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 8 : undefined} maxLength={128} required />
              <button type="button" className="pw-toggle" onClick={() => setShow(!show)} aria-label={t(show ? 'Hide password' : 'Show password')}><Icon.eye /></button>
            </div>
            {signup && <span className="muted">{t('At least 8 characters.')}</span>}
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={busy || !email || !password || (signup && !name.trim())}>
            {busy ? t('Please wait…') : signup ? t('Create account') : t('Sign in')}
          </button>
          <div className="auth-switch">
            {signup ? t('Already have an account?') : t('New to Raven?')}{' '}
            <button type="button" className="link-btn" onClick={() => go(signup ? 'login' : 'signup')}>{signup ? t('Sign in') : t('Create an account')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
