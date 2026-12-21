import { useMemo, useState } from 'react';
import { useStore, createSession, getState } from '../store';
import { practiceForms } from '../data/practiceForms';
import { allQuestions, filterQuestions } from '../data/bank';
import { go } from '../router';
import { makeRng } from '../data/rng';
import photo2 from '../assets/student-2.jpg';
import { useT } from '../i18n';
import { DOMAINS } from '../data/taxonomy';
import { Icon } from '../components/Icons';
import { filteredQids, launch, minutesFor, smartQids, weakSkills, startDiagnostic } from '../practice';
import { skillIndex } from '../data/taxonomy';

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

export const PRESETS = [
  { title: 'Full-length practice', desc: 'Reading & Writing 54 + Math 44 · 2 h 14 min', cfg: { section: 'full', rwCount: 54, mathCount: 44, minutes: 134 } },
  { title: 'Half test', desc: 'One module each · 27 + 22 questions · 67 min', cfg: { section: 'full', rwCount: 27, mathCount: 22, minutes: 67 } },
  { title: 'Reading & Writing module', desc: '27 questions · 32 min', cfg: { section: 'rw', count: 27, minutes: 32 } },
  { title: 'Math module', desc: '22 questions · 35 min', cfg: { section: 'math', count: 22, minutes: 35 } },
];

