import { useState } from 'react';
import { useStore, createSession, getState } from '../store';
import { filterQuestions } from '../data/bank';
import { go } from '../router';
import { makeRng } from '../data/rng';
import photo2 from '../assets/student-2.jpg';
import { useT } from '../i18n';

const ORDER = { hard: 0, medium: 1, easy: 2 };

function Seg({ value, onChange, options }) {
  const t = useT();
  return (
    <div className="seg">
      {options.map(([v, l]) => <button key={v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{t(l)}</button>)}
    </div>
  );
}

export function buildTest(cfg) {
  const st = getState();
  const rng = makeRng('t' + Date.now());
  const pick = (section, n) => {
    let pool = filterQuestions({ section, region: cfg.region, source: cfg.source, difficulty: cfg.level === 'all' || cfg.level === 'hard-easy' ? 'all' : cfg.level });
    // Prefer questions the student hasn't seen yet.
    const fresh = pool.filter((q) => !st.attempts[q.id]);
    if (fresh.length >= n) pool = fresh;
    let chosen = rng.sample(pool, n);
    if (cfg.level === 'hard-easy') {
      // ensure a spread across levels, then order from hardest to easiest
      const by = { hard: [], medium: [], easy: [] };
      rng.shuffle(pool).forEach((q) => by[q.difficulty].push(q));
      const third = Math.ceil(n / 3);
      chosen = [...by.hard.slice(0, third), ...by.medium.slice(0, third), ...by.easy.slice(0, n - 2 * third)];
      chosen.sort((a, b) => ORDER[a.difficulty] - ORDER[b.difficulty]);
    }
    return chosen;
  };
  let qs = [];
  if (cfg.section === 'full') qs = [...pick('rw', cfg.rwCount), ...pick('math', cfg.mathCount)];
  else qs = pick(cfg.section, cfg.count);
  return qs.map((q) => q.id);
}

const PRESETS = [
  { title: 'Full-length practice', desc: 'Reading & Writing 54 + Math 44 · 2 h 14 min', cfg: { section: 'full', rwCount: 54, mathCount: 44, minutes: 134 } },
  { title: 'Half test', desc: 'One module each · 27 + 22 questions · 67 min', cfg: { section: 'full', rwCount: 27, mathCount: 22, minutes: 67 } },
  { title: 'Reading & Writing module', desc: '27 questions · 32 min', cfg: { section: 'rw', count: 27, minutes: 32 } },
  { title: 'Math module', desc: '22 questions · 35 min', cfg: { section: 'math', count: 22, minutes: 35 } },
];

export default function Practice() {
  const t = useT();
  const profile = useStore((s) => s.profile);
  const [level, setLevel] = useState('hard-easy');
  const [source, setSource] = useState('all');
  const [region, setRegion] = useState(profile.region || 'US');
  const [timed, setTimed] = useState(true);
  const [custom, setCustom] = useState({ section: 'rw', count: 10 });

  const start = (base, title) => {
    const cfg = { ...base, level, source, region, timed, title };
    const qids = buildTest(cfg);
    if (!qids.length) { alert(t('No questions match these filters.')); return; }
    const id = createSession({ ...cfg, minutes: timed ? base.minutes : null }, qids);
    go('test/' + id);
  };

  const levelName = t({ 'hard-easy': 'Hard → Easy', all: 'Mixed', hard: 'Hard', medium: 'Medium', easy: 'Easy' }[level]);
  const sourceName = t({ all: 'Mixed sources', toptier: 'Top Tier', dsat: 'DSAT', bluebook: 'Bluebook' }[source]);

  return (
    <div className="page">
      <section className="banner">
        <div className="banner-copy">
          <p className="eyebrow">{t('Practice')}</p>
          <h1 className="title">{t('Practice tests')}</h1>
          <p className="subtitle">{t('Bluebook-style tests built from the question bank. Save and exit at any point.')}</p>
        </div>
        <img src={photo2} alt={t('Student at a desk')} />
      </section>

      <div className="card" style={{ display: 'grid', gap: 18 }}>
        <div className="toolbar" style={{ margin: 0 }}>
          <div className="field"><label>{t('Difficulty')}</label>
            <Seg value={level} onChange={setLevel} options={[['hard-easy', 'Hard → Easy'], ['hard', 'Hard'], ['medium', 'Medium'], ['easy', 'Easy'], ['all', 'Mixed']]} />
          </div>
          <div className="field"><label>{t('Source')}</label>
            <Seg value={source} onChange={setSource} options={[['all', 'Mixed'], ['toptier', 'Top Tier'], ['dsat', 'DSAT'], ['bluebook', 'Bluebook']]} />
          </div>
          <div className="field"><label>{t('Test form')}</label>
            <Seg value={region} onChange={setRegion} options={[['US', 'US'], ['Asia', 'Asian'], ['all', 'Both']]} />
          </div>
          <div className="field"><label>{t('Timer')}</label>
            <Seg value={timed ? 'on' : 'off'} onChange={(v) => setTimed(v === 'on')} options={[['on', 'Timed'], ['off', 'Untimed']]} />
          </div>
        </div>
      </div>

      <h2 className="section">{t('Test formats')}</h2>
      <div className="grid g4">
        {PRESETS.map((p) => (
          <div key={p.title} className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <h3>{t(p.title)}</h3>
            <div className="muted" style={{ flex: 1, marginBottom: 16 }}>{t(p.desc)}</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
              <span className="chip gold">{levelName}</span><span className="chip">{sourceName}</span>
            </div>
            <button className="btn btn-gold" onClick={() => start(p.cfg, `${t(p.title)} · ${levelName}`)}>{t('Start')}</button>
          </div>
        ))}
      </div>

      <h2 className="section">{t('Quick drill')}</h2>
      <div className="card" style={{ display: 'flex', gap: 18, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div className="field"><label>{t('Section')}</label>
          <Seg value={custom.section} onChange={(v) => setCustom({ ...custom, section: v })} options={[['rw', 'Reading & Writing'], ['math', 'Math']]} />
        </div>
        <div className="field"><label>{t('Questions')}</label>
          <Seg value={String(custom.count)} onChange={(v) => setCustom({ ...custom, count: Number(v) })} options={[['5', '5'], ['10', '10'], ['15', '15'], ['20', '20']]} />
        </div>
        <button className="btn btn-gold" onClick={() => start({ ...custom, minutes: Math.round(custom.count * (custom.section === 'rw' ? 1.2 : 1.6)) }, t(custom.section === 'rw' ? 'R&W drill · {n} {q}' : 'Math drill · {n} {q}', { n: custom.count, q: t.n(custom.count, 'question') }))}>{t('Start drill')}</button>
      </div>
    </div>
  );
}
