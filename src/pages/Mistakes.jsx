import Coach from '../components/Coach';
import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { useT } from '../i18n';
import { getQuestion } from '../data/bank';
import { DOMAINS, skillIndex } from '../data/taxonomy';
import { startReview } from '../practice';
import { Icon } from '../components/Icons';
import { StudyQuestion } from './classes/AttemptView';
import photo3 from '../assets/student-3.jpg';

// Many prompts are identical ("Which choice completes the text…"): the passage is what tells questions apart.
const preview = (q) => (q.passage ? q.passage.replace(/<\/?u>/g, '') : q.prompt);

export default function Mistakes() {
  const t = useT();
  const mistakes = useStore((s) => s.mistakes);
  const { due, review } = useStore((s) => s.learning);
  const [domain, setDomain] = useState('all');
  const [open, setOpen] = useState(null);
  const [more, setMore] = useState({});

  const items = useMemo(() => Object.entries(mistakes)
    .map(([qid, m]) => ({ q: getQuestion(qid), ...m }))
    .filter((x) => x.q && (domain === 'all' || x.q.domain === domain))
    .sort((a, b) => b.at - a.at), [mistakes, domain]);

  const bySkill = useMemo(() => {
    const g = {};
    for (const it of items) (g[it.q.skill] ||= []).push(it);
    return Object.entries(g).sort((a, b) => b[1].length - a[1].length);
  }, [items]);

  const start = (list, title) => startReview(list.slice(0, 20).map((x) => x.q.id), title);
  const today = due.slice(0, 20);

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

      {(due.length > 0 || review.reinforcing > 0) && (
        <div className="card next-step">
          <div className="grow">
            <p className="eyebrow">{t('Spaced review')}</p>
            <h2>{due.length ? t('{n} due today', { n: due.length }) : t('Nothing due today')}</h2>
            <p className="muted">
              {t('A fixed question returns after 3, 7 and 21 days, so it stays fixed on test day.')}
              {review.reinforcing > 0 && ' ' + t('In progress: {n}.', { n: review.reinforcing })}
              {!due.length && review.next && ' ' + t('Next review: {d}.', { d: t.date(review.next + 'T00:00:00', { day: 'numeric', month: 'long' }) })}
            </p>
          </div>
          {due.length > 0 && <button className="btn btn-primary btn-lg" onClick={() => startReview(today, t('Mistake review'))}>{t('Review now')} · {today.length} <Icon.arrow /></button>}
        </div>
      )}

      <div className="card" style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div className="stat-label">{t("Open mistakes")}</div>
          <div className="stat-value">{items.length}</div>
          <div className="stat-foot">{t("Answer a question correctly to clear it from this list.")}</div>
        </div>
        {!!items.length && <Coach key={domain} kind="mistakes" label="Find patterns"
          context={bySkill.map(([id, list]) => skillIndex[id].name + ' × ' + list.length).join(', ')}
          fallback={t(skillIndex[bySkill[0][0]].name) + ' · ' + bySkill[0][1].length + ' ' + t.n(bySkill[0][1].length, 'mistake')} />}
        <select className="select" value={domain} onChange={(e) => setDomain(e.target.value)}>
          <option value="all">{t("All domains")}</option>
          {DOMAINS.map((d) => <option key={d.id} value={d.id}>{t(d.name)}</option>)}
        </select>
        {(!due.length || domain !== 'all') && <button className={`btn btn-lg ${due.length ? 'btn-outline' : 'btn-primary'}`} disabled={!items.length} onClick={() => start(items, t('Mistake mini test · {n} {q}', { n: Math.min(20, items.length), q: t.n(Math.min(20, items.length), 'question') }))}>
          {t('Start mini test')}{items.length > 20 ? ' (20)' : ''}
        </button>}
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
          <div className="ans-list">
            {(more[skill] ? list : list.slice(0, 5)).map((it) => {
              const isOpen = open === it.q.id;
              return (
                <div key={it.q.id} className={`ans-row ${isOpen ? 'open' : ''}`}>
                  <button className="ans-head" onClick={() => setOpen(isOpen ? null : it.q.id)} aria-expanded={isOpen}>
                    <span className={`chip ${it.q.difficulty}`}>{t(it.q.difficulty)}</span>
                    <span className="grow"><span className="muted clamp1">{preview(it.q)}</span></span>
                    <span className="muted ans-time">{t.date(it.at, { day: 'numeric', month: 'short' })}</span>
                    <Icon.chevron width="8" height="13" className="ans-chev" />
                  </button>
                  {isOpen && <div className="ans-body"><StudyQuestion q={it.q} answer={it.response} hidden /></div>}
                </div>
              );
            })}
          </div>
          {list.length > 5 && !more[skill] && <button className="btn btn-plain btn-sm" onClick={() => setMore({ ...more, [skill]: true })}>{t('+ {n} more', { n: list.length - 5 })}</button>}
        </div>
      ))}
    </div>
  );
}
