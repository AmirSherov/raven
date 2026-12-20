import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../api';
import { useT } from '../../i18n';
import { Icon } from '../../components/Icons';

export const COLORS = ['gold', 'blue', 'green', 'violet', 'rose', 'orange', 'teal', 'slate'];

// Monday-first weekday names in the viewer's language (2024-01-01 was a Monday).
export const weekday = (t, day, style = 'short') => new Date(2024, 0, 1 + day).toLocaleDateString(t.locale, { weekday: style });

export const fmtDay = (t, ms) => t.date(ms, { weekday: 'short', day: 'numeric', month: 'short' });
export const fmtTime = (t, ms) => new Date(ms).toLocaleTimeString(t.locale, { hour: '2-digit', minute: '2-digit' });
export const fmtWhen = (t, ms) => `${fmtDay(t, ms)} · ${fmtTime(t, ms)}`;
export const fmtSize = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);

// <input type="datetime-local"> works with local wall-clock strings.
export const toLocalInput = (ms) => {
  if (!ms) return '';
  const d = new Date(ms); const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const fromLocalInput = (s) => (s ? new Date(s).toISOString() : null);

export function relDay(t, ms) {
  const a = new Date(ms); const b = new Date();
  const days = Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - new Date(b.getFullYear(), b.getMonth(), b.getDate())) / 86400000);
  if (days === 0) return t('Today');
  if (days === 1) return t('Tomorrow');
  if (days === -1) return t('Yesterday');
  return fmtDay(t, ms);
}

export function useAsync(load, deps) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const seq = useRef(0);
  const reload = useCallback(() => {
    const n = ++seq.current;
    return load().then((data) => { if (n === seq.current) setState({ data, error: '', loading: false }); })
      .catch((e) => { if (n === seq.current) setState((s) => ({ ...s, error: e.message, loading: false })); });
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setState((s) => ({ ...s, loading: true })); reload(); }, [reload]);
  return { ...state, reload, setData: (data) => setState((s) => ({ ...s, data })) };
}

export const useDebounced = (v, ms = 250) => { const [d, setD] = useState(v); useEffect(() => { const id = setTimeout(() => setD(v), ms); return () => clearTimeout(id); }, [v, ms]); return d; };

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const on = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-label={title} style={wide ? { width: 'min(760px, 100%)' } : undefined}>
        <h3 style={{ marginTop: 0, fontFamily: 'var(--font-display)', fontSize: 22 }}>{title}</h3>
        {children}
      </div>
    </div>
  );
}

export const Field = ({ label, children, hint }) => (
  <div className="field"><label>{label}</label>{children}{hint && <div className="muted">{hint}</div>}</div>
);

export const Err = ({ children }) => (children ? <div className="form-error" role="alert">{children}</div> : null);

export function Empty({ title, text, action }) {
  return <div className="empty card"><h3>{title}</h3>{text && <p style={{ margin: '0 0 14px' }}>{text}</p>}{action}</div>;
}

export function Loading() { return <div className="muted" style={{ padding: 24 }}><span className="spinner" style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: 10 }} />…</div>; }

// Files need the bearer token, so they are fetched as blobs.
export async function openFile(f, { download = false } = {}) {
  const res = await api.get(`/files/${f.id}`, { raw: true });
  if (!res.ok) throw new Error('File is not available');
  const url = URL.createObjectURL(await res.blob());
  if (download || !/^(application\/pdf|image\/)/.test(f.mime)) {
    const a = document.createElement('a'); a.href = url; a.download = f.name; a.click();
  } else window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function FileChip({ f, onRemove }) {
  const t = useT();
  const [err, setErr] = useState(false);
  return (
    <span className={`file-chip ${err ? 'err' : ''}`}>
      <button type="button" onClick={() => openFile(f).catch(() => setErr(true))} title={err ? t('File is not available') : f.name}>
        <Icon.practice width="15" height="15" /><span className="file-name">{f.name}</span><small>{fmtSize(f.size)}</small>
      </button>
      {onRemove && <button type="button" className="file-x" onClick={onRemove} aria-label={t('Remove')}><Icon.close width="13" height="13" /></button>}
    </span>
  );
}

export const LinkList = ({ links }) => (links?.length ? (
  <div className="link-list">{links.map((l, i) => (
    <a key={i} className="link-chip" href={l.url} target="_blank" rel="noopener noreferrer"><Icon.send width="14" height="14" /><span>{l.title || l.url.replace(/^https?:\/\//, '')}</span></a>
  ))}</div>
) : null);

export function useCopy() {
  const [done, setDone] = useState(false);
  return [done, (text) => { navigator.clipboard?.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }];
}

// Schedule summary like "Mon, Thu 18:00".
export function scheduleText(t, schedule) {
  if (!schedule?.length) return t('No fixed schedule');
  const by = {};
  [...schedule].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start)).forEach((s) => { (by[`${s.start}|${s.duration}`] ||= []).push(s.day); });
  return Object.entries(by).map(([k, days]) => `${days.map((d) => weekday(t, d)).join(', ')} ${k.split('|')[0]}`).join(' · ');
}
