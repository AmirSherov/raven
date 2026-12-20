// Bluebook-style test tools: Desmos graphing calculator, SAT reference sheet, passage highlighter.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { Icon } from './Icons';

// ---------------------------------------------------------------- Desmos
let desmosPromise = null;
function loadDesmos() {
  if (window.Desmos) return Promise.resolve(window.Desmos);
  if (desmosPromise) return desmosPromise;
  desmosPromise = fetch('/api/public/config').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    .then((cfg) => new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = `https://www.desmos.com/api/v1.10/calculator.js?apiKey=${encodeURIComponent(cfg.desmosKey || '10c87f61c9274c6287cd8217a7c5d323')}`;
      s.async = true;
      s.onload = () => (window.Desmos ? resolve(window.Desmos) : reject(new Error('Desmos did not load')));
      s.onerror = () => reject(new Error('Desmos did not load'));
      document.head.appendChild(s);
    }));
  desmosPromise.catch(() => { desmosPromise = null; });
  return desmosPromise;
}

const calcStates = new Map(); // session id → saved Desmos state, so the graph survives closing the panel

/** Floating, draggable Desmos panel (kept mounted while the test is open so nothing is lost). */
export function DesmosPanel({ open, onClose, sessionId }) {
  const t = useT();
  const host = useRef(null);
  const calc = useRef(null);
  const panel = useRef(null);
  const [err, setErr] = useState('');
  const [mode, setMode] = useState('graphing');
  const [big, setBig] = useState(false);
  const [pos, setPos] = useState(null);

  useEffect(() => {
    if (!open || calc.current) return undefined;
    let dead = false;
    loadDesmos().then((Desmos) => {
      if (dead || !host.current) return;
      const opts = { keypad: true, expressions: true, settingsMenu: true, zoomButtons: true, border: false, autosize: true, language: document.documentElement.lang === 'ru' ? 'ru' : 'en' };
      calc.current = mode === 'scientific' ? Desmos.ScientificCalculator(host.current, opts) : Desmos.GraphingCalculator(host.current, opts);
      const saved = calcStates.get(sessionId + mode);
      if (saved) try { calc.current.setState(saved); } catch { /* old state */ }
    }).catch((e) => setErr(e.message));
    return () => { dead = true; };
  }, [open, mode, sessionId]);

  useEffect(() => () => {
    if (calc.current) { try { calcStates.set(sessionId + mode, calc.current.getState()); } catch { /* ignore */ } calc.current.destroy(); calc.current = null; }
  }, [mode, sessionId]);
  useEffect(() => { if (open) calc.current?.resize?.(); }, [open, big]);

  const switchMode = (m) => {
    if (m === mode) return;
    if (calc.current) { try { calcStates.set(sessionId + mode, calc.current.getState()); } catch { /* ignore */ } calc.current.destroy(); calc.current = null; }
    setMode(m);
  };

  const drag = (e) => {
    if (e.button !== 0 || window.innerWidth < 760 || e.target.closest('button')) return;
    const r = panel.current.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = (ev) => setPos({ x: Math.max(0, Math.min(window.innerWidth - 120, ev.clientX - dx)), y: Math.max(56, Math.min(window.innerHeight - 60, ev.clientY - dy)) });
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <div ref={panel} className={`tool-panel desmos ${big ? 'big' : ''}`} hidden={!open} role="dialog" aria-label={t('Calculator')}
      style={pos ? { left: pos.x, top: pos.y, right: 'auto' } : undefined}>
      <div className="tool-head" onPointerDown={drag}>
        <b>{t('Calculator')}</b>
        <div className="seg seg-sm" role="radiogroup" aria-label={t('Calculator type')}>
          <button className={mode === 'graphing' ? 'on' : ''} onClick={() => switchMode('graphing')}>{t('Graphing')}</button>
          <button className={mode === 'scientific' ? 'on' : ''} onClick={() => switchMode('scientific')}>{t('Scientific')}</button>
        </div>
        <span className="spacer" />
        <button className="icon-btn" onClick={() => setBig(!big)} aria-label={t(big ? 'Collapse' : 'Expand')} title={t(big ? 'Collapse' : 'Expand')}><Icon.more /></button>
        <button className="icon-btn" onClick={onClose} aria-label={t('Close')}><Icon.close /></button>
      </div>
      <div className="desmos-host" ref={host}>
        {err && <div className="empty"><h3>{t('Calculator unavailable')}</h3><p>{t('Desmos could not be loaded. Check your connection.')}</p></div>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Reference sheet
function Fig({ children, label }) {
  return <figure className="ref-fig"><svg viewBox="0 0 120 80" aria-hidden="true">{children}</svg><figcaption>{label}</figcaption></figure>;
}

export function ReferenceSheet({ open, onClose }) {
  const t = useT();
  if (!open) return null;
  const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 };
  return (
    <div className="tool-panel reference" role="dialog" aria-label={t('Reference sheet')}>
      <div className="tool-head"><b>{t('Reference')}</b><span className="spacer" /><button className="icon-btn" onClick={onClose} aria-label={t('Close')}><Icon.close /></button></div>
      <div className="ref-body">
        <div className="ref-grid">
          <Fig label={<>A = πr²<br />C = 2πr</>}><circle cx="60" cy="40" r="28" {...s} /><path d="M60 40h28" {...s} /><text x="70" y="36" fontSize="10" fill="currentColor">r</text></Fig>
          <Fig label="A = ℓw"><rect x="22" y="18" width="76" height="44" {...s} /><text x="56" y="74" fontSize="10" fill="currentColor">ℓ</text><text x="102" y="44" fontSize="10" fill="currentColor">w</text></Fig>
          <Fig label="A = ½bh"><path d="M15 64h90L45 14z" {...s} /><path d="M45 14v50" {...s} strokeDasharray="3 3" /><text x="58" y="76" fontSize="10" fill="currentColor">b</text><text x="48" y="44" fontSize="10" fill="currentColor">h</text></Fig>
          <Fig label="c² = a² + b²"><path d="M25 64h70V18z" {...s} /><text x="56" y="36" fontSize="10" fill="currentColor">c</text><text x="58" y="76" fontSize="10" fill="currentColor">b</text><text x="99" y="44" fontSize="10" fill="currentColor">a</text></Fig>
          <Fig label={<>{t('Special right triangles')}<br />30°–60°–90°: x, x√3, 2x</>}><path d="M20 64h80V18z" {...s} /><text x="24" y="60" fontSize="9" fill="currentColor">30°</text><text x="84" y="28" fontSize="9" fill="currentColor">60°</text></Fig>
          <Fig label="45°–45°–90°: s, s, s√2"><path d="M30 64h56V8z" {...s} /><text x="38" y="60" fontSize="9" fill="currentColor">45°</text><text x="70" y="26" fontSize="9" fill="currentColor">45°</text></Fig>
          <Fig label="V = ℓwh"><path d="M20 30h60v38H20zM20 30l20-16h60L80 30M100 14v38L80 68" {...s} /></Fig>
          <Fig label="V = πr²h"><ellipse cx="60" cy="16" rx="28" ry="8" {...s} /><path d="M32 16v48M88 16v48" {...s} /><path d="M32 64a28 8 0 0 0 56 0" {...s} /></Fig>
          <Fig label="V = 4⁄3 πr³"><circle cx="60" cy="40" r="30" {...s} /><ellipse cx="60" cy="40" rx="30" ry="8" {...s} strokeDasharray="3 3" /></Fig>
          <Fig label="V = ⅓πr²h"><path d="M60 8L32 64M60 8l28 56" {...s} /><ellipse cx="60" cy="64" rx="28" ry="7" {...s} /></Fig>
          <Fig label="V = ⅓ℓwh"><path d="M60 8L24 62h56l20-14zM60 8l40 40M60 8L80 62" {...s} /></Fig>
        </div>
        <ul className="ref-notes">
          <li>{t('The number of degrees of arc in a circle is 360.')}</li>
          <li>{t('The number of radians of arc in a circle is 2π.')}</li>
          <li>{t('The sum of the measures in degrees of the angles of a triangle is 180.')}</li>
        </ul>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Highlighter
const hlKey = (sid) => 'raven-hl-' + sid;
export const loadHighlights = (sid) => { try { return JSON.parse(localStorage.getItem(hlKey(sid))) || {}; } catch { return {}; } };
const saveHighlights = (sid, v) => { try { localStorage.setItem(hlKey(sid), JSON.stringify(v)); } catch { /* ignore */ } };

function merge(ranges) {
  const out = [];
  for (const r of [...ranges].sort((a, b) => a[0] - b[0])) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else out.push([...r]);
  }
  return out;
}

/** Plain-text passage with persistent highlights: select text to highlight it, click a highlight to remove it. */
export function HighlightPassage({ text, sessionId, qid, enabled }) {
  const t = useT();
  const ref = useRef(null);
  const [all, setAll] = useState(() => loadHighlights(sessionId));
  const ranges = all[qid] || [];
  const set = (r) => { const next = { ...all, [qid]: r }; setAll(next); saveHighlights(sessionId, next); };

  const offsetOf = (node, off) => {
    const walker = document.createTreeWalker(ref.current, NodeFilter.SHOW_TEXT);
    let n = 0;
    while (walker.nextNode()) {
      if (walker.currentNode === node) return n + off;
      n += walker.currentNode.textContent.length;
    }
    return null;
  };
  const onUp = () => {
    if (!enabled) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !ref.current.contains(sel.anchorNode) || !ref.current.contains(sel.focusNode)) return;
    let a = offsetOf(sel.anchorNode, sel.anchorOffset), b = offsetOf(sel.focusNode, sel.focusOffset);
    if (a == null || b == null) return;
    if (a > b) [a, b] = [b, a];
    if (b - a < 1) return;
    set(merge([...ranges, [a, b]]));
    sel.removeAllRanges();
  };
  useLayoutEffect(() => { setAll(loadHighlights(sessionId)); }, [sessionId]);

  const parts = [];
  let pos = 0;
  for (const [a, b] of ranges) {
    if (a > pos) parts.push(<span key={pos}>{text.slice(pos, a)}</span>);
    parts.push(<mark key={'m' + a} className="hl" title={t('Click to remove highlight')} onClick={() => set(ranges.filter((r) => r[0] !== a))}>{text.slice(a, b)}</mark>);
    pos = b;
  }
  if (pos < text.length) parts.push(<span key={pos}>{text.slice(pos)}</span>);
  return <div ref={ref} className={`passage ${enabled ? 'hl-on' : ''}`} onMouseUp={onUp} onTouchEnd={onUp}>{parts}</div>;
}
