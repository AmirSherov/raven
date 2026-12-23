import { useState } from 'react';
import { api } from '../../api';
import { useT } from '../../i18n';
import Avatar from '../../components/Avatar';
import { Modal } from '../../components/Modal';
import { Heatmap, LineChart, SkillBars } from '../../components/Charts';
import { DOMAINS, skillIndex } from '../../data/taxonomy';
import { useQuestions } from '../../store';
import { getQuestion } from '../../data/bank';
import { Err, Loading, fmtWhen, useAsync } from './shared';
import { QuestionDetail, ScoreChip, StatusChip, answerText, correctText, fmtSecs } from './AttemptView';
import { StudentWork } from './HomeworkReport';
import { AttendanceChip, RateText } from './Attendance';

const pct = (sc) => (sc && sc.count ? Math.round((100 * (sc.correct || 0)) / sc.count) : null);

// Questions the student got wrong in homework, grouped by skill, each one openable in full.
function HomeworkMistakes({ items, onAssign }) {
  useQuestions(items.map(x => x.qid));
  const t = useT();
  const [open, setOpen] = useState(null);
  const [skill, setSkill] = useState('');
  const bySkill = {};
  for (const m of items) { const q = getQuestion(m.qid); if (q) bySkill[q.skill] = (bySkill[q.skill] || 0) + 1; }
  const top = Object.entries(bySkill).sort((a, b) => b[1] - a[1]);
  const list = items.filter((m) => !skill || getQuestion(m.qid)?.skill === skill);
  return (
    <div className="card">
      <div className="card-head" style={{ marginBottom: 8 }}>
        <div><h3>{t('Mistakes in homework')}</h3><div className="muted">{t('From the latest attempt of each homework. Click a question to see the answer and explanation.')}</div></div>
      </div>
      {!items.length && <div className="muted">{t('No mistakes in homework yet.')}</div>}
      {top.length > 0 && (
        <div className="skill-strip" style={{ marginBottom: 10 }}>
          <button className={`chip ${!skill ? 'solid' : ''}`} onClick={() => setSkill('')}>{t('All')} · {items.length}</button>
          {top.map(([id, n]) => <button key={id} className={`chip ${skill === id ? 'solid' : 'hard'}`} onClick={() => setSkill(skill === id ? '' : id)}>{t(skillIndex[id]?.name || id)} · {n}</button>)}
        </div>
      )}
      {skill && onAssign && <div style={{ marginBottom: 10 }}><button className="btn btn-ghost btn-sm" onClick={() => onAssign(skill)}>{t('Assign practice on this skill')}</button></div>}
      <div className="ans-list">
        {list.slice(0, 30).map((m, i) => {
          const q = getQuestion(m.qid);
          const key = `${m.assignmentId}-${m.qid}`;
          const isOpen = open === key;
          const blank = m.answer == null || m.answer === '';
          return (
            <div key={key + i} className={`ans-row ${isOpen ? 'open' : ''}`}>
              <button className="ans-head" onClick={() => setOpen(isOpen ? null : key)} aria-expanded={isOpen}>
                <span className={`q-num ${blank ? 'blank' : 'bad'}`}>✗</span>
                <span className="grow">
                  <span className="ttl">{q ? t(skillIndex[q.skill]?.name || q.skill) : `#${m.qid}`}</span>
                  <span className="muted clamp1">{m.assignment}</span>
                </span>
                <span className="ans-pair"><span className={blank ? 'muted' : 'bad-text'}>{blank ? t('Skipped') : answerText(q, m.answer)}</span>{q && <span className="muted"> → {correctText(q)}</span>}</span>
                <span className="muted tnum ans-time">{m.time ? fmtSecs(m.time) : ''}</span>
              </button>
              {isOpen && <div className="ans-body"><QuestionDetail qid={m.qid} answer={m.answer} /></div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Side panel a teacher opens from the roster: the whole picture of one student.
export default function StudentReport({ gid, uid, group, onClose, onAssign, onChanged }) {
  const t = useT();
  const { data: r, error, reload } = useAsync(() => api.get(`/groups/${gid}/members/${uid}/report`), [gid, uid]);
  const [work, setWork] = useState(null);
  const [hwFilter, setHwFilter] = useState('all');

  const skillRows = (d) => d.skills.map((s) => {
    const v = r?.skills?.[s.id];
    return { id: s.id, name: s.name, n: v?.attempted || 0, pct: v?.attempted ? Math.round((v.correct / v.attempted) * 100) : null };
  });
  const allRows = r ? DOMAINS.flatMap(skillRows).filter((x) => x.n >= 3).sort((a, b) => a.pct - b.pct) : [];
  const tests = r ? r.tests.filter((x) => x.exam || x.score?.count >= 20).slice().reverse() : [];

  return (
    <Modal onClose={onClose} variant="drawer" label={r?.name || t('Student')}
      head={<div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        {r && <Avatar user={r} size={40} />}
        <div style={{ minWidth: 0 }}><div style={{ fontWeight: 600, fontSize: 17 }}>{r?.name || '…'}</div><div className="muted">{r?.email}</div></div>
      </div>}>
        <div className="drawer-body" style={{ padding: 0 }}>
          <Err>{error}</Err>
          {!r && !error && <Loading />}
          {r && (
            <>
              <div className="grid g4" style={{ gap: 10 }}>
                <div className="card tinted"><div className="stat-label">{t('Accuracy')}</div><div className="stat-value" style={{ fontSize: 26 }}>{r.stats.accuracy != null ? `${r.stats.accuracy}%` : '—'}</div></div>
                <div className="card tinted"><div className="stat-label">{t('Latest test')}</div><div className="stat-value" style={{ fontSize: 26 }}>{r.stats.latestScore ?? '—'}</div><div className="stat-foot">{t('Goal')} {r.goal ?? '—'}</div></div>
                <div className="card tinted"><div className="stat-label">{t('Homework')}</div><div className="stat-value" style={{ fontSize: 26 }}>{r.stats.hwDone}/{r.stats.hwTotal}</div>
                  <div className="stat-foot">{r.homeworkAccuracy != null ? t('{n}% correct', { n: r.homeworkAccuracy }) : r.stats.hwOverdue ? t('{n} overdue', { n: r.stats.hwOverdue }) : ' '}</div></div>
                <div className="card tinted"><div className="stat-label">{t('Open mistakes')}</div><div className="stat-value" style={{ fontSize: 26 }}>{r.mistakes}</div>
                  <div className="stat-foot">{r.avgSecondsPerQuestion ? t('{s} per question', { s: fmtSecs(r.avgSecondsPerQuestion) }) : ' '}</div></div>
              </div>

              <div className="card">
                <div className="card-head" style={{ marginBottom: 8 }}>
                  <div><h3>{t('Activity')}</h3><div className="muted">{t('{n}/7 days', { n: r.stats.daysActive7 })} · {t('{n} answers', { n: r.stats.answers })}{r.examDate ? ` · ${t('Test on {date}', { date: t.date(r.examDate + 'T00:00:00', { month: 'short', day: 'numeric', year: 'numeric' }) })}` : ''}</div></div>
                </div>
                <Heatmap activity={r.activity} weeks={26} />
              </div>

              {r.tests.some(x => x.exam) && <section className="card"><h3>{t('Exams')}</h3>
                {r.tests.filter(x => x.exam).map(x => <div key={x.id} className="row">
                  <div className="grow">{x.title}<div className="muted">{fmtWhen(t,x.finishedAt)} · {t('violations')} {x.violations}</div></div>
                  <span>#{x.rank}</span><b>{x.score.total}</b>
                </div>)}
              </section>}
              {tests.length > 0 && (
                <div className="card">
                  <h3>{t('Score progress')}</h3>
                  <LineChart points={tests.map((x) => ({ value: x.score.total, label: t.date(x.finishedAt, { month: 'short', day: 'numeric' }) }))} goal={r.goal} goalLabel={t('Goal')} height={200} />
                </div>
              )}

              <div className="card">
                <div className="card-head" style={{ marginBottom: 8 }}>
                  <div><h3>{t('Weakest skills')}</h3><div className="muted">{t('Lowest accuracy (min. 3 questions)')}</div></div>
                </div>
                {!allRows.length && <div className="muted">{t('Not enough data yet.')}</div>}
                {allRows.slice(0, 5).map((x) => (
                  <div className="row" key={x.id}>
                    <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{t(x.name)}</div><div className="muted">{x.n} {t.n(x.n, 'question')}{r.mistakesBySkill[x.id] ? ` · ${r.mistakesBySkill[x.id]} ${t.n(r.mistakesBySkill[x.id], 'mistake')}` : ''}</div></div>
                    <span className={`tnum ${x.pct < 50 ? 'bad-text' : x.pct < 75 ? 'warn-text' : 'good-text'}`} style={{ fontWeight: 600 }}>{x.pct}%</span>
                    {onAssign && <button className="btn btn-ghost btn-sm" onClick={() => onAssign(x.id)} title={t('Creates homework with 10 questions on this skill for this student only')}>{t('Assign practice')}</button>}
                  </div>
                ))}
              </div>

              <div className="card">
                <div className="card-head" style={{ marginBottom: 6, flexWrap: 'wrap', gap: 8 }}>
                  <h3>{t('Homework')}</h3>
                  <div className="seg">
                    {[['all', t('All')], ['todo', t('Not done')], ['done', t('Done')]].map(([v, l]) => <button key={v} className={hwFilter === v ? 'on' : ''} onClick={() => setHwFilter(v)}>{l}</button>)}
                  </div>
                </div>
                {!r.homework.length && <div className="muted">{t('No homework yet')}</div>}
                {r.homework.filter((h) => hwFilter === 'all' || (hwFilter === 'done' ? h.done : !h.done)).map((h) => {
                  const a = group?.assignments.find((x) => x.id === h.id);
                  return (
                    <button className="row row-btn" key={h.id} onClick={() => a && setWork(a)} disabled={!a}>
                      <span className={`check ${h.done ? 'on' : ''}`} aria-hidden="true">{h.done ? '✓' : ''}</span>
                      <div className="grow" style={{ textAlign: 'left' }}>
                        <div className="ttl" style={{ fontSize: 14 }}>{h.title}</div>
                        <div className="muted">{h.dueAt ? `${t('Due')} ${fmtWhen(t, h.dueAt)}` : t('No due date')}{h.done ? ` · ${t('Done')} ${fmtWhen(t, h.doneAt)}` : ''}{h.attempts > 1 ? ` · ${t('{n} attempts', { n: h.attempts })}` : ''}</div>
                      </div>
                      {h.score && <ScoreChip correct={h.score.correct} count={h.score.count} />}
                      {h.grade && <span className="chip accent">{h.grade}</span>}
                      <StatusChip status={h.status} practice={h.practice} />
                    </button>
                  );
                })}
              </div>

              {r.attendance && (
                <div className="card">
                  <div className="card-head" style={{ marginBottom: 8 }}>
                    <div><h3>{t('Attendance')}</h3>
                      <div className="muted">{r.attendance.summary.marked ? [t('Present'), r.attendance.summary.present, '·', t('Came late'), r.attendance.summary.late, '·', t('Absent'), r.attendance.summary.absent, '·', t('Excused'), r.attendance.summary.excused].join(' ') : t('No marks yet')}</div></div>
                    <RateText rate={r.attendance.summary.rate} size={24} />
                  </div>
                  {r.attendance.lessons.length > 0 && (
                    <div className="att-strip" aria-label={t('Recent lessons')}>
                      {r.attendance.lessons.slice(0, 20).reverse().map((l) => (
                        <span key={l.id} className={`att-dot ${l.status || ''}`} title={`${fmtWhen(t, l.startsAt)}${l.title ? ` · ${l.title}` : ''} — ${l.status ? t({ present: 'Present', late: 'Came late', absent: 'Absent', excused: 'Excused' }[l.status]) : t('Not marked')}${l.note ? ` (${l.note})` : ''}`} />
                      ))}
                    </div>
                  )}
                  {r.attendance.lessons.filter((l) => l.status && l.status !== 'present').slice(0, 6).map((l) => (
                    <div className="row" key={l.id}>
                      <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{fmtWhen(t, l.startsAt)}</div><div className="muted">{[l.title, l.note].filter(Boolean).join(' · ') || ' '}</div></div>
                      <AttendanceChip status={l.status} />
                    </div>
                  ))}
                </div>
              )}

              <HomeworkMistakes items={r.homeworkMistakes || []} onAssign={onAssign} />

              <div className="card">
                <h3>{t('Tests and drills')}</h3>
                {!r.tests.length && <div className="muted">{t('No finished tests yet.')}</div>}
                {r.tests.slice(0, 12).map((x) => (
                  <div className="row" key={x.id}>
                    <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{x.title || t('Practice')}</div><div className="muted">{fmtWhen(t, x.finishedAt)} · {x.score.correct}/{x.score.count}</div></div>
                    <b className="tnum">{x.score.count >= 20 ? x.score.total : `${pct(x.score)}%`}</b>
                  </div>
                ))}
              </div>

              <details className="card">
                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{t('All skills')}</summary>
                {DOMAINS.map((d) => (
                  <div key={d.id} style={{ marginTop: 16 }}>
                    <div className="muted" style={{ marginBottom: 8, fontWeight: 600 }}>{t(d.name)}</div>
                    <SkillBars rows={skillRows(d)} />
                  </div>
                ))}
              </details>
            </>
          )}
        </div>
        {work && <StudentWork gid={gid} assignment={work} uid={uid} onClose={() => setWork(null)} onChanged={() => { reload(); onChanged?.(); }} />}
    </Modal>
  );
}
