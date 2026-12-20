import { ExamFacts, ModuleTrack, Steps, SymbolBox, Status } from './ExamUI';
import { Icon } from '../../components/Icons';
import { useEffect, useState } from 'react';
import { useT } from '../../i18n';
import { useRoom, timeText } from './useRoom';
import { useExamGuard } from './useExamGuard';
import TestRunner from '../TestRunner';
import Monitor from './Monitor';
import Results from './Results';

function exit(route = 'classes') {
  history.replaceState(null, '', '#/' + route);
  location.reload();
}
export default function Room({ id, user }) {
  const room = useRoom(id);
  const t = useT(),
    d = room.data;
  if (!d)
    return (
      <div className="exam-center">
        {room.error ? (
          <div>
            <p>{room.error}</p>
            <button className="btn btn-outline" onClick={() => exit()}>
              {t('Back')}
            </button>
          </div>
        ) : (
          <div className="spinner" />
        )}
      </div>
    );
  return (
    <>
      {room.error && (
        <button role="alert" className="toast" onClick={() => room.fail('')}>
          {room.error} ×
        </button>
      )}
      {user.role === 'admin' ? (
        d.status === 'finished' ? (
          <Results room={room} />
        ) : (
          <Monitor room={room} />
        )
      ) : (
        <Student room={room} />
      )}
    </>
  );
}

