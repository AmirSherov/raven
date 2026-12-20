import { Options, Steps, Status, ExamFacts, SymbolBox, duration } from './ExamUI';

import { useEffect, useState } from 'react';
import { api } from '../../api';
import { useT } from '../../i18n';
import { go } from '../../router';
import { skillIndex } from '../../data/taxonomy';
import { Modal, confirmDialog } from '../../components/Modal';
import { useAsync, Err, Loading } from '../classes/shared';

const defaults = {
  title: 'SAT',
  format: 'full',
  moduleCount: 2,
  minutes: null,
  blueprint: [],
  qids: [],
  assigneeIds: null,
  scheduledAt: null,
  rules: {
    preset: 'strict',
    fullscreen: true,
    blockCopy: true,
    allowMobile: false,
    allowReentry: false,
    earlySubmit: false,
    lateJoinMinutes: 0,
    offlineGraceSec: 60,
    showResults: 'manual',
    leaderboard: 'off',
    calculator: true,
    reference: true,
    liveAccuracy: false,
    maxViolations: 1,
  },
};
const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
const dateInput = (value) =>
  value ? new Date(+new Date(value) - new Date(value).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
const sizes = { full: [98, 144, 4], half: [49, 77, 2], rw: [27, 32, 1], math: [22, 35, 1] };
function Wizard({ group, initial, close, done }) {
  const t = useT();
  const [step, next] = useState(0),
    [config, set] = useState(initial.config || defaults),
    [error, fail] = useState(''),
    [busy, wait] = useState(false);
  const { format, rules, blueprint, qids, assigneeIds } = config;
  const [scheduled, schedule] = useState(!!config.scheduledAt);
  const [skill, pick] = useState(Object.keys(skillIndex)[0]),
    [difficulty, level] = useState('medium'),
    [count, num] = useState(1);
  const { data: bank, error: bankError } = useAsync(() => api.get('/groups/' + group.id + '/exam-bank'), [group.id]);
  const update = (patch) => set((old) => ({ ...old, ...patch }));
  const rule = (patch) => update({ rules: { ...rules, ...patch } });
  const select = (label, value, options, change) => (
    <label>
      {t(label)}
      <select className="input" value={value} onChange={(e) => change(e.target.value)}>
        {options.map((k) => (
          <option key={k} value={k}>
            {t(k)}
          </option>
        ))}
      </select>
    </label>
  );
  const numeric = (key, value, change, min = 0, max = 600) => (
    <label>
      {t(key)}
      <input
        className="input"
        type="number"
        min={min}
        max={max}
        value={value ?? ''}
        onChange={(e) => change(e.target.value === '' ? null : Number(e.target.value))}
      />
    </label>
  );
  const multiplier = ['rw', 'math'].includes(format) ? config.moduleCount : 1;
  const custom = format === 'fixed' ? qids.length : blueprint.reduce((n, s) => n + s.count, 0);
  const [n, minutes, modules] = sizes[format] || [custom, Math.ceil(custom * 1.5), 1];
  const people = assigneeIds?.length ?? group.members.length;
  const invalid =
    !Number.isInteger(n) ||
    !n ||
    n > 150 ||
    (config.minutes !== null && (!Number.isInteger(config.minutes) || config.minutes < 1 || config.minutes > 600));
  const badSchedule = scheduled && (!config.scheduledAt || Date.parse(config.scheduledAt) <= Date.now());
  const invalidRules = [
    [rules.maxViolations, 0, 20],
    [rules.lateJoinMinutes, 0, 240],
    [rules.offlineGraceSec, 15, 3600],
  ].some(([value, min, max]) => !Number.isInteger(value) || value < min || value > max);
  function jump(i) {
    next(i);
    fail('');
    document.querySelector('.ex-dialog .ui-modal-body')?.scrollTo(0, 0);
  }
  async function save() {
    wait(true);
    fail('');
    try {
      if (initial.id) await api.patch('/exams/' + initial.id, config);
      else await api.post('/groups/' + group.id + '/exams', config);
      done();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <Modal
      size="xl"
      title={t(initial.id ? 'Edit exam' : 'New exam')}
      className="ex-dialog"
      onClose={close}
      footer={
        <>
          <button className="btn btn-ghost" onClick={() => (step ? jump(step - 1) : close())}>
            {t(step ? 'Back' : 'Cancel')}
          </button>
          <button
            className="btn btn-primary"
            disabled={
              busy ||
              !config.title.trim() ||
              invalid ||
              (step === 1 && invalidRules) ||
              (step === 2 && (!people || badSchedule))
            }
            onClick={() => (step === 2 ? save() : jump(step + 1))}
          >
            {t(step === 2 ? 'Save' : 'Next')}
          </button>
        </>
      }
    >
      <Steps labels={['Format', 'Rules', 'Participants and time']} step={step} onStep={jump} />
      <div className="exam-wizard">
        <div className="exam-fields">
          {!step && (
            <>
              <label>
                {t('Title')}
                <input
                  className="input"
                  maxLength={120}
                  value={config.title}
                  onChange={(e) => update({ title: e.target.value })}
                />
              </label>
              <div>
                <h3>{t('Format')}</h3>
                <Options
                  value={format}
                  change={(format) => update({ format })}
                  items={[
                    ['full', 'full', '54 RW + 44 Math'],
                    ['half', 'half', '27 RW + 22 Math'],
                    ['rw', 'rw', '27 per module'],
                    ['math', 'math', '22 per module'],
                    ['custom', 'custom', 'Choose skills and difficulty'],
                    ['fixed', 'fixed', 'Pick the same questions for everyone'],
                  ]}
                />
              </div>
              {['rw', 'math'].includes(format) &&
                select('Modules', String(config.moduleCount), ['1', '2'], (x) => update({ moduleCount: Number(x) }))}
              {['custom', 'fixed'].includes(format) && (
                <>
                  <label>
                    {t('Skill')}
                    <select className="input" value={skill} onChange={(e) => pick(e.target.value)}>
                      {Object.entries(skillIndex).map(([k, s]) => (
                        <option key={k} value={k}>
                          {t(s.name)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {select('Difficulty', difficulty, ['easy', 'medium', 'hard'], level)}
                  <Err>{bankError}</Err>
                  {format === 'custom' ? (
                    <>
                      {numeric('Questions', count, num, 1, 150)}
                      <button
                        className="btn btn-outline"
                        disabled={!count || count < 1 || custom + count > 150}
                        onClick={() => update({ blueprint: [...blueprint, { skill, difficulty, count }] })}
                      >
                        + {t('Add skill')}
                      </button>
                      {blueprint.map((s, i) => (
                        <button
                          className="btn btn-ghost"
                          key={i}
                          onClick={() => update({ blueprint: blueprint.filter((_, j) => j !== i) })}
                        >
                          {t(skillIndex[s.skill].name)} · {t(s.difficulty)} × {s.count} ×
                        </button>
                      ))}
                    </>
                  ) : (
                    <div className="exam-scroll">
                      {bank
                        ?.filter((q) => q.skill === skill && q.difficulty === difficulty)
                        .map((q) => (
                          <label className="exam-option" key={q.id}>
                            <input
                              type="checkbox"
                              checked={qids.includes(q.id)}
                              onChange={() => update({ qids: toggle(qids, q.id) })}
                            />{' '}
                            {q.id} · {q.passage} {q.prompt}
                          </label>
                        ))}
                    </div>
                  )}
                </>
              )}
              <label>
                {t('Total minutes (optional)')}
                <input
                  type="number"
                  className="input"
                  min={1}
                  max={600}
                  placeholder={String(minutes * multiplier)}
                  value={config.minutes ?? ''}
                  onChange={(e) => update({ minutes: e.target.value ? Number(e.target.value) : null })}
                />
              </label>
              {invalid && (
                <small className="exam-alert">
                  {t(!n ? 'Add at least one question.' : 'Use 1–600 whole minutes and up to 150 questions.')}
                </small>
              )}
            </>
          )}
          {step === 1 && (
            <>
              <div>
                <h3>{t('How should violations be handled?')}</h3>
                <Options
                  items={[
                    ['strict', 'strict', 'Disqualify immediately'],
                    ['normal', 'normal', 'One warning first'],
                    ['soft', 'soft', 'Log only'],
                  ]}
                  value={rules.preset}
                  change={(preset) =>
                    rule({
                      preset,
                      maxViolations: { strict: 1, normal: 2, soft: 0 }[preset],
                      fullscreen: preset === 'strict',
                      allowReentry: preset === 'soft',
                      blockCopy: preset !== 'soft',
                    })
                  }
                />
                <small>{t('A second navigation attempt disqualifies you.')}</small>
              </div>
              <h3>{t('Exam tools and permissions')}</h3>
              <div className="exam-options">
                {[
                  'fullscreen',
                  'blockCopy',
                  'calculator',
                  'reference',
                  'earlySubmit',
                  'allowMobile',
                  'allowReentry',
                  'liveAccuracy',
                ].map((k) => (
                  <label key={k}>
                    <input type="checkbox" checked={rules[k]} onChange={() => rule({ [k]: !rules[k] })} /> {t(k)}
                  </label>
                ))}
              </div>
              <details className="ex-more" open={invalidRules || undefined}>
                <summary>{t('Late entry, reconnect time and violation limit')}</summary>
                <div className="exam-fields">
                  {numeric(
                    'Violation limit (0 logs only)',
                    rules.maxViolations,
                    (maxViolations) => rule({ maxViolations }),
                    0,
                    20,
                  )}
                  {numeric(
                    'Late entry (minutes)',
                    rules.lateJoinMinutes,
                    (lateJoinMinutes) => rule({ lateJoinMinutes }),
                    0,
                    240,
                  )}
                  {numeric(
                    'Offline grace (seconds)',
                    rules.offlineGraceSec,
                    (offlineGraceSec) => rule({ offlineGraceSec }),
                    15,
                    3600,
                  )}
                  {invalidRules && (
                    <small className="exam-alert">{t('Use 0–20 violations, 0–240 minutes and 15–3600 seconds.')}</small>
                  )}
                </div>
              </details>
              {select('Results', rules.showResults, ['manual', 'now'], (showResults) => rule({ showResults }))}
              {select('Leaderboard', rules.leaderboard, ['off', 'anon', 'names'], (leaderboard) => rule({ leaderboard }))}
            </>
          )}
          {step === 2 && (
            <>
              <h3>{t('When does the exam start?')}</h3>
              <Options
                value={scheduled ? 'schedule' : 'manual'}
                items={[
                  ['manual', 'Manual start', 'Open the room and start when everyone is ready.'],
                  ['schedule', 'Scheduled', 'The room opens 15 minutes before the start.'],
                ]}
                change={(v) => {
                  schedule(v === 'schedule');
                  if (v === 'manual') update({ scheduledAt: null });
                }}
              />
              {scheduled && (
                <label>
                  {t('Local date and time')}
                  <input
                    type="datetime-local"
                    className="input"
                    value={dateInput(config.scheduledAt)}
                    onChange={(e) => update({ scheduledAt: e.target.value ? new Date(e.target.value).toISOString() : null })}
                  />
                </label>
              )}
              {badSchedule && <small className="exam-alert">{t('Choose a future date and time.')}</small>}
              <h3>{t('Who will take part?')}</h3>
              <Options
                items={[
                  [true, 'Whole class', group.name],
                  [false, 'Choose students', 'Select from the list below'],
                ]}
                value={!assigneeIds}
                change={(all) => update({ assigneeIds: all ? null : [] })}
              />
              {!people && (
                <small className="exam-alert">
                  {t(group.members.length ? 'Select at least one student.' : 'Add students to this class first.')}
                </small>
              )}
              {assigneeIds &&
                group.members.map((s) => (
                  <label key={s.id}>
                    <input
                      type="checkbox"
                      checked={assigneeIds.includes(s.id)}
                      onChange={() => update({ assigneeIds: toggle(assigneeIds, s.id) })}
                    />{' '}
                    {s.name}
                  </label>
                ))}
            </>
          )}
          <Err>{error}</Err>
        </div>
        <aside className="ex-preview">
          <div className="eyebrow">{t('Preview')}</div>
          <h2>{config.title || 'SAT'}</h2>
          <dl>
            {[
              ['Questions', n * multiplier],
              ['Modules', modules * multiplier],
              ['Duration', duration(config.minutes || minutes * multiplier, t)],
              ['Rules', t(rules.preset)],
              ['Students', people],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{t(k)}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {['full', 'half'].includes(format) && <small>{t('Includes a break between sections.')}</small>}
          <p>
            {t(
              scheduled
                ? 'The countdown starts automatically at the scheduled time.'
                : 'Saving creates a draft. Open the room when you are ready to invite students.',
            )}
          </p>
        </aside>
      </div>
    </Modal>
  );
}

export default function ExamsTab({ group }) {
  const t = useT();
  const { data, error, reload } = useAsync(() => api.get('/groups/' + group.id + '/exams'), [group.id]);
  const [archive, setArchive] = useState(false);
  const past = (x) => ['finished', 'cancelled'].includes(x.status);
  const [wizard, edit] = useState(null),
    [err, fail] = useState('');
  useEffect(() => {
    const tm = setInterval(reload, 10000);
    return () => clearInterval(tm);
  }, [reload]);
  async function action(x, cancel) {
    try {
      if (cancel) {
        if (await confirmDialog(t('Cancel exam?'))) {
          await api.del('/exams/' + x.id);
          reload();
        }
      } else {
        await api.post('/exams/' + x.id + '/open');
        go('exam/' + x.id + '/monitor');
      }
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <div className="exam-fields ex-list">
      <div className="exam-row">
        <div className="grow">
          <h2>{t('Exams')}</h2>
          <p className="muted">{t('Create a test, share the room code and follow your class live.')}</p>
        </div>
        <button className="btn btn-primary" onClick={() => edit({})}>
          + {t('New exam')}
        </button>
      </div>
      <Err>{err || error}</Err>
      {!data && !error && <Loading />}
      {!!data?.length && (
        <div className="seg">
          {[false, true].map((v) => (
            <button key={String(v)} className={archive === v ? 'on' : ''} onClick={() => setArchive(v)}>
              {t(v ? 'Past exams' : 'Current and upcoming')} – {data.filter((x) => past(x) === v).length}
            </button>
          ))}
        </div>
      )}
      {data && !data.some((x) => past(x) === archive) && (
        <div className="card ex-empty">
          {archive ? (
            <h3>{t('No past exams yet')}</h3>
          ) : (
            [
              ['practice', 'Choose a format', 'Use a SAT preset or build your own test.'],
              ['users', 'Invite your class', 'Open the room and share the code or link.'],
              ['analytics', 'Follow the exam', 'Track progress, then review and publish scores.'],
            ].map(([icon, title, text], i) => (
              <section key={icon}>
                <SymbolBox name={icon} />
                <h3>
                  {i + 1}. {t(title)}
                </h3>
                <p>{t(text)}</p>
              </section>
            ))
          )}
        </div>
      )}
      {data
        ?.filter((x) => past(x) === archive)
        .map((x) => (
          <section className="card exam-row ex-list-item" key={x.id}>
            <div className="grow">
              <div className="eyebrow">
                <Status value={x.status} /> {t(x.format)}
              </div>
              <h3>{x.title}</h3>
              <ExamFacts data={x} />
              <div className="muted">
                {x.startsAt || x.scheduledAt ? new Date(x.startsAt || x.scheduledAt).toLocaleString() : t('Manual start')} ·{' '}
                {x.participants} {t('Students')} {x.average && ' · ' + t('Average') + ' ' + x.average}
              </div>
            </div>
            {['draft', 'scheduled'].includes(x.status) ? (
              <>
                <button className="btn btn-primary" onClick={() => action(x)}>
                  {t('Open room')}
                </button>
                <button className="btn btn-ghost" onClick={() => edit(x)}>
                  {t('Edit')}
                </button>
                <button className="btn btn-ghost" onClick={() => action(x, true)}>
                  {t('Cancel')}
                </button>
              </>
            ) : (
              x.status !== 'cancelled' && (
                <button className="btn btn-outline" onClick={() => go('exam/' + x.id + '/monitor')}>
                  {t(x.status === 'finished' ? 'Results' : 'Monitor')}
                </button>
              )
            )}
            <button
              className="btn btn-ghost"
              onClick={() => edit({ config: { ...x.config, scheduledAt: null, title: x.title.slice(0, 110) + ' (2)' } })}
            >
              {t('Duplicate')}
            </button>
          </section>
        ))}
      {wizard && (
        <Wizard
          initial={wizard}
          group={group}
          close={() => edit(null)}
          done={() => {
            edit(null);
            setArchive(false);
            reload();
          }}
        />
      )}
    </div>
  );
}
