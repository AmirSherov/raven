import { api } from '../../api';
import { useT } from '../../i18n';
import Avatar from '../../components/Avatar';
import { Icon } from '../../components/Icons';
import { skillIndex } from '../../data/taxonomy';
import { Empty, Err, Loading, relDay, useAsync } from './shared';

const daysSince = (iso) => (iso ? Math.round((Date.now() - new Date(iso + 'T12:00:00').getTime()) / 86400000) : Infinity);
const band = (p) => (p == null ? '' : p < 55 ? 'lo' : p < 75 ? 'mid' : 'hi');

/** Reasons a student needs the teacher's attention, most urgent first. */
export function risksOf(t, s, overdue = 0) {
  const out = [];
  const idle = daysSince(s.lastActive);
  if (idle >= 7) out.push(idle === Infinity ? t('Never practiced') : t('Inactive {n} days', { n: idle }));
  if (overdue > 0) out.push(t('{n} overdue', { n: overdue }));
  if (s.accuracy != null && s.answers >= 20 && s.accuracy < 55) out.push(t('Accuracy {n}%', { n: s.accuracy }));
  if (s.attendance != null && s.lessonsMarked >= 3 && s.attendance < 75) out.push(t('Attendance {n}%', { n: s.attendance }));
  if (s.hwTotal >= 2 && s.hwDone / s.hwTotal < 0.5) out.push(t('Homework {a}/{b}', { a: s.hwDone, b: s.hwTotal }));
  return out;
}

