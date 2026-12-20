import { useState, useEffect, useRef } from 'react';
import { useT } from '../../i18n';
import { go } from '../../router';
import { Modal, confirmDialog } from '../../components/Modal';
import { Icon } from '../../components/Icons';
import { Status, ModuleTrack, ExamFacts } from './ExamUI';
import { timeText } from './useRoom';

export function Log({ events, people }) {
  const t = useT();
  return (
    <div className="exam-log">
      {events.map((v) => (
        <div key={v.id} data-status={v.action}>
          <small>
            {new Date(v.at).toLocaleTimeString(t.locale)} · {people.find((p) => p.userId === v.userId)?.name || 'Raven'}
          </small>
          <div>
            {t(v.kind)} {v.text || v.detail || ''} {v.action && ' · ' + t(v.action)} {v.seconds > 0 && v.seconds + ' s'}
          </div>
        </div>
      ))}
    </div>
  );
}
function Message({ uid, command }) {
  const t = useT(),
    [text, set] = useState('');
  return (
    <form
      className="exam-row ex-send"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await command('message', { text, userId: uid })) set('');
      }}
    >
      <input
        required
        className="input"
        value={text}
        maxLength={500}
        aria-label={t(uid ? 'Private message' : 'Message everyone')}
        placeholder={t('Write a message')}
        onChange={(e) => set(e.target.value)}
      />
      <button className="btn btn-outline" disabled={!text.trim()}>
        <Icon.send />
        {t('Send')}
      </button>
    </form>
  );
}
function currentQuestion(modules, position, t) {
  let number = 0;
  for (const module of modules) {
    if (module.section === 'break') continue;
    number++;
    if (position < module.count) return t('Module {m} · Question {n}', { m: number, n: position + 1 });
    position -= module.count;
  }
  return '—';
}

