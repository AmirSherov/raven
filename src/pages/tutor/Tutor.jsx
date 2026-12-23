import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../../api';
import { go } from '../../router';
import { useT } from '../../i18n';
import { useStore, useQuestions, updateProfile } from '../../store';
import { Icon } from '../../components/Icons';
import { filteredSet, launch, smartSet, startDiagnostic } from '../../practice';
import { skillIndex } from '../../data/taxonomy';
import { getQuestion } from '../../data/bank';
import { questionToText } from '../../components/QuestionView';
import ChatList from './ChatList';
import Markdown from './Markdown';
import { compressImage, streamPost } from './stream';
import './tutor.css';
import Actions, { shortcuts, Steps } from './Actions';
import { Modal, confirmDialog } from '../../components/Modal';

const MODES = [
  { id: 'explain', label: 'Explain', hint: 'Step-by-step solutions' },
  { id: 'hint', label: 'Hints only', hint: 'Guides you without giving the answer' },
  { id: 'check', label: 'Check my answer', hint: 'Tell it your answer first' },
  { id: 'similar', label: 'Similar practice', hint: 'New questions on the same skill' },
];
const PROVIDER_LABEL = { g4f: 'Raven Free', gemini: 'Gemini', groq: 'Groq', openrouter: 'OpenRouter', nvidia: 'NVIDIA' };
const MAX_IMAGES = 3;

const useDebounced = (v, ms = 250) => { const [d, setD] = useState(v); useEffect(() => { const id = setTimeout(() => setD(v), ms); return () => clearTimeout(id); }, [v, ms]); return d; };

function errorText(t, e) {
  const m = e?.message || String(e);
  if (m === 'NO_PROVIDER') return t('The AI tutor is not configured on the server yet.');
  return t(m);
}

// ------------------------------------------------------------------ pieces
function RavenAvatar() {
  return (
    <div className="tu-avatar" aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 64 64"><path d="M10 42c7-2 11-9 15-15 3-5 8-9 14-9 3 0 5 1 7 3l6 1-6 3c0 9-6 17-16 19l-4 7-2-6c-5 0-9-1-14-3z" fill="currentColor" /></svg>
    </div>
  );
}

function CopyBtn({ text }) {
  const t = useT();
  const [ok, setOk] = useState(false);
  return (
    <button className="tu-act" onClick={() => { navigator.clipboard?.writeText(text); setOk(true); setTimeout(() => setOk(false), 1200); }} title={t('Copy')} aria-label={t('Copy')}>
      {ok ? <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M5 12l5 5L20 7" /></svg>
        : <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>}
    </button>
  );
}

function Attachment({ src, onZoom }) {
  const t = useT();
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (src.startsWith('data:image/')) { setUrl(src); return; }
    const ctrl = new AbortController();
    let objectUrl;
    api.get(src, { raw: true, signal: ctrl.signal }).then(r => r.ok && r.blob()).then(blob => {
      if (!ctrl.signal.aborted && blob) {
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      }
    }).catch(() => {});
    return () => { ctrl.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [src]);
  return url && <button onClick={() => onZoom(url)}><img src={url} alt={t('Attached image')} loading="lazy" /></button>;
}

function Elapsed({ since }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const sec = Math.max(0, Math.floor((now - (since || now)) / 1000));
  return sec >= 2 ? <time className="tu-elapsed">{sec}s</time> : null;
}

function Message({ m, isLast, busy, onRegenerate, onZoom, onReuse, title }) {
  const t = useT();
  const ru = t.lang === 'ru';
  if (m.role === 'user') {
    const inline = /\n(Use at most 120 words\.|Ответь в пределах 120 слов\.)$/.test(m.text);
    const text = inline && title ? title : m.text;
    return (
      <div className="tu-row user">
        <div className="tu-user">
          {m.images?.length > 0 && <div className="tu-imgs">{m.images.map(src => <Attachment key={src} src={src} onZoom={onZoom} />)}</div>}
          {text && <div className="tu-user-text">{text}</div>}
          {text && <div className="tu-actions">
            <CopyBtn text={text} />
            <button className="tu-act" onClick={() => onReuse(text)} disabled={busy} title={ru ? 'Изменить и отправить снова' : 'Edit and resend'} aria-label={ru ? 'Изменить и отправить снова' : 'Edit and resend'}><Icon.pen width="15" height="15" /></button>
          </div>}
        </div>
      </div>
    );
  }
  return (
    <div className="tu-row assistant">
      <RavenAvatar />
      <div className="tu-answer">
        <b className="tu-byline">Raven</b>
        {m.status === 'error' && !m.text
          ? <div className="tu-error">{t('The tutor could not answer this time.')} {isLast && <button className="link-btn" disabled={busy} onClick={onRegenerate}>{t('Try again')}</button>}</div>
          : <Markdown text={m.text} />}
        <Actions cards={m.tools} />
        {m.status === 'stopped' && <div className="tu-note">{t('Answer stopped.')}</div>}
        {m.text && <div className="tu-actions">
          <CopyBtn text={m.text} />
          {isLast && <button className="tu-act" disabled={busy} onClick={onRegenerate} title={t('Regenerate')} aria-label={t('Regenerate')}><Icon.refresh width="15" height="15" /></button>}
        </div>}
      </div>
    </div>
  );
}

