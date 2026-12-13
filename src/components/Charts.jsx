import { useState } from 'react';
import { useT } from '../i18n';

const GOLD = '#d4af37';

// Score-over-time line chart with a goal line.
export function LineChart({ points, goal, goalLabel = 'Goal', height = 220, min = 400, max = 1600 }) {
  const [hover, setHover] = useState(null);
  const W = 640, H = height, pl = 44, pr = 16, pt = 14, pb = 28;
  const iw = W - pl - pr, ih = H - pt - pb;
  const x = (i) => pl + (points.length <= 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v) => pt + ih - ((v - min) / (max - min)) * ih;
  const ticks = [];
  for (let v = min; v <= max; v += (max - min) / 4) ticks.push(v);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join(' ');
  const area = points.length ? `${d} L${x(points.length - 1)},${pt + ih} L${x(0)},${pt + ih} Z` : '';
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Score progress">
      <defs>
        <linearGradient id="lc-fill" x1="0" y1="0" x2="0" y2="1">
          <stop className="c-stop" offset="0" stopColor={GOLD} stopOpacity="0.28" />
          <stop className="c-stop" offset="1" stopColor={GOLD} stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pl} x2={W - pr} y1={y(t)} y2={y(t)} className="c-grid" stroke="rgba(255,255,255,0.07)" />
          <text x={pl - 8} y={y(t) + 4} textAnchor="end">{Math.round(t)}</text>
        </g>
      ))}
      {goal && (
        <g>
          <line x1={pl} x2={W - pr} y1={y(goal)} y2={y(goal)} className="c-gold" stroke={GOLD} strokeDasharray="5 5" strokeOpacity="0.7" />
          <text x={W - pr} y={y(goal) - 6} textAnchor="end" className="c-gold-text">{goalLabel} {goal}</text>
        </g>
      )}
      {points.length > 0 && <path d={area} fill="url(#lc-fill)" />}
      {points.length > 0 && <path className="c-gold" d={d} fill="none" stroke={GOLD} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
      {points.map((p, i) => (
        <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
          <circle cx={x(i)} cy={y(p.value)} r="12" fill="transparent" />
          <circle cx={x(i)} cy={y(p.value)} r={hover === i ? 5.5 : 4} className="c-dot" fill="#000" stroke={GOLD} strokeWidth="2" />
        </g>
      ))}
      {points.length > 0 && [0, points.length - 1].filter((v, k, a) => a.indexOf(v) === k).map((i) => (
        <text key={'l' + i} x={x(i)} y={H - 8} textAnchor={i === 0 && points.length > 1 ? 'start' : 'end'}>{points[i].label}</text>
      ))}
      {hover !== null && points[hover] && (
        <g transform={`translate(${Math.min(x(hover), W - 130)},${Math.max(y(points[hover].value) - 46, 4)})`}>
          <rect width="120" height="36" rx="8" className="c-tip" fill="#1c1c1e" stroke="rgba(255,255,255,0.14)" />
          <text x="10" y="15" className="strong">{points[hover].value}</text>
          <text x="10" y="29">{points[hover].label}</text>
        </g>
      )}
    </svg>
  );
}

// Horizontal accuracy bars per skill, colored by strength.
export function SkillBars({ rows }) {
  const t = useT();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {rows.map((r) => {
        const color = r.pct == null ? 'var(--track)' : r.pct >= 75 ? 'var(--good)' : r.pct >= 50 ? 'var(--gold)' : 'var(--bad)';
        return (
          <div key={r.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
              <span>{t(r.name)}</span>
              <span style={{ color: 'var(--text-2)' }}>{r.pct == null ? t('Not started') : t('{pct}% · {n} answered', { pct: r.pct, n: r.n })}</span>
            </div>
            <div className="progress"><span style={{ width: `${r.pct ?? 0}%`, background: color }} /></div>
          </div>
        );
      })}
    </div>
  );
}

// Radar chart of domain mastery.
export function Radar({ axes, size = 320 }) {
  const c = size / 2, R = size / 2 - 58;
  const n = axes.length;
  const pt = (i, v) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return [c + Math.cos(a) * R * v, c + Math.sin(a) * R * v];
  };
  const poly = axes.map((ax, i) => pt(i, (ax.value ?? 0) / 100).join(',')).join(' ');
  return (
    <svg className="chart" viewBox={`-70 0 ${size + 140} ${size}`} width="100%" style={{ maxWidth: size + 140 }} role="img" aria-label="Domain mastery">
      {[0.25, 0.5, 0.75, 1].map((r) => (
        <polygon key={r} points={axes.map((_, i) => pt(i, r).join(',')).join(' ')} fill="none" className="c-grid" stroke="rgba(255,255,255,0.08)" />
      ))}
      {axes.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} className="c-grid" stroke="rgba(255,255,255,0.08)" />; })}
      <polygon className="c-gold" points={poly} fill="rgba(212,175,55,0.22)" stroke={GOLD} strokeWidth="2" strokeLinejoin="round" />
      {axes.map((ax, i) => { const [x, y] = pt(i, (ax.value ?? 0) / 100); return <circle key={'p' + i} cx={x} cy={y} r="3.5" className="c-gold-fill" fill={GOLD} />; })}
      {axes.map((ax, i) => {
        const [x, y] = pt(i, 1.2);
        return (
          <text key={'t' + i} x={x} y={y} textAnchor={Math.abs(x - c) < 10 ? 'middle' : x > c ? 'start' : 'end'} dominantBaseline="middle">
            <tspan x={x} dy="-0.4em">{ax.short}</tspan>
            <tspan x={x} dy="1.2em" className="strong">{ax.value == null ? '—' : ax.value + '%'}</tspan>
          </text>
        );
      })}
    </svg>
  );
}

// Activity ring (Apple Fitness style).
export function Ring({ value, max, size = 120, stroke = 12, label, sub }) {
  const r = (size - stroke) / 2, C = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, max ? value / max : 0));
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg className="ring" width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} className="c-track" stroke="#2c2c2e" strokeWidth={stroke} fill="none" />
        <circle className="c-gold" cx={size / 2} cy={size / 2} r={r} stroke={GOLD} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - pct)} style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.4,0,0.6,1)' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: size / 4.4, lineHeight: 1 }}>{label}</div>
          {sub && <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 4 }}>{sub}</div>}
        </div>
      </div>
    </div>
  );
}

// 12-week activity heatmap for streaks.
export function Heatmap({ activity, weeks = 16 }) {
  const set = new Set(activity);
  const cells = [];
  const end = new Date();
  const start = new Date(end); start.setDate(end.getDate() - (weeks * 7 - 1) - end.getDay());
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const k = d.toISOString().slice(0, 10);
    cells.push(<span key={k} className={set.has(k) ? 'on' : ''} title={k} />);
  }
  return <div className="heat">{cells}</div>;
}
