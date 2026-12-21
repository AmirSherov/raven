import { Component, lazy, Suspense, useEffect, useState } from 'react';
import { useRoute, go } from './router';
import { useStore, resolveTheme, setTheme, applyTheme, updateProfile, logout, initAuth } from './store';
import CommandPalette from './components/CommandPalette';
import { Modal } from './components/Modal';
import { launch, smartQids, startDiagnostic } from './practice';
import { useT } from './i18n';
import { Icon } from './components/Icons';
import Dashboard from './pages/Dashboard';
import Skills from './pages/Skills';
import Practice from './pages/Practice';
import TestRunner from './pages/TestRunner';
import Results from './pages/Results';
import SecondChance from './pages/SecondChance';
import InProgress from './pages/InProgress';

import Mistakes from './pages/Mistakes';


import Auth from './pages/Auth';
import Landing from './pages/Landing';

import Saved from './pages/Saved';
import Onboarding from './pages/Onboarding';
import StudyPlan from './pages/StudyPlan';
import { refreshPlan, clearPlan, usePlan, tasksOn, todayIso } from './planState';
import { estimateScore, daysUntil, streak as streakOf } from './store';
import { percentileOf, ordinal } from './pages/Onboarding';
import { useReminders } from './reminders';
import Avatar from './components/Avatar';
import { clearOverview, refreshOverview, useOverview } from './pages/classes/classesState';

import { ExamBanners, ExamGate } from './pages/exams/ExamGate';



const loaders = {
  bank: () => import('./pages/QuestionBank'),
  analytics: () => import('./pages/Analytics'),
  settings: () => import('./pages/Settings'),
  admin: () => import('./pages/Admin'),
  classes: () => import('./pages/Classes'),
  tutor: () => import('./pages/tutor/Tutor'),
};
const QuestionBank = lazy(loaders.bank);
const Analytics = lazy(loaders.analytics);
const Settings = lazy(loaders.settings);
const Admin = lazy(loaders.admin);
const Classes = lazy(loaders.classes);
const Tutor = lazy(loaders.tutor);
function warmPage(id) {
  if (loaders[id] && !navigator.connection?.saveData) loaders[id]().catch(() => {});
}

const NAV = [
  { id: 'dashboard', label: 'Dashboard', short: 'Home', icon: Icon.dashboard, section: 'Home' },
  { id: 'plan', label: 'Study Plan', short: 'Plan', icon: Icon.plan, badge: 'plan', section: 'Home' },
  { id: 'analytics', label: 'Analytics', icon: Icon.analytics, section: 'Home' },
  { id: 'skills', label: 'Skill practice', short: 'Skills', icon: Icon.target, section: 'Learn and practice' },
  { id: 'practice', label: 'Practice Tests', short: 'Practice', icon: Icon.practice, section: 'Learn and practice' },
  { id: 'bank', label: 'Question Bank', short: 'Bank', icon: Icon.bank, section: 'Learn and practice' },
  { id: 'tutor', label: 'AI Tutor', short: 'Tutor', icon: Icon.tutor, section: 'Learn and practice' },
  { id: 'progress', label: 'History', icon: Icon.history, badge: 'progress', section: 'Review and progress' },
  { id: 'mistakes', label: 'Mistakes', icon: Icon.mistakes, badge: 'mistakes', section: 'Review and progress' },
  { id: 'saved', label: 'Saved questions', short: 'Saved', icon: Icon.bookmark, section: 'Review and progress' },
  { id: 'classes', label: 'Classes', short: 'Classes', icon: Icon.users, badge: 'homework', section: 'Review and progress' },
  { id: 'admin', label: 'Admin', icon: Icon.admin, admin: true, section: 'Review and progress' },
  { id: 'settings', label: 'Settings', icon: Icon.settings, section: 'Account', hidden: true },
];

// Phone tab bar: four main destinations + "More".
const TABS = ['dashboard', 'plan', 'skills', 'practice'];
const OPEN_KEY = 'raven-nav-open';

