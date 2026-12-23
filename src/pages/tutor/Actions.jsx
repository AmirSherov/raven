import { useState } from 'react';
import { useT } from '../../i18n';
import { go } from '../../router';

import { skillIndex } from '../../data/taxonomy';
import { Icon } from '../../components/Icons';
import { Modal } from '../../components/Modal';
import PlanForm from '../../components/PlanForm';
import BookmarkButton from '../../components/Bookmark';
import { questionToText } from '../../components/QuestionView';
import { savePlan, startTask, usePlan } from '../../planState';
import { launch, nextForm, PRESETS, startForm, testSet, startDiagnostic } from '../../practice';
import { useStore, useQuestions } from '../../store';

export function shortcuts(ru) {
  return [
    [Icon.analytics, ru ? 'Оценить прогресс' : 'Analyze progress', ru ? 'Оцени мой прогресс по SAT и подбери 5 заданий.' : 'Analyze my SAT progress and pick 5 questions.'],
    [Icon.plan, ru ? 'Адаптировать план' : 'Adapt my plan', ru ? 'Адаптируй мой план подготовки к SAT.' : 'Adapt my SAT study plan.'],
    [Icon.practice, ru ? 'Подобрать тест' : 'Find a test', ru ? 'Подбери пробный тест SAT.' : 'Find an SAT practice test.'],
    [Icon.mistakes, ru ? 'Повторить ошибки' : 'Review mistakes', ru ? 'Разбери мои ошибки на SAT.' : 'Review my SAT mistakes.'],
    [Icon.bank, ru ? 'Подобрать задания' : 'Find questions', ru ? 'Подбери пять заданий SAT.' : 'Find five SAT practice questions.'],
    [Icon.calendar, ru ? 'Моё расписание' : 'Upcoming tasks', ru ? 'Покажи ближайшие задания по SAT.' : 'Show my upcoming SAT tasks.'],
    [Icon.bookmark, ru ? 'Сохранённые задания' : 'Saved questions', ru ? 'Найди мои сохранённые задания SAT.' : 'Find my saved SAT questions.'],
    [Icon.history, ru ? 'Продолжить тренировку' : 'Resume practice', ru ? 'Продолжи мою тренировку SAT.' : 'Resume my SAT practice.'],
  ];
}

const STEPS = {
  profile: ['Checking your profile', 'Смотрю твой профиль'],
  skill_stats: ['Analyzing your skills', 'Анализирую навыки'],
  progress: ['Analyzing your progress', 'Анализирую прогресс'],
  mistakes: ['Reviewing your mistakes', 'Смотрю твои ошибки'],
  search_questions: ['Searching the question bank', 'Ищу задания в банке'],
  questions: ['Picking questions', 'Подбираю задания'],
  question: ['Opening a question', 'Открываю задание'],
  saved: ['Checking saved questions', 'Смотрю сохранённые задания'],
  plan: ['Reading your study plan', 'Смотрю твой план'],
  tests: ['Checking practice tests', 'Смотрю пробные тесты'],
  schedule: ['Checking your schedule', 'Смотрю расписание'],
  resume: ['Finding your unfinished test', 'Ищу незаконченный тест'],
  show_questions: ['Building a practice set', 'Собираю подборку'],
  show_test: ['Picking a test', 'Подбираю тест'],
  draft_plan: ['Drafting a plan', 'Готовлю черновик плана'],
  show_schedule: ['Showing your schedule', 'Показываю расписание'],
  show_progress: ['Summarizing your progress', 'Собираю прогресс'],
  resume_test: ['Finding your unfinished test', 'Ищу незаконченный тест'],
};

export function stepLabel(step, ru) {
  const pair = STEPS[step.tool];
  const base = pair ? pair[ru ? 1 : 0] : step.tool;
  const a = step.args || {};
  const detail = [a.skill, a.difficulty, a.section, a.status && a.status !== 'any' && a.status, a.text && `“${a.text}”`, a.preset].filter(Boolean).join(' · ');
  return detail ? `${base}: ${detail}` : base;
}

