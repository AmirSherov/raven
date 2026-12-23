import { useEffect, useState } from 'react';
import { api } from '../../api';
import { useT } from '../../i18n';
import { go } from '../../router';
import { skillIndex } from '../../data/taxonomy';
import { Modal } from '../../components/Modal';
import { Choices, Passage } from '../../components/QuestionView';
import { useAsync, Err, Loading } from '../classes/shared';
import { Status, SymbolBox } from './ExamUI';
import { Log } from './Monitor';
import { StudentFollowUp, TeacherFollowUp } from './FollowUp';
import { markSeen } from './seen';
import { timeText } from './useRoom';

function Review({ result: r, children }) {
  const t = useT();
  const [filter, choose] = useState('All questions');
  const options = ['All questions', 'Incorrect', 'Unanswered', 'Marked for review'];
  const rows = r.items.filter(
    (x) =>
      filter === options[0] ||
      (filter === options[1] && !x.correct && x.response != null) ||
      (filter === options[2] && x.response == null) ||
      (filter === options[3] && x.flagged),
  );
  return (
    <>
      {r.score && (
        <section className="ex-score">
          <div>
            <small>{t('Total score')}</small>
            <h2 className="exam-clock">
              {r.score.total}
              <small> / 1600</small>
            </h2>
          </div>
          {[
            ['RW', r.score.rw],
            ['Math', r.score.math],
            ['Correct', r.score.correct + '/' + r.score.count],
            ['Rank', r.rank ? '#' + r.rank + (r.ranked ? ' / ' + r.ranked : '') : null],
          ].map(
            ([label, n]) =>
              n != null && (
                <div key={label}>
                  <small>{t(label)}</small>
                  <b>{n}</b>
                </div>
              ),
          )}
        </section>
      )}
      {children}
      {r.board?.map((p, i) => (
        <p key={i}>
          #{p.rank} {p.name} · {p.total}
        </p>
      ))}
      <h2>{t('Answer review')}</h2>
      <p className="muted">{t('Open a question to see your answer and the explanation.')}</p>
      <div className="ex-tabs">
        {options.map((k) => (
          <button key={k} aria-pressed={k === filter} onClick={() => choose(k)}>
            {t(k)}
          </button>
        ))}
      </div>
      {!rows.length && <p>{t('No questions in this category.')}</p>}
      {rows.map((q) => (
        <details key={q.position} className="card exam-review">
          <summary>
            <b style={{ color: q.correct ? 'var(--good)' : 'var(--bad)' }}>
              {q.correct ? '✓' : '×'} {q.position + 1}.
            </b>{' '}
            <span>
              {t(skillIndex[q.skill]?.name)} · {t(q.difficulty)}
            </span>{' '}
            <Status value={q.correct ? 'ready' : q.response == null ? 'invited' : 'disqualified'}>
              {t(q.correct ? 'Correct' : q.response == null ? 'Unanswered' : 'Incorrect')}
            </Status>
            <small>{timeText(q.timeSpent)}</small>
          </summary>
          <Passage q={q} />
          <h3>{q.prompt}</h3>
          <Choices q={q} value={q.response} locked reveal />
          <p>
            {t('Correct answer')} · {q.choices ? q.choices[q.answer] : q.answer}
          </p>
          <p>{q.explanation}</p>
        </details>
      ))}
    </>
  );
}

function Breakdown({ data, position }) {
  const t = useT();
  return (
    <div className="card">
      <h3>{t(position ? 'Blueprint positions' : 'Skills')}</h3>
      {Object.entries(data).map(([k, x]) => (
        <div className="exam-row" key={k}>
          <span className="grow">
            {position && k + ' · '}
            {t(skillIndex[x.skill]?.name)} {position && t(x.difficulty)}
          </span>
          {x.substitutions > 0 && (
            <small>
              {t('Difficulty substitutions')} · {x.substitutions}
            </small>
          )}
          <progress value={x.correct} max={x.count} />
          <b>{Math.round((x.correct / x.count) * 100)}%</b>
        </div>
      ))}
    </div>
  );
}

