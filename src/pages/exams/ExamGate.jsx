import { lazy, Suspense, useEffect, useState } from 'react';
import { api } from '../../api';
import { useStore } from '../../store';
import { setQuestions } from '../../data/bank';
import { useT } from '../../i18n';
import { go } from '../../router';
import { isNewResult } from './seen';

const Room = lazy(() => import('./Room'));
export const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('raven-exam') : null;
// The exam this tab chose to continue: opening its page remounts the gate, which must not lock it again.
let resumed = null;
export function ExamGate({ route, children }) {
  const user = useStore((s) => s.user);
  const active = useStore((s) => s.activeExam);
  const [seized, block] = useState(() => (active?.id === resumed ? null : active?.id));
  // A tab that learns about the exam from a refresh has no learning data to show: lock it in the same render.
  const blocked = seized || (route.name !== 'exam' && active?.id);
  const t = useT();
  useEffect(() => {
    function lock(id) {
      if (user.role !== 'student' || window.examOwner === id) return;
      setQuestions([]);
      resumed = null;
      block(id);
    }
    const onLock = (e) => lock(e.detail);
    const onTab = (e) => {
      if (e.data.uid === user.id) lock(e.data.id);
    };
    window.addEventListener('exam-lock', onLock);
    channel?.addEventListener('message', onTab);
    return () => {
      window.removeEventListener('exam-lock', onLock);
      channel?.removeEventListener('message', onTab);
    };
  }, [user.id]);
  useEffect(() => {
    if (!blocked) return;
    const check = () =>
      api
        .get('/me/state')
        .then((s) => {
          if (!s.activeExam) location.reload();
        })
        .catch(() => {});
    const timer = setInterval(check, 2000);
    return () => clearInterval(timer);
  }, [blocked]);
  if (blocked)
    return (
      <main className="exam-center">
        <section className="card">
          <h1>{t('Exam in progress')}</h1>
          <p>{t('Return to the exam tab.')}</p>
          <button
            className="btn btn-outline"
            onClick={() => {
              resumed = blocked;
              history.replaceState(null, '', '#/exam/' + blocked);
              window.dispatchEvent(new Event('hashchange'));
              block(null);
            }}
          >
            {t('Reconnect after losing connection')}
          </button>
        </section>
      </main>
    );
  if (route.name === 'exam' && Number(route.param))
    return (
      <Suspense fallback={<div className="spinner" />}>
        <Room key={route.param} id={Number(route.param)} user={user} />
      </Suspense>
    );
  return children;
}

export function ExamBanners({ route }) {
  const t = useT();
  const [list, set] = useState([]);
  const [err, error] = useState('');
  useEffect(() => {
    const load = () =>
      api
        .get('/classes/exams')
        .then(set)
        .catch(() => {});
    load();
    let socket,
      stopped = false;
    api
      .post('/classes/exams/ticket')
      .then(({ ticket }) => {
        if (stopped) return;
        socket = new WebSocket(
          (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/ws/exam-overview?ticket=' + ticket,
        );
        socket.onmessage = (e) => {
          if (JSON.parse(e.data).type === 'overview.update') load();
        };
      })
      .catch(() => {});
    const timer = setInterval(load, 10000);
    return () => {
      stopped = true;
      socket?.close();
      clearInterval(timer);
    };
  }, []);
  const history = route.name === 'progress';
  const rows = list.filter(
    (x) =>
      (history ? x.status === 'finished' && x.statusMe === 'submitted' : x.status !== 'finished' || isNewResult(x)) &&
      !(route.name === 'classes' && route.param && x.groupId !== Number(route.param)),
  );
  if (!rows.length && route.name !== 'classes') return null;
  return (
    <div className="exam-banners">
      {rows.map((x) => (
        <button className="exam-banner" key={x.id} onClick={() => go('exam/' + x.id)}>
          <b>
            {t('Exam')} · {x.title}
          </b>
          <span>
            {x.status === 'scheduled'
              ? new Date(x.scheduledAt).toLocaleString()
              : !history && x.status === 'finished'
                ? t('Results are ready')
              : history
                ? x.score?.total || t('Awaiting publication')
                : t(
                    x.statusMe === 'submitted'
                      ? 'Attempt finished'
                      : x.statusMe === 'disqualified'
                        ? 'Attempt disqualified'
                        : 'Enter room',
                  )}{' '}
            ›
          </span>
        </button>
      ))}
      {route.name === 'classes' && (
        <form
          className="exam-row ex-join"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const x = await api.post('/exams/join', { code: e.target.elements.code.value });
              go('exam/' + x.id);
            } catch (e) {
              error(e.message);
            }
          }}
        >
          <label htmlFor="ex-code-input">{t('Have a room code?')}</label>
          <input
            id="ex-code-input"
            minLength={6}
            autoComplete="off"
            className="input"
            name="code"
            required
            maxLength={6}
            placeholder={t('Exam code')}
            aria-label={t('Exam code')}
          />
          <button className="btn btn-outline">{t('Join exam')}</button>
          <span role="alert">{err}</span>
        </form>
      )}
    </div>
  );
}