export function Steps({ steps, live }) {
  const t = useT();
  const ru = t.lang === 'ru';
  if (!steps?.length) return null;
  const tools = steps.filter(s => s.tool).length;
  const list = <ol className="tu-steps">{steps.map((s, i) => s.say
    ? <li key={i} className="say">{s.say}</li>
    : <li key={i} className={s.running ? 'live' : s.ok === false ? 'fail' : ''}>
      <span>{stepLabel(s, ru)}</span>{s.summary && s.ok !== false && <small>{s.summary}</small>}
    </li>)}</ol>;
  if (live) return list;
  return <details className="tu-trace"><summary>{ru ? `Как я это нашёл · шагов: ${tools}` : `How I found this · ${tools} step${tools === 1 ? '' : 's'}`}</summary>{list}</details>;
}

function Draft({ settings }) {
  const t = useT();
  const ru = t.lang === 'ru';
  const [draft, setDraft] = useState(settings);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  async function save() {
    setStatus('busy');
    try {
      await savePlan(draft);
      setStatus('saved');
      setOpen(false);
    } catch { setStatus('error'); }
  }
  const saved = status === 'saved';
  const v = saved ? draft : settings;
  return <>
    <div className="tu-result-line"><div>
      <strong>{saved ? (ru ? 'План сохранён' : 'Plan saved') : (ru ? 'Черновик плана' : 'Study plan draft')}</strong>
      <small>{t({ math: 'Math', rw: 'Reading & Writing', balanced: 'Balanced' }[v.focus])} · {v.days.length} × {v.minutesPerDay} {ru ? 'мин в неделю' : 'min per week'}</small>
    </div>
    <button className="btn btn-primary btn-sm" onClick={() => saved ? go('plan') : setOpen(true)}>{saved ? t('Study Plan') : ru ? 'Проверить' : 'Review plan'}</button></div>
    {open && <Modal title={ru ? 'Проверь расписание' : 'Review your schedule'} onClose={() => status !== 'busy' && setOpen(false)}
      footer={<><button className="btn btn-ghost" disabled={status === 'busy'} onClick={() => setOpen(false)}>{t('Cancel')}</button>
        <button className="btn btn-primary" disabled={!draft.days.length || status === 'busy'} onClick={save}>{ru ? 'Сохранить план' : 'Save plan'}</button></>}>
      <p>{ru ? 'Будущие задания обновятся. Выполненные останутся в истории.' : 'Saving will rebuild upcoming tasks and keep completed work.'}</p>
      <PlanForm value={draft} onChange={setDraft} compact />
      {status === 'error' && <p role="alert">{ru ? 'Не удалось сохранить. Попробуй снова.' : 'Could not save. Please try again.'}</p>}
    </Modal>}
  </>;
}

function TestChoice({ preset }) {
  const t = useT();
  const test = PRESETS[['full', 'half', 'rw', 'math'].indexOf(preset)];
  const title = test ? t(test.title) : t('Diagnostic test');
  function start() {
    if (!test) return startDiagnostic(title);
    const form = preset === 'full' && nextForm();
    if (form) return startForm(form, t);
    const cfg = { ...test.cfg, level: 'all', source: 'all', region: 'all', timed: true };
    return launch(title, testSet(cfg), cfg);
  }
  return <div className="tu-result-line">
    <div><strong>{title}</strong><small>{test ? t(test.desc) : t.lang === 'ru' ? '20 заданий · 30 мин' : '20 questions · 30 min'}</small></div>
    <button className="btn btn-primary btn-sm" onClick={start}>{t('Start')} <Icon.arrow /></button>
  </div>;
}

