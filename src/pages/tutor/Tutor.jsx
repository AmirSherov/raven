import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '../../api';
import { go } from '../../router';
import { useT } from '../../i18n';
import { useStore } from '../../store';
import { Icon } from '../../components/Icons';
import { getQuestion } from '../../data/bank';
import { questionToText } from '../../components/QuestionView';
import ChatList from './ChatList';
import Markdown from './Markdown';
import { compressImage, streamPost } from './stream';
import './tutor.css';
import { confirmDialog } from '../../components/Modal';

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

function Message({ m, isLast, busy, onRegenerate, onZoom }) {
  const t = useT();
  if (m.role === 'user') {
    return (
      <div className="tu-row user">
        <div className="tu-user">
          {m.images?.length > 0 && <div className="tu-imgs">{m.images.map((src, i) => <button key={i} onClick={() => onZoom(src)}><img src={src} alt={t('Attached image')} loading="lazy" /></button>)}</div>}
          {m.text && <div className="tu-user-text">{m.text}</div>}
        </div>
      </div>
    );
  }
  return (
    <div className="tu-row assistant">
      <RavenAvatar />
      <div className="tu-answer">
        {m.status === 'error' && !m.text
          ? <div className="tu-error">{t('The tutor could not answer this time.')} {isLast && <button className="link-btn" disabled={busy} onClick={onRegenerate}>{t('Try again')}</button>}</div>
          : <Markdown text={m.text} />}
        {m.status === 'stopped' && <div className="tu-note">{t('Answer stopped.')}</div>}
        {m.text && (
          <div className="tu-actions">
            <CopyBtn text={m.text} />
            {isLast && <button className="tu-act" disabled={busy} onClick={onRegenerate} title={t('Regenerate')} aria-label={t('Regenerate')}><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" /></svg></button>}
            {m.provider && <span className="tu-model" title={m.model || ''}>{PROVIDER_LABEL[m.provider] || m.provider}{m.model ? ` · ${m.model}` : ''}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

// Reveals streamed text smoothly instead of in big jumps.
function useTypewriter(target, active) {
  const [shown, setShown] = useState('');
  const ref = useRef('');
  useEffect(() => { if (!active) { ref.current = ''; setShown(''); } }, [active]);
  useEffect(() => {
    if (!active) return undefined;
    if (!target.startsWith(ref.current)) { ref.current = target; setShown(target); return undefined; }
    const id = setInterval(() => {
      const left = target.length - ref.current.length;
      if (left <= 0) { clearInterval(id); return; }
      const step = Math.max(2, Math.ceil(left / 7));
      ref.current = target.slice(0, ref.current.length + step);
      setShown(ref.current);
    }, 33);
    return () => clearInterval(id);
  }, [target, active]);
  return shown;
}

function QuestionCard({ qid }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const q = getQuestion(qid);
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

function Welcome({ onPrompt, onAttach, mistakeId, onMistake }) {
  const t = useT();
  const cards = [
    { icon: '📸', title: t('Solve a screenshot'), text: t('Paste or drop a picture of any SAT question.'), run: onAttach },
    { icon: '✍️', title: t('Grammar rules'), text: t('When do I use a semicolon instead of a comma?'), run: () => onPrompt(t('When do I use a semicolon instead of a comma? Give examples like on the SAT.')) },
    { icon: '📈', title: t('Study plan'), text: t('A 4-week plan for my goal score.'), run: () => onPrompt(t('Make me a 4-week SAT study plan for my goal score, based on my weakest skills.')) },
    { icon: '🧮', title: t('Math shortcut'), text: t('Find the vertex of a parabola fast.'), run: () => onPrompt(t('Explain the fastest ways to find the vertex of a parabola on the SAT, including Desmos.')) },
  ];
  return (
    <div className="tu-welcome">
      <div className="tu-welcome-mark"><RavenAvatar /></div>
      <h2>{t('How can I help you study?')}</h2>
      <p>{t('Ask anything about the SAT, paste a screenshot, or open a question from the bank.')}</p>
      <div className="tu-starters">
        {cards.map((c) => <button key={c.title} className="tu-starter" onClick={c.run}><span className="tu-starter-icon">{c.icon}</span><b>{c.title}</b><span>{c.text}</span></button>)}
      </div>
      {mistakeId && <button className="btn btn-outline btn-sm" style={{ marginTop: 16 }} onClick={onMistake}>{t('Explain my latest mistake')}</button>}
    </div>
  );
}

// ------------------------------------------------------------------ page
export default function Tutor({ id, query }) {
  const t = useT();
  const mistakes = useStore((s) => s.mistakes);
  const latestMistake = useMemo(() => Object.entries(mistakes || {}).sort((a, b) => (b[1].at || 0) - (a[1].at || 0))[0], [mistakes]);

  const [chats, setChats] = useState(null);
  const [listQuery, setListQuery] = useState('');
  const dq = useDebounced(listQuery);
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [stream, setStream] = useState(null); // { target, provider, model, phase }
  const [text, setText] = useState('');
  const [images, setImages] = useState([]);
  const [error, setError] = useState('');
  const [mode, setMode] = useState(() => localStorage.getItem('raven-tutor-mode') || 'explain');
  const [providers, setProviders] = useState(null);
  const [provider, setProvider] = useState(() => localStorage.getItem('raven-tutor-provider') || '');
  const [drawer, setDrawer] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [zoom, setZoom] = useState(null);
  const [atBottom, setAtBottom] = useState(true);

  const abortRef = useRef(null);
  const chatRef = useRef(null);
  const logRef = useRef(null);
  const fileRef = useRef(null);
  const inputRef = useRef(null);
  const startedFromQuery = useRef(false);
  const busy = !!stream;
  const shown = useTypewriter(stream?.target || '', busy);
  chatRef.current = chat || chatRef.current;
  const streamRef = useRef(null);
  streamRef.current = stream;

  useEffect(() => { localStorage.setItem('raven-tutor-mode', mode); }, [mode]);
  useEffect(() => { provider ? localStorage.setItem('raven-tutor-provider', provider) : localStorage.removeItem('raven-tutor-provider'); }, [provider]);
  useEffect(() => { api.get('/tutor/providers').then((d) => setProviders(d.providers || [])).catch(() => setProviders([])); }, []);

  const loadList = useCallback(() => api.get(`/tutor/chats?q=${encodeURIComponent(dq)}`).then(setChats).catch(() => setChats((c) => c || [])), [dq]);
  useEffect(() => { loadList(); }, [loadList]);

  // Open the chat in the URL (unless it is the one we are already streaming into).
  useEffect(() => {
    const cid = Number(id) || null;
    setDrawer(false);
    if (!cid) { if (!busy) { setChat(null); setMessages([]); } return; }
    if (chatRef.current?.id === cid) return;
    abortRef.current?.abort();
    setLoadingChat(true); setError('');
    api.get(`/tutor/chats/${cid}`).then((c) => {
      const { messages: ms, ...meta } = c;
      setChat(meta); setMessages(ms); if (meta.mode) setMode(meta.mode);
    }).catch((e) => { setError(errorText(t, e)); setChat(null); setMessages([]); }).finally(() => setLoadingChat(false));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stick to the bottom while the answer streams, unless the student scrolled up.
  const onScroll = () => { const el = logRef.current; if (el) setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 140); };
  const toBottom = (smooth) => logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  useEffect(() => { if (atBottom) toBottom(false); }, [shown, messages.length, stream?.phase]); // eslint-disable-line react-hooks/exhaustive-deps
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
    if (ev.type === 'user') setMessages((ms) => ms.map((m) => (m.pending ? ev.message : m)));
    else if (ev.type === 'title') { setChat((c) => (c && c.id === cid ? { ...c, title: ev.title } : c)); setChats((l) => (l || []).map((c) => (c.id === cid ? { ...c, title: ev.title } : c))); }
    else if (ev.type === 'removed') setMessages((ms) => ms.filter((m) => m.id !== ev.id));
    else if (ev.type === 'start') setStream((s) => s && { ...s, phase: 'streaming', provider: ev.provider, model: ev.model });
    else if (ev.type === 'delta') setStream((s) => s && { ...s, phase: 'streaming', target: s.target + ev.text });
    else if (ev.type === 'replace') setStream((s) => s && { ...s, target: ev.text });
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
    setStream({ target: '', phase: 'waiting' }); setError('');
    try {
      await streamPost(path, body, handleEvent(cid), ctrl.signal);
    } catch (e) {
      setMessages((ms) => ms.filter((m) => !m.pending));
      setError(e instanceof ApiError && e.status === 429 ? t(e.message) : errorText(t, e));
    } finally {
      if (ctrl.signal.aborted) {
        // Keep what was already written; the server saved it too.
        const s = streamRef.current;
        if (s?.target) setMessages((ms) => [...ms, { id: `stopped-${Date.now()}`, role: 'assistant', text: s.target, status: 'stopped', provider: s.provider, model: s.model }]);
      }
      setStream(null);
      abortRef.current = null;
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const ensureChat = async (extra = {}) => {
    if (chatRef.current && !extra.questionId) return chatRef.current;
    const c = await api.post('/tutor/chats', { mode, ...extra });
    chatRef.current = c;
    setChat(c); setMessages([]); touchList(c);
    go('tutor/' + c.id);
    return c;
  };

  const send = async (override, extra) => {
    const msg = (override ?? text).trim();
    const imgs = override != null ? [] : images;
    if ((!msg && !imgs.length) || busy) return;
    let c;
    try { c = await ensureChat(extra); } catch (e) { setError(errorText(t, e)); return; }
    setText(''); setImages([]);
    setMessages((ms) => [...ms, { id: 'pending', pending: true, role: 'user', text: msg, images: imgs }]);
    setAtBottom(true);
    run(c.id, `/tutor/chats/${c.id}/messages`, { text: msg, images: imgs, mode, lang: t.lang, provider: provider || null });
  };

  const regenerate = () => {
    if (!chat || busy) return;
    run(chat.id, `/tutor/chats/${chat.id}/regenerate`, { mode, lang: t.lang, provider: provider || null });
  };
  const stop = () => abortRef.current?.abort();

  const askAboutQuestion = (qid, answer) => {
    const q = getQuestion(qid);
    const given = answer != null && answer !== '' ? (q?.type === 'mcq' ? String.fromCharCode(65 + Number(answer)) : answer) : null;
    const prompt = given
      ? t('I answered {a} on this question. Explain where I went wrong and how to solve it.', { a: given })
      : t('Explain this question step by step.');
    send(prompt, { questionId: qid, studentAnswer: answer ?? null, title: q ? undefined : undefined });
  };

  // Opened from a question ("Ask Raven about this"): start a chat with the question as context.
  useEffect(() => {
    const qid = query?.get('q');
    if (!qid || startedFromQuery.current) return;
    startedFromQuery.current = true;
    chatRef.current = null;
    askAboutQuestion(qid, query.get('a'));
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  const newChat = () => { abortRef.current?.abort(); chatRef.current = null; setChat(null); setMessages([]); setError(''); setText(''); setImages([]); go('tutor'); requestAnimationFrame(() => inputRef.current?.focus()); };
  const rename = async (cid, title) => { try { const c = await api.patch(`/tutor/chats/${cid}`, { title }); setChats((l) => l.map((x) => (x.id === cid ? { ...x, title: c.title } : x))); if (chat?.id === cid) setChat((x) => ({ ...x, title: c.title })); } catch (e) { setError(errorText(t, e)); } };
  const pin = async (c) => { try { const r = await api.patch(`/tutor/chats/${c.id}`, { pinned: !c.pinned }); touchList({ ...c, pinned: r.pinned }); } catch (e) { setError(errorText(t, e)); } };
  const remove = async (c) => {
    if (!await confirmDialog(t('Delete “{name}”?', { name: c.title }))) return;
    try { await api.del(`/tutor/chats/${c.id}`); setChats((l) => l.filter((x) => x.id !== c.id)); if (chat?.id === c.id) newChat(); } catch (e) { setError(errorText(t, e)); }
  };

  const noProviders = providers && providers.length === 0;
  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
  const empty = !chat && !messages.length && !busy;
  const canSend = (text.trim() || images.length) && !busy && !noProviders;

  return (
    <div className={`tu ${drawer ? 'drawer-open' : ''}`}
      onDragEnter={(e) => { if ([...e.dataTransfer.types].includes('Files')) setDragging(true); }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => { if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget)) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); attach(e.dataTransfer.files); }}>
      <aside className="tu-side">
        <ChatList chats={chats} activeId={chat?.id} query={listQuery} onQuery={setListQuery} onNew={newChat} onOpen={(cid) => go('tutor/' + cid)}
          onRename={rename} onPin={pin} onDelete={remove} loading={!chats} />
      </aside>
      <div className="tu-scrim" onClick={() => setDrawer(false)} />

      <section className="tu-main">
        <header className="tu-head">
          <button className="icon-btn tu-drawer-btn" onClick={() => setDrawer(true)} aria-label={t('Chats')}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 6h16M4 12h16M4 18h10" /></svg></button>
          <div className="tu-title">
            <b>{chat?.title || t('AI Tutor')}</b>
            <small>{busy && stream?.provider ? `${PROVIDER_LABEL[stream.provider] || stream.provider} · ${t('writing…')}` : t('Raven · your SAT assistant')}</small>
          </div>
          {providers && providers.length > 1 && (
            <select className="select tu-model-pick" value={provider} onChange={(e) => setProvider(e.target.value)} aria-label={t('AI model')}>
              <option value="">{t('Auto (best available)')}</option>
              {providers.map((p) => <option key={p.id} value={p.id}>{PROVIDER_LABEL[p.id] || p.name}</option>)}
            </select>
          )}
          <button className="icon-btn" onClick={newChat} title={t('New chat')} aria-label={t('New chat')}><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button>
        </header>

        <div className="tu-log" ref={logRef} onScroll={onScroll}>
          <div className="tu-thread">
            {chat?.questionId && <QuestionCard qid={chat.questionId} />}
            {loadingChat && <div className="tu-loading"><span className="spinner" /></div>}
            {empty && !loadingChat && (
              <Welcome onPrompt={(p) => send(p)} onAttach={() => fileRef.current?.click()}
                mistakeId={latestMistake?.[0]} onMistake={() => askAboutQuestion(latestMistake[0], latestMistake[1].response)} />
            )}
            {messages.map((m) => (
              <Message key={m.id} m={m} isLast={m === lastAssistant && !busy} busy={busy} onRegenerate={regenerate} onZoom={setZoom} />
            ))}
            {busy && (
              <div className="tu-row assistant">
                <RavenAvatar />
                <div className="tu-answer">
                  {stream.phase === 'waiting' || !shown
                    ? <div className="tu-thinking"><span /><span /><span /><em>{t(images.length || messages.some((m) => m.pending && m.images?.length) ? 'Looking at your image…' : 'Thinking…')}</em></div>
                    : <div className="tu-streaming"><Markdown text={shown} /></div>}
                </div>
              </div>
            )}
            {noProviders && <div className="tu-error">{t('The AI tutor is not configured on the server yet.')}</div>}
          </div>
        </div>
        {!atBottom && <button className="tu-jump" onClick={() => { setAtBottom(true); toBottom(true); }} aria-label={t('Scroll to the latest message')}>↓</button>}

        <div className="tu-compose-wrap">
          {error && <div className="tu-compose-error" role="alert">{error}<button onClick={() => setError('')} aria-label={t('Close')}>×</button></div>}
          <div className="tu-modes" role="radiogroup" aria-label={t('Tutor mode')}>
            {MODES.map((m) => <button key={m.id} role="radio" aria-checked={mode === m.id} className={mode === m.id ? 'on' : ''} title={t(m.hint)} onClick={() => setMode(m.id)}>{t(m.label)}</button>)}
          </div>
          <div className={`tu-compose ${busy ? 'busy' : ''}`}>
            {images.length > 0 && (
              <div className="tu-attach">
                {images.map((src, i) => (
                  <div key={i} className="tu-thumb"><img src={src} alt={t('Attachment preview')} /><button onClick={() => setImages(images.filter((_, j) => j !== i))} aria-label={t('Remove image')}>×</button></div>
                ))}
              </div>
            )}
            <div className="tu-compose-row">
              <button className="tu-icon" onClick={() => fileRef.current?.click()} disabled={images.length >= MAX_IMAGES} title={t('Attach images')} aria-label={t('Attach images')}><Icon.image width="20" height="20" /></button>
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { attach(e.target.files); e.target.value = ''; }} />
              <textarea ref={inputRef} rows={1} value={text} maxLength={12000} placeholder={t('Message Raven… (paste a screenshot with Ctrl+V)')}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
              {busy
                ? <button className="tu-send stop" onClick={stop} title={t('Stop')} aria-label={t('Stop')}><span /></button>
                : <button className="tu-send" disabled={!canSend} onClick={() => send()} title={t('Send')} aria-label={t('Send')}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M12 19V5M5 12l7-7 7 7" /></svg></button>}
            </div>
          </div>
          <div className="tu-disclaimer">{t('Raven can make mistakes. Check important answers with the official explanation.')}</div>
        </div>
      </section>

      {dragging && <div className="tu-drop"><div>{t('Drop images to attach')}</div></div>}
      {zoom && <div className="tu-zoom" onClick={() => setZoom(null)}><img src={zoom} alt="" /></div>}
    </div>
  );
}