function QuestionCard({ qid }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [q] = useQuestions([qid]);
  if (!q) return null;
  return (
    <div className="tu-qcard">
      <div className="tu-qcard-head">
        <span className="chip accent">{t('Question')} #{q.id}</span>
        <span className={`chip ${q.difficulty}`}>{t(q.difficulty)}</span>
        <button className="link-btn" onClick={() => setOpen(!open)}>{open ? t('Hide question') : t('Show question')}</button>
      </div>
      {open ? <div className="tu-qcard-body">{questionToText(q)}</div> : <div className="tu-qcard-prompt">{q.prompt}</div>}
    </div>
  );
}

function Tools({ send, onMistake, close }) {
  const t = useT();
  const ru = t.lang === 'ru';
  return <Modal onClose={close} title={ru ? 'Действия в Raven' : 'Raven tools'} size="sm">
    <div className="tu-tools">
      {shortcuts(ru).map(([Glyph, label, prompt]) => <button key={label} onClick={() => { close(); send(prompt); }}><Glyph />{label}<Icon.arrow /></button>)}
      {onMistake && <button onClick={() => { close(); onMistake(); }}><Icon.tutor />{t('Explain my latest mistake')}<Icon.arrow /></button>}
    </div>
  </Modal>;
}

// ------------------------------------------------------------------ page
export default function Tutor({ id, query }) {
  const t = useT();
  const mistakes = useStore((s) => s.mistakes);
  const learning = useStore(s => s.learning);
  const latestMistake = learning.latestMistake;
  const suggestion = learning.recommendation;

  const [chats, setChats] = useState(null);
  const [listQuery, setListQuery] = useState('');
  const dq = useDebounced(listQuery);
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [stream, setStream] = useState(null);
  const [text, setText] = useState('');
  const [images, setImages] = useState([]);
  const [error, setError] = useState('');
  const defaultMode = useStore((s) => s.profile.tutorMode || 'explain');
  const [mode, setMode] = useState(defaultMode);
  const [providers, setProviders] = useState(null);
  const provider = useStore((s) => s.profile.tutorProvider || '');
  const ru = t.lang === 'ru';
  const [toolsOpen, setToolsOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [zoom, setZoom] = useState(null);
  const [atBottom, setAtBottom] = useState(true);

  const abortRef = useRef(null);
  const chatRef = useRef(null);
  const logRef = useRef(null);
  const fileRef = useRef(null);
  const inputRef = useRef(null);
  const startedFromQuery = useRef(null);
  const busy = !!stream;
  useEffect(() => {
    if (!zoom) return;
    const close = e => { if (e.key === 'Escape') setZoom(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [zoom]);
  const creating = useRef(null);
  const cancel = () => {
    creating.current?.abort();
    creating.current = null;
    abortRef.current?.abort();
    abortRef.current = null;
    setStream(null);
  };
  useEffect(() => () => { abortRef.current?.abort(); creating.current?.abort(); }, []);


  useEffect(() => { api.get('/tutor/providers').then((d) => setProviders(d.providers || [])).catch(() => setProviders([])); }, []);

  const loadList = useCallback(() => api.get(`/tutor/chats?q=${encodeURIComponent(dq)}`).then(setChats).catch(() => setChats((c) => c || [])), [dq]);
  useEffect(() => { loadList(); }, [loadList]);

  // Open the chat in the URL (unless it is the one we are already streaming into).
  useEffect(() => {
    const cid = Number(id) || null;
    setDrawer(false);
    if (cid && chatRef.current?.id === cid) return;
    cancel();
    chatRef.current = null;
    setChat(null); setMessages([]); setImages([]); setText(''); setError(''); setLoadingChat(!!cid);
    if (!cid) return;
    const ctrl = new AbortController();
    api.get('/tutor/chats/' + cid, { signal: ctrl.signal }).then((c) => {
      if (ctrl.signal.aborted) return;
      const { messages: ms, ...meta } = c;
      chatRef.current = meta;
      setChat(meta); setMessages(ms); if (meta.mode) setMode(meta.mode);
    }).catch((e) => { if (!ctrl.signal.aborted) setError(errorText(t, e)); })
      .finally(() => { if (!ctrl.signal.aborted) setLoadingChat(false); });
    return () => ctrl.abort();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stick to the bottom while the answer streams, unless the student scrolled up.
  const onScroll = () => { const el = logRef.current; if (el) setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 140); };
  const toBottom = (smooth) => logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  useEffect(() => { if (atBottom) toBottom(false); }, [messages.length, stream?.phase, stream?.steps?.length, stream?.answer]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setAtBottom(true); requestAnimationFrame(() => toBottom(false)); }, [chat?.id]);

  // Auto-grow the composer.
  useEffect(() => { const el = inputRef.current; if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 220) + 'px'; } }, [text]);

  const touchList = (c) => setChats((list) => {
    const rest = (list || []).filter((x) => x.id !== c.id);
    return [c, ...rest].sort((a, b) => (b.pinned - a.pinned) || (b.updatedAt - a.updatedAt));
  });

  const attach = async (files) => {
    const list = [...files].filter((f) => f.type.startsWith('image/'));
    if (!list.length) return;
    if (images.length + list.length > MAX_IMAGES) setError(t('You can attach up to {n} images.', { n: MAX_IMAGES }));
    try {
      const urls = await Promise.all(list.slice(0, MAX_IMAGES - images.length).map((f) => compressImage(f)));
      setImages((cur) => [...cur, ...urls].slice(0, MAX_IMAGES));
      inputRef.current?.focus();
    } catch { setError(t('Could not read that image.')); }
  };

  useEffect(() => {
    const onPaste = (e) => {
      const files = [...(e.clipboardData?.items || [])].filter((i) => i.type.startsWith('image/')).map((i) => i.getAsFile());
      if (files.length) { e.preventDefault(); attach(files); }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  const handleEvent = (cid) => (ev) => {
    if (chatRef.current?.id !== cid || !abortRef.current || abortRef.current.signal.aborted) return;
    if (ev.type === 'user') setMessages((ms) => ms.map((m) => (m.pending ? ev.message : m)));
    else if (ev.type === 'title') { chatRef.current = { ...chatRef.current, title: ev.title }; setChat((c) => (c && c.id === cid ? { ...c, title: ev.title } : c)); setChats((l) => (l || []).map((c) => (c.id === cid ? { ...c, title: ev.title } : c))); }
    else if (ev.type === 'removed') setMessages((ms) => ms.filter((m) => m.id !== ev.id));
    else if (ev.type === 'step') setStream((st) => ({ ...st, phase: ev.name === 'tool' ? 'tool' : 'thinking', steps: ev.name === 'tool' ? [...(st?.steps || []), { tool: ev.tool, args: ev.args, running: true }] : st?.steps || [] }));
    else if (ev.type === 'say') setStream((st) => ({ ...st, steps: [...(st?.steps || []), { say: ev.text }] }));
    else if (ev.type === 'tool_done') setStream((st) => {
      const steps = [...(st?.steps || [])];
      const i = steps.findIndex((x) => x.running && x.tool === ev.tool);
      if (i >= 0) steps[i] = { ...steps[i], running: false, summary: ev.summary, ok: ev.ok };
      return { ...st, steps };
    });
    else if (ev.type === 'answer') setStream((st) => ({ ...st, phase: 'writing', answer: (st?.answer || '') + ev.text }));
    else if (ev.type === 'answer_reset') setStream((st) => ({ ...st, answer: '' }));
    else if (ev.type === 'start') setStream((st) => ({ ...st, phase: st?.phase === 'writing' ? 'writing' : 'thinking' }));
    else if (ev.type === 'error') setError(errorText(t, { message: ev.message }));
    else if (ev.type === 'done') {
      setMessages((ms) => [...ms.filter((m) => m.id !== ev.message.id), ev.message]);
      const c = chatRef.current;
      if (c) touchList({ ...c, updatedAt: Date.now(), preview: ev.message.text.slice(0, 120) });
    }
  };

  const run = async (cid, path, body) => {
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setStream({ phase: 'waiting', steps: [], answer: '', since: Date.now() }); setError('');
    try {
      await streamPost(path, body, handleEvent(cid), ctrl.signal);
    } catch (e) {
      if (ctrl.signal.aborted) return;
      setMessages((ms) => ms.filter((m) => !m.pending));
      setError(e instanceof ApiError && e.status === 429 ? t(e.message) : errorText(t, e));
    } finally {
      if (abortRef.current === ctrl) {
        setMessages(ms => ms.filter(m => !m.pending));
        setStream(null);
        abortRef.current = null;
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    }
  };

  const ensureChat = async (extra = {}) => {
    if (chatRef.current && !extra.questionId) return chatRef.current;
    const ctrl = new AbortController();
    creating.current = ctrl;
    try {
      const c = await api.post('/tutor/chats', { mode, ...extra }, { signal: ctrl.signal });
      if (ctrl.signal.aborted) return;
      chatRef.current = c;
      setChat(c); setMessages([]); touchList(c);
      go('tutor/' + c.id);
      return c;
    } catch (e) {
      if (!ctrl.signal.aborted) throw e;
    } finally {
      if (creating.current === ctrl) creating.current = null;
    }
  };

  const send = async (override, extra) => {
    const msg = (override ?? text).trim();
    const imgs = override != null ? [] : images;
    if ((!msg && !imgs.length) || busy || creating.current || loadingChat || abortRef.current) return;
    let c;
    try { c = await ensureChat(extra); } catch (e) { setError(errorText(t, e)); return; }
    if (!c) return;
    if (override == null) { setText(''); setImages([]); }
    setMessages((ms) => [...ms, { id: 'pending', pending: true, role: 'user', text: msg, images: imgs }]);
    setAtBottom(true);
    run(c.id, `/tutor/chats/${c.id}/messages`, { text: msg, images: imgs, mode: extra?.mode || mode, lang: t.lang, provider: provider || null });
  };

  const regenerate = () => {
    if (!chat || busy || abortRef.current) return;
    run(chat.id, `/tutor/chats/${chat.id}/regenerate`, { mode, lang: t.lang, provider: provider || null });
  };
  const stop = () => abortRef.current?.abort();

  const askAboutQuestion = (qid, answer) => {
    const q = getQuestion(qid);
    const given = answer != null && answer !== '' ? (q?.type === 'mcq' ? String.fromCharCode(65 + Number(answer)) : answer) : null;
    const prompt = given
      ? t('I answered {a}. Check my answer and explain the reasoning.', { a: given })
      : t('Explain this question step by step.');
    setMode('explain');
    send(prompt, { mode: 'explain', questionId: qid, studentAnswer: answer ?? null });
  };

  // Opened from a question ("Ask Raven about this"): start a chat with the question as context.
  useEffect(() => {
    const qid = query?.get('q');
    if (!qid) { startedFromQuery.current = null; return; }
    if (startedFromQuery.current === qid) return;
    startedFromQuery.current = qid;
    chatRef.current = null;
    askAboutQuestion(qid, query.get('a'));
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (id || query?.has('q')) return;
    const prompts = {
      practice: t.lang === 'ru' ? 'По моим последним ошибкам подбери тренировку на 15 минут. Объясни, с какого навыка начать.' : 'Use my recent mistakes to build a 15-minute drill. Which skill should I start with and why?',
      history: t.lang === 'ru' ? 'Сравни мои последние завершённые тесты. Где я теряю время и как это исправить?' : 'Compare my recent completed tests. Where am I losing time and how can I improve?',
    };
    const topic = query?.get('topic');
    if (Object.hasOwn(prompts, topic)) { setText(prompts[topic]); inputRef.current?.focus(); }
  }, [id, query]);

  const newChat = () => { setMode(defaultMode); cancel(); setDrawer(false); chatRef.current = null; setChat(null); setMessages([]); setError(''); setText(''); setImages([]); go('tutor'); requestAnimationFrame(() => inputRef.current?.focus()); };
  const rename = async (cid, title) => { try { const c = await api.patch(`/tutor/chats/${cid}`, { title }); setChats((l) => l.map((x) => (x.id === cid ? { ...x, title: c.title } : x))); if (chatRef.current?.id === cid) { chatRef.current = { ...chatRef.current, title: c.title }; setChat(chatRef.current); } } catch (e) { setError(errorText(t, e)); } };
  const pin = async (c) => { try { const r = await api.patch(`/tutor/chats/${c.id}`, { pinned: !c.pinned }); touchList({ ...c, pinned: r.pinned }); } catch (e) { setError(errorText(t, e)); } };
  const remove = async (c) => {
    if (!await confirmDialog(t('Delete “{name}”?', { name: c.title }))) return;
    try { await api.del(`/tutor/chats/${c.id}`); setChats((l) => l.filter((x) => x.id !== c.id)); if (chat?.id === c.id) newChat(); } catch (e) { setError(errorText(t, e)); }
  };

  const noProviders = providers && providers.length === 0;
  const lastAssistant = messages.at(-1);
  const empty = !chat && !messages.length && !busy;
  const focusName = t(skillIndex[suggestion.skill]?.name || 'Smart drill');
  const personalized = {
    diagnostic: [ru ? 'Начните с диагностики, чтобы определить свой уровень.' : 'Start with a diagnostic to find your baseline.',
      t('Start diagnostic'), () => startDiagnostic(t('Diagnostic test'))],
    review: [ru ? 'Ошибок для повторения сегодня — ' + learning.due.length : learning.due.length + ' missed questions are ready for review.',
      t('Mistakes'), () => go('mistakes')],
    skill: [focusName + ' · ' + learning.focus?.pct + '% · ' + (learning.focus?.attempted || 0) + ' ' + t.n(learning.focus?.attempted || 0, 'question'),
      (ru ? 'Тренировка · ' : 'Practice · ') + suggestion.count, () => launch(focusName, filteredSet({ skill: suggestion.skill }, suggestion.count), { mode: 'skill' })],
    smart: [learning.remaining ? (ru ? 'До дневной цели осталось ' : 'Left for your daily goal · ') + learning.remaining : (ru ? 'Дневная цель достигнута' : 'Daily goal reached'),
      t('Smart drill'), () => launch(t('Smart drill'), smartSet(suggestion.count), { mode: 'smart' })],
  }[suggestion.kind];
  const canSend = (text.trim() || images.length) && !busy && !noProviders && !loadingChat;

  return (
    <div className="tu"
      onDragEnter={(e) => { if ([...e.dataTransfer.types].includes('Files')) setDragging(true); }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => { if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget)) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); attach(e.dataTransfer.files); }}>
      <Modal variant="drawer" size="sm" className="tu-drawer" open={drawer} onClose={() => setDrawer(false)} title={t('Chats')}>
        <ChatList chats={chats} activeId={chat?.id} query={listQuery} onQuery={setListQuery} onNew={newChat} onOpen={(cid) => { setDrawer(false); go('tutor/' + cid); }}
          onRename={rename} onPin={pin} onDelete={remove} loading={!chats} />
      </Modal>
      {toolsOpen && <Tools close={() => setToolsOpen(false)} send={send} onMistake={latestMistake && (() => askAboutQuestion(latestMistake, mistakes[latestMistake]?.response))} />}

      <section className={'tu-main' + (empty && !loadingChat ? ' tu-empty' : '')}>
        <header className="tu-head">
          <button className="tu-history" onClick={() => setDrawer(true)} aria-label={t('Chats')}><Icon.history /><span>{t('Chats')}</span></button>
          <div className="tu-title"><b>{chat?.title || t('AI Tutor')}</b></div>
          {providers && providers.length > 1 && (
            <select className="select tu-model-pick" value={provider} onChange={(e) => updateProfile({ tutorProvider: e.target.value || null })} aria-label={t('AI model')}>
              <option value="">{t('Auto (best available)')}</option>
              {providers.map((p) => <option key={p.id} value={p.id}>{PROVIDER_LABEL[p.id] || p.name}</option>)}
            </select>
          )}
          <button className="tu-history" onClick={newChat} aria-label={t('New chat')}><Icon.pen /><span>{t('New chat')}</span></button>
        </header>

        <div className="tu-log" ref={logRef} onScroll={onScroll}>
          <div className="tu-thread">
            {chat?.questionId && <QuestionCard qid={chat.questionId} />}
            {loadingChat && <div className="tu-loading"><span className="spinner" /></div>}
            {messages.map((m) => (
              <Message key={m.id} m={m} title={chat?.title} onReuse={(v) => { setText(v); inputRef.current?.focus(); }} isLast={m === lastAssistant && !busy} busy={busy} onRegenerate={regenerate} onZoom={setZoom} />
            ))}
            {busy && (
              <div className="tu-row assistant">
                <RavenAvatar />
                <div className="tu-answer">
                  <b className="tu-byline">Raven</b>
                  <Steps steps={stream.steps} live />
                  {stream.answer
                    ? <div className="tu-live-answer"><Markdown text={stream.answer} /></div>
                    : <div className="tu-thinking" role="status"><span /><span /><span /><em>
                      {stream.phase === 'tool' ? (ru ? 'Смотрю данные…' : 'Reading your data…') :
                        stream.steps?.length ? (ru ? 'Думаю над следующим шагом…' : 'Working out the next step…') : t('Thinking…')}
                      {' '}<Elapsed since={stream.since} />
                    </em></div>}
                </div>
              </div>
            )}
            {noProviders && <div className="tu-error">{ru ? 'Сейчас доступны только быстрые действия Raven.' : 'Only quick actions are available right now.'}</div>}
          </div>
        </div>
        {!atBottom && <button className="tu-jump" onClick={() => { setAtBottom(true); toBottom(true); }} aria-label={t('Scroll to the latest message')}>↓</button>}

        <div className="tu-compose-wrap">
          {empty && !loadingChat && <div className="tu-welcome">
            <RavenAvatar />
            <h2>{ru ? 'Что разберём сегодня?' : 'What shall we study today?'}</h2>
            {!text && <div className="tu-personal">
              <span>{personalized[0]}</span>
              <button className="btn btn-outline btn-sm" onClick={personalized[2]}>{personalized[1]} <Icon.arrow /></button>
              {latestMistake && <button className="btn btn-ghost btn-sm" onClick={() => askAboutQuestion(latestMistake, mistakes[latestMistake]?.response)}>
                {ru ? 'Разобрать последнюю ошибку' : 'Explain my last mistake'}</button>}
            </div>}
          </div>}
          {error && <div className="tu-compose-error" role="alert">{error}<button onClick={() => setError('')} aria-label={t('Close')}>×</button></div>}
          <div className={`tu-compose ${busy ? 'busy' : ''}`}>
            {images.length > 0 && (
              <div className="tu-attach">
                {images.map((src, i) => (
                  <div key={i} className="tu-thumb"><img src={src} alt={t('Attachment preview')} /><button onClick={() => setImages(images.filter((_, j) => j !== i))} aria-label={t('Remove image')}>×</button></div>
                ))}
              </div>
            )}
              <textarea ref={inputRef} rows={1} value={text} maxLength={12000} aria-label={t('AI Tutor')} placeholder={ru ? 'Спроси о SAT или вставь скриншот…' : 'Ask about the SAT or paste a screenshot…'}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
            <div className="tu-compose-row">
              <button className="tu-icon" onClick={() => fileRef.current?.click()} disabled={images.length >= MAX_IMAGES} title={t('Attach images')} aria-label={t('Attach images')}><Icon.image width="20" height="20" /></button>
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { attach(e.target.files); e.target.value = ''; }} />
              <button className="tu-tool-toggle" disabled={busy || loadingChat} onClick={() => setToolsOpen(true)}><Icon.tutor />{ru ? 'Действия' : 'Tools'}</button>
              <select className="tu-mode" value={mode} aria-label={t('Tutor mode')} onChange={e => { setMode(e.target.value); updateProfile({ tutorMode: e.target.value }); }}>
                {MODES.map(m => <option key={m.id} value={m.id} title={t(m.hint)}>{t(m.label)}</option>)}
              </select>
              {busy
                ? <button className="tu-send stop" onClick={stop} title={t('Stop')} aria-label={t('Stop')}><span /></button>
                : <button className="tu-send" disabled={!canSend} onClick={() => send()} title={t('Send')} aria-label={t('Send')}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M12 19V5M5 12l7-7 7 7" /></svg></button>}
            </div>
          </div>
          {empty && !loadingChat && <div className="tu-starters">
            {shortcuts(ru).slice(0, 4).map(([Glyph, label, prompt]) =>
              <button key={label} className="tu-starter" onClick={() => send(prompt)}><Glyph />{label}</button>)}
          </div>}
          <div className="tu-disclaimer">{images.length || empty
            ? ru ? 'Ответы генерирует внешний ИИ. Не отправляй личные данные и скриншоты с ними.' : 'Raven uses external AI. Keep personal details out of messages and screenshots.'
            : t('Raven can make mistakes. Check important answers with the official explanation.')}</div>
        </div>
      </section>

      {dragging && <div className="tu-drop"><div>{t('Drop images to attach')}</div></div>}
      {zoom && <div className="tu-zoom" onClick={() => setZoom(null)}><img src={zoom} alt="" /></div>}
    </div>
  );
}
