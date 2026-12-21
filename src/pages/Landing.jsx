import { BANK_SIZE } from '../data/taxonomy';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { go } from '../router';
import { useStore, updateProfile, setTheme, resolveTheme } from '../store';
import { COPY, fill } from './landingCopy';
import '../landing.css';

// ---------- small pieces ----------
const RAVEN = 'M4 23 L11 11 L19 7 L28 10.5 L22 13 L20.5 18.5 L14 24.5 L7 26.5 Z';

function Raven({ size = 30, flat, id }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      {!flat && <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity="0.85" /><stop offset="0.5" stopColor="currentColor" /><stop offset="1" stopColor="currentColor" /></linearGradient></defs>}
      <path d={RAVEN} fill={flat ? 'currentColor' : `url(#${id})`} />
      {!flat && <circle cx="20.6" cy="10.4" r="1.3" fill="var(--l-bg)" />}
    </svg>
  );
}

const Svg = ({ size = 16, children, stroke = 'currentColor', w = 2, ...rest }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>{children}</svg>
);
const Check = ({ color = 'var(--l-accent)', size = 18 }) => <Svg size={size} stroke={color} w={2.2}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>;
const Cross = () => <Svg stroke="var(--l-bad)" w={2.4}><path d="M6 6l12 12M18 6L6 18" /></Svg>;
const Bookmark = ({ size = 13 }) => <Svg size={size}><path d="M6 3h12v18l-6-4-6 4z" /></Svg>;

function Ring({ size, stroke, value, label, sub, id }) {
  return (
    <div className="ld-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 120 120">
        <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity="0.85" /><stop offset="1" stopColor="currentColor" /></linearGradient></defs>
        <circle cx="60" cy="60" r="54" fill="none" stroke="var(--l-surface2)" strokeWidth={stroke} />
        <circle className="ld-ring-fill" cx="60" cy="60" r="54" fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray="339.3" strokeDashoffset={339.3 * (1 - value)} />
      </svg>
      <div className="ld-ring-label"><span className="ld-disp ld-tab" style={{ fontSize: size * 0.23 }}>{label}</span><span style={{ fontSize: size > 115 ? 11 : 10, color: 'var(--l-text3)' }}>{sub}</span></div>
    </div>
  );
}

// Adds .ld-in to every .ld-reveal element once it scrolls into view.
function useReveal(root, deps) {
  useEffect(() => {
    const els = root.current?.querySelectorAll('.ld-reveal:not(.ld-in)') || [];
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('ld-in')); return undefined; }
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting || en.boundingClientRect.top < 0) { en.target.classList.add('ld-in'); io.unobserve(en.target); }
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

// Eased 0→1 progress that starts when `el` becomes visible.
function useCountUp(el, ms = 1600) {
  const [p, setP] = useState(0);
  useEffect(() => {
    if (!el.current) return undefined;
    let raf;
    const run = () => {
      const start = performance.now();
      const tick = (now) => { const x = Math.min(1, (now - start) / ms); setP(1 - Math.pow(1 - x, 3)); if (x < 1) raf = requestAnimationFrame(tick); };
      raf = requestAnimationFrame(tick);
    };
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) { setP(1); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting || e.boundingClientRect.top < 0) { run(); io.disconnect(); } }, { threshold: 0.4 });
    io.observe(el.current);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [el, ms]);
  return p;
}