// Sidebar score card: live estimate, percentile and the countdown — always visible, like a status bar.
function ScoreMini({ collapsed, onToggle }) {
  const t = useT();
  const attempts = useStore((s) => s.attempts);
  const sessions = useStore((s) => s.sessions);
  const profile = useStore((s) => s.profile);
  const est = estimateScore(attempts, sessions);
  const days = daysUntil(profile.examDate);
  return (
    <div className="score-mini">
      <button className="score-mini-head" onClick={onToggle} aria-expanded={!collapsed}>
        <span className="eyebrow" style={{ margin: 0 }}>{t('Score estimate')}</span>
        <Icon.chevron style={{ width: 14, transform: collapsed ? 'rotate(90deg)' : 'rotate(-90deg)', transition: 'transform .2s var(--ease-out)' }} />
      </button>
      {est ? (
        <button className="score-mini-body" onClick={() => go('analytics')}>
          <div className="score-mini-total"><b className="tnum">{est.total}</b><span className="muted">{t('Range {a}–{b}', { a: est.low, b: est.high })}</span></div>
          <div className="score-mini-pct"><b className="tnum">{ordinal(t, percentileOf(est.total))}</b><small>{t('percentile')}</small></div>
          {!collapsed && <div className="score-mini-split"><div><small>R&amp;W</small><b className="tnum">{est.rw ?? '—'}</b></div><div><small>{t('Math')}</small><b className="tnum">{est.math ?? '—'}</b></div></div>}
        </button>
      ) : (
        <button className="score-mini-body" onClick={() => startDiagnostic(t('Diagnostic test'))}>
          <div className="muted" style={{ fontSize: 13 }}>{t('Take the 20-question diagnostic to see your estimate.')}</div>
        </button>
      )}
      <div className="score-mini-foot"><Icon.calendar /><span><b className="tnum">{days}</b> {t('days until your SAT')}</span><span className="muted">{t.date(profile.examDate + 'T00:00:00', { month: 'short', day: 'numeric' })}</span></div>
    </div>
  );
}

function BrandMark() {
  return (
    <div className="brand-mark">
      <svg width="20" height="20" viewBox="0 0 64 64"><path d="M10 42c7-2 11-9 15-15 3-5 8-9 14-9 3 0 5 1 7 3l6 1-6 3c0 9-6 17-16 19l-4 7-2-6c-5 0-9-1-14-3z" fill="currentColor" /></svg>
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
class PageBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(prev) {
    if (this.state.failed && prev.route !== this.props.route) this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="page" role="alert"><div className="card">
      <h2>{this.props.ru ? 'Страница не загрузилась' : 'Could not load this page'}</h2>
      <button className="btn btn-primary" onClick={() => location.reload()}>{this.props.ru ? 'Перезагрузить' : 'Reload'}</button>
    </div></div>;
  }
}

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
        <button className="btn btn-primary" onClick={() => initAuth()}>{t('Try again')}</button>
      </div>
    );
  }
  if (phase === 'anon') {
    if (!route.home && route.name !== 'demo') return <Auth initialMode={route.name === 'signup' ? 'register' : 'login'} />;
    return <Landing demo={route.name === 'demo'} />;
  }
  return <PageBoundary route={route} key={route.name === 'exam' ? 'exam' : 'app'} ru={t.lang === 'ru'}><ExamGate route={route}><Shell route={route} /></ExamGate></PageBoundary>;
}

