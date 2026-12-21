import { Pace } from '../components/PracticeInsights';
import Coach from '../components/Coach';
import { useMemo, useState } from 'react';
import { subjects, subjectStats } from '../subjects';
import { go } from '../router';
import { useStore, skillStats, estimateScore } from '../store';
import { useT } from '../i18n';
import { DOMAINS } from '../data/taxonomy';
import { filteredQids, launch } from '../practice';
import { LineChart, Radar, SkillBars } from '../components/Charts';


const SHORT = { info: 'Information & Ideas', craft: 'Craft & Structure', expression: 'Expression of Ideas', conventions: 'Conventions', algebra: 'Algebra', advanced: 'Advanced Math', psda: 'Data Analysis', geo: 'Geometry & Trig' };

export default function Analytics() {
  const t = useT();
  const { attempts, sessions, profile } = useStore();
  const [range, setRange] = useState(0);
  const [series, setSeries] = useState('total');
  const since = useMemo(() => range ? Date.now() - range * 86400000 : 0, [range]);
  const st = useMemo(() => skillStats(Object.fromEntries(
    Object.entries(attempts).filter(([, a]) => !since || a.lastAt >= since)
  )), [attempts, since]);
  const estimate = estimateScore(attempts, sessions);
  const points = sessions.filter((s) => s.status === 'done' && s.finishedAt >= since && s.config.mode !== 'retry'
    && s.qids.length >= 20 && s.score?.rw != null && s.score?.math != null)
    .sort((a, b) => a.finishedAt - b.finishedAt)
    .map((s) => ({ value: s.score[series], label: t.date(s.finishedAt, { month: 'short', day: 'numeric' }) }));
  const summary = subjects.map((s) => ({ ...s, ...subjectStats(s, st) }));

  const skillRows = (d) => d.skills.map((s) => {
    const v = st[s.id];
    return { id: s.id, name: s.name, n: v?.attempted || 0, pct: v?.attempted ? Math.round((v.correct / v.attempted) * 100) : null };
  });
  const domainPct = (d) => {
    let a = 0, c = 0;
    d.skills.forEach((s) => { if (st[s.id]) { a += st[s.id].attempted; c += st[s.id].correct; } });
    return a ? Math.round((c / a) * 100) : null;
  };
  const axes = (section) => DOMAINS.filter((d) => d.section === section).map((d) => ({ short: t(SHORT[d.id]), value: domainPct(d) }));
  const allSkills = DOMAINS.flatMap(skillRows).filter((r) => r.n >= 3);
  const weak = allSkills.filter((r) => r.pct < 75).sort((a, b) => a.pct - b.pct).slice(0, 3);
  const strong = [...allSkills].sort((a, b) => b.pct - a.pct).filter((r) => r.pct >= 75).slice(0, 3);

  const drill = (skill, name) => {
    launch(t('{name} drill', { name: t(name) }), filteredQids({ skill }, 10), { mode: 'skill', timed: false });
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{t("Analytics")}</p>
          <h1 className="title">{t("Strengths & weaknesses")}</h1>
          <p className="subtitle">{t("Your accuracy across every digital SAT domain and skill, based on your latest answer to each question.")}</p>
        </div>
        <Coach />
      </div>

      <div className="card rv-trend">
        <div className="card-head">
          <h3>{t('Score progress')}</h3>
          <div className="seg seg-sm">{[7, 30, 90, 0].map((n) => <button key={n} aria-pressed={range === n} className={range === n ? 'on' : ''} onClick={() => setRange(n)}>{n ? n + t('d') : t('All')}</button>)}</div>
        </div>
        <div className="metric-tabs">
          {[['total', 'Estimated total'], ['rw', 'Reading & Writing'], ['math', 'Math']].map(([key, label]) =>
            <button key={key} aria-pressed={series === key} className={series === key ? 'on' : ''} onClick={() => setSeries(key)}>
              <small>{t(label)}</small><b>{estimate?.[key] ?? '—'}</b>
            </button>)}
        </div>
        <p className="muted">{t('Estimates use all practice. The chart shows completed tests with both sections in the selected period.')}</p>
        {points.length ? <LineChart key={series} points={points} min={series === 'total' ? 400 : 200} max={series === 'total' ? 1600 : 800}
          goal={series === 'total' ? profile.goal : null} goalLabel={t('Goal')} />
          : <button className="btn btn-outline" onClick={() => go('practice')}>{t('Take a test')}</button>}
      </div>
      <Pace sessions={sessions} since={since} />
      <div className="rv-subjects" style={{ margin: '16px 0' }}>
        {summary.map((s) => <button key={s.id} className={'card rv-subject ' + s.id} onClick={() => go('skills/' + s.id)}>
          <span className="grow"><b>{t(s.name)}</b><small>{s.attempted} {t.n(s.attempted, 'question')}</small></span>
          <b style={{ color: 'var(--accent-ink)' }}>{s.pct == null ? '—' : s.pct + '%'}</b>
        </button>)}
      </div>
      <div className="grid g2">
        {['rw', 'math'].map((sec) => (
          <div key={sec} className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <h3 style={{ alignSelf: 'flex-start' }}>{t(sec === 'rw' ? 'Reading & Writing' : 'Math')}</h3>
            <div className="muted" style={{ alignSelf: 'flex-start' }}>{t("Domain mastery")}</div>
            <Radar axes={axes(sec)} />
          </div>
        ))}
      </div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card">
          <h3 className="bad-text">{t("Weak points")}</h3>
          <div className="muted" style={{ marginBottom: 8 }}>{t("Lowest accuracy (min. 3 questions)")}</div>
          {weak.length === 0 && <div className="muted">{t('No skills below 75% with enough practice.')}</div>}
          {weak.map((r) => (
            <div key={r.id} className="row">
              <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{t(r.name)}</div><div className="muted">{r.pct}% · {r.n} {t.n(r.n, 'question')}</div></div>
              <button className="btn btn-primary btn-sm" onClick={() => drill(r.id, r.name)}>{t("Drill 10")}</button>
            </div>
          ))}
        </div>
        <div className="card">
          <h3 className="good-text">{t("Strong points")}</h3>
          <div className="muted" style={{ marginBottom: 8 }}>{t("Highest accuracy")}</div>
          {strong.length === 0 && <div className="muted">{t("Keep practicing to unlock strengths.")}</div>}
          {strong.map((r) => (
            <div key={r.id} className="row">
              <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{t(r.name)}</div><div className="muted">{r.n} {t.n(r.n, 'question')}</div></div>
              <span className="good-text" style={{ fontWeight: 600 }}>{r.pct}%</span>
            </div>
          ))}
        </div>
      </div>

      {DOMAINS.map((d) => (
        <div key={d.id}>
          <h2 className="section">{t(d.name)} <span style={{ color: 'var(--text-3)', fontSize: 15, fontWeight: 500 }}>· {t(d.section === 'rw' ? 'Reading & Writing' : 'Math')}</span></h2>
          <div className="card"><SkillBars rows={skillRows(d)} /></div>
        </div>
      ))}
    </div>
  );
}
