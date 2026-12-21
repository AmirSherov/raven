import { go } from '../router';
import { useMemo, useState } from 'react';
import { useStore, setBookmarkNote, toggleBookmark } from '../store';
import { useT } from '../i18n';
import { getQuestion } from '../data/bank';
import { DOMAINS, skillIndex } from '../data/taxonomy';
import { Icon } from '../components/Icons';
import { Passage, Choices, Explanation, QuestionMeta } from '../components/QuestionView';
import { launch, minutesFor } from '../practice';

function SavedItem({ q, note, open, onToggle }) {
  const t = useT();
  const attempt = useStore((s) => s.attempts[q.id]);
  const [reveal, setReveal] = useState(false);
  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <button className="g-row" style={{ padding: '14px 18px', cursor: 'pointer' }} onClick={onToggle} aria-expanded={open}>
        <span className={`chip ${q.difficulty}`}>{t(q.difficulty[0].toUpperCase() + q.difficulty.slice(1))}</span>
        <div className="grow">
          <div className="clamp" style={{ color: 'var(--text)', WebkitLineClamp: 1 }}>{q.prompt}</div>
          <div className="muted">{t(skillIndex[q.skill]?.name)}{note ? ` · ${note.slice(0, 80)}` : ''}</div>
        </div>
        {attempt && <span className={`chip ${attempt.last ? 'easy' : 'hard'}`}>{attempt.last ? t('Correct') : t('Missed')}</span>}
        <Icon.chevron className="chev" style={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 300ms var(--ease-out)' }} />
      </button>
      {open && (
        <div style={{ padding: '4px 18px 18px', display: 'grid', gap: 14, borderTop: '1px solid var(--hairline)' }}>
          <div style={{ paddingTop: 14 }}><QuestionMeta q={q} save={false} /></div>
          <Passage q={q} />
          <p className="q-prompt" style={{ margin: 0 }}>{q.prompt}</p>
          <Choices q={q} value={null} onChange={() => {}} reveal={reveal} locked />
          {reveal ? <Explanation q={q} onAskTutor={() => go('tutor?q=' + encodeURIComponent(q.id))} /> : <div><button className="btn btn-ghost btn-sm" onClick={() => setReveal(true)}>{t('Show answer')}</button></div>}
          <div className="field">
            <label htmlFor={'note-' + q.id}>{t('My note')}</label>
            <textarea id={'note-' + q.id} className="input" rows={2} maxLength={4000} value={note} onChange={(e) => setBookmarkNote(q.id, e.target.value)} placeholder={t('Why did you save it? A trick, a trap, a formula…')} />
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-primary btn-sm" onClick={() => launch(t('Saved question'), [q.id], { mode: 'saved' })}><Icon.play />{t('Practice it')}</button>
            <button className="btn btn-ghost btn-sm" onClick={() => toggleBookmark(q.id)}>{t('Remove from saved')}</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Saved() {
  const t = useT();
  const bookmarks = useStore((s) => s.bookmarks);
  const [domain, setDomain] = useState('all');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);

  const items = useMemo(() => {
    const s = query.trim().toLowerCase();
    return Object.entries(bookmarks)
      .map(([qid, b]) => ({ q: getQuestion(qid), ...b }))
      .filter((x) => x.q && (domain === 'all' || x.q.domain === domain))
      .filter((x) => !s || `${x.q.prompt} ${x.note} ${skillIndex[x.q.skill]?.name}`.toLowerCase().includes(s))
      .sort((a, b) => b.at - a.at);
  }, [bookmarks, domain, query]);

  const practiceAll = () => {
    const qids = items.slice(0, 30).map((x) => x.q.id);
    launch(t('Saved questions · {n} {q}', { n: qids.length, q: t.n(qids.length, 'question') }), qids, { mode: 'saved', minutes: minutesFor(qids) });
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{t('Review')}</p>
          <h1 className="title">{t('Saved questions')}</h1>
          <p className="subtitle">{t('Questions you bookmarked from the bank, tests and reviews — with your own notes. Practice them as a set before test day.')}</p>
        </div>
        <button className="btn btn-primary btn-lg" disabled={!items.length} onClick={practiceAll}><Icon.play />{t('Practice all')}{items.length > 30 ? ' (30)' : ''}</button>
      </div>

      <div className="toolbar">
        <div className="search-field" style={{ flex: 1, minWidth: 220 }}>
          <Icon.search />
          <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Search saved questions and notes…')} aria-label={t('Search')} />
        </div>
        <select className="select" value={domain} onChange={(e) => setDomain(e.target.value)} aria-label={t('Domain')}>
          <option value="all">{t('All domains')}</option>
          {DOMAINS.map((d) => <option key={d.id} value={d.id}>{t(d.name)}</option>)}
        </select>
      </div>

      {!items.length && (
        <div className="card empty">
          <div className="empty-icon"><Icon.bookmark /></div>
          <h3>{Object.keys(bookmarks).length ? t('Nothing matches') : t('No saved questions yet')}</h3>
          <p style={{ margin: 0 }}>{t('Tap the bookmark next to any question to keep it here.')}</p>
        </div>
      )}
      <div className="stack">
        {items.map((x) => <SavedItem key={x.q.id} q={x.q} note={x.note || ''} open={open === x.q.id} onToggle={() => setOpen(open === x.q.id ? null : x.q.id)} />)}
      </div>
    </div>
  );
}