function Student({ room }) {
  const { data: d, remaining, command, online, latency, fail } = room;
  const t = useT();
  const { me, rules, phase } = d;
  const locked = ['ready', 'in_progress'].includes(me.status) && ['lobby', 'running', 'paused'].includes(d.status);
  const { pending, suspect, away } = useExamGuard(room, locked);
  const [consent, agree] = useState(false),
    [seen, read] = useState(0),
    [dismiss, hide] = useState(0);
  const [restored, resume] = useState(0),
    [busy, setBusy] = useState(false);
  const device = { device: navigator.userAgent, width: innerWidth, touch: navigator.maxTouchPoints > 0 };
  const warning = d.events.find((v) => v.action === 'warning' && v.id > seen && v.at > (me.restoredAt || 0));
  const message = d.events.find((v) => v.kind === 'message' && v.id > dismiss);
  const mobile = !rules.allowMobile && (innerWidth < 900 || device.touch);
  const unsupported = rules.fullscreen && !document.fullscreenEnabled;
  useEffect(() => {
    if (d.status === 'lobby' && me.status === 'invited') command('join', device);
  }, [d.status]);
  useEffect(() => {
    if (!locked && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, [locked]);
  async function ready() {
    setBusy(true);
    try {
      if (rules.fullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen();
      if (locked) {
        resume(me.restoredAt);
        read(warning?.id || seen);
        return;
      }
      if (!(await command('ready', device)) && document.fullscreenElement) await document.exitFullscreen();
    } catch (e) {
      fail(e.message);
    } finally {
      setBusy(false);
    }
  }
  const back = (
    <button className="btn btn-ghost" onClick={() => exit()}>
      {t('Back')}
    </button>
  );
  const panel = (title, body, icon = 'clock', tone = 'blue') => (
    <main className="exam-center">
      <section className="card exam-panel">
        <SymbolBox name={icon} tone={tone} />
        <div className="eyebrow">{d.title}</div>
        <h1>{title}</h1>
        {body}
      </section>
    </main>
  );
  if (me.status === 'disqualified')
    return panel(
      t('Attempt disqualified'),
      <>
        <p>
          {t(me.reason)} · {new Date(me.disqualifiedAt).toLocaleTimeString(t.locale)}
        </p>
        <p>{t('Your teacher has been notified.')}</p>
        <p>{t('If this was a mistake, stay here and ask your teacher to restore your attempt.')}</p>
        {back}
      </>,
      'mistakes',
      'red',
    );
  if (d.status === 'cancelled' || me.status === 'absent') return panel(t('Room closed'), back);
  if (d.status === 'finished' && d.published && me.status === 'submitted') return <Results room={room} />;
  if (me.status === 'submitted' || d.status === 'finished')
    return panel(
      t('Attempt finished'),
      <>
        <p>{t('Your answers are in. You can find your score in History after publication.')}</p>
        {back}
      </>,
    );
  if (d.status === 'scheduled')
    return panel(
      t('Scheduled'),
      <>
        <p>{new Date(d.scheduledAt).toLocaleString()}</p>
        {back}
      </>,
    );
  const alert = (suspect || away) && <p className="exam-alert">{t('Close developer tools and return to the exam.')}</p>;
  if (!locked) {
    const checks = [
      ['Connection', online && latency != null, online && latency != null ? latency + ' ms' : t('Connecting')],
      ['Screen', !mobile, device.width + ' px'],
      ...(rules.fullscreen ? [['Full screen', !unsupported, t(unsupported ? 'Unavailable' : 'Supported')]] : []),
      ['Server clock', latency != null, new Date(room.clock()).toLocaleTimeString(t.locale)],
    ];
    const readyToJoin = online && latency != null && !mobile && !unsupported && !suspect;
    const late = d.status === 'running' && phase?.index !== -1;
    if (late && (!rules.lateJoinMinutes || room.clock() >= Math.min(d.endsAt, d.startsAt + rules.lateJoinMinutes * 60000)))
      return panel(
        t('Entry closed'),
        <>
          <p>{t('The exam has started. Contact your teacher.')}</p>
          {back}
        </>,
      );
    const details = [
      [
        'eye',
        'Stay on this page',
        t('Changing tabs, switching apps or opening developer tools counts as a violation.') +
          ' ' +
          (!rules.allowReentry ? t('Closing or reloading the tab counts as a violation.') : ''),
      ],
      [
        'flag',
        'Stay in the exam',
        t('A second navigation attempt disqualifies you.') +
          ' ' +
          (rules.blockCopy ? t('Copying and pasting are disabled.') : ''),
      ],
      [
        'clock',
        'Watch the module timer',
        t('Modules change automatically. You cannot return to a previous module.') +
          ' ' +
          t(rules.earlySubmit ? 'You may submit early.' : 'Your answers are submitted when time runs out.'),
      ],
    ];
    return (
      <main className="ex-entry">
        <div className="ex-entry-inner">
          <div className="ex-split">
            {back}
            <Steps labels={['Exam rules', 'Waiting room', 'Exam']} step={0} />
          </div>
          <section className="card ex-brief">
            <header className="ex-title">
              <div>
                <div className="eyebrow">{t('Exam rules')}</div>
                <h1>{d.title}</h1>
              </div>
              <ExamFacts data={d} />
            </header>
            <div className="ex-brief-body">
              <section>
                <h2>{t('Before you start')}</h2>
                <div className="ex-callout">
                  <strong>{t(rules.preset)}</strong> ·{' '}
                  {rules.maxViolations
                    ? t(
                        rules.maxViolations === 1
                          ? 'The first violation ends your attempt.'
                          : 'Your attempt ends after {n} violations.',
                        { n: rules.maxViolations },
                      )
                    : t('Violations are logged for your teacher.')}
                </div>
                {details.map(([icon, title, body]) => (
                  <div className="ex-rule" key={title}>
                    <SymbolBox name={icon} />
                    <div>
                      <h3>{t(title)}</h3>
                      <p>{body}</p>
                    </div>
                  </div>
                ))}
              </section>
              <aside className="ex-checks">
                <h3>{t('System check')}</h3>
                {checks.map(([label, pass, info]) => (
                  <div className="ex-check" data-pass={pass} key={label}>
                    {pass ? <Icon.check /> : <Icon.mistakes />}
                    <span>{t(label)}</span>
                    <small>{info}</small>
                  </div>
                ))}
                {alert}
                {mobile && <p className="exam-alert">{t('Use a non-touch computer with a screen at least 900 px wide.')}</p>}
                {unsupported && <p className="exam-alert">{t('Full screen is unavailable.')}</p>}
                <h3>{t('Exam tools')}</h3>
                <p>
                  {[rules.calculator ? t('Calculator') : null, rules.reference ? t('Reference') : null]
                    .filter(Boolean)
                    .join(' · ') || t('No additional tools')}
                </p>
                <p>{t('You have {n} seconds to reconnect if you lose internet.', { n: rules.offlineGraceSec })}</p>
              </aside>
            </div>
            <footer className="ex-split">
              <div>
                <label>
                  <input type="checkbox" checked={consent} onChange={(e) => agree(e.target.checked)} />{' '}
                  {t('I have read the rules')}
                </label>
                <small>
                  {t(
                    late
                      ? 'You will join immediately with the remaining time.'
                      : rules.fullscreen
                        ? 'You will enter full screen and wait for the start.'
                        : 'You will enter the waiting room.',
                  )}
                </small>
              </div>
              <button className="btn btn-primary btn-lg" disabled={!readyToJoin || !consent || busy} onClick={ready}>
                {t(late ? 'Join exam' : 'I am ready')} <Icon.arrow />
              </button>
            </footer>
          </section>
        </div>
      </main>
    );
  }
  const banner = message && (
    <button className="exam-message" onClick={() => hide(message.id)}>
      {message.text} ×
    </button>
  );
  const needsResume = me.restoredAt > restored || (rules.fullscreen && !document.fullscreenElement);
  if (d.status === 'lobby')
    return (
      <main className="exam-center">
        {banner}
        <div className="ex-wait">
          <Steps step={1} labels={['Exam rules', 'Waiting room', 'Exam']} />
          <section className="card exam-panel">
            <SymbolBox name={online ? 'check' : 'refresh'} tone={online ? 'green' : 'blue'} />
            <div className="eyebrow">
              {d.title} · {t('Ready')} {d.ready}
            </div>
            <h1>{t(online ? 'Waiting for the teacher' : 'Connecting')}</h1>
            <p>
              {d.scheduledAt
                ? t('Automatic start at {time}', { time: new Date(d.scheduledAt).toLocaleString() })
                : t('Your teacher can see you are ready. Keep this tab open. The countdown will appear here.')}
            </p>
            <ModuleTrack data={d} />
            {alert}
            {needsResume && (
              <button className="btn btn-primary" onClick={ready}>
                {t('Continue')}
              </button>
            )}
            <div className="ex-split">
              <Status value={online ? 'online' : 'offline'} />
              <button
                className="btn btn-ghost"
                onClick={async () => {
                  if (await command('leave')) setTimeout(() => exit(), 100);
                }}
              >
                {t('Leave room')}
              </button>
            </div>
          </section>
        </div>
      </main>
    );
  const overlay =
    pending || warning || needsResume || d.status === 'paused' || !remaining || phase.index < 0 || phase.section === 'break';
  return (
    <>
      {banner}
      {!(me.restoredAt > restored) && phase.index >= 0 && phase.section !== 'break' && (
        <div inert={overlay ? '' : undefined} hidden={!!overlay}>
          <TestRunner exam={{ room }} />
        </div>
      )}
      {overlay &&
        panel(
          pending
            ? t('Checking')
            : warning
              ? t('Warning')
              : needsResume
                ? t('Continue')
                : d.status === 'paused'
                  ? t('Paused')
                  : phase.section === 'break'
                    ? t('Break')
                    : phase.index === -1
                      ? t('Starting')
                      : t('Time is up'),
          <>
            <div className="exam-clock">{phase.index === -1 ? remaining : timeText(remaining)}</div>
            {!pending && !warning && !needsResume && (
              <p>
                {t(
                  d.status === 'paused'
                    ? 'The teacher paused the exam. Your timer is stopped.'
                    : phase.section === 'break'
                      ? 'Keep this tab open. The next section starts automatically.'
                      : phase.index === -1
                        ? 'Get ready for the first module.'
                        : 'The server is checking your answers.',
                )}
              </p>
            )}
            {needsResume && <p>{t('Press Continue to return to your exam.')}</p>}
            {warning && (
              <p>{t(warning.kind === 'nav_attempt' ? 'A second navigation attempt disqualifies you.' : warning.kind)}</p>
            )}
            {alert}
            {!pending && (warning || needsResume) && (
              <button className="btn btn-primary" onClick={ready}>
                {t('Continue')}
              </button>
            )}
          </>,
          warning ? 'flag' : phase.index === -1 ? 'play' : 'clock',
          warning ? 'amber' : 'blue',
        )}
    </>
  );
}
