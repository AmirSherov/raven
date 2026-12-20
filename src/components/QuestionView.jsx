import { skillIndex, domainIndex, SOURCES } from '../data/taxonomy';
import { useT } from '../i18n';
import BookmarkButton from './Bookmark';

export function QuestionMeta({ q, save = true }) {
  const t = useT();
  const src = SOURCES.find((s) => s.id === q.source);
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
      <span className={`chip ${q.difficulty}`}>{t(q.difficulty[0].toUpperCase() + q.difficulty.slice(1))}</span>
      <span className="chip">{t(skillIndex[q.skill]?.name)}</span>
      <span className="chip hide-sm">{t(domainIndex[q.domain]?.name)}</span>
      <span className="chip">{t(q.region === 'US' ? 'US form' : 'Asian form')}</span>
      {src && <span className="chip accent">{t(src.name)}</span>}
      {save && <span style={{ marginLeft: 'auto' }}><BookmarkButton qid={q.id} compact /></span>}
    </div>
  );
}

export function Passage({ q }) {
  if (!q.passage && !q.table) return null;
  return (
    <div>
      {q.passage && (q.passageHtml
        ? <div className="passage" dangerouslySetInnerHTML={{ __html: escapeExceptU(q.passage) }} />
        : <div className="passage">{q.passage}</div>)}
      {q.table && <DataTable table={q.table} />}
    </div>
  );
}

function escapeExceptU(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/&lt;u&gt;/g, '<u>').replace(/&lt;\/u&gt;/g, '</u>');
}

export function DataTable({ table }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr>{table.headers.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
        <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/**
 * Answer area.
 * state per choice: 'selected' | 'correct' | 'wrong' | 'struck' | disabled
 */
export function Choices({ q, value, onChange, reveal = false, locked = false, struck = [], onStrike, blocked = [] }) {
  const t = useT();
  if (q.type === 'spr') {
    const ok = reveal ? isSprCorrect(q, value) : null;
    return (
      <div>
        <input
          className="input" style={{ width: 220, fontSize: 18, borderColor: reveal ? (ok ? 'var(--good)' : 'var(--bad)') : undefined }}
          placeholder={t('Enter your answer')} inputMode="decimal" value={value ?? ''} disabled={locked}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9./\-−]/g, '').slice(0, 7))}
        />
        <p className="muted" style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 8 }}>{t('Student-produced response. Fractions like 3/4 and decimals are accepted.')}</p>
        {blocked.length > 0 && <p style={{ fontSize: 13, color: 'var(--bad)' }}>{t('Your previous answer: {a}', { a: blocked.join(', ') })}</p>}
      </div>
    );
  }
  return (
    <div>
      {q.choices.map((c, i) => {
        const isSel = String(value) === String(i);
        const isBlocked = blocked.includes(i);
        let cls = 'choice';
        if (reveal) {
          if (i === q.answer) cls += ' correct';
          else if (isSel) cls += ' wrong';
        } else if (isSel) cls += ' selected';
        if (isBlocked && !reveal) cls += ' wrong';
        if (struck.includes(i)) cls += ' struck';
        return (
          <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'stretch' }}>
            <button className={cls} disabled={locked || isBlocked} onClick={() => onChange(i)} aria-pressed={isSel}>
              <span className="letter">{String.fromCharCode(65 + i)}</span>
              <span className="ctext">{c}</span>
            </button>
            {onStrike && !locked && (
              <button className="icon-btn" style={{ alignSelf: 'center', width: 32, height: 32, marginBottom: 10 }} title={t('Eliminate choice')} onClick={() => onStrike(i)}>
                <span style={{ textDecoration: 'line-through', fontSize: 12, fontWeight: 700 }}>{String.fromCharCode(65 + i)}</span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function isSprCorrect(q, v) {
  const norm = (x) => {
    const s = String(x ?? '').trim().replace('−', '-');
    if (/^-?\d+\/\d+$/.test(s)) { const [a, b] = s.split('/').map(Number); return a / b; }
    return s === '' ? NaN : Number(s);
  };
  return Math.abs(norm(q.answer) - norm(v)) < 1e-6;
}

export function Explanation({ q, onAskTutor }) {
  const t = useT();
  return (
    <div className="explain">
      <h4>{t('Correct answer: {a}', { a: q.type === 'spr' ? q.answer : String.fromCharCode(65 + q.answer) })}</h4>
      <div style={{ color: 'var(--text)', fontSize: 15 }}>{q.explanation}</div>
      {onAskTutor && <button className="link-btn" style={{ marginTop: 10 }} onClick={onAskTutor}>{t('Ask the AI tutor about this →')}</button>}
    </div>
  );
}

export function questionToText(q) {
  let t = '';
  if (q.passage) t += q.passage.replace(/<\/?u>/g, '') + '\n\n';
  if (q.table) t += [q.table.headers.join(' | '), ...q.table.rows.map((r) => r.join(' | '))].join('\n') + '\n\n';
  t += q.prompt + '\n';
  if (q.choices) t += q.choices.map((c, i) => `${String.fromCharCode(65 + i)}) ${c}`).join('\n');
  return t;
}
