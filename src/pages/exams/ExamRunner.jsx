import { Icon } from '../../components/Icons';
import { useEffect, useRef, useState } from 'react';
import { api } from '../../api';
import { useT } from '../../i18n';
import RunnerQuestion from '../../components/RunnerQuestion';
import { DesmosPanel, ReferenceSheet } from '../../components/SatTools';
import { Modal, confirmDialog } from '../../components/Modal';
import { timeText } from './useRoom';

function useAnswers(room) {
  const { path, network, clock, fail } = room;
  const queue = useRef(new Map()),
    sending = useRef(false);
  const paused = useRef(false);
  paused.current = room.data.status === 'paused';
  const [pending, count] = useState(0);
  async function drain() {
    if (sending.current || paused.current) return;
    sending.current = true;
    try {
      while (queue.current.size) {
        const [position, body] = queue.current.entries().next().value;
        try {
          await api.put(path + '/paper/' + position, body, { signal: AbortSignal.timeout(7000) });
          network(true);
        } catch (e) {
          if (e.status === 409 && paused.current) break;
          if (!e.status || e.status >= 500) {
            network(false);
            break;
          }
          fail(e.message);
        }
        if (queue.current.get(position) === body) queue.current.delete(position);
        count(queue.current.size);
      }
    } finally {
      sending.current = false;
    }
  }
  useEffect(() => {
    const id = setInterval(drain, 900);
    return () => clearInterval(id);
  }, []);
  return [
    pending,
    (q) => {
      queue.current.set(q.position, {
        revision: q.revision,
        answer: q.response,
        flagged: q.flagged,
        eliminated: q.eliminated,
        timeSpent: q.timeSpent,
        answeredAt: Math.round(clock()),
      });
      count(queue.current.size);
      drain();
    },
  ];
}

