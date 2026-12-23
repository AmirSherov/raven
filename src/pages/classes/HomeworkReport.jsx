// The teacher's full picture of one homework: who did it, scores and time, every student's answers, and which questions went wrong.
import { useMemo, useState } from 'react';
import { api } from '../../api';
import { useT } from '../../i18n';
import Avatar from '../../components/Avatar';
import { Modal } from '../../components/Modal';
import { Icon } from '../../components/Icons';
import { useQuestions } from '../../store';
import { getQuestion } from '../../data/bank';
import { skillIndex } from '../../data/taxonomy';
import { Err, Loading, fmtDay, fmtTime, fmtWhen, useAsync } from './shared';
import { AttemptView, PctBar, QuestionDetail, ScoreChip, StatusChip, answerText, band, correctText, fmtSecs } from './AttemptView';

// ---------- one student's work on one homework ----------
export function StudentWork({ gid, assignment, uid, onClose, onChanged }) {
  const t = useT();
  const a = assignment;
  const { data, error, reload } = useAsync(() => api.get(`/groups/${gid}/assignments/${a.id}/students/${uid}`), [gid, a.id, uid]);
  const [pick, setPick] = useState(null);
  const [fb, setFb] = useState(null);
  const [grade, setGrade] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const p = data?.progress;
  const attempts = data?.attempts || [];
  const best = attempts.length ? attempts.reduce((m, x) => (x.correct > m.correct ? x : m), attempts[0]) : null;
  const shown = attempts.find((x) => x.id === pick) || best;
  const fbVal = fb ?? p?.feedback ?? '';
  const gradeVal = grade ?? p?.grade ?? '';

  const save = async () => {
    setBusy(true); setErr(''); setMsg('');
    try { await api.put(`/groups/${gid}/assignments/${a.id}/progress/${uid}`, { feedback: fbVal, grade: gradeVal }); setMsg(t('Feedback saved')); reload(); onChanged?.(); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const reopen = async () => {
    setBusy(true); setErr(''); setMsg('');
    try { await api.post(`/groups/${gid}/assignments/${a.id}/students/${uid}/reopen`); setMsg(t('Sent back: the student can do it again.')); reload(); onChanged?.(); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };

  return (
    <Modal onClose={onClose} variant="drawer" size="lg" label={data?.student?.name || t('Student')}
      head={<div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        {data && <Avatar user={data.student} size={40} />}
        <div style={{ minWidth: 0 }}><div style={{ fontWeight: 600, fontSize: 17 }}>{data?.student?.name || '…'}</div><div className="muted clamp1">{a.title}</div></div>
      </div>}>
      <div className="drawer-body" style={{ padding: 0 }}>
        <Err>{error}</Err>
        {!data && !error && <Loading />}
        {data && (
          <div className="stack" style={{ gap: 14 }}>
            <div className="card tinted" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <StatusChip status={p.status} practice={!!a.practice} />
              {p.done && <span className="muted">{t('Done')} · {fmtWhen(t, p.doneAt)}</span>}
              {!p.done && a.dueAt && <span className="muted">{t('Due')} {fmtWhen(t, a.dueAt)}</span>}
              {a.practice && <span className="muted" style={{ marginLeft: 'auto' }}>{t('Attempts')}: <b>{attempts.length}{p.attemptsAllowed ? ` / ${p.attemptsAllowed}` : ''}</b></span>}
            </div>

            {a.practice && !attempts.length && <div className="card muted">{t('The student has not run the practice set yet.')}</div>}
            {attempts.length > 1 && (
              <div className="seg">
                {attempts.map((x, i) => (
                  <button key={x.id} className={shown?.id === x.id ? 'on' : ''} onClick={() => setPick(x.id)}>
                    {t('Try {n}', { n: i + 1 })} · {x.pct}%{x.id === best.id ? ' ★' : ''}
                  </button>
                ))}
              </div>
            )}
            {shown && <div className="card"><AttemptView key={shown.id} attempt={shown} /></div>}

            <div className="card">
              <h3>{t('Student note')}</h3>
              {p.comment ? <div className="bubble" style={{ marginTop: 6 }}>{p.comment}</div> : <div className="muted">{t('No note from the student.')}</div>}
            </div>

            <div className="card">
              <h3>{t('Your feedback')}</h3>
              <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
                <textarea className="input" rows={3} maxLength={4000} value={fbVal} onChange={(e) => setFb(e.target.value)} placeholder={t('What went well, what to fix, what to practice next…')} />
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input className="input" style={{ width: 130 }} maxLength={16} value={gradeVal} onChange={(e) => setGrade(e.target.value)} placeholder={t('Grade')} aria-label={t('Grade')} />
                  {shown && !gradeVal && <button className="btn btn-plain btn-sm" onClick={() => setGrade(`${shown.pct}%`)}>{t('Use score {s}', { s: `${shown.pct}%` })}</button>}
                  <span style={{ flex: 1 }} />
                  {(p.done || attempts.length > 0) && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={reopen}><Icon.refresh />{t('Send back for another try')}</button>}
                  <button className="btn btn-primary btn-sm" disabled={busy} onClick={save}>{t('Save feedback')}</button>
                </div>
                <Err>{err}</Err>
                {msg && <div className="form-ok">{msg}</div>}
                {p.reviewedAt && <div className="muted">{t('Last reviewed')} {fmtWhen(t, p.reviewedAt)}</div>}
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ---------- results as a spreadsheet ----------
function exportCsv(t, a, r) {
  const qids = a.practice?.qids || [];
  const head = [t('Student'), t('Email'), t('Status'), t('Score'), '%', t('Time'), t('Attempts'), t('Grade'), ...qids.map((_, i) => `Q${i + 1}`)];
  const rows = r.students.map((s) => {
    const wrong = new Set(s.wrong);
    return [s.name, s.email, t(s.status), s.count != null ? `${s.correct}/${s.count}` : '', s.pct ?? '', s.elapsed != null ? fmtSecs(s.elapsed) : '', s.attempts, s.grade || '',
      ...qids.map((q) => (s.count == null ? '' : wrong.has(q) ? '✗' : '✓'))];
  });
  const esc = (v) => { const x = String(v ?? ''); return /[",;\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
  const csv = '\ufeff' + [head, ...rows].map((row) => row.map(esc).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const el = document.createElement('a'); el.href = url; el.download = `${a.title.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'homework'}.csv`; el.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// ---------- a question's answer distribution ----------
function ChoiceStats({ q, item, names }) {
  const t = useT();
  const total = item.n || 1;
  const entries = q.type === 'spr'
    ? Object.entries(item.choices).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ key: k, label: k, count: v, ok: item.correctChoices?.includes(k) }))
    : q.choices.map((c, i) => ({ key: String(i), label: String.fromCharCode(65 + i), text: c, count: item.choices[String(i)] || 0, ok: item.correctChoices?.includes(String(i)) }));
  if (q.type === 'spr' && !entries.some((e) => e.ok)) entries.unshift({ key: 'correct', label: String(q.answer), count: 0, ok: true });
  const whoChose = (key) => item.wrong.filter((w) => String(w.answer) === key).map((w) => names[w.id]).filter(Boolean);
  return (
    <div className="choice-stats">
      {entries.map((e) => (
        <div key={e.key} className={`cs-row ${e.ok ? 'ok' : e.count ? 'bad' : ''}`}>
          <span className="cs-letter">{e.label}</span>
          <span className="cs-bar"><i style={{ width: `${(100 * e.count) / total}%` }} /></span>
          <span className="tnum cs-n">{e.count}</span>
          <span className="muted cs-who clamp1">{e.ok ? t('Correct answer') : whoChose(e.key).join(', ')}</span>
        </div>
      ))}
      {item.omitted > 0 && (
        <div className="cs-row"><span className="cs-letter">—</span><span className="cs-bar"><i style={{ width: `${(100 * item.omitted) / total}%` }} /></span><span className="tnum cs-n">{item.omitted}</span>
          <span className="muted cs-who clamp1">{t('Skipped')}: {item.wrong.filter((w) => w.answer == null || w.answer === '').map((w) => names[w.id]).join(', ')}</span></div>
      )}
    </div>
  );
}

function QuestionsTab({ r, names, onAssignSkill }) {
  const t = useT();
  const [sort, setSort] = useState('order');
  const [open, setOpen] = useState(null);
  const list = r.questions.slice();
  if (sort === 'hard') list.sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101));
  if (sort === 'slow') list.sort((a, b) => (b.avgTime ?? -1) - (a.avgTime ?? -1));
  const answered = r.questions.some((x) => x.n > 0);
  return (
    <div>
      <div className="toolbar" style={{ marginBottom: 8 }}>
        <div className="muted" style={{ flex: 1 }}>{answered ? t('Click a question to see it, how each student answered, and the explanation.') : t('Results appear here as soon as students submit.')}</div>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t('Sort')}>
          <option value="order">{t('In test order')}</option><option value="hard">{t('Most mistakes first')}</option><option value="slow">{t('Slowest first')}</option>
        </select>
      </div>
      <div className="ans-list">
        {list.map((x) => {
          const q = getQuestion(x.qid);
          const isOpen = open === x.qid;
          return (
            <div key={x.qid} className={`ans-row ${isOpen ? 'open' : ''}`}>
              <button className="ans-head" onClick={() => setOpen(isOpen ? null : x.qid)} aria-expanded={isOpen}>
                <span className={`q-num ${x.n ? (x.pct >= 75 ? 'ok' : x.pct < 50 ? 'bad' : 'mid') : 'blank'}`}>{x.position}</span>
                <span className="grow">
                  <span className="ttl">{q ? t(skillIndex[q.skill]?.name || q.skill) : `#${x.qid}`}</span>
                  <span className="muted clamp1">{q?.prompt}</span>
                </span>
                {q && <span className={`chip ${q.difficulty} hide-sm`}>{t(q.difficulty[0].toUpperCase() + q.difficulty.slice(1))}</span>}
                {x.commonWrong && x.commonWrong.count > 1 && <span className="chip hard hide-sm" title={t('Most common wrong answer')}>{answerText(q, x.commonWrong.answer)} × {x.commonWrong.count}</span>}
                <span className="q-stat">
                  {x.n ? <><PctBar value={x.pct} width={70} /><b className="tnum">{x.pct}%</b></> : <span className="muted">—</span>}
                </span>
                <span className="muted tnum ans-time" title={t('Average time')}>{x.avgTime ? fmtSecs(x.avgTime) : ''}</span>
                <Icon.chevron width="8" height="13" className="ans-chev" />
              </button>
              {isOpen && (
                <div className="ans-body">
                  <div className="q-summary">
                    <span><b>{x.correct}</b>/{x.n} {t('correct')}</span>
                    {x.avgTime && <span>{t('Average time')}: <b>{fmtSecs(x.avgTime)}</b></span>}
                    {q && <span>{t('Correct answer')}: <b>{correctText(q)}</b></span>}
                    {q && onAssignSkill && x.pct != null && x.pct < 75 && <button className="btn btn-ghost btn-sm" onClick={() => onAssignSkill(q.skill)}>{t('Assign practice on this skill')}</button>}
                  </div>
                  {q && x.n > 0 && <ChoiceStats q={q} item={x} names={names} />}
                  <QuestionDetail qid={x.qid} showAnswer={!!q && q.type !== 'spr' && !x.n} reveal />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SkillsTab({ r, onAssignSkill }) {
  const t = useT();
  if (!r.skills.length) return <div className="muted">{t('Results appear here as soon as students submit.')}</div>;
  return (
    <div className="card" style={{ padding: '6px 18px' }}>
      {r.skills.map((s) => (
        <div className="row" key={s.skill}>
          <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{t(skillIndex[s.skill]?.name || s.skill)}</div><div className="muted">{t('{n} answers', { n: s.n })} · {s.students} {t.n(s.students, 'student')}</div></div>
          <PctBar value={s.pct} width={140} />
          <b className={`tnum ${band(s.pct)}-text`} style={{ minWidth: 44, textAlign: 'right' }}>{s.pct}%</b>
          {onAssignSkill && <button className="btn btn-ghost btn-sm" onClick={() => onAssignSkill(s.skill)}>{t('Assign practice')}</button>}
        </div>
      ))}
    </div>
  );
}

function StudentsTab({ r, a, onOpen }) {
  const t = useT();
  const [f, setF] = useState('all');
  const counts = {
    all: r.students.length, todo: r.students.filter((s) => !s.done).length,
    review: r.students.filter((s) => s.done && !s.feedback && !s.grade).length, low: r.students.filter((s) => s.pct != null && s.pct < 60).length,
  };
  const list = r.students.filter((s) => f === 'all' || (f === 'todo' && !s.done) || (f === 'review' && s.done && !s.feedback && !s.grade) || (f === 'low' && s.pct != null && s.pct < 60));
  return (
    <div>
      <div className="seg" style={{ marginBottom: 10 }}>
        <button className={f === 'all' ? 'on' : ''} onClick={() => setF('all')}>{t('All')} · {counts.all}</button>
        <button className={f === 'todo' ? 'on' : ''} onClick={() => setF('todo')}>{t('Not done')} · {counts.todo}</button>
        <button className={f === 'review' ? 'on' : ''} onClick={() => setF('review')}>{t('To review')} · {counts.review}</button>
        {a.practice && <button className={f === 'low' ? 'on' : ''} onClick={() => setF('low')}>{t('Below 60%')} · {counts.low}</button>}
      </div>
      <div className="table-wrap">
        <table className="table admin-table">
          <thead><tr>
            <th>{t('Student')}</th><th>{t('Status')}</th>
            {a.practice && <><th>{t('Score')}</th><th>{t('Mistakes')}</th><th>{t('Time')}</th><th>{t('Attempts')}</th></>}
            <th>{t('Submitted')}</th><th>{t('Grade')}</th><th />
          </tr></thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id} className="clickable" onClick={() => onOpen(s.id)}>
                <td><div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Avatar user={s} size={30} /><div><b>{s.name}</b>{s.comment && <div className="muted clamp1" style={{ maxWidth: 220 }}>💬 {s.comment}</div>}</div></div></td>
                <td><StatusChip status={s.status} practice={!!a.practice} /></td>
                {a.practice && <>
                  <td>{s.count != null ? <ScoreChip correct={s.correct} count={s.count} /> : <span className="muted">—</span>}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{s.count != null ? <span className="tnum">{s.wrong.length - s.omitted}{s.omitted ? <span className="muted" title={t('Skipped')}> · {s.omitted} {t('skipped')}</span> : ''}</span> : '—'}</td>
                  <td className="tnum">{s.elapsed != null ? fmtSecs(s.elapsed) : '—'}</td>
                  <td className="tnum">{s.attempts}{s.attemptsAllowed ? <span className="muted"> / {s.attemptsAllowed}</span> : ''}</td>
                </>}
                <td style={{ whiteSpace: 'nowrap' }}>{s.doneAt ? <>{fmtDay(t, s.doneAt)}<div className={s.late ? 'warn-text' : 'muted'} style={{ fontSize: 12, fontWeight: s.late ? 600 : 400 }}>{fmtTime(t, s.doneAt)}{s.late ? ` · ${t('Late')}` : ''}</div></> : <span className="muted">—</span>}</td>
                <td>{s.grade ? <span className="chip accent">{s.grade}</span> : s.feedback ? <span className="muted">✓</span> : ''}</td>
                <td style={{ textAlign: 'right' }}><button className="btn btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); onOpen(s.id); }}>{a.practice && s.count != null ? t('Answers') : t('Open')}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && <div className="muted" style={{ padding: 14 }}>{t('Nothing here.')}</div>}
    </div>
  );
}

const BUCKETS = ['0–39%', '40–59%', '60–74%', '75–89%', '90–100%'];

export default function HomeworkReport({ gid, a, onClose, onChanged, onAssignSkill, onEdit }) {
  const t = useT();
  const [basis, setBasis] = useState('best');
  const [tab, setTab] = useState('students');
  const [student, setStudent] = useState(null);
  const { data: r, error, reload } = useAsync(() => api.get(`/groups/${gid}/assignments/${a.id}/report?basis=${basis}`), [gid, a.id, basis]);
  const names = useMemo(() => Object.fromEntries((r?.students || []).map((s) => [s.id, s.name])), [r]);
  const s = r?.summary;
  const maxB = r ? Math.max(1, ...r.distribution) : 1;
  useQuestions((r?.questions || []).map(q => q.qid));
  const hardest = r ? r.questions.filter((x) => x.n > 0).sort((x, y) => x.pct - y.pct).slice(0, 3) : [];
  const assignment = r?.assignment || a;

  return (
    <Modal onClose={onClose} size="xl" title={a.title}
      subtitle={[a.dueAt ? `${t('Due')} ${fmtWhen(t, a.dueAt)}` : t('No due date'), a.assigneeIds?.length ? t('{n} selected students', { n: a.assigneeIds.length }) : t('Whole group')].join(' · ')}>
      <Err>{error}</Err>
      {!r && !error && <Loading />}
      {r && (
        <div className="stack" style={{ gap: 16 }}>
          <div className="grid g4" style={{ gap: 10 }}>
            <div className="card tinted"><div className="stat-label">{t('Completed')}</div><div className="stat-value" style={{ fontSize: 26 }}>{s.done}<small>/ {s.assigned}</small></div>
              <div className="progress" style={{ marginTop: 8 }}><span style={{ width: `${s.assigned ? (100 * s.done) / s.assigned : 0}%` }} /></div>
              <div className="stat-foot">{[s.late && t('{n} late', { n: s.late }), s.overdue && t('{n} overdue', { n: s.overdue })].filter(Boolean).join(' · ') || ' '}</div></div>
            {a.practice ? <>
              <div className="card tinted"><div className="stat-label">{t('Average score')}</div><div className={`stat-value ${band(s.avgPct)}-text`} style={{ fontSize: 26 }}>{s.avgPct != null ? `${s.avgPct}%` : '—'}</div>
                <div className="stat-foot">{s.medianPct != null ? `${t('Median')} ${s.medianPct}% · ${s.minPct}–${s.maxPct}%` : t('No results yet')}</div></div>
              <div className="card tinted"><div className="stat-label">{t('Average time')}</div><div className="stat-value" style={{ fontSize: 26 }}>{fmtSecs(s.avgTime)}</div>
                <div className="stat-foot">{a.practice.minutes ? t('Limit {n} min', { n: a.practice.minutes }) : t('Untimed')}</div></div>
            </> : <div className="card tinted span2"><div className="stat-label">{t('Not done yet')}</div><div className="stat-value" style={{ fontSize: 26 }}>{s.notDone}</div></div>}
            <div className="card tinted"><div className="stat-label">{t('To review')}</div><div className="stat-value" style={{ fontSize: 26 }}>{s.toReview}</div><div className="stat-foot">{t('Done, no feedback yet')}</div></div>
          </div>

          {a.practice && s.submitted > 0 && (
            <div className="grid g2" style={{ gap: 12 }}>
              <div className="card">
                <h3>{t('Score distribution')}</h3>
                <div className="dist">
                  {r.distribution.map((n, i) => (
                    <div key={i} className="dist-col"><span className="tnum">{n || ''}</span><i className={['hard', 'hard', 'medium', 'easy', 'easy'][i]} style={{ height: `${(n / maxB) * 100}%` }} /><small>{BUCKETS[i]}</small></div>
                  ))}
                </div>
              </div>
              <div className="card">
                <h3>{t('Hardest questions')}</h3>
                {!hardest.length && <div className="muted">{t('No results yet')}</div>}
                {hardest.map((x) => {
                  const q = getQuestion(x.qid);
                  return (
                    <button key={x.qid} className="row row-btn" onClick={() => setTab('questions')}>
                      <span className="q-num bad">{x.position}</span>
                      <div className="grow" style={{ textAlign: 'left' }}><div className="ttl" style={{ fontSize: 14 }}>{q ? t(skillIndex[q.skill]?.name || q.skill) : `#${x.qid}`}</div>
                        <div className="muted">{x.commonWrong?.count > 1 ? t('Most chose {a} (correct: {c})', { a: answerText(q, x.commonWrong.answer), c: correctText(q) }) : t('{n} of {m} correct', { n: x.correct, m: x.n })}</div></div>
                      <b className={`tnum ${band(x.pct)}-text`}>{x.pct}%</b>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="toolbar" style={{ alignItems: 'center' }}>
            <div className="seg">
              <button className={tab === 'students' ? 'on' : ''} onClick={() => setTab('students')}>{t('Students')}</button>
              {a.practice && <button className={tab === 'questions' ? 'on' : ''} onClick={() => setTab('questions')}>{t('Questions')} · {r.questions.length}</button>}
              {a.practice && <button className={tab === 'skills' ? 'on' : ''} onClick={() => setTab('skills')}>{t('Skills')}</button>}
            </div>
            <span style={{ flex: 1 }} />
            {a.practice && (
              <select className="select" value={basis} onChange={(e) => setBasis(e.target.value)} aria-label={t('Which attempt to count')} title={t('Which attempt to count')}>
                <option value="best">{t('Best attempt')}</option><option value="first">{t('First attempt')}</option><option value="last">{t('Latest attempt')}</option>
              </select>
            )}
            {a.practice && <button className="btn btn-ghost btn-sm" onClick={() => exportCsv(t, assignment, r)}><Icon.download />{t('Export CSV')}</button>}
            {onEdit && <button className="btn btn-ghost btn-sm" onClick={onEdit}>{t('Edit')}</button>}
          </div>

          {tab === 'students' && <StudentsTab r={r} a={assignment} onOpen={setStudent} />}
          {tab === 'questions' && <QuestionsTab r={r} names={names} onAssignSkill={onAssignSkill} />}
          {tab === 'skills' && <SkillsTab r={r} onAssignSkill={onAssignSkill} />}
        </div>
      )}
      {student && <StudentWork gid={gid} assignment={assignment} uid={student} onClose={() => setStudent(null)} onChanged={() => { reload(); onChanged?.(); }} />}
    </Modal>
  );
}