// ---------- page ----------
export default function Landing({ demo }) {
  const profile = useStore((s) => s.profile);
  const lang = profile.lang === 'ru' ? 'ru' : 'en';
  const theme = resolveTheme(profile);
  const c = COPY[lang];
  const root = useRef(null);
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [stats, setStats] = useState({ questions: BANK_SIZE, skills: 26, domains: 8 });
  const nf = (n) => n.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US');
  const vars = { q: nf(stats.questions), s: stats.skills, d: stats.domains };

  useEffect(() => {
    document.title = lang === 'ru' ? 'Raven SAT — тренируйся как в день экзамена' : "Raven SAT — Practice like it's test day";
    return () => { document.title = 'Raven SAT'; };
  }, [lang]);
  useEffect(() => {
    api.get('/public/stats', { auth: false }).then((s) => { if (s?.questions) setStats(s); }).catch(() => {});
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    if (!menu) return undefined;
    const esc = (e) => e.key === 'Escape' && setMenu(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [menu]);
  useReveal(root, [lang]);
  useEffect(() => {
    if (!demo) return undefined;
    const raf = requestAnimationFrame(() => document.getElementById('demo')?.scrollIntoView());
    return () => cancelAnimationFrame(raf);
  }, [demo]);

  const scrollTo = (id) => {
    setMenu(false);
    const el = document.getElementById(id);
    if (!el) return;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: 'smooth' });
  };
  const navItems = [['features', c.nav.features], ['how', c.nav.how], ['classroom', c.nav.classroom], ['faq', c.nav.faq]];
  const Lang = ({ long }) => (
    <div className="ld-segs" role="group" aria-label="Language">
      <button className={`ld-seg ${lang === 'en' ? 'on' : ''}`} aria-pressed={lang === 'en'} onClick={() => updateProfile({ lang: 'en' })}>{long ? 'English' : 'EN'}</button>
      <button className={`ld-seg ${lang === 'ru' ? 'on' : ''}`} aria-pressed={lang === 'ru'} onClick={() => updateProfile({ lang: 'ru' })}>{long ? 'Русский' : 'RU'}</button>
    </div>
  );
  const ThemeBtn = () => (
    <button className="ld-iconbtn" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label={c.theme} title={c.theme}>
      {theme === 'light'
        ? <Svg size={18} w={1.8}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></Svg>
        : <Svg size={18} w={1.8}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></Svg>}
    </button>
  );

  return (
    <div className="ld" ref={root} lang={lang}>
      {/* 1. Header */}
      <header className={`ld-header ${scrolled || menu ? 'scrolled' : ''}`}>
        <div className="ld-wrap ld-header-in">
          <button className="ld-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Raven SAT">
            <Raven id="lg-h" />
            <span className="ld-disp">Raven <span style={{ color: 'var(--l-accent)' }}>SAT</span></span>
          </button>
          <nav className="ld-nav ld-hide-sm" aria-label="Main">
            {navItems.map(([id, label]) => <button key={id} className="ld-navlink" onClick={() => scrollTo(id)}>{label}</button>)}
          </nav>
          <div className="ld-actions">
            <div className="ld-hide-sm"><Lang /></div>
            <div className="ld-hide-sm"><ThemeBtn /></div>
            <button className="ld-btn ld-btn-ghost ld-btn-sm ld-hide-sm" onClick={() => go('login')}>{c.signIn}</button>
            <button className="ld-btn ld-btn-primary ld-btn-sm" onClick={() => go('signup')}><span className="ld-cta-long">{c.startFree}</span><span className="ld-cta-short">{c.startShort}</span></button>
            <button className="ld-iconbtn ld-menu-btn" onClick={() => setMenu((m) => !m)} aria-label={c.menu} aria-expanded={menu}>
              {menu ? <Svg size={18} w={1.8}><path d="M6 6l12 12M18 6L6 18" /></Svg> : <Svg size={18} w={1.8}><path d="M4 7h16M4 12h16M4 17h16" /></Svg>}
            </button>
          </div>
        </div>
      </header>
      {menu && (
        <div className="ld-sheet" role="dialog" aria-label={c.menu}>
          {navItems.map(([id, label]) => <button key={id} className="ld-navlink" onClick={() => scrollTo(id)}>{label}</button>)}
          <div className="ld-sheet-row"><Lang /><ThemeBtn /></div>
          <div className="ld-sheet-row">
            <button className="ld-btn ld-btn-ghost" onClick={() => go('login')}>{c.signIn}</button>
            <button className="ld-btn ld-btn-primary" onClick={() => go('signup')}>{c.startFree}</button>
          </div>
        </div>
      )}

      <main>
        <Hero c={c} vars={vars} scrollTo={scrollTo} />
        <Stats c={c} stats={stats} nf={nf} />
        <Features c={c} vars={vars} />
        <How c={c} />
        <Runner c={c} lang={lang} />
        <Classroom c={c} lang={lang} />
        <Pricing c={c} vars={vars} scrollTo={scrollTo} />
        <Faq c={c} />
        <Final c={c} />
      </main>

      {/* Footer */}
      <footer className="ld-footer">
        <div className="ld-wrap" style={{ display: 'flex', flexDirection: 'column', gap: 48 }}>
          <div className="ld-foot">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 320 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Raven size={26} flat /><span className="ld-disp" style={{ fontSize: 18 }}>Raven SAT</span></div>
              <p style={{ fontSize: 14, color: 'var(--l-text2)' }}>{c.footer.about}</p>
            </div>
            <div className="ld-foot-col"><b>{c.footer.product}</b>{navItems.map(([id, label]) => <button key={id} className="ld-navlink" onClick={() => scrollTo(id)}>{label}</button>)}</div>
            <div className="ld-foot-col"><b>{c.footer.account}</b><button className="ld-navlink" onClick={() => go('login')}>{c.signIn}</button><button className="ld-navlink" onClick={() => go('signup')}>{c.footer.create}</button></div>
            <div className="ld-foot-col"><b>{c.footer.language}</b><Lang long /></div>
          </div>
          <div className="ld-legal"><span>© {new Date().getFullYear()} Raven SAT</span><span>{c.footer.legal}</span></div>
        </div>
      </footer>
    </div>
  );
}