function SetCard({ card }) {
  const t = useT();
  const ru = t.lang === 'ru';
  const qs = useQuestions(card.ids);
  const title = t(card.skill || ({ saved: 'Saved questions', mistakes: 'Mistakes', questions: 'Skill practice' })[card.name]);
  if (!qs.length) return <button className="btn btn-outline btn-sm" onClick={() => go('bank')}>{t('Question Bank')} <Icon.arrow /></button>;
  return <>
    <div className="tu-result-line">
      <div><strong>{title}</strong><small>{ru ? 'Заданий' : 'Questions'} · {qs.length}{card.difficulty && ' · ' + t(card.difficulty)}</small></div>
      <button className="btn btn-primary btn-sm" onClick={() => launch(title, qs.map(q => q.id), { mode: 'skill', timed: false })}>{t('Start')} <Icon.arrow /></button>
    </div>
    <details className="tu-preview"><summary>{ru ? 'Посмотреть задания' : 'Preview questions'}</summary>
      {qs.map((q, i) => <div className="tu-preview-item" key={q.id}>
        <div className="tu-result-line"><b>{i + 1}. {t(skillIndex[q.skill]?.name || q.skill)} · {t(q.difficulty)}</b><BookmarkButton qid={q.id} compact /></div>
        <div className="tu-qcard-body">{questionToText(q)}</div>
        <button className="btn btn-outline btn-sm" onClick={() => go('tutor?q=' + encodeURIComponent(q.id))}>{ru ? 'Разобрать с Raven' : 'Explain with Raven'}</button>
      </div>)}
    </details>
  </>;
}

function Resume({ id }) {
  const t = useT();
  const active = useStore(s => s.sessions.some(x => x.id === id && x.status === 'in_progress'));
  return <button className="btn btn-outline btn-sm" onClick={() => go(active ? 'test/' + id : 'practice')}>
    {active ? t('Resume') : t.lang === 'ru' ? 'Нет активных занятий · К тестам' : 'No active session · Browse tests'} <Icon.arrow />
  </button>;
}

function Schedule({ tasks }) {
  const t = useT();
  const ru = t.lang === 'ru';
  const { data } = usePlan();
  return <>
    {tasks.length ? tasks.map((task, i) => {
      const current = data?.tasks?.find(x => x.id === task.id && x.day === task.day && x.title === task.title && x.status === 'todo');
      return <div key={i} className="tu-result-line">
        <div><strong>{t(task.title)}</strong><small>{new Date(task.day + 'T12:00:00').toLocaleDateString(t.locale, { weekday: 'short', day: 'numeric', month: 'short' })} · {task.minutes} {ru ? 'мин' : 'min'}</small></div>
        {current && <button className="btn btn-outline btn-sm" onClick={() => startTask(current, t)}>{t('Start')} <Icon.arrow /></button>}
      </div>;
    }) : <p>{ru ? 'Нет запланированных заданий.' : 'No upcoming tasks.'}</p>}
    <button className="btn btn-outline btn-sm" onClick={() => go('plan')}>{t('Study Plan')} <Icon.arrow /></button>
  </>;
}

function Result({ card }) {
  const t = useT();
  const ru = t.lang === 'ru';
  switch (card.name) {
    case 'progress': return card.total ? <div className="tu-result-line">
      <div><strong>{Math.round(100 * card.hits / card.total)}% · {t('Accuracy')}</strong>
        <small>{card.hits} / {card.total} · {ru ? 'по последним ответам' : 'latest answers'}</small></div>
      <button className="btn btn-outline btn-sm" onClick={() => go('analytics')}>{t('Analytics')} <Icon.arrow /></button>
    </div> : <TestChoice preset="diagnostic" />;
    case 'questions': case 'mistakes': case 'saved': return <SetCard card={card} />;
    case 'plan': return <Draft settings={card.settings} />;
    case 'tests': return card.presets.map(p => <TestChoice key={p} preset={p} />);
    case 'resume': return <Resume id={card.session} />;
    case 'schedule': return <Schedule tasks={card.tasks} />;
    default: return null;
  }
}

export default function Actions({ cards }) {
  const shown = (cards || []).filter(c => c.name !== 'trace');
  const trace = (cards || []).find(c => c.name === 'trace');
  if (!shown.length && !trace) return null;
  return <>
    {trace && <Steps steps={trace.steps} />}
    {shown.length > 0 && <div className="tu-results">{shown.map((card, i) => <div className="tu-result" key={i}><Result card={card} /></div>)}</div>}
  </>;
}
