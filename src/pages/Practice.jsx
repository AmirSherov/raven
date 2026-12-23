import { useState } from 'react';
import { useStore } from '../store';
import { go } from '../router';

import photo2 from '../assets/student-2.jpg';
import { useT } from '../i18n';
import { DOMAINS } from '../data/taxonomy';
import { Icon } from '../components/Icons';
import { filteredSet, launch, nextForm, PRESETS, smartSet, startForm, testSet, startDiagnostic } from '../practice';
import { isFullScore } from './InProgress';
import { skillIndex } from '../data/taxonomy';



function Seg({ value, onChange, options }) {
  const t = useT();
  return (
    <div className="seg">
      {options.map(([v, l]) => <button key={v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{t(l)}</button>)}
    </div>
  );
}

export default function Practice() {
  const t = useT();
  const profile = useStore((s) => s.profile);
  const sessions = useStore((s) => s.sessions);
  const learning = useStore(s => s.learning);
  const forms = Array.from({ length: learning.formCount }, (_, i) => i + 1);
  const upNext = nextForm({ sessions, learning });
  const [level, setLevel] = useState('all');
  const [source, setSource] = useState('all');
  const [region, setRegion] = useState(profile.region || 'US');
  const [timed, setTimed] = useState(true);
  const [custom, setCustom] = useState({ section: 'rw', count: 10, domain: 'all', skill: 'all', difficulty: 'all' });
  const [smart, setSmart] = useState({ section: 'all', count: 10 });
  const weak = learning.ranked.filter(w => w.attempted && (smart.section === 'all' || w.section === smart.section)).slice(0, 3);
  const domains = DOMAINS.filter((d) => d.section === custom.section);
  const skills = custom.domain === 'all' ? domains.flatMap((d) => d.skills) : (domains.find((d) => d.id === custom.domain)?.skills || []);
  const runSmart = () => launch(t('Smart drill'), smartSet(smart.count, { section: smart.section }), { mode: 'smart', autoMinutes: timed, timed });
  const runCustom = () => {
    const { count, ...filters } = custom;
    const label = custom.skill !== 'all' ? t(skillIndex[custom.skill]?.name) : custom.domain !== 'all' ? t(DOMAINS.find((d) => d.id === custom.domain)?.name) : t(custom.section === 'rw' ? 'Reading & Writing' : 'Math');
    return launch(t('{name} drill', { name: label }) + ` · ${count}`, filteredSet({ ...filters, region }, count), { autoMinutes: timed, timed });
  };

  const start = (base, title) => {
    const cfg = { ...base, level, source, region, timed, minutes: timed ? base.minutes : null };
    return launch(title, testSet(cfg), cfg);
  };

  const levelName = t({ all: 'Mixed', 'hard-easy': 'Hard → Easy', easy: 'Easy', medium: 'Medium', hard: 'Hard' }[level]);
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

      {forms.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h2>{t('Numbered practice tests')}</h2>
            <Seg value={timed ? 'on' : 'off'} onChange={(v) => setTimed(v === 'on')} options={[['on', 'Timed'], ['off', 'Untimed']]} />
          </div>
          <p className="muted">{t('54 Reading & Writing + 44 Math · 2 h 14 min. Each test has different questions.')} {t('Module 2 adapts to your result in module 1, as in Bluebook.')}</p>
          <div className="form-grid">
            {forms.map((number) => {
              const tries = sessions.filter((s) => s.config.formNumber === number);
              const resume = tries.find((s) => s.status === 'in_progress');
              const last = tries.filter((s) => s.status === 'done' && isFullScore(s)).sort((a, b) => b.finishedAt - a.finishedAt)[0];
              return (
                <div key={number} className={`form-tile ${number === upNext ? 'next' : ''}`}>
                  <span className="muted">{t('Practice test {n}', { n: number })}</span>
                  <b className="tnum">{last ? last.score.total : '—'}</b>
                  <div className="form-actions">
                    <button className={`btn btn-sm ${resume || number === upNext ? 'btn-primary' : 'btn-outline'}`} onClick={() => (resume ? go('test/' + resume.id) : startForm(number, t, { timed }))}>{t(resume ? 'Resume' : last ? 'Retake' : 'Start')}</button>
                    {last && <button className="btn btn-plain btn-sm" onClick={() => go('results/' + last.id)}>{t('Results')}</button>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <h2 className="section">{t('Test formats')}</h2>
      <div className="card" style={{ display: 'grid', gap: 18, marginBottom: 16 }}>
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
      <div className="grid g4">
        {PRESETS.map((p) => (
          <div key={p.title} className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <h3>{t(p.title)}</h3>
            <div className="muted" style={{ flex: 1, marginBottom: 16 }}>{t(p.desc)}</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
              <span className="chip accent">{levelName}</span><span className="chip">{sourceName}</span>
              {level === 'all' && p === PRESETS[0] && <span className="chip">{t('Adaptive')}</span>}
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
