// Attendance: mark who came to a lesson, and the register of every held lesson (students × lessons).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api } from '../../api';
import { useT } from '../../i18n';
import Avatar from '../../components/Avatar';
import { Modal } from '../../components/Modal';
import { Icon } from '../../components/Icons';
import { Empty, Err, Loading, fmtDay, fmtTime, fmtWhen, useAsync } from './shared';

export const STATUSES = ['present', 'late', 'absent', 'excused'];
const META = {
  present: { label: 'Present', short: 'Present·short', cls: 'present' },
  late: { label: 'Came late', short: 'Late·short', cls: 'late' },
  absent: { label: 'Absent', short: 'Absent·short', cls: 'absent' },
  excused: { label: 'Excused', short: 'Excused·short', cls: 'excused' },
};
// Letters for compact cells: P / L / A / E (П / О / Н / У in Russian).
const SHORT_EN = { 'Present·short': 'P', 'Late·short': 'L', 'Absent·short': 'A', 'Excused·short': 'E' };
export const shortOf = (t, st) => (st ? (t.lang === 'en' ? SHORT_EN[META[st].short] : t(META[st].short)) : '');
export const labelOf = (t, st) => (st ? t(META[st].label) : t('Not marked'));

export function AttendanceChip({ status }) {
  const t = useT();
  if (!status) return null;
  return <span className={`att-chip ${META[status].cls}`}>{t(META[status].label)}</span>;
}

/** Rate as a colored number: green ≥ 90, orange ≥ 75, red below. */
export function RateText({ rate, size }) {
  if (rate == null) return <span className="muted">—</span>;
  return <b className={`tnum ${rate >= 90 ? 'easy' : rate >= 75 ? 'medium' : 'hard'}-text`} style={size ? { fontSize: size } : undefined}>{rate}%</b>;
}