export default function Results({ room }) {
  const { data: d, path, command, fail } = room;
  const t = useT();
  const { data: r, error, reload } = useAsync(() => api.get(path + (d.me ? '/my-result' : '/results')), [path]);
  const [review, show] = useState(null);
  const [tab, setTab] = useState('Leaderboard');
  useEffect(() => {
    if (r && d.me) markSeen(d.id);
  }, [r]); // eslint-disable-line react-hooks/exhaustive-deps
  const graded = r?.rows?.filter((x) => x.rank) || [];
  async function csv() {
    const res = await api.get(path + '/export.csv', { raw: true });
    if (!res.ok) return fail(res.statusText);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await res.blob());
    a.download = 'exam-' + d.id + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const back = () => {
    if (!d.me) return go('classes/' + d.groupId);
    history.replaceState(null, '', '#/progress');
    location.reload();
  };
  return (
    <main className="exam-page ex-results">
      <div className="exam-row">
        <button className="btn btn-ghost" onClick={back}>
          ‹ {t('Back')}
        </button>
        <h1 className="grow">{d.title}</h1>
        {!d.me && (
          <>
            {!d.published && (
              <button className="btn btn-primary" onClick={() => command('publish')}>
                {t('Publish results')}
              </button>
            )}
            <button className="btn btn-outline" onClick={csv}>
              CSV
            </button>
            <button className="btn btn-outline" onClick={() => window.print()}>
              {t('Print')}
            </button>
          </>
        )}
      </div>
      <Err>{error}</Err>
      {!r ? (
        !error && <Loading />
      ) : d.me ? (
        <Review result={r}>
          <StudentFollowUp exam={d} result={r} />
        </Review>
      ) : (
        <>
          <div className="ex-publication">
            <Status value={d.published ? 'ready' : 'paused'}>{t(d.published ? 'Published' : 'Awaiting publication')}</Status>
            {t(d.published ? 'Students can now review their results.' : 'Only teachers can see scores until you publish.')}
          </div>
          <TeacherFollowUp exam={d} focus={r.focus} />
          <div className="ex-tabs">
            {['Leaderboard', 'Skills', 'Blueprint positions', 'Activity log'].map((k) => (
              <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k}>
                {t(k)}
              </button>
            ))}
          </div>
          <section className="ex-print" hidden={tab !== 'Leaderboard'}>
            <div className="exam-grid ex-podium">
              {r.rows
                .filter((x) => x.rank)
                .slice(0, 3)
                .map((x) => (
                  <div key={x.userId} className="card">
                    <SymbolBox name="trophy" />
                    <h3>
                      #{x.rank} · {x.name}
                    </h3>
                    <b className="exam-clock">{x.score.total}</b>
                  </div>
                ))}
            </div>
            <h2>
              {t('Leaderboard')} · {graded.length}
            </h2>
            <p className="muted">{t('Select a name to see answers and activity.')}</p>
            {r.previous && <p>Δ · {r.previous}</p>}
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    {['#', 'Student', 'Status', 'Total', 'RW', 'Math', 'Correct', 'Time', 'violations', 'Δ'].map((k) => (
                      <th key={k}>{t(k)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {r.rows.map((x) => (
                    <tr key={x.userId}>
                      <td>{x.rank}</td>
                      <td>
                        <button
                          className="link-btn"
                          onClick={() =>
                            api
                              .get(path + '/participants/' + x.userId)
                              .then((v) => show({ ...v, name: x.name }))
                              .catch((e) => fail(e.message))
                          }
                        >
                          {x.name}
                        </button>
                      </td>
                      <td>
                        <Status value={x.status} />{' '}
                        {x.status === 'disqualified' && (
                          <button
                            className="btn btn-ghost"
                            onClick={async () => {
                              if (await command('participants/' + x.userId + '/restore')) reload();
                            }}
                          >
                            {t('Restore attempt')}
                          </button>
                        )}
                      </td>
                      <td>{x.score?.total}</td>
                      <td>{x.score?.rw}</td>
                      <td>{x.score?.math}</td>
                      <td>{x.score && x.score.correct + '/' + x.score.count}</td>
                      <td>
                        {x.startedAt &&
                          timeText(Math.max(0, Math.round(((x.finishedAt || x.disqualifiedAt) - x.startedAt) / 1000)))}
                      </td>
                      <td>{x.violations + x.navAttempts}</td>
                      <td>
                        {x.delta > 0 ? '+' : ''}
                        {x.delta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h3>{t('Score distribution')}</h3>
            <div className="exam-row">
              {Object.entries(r.distribution).map(([k, n]) => (
                <div key={k} className="chip">
                  {k} × {n}
                </div>
              ))}
            </div>
          </section>
          <section className="ex-print" hidden={tab !== 'Blueprint positions'}>
            <Breakdown data={r.positions} position />
          </section>
          <section className="ex-print" hidden={tab !== 'Skills'}>
            <Breakdown data={r.skills} />
          </section>
          <section className="card ex-print" hidden={tab !== 'Activity log'}>
            <h3>{t('Activity log')}</h3>
            <Log events={r.events} people={r.rows} />
          </section>
          {review && (
            <Modal variant="drawer" title={review.name} onClose={() => show(null)}>
              <details className="ex-more">
                <summary>{t('Activity log')}</summary>
                <Log events={review.events} people={r.rows} />
              </details>
              <Review result={review}>
                <TeacherFollowUp exam={d} focus={review.focus} student={review} />
              </Review>
            </Modal>
          )}
        </>
      )}
    </main>
  );
}
