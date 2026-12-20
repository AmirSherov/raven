// Students × homework grid: every result of the class on one screen. Click a cell to open that student's work.
import { useState } from 'react';
import { api } from '../../api';
import { useT } from '../../i18n';
import Avatar from '../../components/Avatar';
import { Icon } from '../../components/Icons';
import { Empty, Err, Loading, fmtDay, useAsync } from './shared';
import { StudentWork } from './HomeworkReport';
import { band } from './AttemptView';

function Cell({ c, onClick }) {
  const t = useT();
  if (!c) return <td className="gb-cell na" title={t('Not assigned')} />;
  let text = '', cls = '';
  if (c.status === 'todo') { text = '·'; cls = 'todo'; }
  else if (c.status === 'overdue') { text = '!'; cls = 'overdue'; }
  else if (c.pct != null) { text = `${c.pct}`; cls = band(c.pct); }
  else { text = '✓'; cls = 'done'; }
  const title = [t({ todo: 'Not done', overdue: 'Overdue', done: 'Done', late: 'Late', reviewed: 'Reviewed' }[c.status]), c.pct != null && `${c.pct}%`, c.grade && `${t('Grade')}: ${c.grade}`, c.attempts > 1 && t('{n} attempts', { n: c.attempts })].filter(Boolean).join(' · ');
  return (
    <td className="gb-cell">
      <button className={`gb-pill ${cls} ${c.status === 'late' ? 'late' : ''} ${c.status === 'done' || c.status === 'late' ? 'unreviewed' : ''}`} onClick={onClick} title={title}>
        {text}{c.grade && <small>{c.grade}</small>}
      </button>
    </td>
  );
}

function exportCsv(t, group, d, exams = []) {
  const head = [t('Student'), t('Email'), ...d.assignments.map((a) => a.title), ...exams.map(x => t('Exam')+' · '+x.title), t('Average'), t('Done')];
  const rows = d.students.map((s) => [s.name, s.email, ...d.assignments.map((a) => {
    const c = s.cells[a.id];
    if (!c) return '';
    if (c.pct != null) return `${c.pct}%${c.grade ? ` (${c.grade})` : ''}`;
    return c.grade || t({ todo: 'Not done', overdue: 'Overdue', done: 'Done', late: 'Late', reviewed: 'Reviewed' }[c.status]);
  }), ...exams.map(x => x.grades[s.id]), s.avgPct != null ? `${s.avgPct}%` : '', `${s.done}/${s.total}`]);
  const esc = (v) => { const x = String(v ?? ''); return /[",;\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
  const csv = '\ufeff' + [head, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const el = document.createElement('a'); el.href = url; el.download = `${group.name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'group'} — ${t('Gradebook')}.csv`; el.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export default function Gradebook({ gid, group, onOpenStudent, reload: reloadGroup }) {
  const t = useT();
  const { data: d, error, reload } = useAsync(() => api.get(`/groups/${gid}/gradebook`), [gid, group]);
  const { data: exams } = useAsync(() => api.get('/groups/' + gid + '/exams').then(rows => rows.filter(x => x.status === 'finished')), [gid, group]);
  const [open, setOpen] = useState(null); // { a, uid }
  if (error && !d) return <Err>{error}</Err>;
  if (!d) return <Loading />;
  if (!d.students.length) return <Empty title={t('No students yet')} text={t('Add students to see the gradebook.')} />;
  if (!d.assignments.length && !exams?.length) return <Empty title={t('No homework yet')} text={t('Results of every homework will appear here.')} />;
  const full = (id) => group.assignments.find((a) => a.id === id);

  return (
    <div>
      <div className="toolbar" style={{ marginBottom: 10 }}>
        <div className="gb-legend muted">
          <span><i className="gb-pill easy">90</i>{t('score, %')}</span>
          <span><i className="gb-pill done unreviewed">✓</i>{t('done, waiting for review')}</span>
          <span><i className="gb-pill todo">·</i>{t('not done')}</span>
          <span><i className="gb-pill overdue">!</i>{t('overdue')}</span>
        </div>
        <span style={{ flex: 1 }} />
        <button className="btn btn-ghost btn-sm" onClick={() => exportCsv(t, group, d, exams || [])}><Icon.download />{t('Export CSV')}</button>
      </div>
      <div className="card gb-wrap">
        <table className="gb">
          <thead>
            <tr>
              <th className="gb-name">{t('Student')}</th>
              {d.assignments.map((a) => (
                <th key={a.id} className="gb-col" title={a.title}>
                  <div className="gb-title">{a.title}</div>
                  <div className="muted">{a.dueAt ? fmtDay(t, a.dueAt) : '—'}{a.targeted ? ' · ●' : ''}</div>
                </th>
              ))}
              {exams?.map(x => <th key={x.id} className="gb-col">🏁 {t('Exam')} · {x.title}</th>)}
              <th className="gb-col">{t('Average')}</th>
            </tr>
          </thead>
          <tbody>
            {d.students.map((s) => (
              <tr key={s.id}>
                <th className="gb-name">
                  <button className="gb-student" onClick={() => onOpenStudent?.(s.id)}>
                    <Avatar user={s} size={26} /><span className="clamp1">{s.name}</span>
                    {s.overdue > 0 && <span className="chip hard">{s.overdue}</span>}
                  </button>
                </th>
                {d.assignments.map((a) => <Cell key={a.id} c={s.cells[a.id]} onClick={() => setOpen({ a: full(a.id) || a, uid: s.id })} />)}
                {exams?.map(x => <td key={x.id} className="gb-cell">{x.grades[s.id] ?? '—'}</td>)}
                <td className="gb-cell"><b className={`tnum ${band(s.avgPct)}-text`}>{s.avgPct != null ? `${s.avgPct}%` : '—'}</b><div className="muted tnum" style={{ fontSize: 11 }}>{s.done}/{s.total}</div></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th className="gb-name muted">{t('Class')}</th>
              {d.assignments.map((a) => (
                <td key={a.id} className="gb-cell">
                  <b className={`tnum ${band(a.avgPct)}-text`}>{a.avgPct != null ? `${a.avgPct}%` : '—'}</b>
                  <div className="muted tnum" style={{ fontSize: 11 }}>{a.done}/{a.assigned}</div>
                </td>
              ))}
              {exams?.map(x => <td key={x.id} className="gb-cell">{x.average ?? '—'}</td>)}
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      {open && <StudentWork gid={gid} assignment={open.a} uid={open.uid} onClose={() => setOpen(null)} onChanged={() => { reload(); reloadGroup?.(); }} />}
    </div>
  );
}