// Class-wide view for the teacher: who needs help and which skills to teach next.
export default function InsightsTab({ gid, group, onOpenStudent, onAssignSkill }) {
  const t = useT();
  const { data, error } = useAsync(() => api.get(`/groups/${gid}/insights`), [gid]);
  if (error && !data) return <Err>{error}</Err>;
  if (!data) return <Loading />;
  if (!group.members.length) return <Empty title={t('No students yet')} text={t('Add students to see class insights.')} />;

  const members = group.members;
  const active7 = members.filter((m) => m.stats.daysActive7 > 0).length;
  const withAcc = members.filter((m) => m.stats.accuracy != null);
  const avgAcc = withAcc.length ? Math.round(withAcc.reduce((a, m) => a + m.stats.accuracy, 0) / withAcc.length) : null;
  const hwT = members.reduce((a, m) => a + m.stats.hwTotal, 0), hwD = members.reduce((a, m) => a + m.stats.hwDone, 0);
  const skills = Object.entries(data.skills)
    .filter(([id, v]) => skillIndex[id] && v.attempted >= 5)
    .map(([id, v]) => ({ id, ...v, pct: Math.round((100 * v.correct) / v.attempted) }))
    .sort((a, b) => a.pct - b.pct);
  const gridSkills = skills.slice(0, 8);
  const attention = members.map((m) => ({ m, risks: risksOf(t, m.stats, data.overdue[m.id] || 0) })).filter((x) => x.risks.length)
    .sort((a, b) => b.risks.length - a.risks.length);
  const maxDay = Math.max(1, ...data.activity.map((d) => d.students));

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="grid g4">
        <div className="card"><div className="stat-label"><Icon.users />{t('Active this week')}</div><div className="stat-value">{active7}<small>/ {members.length}</small></div></div>
        <div className="card"><div className="stat-label"><Icon.target />{t('Average accuracy')}</div><div className="stat-value">{avgAcc != null ? `${avgAcc}%` : '—'}</div></div>
        <div className="card"><div className="stat-label"><Icon.check />{t('Homework done')}</div><div className="stat-value">{hwT ? `${Math.round((100 * hwD) / hwT)}%` : '—'}</div><div className="stat-foot">{hwD}/{hwT}</div></div>
        <div className="card"><div className="stat-label"><Icon.fire />{t('Need attention')}</div><div className="stat-value">{attention.length}</div></div>
      </div>

      <div className="grid g3">
        <div className="card span2">
          <h3>{t('Class activity')}</h3>
          <div className="muted">{t('Students who practiced each day, last 4 weeks')}</div>
          <div className="bars" style={{ height: 120 }}>
            {data.activity.map((d) => (
              <div className="bar" key={d.day} title={`${relDay(t, new Date(d.day + 'T12:00:00').getTime())}: ${d.students}`}>
                <i style={{ height: `${(d.students / maxDay) * 100}%` }} />
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <h3>{t('Need attention')}</h3>
          <div className="muted" style={{ marginBottom: 6 }}>{t('Inactive, overdue or struggling')}</div>
          {!attention.length && <div className="muted" style={{ paddingTop: 8 }}>{t('Everyone is on track.')}</div>}
          {attention.slice(0, 6).map(({ m, risks }) => (
            <button key={m.id} className="g-row" style={{ cursor: 'pointer', padding: '8px 0' }} onClick={() => onOpenStudent(m.id)}>
              <Avatar user={m} size={30} />
              <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{m.name}</div><div className="risk">{risks.join(' · ')}</div></div>
              <Icon.chevron className="chev" />
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div><h3>{t('Skills to teach next')}</h3><div className="muted">{t('Class accuracy by skill (latest answer to each question, min. 5 answers)')}</div></div>
        </div>
        {!skills.length && <div className="muted">{t('Not enough data yet.')}</div>}
        {skills.slice(0, 6).map((s) => (
          <div className="row" key={s.id}>
            <div className="grow">
              <div className="ttl" style={{ fontSize: 14 }}>{t(skillIndex[s.id].name)}</div>
              <div className="muted">{t('{n} students', { n: s.students })} · {s.attempted} {t.n(s.attempted, 'question')}</div>
            </div>
            <div style={{ width: 140 }} className="hide-sm"><div className="progress"><span style={{ width: `${s.pct}%`, background: s.pct < 55 ? 'var(--bad)' : s.pct < 75 ? 'var(--warn)' : 'var(--good)' }} /></div></div>
            <b className="tnum" style={{ width: 44, textAlign: 'right' }}>{s.pct}%</b>
            <button className="btn btn-ghost btn-sm" onClick={() => onAssignSkill(s.id)}>{t('Assign practice')}</button>
          </div>
        ))}
      </div>

      {gridSkills.length > 0 && (
        <div className="card">
          <h3>{t('Student × skill')}</h3>
          <div className="muted" style={{ marginBottom: 14 }}>{t('Accuracy of each student in the class’s weakest skills. Click a name for the full report.')}</div>
          <div className="table-wrap">
            <div className="skill-grid" style={{ '--cols': gridSkills.length, minWidth: 180 + gridSkills.length * 64 }}>
              <div />
              {gridSkills.map((s) => <div key={s.id} className="h" title={t(skillIndex[s.id].name)}>{t(skillIndex[s.id].name)}</div>)}
              {members.map((m) => [
                <button key={'n' + m.id} className="n link-btn" style={{ color: 'var(--text)', textAlign: 'left', fontWeight: 500 }} onClick={() => onOpenStudent(m.id)}>{m.name}</button>,
                ...gridSkills.map((s) => {
                  const p = s.perStudent[m.id];
                  return <div key={m.id + s.id} className={`c ${band(p)}`}>{p ?? '·'}</div>;
                }),
              ])}
            </div>
          </div>
        </div>
      )}

      {data.practice.length > 0 && (
        <div className="card">
          <h3>{t('Practice sets')}</h3>
          <div className="muted" style={{ marginBottom: 6 }}>{t('Average result of homework sets run in Raven')}</div>
          {data.practice.map((p) => (
            <div className="row" key={p.id}>
              <div className="grow"><div className="ttl" style={{ fontSize: 14 }}>{p.title}</div><div className="muted">{t('{a} of {b} submitted', { a: p.submitted, b: members.length })}</div></div>
              <b className="tnum">{p.avg != null ? `${p.avg}%` : '—'}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
