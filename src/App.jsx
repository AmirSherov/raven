import { lazy, Suspense, useEffect, useState } from 'react';
import { useRoute, go } from './router';
import { useStore, resolveTheme, setTheme, applyTheme, updateProfile, logout, initAuth } from './store';
import { useT } from './i18n';
import { Icon } from './components/Icons';
import Raven from './components/Raven';
import Dashboard from './pages/Dashboard';
import Practice from './pages/Practice';
import TestRunner from './pages/TestRunner';
import Results from './pages/Results';
import SecondChance from './pages/SecondChance';
import InProgress from './pages/InProgress';
import QuestionBank from './pages/QuestionBank';
import Mistakes from './pages/Mistakes';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';
import Auth from './pages/Auth';
import Landing from './pages/Landing';
import Admin from './pages/Admin';
import Avatar from './components/Avatar';
import { clearOverview, refreshOverview, useOverview } from './pages/classes/classesState';

const Classes = lazy(() => import('./pages/Classes'));
const Tutor = lazy(() => import('./pages/tutor/Tutor'));

const NAV = [
  { id: 'dashboard', label: 'Dashboard', short: 'Home', icon: Icon.dashboard },
  { id: 'practice', label: 'Practice Tests', short: 'Practice', icon: Icon.practice },
  { id: 'classes', label: 'Classes', short: 'Classes', icon: Icon.users, badge: 'homework' },
  { id: 'progress', label: 'In Progress', icon: Icon.progress, badge: 'progress' },
  { id: 'bank', label: 'Question Bank', short: 'Bank', icon: Icon.bank },
  { id: 'mistakes', label: 'Mistakes', icon: Icon.mistakes, badge: 'mistakes' },
  { id: 'analytics', label: 'Strengths & Weaknesses', icon: Icon.analytics },
  { id: 'tutor', label: 'AI Tutor', short: 'Tutor', icon: Icon.tutor },
  { id: 'settings', label: 'Settings', icon: Icon.settings },
  { id: 'admin', label: 'Admin', icon: Icon.admin, admin: true },
];
// Phone tab bar: four main destinations + "More".
const TABS = ['dashboard', 'classes', 'practice', 'bank'];

function BrandMark() {
  return (
    <div className="brand-mark">
      <svg width="22" height="22" viewBox="0 0 64 64"><path d="M10 42c7-2 11-9 15-15 3-5 8-9 14-9 3 0 5 1 7 3l6 1-6 3c0 9-6 17-16 19l-4 7-2-6c-5 0-9-1-14-3z" fill="#d4af37" /></svg>
    </div>
  );
}

function ThemeSwitch({ theme }) {
  const t = useT();
  return (
    <div className="theme-switch" data-on={theme} role="radiogroup" aria-label={t('Appearance')}>
      <button role="radio" aria-checked={theme === 'light'} className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')}><Icon.sun />{t('Light')}</button>
      <button role="radio" aria-checked={theme === 'dark'} className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')}><Icon.moon />{t('Dark')}</button>
    </div>
  );
}

function LangSwitch({ lang }) {
  return (
    <div className="theme-switch lang-switch" data-on={lang === 'ru' ? 'dark' : 'light'} role="radiogroup" aria-label="Language">
      <button role="radio" aria-checked={lang === 'en'} className={lang === 'en' ? 'on' : ''} onClick={() => updateProfile({ lang: 'en' })}>EN</button>
      <button role="radio" aria-checked={lang === 'ru'} className={lang === 'ru' ? 'on' : ''} onClick={() => updateProfile({ lang: 'ru' })}>RU</button>
    </div>
  );
}

function LangIconButton({ lang }) {
  const next = lang === 'ru' ? 'en' : 'ru';
  return (
    <button className="icon-btn theme-icon-btn lang-icon-btn" onClick={() => updateProfile({ lang: next })} title={next === 'ru' ? 'Русский' : 'English'} aria-label={next === 'ru' ? 'Switch to Russian' : 'Switch to English'}>
      {lang === 'ru' ? 'RU' : 'EN'}
    </button>
  );
}

