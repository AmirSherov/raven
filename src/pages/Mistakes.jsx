import { Similar } from '../components/PracticeInsights';
import Coach from '../components/Coach';
import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { useT } from '../i18n';
import { getQuestion } from '../data/bank';
import { DOMAINS, skillIndex } from '../data/taxonomy';
import { startSecondChance } from './Results';
import photo3 from '../assets/student-3.jpg';

export default function Mistakes() {
  const t = useT();
  const mistakes = useStore((s) => s.mistakes);
  const [domain, setDomain] = useState('all');

  const items = useMemo(() => Object.entries(mistakes)
    .map(([qid, m]) => ({ q: getQuestion(qid), ...m }))
    .filter((x) => x.q && (domain === 'all' || x.q.domain === domain))
    .sort((a, b) => b.at - a.at), [mistakes, domain]);

  const bySkill = useMemo(() => {
    const g = {};
    for (const it of items) (g[it.q.skill] ||= []).push(it);
    return Object.entries(g).sort((a, b) => b[1].length - a[1].length);
  }, [items]);

  const start = (list, title) => {
    const chosen = list.slice(0, 20);
    startSecondChance(chosen.map((x) => x.q.id), Object.fromEntries(chosen.map((x) => [x.q.id, x.response ?? null])), title);
  };

  return (
    <div className="page">
      <section className="banner">
        <div className="banner-copy">
          <p className="eyebrow">{t("Mistakes")}</p>
          <h1 className="title">{t("Fix your mistakes")}</h1>
          <p className="subtitle">{t("You won't see the correct answer first. Retry each question, check, and then read the explanation.")}</p>
        </div>
        <img src={photo3} alt={t('Student giving a thumbs up')} />
      </section>

      <div className="card accent" style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div className="stat-label">{t("Open mistakes")}</div>
          <div className="stat-value">{items.length}</div>
          <div className="stat-foot">{t("A question leaves this list once you answer it correctly.")}</div>
        </div>
        {!!items.length && <Coach key={domain} kind="mistakes" label="Find patterns"
          context={bySkill.map(([id, list]) => skillIndex[id].name + ' × ' + list.length).join(', ')}
          fallback={t(skillIndex[bySkill[0][0]].name) + ' · ' + bySkill[0][1].length + ' ' + t.n(bySkill[0][1].length, 'mistake')} />}
        <select className="select" value={domain} onChange={(e) => setDomain(e.target.value)}>
          <option value="all">{t("All domains")}</option>
          {DOMAINS.map((d) => <option key={d.id} value={d.id}>{t(d.name)}</option>)}
        </select>
        <button className="btn btn-primary btn-lg" disabled={!items.length} onClick={() => start(items, t('Mistake mini test · {n} {q}', { n: Math.min(20, items.length), q: t.n(Math.min(20, items.length), 'question') }))}>
          {t('Start mini test')}{items.length > 20 ? ' (20)' : ''}
        </button>
      </div>

      {items.length === 0 && <div className="card"><div className="empty"><h3>{t("No mistakes to review")}</h3><p>{t("Questions you answer incorrectly in tests and the question bank show up here.")}</p></div></div>}

      {bySkill.map(([skill, list]) => (
        <div key={skill} className="card" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
            <div style={{ flex: 1 }}>
              <h3>{t(skillIndex[skill].name)}</h3>
              <div className="muted">{list.length} {t.n(list.length, 'mistake')}</div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => start(list, `${t(skillIndex[skill].name)} · ${t('second chance')}`)}>{t("Retry this skill")}</button>
          </div>
          {list.slice(0, 5).map((it) => (
            <div key={it.q.id} className="row result-answer">
              <span className={`chip ${it.q.difficulty}`}>{t(it.q.difficulty)}</span>
              <div className="grow"><div className="clamp">{it.q.prompt}</div></div>
              <span style={{ fontSize: 12, color: 'var(--text-3)' }}>{t.date(it.at)}</span>
              <Similar q={it.q} />
            </div>
          ))}
          {list.length > 5 && <div className="muted" style={{ paddingTop: 8 }}>{t('+ {n} more', { n: list.length - 5 })}</div>}
        </div>
      ))}
    </div>
  );
}