function Shell({ route }) {
  const profile = useStore((s) => s.profile);
  const user = useStore((s) => s.user);
  const theme = resolveTheme(profile);
  const inProgress = useStore((s) => s.sessions.filter((x) => x.status === 'in_progress' && x.config.mode !== 'retry').length);
  const mistakes = useStore((s) => Object.keys(s.mistakes).length);
  const overview = useOverview();
  const plan = usePlan();
  const planData = plan.data;
  const planToday = tasksOn(planData, todayIso()).filter((x) => x.status === 'todo').length;
  const badges = { progress: inProgress, mistakes, homework: user.role === 'student' ? overview?.openHomework || 0 : 0, plan: planToday };
  const [palette, setPalette] = useState(false);
  useEffect(() => {
    const on = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((v) => !v); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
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
  useReminders(plan.data, t);
  useEffect(() => { refreshPlan(true); return () => clearPlan(); }, [user.id]);
  const cur = useStore((s) => streakOf(s.activity));
  const [openGroups, setOpenGroups] = useState(() => { try { return JSON.parse(localStorage.getItem(OPEN_KEY)) || {}; } catch { return {}; } });
  // openGroups[key] === true means collapsed.
  const toggleGroup = (k) => setOpenGroups((o) => { const n = { ...o, [k]: !o[k] }; try { localStorage.setItem(OPEN_KEY, JSON.stringify(n)); } catch { /* ignore */ } return n; });
  const lang = profile.lang || 'en';
  useEffect(() => { setMore(false); setPalette(false); }, [route.name]);

  // New students go through the first-run setup before anything else.
  if (user.role === 'student' && profile.onboarded === false && route.name !== 'test') return <Onboarding />;
  if (route.name === 'onboarding') return <Onboarding />;
  // Full-screen test views (Bluebook-like, no navigation chrome)
  if (route.name === 'test') return <TestRunner key={route.param} id={route.param} />;
  if (route.name === 'retry') return <SecondChance key={route.param} id={route.param} />;

  const navItemsAll = NAV.filter((n) => !n.admin || user.role === 'admin');
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const commands = [
    ...navItemsAll.map((n) => ({ id: 'go-' + n.id, group: t('Go to'), label: t(n.label), icon: n.icon, run: () => go(n.id) })),
    { id: 'smart', group: t('Actions'), label: t('Smart drill · 10 questions'), hint: t('weakest skills'), icon: Icon.bolt, keywords: 'practice drill adaptive', run: () => { if (!launch(t('Smart drill'), smartQids(10), { mode: 'smart' })) go('practice'); } },
    { id: 'full', group: t('Actions'), label: t('Start a full practice test'), icon: Icon.practice, run: () => go('practice') },
    { id: 'mist', group: t('Actions'), label: t('Review mistakes'), icon: Icon.refresh, run: () => go('mistakes') },
    { id: 'theme', group: t('Actions'), label: t(theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'), icon: theme === 'dark' ? Icon.sun : Icon.moon, run: () => setTheme(theme === 'dark' ? 'light' : 'dark') },
    { id: 'lang', group: t('Actions'), label: lang === 'ru' ? 'Switch to English' : 'Переключить на русский', icon: Icon.send, run: () => updateProfile({ lang: lang === 'ru' ? 'en' : 'ru' }) },
    { id: 'out', group: t('Actions'), label: t('Sign out'), icon: Icon.logout, run: logout },
  ];

  const pages = {
    skills: <Skills subjectId={route.param} />, saved: <Saved />, plan: <StudyPlan />,
    dashboard: <Dashboard />, practice: <Practice />, progress: <InProgress />, bank: <QuestionBank />,
    mistakes: <Mistakes />, analytics: <Analytics />, tutor: <Tutor id={route.param} query={route.query} />, settings: <Settings />,
    classes: <Classes id={route.param} />,
    results: <Results id={route.param} />,
    admin: user.role === 'admin' ? <Admin /> : null,
    login: <Dashboard />, signup: <Dashboard />, demo: <Dashboard />,
  };
  const isActive = (id) => route.name === id || (route.name === 'results' && id === 'practice');
  const navItems = NAV.filter((n) => (!n.admin || user.role === 'admin') && !n.hidden);
  const sections = [];
  for (const n of navItems) {
    let sec = sections.find((x) => x[0] === n.section);
    if (!sec) { sec = [n.section, []]; sections.push(sec); }
    sec[1].push(n);
  }
  const navBtn = (n) => (
    <button key={n.id} className={`nav-btn ${isActive(n.id) ? 'active' : ''}`} onMouseEnter={() => warmPage(n.id)} onFocus={() => warmPage(n.id)} onClick={() => go(n.id)} title={t(n.label)} aria-current={isActive(n.id) ? 'page' : undefined}>
      <n.icon />
      <span className="nav-label">{t(n.label)}</span>
      {n.badge && badges[n.badge] > 0 && <span className="nav-badge">{badges[n.badge]}</span>}
    </button>
  );
  const moreItems = [...navItems.filter((n) => !TABS.includes(n.id)), NAV.find((n) => n.id === 'settings')];
  const moreBadge = moreItems.reduce((a, n) => a + (n.badge ? badges[n.badge] : 0), 0);

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <BrandMark />
          <div className="brand-name">Raven <span>SAT</span></div>
        </div>
        <button className="nav-search" onClick={() => setPalette(true)} title={t('Quick actions')} aria-label={t('Quick actions')}>
          <Icon.search /><span className="lbl">{t('Search')}</span><span className="kbd">{isMac ? '⌘K' : 'Ctrl K'}</span>
        </button>
        <div className="sidebar-scroll">
          {sections.map(([section, items]) => (
            <div key={section}>
              <div className="nav-section">{t(section)}</div>
              {items.map(navBtn)}
            </div>
          ))}
          {user.role === 'student' && <ScoreMini collapsed={!!openGroups.score} onToggle={() => toggleGroup('score')} />}
        </div>
        <div className="sidebar-foot">
          {user.role === 'student' && (
            <button className={`streak-pill ${cur ? 'on' : ''}`} onClick={() => go('analytics')}>
              <Icon.fire /><b>{t('{n}-day streak', { n: cur })}</b><span className="muted">{cur ? t('keep it going') : t('start today')}</span>
            </button>
          )}
          <div className="foot-row">
            <button className="foot-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Icon.sun /> : <Icon.moon />}{t('Theme')}</button>
            <button className="foot-btn" onClick={() => updateProfile({ lang: lang === 'ru' ? 'en' : 'ru' })}>{lang === 'ru' ? 'EN' : 'RU'}</button>
            <button className={`foot-btn ${route.name === 'settings' ? 'active' : ''}`} onClick={() => go('settings')}><Icon.settings />{t('Settings')}</button>
          </div>
          <UserChip user={user} onNavigate={() => go('settings')} />
          <ThemeIconButton theme={theme} />
          <LangIconButton lang={lang} />
        </div>
      </aside>

      <header className="mobile-top">
        <div className="brand"><BrandMark /><div className="brand-name">Raven <span>SAT</span></div></div>
        <div className="spacer" />
        <button className="icon-btn" onClick={() => setPalette(true)} aria-label={t('Quick actions')}><Icon.search /></button>
        <LangIconButton lang={lang} />
        <ThemeIconButton theme={theme} />
        <button className="icon-btn" onClick={() => go('settings')} aria-label={t('Settings')} style={{ padding: 0, overflow: 'hidden' }}><Avatar user={user} size={40} /></button>
      </header>

      <main className="main" tabIndex={-1}>
        {user.role === 'student' && ['dashboard', 'classes', 'plan', 'progress'].includes(route.name) && <ExamBanners route={route} />}
        <Suspense fallback={<div className="page"><div className="spinner" /></div>}>{pages[route.name] || <div className="page"><div className="empty">
          <h1>{route.name === 'admin' ? (t.lang === 'ru' ? 'Нет доступа' : 'Access denied') : (t.lang === 'ru' ? 'Страница не найдена' : 'Page not found')}</h1>
          <button className="btn btn-primary" onClick={() => go('dashboard')}>{t('Dashboard')}</button>
        </div></div>}</Suspense>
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

      <Modal open={more} onClose={() => setMore(false)} variant="sheet" label={t('More')}>
        <div className="more-sheet">
          {moreItems.map((n) => (
            <button key={n.id} className={`nav-btn ${isActive(n.id) ? 'active' : ''}`} onMouseEnter={() => warmPage(n.id)} onFocus={() => warmPage(n.id)} onClick={() => go(n.id)}>
              <n.icon />
              <span>{t(n.label)}</span>
              {n.badge && badges[n.badge] > 0 && <span className="nav-badge">{badges[n.badge]}</span>}
            </button>
          ))}
          <ThemeSwitch theme={theme} />
          <LangSwitch lang={lang} />
          <button className="nav-btn" onClick={logout}><Icon.logout /><span>{t('Sign out')}</span></button>
        </div>
      </Modal>
      <SyncPill />
      <CommandPalette open={palette} onClose={() => setPalette(false)} items={commands} />
    </div>
  );
}
