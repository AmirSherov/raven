// Hand-pick questions from the bank for a homework set: filter, search, preview, and keep an ordered selection.
import { useEffect, useState } from 'react';
import { useT } from '../../i18n';
import { cacheQuestions } from '../../data/bank';
import { useQuestions } from '../../store';
import { api } from '../../api';
import { DOMAINS, skillIndex } from '../../data/taxonomy';
import { Icon } from '../../components/Icons';
import { QuestionDetail } from './AttemptView';

const PAGE = 25;
export const MAX_PICK = 100;

export default function QuestionPicker({ value, onChange }) {
  const t = useT();
  const [f, setF] = useState({ section: 'all', domain: '', skill: '', difficulty: 'all', q: '' });
  const [view, setView] = useState('browse');
  const [page, setPage] = useState(0);
  const [preview, setPreview] = useState(null);
  const chosen = new Set(value);
  const set = (patch) => { setF({ ...f, ...patch }); setPage(0); };
  const domains = DOMAINS.filter((d) => f.section === 'all' || d.section === f.section);
  const skills = f.domain ? (DOMAINS.find((d) => d.id === f.domain)?.skills || []) : domains.flatMap((d) => d.skills);

  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const selected = useQuestions(value);
  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setError('');
    const timer = setTimeout(() => {
      api.post('/questions/page?page=' + page + '&size=' + PAGE, f, { signal: controller.signal })
        .then(data => {
          if (controller.signal.aborted) return;
          cacheQuestions(data.questions);
          setResult(data);
        }).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    }, 160);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [page, f]);
  const shown = view === 'browse' ? result?.questions || [] : selected;
  const pages = Math.ceil((result?.total || 0) / PAGE);

  const toggle = (id) => onChange(chosen.has(id) ? value.filter((x) => x !== id) : value.length >= MAX_PICK ? value : [...value, id]);
  const move = (id, d) => {
    const i = value.indexOf(id), j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = value.slice(); [next[i], next[j]] = [next[j], next[i]]; onChange(next);
  };
  const addPage = () => onChange([...value, ...shown.map((q) => q.id).filter((id) => !chosen.has(id))].slice(0, MAX_PICK));

  return (
    <div className="picker">
      <div className="picker-top">
        <div className="seg">
          <button type="button" className={view === 'browse' ? 'on' : ''} onClick={() => setView('browse')}>{t('Browse bank')}</button>
          <button type="button" className={view === 'chosen' ? 'on' : ''} onClick={() => setView('chosen')}>{t('Selected')} · {value.length}</button>
        </div>
        {value.length > 0 && <button type="button" className="btn btn-plain btn-sm" onClick={() => onChange([])}>{t('Clear')}</button>}
      </div>

      {view === 'browse' && (
        <div className="picker-filters">
          <div className="search-field" style={{ gridColumn: '1 / -1' }}><Icon.search /><input className="input" value={f.q} maxLength={250} onChange={(e) => set({ q: e.target.value })} placeholder={t('Search text or question id…')} aria-label={t('Search')} /></div>
          <select className="select" value={f.section} onChange={(e) => set({ section: e.target.value, domain: '', skill: '' })} aria-label={t('Section')}>
            <option value="all">{t('Both sections')}</option><option value="rw">{t('Reading & Writing')}</option><option value="math">{t('Math')}</option>
          </select>
          <select className="select" value={f.domain} onChange={(e) => set({ domain: e.target.value, skill: '' })} aria-label={t('Domain')}>
            <option value="">{t('All domains')}</option>{domains.map((d) => <option key={d.id} value={d.id}>{t(d.name)}</option>)}
          </select>
          <select className="select" value={f.skill} onChange={(e) => set({ skill: e.target.value })} aria-label={t('Skill')}>
            <option value="">{t('All skills')}</option>{skills.map((k) => <option key={k.id} value={k.id}>{t(k.name)}</option>)}
          </select>
          <select className="select" value={f.difficulty} onChange={(e) => set({ difficulty: e.target.value })} aria-label={t('Difficulty')}>
            <option value="all">{t('Any difficulty')}</option><option value="easy">{t('Easy')}</option><option value="medium">{t('Medium')}</option><option value="hard">{t('Hard')}</option>
          </select>
        </div>
      )}

      {error && <button className="btn btn-ghost" type="button" onClick={() => setF({ ...f })}>{t(error)} · {t('Try again')}</button>}
      <div className="picker-list">
        {view === 'browse' && <div className="picker-meta muted">
          <span>{t('{n} questions found', { n: result?.total ?? '…' })}</span>
          {shown.length > 0 && <button type="button" className="btn btn-plain btn-sm" onClick={addPage} disabled={value.length >= MAX_PICK}>+ {t('Add all on this page')}</button>}
        </div>}
        {view === 'chosen' && !value.length && <div className="muted" style={{ padding: 14 }}>{t('No questions selected yet. Pick them in “Browse bank”.')}</div>}
        {shown.map((q, idx) => {
          const on = chosen.has(q.id);
          const open = preview === q.id;
          return (
            <div key={q.id} className={`pick-row ${on ? 'on' : ''}`}>
              <div className="pick-head">
                <button type="button" className={`pick-check ${on ? 'on' : ''}`} onClick={() => toggle(q.id)} aria-pressed={on} aria-label={on ? t('Remove') : t('Add')}>{on ? (view === 'chosen' ? idx + 1 : '✓') : '+'}</button>
                <button type="button" className="pick-main" onClick={() => setPreview(open ? null : q.id)} aria-expanded={open}>
                  <span className="ttl">{t(skillIndex[q.skill]?.name || q.skill)} <span className="muted">#{q.id}</span></span>
                  <span className="muted clamp1">{q.prompt}</span>
                </button>
                <span className={`chip ${q.difficulty}`}>{t(q.difficulty[0].toUpperCase() + q.difficulty.slice(1))}</span>
                {view === 'chosen' && <>
                  <button type="button" className="icon-btn" onClick={() => move(q.id, -1)} disabled={idx === 0} aria-label={t('Move up')}>↑</button>
                  <button type="button" className="icon-btn" onClick={() => move(q.id, 1)} disabled={idx === value.length - 1} aria-label={t('Move down')}>↓</button>
                </>}
              </div>
              {open && <div className="pick-preview"><QuestionDetail qid={q.id} showAnswer={q.type !== 'spr'} reveal /></div>}
            </div>
          );
        })}
      </div>
      {view === 'browse' && pages > 1 && (
        <div className="picker-pages">
          <button type="button" className="btn btn-ghost btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>‹</button>
          <span className="muted tnum">{page + 1} / {pages}</span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>›</button>
        </div>
      )}
      {value.length >= MAX_PICK && <div className="warn-text" style={{ fontSize: 13 }}>{t('A set can have at most {n} questions.', { n: MAX_PICK })}</div>}
    </div>
  );
}