// ---------- one lesson ----------
export function AttendanceSheet({ gid, lesson, onClose, onSaved }) {
  const t = useT();
  const { data, error } = useAsync(() => api.get(`/groups/${gid}/lessons/${lesson.id}/attendance`), [gid, lesson.id]);
  const [marks, setMarks] = useState(null); // id -> { status, note }
  const [notes, setNotes] = useState({}); // id -> open
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (data) setMarks(Object.fromEntries(data.map((s) => [s.id, { status: s.status, note: s.note || '' }]))); }, [data]);
  const set = (id, patch) => setMarks((m) => ({ ...m, [id]: { ...m[id], ...patch } }));
  const allPresent = () => setMarks((m) => Object.fromEntries(Object.entries(m).map(([id, v]) => [id, { ...v, status: v.status || 'present' }])));
  const counts = marks ? STATUSES.map((st) => [st, Object.values(marks).filter((v) => v.status === st).length]) : [];
  const unmarked = marks ? Object.values(marks).filter((v) => !v.status).length : 0;
  const save = async () => {
    setBusy(true); setErr('');
    const changed = data.filter((s) => marks[s.id].status !== s.status || (marks[s.id].note || '') !== (s.note || ''))
      .map((s) => ({ userId: s.id, status: marks[s.id].status, note: marks[s.id].note || '' }));
    try { if (changed.length) await api.put(`/groups/${gid}/lessons/${lesson.id}/attendance`, { marks: changed }); onSaved?.(); onClose(); }
    catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <Modal onClose={onClose} size="lg" title={t('Attendance')} subtitle={`${fmtWhen(t, lesson.startsAt)}${lesson.title ? ` · ${lesson.title}` : ''}`}
      footer={<>
        {marks && <span className="muted" style={{ marginRight: 'auto' }}>{unmarked ? t('{n} not marked', { n: unmarked }) : t('Everyone is marked')}</span>}
        <button className="btn btn-ghost" onClick={onClose}>{t('Cancel')}</button>
        <button className="btn btn-primary" disabled={busy || !marks} onClick={save}>{busy ? t('Saving…') : t('Save')}</button>
      </>}>
      <Err>{error || err}</Err>
      {!marks && !error && <Loading />}
      {marks && !data.length && <div className="muted">{t('No students in this group yet.')}</div>}
      {marks && data.length > 0 && (
        <>
          <div className="att-top">
            <button className="btn btn-ghost btn-sm" onClick={allPresent} disabled={!unmarked}><Icon.check />{t('Mark the rest present')}</button>
            <div className="att-counts">{counts.map(([st, n]) => <span key={st} className={`att-chip ${META[st].cls}`}>{t(META[st].label)} · {n}</span>)}</div>
          </div>
          <div className="att-list">
            {data.map((s) => {
              const v = marks[s.id];
              return (
                <div key={s.id} className="att-row">
                  <div className="att-who"><Avatar user={s} size={32} /><span className="clamp1">{s.name}</span></div>
                  <div className="att-btns" role="radiogroup" aria-label={s.name}>
                    {STATUSES.map((st) => (
                      <button key={st} role="radio" aria-checked={v.status === st} className={`att-btn ${META[st].cls} ${v.status === st ? 'on' : ''}`}
                        onClick={() => set(s.id, { status: v.status === st ? null : st })}>{t(META[st].label)}</button>
                    ))}
                    <button className={`icon-btn ${v.note ? 'has-note' : ''}`} title={t('Note')} aria-label={t('Note')} onClick={() => setNotes({ ...notes, [s.id]: !notes[s.id] })}><Icon.pen width="15" height="15" /></button>
                  </div>
                  {(notes[s.id] || v.note) && (
                    <input className="input att-note" maxLength={300} value={v.note} onChange={(e) => set(s.id, { note: e.target.value })} placeholder={t('Note: reason, how long late…')} />
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </Modal>
  );
}

// ---------- register ----------
const NEXT = { null: 'present', present: 'late', late: 'absent', absent: 'excused', excused: null };

function exportCsv(t, group, d) {
  const head = [t('Student'), t('Email'), ...d.lessons.map((l) => `${fmtDay(t, l.startsAt)} ${fmtTime(t, l.startsAt)}${l.title ? ` ${l.title}` : ''}`), t('Attendance'), t('Present'), t('Came late'), t('Absent'), t('Excused')];
  const rows = d.students.map((s) => [s.name, s.email, ...d.lessons.map((l) => {
    const c = s.cells[l.id];
    return c?.status ? `${labelOf(t, c.status)}${c.note ? ` (${c.note})` : ''}` : c?.beforeJoin ? '—' : '';
  }), s.summary.rate != null ? `${s.summary.rate}%` : '', s.summary.present, s.summary.late, s.summary.absent, s.summary.excused]);
  const esc = (v) => { const x = String(v ?? ''); return /[",;\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
  const csv = '\ufeff' + [head, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const el = document.createElement('a'); el.href = url; el.download = `${group.name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'group'} — ${t('Attendance')}.csv`; el.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export default function AttendanceTab({ gid, group, onOpenStudent, reload: reloadGroup }) {
  const t = useT();
  const { data, error, reload, setData } = useAsync(() => api.get(`/groups/${gid}/attendance`), [gid]);
  const [sheet, setSheet] = useState(null);
  const [err, setErr] = useState('');
  const wrap = useRef(null);
  // Newest lessons are on the right: start scrolled there.
  useLayoutEffect(() => { if (wrap.current) wrap.current.scrollLeft = wrap.current.scrollWidth; }, [data?.lessons?.length]);
  if (error && !data) return <Err>{error}</Err>;
  if (!data) return <Loading />;
  if (!group.members.length) return <Empty title={t('No students yet')} text={t('Add students to keep attendance.')} />;
  if (!data.lessons.length) return <Empty title={t('No lessons held yet')} text={t('Lessons appear here once they start. Plan them in the Lessons tab.')} />;

  // One click cycles a cell: present → late → absent → excused → empty. Saved right away.
  const cycle = async (s, l) => {
    const cur = s.cells[l.id]?.status ?? null;
    const status = NEXT[cur];
    const patch = (d) => ({ ...d, students: d.students.map((x) => (x.id === s.id ? { ...x, cells: { ...x.cells, [l.id]: { ...(x.cells[l.id] || {}), status } } } : x)) });
    setData(patch(data)); setErr('');
    try { await api.put(`/groups/${gid}/lessons/${l.id}/attendance`, { marks: [{ userId: s.id, status, note: s.cells[l.id]?.note || '' }] }); reload(); reloadGroup?.(); }
    catch (e) { setErr(e.message); reload(); }
  };
  const sum = data.summary;
  const atRisk = data.students.filter((s) => s.absentStreak >= 2 || (s.summary.rate != null && s.summary.rate < 75 && s.summary.marked >= 3));

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="grid g4">
        <div className="card"><div className="stat-label"><Icon.users />{t('Attendance')}</div><div className="stat-value"><RateText rate={sum.rate} /></div><div className="stat-foot">{t('{n} lessons held', { n: data.lessons.length })}</div></div>
        <div className="card"><div className="stat-label"><Icon.clock />{t('Came late')}</div><div className="stat-value">{sum.late}</div></div>
        <div className="card"><div className="stat-label"><Icon.close />{t('Absences')}</div><div className="stat-value">{sum.absent}</div><div className="stat-foot">{t('+ {n} excused', { n: sum.excused })}</div></div>
        <div className="card"><div className="stat-label"><Icon.flag />{t('Not marked')}</div><div className={`stat-value ${data.unmarked ? 'warn-text' : ''}`}>{data.unmarked}</div><div className="stat-foot">{t('lessons without marks')}</div></div>
      </div>

      {atRisk.length > 0 && (
        <div className="card tinted">
          <h3 style={{ marginBottom: 6 }}>{t('Missing lessons')}</h3>
          <div className="link-list" style={{ marginTop: 0 }}>
            {atRisk.map((s) => (
              <button key={s.id} className="link-chip" onClick={() => onOpenStudent?.(s.id)}>
                <Avatar user={s} size={20} /><span>{s.name} · {s.absentStreak >= 2 ? t('{n} absences in a row', { n: s.absentStreak }) : t('attendance {n}%', { n: s.summary.rate })}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="toolbar" style={{ marginBottom: 0, alignItems: 'center' }}>
        <div className="gb-legend muted">
          {STATUSES.map((st) => <span key={st}><i className={`att-cell ${st}`}>{shortOf(t, st)}</i>{t(META[st].label)}</span>)}
          <span><i className="att-cell">·</i>{t('not marked')}</span>
        </div>
        <span style={{ flex: 1 }} />
        <button className="btn btn-ghost btn-sm" onClick={() => exportCsv(t, group, data)}><Icon.download />{t('Export CSV')}</button>
      </div>
      <div className="muted" style={{ marginTop: -6, fontSize: 13 }}>{t('Click a cell to change the mark. Click a date to mark the whole lesson.')}</div>
      <Err>{err}</Err>

      <div className="card gb-wrap" ref={wrap}>
        <table className="gb att-table">
          <thead>
            <tr>
              <th className="gb-name">{t('Student')}</th>
              {data.lessons.map((l) => (
                <th key={l.id} className="att-col">
                  <button className={`att-head ${l.summary.marked ? '' : 'unmarked'}`} onClick={() => setSheet(l)} title={`${fmtWhen(t, l.startsAt)}${l.title ? ` · ${l.title}` : ''}`}>
                    <b>{t.date(l.startsAt, { day: 'numeric', month: 'short' })}</b>
                    <small>{l.summary.marked ? `${l.summary.present + l.summary.late}/${group.members.length}` : t('mark')}</small>
                  </button>
                </th>
              ))}
              <th className="gb-col">%</th>
              <th className="gb-col" title={t('Absences')}>{shortOf(t, 'absent')}</th>
            </tr>
          </thead>
          <tbody>
            {data.students.map((s) => (
              <tr key={s.id}>
                <th className="gb-name">
                  <button className="gb-student" onClick={() => onOpenStudent?.(s.id)}><Avatar user={s} size={26} /><span className="clamp1">{s.name}</span>
                    {s.absentStreak >= 2 && <span className="chip hard" title={t('{n} absences in a row', { n: s.absentStreak })}>{s.absentStreak}</span>}</button>
                </th>
                {data.lessons.map((l) => {
                  const c = s.cells[l.id];
                  return (
                    <td key={l.id} className={`gb-cell ${c?.beforeJoin ? 'na' : ''}`} title={c?.beforeJoin ? t('Joined later') : undefined}>
                      <button className={`att-cell ${c?.status || ''} ${c?.note ? 'noted' : ''}`} onClick={() => cycle(s, l)}
                        title={`${labelOf(t, c?.status)}${c?.note ? ` — ${c.note}` : ''}`} aria-label={`${s.name}, ${fmtDay(t, l.startsAt)}: ${labelOf(t, c?.status)}`}>
                        {c?.status ? shortOf(t, c.status) : '·'}
                      </button>
                    </td>
                  );
                })}
                <td className="gb-cell"><RateText rate={s.summary.rate} /></td>
                <td className="gb-cell tnum">{s.summary.absent || ''}{s.summary.excused ? <span className="muted"> +{s.summary.excused}</span> : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sheet && <AttendanceSheet gid={gid} lesson={sheet} onClose={() => setSheet(null)} onSaved={() => { reload(); reloadGroup?.(); }} />}
    </div>
  );
}
