import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { go } from '../router';
import { useT } from '../i18n';
import { Icon } from './Icons';
import { Modal } from './Modal';
import { streamPost } from '../pages/tutor/stream';

const Markdown = lazy(() => import('../pages/tutor/Markdown'));

const requests = {
  progress: 'Compare my recent accuracy with the previous week where there is enough data. Identify one strength, one priority and a concrete exercise for today.',
  plan: 'Use my upcoming study tasks, SAT goal and recent results to suggest what to prioritize this week and how to pace it.',
  mistakes: 'Find patterns in the skills I missed. Teach me a quick check I can use before submitting my next answer.',
  results: 'Review this session. Explain the most useful skill to revisit and give one worked example.',
  skill: 'Teach me a short strategy for this SAT skill. Show a worked example, then ask me one new question.',
  hint: 'Give me one hint to get started without telling me the answer.',
};

// Inline coaching uses the same authenticated, resumable conversations as the full tutor.
export default function Coach({ kind = 'progress', context = '', label = 'Analyze progress', questionId, fallback, className = '' }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [chat, setChat] = useState(null);
  const controller = useRef();
  const hint = kind === 'hint';
  useEffect(() => () => controller.current?.abort(), []);
  const ask = async () => {
    setOpen(true);
    if (busy || (text && !error)) return;
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    const { signal } = ctrl;
    setBusy(true);
    setError('');
    setText('');
    const timer = setTimeout(() => ctrl.abort(), 45000);
    const mode = hint ? 'hint' : 'explain';
    try {
      if (!(await api.get('/tutor/providers', { signal })).providers.length) throw new Error('offline');
      const c = chat || await api.post('/tutor/chats', { mode, questionId, title: t(label) }, { signal });
      if (signal.aborted) return;
      setChat(c);
      const message = [t(requests[kind]), context, t('Use at most 120 words.')].filter(Boolean).join('\n');
      let complete = false;
      await streamPost('/tutor/chats/' + c.id + '/messages', { text: message, mode, lang: t.lang }, (event) => {
        if (signal.aborted) return;
        if (event.type === 'delta') setText((s) => s + event.text);
        if (event.type === 'error') setError(t('AI is unavailable right now.'));
        if (event.type === 'replace') setText(event.text);
        if (event.type === 'done') {
          complete = event.message.status === 'done';
          setText(event.message.text);
        }
      }, signal);
      if (!complete) throw new Error('incomplete');
    } catch (e) {
      if (!signal.aborted) setError(t(e.status === 429 ? 'Please wait a few minutes before asking again.' : 'AI is unavailable right now.'));
    } finally {
      clearTimeout(timer);
      if (signal.aborted) setError(t('AI is unavailable right now.'));
      setBusy(false);
    }
  };
  return <>
    <button className={'btn coach-trigger ' + className} onClick={ask}><Icon.tutor />{t(label)}</button>
    <Modal open={open} onClose={() => setOpen(false)} title={t(label)} subtitle={chat ? t('Raven AI · Saved in AI Tutor') : 'Raven AI'}
      footer={<>
        <button className="btn btn-ghost" onClick={() => setOpen(false)}>{t('Close')}</button>
        {error ? <button className="btn btn-primary" onClick={ask}>{t('Try again')}</button>
          : chat && !busy && !hint && <button className="btn btn-primary" onClick={() => go('tutor/' + chat.id)}>{t('Continue in AI Tutor')} <Icon.arrow /></button>}
      </>}>
      {busy && <div role="status" className="coach-status"><span className="spinner" />{t('Raven is thinking…')}</div>}
      {error && <p role="alert">{error}</p>}
      {error && <div className="coach-fallback">{fallback || t('Try a short drill, then review the explanation for each missed question.')}</div>}
      {text && !error && <Suspense fallback={<p>{text}</p>}><Markdown text={text} /></Suspense>}
    </Modal>
  </>;
}
