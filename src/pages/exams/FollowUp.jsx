// Under a live exam result: the topics that cost the most points and the work that fixes them.
import { useState } from 'react';
import { api } from '../../api';
import { useT } from '../../i18n';
import { go } from '../../router';
import { skillIndex } from '../../data/taxonomy';
import { Icon } from '../../components/Icons';
import { setHomeworkDraft } from '../classes/classesState';

const PER_TOPIC = 5;

function Card({ title, info, topics, children }) {
  const t = useT();
  return (
    <section className="card next-step ex-follow">
      <div className="grow">
        <p className="eyebrow">{t('Next step')}</p>
        <h2>{title}</h2>
        <p className="muted">{info}</p>
        {topics.length > 0 && (
          <div className="ex-topics">
            {topics.map((x) => (
              <span className="chip" key={x.skill}>
                {t(skillIndex[x.skill]?.name || x.skill)} · {x.correct}/{x.count}
              </span>
            ))}
          </div>
        )}
      </div>
      {children && <div className="next-actions">{children}</div>}
    </section>
  );
}

/** Student: similar questions from the open bank. Exam questions themselves stay reserved. */
export function StudentFollowUp({ exam, result }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { focus, practice } = result;
  // The exam page can be open since before the exam, without the app's data: load the app afresh.
  const open = (id) => {
    history.replaceState(null, '', '#/' + id);
    location.reload();
  };
  const start = async () => {
    setBusy(true);
    setError('');
    try {
      const s = await api.post('/sessions', {
        config: { title: `${t('After exam')} · ${exam.title}`, mode: 'smart', timed: false },
        selection: { kind: 'exam', examId: exam.id, count: 10 },
      });
      open('test/' + s.id);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  if (!focus.length)
    return <Card title={t('Every answer is correct')} info={t('Nothing to fix after this exam.')} topics={focus} />;
  const done = practice?.status === 'done';
  const resume = practice && !done;
  return (
    <Card
      title={t(done ? 'Practice after the exam is done' : 'Practice the topics that cost you points')}
      info={
        done
          ? t('Your result: {a} of {b}. Mistakes from it are in your review.', { a: practice.correct, b: practice.count })
          : t('Similar questions at the level of your mistakes. They will not repeat the exam.')
      }
      topics={focus}
    >
      <button className={`btn btn-lg ${done ? 'btn-outline' : 'btn-primary'}`} disabled={busy} onClick={resume ? () => open('test/' + practice.id) : start}>
        {resume ? t('Continue') : `${t(done ? 'Practice again' : 'Start practice')} · 10`} <Icon.arrow />
      </button>
      {done && (
        <button className="btn btn-plain btn-sm" onClick={() => open('results/' + practice.id)}>
          {t('Results')}
        </button>
      )}
      {error && <small role="alert">{error}</small>}
    </Card>
  );
}

/** Teacher: opens the homework editor with the weak topics filled in, for the class or for one student. */
export function TeacherFollowUp({ exam, focus, student }) {
  const t = useT();
  if (!focus?.length) return null;
  const assign = () => {
    setHomeworkDraft({
      groupId: exam.groupId,
      title: [t('After exam'), exam.title, student?.name].filter(Boolean).join(' · ').slice(0, 160),
      presetPractice: { kind: 'set', skills: focus.map((x) => x.skill), count: focus.length * PER_TOPIC, difficulty: 'all', section: 'all' },
      assigneeIds: student ? [student.userId] : null,
    });
    go('classes/' + exam.groupId);
  };
  return (
    <Card
      title={t(student ? 'Weakest topics of this student' : 'Weakest topics of the class')}
      info={t('Homework with {n} questions from the open bank. You can change it before assigning.', { n: focus.length * PER_TOPIC })}
      topics={focus}
    >
      <button className="btn btn-primary" onClick={assign}>
        {t('Create homework')} <Icon.arrow />
      </button>
    </Card>
  );
}
