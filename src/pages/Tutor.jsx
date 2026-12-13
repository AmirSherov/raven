import { Fragment, useEffect, useRef, useState } from 'react';
import { useStore, addTutorMessage, clearTutor } from '../store';
import { useT } from '../i18n';
import { Icon } from '../components/Icons';

// Downscale screenshots so requests stay small (Vercel body limit is 4.5 MB).
function compressImage(file, maxSide = 1600) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read image')); };
    img.src = url;
  });
}

// Some models still answer in LaTeX; turn the common pieces into readable plain text.
const plainMath = (s) => s
  .replace(/\\\(|\\\)|\\\[|\\\]/g, '')
  .replace(/\\(?:d|t)?frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)')
  .replace(/\\sqrt\{([^{}]*)\}/g, 'sqrt($1)')
  .replace(/\\(?:cdot|times)/g, '×').replace(/\\div/g, '÷').replace(/\\pi/g, 'π')
  .replace(/\\(?:le|leq)\b/g, '≤').replace(/\\(?:ge|geq)\b/g, '≥').replace(/\\neq?\b/g, '≠')
  .replace(/\\(?:text|mathrm)\{([^{}]*)\}/g, '$1').replace(/\\[,;!]/g, ' ')
  .replace(/\^\{([^{}]*)\}/g, '^($1)').replace(/\\left|\\right/g, '')
  .replace(/\(([\w.]+)\)\/\(([\w.]+)\)/g, '$1/$2').replace(/\^\((\w+)\)/g, '^$1');