function Person({ x, lobby, total, select, modules }) {
  const t = useT();
  const count = x.violations + x.navAttempts;
  return (
    <button className="exam-tile" onClick={() => select(x.userId)}>
      <span className="ex-student">
        <span className="ex-avatar">
          {x.name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join('')}
        </span>
        <span>
          <strong>{x.name}</strong>
          <small>
            {!lobby && x.status === 'in_progress'
              ? currentQuestion(modules, x.current, t)
              : x.lastSeen
                ? t('Last seen {time}', { time: new Date(x.lastSeen).toLocaleTimeString(t.locale) })
                : t('Not connected yet')}
          </small>
        </span>
      </span>
      <span>
        <Status value={x.status} />
        {count > 0 && (
          <small className="ex-flag">
            {t('violations')} · {count}
          </small>
        )}
      </span>
      {lobby ? (
        <Status value={x.connection} />
      ) : (
        <span className="ex-done">
          <span>
            {x.answered}/{total} {x.correct != null && ' · ✓ ' + x.correct}
          </span>
          <progress max={total} value={x.answered} />
          {x.status === 'in_progress' && x.connection !== 'online' && <small className="ex-flag">{t(x.connection)}</small>}
          {x.extraSeconds > 0 && (
            <small>
              +{x.extraSeconds / 60} {t('min')}
            </small>
          )}
        </span>
      )}
      <Icon.chevron />
    </button>
  );
}
export default function Monitor({ room }) {
  const { data: d, remaining, command, online } = room;
  const t = useT();
  const [selected, select] = useState(null),
    [sort, order] = useState('violations'),
    [sound, toggle] = useState(false);
  const [minutes, extend] = useState(5),
    [toast, show] = useState(''),
    [onlyAlerts, filterAlerts] = useState(false);
  const ctx = useRef(),
    last = useRef(null),
    timer = useRef();
  const p = d.people.find((p) => p.userId === selected);
  const lobby = d.status === 'lobby';
  const link = location.origin + location.pathname + '#/exam/' + d.id;
  const alerts = d.events.filter((v) => v.action);
  const feedback = (text) => {
    show(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => show(''), 5000);
  };
  useEffect(() => {
    const title = document.title;
    document.title = '(' + alerts.length + ') ' + t('Exam monitor');
    return () => {
      document.title = title;
    };
  }, [alerts.length]);
  useEffect(() => {
    const v = alerts[0];
    if (last.current !== null && v && v.id > last.current) {
      feedback(d.people.find((p) => p.userId === v.userId)?.name + ' · ' + t(v.kind) + ' · ' + t(v.action));
      if (sound && ctx.current) {
        const a = ctx.current,
          o = a.createOscillator(),
          g = a.createGain();
        g.gain.value = 0.08;
        o.connect(g);
        g.connect(a.destination);
        o.start();
        o.stop(a.currentTime + 0.2);
      }
    }
    last.current = v?.id || 0;
  }, [alerts[0]?.id]);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      ctx.current?.close();
    },
    [],
  );
  const people = [...d.people].sort((a, b) =>
    sort === 'name'
      ? a.name.localeCompare(b.name)
      : sort === 'progress'
        ? b.answered - a.answered
        : (Number(b.status === 'disqualified') - Number(a.status === 'disqualified')) * 100 +
          b.violations +
          b.navAttempts -
          a.violations -
          a.navAttempts,
  );
  const action = (name, minutes) => command('participants/' + p.userId + '/' + name, { minutes });
  const missing = people.length - d.ready;
  const start = async () => {
    if (
      !missing ||
      (await confirmDialog(
        t('Start without {n} students? Late entry (minutes) {m}', { n: missing, m: d.rules.lateJoinMinutes }),
      ))
    )
      command('start');
  };
  const working = people.filter((x) => x.status === 'in_progress').length;
  const present = people.filter((x) => ['ready', 'joined'].includes(x.status)).length;
  const countdown = d.phase?.index === -1,
    paused = d.status === 'paused',
    waitingExtra = d.phase?.index === -2;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      feedback(t('Link copied'));
    } catch {
      feedback(link);
    }
  };
  return (
    <main className="exam-page ex-monitor-page">
      <nav className="exam-row ex-topbar">
        <button className="btn btn-ghost" onClick={() => go('classes/' + d.groupId)}>
          ‹ {t('Classes')}
        </button>
        <Status value={online ? d.status : 'offline'} />
        <div className="grow" />
        <label>
          <input type="checkbox" checked={d.rules.liveAccuracy} onChange={() => command('accuracy')} /> {t('liveAccuracy')}
        </label>
        <label>
          <input
            type="checkbox"
            checked={sound}
            onChange={() => {
              if (!sound) {
                ctx.current ||= new AudioContext();
                ctx.current.resume();
              }
              toggle(!sound);
            }}
          />{' '}
          {t('Sound')}
        </label>
      </nav>
      <header className="ex-title">
        <div>
          <div className="eyebrow">{t(lobby ? 'Waiting room' : 'Exam monitor')}</div>
          <h1>{d.title}</h1>
        </div>
        <ExamFacts data={d} />
      </header>
      {lobby ? (
        <section className="ex-invite">
          <div className="ex-code">
            <div className="ex-lines" aria-hidden="true" />
            <div>{t('Exam code')}</div>
            <b className="exam-clock">{d.code}</b>
            <button className="btn" onClick={copy} title={link}>
              <Icon.bookmark />
              {t('Copy link')}
            </button>
          </div>
          <div className="ex-start">
            <div className="ex-split">
              <h2>
                {t('Ready')} {d.ready}/{people.length}
              </h2>
              <span>
                {t('In the room')} · {present}
              </span>
            </div>
            <progress value={d.ready} max={people.length || 1} />
            <p>
              {d.scheduledAt
                ? t('Automatic start at {time}', { time: new Date(d.scheduledAt).toLocaleString() })
                : missing
                  ? t('Ask students to enter the code in Classes and confirm they are ready.')
                  : t('Everyone is ready. Starting the exam begins a five-second countdown.')}
            </p>
            <div className="exam-row">
              <button className="btn btn-primary" onClick={start} disabled={!online}>
                <Icon.play />
                {t('Start exam')}
              </button>
              <button
                className="btn btn-ghost ex-danger"
                onClick={async () => {
                  if ((await confirmDialog(t('Close room?'))) && (await command('cancel'))) go('classes/' + d.groupId);
                }}
              >
                {t('Close room')}
              </button>
            </div>
          </div>
        </section>
      ) : (
        d.phase && (
          <section className="card ex-controls">
            <div className="ex-timer">
              <small>
                {t(
                  paused
                    ? 'Paused'
                    : countdown
                      ? 'Starting'
                      : waitingExtra
                        ? 'Regular time ended'
                        : d.phase.section === 'break'
                          ? 'Break'
                          : 'Module time left',
                )}
              </small>
              <div className="exam-clock">{timeText(remaining)}</div>
            </div>
            <ModuleTrack data={d} />
            <div className="ex-actions">
              <div className="exam-row">
                <button
                  className="btn btn-primary"
                  disabled={countdown || waitingExtra}
                  onClick={() => command(paused ? 'resume' : 'pause')}
                >
                  {t(paused ? 'Resume' : 'Pause')}
                </button>
                <button
                  className="btn btn-outline ex-danger"
                  disabled={countdown}
                  onClick={async () => {
                    if (await confirmDialog(t('Finish for everyone?'))) command('finish');
                  }}
                >
                  {t('Finish')}
                </button>
              </div>
              <form
                className="exam-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  command('extend', { minutes: Number(minutes) });
                }}
              >
                <input
                  className="input"
                  type="number"
                  aria-label={t('Minutes')}
                  min="1"
                  max="180"
                  required
                  value={minutes}
                  onChange={(e) => extend(e.target.value)}
                />
                <button className="btn btn-ghost" disabled={countdown}>
                  {t('Add minutes')}
                </button>
              </form>
            </div>
          </section>
        )
      )}
      {!lobby && (
        <div className="ex-summary">
          {[
            ['in_progress', working],
            ['submitted', people.filter((x) => x.status === 'submitted').length],
            ['disqualified', people.filter((x) => x.status === 'disqualified').length],
            ['offline', people.filter((x) => x.status === 'in_progress' && x.connection !== 'online').length],
          ].map(([key, n]) => (
            <div key={key}>
              <Status value={key} />
              <b>{n}</b>
            </div>
          ))}
        </div>
      )}
      {!lobby && !countdown && !working && <p>{t('Everyone has finished.')}</p>}
      <div className="exam-monitor">
        <section className="card ex-roster">
          <div className="ex-split">
            <div>
              <h2>
                {t('Students')} · {people.length}
              </h2>
              <small>{t('Select a student to view their activity and actions.')}</small>
            </div>
            <select className="input" aria-label={t('Sort')} value={sort} onChange={(e) => order(e.target.value)}>
              {['violations', 'progress', 'name'].map((x, i) => (
                <option key={x} value={x}>
                  {t(['Alerts first', 'By progress', 'By name'][i])}
                </option>
              ))}
            </select>
          </div>
          <div className="ex-roster-head">
            <span>{t('Student')}</span>
            <span>{t('Status')}</span>
            <span>{t(lobby ? 'Connection' : 'Answers given')}</span>
          </div>
          {people.map((x) => (
            <Person key={x.userId} x={x} lobby={lobby} modules={d.modules} total={d.count} select={select} />
          ))}
        </section>
        <aside className="card ex-side">
          <h3>{t('Message everyone')}</h3>
          <Message command={command} />
          <div className="ex-split">
            <h3>{t('Activity log')}</h3>
            <button className="btn btn-ghost btn-sm" aria-pressed={onlyAlerts} onClick={() => filterAlerts(!onlyAlerts)}>
              {t(onlyAlerts ? 'Show all' : 'Alerts')} · {alerts.length}
            </button>
          </div>
          {onlyAlerts && !alerts.length ? (
            <p className="muted">{t('No alerts yet')}</p>
          ) : (
            <Log events={onlyAlerts ? alerts : d.events} people={people} />
          )}
        </aside>
      </div>
      {toast && (
        <button className="toast" role="status" onClick={() => show('')}>
          {toast}
        </button>
      )}
      {p && (
        <Modal variant="drawer" title={p.name} onClose={() => select(null)}>
          <div className="exam-row">
            <Status value={p.status} />
            <Status value={p.connection} />
          </div>
          {p.device && (
            <details className="ex-more">
              <summary>
                {t('Device')} · {p.device.width} px
              </summary>
              <p>{p.device.agent}</p>
            </details>
          )}
          {p.status === 'disqualified' && <p className="exam-alert">{t(p.reason)}</p>}
          {!lobby && <h3>{t('Individual controls')}</h3>}
          <div className="exam-row">
            {lobby ? (
              <>
                {p.status !== 'absent' && (
                  <button
                    className="btn btn-outline ex-danger"
                    onClick={async () => {
                      if (await confirmDialog(t('Remove this student from the room?'))) action('kick');
                    }}
                  >
                    {t('Remove')}
                  </button>
                )}
                {['joined', 'absent'].includes(p.status) && (
                  <button className="btn btn-outline" onClick={() => action('admit')}>
                    {t('Admit')}
                  </button>
                )}
              </>
            ) : (
              <>
                {p.status === 'disqualified' && (
                  <button className="btn btn-primary" onClick={() => action('restore')}>
                    {t('Restore attempt')}
                  </button>
                )}
                {['in_progress', 'disqualified', 'ready'].includes(p.status) &&
                  [5, 10].map((m) => (
                    <button key={m} className="btn btn-outline" onClick={() => action('extra-time', m)}>
                      +{m} {t('min')}
                    </button>
                  ))}
                {p.status === 'in_progress' && (
                  <button
                    className="btn btn-outline ex-danger"
                    onClick={async () => {
                      if (await confirmDialog(t('Finish attempt?'))) action('finish');
                    }}
                  >
                    {t('Finish')}
                  </button>
                )}
              </>
            )}
          </div>
          <h3>{t('Private message')}</h3>
          <Message command={command} uid={selected} />
          <h3>{t('Activity log')}</h3>
          <Log events={d.events.filter((v) => v.userId === selected)} people={people} />
        </Modal>
      )}
    </main>
  );
}
