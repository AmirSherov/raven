import { lazy, Suspense, useState } from 'react';
import { api } from '../api';
import { go } from '../router';
import { useT } from '../i18n';
import { useStore } from '../store';
import GroupForm from './classes/GroupForm';
import { Empty, Err, Loading, Modal, fmtWhen, scheduleText, useAsync } from './classes/shared';
import { refreshOverview } from './classes/classesState';

const TeacherClass = lazy(() => import('./classes/TeacherClass'));
const StudentClass = lazy(() => import('./classes/StudentClass'));

function ClassCard({ g, staff }) {
  const t = useT();
  return (
    <button className={`card class-card gc-${g.color}`} onClick={() => go('classes/' + g.id)}>
      <div className="class-card-top">
        <h3>{g.name}</h3>
        {staff ? (g.toReview > 0 && <span className="chip medium">{t('{n} to review', { n: g.toReview })}</span>) : (g.openHomework > 0 && <span className="chip accent">{t('{n} homework', { n: g.openHomework })}</span>)}
      </div>
      <div className="muted">{scheduleText(t, g.schedule)}</div>
      <div className="class-card-foot">
        <span>{g.nextLesson ? <><small>{t('Next')}</small> <b>{fmtWhen(t, g.nextLesson.startsAt)}</b></> : <span className="muted">{t('No upcoming lessons')}</span>}</span>
        <span className="muted">{staff ? `${g.memberCount} ${t.n(g.memberCount, 'student')}` : g.teacher?.name}</span>
      </div>
    </button>
  );
}

function TeacherList({ user }) {
  const t = useT();
  const [archived, setArchived] = useState(false);
  const { data, error, loading, reload } = useAsync(() => api.get(`/groups?archived=${archived}`), [archived]);
  const [creating, setCreating] = useState(false);
  return (
    <div className="page">
      <div className="page-head">
        <div><p className="eyebrow">{t('Classroom')}</p><h1 className="title">{t('Your groups')}</h1><p className="subtitle">{t('Schedule lessons, give homework and follow every student.')}</p></div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="seg"><button className={!archived ? 'on' : ''} onClick={() => setArchived(false)}>{t('Active')}</button><button className={archived ? 'on' : ''} onClick={() => setArchived(true)}>{t('Archived')}</button></div>
          <button className="btn btn-primary" onClick={() => setCreating(true)}>+ {t('New group')}</button>
        </div>
      </div>
      <Err>{error}</Err>
      {loading && !data && <Loading />}
      {data && !data.length && (archived ? <Empty title={t('No archived groups')} /> : <Empty title={t('Create your first group')} text={t('A group is a class of students with its own schedule, lessons and homework.')} action={<button className="btn btn-primary" onClick={() => setCreating(true)}>{t('Create group')}</button>} />)}
      <div className="grid g3">{data?.map((g) => <ClassCard key={g.id} g={g} staff />)}</div>
            {creating && (
        <Modal title={t('New group')} onClose={() => setCreating(false)} wide>
          <GroupForm submitLabel={t('Create group')} onCancel={() => setCreating(false)}
            onSubmit={async (f) => { const g = await api.post('/groups', { name: f.name, description: f.description, color: f.color, schedule: f.schedule, timezone: f.timezone, meetingUrl: f.meetingUrl }); reload(); go('classes/' + g.id); }} />
        </Modal>
      )}
    </div>
  );
}

function StudentList() {
  const t = useT();
  const { data, error, loading, reload } = useAsync(() => api.get('/classes'), []);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const join = async () => {
    setBusy(true); setErr('');
    try { const g = await api.post('/classes/join', { code: code.trim() }); setCode(''); refreshOverview(true); reload(); go('classes/' + g.id); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div className="page">
      <div className="page-head">
        <div><p className="eyebrow">{t('Classroom')}</p><h1 className="title">{t('My classes')}</h1><p className="subtitle">{t('Your lessons, homework and teacher’s materials in one place.')}</p></div>
      </div>
      <Err>{error}</Err>
      {loading && !data && <Loading />}
      <div className="grid g3">{data?.map((g) => <ClassCard key={g.id} g={g} />)}</div>
      {data && !data.length && <Empty title={t('You are not in a class yet')} text={t('Ask your teacher to add you, or enter the join code they gave you.')} />}
      <div className="card" style={{ marginTop: 18, maxWidth: 520 }}>
        <h3>{t('Join a class')}</h3>
        <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
          <input className="input" style={{ flex: 1, textTransform: 'uppercase', letterSpacing: '0.12em' }} value={code} maxLength={12} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && code.trim().length >= 4) join(); }} placeholder={t('Join code')} aria-label={t('Join code')} />
          <button className="btn btn-primary" disabled={busy || code.trim().length < 4} onClick={join}>{t('Join')}</button>
        </div>
        <Err>{err}</Err>
      </div>
    </div>
  );
}

export default function Classes({ id }) {
  const user = useStore((s) => s.user);
  const staff = user.role === 'admin';
  const Detail = staff ? TeacherClass : StudentClass;
  return (
    <Suspense fallback={<div className="page"><Loading /></div>}>
      {id ? <Detail key={id} id={id} /> : staff ? <TeacherList user={user} /> : <StudentList />}
    </Suspense>
  );
}