// Minimal, safe formatting for model replies: **bold** and line breaks (no HTML injection).
function Rich({ text }) {
  return plainMath(text).split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part.replace(/^#{1,4}\s/gm, '')}</Fragment>);
}

const MODES = [
  { id: 'explain', label: 'Explain step by step' },
  { id: 'hint', label: 'Hints only' },
  { id: 'check', label: 'Check my answer' },
  { id: 'similar', label: 'Similar practice' },
];

const STARTERS = [
  'How do I know when to use a semicolon vs. a comma?',
  'Explain how to find the vertex of a parabola quickly.',
  'What is the fastest way to approach Command of Evidence questions?',
  'Make me a 4-week study plan to go from 1200 to 1400.',
];

const PROVIDER_NAMES = { gemini: 'Gemini', groq: 'Groq', openrouter: 'OpenRouter', nvidia: 'NVIDIA' };

export default function Tutor() {
  const t = useT();
  const history = useStore((s) => s.tutor);
  const [text, setText] = useState(() => { const d = sessionStorage.getItem('raven-tutor-draft') || ''; sessionStorage.removeItem('raven-tutor-draft'); return d; });
  const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('explain');
  const [providers, setProviders] = useState(null);
  const [provider, setProvider] = useState(() => localStorage.getItem('raven-tutor-provider') || '');
  const fileRef = useRef(null);
  const logRef = useRef(null);

  useEffect(() => {
    fetch('/api/tutor').then((r) => r.json()).then((d) => setProviders(d.providers || [])).catch(() => setProviders([]));
  }, []);
  useEffect(() => { if (provider) localStorage.setItem('raven-tutor-provider', provider); }, [provider]);
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' }); }, [history.length, busy]);

  const attach = async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    try { setImage(await compressImage(file)); } catch (e) { setError(t('Could not read that image.')); }
  };

  useEffect(() => {
    const onPaste = (e) => {
      const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
      if (item) { e.preventDefault(); attach(item.getAsFile()); }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const send = async (override) => {
    const msg = (override ?? text).trim();
    if ((!msg && !image) || busy) return;
    const userMsg = { role: 'user', text: msg || t('Please solve and explain the SAT question in this screenshot.'), image };
    addTutorMessage(userMsg);
    setText(''); setImage(null); setError(''); setBusy(true);
    try {
      // Only the latest image is re-sent; older images are dropped to keep requests small.
      const msgs = [...history, userMsg].map((m, i, arr) => ({ role: m.role, text: m.text, image: i === arr.length - 1 ? m.image : undefined }));
      const r = await fetch('/api/tutor', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: msgs, provider, mode, lang: t.lang }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error === 'NO_PROVIDER' ? t('The AI tutor is not set up yet: add a free GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY or NVIDIA_API_KEY (see README).') : (data.error || t('Request failed ({n})', { n: r.status })));
      addTutorMessage({ role: 'model', text: data.text, provider: data.provider });
    } catch (e) {
      setError(e.message);
    } finally { setBusy(false); }
  };

  const noProviders = providers && providers.length === 0;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{t('AI Tutor')}</p>
          <h1 className="title">{t('Ask Raven')}</h1>
          <p className="subtitle">{t("Send a screenshot of any SAT question or type it in. You'll get a step-by-step explanation.")}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {providers && providers.length > 1 && (
            <select className="select" value={provider || providers[0].id} onChange={(e) => setProvider(e.target.value)} aria-label={t('AI model')}>
              {providers.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.model}</option>)}
            </select>
          )}
          {history.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => confirm(t('Clear the conversation?')) && clearTutor()}>{t('New chat')}</button>}
        </div>
      </div>

      <div className="seg tutor-modes" style={{ marginBottom: 12 }} role="radiogroup" aria-label={t('Tutor mode')}>
        {MODES.map((m) => <button key={m.id} role="radio" aria-checked={mode === m.id} className={mode === m.id ? 'on' : ''} onClick={() => setMode(m.id)}>{t(m.label)}</button>)}
      </div>

      <div className="chat">
        <div className="chat-log" ref={logRef}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); attach(e.dataTransfer.files[0]); }}>
          {history.length === 0 && (
            <div className="empty">
              <h3>{t('How can I help you study?')}</h3>
              <p>{t('Paste (Ctrl+V), drop, or attach a screenshot. Or start with one of these:')}</p>
              {noProviders && <p style={{ color: 'var(--bad)' }}>{t('The AI tutor is not set up yet: add a free GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY or NVIDIA_API_KEY (see README).')}</p>}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 14 }}>
                {STARTERS.map((s) => <button key={s} className="btn btn-ghost btn-sm" style={{ whiteSpace: 'normal', minHeight: 36, padding: '6px 14px' }} onClick={() => send(t(s))}>{t(s)}</button>)}
              </div>
            </div>
          )}
          {history.map((m, i) => (
            <div key={i} className={`bubble ${m.role}`}>
              {m.image && <img src={m.image} alt={t('Attached question')} />}
              {m.role === 'model' ? <Rich text={m.text} /> : m.text}
              {m.provider && <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 8 }}>{PROVIDER_NAMES[m.provider] || m.provider}</div>}
            </div>
          ))}
          {busy && <div className="bubble model typing"><span /><span /><span /></div>}
        </div>

        {error && <div style={{ color: 'var(--bad)', fontSize: 14, marginBottom: 10 }}>{error}</div>}
        {image && (
          <div className="attach-preview">
            <img src={image} alt={t('Attachment preview')} />
            <button onClick={() => setImage(null)} aria-label={t('Remove image')}>×</button>
          </div>
        )}
        <div className="composer">
          <button className="icon-btn" onClick={() => fileRef.current?.click()} title={t('Attach a screenshot')} aria-label={t('Attach a screenshot')}><Icon.image /></button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { attach(e.target.files[0]); e.target.value = ''; }} />
          <textarea rows={1} value={text} placeholder={t('Ask about a question, or attach a screenshot…')}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
          <button className="icon-btn" style={{ background: 'var(--gold)', color: 'var(--on-gold)', borderColor: 'var(--gold)' }} disabled={busy} onClick={() => send()} title={t('Send')} aria-label={t('Send')}><Icon.send /></button>
        </div>
      </div>
    </div>
  );
}