export default function Practice() {
  const t = useT();
  const profile = useStore((s) => s.profile);
  const sessions = useStore((s) => s.sessions);
  const questions = allQuestions();
  const forms = useMemo(() => practiceForms(questions), [questions]);
  const [level, setLevel] = useState('hard-easy');
  const [source, setSource] = useState('all');
  const [region, setRegion] = useState(profile.region || 'US');
  const [timed, setTimed] = useState(true);
  const [custom, setCustom] = useState({ section: 'rw', count: 10, domain: 'all', skill: 'all', difficulty: 'all' });
  const [smart, setSmart] = useState({ section: 'all', count: 10 });
  const attempts = useStore((s) => s.attempts);
  const weak = weakSkills(attempts, { section: smart.section }).filter((w) => w.attempted > 0).slice(0, 3);
  const domains = DOMAINS.filter((d) => d.section === custom.section);
  const skills = custom.domain === 'all' ? domains.flatMap((d) => d.skills) : (domains.find((d) => d.id === custom.domain)?.skills || []);
  const runSmart = () => {
    const qids = smartQids(smart.count, { section: smart.section });
    if (!launch(t('Smart drill'), qids, { mode: 'smart', minutes: timed ? minutesFor(qids) : null, timed })) alert(t('No questions match these filters.'));
  };
  const runCustom = () => {
    const qids = filteredQids({ section: custom.section, domain: custom.domain, skill: custom.skill, difficulty: custom.difficulty, region }, custom.count);
    const label = custom.skill !== 'all' ? t(skillIndex[custom.skill]?.name) : custom.domain !== 'all' ? t(DOMAINS.find((d) => d.id === custom.domain)?.name) : t(custom.section === 'rw' ? 'Reading & Writing' : 'Math');
    if (!launch(t('{name} drill', { name: label }) + ` · ${custom.count}`, qids, { minutes: timed ? minutesFor(qids) : null, timed })) alert(t('No questions match these filters.'));
  };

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
          <button className="btn btn-ghost btn-sm" onClick={() => go('tutor?topic=practice')}><Icon.tutor />{t.lang === 'ru' ? 'Подобрать с AI Tutor' : 'Plan with AI Tutor'}</button>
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

      {forms.length > 0 && (
        <section className="card" style={{ marginTop: 20 }}>
          <h2>{t('Numbered practice tests')}</h2>
          <p className="muted">{t('54 Reading & Writing + 44 Math · 2 h 14 min. Each test has different questions. Only the timer setting applies.')}</p>
          <div className="grid g4" style={{ marginTop: 14 }}>
            {forms.map((qids, i) => {
              const number = i + 1;
              const title = t('Practice test {n}', { n: number });
              const previous = sessions.find(s => s.config.formNumber === number);
              const resume = previous?.status === 'in_progress';
              const open = () => {
                if (resume) return go('test/' + previous.id);
                const cfg = { ...PRESETS[0].cfg, formNumber: number, timed, title, level: 'all', region: 'all', source: 'all' };
                if (!timed) cfg.minutes = null;
                go('test/' + createSession(cfg, qids));
              };
              return (
                <button key={number} className="btn btn-outline" onClick={open}>
                  {title} · {resume ? t('Resume') : previous ? t('Retake') : t('Start')}
                </button>
              );
            })}
          </div>
        </section>
      )}

      <h2 className="section">{t('Test formats')}</h2>
      <div className="grid g4">
        {PRESETS.map((p) => (
          <div key={p.title} className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <h3>{t(p.title)}</h3>
            <div className="muted" style={{ flex: 1, marginBottom: 16 }}>{t(p.desc)}</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
              <span className="chip accent">{levelName}</span><span className="chip">{sourceName}</span>
            </div>
            <button className="btn btn-primary" onClick={() => start(p.cfg, `${t(p.title)} · ${levelName}`)}>{t('Start')}</button>
          </div>
        ))}
      </div>

      <div className="notice" style={{ marginTop: 20 }}>
        <Icon.diag />
        <div className="grow"><b>{t('Diagnostic test')}</b> · {t('20 questions to find your level.')} <span className="muted">10 R&amp;W + 10 Math · ~30 {t('min')}</span></div>
        <button className="btn btn-outline btn-sm" onClick={() => startDiagnostic(t('Diagnostic test'))}><Icon.play />{t('Start diagnostic')}</button>
      </div>
      <h2 className="section">{t('Targeted practice')}</h2>
      <div className="grid g2">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <span className="plan-icon"><Icon.bolt /></span>
            <div><h3>{t('Smart drill')}</h3><div className="muted">{t('Picks your three weakest skills and a difficulty one step above your level. Unseen and missed questions first.')}</div></div>
          </div>
          {weak.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{weak.map((w) => <span key={w.id} className="chip">{t(skillIndex[w.id]?.name)} · {w.pct}%</span>)}</div>}
          <div className="toolbar" style={{ margin: 0 }}>
            <div className="field"><label>{t('Section')}</label>
              <Seg value={smart.section} onChange={(v) => setSmart({ ...smart, section: v })} options={[['all', 'Both'], ['rw', 'Reading & Writing'], ['math', 'Math']]} />
            </div>
            <div className="field"><label>{t('Questions')}</label>
              <Seg value={String(smart.count)} onChange={(v) => setSmart({ ...smart, count: Number(v) })} options={[['5', '5'], ['10', '10'], ['20', '20']]} />
            </div>
          </div>
          <div style={{ marginTop: 'auto' }}><button className="btn btn-primary" onClick={runSmart}><Icon.play />{t('Start smart drill')}</button></div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <span className="plan-icon"><Icon.target /></span>
            <div><h3>{t('Skill drill')}</h3><div className="muted">{t('Choose exactly what to practice: a section, domain or single skill, and a difficulty.')}</div></div>
          </div>
          <div className="toolbar" style={{ margin: 0 }}>
            <div className="field"><label>{t('Section')}</label>
              <Seg value={custom.section} onChange={(v) => setCustom({ ...custom, section: v, domain: 'all', skill: 'all' })} options={[['rw', 'Reading & Writing'], ['math', 'Math']]} />
            </div>
            <div className="field"><label>{t('Difficulty')}</label>
              <Seg value={custom.difficulty} onChange={(v) => setCustom({ ...custom, difficulty: v })} options={[['all', 'Mixed'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]} />
            </div>
          </div>
          <div className="grid g2" style={{ gap: 12 }}>
            <div className="field"><label>{t('Domain')}</label>
              <select className="select" value={custom.domain} onChange={(e) => setCustom({ ...custom, domain: e.target.value, skill: 'all' })}>
                <option value="all">{t('All domains')}</option>
                {domains.map((d) => <option key={d.id} value={d.id}>{t(d.name)}</option>)}
              </select>
            </div>
            <div className="field"><label>{t('Skill')}</label>
              <select className="select" value={custom.skill} onChange={(e) => setCustom({ ...custom, skill: e.target.value })}>
                <option value="all">{t('All skills')}</option>
                {skills.map((k) => <option key={k.id} value={k.id}>{t(k.name)}</option>)}
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap', marginTop: 'auto' }}>
            <div className="field"><label>{t('Questions')}</label>
              <Seg value={String(custom.count)} onChange={(v) => setCustom({ ...custom, count: Number(v) })} options={[['5', '5'], ['10', '10'], ['15', '15'], ['20', '20']]} />
            </div>
            <button className="btn btn-primary" onClick={runCustom}><Icon.play />{t('Start drill')}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
