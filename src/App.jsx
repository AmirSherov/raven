import { useRoute, go } from './router';
import { useStore } from './store';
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
import Tutor from './pages/Tutor';
import Settings from './pages/Settings';

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: Icon.dashboard },
  { id: 'practice', label: 'Practice Tests', icon: Icon.practice },
  { id: 'progress', label: 'In Progress', icon: Icon.progress, badge: 'progress' },
  { id: 'bank', label: 'Question Bank', icon: Icon.bank },
  { id: 'mistakes', label: 'Mistakes', icon: Icon.mistakes, badge: 'mistakes' },
  { id: 'analytics', label: 'Strengths & Weaknesses', icon: Icon.analytics },
  { id: 'tutor', label: 'AI Tutor', icon: Icon.tutor },
  { id: 'settings', label: 'Settings', icon: Icon.settings },
];

export default function App() {
  const route = useRoute();
  const inProgress = useStore((s) => s.sessions.filter((x) => x.status === 'in_progress' && x.config.mode !== 'retry').length);
  const mistakes = useStore((s) => Object.keys(s.mistakes).length);
  const badges = { progress: inProgress, mistakes };

  // Full-screen test views (Bluebook-like, no sidebar)
  if (route.name === 'test') return <TestRunner id={route.param} />;
  if (route.name === 'retry') return <SecondChance id={route.param} />;

  const pages = {
    dashboard: <Dashboard />, practice: <Practice />, progress: <InProgress />, bank: <QuestionBank />,
    mistakes: <Mistakes />, analytics: <Analytics />, tutor: <Tutor />, settings: <Settings />,
    results: <Results id={route.param} />,
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <svg width="22" height="22" viewBox="0 0 64 64"><path d="M10 42c7-2 11-9 15-15 3-5 8-9 14-9 3 0 5 1 7 3l6 1-6 3c0 9-6 17-16 19l-4 7-2-6c-5 0-9-1-14-3z" fill="#d4af37" /></svg>
          </div>
          <div className="brand-name">Raven <span>SAT</span></div>
        </div>
        {NAV.map((n) => (
          <button key={n.id} className={`nav-btn ${route.name === n.id || (route.name === 'results' && n.id === 'practice') ? 'active' : ''}`} onClick={() => go(n.id)}>
            <n.icon />
            {n.label}
            {n.badge && badges[n.badge] > 0 && <span className="nav-badge">{badges[n.badge]}</span>}
          </button>
        ))}
        <div className="sidebar-foot">Digital SAT · Reading & Writing · Math</div>
      </aside>
      <main className="main">
        <Raven />
        {pages[route.name] || <Dashboard />}
      </main>
    </div>
  );
}