// ---------- sections ----------
function Hero({ c, vars, scrollTo }) {
  const m = c.mock;
  return (
    <section className="ld-hero" id="top">
      <div className="ld-wrap ld-hero-grid">
        <div className="ld-hero-copy">
          <span className="ld-chip accent ld-r1" style={{ alignSelf: 'flex-start' }}>
            <Svg size={14}><path d="M12 3l2.6 5.6L20 9.3l-4 3.9 1 5.8-5-2.8-5 2.8 1-5.8-4-3.9 5.4-.7z" /></Svg>{c.hero.chip}
          </span>
          <h1 className="ld-disp ld-r2">{c.hero.h1a}<em className="ld-serif ld-accent-grad">{c.hero.h1b}</em></h1>
          <p className="ld-hero-sub ld-r3">{fill(c.hero.sub, vars)}</p>
          <div className="ld-cta-row ld-r3">
            <button className="ld-btn ld-btn-primary" onClick={() => go('signup')}>{c.startFree}</button>
            <button className="ld-btn ld-btn-ghost" onClick={() => scrollTo('demo')}>{c.hero.how}<Svg><path d="M5 12h14M13 6l6 6-6 6" /></Svg></button>
          </div>
          <p className="ld-trust ld-tab ld-r4">{c.hero.trust.map((x, i) => <span key={i}>{i > 0 && <i>·</i>}{fill(x, vars)}</span>)}</p>
        </div>

        <div className="ld-mock ld-r4">
          <div className="ld-glow" aria-hidden="true" />
          <div className="ld-laptop" aria-hidden="true">
            <div className="ld-laptop-frame">
              <div className="ld-screen">
                <div className="ld-screen-bar">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Raven size={18} flat /><span style={{ fontSize: 13, fontWeight: 600 }}>{m.dashboard}</span></div>
                  <div style={{ display: 'flex', gap: 14, fontSize: 12, color: 'var(--l-text3)' }}>{m.tabs.map((x) => <span key={x}>{x}</span>)}</div>
                  <div className="ld-av" style={{ width: 26, height: 26, fontSize: 11 }}>A</div>
                </div>
                <div className="ld-screen-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 13, color: 'var(--l-text3)' }}>{m.greet}</div>
                      <div className="ld-disp" style={{ fontSize: 26, marginTop: 4 }}>{m.aim} <span className="ld-accent-grad ld-tab">1500</span></div>
                    </div>
                    <span className="ld-chip accent sm">{m.fullTest}</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.1fr) minmax(0,1fr)', gap: 12 }}>
                    <div className="ld-mini" style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 16 }}>
                      <Ring size={120} stroke={9} value={0.862} label="1380" sub={m.latest} id="lg-r1" />
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 }}>
                        <div><div style={{ color: 'var(--l-text3)' }}>{m.rw}</div><div className="ld-tab" style={{ fontWeight: 600, fontSize: 15 }}>680</div></div>
                        <div><div style={{ color: 'var(--l-text3)' }}>{m.math}</div><div className="ld-tab" style={{ fontWeight: 600, fontSize: 15 }}>700</div></div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div className="ld-mini"><div className="ld-disp ld-tab" style={{ fontSize: 28 }}>92</div><div style={{ fontSize: 12, color: 'var(--l-text3)' }}>{m.daysUntil}</div></div>
                      <div className="ld-mini">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span style={{ fontSize: 13, fontWeight: 600 }}>{m.streak}</span><span style={{ color: 'var(--l-accent)', fontSize: 13 }}>●</span></div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', gap: 5, marginTop: 10 }}>
                          {Array.from({ length: 7 }, (_, i) => <span key={i} style={{ height: 8, borderRadius: 4, background: i === 6 ? 'var(--l-accent2)' : 'var(--l-accent)' }} />)}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="ld-mini" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <div style={{ fontSize: 13 }}><span style={{ color: 'var(--l-text3)' }}>{m.weakest}</span> · <span style={{ fontWeight: 600 }}>{m.weakSkill}</span></div>
                    <span style={{ height: 28, padding: '0 14px', borderRadius: 980, background: 'var(--l-accent)', color: 'var(--l-onAccent)', fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap' }}>{m.drill}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="ld-laptop-base" />
          </div>

          <div className="ld-phone" aria-hidden="true">
            <div className="ld-phone-frame">
              <div className="ld-phone-screen">
                <div style={{ width: 60, height: 18, borderRadius: 980, background: '#000', border: '1px solid var(--l-line)' }} />
                <div style={{ fontSize: 11, color: 'var(--l-text3)', alignSelf: 'flex-start' }}>{m.greet}</div>
                <div className="ld-disp" style={{ fontSize: 17, alignSelf: 'flex-start' }}>{m.aim} <span className="ld-accent-grad">1500</span></div>
                <Ring size={112} stroke={10} value={0.862} label="1380" sub={m.latest} id="lg-r2" />
                <div style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div className="ld-mini" style={{ borderRadius: 14, padding: 10 }}><div className="ld-disp ld-tab" style={{ fontSize: 18 }}>92</div><div style={{ fontSize: 10, color: 'var(--l-text3)' }}>{m.daysLeft}</div></div>
                  <div className="ld-mini" style={{ borderRadius: 14, padding: 10 }}><div className="ld-disp ld-tab" style={{ fontSize: 18, color: 'var(--l-accent)' }}>7</div><div style={{ fontSize: 10, color: 'var(--l-text3)' }}>{m.dayStreak}</div></div>
                </div>
                <div style={{ width: '100%', height: 34, borderRadius: 980, background: 'var(--l-accent)', color: 'var(--l-onAccent)', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 'auto' }}>{m.cont}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Stats({ c, stats, nf }) {
  const ref = useRef(null);
  const p = useCountUp(ref);
  const mins = Math.round(134 * p);
  const ru = c === COPY.ru;
  const time = ru ? `${Math.floor(mins / 60)} ч ${mins % 60} мин` : `${Math.floor(mins / 60)} h ${mins % 60} min`;
  const items = [
    [nf(Math.round(stats.questions * p)), true],
    [Math.round(stats.skills * p)],
    [time],
    [`400–${Math.round(400 + 1200 * p)}`],
  ];
  return (
    <section className="ld-band" ref={ref}>
      <div className="ld-wrap ld-stats">
        {items.map(([v, gold], i) => (
          <div key={i} className={`ld-stat ld-reveal d${i}`}>
            <b className={`ld-disp ld-tab ${gold ? 'ld-accent-grad' : ''}`}>{v}</b>
            <span>{fill(c.stats[i], { d: stats.domains })}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Features({ c, vars }) {
  const f = c.features;
  const marked = new Set([5, 12]);
  const bars = [91, 88, 82, 79, 76, 71, 68, 63];
  return (
    <section className="ld-sec" id="features">
      <div className="ld-wrap" style={{ display: 'flex', flexDirection: 'column', gap: 56 }}>
        <div className="ld-head ld-reveal">
          <span className="ld-eyebrow">{f.eyebrow}</span>
          <h2 className="ld-disp ld-h2">{f.h2}</h2>
          <p className="ld-lead">{f.lead}</p>
        </div>

        <div className="ld-bento">
          <div className="ld-card ld-s7 ld-reveal">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><h3 className="ld-disp">{f.tests.h}</h3><p>{f.tests.p}</p></div>
            <div className="ld-inset" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13, color: 'var(--l-text2)' }}>{f.tests.module}</span>
                <span className="ld-tab" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 32, padding: '0 14px', borderRadius: 980, background: 'var(--l-surface2)', fontWeight: 600, fontSize: 15 }}>
                  <Svg size={14}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></Svg>32:00</span>
                <span className="ld-chip accent" style={{ height: 32 }}><Bookmark />{f.tests.mark}</span>
              </div>
              <div className="ld-nav-grid">
                {Array.from({ length: 27 }, (_, i) => {
                  const n = i + 1;
                  const cls = n === 9 ? 'cur' : marked.has(n) ? 'mark' : n < 9 ? 'done' : '';
                  return <span key={n} className={`ld-nsq ld-tab ${cls}`}>{n}</span>;
                })}
              </div>
              <div className="ld-legend">
                <span><i style={{ background: 'var(--l-surface2)' }} />{f.tests.legend[0]}</span>
                <span><i style={{ border: '1.5px solid var(--l-accent)' }} />{f.tests.legend[1]}</span>
                <span><i style={{ background: 'var(--l-accentSoft)', border: '1px solid var(--l-accentLine)' }} />{f.tests.legend[2]}</span>
              </div>
            </div>
          </div>

          <div className="ld-card ld-s5 ld-reveal d1">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><h3 className="ld-disp">{f.bank.h}</h3><p>{fill(f.bank.p, vars)}</p></div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{f.bank.domains.map((d, i) => <span key={d} className={`ld-chip ${i === 0 || i === 4 ? 'accent' : ''}`}>{d}</span>)}</div>
            <div style={{ display: 'flex', gap: 8, paddingTop: 18, borderTop: '1px solid var(--l-line)', marginTop: 'auto', flexWrap: 'wrap' }}>
              {f.bank.levels.map((l, i) => <span key={l} className={`ld-chip ${i ? 'accent' : ''}`}>{l}</span>)}
              <span className="ld-tab" style={{ marginLeft: 'auto', fontSize: 13, color: 'var(--l-text3)', alignSelf: 'center' }}>{f.bank.match}</span>
            </div>
          </div>

          <div className="ld-card ld-s4 ld-reveal">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><h3 className="ld-disp">{f.mistakes.h}</h3><p>{f.mistakes.p}</p></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {f.mistakes.rows.map(([name, tag], i) => (
                <div key={name} className="ld-mrow">
                  {i < 2 ? <Cross /> : <Check color="var(--l-good)" size={16} />}
                  <span>{name}</span>
                  <span style={{ fontSize: 12, color: i < 2 ? 'var(--l-text3)' : 'var(--l-good)', fontWeight: i < 2 ? 400 : 600 }}>{tag}</span>
                </div>
              ))}
            </div>
            <span style={{ height: 44, borderRadius: 980, background: 'var(--l-accentSoft)', border: '1px solid var(--l-accentLine)', color: 'var(--l-accentText)', fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 'auto' }}>
              <Svg size={15}><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" /></Svg>{f.mistakes.retry}</span>
          </div>

          <div className="ld-card ld-s8 ld-reveal d1">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 420 }}><h3 className="ld-disp">{f.analytics.h}</h3><p>{f.analytics.p}</p></div>
              <span className="ld-chip accent ld-tab">{f.analytics.gain}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 28 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {f.analytics.skills.map((label, i) => (
                  <div key={label} className="ld-bar-row">
                    <span>{label}</span>
                    <span className="ld-bar"><i style={{ '--w': `${bars[i]}%`, background: bars[i] >= 75 ? 'var(--l-accent)' : 'var(--l-text3)', transitionDelay: `${i * 60}ms` }} /></span>
                    <span className="ld-tab" style={{ textAlign: 'right', fontWeight: 600 }}>{bars[i]}%</span>
                  </div>
                ))}
              </div>
              <div className="ld-inset" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span style={{ color: 'var(--l-text3)' }}>{f.analytics.history}</span><span className="ld-tab" style={{ fontWeight: 600, color: 'var(--l-accent)' }}>1380</span></div>
                <svg viewBox="0 0 320 124" width="100%" role="img" aria-label="Score history rising from 1180 to 1380 over six tests">
                  <defs><linearGradient id="lg-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity="0.35" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
                  <path d="M10 98 L70 78 L130 66 L190 50 L250 34 L310 18 L310 120 L10 120 Z" fill="url(#lg-a)" />
                  <polyline points="10,98 70,78 130,66 190,50 250,34 310,18" fill="none" stroke="var(--l-accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                  <circle cx="310" cy="18" r="5" fill="var(--l-accent)" stroke="var(--l-bg)" strokeWidth="2" />
                </svg>
                <div className="ld-tab" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--l-text3)' }}><span>{f.analytics.t1}</span><span>{f.analytics.t6}</span></div>
              </div>
            </div>
          </div>

          <div className="ld-card ld-s7 ld-reveal">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><h3 className="ld-disp">{f.tutor.h}</h3><p>{f.tutor.p}</p></div>
            <div className="ld-inset" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="ld-bubble-me">
                <span style={{ width: 34, height: 34, borderRadius: 8, background: 'var(--l-surface)', border: '1px solid var(--l-line)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
                  <Svg stroke="var(--l-text2)" w={1.8}><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="1.5" /><path d="M21 16l-5-5-8 8" /></Svg></span>
                {f.tutor.q}
              </div>
              <div style={{ alignSelf: 'flex-start', maxWidth: '86%', display: 'flex', gap: 10 }}>
                <span className="ld-av" style={{ width: 30, height: 30, fontSize: 12 }}>R</span>
                <div className="ld-bubble-ai">
                  <span>{f.tutor.start} <span className="ld-tab" style={{ fontWeight: 600 }}>3x + 7 = 19</span>.</span>
                  <span><b style={{ color: 'var(--l-accent)' }}>{f.tutor.step} 1.</b> {f.tutor.s1} <span className="ld-tab" style={{ fontWeight: 600 }}>3x = 12</span></span>
                  <span><b style={{ color: 'var(--l-accent)' }}>{f.tutor.step} 2.</b> {f.tutor.s2} <span className="ld-tab" style={{ fontWeight: 600 }}>x = 4</span></span>
                </div>
              </div>
              <div className="ld-ask">
                <Svg size={18} w={1.8}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></Svg>
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.tutor.ask}</span>
                <span className="ld-chip">EN · RU</span>
              </div>
            </div>
          </div>

          <div className="ld-card ld-s5 ld-reveal d1">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><h3 className="ld-disp">{f.sync.h}</h3><p>{f.sync.p}</p></div>
            <div className="ld-inset" style={{ flex: 1, minHeight: 150, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
              <svg width="76" height="56" viewBox="0 0 76 56" fill="none" stroke="var(--l-text2)" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="10" y="4" width="56" height="38" rx="4" /><path d="M2 48h72" /></svg>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 44, height: 44, borderRadius: 980, background: 'var(--l-accentSoft)', border: '1px solid var(--l-accentLine)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Svg size={20} stroke="var(--l-accent)"><path d="M7 18a5 5 0 0 1-.6-10A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z" /><path d="M9.5 13.5l2 2 3.5-4" /></Svg></span>
                <span style={{ fontSize: 11, color: 'var(--l-text3)' }}>{f.sync.synced}</span>
              </div>
              <svg width="32" height="56" viewBox="0 0 32 56" fill="none" stroke="var(--l-text2)" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="2" y="2" width="28" height="52" rx="6" /><path d="M12 48h8" /></svg>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{f.sync.chips.map((x) => <span key={x} className="ld-chip">{x}</span>)}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

function How({ c }) {
  return (
    <section className="ld-sec ld-band" id="how" style={{ paddingTop: 120, paddingBottom: 120 }}>
      <div className="ld-wrap" style={{ display: 'flex', flexDirection: 'column', gap: 56 }}>
        <div className="ld-head center ld-reveal">
          <span className="ld-eyebrow">{c.how.eyebrow}</span>
          <h2 className="ld-disp ld-h2">{c.how.h2}</h2>
        </div>
        <div className="ld-steps">
          {c.how.steps.map(([h, p], i) => (
            <div key={h} className={`ld-card ld-reveal d${i} ${i === 2 ? 'accent' : ''}`}>
              <span className="ld-disp ld-accent-grad ld-tab" style={{ fontSize: 48 }}>0{i + 1}</span>
              <h3 className="ld-disp">{h}</h3>
              <p>{p}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const samples = [
  {
    text: "Common ravens are often called clever, but researchers have long struggled to say what that cleverness looks like in practice. In one set of experiments, ravens were offered a tool they could not use right away alongside a small, immediate treat. Many birds passed up the treat, kept the tool, and later traded it for a larger reward. To some scientists, the choice suggests that ravens can set aside an impulse in favor of a plan.",
    prompt: 'Which choice best states the main idea of the text?',
    choices: [
      'Ravens prefer tools to food in most situations.',
      'Some ravens appear able to delay a reward in order to plan ahead.',
      'Researchers agree on a single definition of animal intelligence.',
      'Ravens learn to use tools faster than other birds do.',
    ],
    answer: 1,
  },
  {
    text: 'Researchers expected the ravens to favor the immediate reward. ______ many of the birds chose the tool that would help them obtain a larger reward later.',
    prompt: 'Which choice completes the text with the most logical transition?',
    choices: ['For instance,', 'Similarly,', 'As a result,', 'However,'],
    answer: 3,
  },
  {
    text: 'In a second experiment, 32 ravens each chose between a tool and a treat. The number that chose the tool was three times the number that chose the treat.',
    prompt: 'How many ravens chose the tool?',
    choices: ['8', '16', '24', '28'],
    answer: 2,
  },
];

function Runner({ c, lang }) {
  const r = c.runner;
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const ref = useRef(null);
  const sample = samples[index];
  const pick = answers[index];
  const right = pick === sample.answer;
  const correct = samples.filter((s, i) => answers[i] === s.answer).length;
  const complete = Object.keys(answers).length === samples.length;
  const navigate = (i) => {
    setIndex(i);
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ block: 'start' });
  };
  return (
    <section className="ld-sec" id="demo">
      <div className="ld-wrap" style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
        <div className="ld-reveal ld-head">
          <span className="ld-eyebrow">{r.eyebrow}</span>
          <h2 className="ld-disp ld-h2">{r.h2a}<em className="ld-serif">{r.h2b}</em></h2>
          <p style={{ color: 'var(--l-text2)', fontSize: 18 }}>{r.lead}</p>
        </div>
        <div className="ld-runner-card ld-reveal" ref={ref} tabIndex={-1} style={{ scrollMarginTop: 80 }}>
          <div className="ld-runner-top">
            {r.subjects.map((label, i) => <button key={i} className={'ld-btn ld-btn-sm ' + (index === i ? 'ld-btn-primary' : 'ld-btn-ghost')}
              aria-pressed={index === i} onClick={() => setIndex(i)}>{label}</button>)}
          </div>
          <div className="ld-runner">
            <div lang="en"><p className="ld-serif ld-passage">{sample.text}</p></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <p lang="en" style={{ fontSize: 17, fontWeight: 500 }}>{sample.prompt}</p>
              <div lang="en" style={{ display: 'flex', flexDirection: 'column', gap: 10 }} role="group" aria-label={sample.prompt}>
                {sample.choices.map((txt, i) => (
                  <button key={i} type="button" aria-pressed={pick === i} className={'ld-choice ' + (pick === i ? right ? 'ok' : 'no' : '')}
                    onClick={() => setAnswers({ ...answers, [index]: i })}>
                    <span className="ld-letter">{'ABCD'[i]}</span>{txt}
                  </button>
                ))}
              </div>
              {pick != null && <p role="status" lang={lang} style={{ fontSize: 15, color: right ? 'var(--l-good)' : 'var(--l-text2)' }}>
                {right ? r.right : r.wrong} {r.feedback[index]}
              </p>}
            </div>
          </div>
          <div className="ld-runner-foot">
            <span aria-live="polite">{correct} / 3 {r.correct}</span>
            <div style={{ display: 'flex', gap: 8 }}>
              {index > 0 && <button className="ld-btn ld-btn-ghost ld-btn-sm" onClick={() => navigate(index - 1)}>{r.back}</button>}
              {complete ? <button className="ld-btn ld-btn-primary ld-btn-sm" onClick={() => go('signup')}>{c.startFree}</button>
                : <button className="ld-btn ld-btn-primary ld-btn-sm" onClick={() => navigate(index < 2 ? index + 1 : samples.findIndex((_, i) => answers[i] == null))}>{r.next}</button>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const STUDENTS = [
  ['DR', 'Dilnoza R.', 1450, 'done', ['Geometry & Trig']],
  ['TK', 'Timur K.', 1320, 'done', ['Boundaries', 'Advanced Math']],
  ['SM', 'Sofia M.', 1280, 'progress', ['Words in Context']],
  ['JA', 'Jasur A.', 1190, 'notStarted', ['Linear equations', 'Transitions']],
];

function Classroom({ c, lang }) {
  const k = c.classroom;
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState(null); // null | busy | ok | invalid | failed
  const submit = async (e) => {
    e.preventDefault();
    if (status === 'busy') return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setStatus('invalid'); return; }
    setStatus('busy');
    try { await api.post('/waitlist', { email: email.trim(), lang }, { auth: false }); setStatus('ok'); setEmail(''); }
    catch (err) { setStatus(err instanceof ApiError && err.status === 422 ? 'invalid' : 'failed'); }
  };
  const statusColor = { done: 'var(--l-good)', progress: 'var(--l-accentText)', notStarted: 'var(--l-text3)' };
  return (
    <section className="ld-sec ld-band" id="classroom">
      <div className="ld-wrap" style={{ display: 'flex', flexDirection: 'column', gap: 48 }}>
        <div className="ld-head ld-reveal">
          <span className="ld-chip accent" style={{ alignSelf: 'flex-start' }}>{k.soon}</span>
          <h2 className="ld-disp ld-h2">{k.h2}</h2>
          <p className="ld-lead">{k.lead}</p>
        </div>

        <div className="ld-card ld-reveal" style={{ padding: 20 }} aria-hidden="true">
          <div className="ld-cls">
            <div className="ld-classes" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="ld-hide-sm" style={{ fontSize: 12, fontWeight: 600, color: 'var(--l-text3)', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '6px 10px' }}>{k.yours}</span>
              {k.classes.map(([n, s], i) => <div key={n} className={`ld-class ${i === 0 ? 'on' : ''}`}><b>{n}</b><small style={i === 0 ? { color: 'var(--l-text2)' } : undefined}>{s}</small></div>)}
              <span className="ld-hide-sm" style={{ marginTop: 4, height: 40, borderRadius: 980, border: '1px dashed var(--l-line)', color: 'var(--l-text2)', fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{k.newClass}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
              <div className="ld-inset" style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '18px 20px', flexWrap: 'wrap' }}>
                <span style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--l-accentSoft)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
                  <Svg size={20} stroke="var(--l-accent)" w={1.8}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></Svg></span>
                <div style={{ flex: 1, minWidth: 160 }}><div style={{ fontSize: 16, fontWeight: 600 }}>{k.assignment}</div><div className="ld-tab" style={{ fontSize: 13, color: 'var(--l-text2)' }}>{k.submitted}</div></div>
                <div style={{ width: 160, height: 8, borderRadius: 4, background: 'var(--l-surface2)', overflow: 'hidden' }}><div style={{ width: '75%', height: '100%', background: 'var(--l-accent)', borderRadius: 4 }} /></div>
              </div>
              <div className="ld-gb-wrap">
                <table className="ld-gb">
                  <thead><tr>{k.cols.map((h, i) => <th key={h} scope="col" style={{ width: ['32%', '16%', '18%', '34%'][i] }}>{h}</th>)}</tr></thead>
                  <tbody>
                    {STUDENTS.map(([ini, name, score, st, weak]) => (
                      <tr key={name}>
                        <th scope="row"><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className="ld-av" style={{ width: 30, height: 30, fontSize: 11 }}>{ini}</span>{name}</div></th>
                        <td className="ld-tab" style={{ fontWeight: 600 }}>{score}</td>
                        <td><span style={{ color: statusColor[st], fontWeight: 600 }}>{k[st]}</span></td>
                        <td><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{weak.map((w) => <span key={w} className="ld-chip sm">{w}</span>)}</div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <form className="ld-waitlist ld-reveal" id="waitlist" onSubmit={submit} noValidate>
          <label htmlFor="wl-email">{k.form}</label>
          <div className="ld-waitlist-row">
            <input id="wl-email" className="ld-input" type="email" autoComplete="email" placeholder={k.placeholder} value={email}
              onChange={(e) => { setEmail(e.target.value); if (status && status !== 'busy') setStatus(null); }} aria-invalid={status === 'invalid'} />
            <button type="submit" className="ld-btn ld-btn-primary" disabled={status === 'busy'}>{k.join}</button>
          </div>
          {status === 'ok' && <p className="ld-note ok" role="status"><Check color="var(--l-good)" size={14} /> {k.joined}</p>}
          {status === 'invalid' && <p className="ld-note err" role="alert">{k.invalid}</p>}
          {status === 'failed' && <p className="ld-note err" role="alert">{k.failed}</p>}
        </form>
      </div>
    </section>
  );
}

function Pricing({ c, vars, scrollTo }) {
  const p = c.pricing;
  return (
    <section className="ld-sec">
      <div className="ld-wrap ld-price">
        <div className="ld-card accent ld-price-hi ld-reveal">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><span className="ld-eyebrow">{p.students}</span><span className="ld-chip accent">{p.beta}</span></div>
          <div><h3 className="ld-disp">{p.free}</h3><p style={{ marginTop: 8, fontSize: 17 }}>{p.freeSub}</p></div>
          <div className="ld-checks">{p.items.map((x) => <span key={x}><Check />{fill(x, vars)}</span>)}</div>
          <button className="ld-btn ld-btn-primary" style={{ alignSelf: 'flex-start' }} onClick={() => go('signup')}>{c.startFree}</button>
        </div>
        <div className="ld-card ld-reveal d1">
          <span className="ld-eyebrow">{p.schools}</span>
          <div><h3 className="ld-disp">{p.classroom}</h3><p style={{ marginTop: 8, fontSize: 17 }}>{p.classroomSub}</p></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 16, color: 'var(--l-text2)', flex: 1 }}>{p.classroomItems.map((x) => <span key={x}>{x}</span>)}</div>
          <button className="ld-btn ld-btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => { scrollTo('classroom'); setTimeout(() => document.getElementById('wl-email')?.focus({ preventScroll: true }), 600); }}>{p.contact}</button>
        </div>
      </div>
    </section>
  );
}

function Faq({ c }) {
  const [open, setOpen] = useState(0);
  return (
    <section className="ld-sec ld-band" id="faq" style={{ paddingTop: 120, paddingBottom: 120, borderBottom: 0 }}>
      <div className="ld-wrap" style={{ maxWidth: 860, display: 'flex', flexDirection: 'column', gap: 40 }}>
        <div className="ld-head ld-reveal"><span className="ld-eyebrow">{c.faq.eyebrow}</span><h2 className="ld-disp ld-h2">{c.faq.h2}</h2></div>
        <div className="ld-faq ld-reveal">
          {c.faq.items.map(([q, a], i) => (
            <div key={i} className={`ld-faq-item ${open === i ? 'open' : ''}`}>
              <button className="ld-faqq" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i} aria-controls={`faq-${i}`}>
                <span>{q}</span>
                <span className="ld-faq-plus"><Svg size={14} w={2.2}><path d="M12 5v14M5 12h14" /></Svg></span>
              </button>
              <div className="ld-faqa" id={`faq-${i}`} role="region"><div><p>{a}</p></div></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Final({ c }) {
  const f = c.final;
  return (
    <section className="ld-final ld-sec" id="start">
      <div className="ld-final-glow" aria-hidden="true" />
      <div className="ld-wrap ld-reveal">
        <Raven size={96} id="lg-c" />
        <h2 className="ld-disp">{f.a}<span className="ld-accent-grad ld-tab">1500</span>{f.b}<em className="ld-serif">{f.c}</em></h2>
        <p style={{ color: '#a1a1a6', fontSize: 19, maxWidth: 520 }}>{f.sub}</p>
        <button className="ld-btn ld-btn-primary ld-btn-lg" onClick={() => go('signup')}>{f.cta}</button>
      </div>
    </section>
  );
}