function ThemeIconButton({ theme }) {
  const t = useT();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button className="icon-btn theme-icon-btn" onClick={() => setTheme(next)} title={t(next === 'light' ? 'Switch to light mode' : 'Switch to dark mode')} aria-label={t(next === 'light' ? 'Switch to light mode' : 'Switch to dark mode')}>
      {theme === 'dark' ? <Icon.sun /> : <Icon.moon />}
    </button>
  );
}

function UserChip({ user, onNavigate }) {
  const t = useT();
  return (
    <div className="user-chip">
      <button className="user-chip-main" onClick={onNavigate} title={t('Settings')}>
        <Avatar user={user} size={34} />
        <span className="user-chip-text"><b>{user.name}</b><small>{user.email}</small></span>
      </button>
      <button className="icon-btn" onClick={logout} title={t('Sign out')} aria-label={t('Sign out')}><Icon.logout /></button>
    </div>
  );
}

function SyncPill() {
  const t = useT();
  const error = useStore((s) => s.sync.error);
  if (!error) return null;
  return <div className="sync-pill" role="status">{t(error === 'offline' ? 'Offline. Changes will be saved when you reconnect.' : 'Could not save the last change.')}</div>;
}

// Chooses what to show: loading, sign-in, or the app. Theme and language apply everywhere (including sign-in).
export default function App() {
  const phase = useStore((s) => s.phase);
  const profile = useStore((s) => s.profile);
  const theme = resolveTheme(profile);
  const t = useT();
  const route = useRoute();
  // After signing in from #/login or #/signup, land on the dashboard.
  useEffect(() => { if (phase === 'ready' && (route.name === 'login' || route.name === 'signup')) go('dashboard'); }, [phase, route.name]);
  useEffect(() => { document.documentElement.lang = profile.lang || 'en'; }, [profile.lang]);
  useEffect(() => { applyTheme(theme); }, [theme]);
  useEffect(() => {
    if (profile.theme || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const on = () => applyTheme(mq.matches ? 'light' : 'dark');
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, [profile.theme]);

  if (phase === 'boot') return <div className="splash"><BrandMark /><div className="spinner" aria-label={t('Loading')} /></div>;
  if (phase === 'offline') {
    return (
      <div className="splash" style={{ flexDirection: 'column', gap: 14, textAlign: 'center', padding: 24 }}>
        <BrandMark />
        <h3 style={{ margin: 0 }}>{t('Cannot reach the server')}</h3>
        <p className="muted" style={{ margin: 0 }}>{t('Check your connection and try again.')}</p>
        <button className="btn btn-gold" onClick={() => initAuth()}>{t('Try again')}</button>
      </div>
    );
  }
  if (phase === 'anon') {
    if (route.name === 'login' || route.name === 'signup') return <Auth initialMode={route.name === 'signup' ? 'register' : 'login'} />;
    return <Landing />;
  }
  return <Shell />;
}

function Shell() {
  const route = useRoute();
  const profile = useStore((s) => s.profile);
  const user = useStore((s) => s.user);
  const theme = resolveTheme(profile);
  const inProgress = useStore((s) => s.sessions.filter((x) => x.status === 'in_progress' && x.config.mode !== 'retry').length);
  const mistakes = useStore((s) => Object.keys(s.mistakes).length);
  const overview = useOverview();
  const badges = { progress: inProgress, mistakes, homework: user.role === 'student' ? overview?.openHomework || 0 : 0 };
  useEffect(() => {
    if (user.role !== 'student') return undefined;
    refreshOverview(true);
    const tick = () => { if (!document.hidden) refreshOverview(); };
    const id = setInterval(tick, 120000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); clearOverview(); };
  }, [user.id, user.role]);
  const [more, setMore] = useState(false);
  const t = useT();
  const lang = profile.lang || 'en';
  useEffect(() => { setMore(false); }, [route.name]);

  // Full-screen test views (Bluebook-like, no navigation chrome)
  if (route.name === 'test') return <TestRunner id={route.param} />;
  if (route.name === 'retry') return <SecondChance id={route.param} />;

  const pages = {
    dashboard: <Dashboard />, practice: <Practice />, progress: <InProgress />, bank: <QuestionBank />,
    mistakes: <Mistakes />, analytics: <Analytics />, tutor: <Tutor id={route.param} query={route.query} />, settings: <Settings />,
    classes: <Classes id={route.param} />,
    results: <Results id={route.param} />,
    admin: user.role === 'admin' ? <Admin /> : <Dashboard />,
  };
  const isActive = (id) => route.name === id || (route.name === 'results' && id === 'practice');
  const navItems = NAV.filter((n) => !n.admin || user.role === 'admin');
  const moreItems = navItems.filter((n) => !TABS.includes(n.id));
  const moreBadge = moreItems.reduce((a, n) => a + (n.badge ? badges[n.badge] : 0), 0);

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <BrandMark />
          <div className="brand-name">Raven <span>SAT</span></div>
        </div>
        {navItems.map((n) => (
          <button key={n.id} className={`nav-btn ${isActive(n.id) ? 'active' : ''}`} onClick={() => go(n.id)} title={t(n.label)} aria-current={isActive(n.id) ? 'page' : undefined}>
            <n.icon />
            <span className="nav-label">{t(n.label)}</span>
            {n.badge && badges[n.badge] > 0 && <span className="nav-badge">{badges[n.badge]}</span>}
          </button>
        ))}
        <div className="sidebar-foot">
          <UserChip user={user} onNavigate={() => go('settings')} />
          <ThemeSwitch theme={theme} />
          <LangSwitch lang={lang} />
          <ThemeIconButton theme={theme} />
          <LangIconButton lang={lang} />
          <div className="foot-note">{t('Digital SAT · Reading & Writing · Math')}</div>
        </div>
      </aside>

      <header className="mobile-top">
        <div className="brand"><BrandMark /><div className="brand-name">Raven <span>SAT</span></div></div>
        <div className="spacer" />
        <LangIconButton lang={lang} />
        <ThemeIconButton theme={theme} />
        <button className="icon-btn" onClick={() => go('settings')} aria-label={t('Settings')} style={{ padding: 0, overflow: 'hidden' }}><Avatar user={user} size={40} /></button>
      </header>

      <main className="main">
        {route.name !== 'tutor' && <Raven />}
        <Suspense fallback={<div className="page"><div className="spinner" /></div>}>{pages[route.name] || <Dashboard />}</Suspense>
      </main>

      <nav className="tabbar" aria-label={t('Main')}>
        {TABS.map((id) => {
          const n = NAV.find((x) => x.id === id);
          return (
            <button key={id} className={`tab ${isActive(id) ? 'active' : ''}`} onClick={() => go(id)} aria-current={isActive(id) ? 'page' : undefined}>
              <n.icon />{t(n.short || n.label)}
            </button>
          );
        })}
        <button className={`tab ${moreItems.some((n) => isActive(n.id)) ? 'active' : ''}`} onClick={() => setMore(true)} aria-haspopup="dialog">
          <Icon.more />{t('More')}
          {moreBadge > 0 && <span className="nav-badge">{moreBadge}</span>}
        </button>
      </nav>

      {more && (
        <div className="sheet" onClick={() => setMore(false)}>
          <div className="sheet-panel" role="dialog" aria-label={t('More')} onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" />
            {moreItems.map((n) => (
              <button key={n.id} className={`nav-btn ${isActive(n.id) ? 'active' : ''}`} onClick={() => go(n.id)}>
                <n.icon />
                <span>{t(n.label)}</span>
                {n.badge && badges[n.badge] > 0 && <span className="nav-badge">{badges[n.badge]}</span>}
              </button>
            ))}
            <ThemeSwitch theme={theme} />
            <LangSwitch lang={lang} />
            <button className="nav-btn" onClick={logout}><Icon.logout /><span>{t('Sign out')}</span></button>
          </div>
        </div>
      )}
      <SyncPill />
    </div>
  );
}
