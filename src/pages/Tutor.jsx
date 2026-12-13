import { useEffect, useRef, useState } from 'react';
import { useStore, addTutorMessage, clearTutor } from '../store';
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

const STARTERS = [
  'How do I know when to use a semicolon vs. a comma?',
  'Explain how to find the vertex of a parabola quickly.',
  'What is the fastest way to approach Command of Evidence questions?',
  'Give me 3 hard transition questions to practice.',
];

export default function Tutor() {
  const history = useStore((s) => s.tutor);
  const [text, setText] = useState(() => { const d = sessionStorage.getItem('raven-tutor-draft') || ''; sessionStorage.removeItem('raven-tutor-draft'); return d; });
  const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  const logRef = useRef(null);

  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' }); }, [history.length, busy]);

  const attach = async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    try { setImage(await compressImage(file)); } catch (e) { setError(e.message); }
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
    const t = (override ?? text).trim();
    if ((!t && !image) || busy) return;
    const userMsg = { role: 'user', text: t || 'Please solve and explain the SAT question in this screenshot.', image };
    addTutorMessage(userMsg);
    setText(''); setImage(null); setError(''); setBusy(true);
    try {
      // Only the latest image is re-sent; older images are dropped to keep requests small.
      const msgs = [...history, userMsg].map((m, i, arr) => ({ role: m.role, text: m.text, image: i === arr.length - 1 ? m.image : undefined }));
      const r = await fetch('/api/tutor', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: msgs }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || `Request failed (${r.status})`);
      addTutorMessage({ role: 'model', text: data.text });
    } catch (e) {
      setError(e.message);
    } finally { setBusy(false); }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">AI Tutor · Gemini</p>
          <h1 className="title">Ask Raven</h1>
          <p className="subtitle">Send a screenshot of any SAT question or type it in. You'll get a step-by-step explanation.</p>
        </div>
        {history.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => confirm('Clear the conversation?') && clearTutor()}>New chat</button>}
      </div>

      <div className="chat">
        <div className="chat-log" ref={logRef}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); attach(e.dataTransfer.files[0]); }}>
          {history.length === 0 && (
            <div className="empty">
              <h3>How can I help you study?</h3>
              <p>Paste (Ctrl+V), drop, or attach a screenshot. Or start with one of these:</p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 14 }}>
                {STARTERS.map((s) => <button key={s} className="btn btn-ghost btn-sm" onClick={() => send(s)}>{s}</button>)}
              </div>
            </div>
          )}
          {history.map((m, i) => (
            <div key={i} className={`bubble ${m.role}`}>
              {m.image && <img src={m.image} alt="Attached question" />}
              {m.text}
            </div>
          ))}
          {busy && <div className="bubble model typing"><span /><span /><span /></div>}
        </div>

        {error && <div style={{ color: 'var(--bad)', fontSize: 14, marginBottom: 10 }}>{error}</div>}
        {image && (
          <div className="attach-preview">
            <img src={image} alt="Attachment preview" />
            <button onClick={() => setImage(null)} aria-label="Remove image">×</button>
          </div>
        )}
        <div className="composer">
          <button className="icon-btn" onClick={() => fileRef.current?.click()} title="Attach a screenshot"><Icon.image style={{ width: 18 }} /></button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { attach(e.target.files[0]); e.target.value = ''; }} />
          <textarea rows={1} value={text} placeholder="Ask about a question, or attach a screenshot…"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
          <button className="icon-btn" style={{ background: 'var(--gold)', color: '#000', borderColor: 'var(--gold)' }} disabled={busy} onClick={() => send()} title="Send"><Icon.send style={{ width: 18 }} /></button>
        </div>
      </div>
    </div>
  );
}
