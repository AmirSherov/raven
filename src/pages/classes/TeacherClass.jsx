import { useState } from 'react';
import { api } from '../../api';
import { go, useRoute } from '../../router';
import { useT } from '../../i18n';
import ExamsTab from '../exams/ExamsTab';
import GroupForm from './GroupForm';
import HomeworkTab from './Homework';
import LessonsTab from './Lessons';
import StudentsTab from './Students';
import InsightsTab from './Insights';
import Gradebook from './Gradebook';
import AttendanceTab from './Attendance';
import StudentReport from './StudentReport';
import { homeworkDraft, setHomeworkDraft } from './classesState';
import { skillIndex } from '../../data/taxonomy';
import { Err, Loading, fmtWhen, scheduleText, useAsync } from './shared';
import { confirmDialog } from '../../components/Modal';

function Settings({ gid, group, reload }) {
  const t = useT();
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState('');
  const archive = async () => {
    if (!await confirmDialog(group.isArchived ? t('Restore this group?') : t('Archive this group? Students will no longer see it, but nothing is deleted.'))) return;
    try { await api.patch(`/groups/${gid}`, { isArchived: !group.isArchived }); group.isArchived ? reload() : go('classes'); } catch (e) { setErr(e.message); }
  };
  const remove = async () => {
    if (!await confirmDialog(t('Permanently delete “{name}” with all its lessons, homework and files?', { name: group.name }))) return;
    try { await api.del(`/groups/${gid}`); go('classes'); } catch (e) { setErr(e.message); }
  };
  return (
    <div className="card" style={{ maxWidth: 720 }}>
      <GroupForm key={group.id} initial={group} submitLabel={t('Save changes')} onCancel={reload}
        onSubmit={async (f) => {
          await api.patch(`/groups/${gid}`, { name: f.name, description: f.description, color: f.color, schedule: f.schedule, timezone: f.timezone, meetingUrl: f.meetingUrl });
          setSaved(true); setTimeout(() => setSaved(false), 2500); reload();
        }} />
      {saved && <div className="form-ok">{t('Saved')}</div>}
      <hr style={{ border: 0, borderTop: '1px solid var(--hairline)', margin: '22px 0' }} />
      <Err>{err}</Err>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button className="btn btn-ghost" onClick={archive}>{group.isArchived ? t('Restore group') : t('Archive group')}</button>
        <button className="btn btn-ghost" style={{ color: 'var(--bad)' }} onClick={remove}>{t('Delete group')}</button>
      </div>
    </div>
  );
}

export default function TeacherClass({ id }) {
  const t = useT();
  const gid = Number(id);
  const requested = useRoute().query.get('tab');
  const tab = ['exams', 'gradebook', 'attendance', 'insights', 'students', 'lessons', 'settings'].includes(requested) ? requested : 'homework';
  const setTab = value => go('classes/' + gid + '?tab=' + value);
  const { data: g, error, reload, loading } = useAsync(() => api.get(`/groups/${gid}`), [gid]);
  const [report, setReport] = useState(null);
  const [preset, setPreset] = useState(() => homeworkDraft(gid));
  // Opens the homework editor with a practice set on one skill, for the whole group or for one student.
  const assignSkill = (skill, uid) => {
    setReport(null);
    const who = uid ? g?.members.find((m) => m.id === uid) : null;
    setPreset({
      title: who ? t('Practice · {name} · {student}', { name: t(skillIndex[skill]?.name || skill), student: who.name }) : t('Practice · {name}', { name: t(skillIndex[skill]?.name || skill) }),
      presetPractice: { kind: 'set', skill, count: 10, difficulty: 'all', section: 'all' }, assigneeIds: uid ? [uid] : null,
    });
    setTab('homework');
  };
  if (error && !g) return <div className="page"><button className="btn btn-ghost btn-sm" onClick={() => go('classes')}>← {t('All classes')}</button><div style={{ height: 14 }} /><Err>{error}</Err></div>;
  if (!g) return <div className="page"><Loading /></div>;
  const toReview = g.assignments.reduce((n, a) => n + (a.toReview || 0), 0);
  const tabs = [['homework', `${t('Homework')}${toReview ? ` · ${toReview}` : ''}`], ['exams', t('Exams')], ['gradebook', t('Gradebook')], ['attendance', `${t('Attendance')}${g.unmarkedLessons ? ` · ${g.unmarkedLessons}` : ''}`], ['insights', t('Insights')], ['students', `${t('Students')} · ${g.memberCount}`], ['lessons', t('Lessons')], ['settings', t('Settings')]];
  return (
    <div className="page" style={{ opacity: loading ? 0.85 : 1 }}>
      <button className="btn btn-plain btn-sm" style={{ paddingLeft: 0 }} onClick={() => go('classes')}>‹ {t('All classes')}</button>
      <div className={`class-hero gc-${g.color}`} style={{ marginTop: 14 }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h1 className="title" style={{ fontSize: 32 }}>{g.name}{g.isArchived && <span className="chip" style={{ marginLeft: 12, verticalAlign: 'middle' }}>{t('Archived')}</span>}</h1>
          {g.description && <p className="subtitle" style={{ fontSize: 15 }}>{g.description}</p>}
          <div className="class-meta"><span>{scheduleText(t, g.schedule)}</span>{g.schedule.length > 0 && <span className="muted">({g.timezone.replace(/_/g, ' ')})</span>}</div>
        </div>
        <div className="class-next">
          <small>{t('Next lesson')}</small>
          {g.nextLesson ? <><b>{fmtWhen(t, g.nextLesson.startsAt)}</b>{g.nextLesson.title && <span>{g.nextLesson.title}</span>}{g.nextLesson.meetingUrl && <a className="btn btn-primary btn-sm" href={g.nextLesson.meetingUrl} target="_blank" rel="noopener noreferrer">{t('Open lesson link')}</a>}</> : <b>—</b>}
        </div>
      </div>
      <div style={{ margin: '20px 0 18px', overflowX: 'auto' }}><div className="seg">{tabs.map(([v, l]) => <button key={v} className={tab === v ? 'on' : ''} onClick={() => setTab(v)}>{l}</button>)}</div></div>
      {tab === 'homework' && <HomeworkTab gid={gid} group={g} reload={reload} preset={preset} clearPreset={() => { setPreset(null); setHomeworkDraft(null); }} onAssignSkill={assignSkill} />}
      {tab === 'exams' && <ExamsTab group={g} />}
      {tab === 'attendance' && <AttendanceTab gid={gid} group={g} onOpenStudent={setReport} reload={reload} />}
      {tab === 'gradebook' && <Gradebook gid={gid} group={g} onOpenStudent={setReport} reload={reload} />}
      {tab === 'insights' && <InsightsTab gid={gid} group={g} onOpenStudent={setReport} onAssignSkill={assignSkill} />}
      {tab === 'lessons' && <LessonsTab gid={gid} group={g} reload={reload} />}
      {tab === 'students' && <StudentsTab gid={gid} group={g} reload={reload} onOpenStudent={setReport} />}
      {tab === 'settings' && <Settings gid={gid} group={g} reload={reload} />}
      {report && <StudentReport gid={gid} uid={report} group={g} onClose={() => setReport(null)} onAssign={(skill) => assignSkill(skill, report)} onAssignGroup={assignSkill} onChanged={reload} />}
    </div>
  );
}