export default function ExamRunner({ room }) {
  const t = useT();
  const { path, data, remaining, online, current, command } = room;
  const [pending, save] = useAnswers(room);
  const [qs, set] = useState([]),
    [index, select] = useState(0),
    [tool, open] = useState('');
  const start = useRef(performance.now());
  const step = data.phase.index;
  useEffect(() => {
    start.current = performance.now();
  }, [data.status]);
  useEffect(() => {
    let stopped = false,
      retry;
    set([]);
    select(0);
    open('');
    const load = () =>
      api
        .get(path + '/paper')
        .then((p) => {
          if (stopped || p.module !== step) return;
          const idx = Math.max(
            0,
            p.items.findIndex((x) => x.position === data.me.current),
          );
          set(p.items);
          select(idx);
          current.current = p.items[idx]?.position || 0;
          start.current = performance.now();
        })
        .catch(() => {
          if (!stopped) retry = setTimeout(load, 1200);
        });
    load();
    return () => {
      stopped = true;
      clearTimeout(retry);
    };
  }, [step]);
  const q = qs[index];
  if (!q)
    return (
      <div className="exam-center">
        <div className="spinner" />
      </div>
    );
  function change(patch) {
    const now = performance.now();
    const next = {
      ...q,
      ...patch,
      revision: q.revision + 1,
      timeSpent: q.timeSpent + Math.floor((now - start.current) / 1000),
    };
    start.current += 1000 * (next.timeSpent - q.timeSpent);
    set((old) => old.map((x) => (x.position === next.position ? next : x)));
    save(next);
  }
  function move(i) {
    change({});
    start.current = performance.now();
    current.current = qs[i].position;
    if (room.socket.current?.readyState === 1) {
      room.socket.current.send(JSON.stringify({ type: 'progress', current: current.current }));
    }
    select(i);
    open('');
    window.scrollTo(0, 0);
  }
  const math = q.section === 'math';
  const two = !math && (q.passage || q.table);
  const rules = data.rules;
  return (
    <div
      className={'runner ex-runner ' + (tool ? tool + '-open' : '')}
      style={{ userSelect: rules.blockCopy ? 'none' : 'auto' }}
    >
      <header className="runner-top">
        <div className="runner-title">
          <b>
            {t(data.phase.section)} ·{' '}
            {t('Module {n}', { n: data.modules.slice(0, step + 1).filter((x) => x.section !== 'break').length })}
          </b>
          <small>{data.title}</small>
        </div>
        <div className={'timer tnum ' + (remaining <= 300 ? 'low' : '')}>
          <small>{t('Module time left')}</small>
          {timeText(remaining)}
        </div>
        <div className="runner-actions">
          <span className="ex-sync" data-online={online} role="status">
            {online && !pending ? <Icon.check /> : <Icon.refresh />}
            {t(!online ? 'Offline · waiting to send' : pending ? 'Saving answers' : 'Answers saved')}
          </span>
          {math && rules.calculator && (
            <button className="tool-btn" onClick={() => open('calc')}>
              {t('Calculator')}
            </button>
          )}
          {math && rules.reference && (
            <button className="tool-btn" onClick={() => open('ref')}>
              {t('Reference')}
            </button>
          )}
          {rules.earlySubmit && (
            <button
              className="btn btn-outline btn-sm"
              disabled={!!pending || !online}
              onClick={async () => {
                if (await confirmDialog(t('Submit this test?'))) command('submit');
              }}
            >
              {t('Submit')}
            </button>
          )}
        </div>
      </header>
      <div className="ex-question-strip">
        <b>
          {t('Answers given')} {qs.filter((x) => x.response != null && x.response !== '').length}/{qs.length}
        </b>
        <div>
          {qs.map((x, i) => (
            <button
              key={i}
              className={x.flagged ? 'marked' : x.response != null && x.response !== '' ? 'complete' : ''}
              aria-current={i === index ? 'step' : undefined}
              aria-label={t('Question {n}', { n: i + 1 })}
              title={t('Question {n}', { n: i + 1 })}
              onClick={() => move(i)}
            />
          ))}
        </div>
        <button onClick={() => open('nav')}>
          <Icon.flag /> {t('Marked for review')} · {qs.filter((x) => x.flagged).length}
        </button>
      </div>
      <RunnerQuestion
        key={q.position}
        q={q}
        idx={index}
        twoPane={two}
        answer={q.response}
        answerQ={(response) => change({ response })}
        flagged={q.flagged}
        toggleFlag={() => change({ flagged: !q.flagged })}
        struck={q.eliminated}
        strike={(i) =>
          change({ eliminated: q.eliminated.includes(i) ? q.eliminated.filter((j) => i !== j) : [...q.eliminated, i] })
        }
      />
      <footer className="runner-bottom">
        <button className="btn btn-ghost" disabled={!index} onClick={() => move(index - 1)}>
          {t('Back')}
        </button>
        <button className="btn btn-ghost" onClick={() => open('nav')}>
          {t('Question {i} of {n}', { i: index + 1, n: qs.length })} ▾
        </button>
        <button className="btn btn-primary" onClick={() => (index + 1 < qs.length ? move(index + 1) : open('nav'))}>
          {t(index + 1 < qs.length ? 'Next' : 'Review module')}
        </button>
      </footer>
      {tool === 'nav' && (
        <Modal title={t('Questions')} onClose={() => open('')}>
          <p className="muted">{t('Blue means answered. An orange dot marks a question for review.')}</p>
          <p className="ex-callout">{t('Modules change automatically. You cannot return to a previous module.')}</p>
          <div className="navgrid ex-navgrid">
            {qs.map((x, i) => (
              <button
                key={i}
                className={
                  'navcell ' +
                  (x.response != null && x.response !== '' ? 'answered ' : '') +
                  (x.flagged ? 'flag ' : '') +
                  (i === index ? 'current' : '')
                }
                onClick={() => move(i)}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </Modal>
      )}
      {remaining <= 300 && remaining > 294 && <div className="toast">{t('5 minutes left in this module')}</div>}
      <DesmosPanel open={tool === 'calc'} sessionId={'exam-' + data.id} onClose={() => open('')} />
      <ReferenceSheet open={tool === 'ref'} onClose={() => open('')} />
    </div>
  );
}
