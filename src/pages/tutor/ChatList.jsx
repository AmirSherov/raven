import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../../i18n';
import { Icon } from '../../components/Icons';

const DAY = 86400000;
function bucket(c, now) {
  if (c.pinned) return 'Pinned';
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const t = c.updatedAt;
  if (t >= start.getTime()) return 'Today';
  if (t >= start.getTime() - DAY) return 'Yesterday';
  if (t >= start.getTime() - 7 * DAY) return 'Previous 7 days';
  if (t >= start.getTime() - 30 * DAY) return 'Previous 30 days';
  return 'Older';
}
const ORDER = ['Pinned', 'Today', 'Yesterday', 'Previous 7 days', 'Previous 30 days', 'Older'];

// The options menu lives in a portal with fixed positioning, so the scrolling list never clips it.
function Menu({ anchor, onClose, children }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    const r = anchor.getBoundingClientRect();
    const h = ref.current?.offsetHeight || 140;
    const below = window.innerHeight - r.bottom;
    const top = below >= h + 12 ? r.bottom + 4 : Math.max(8, r.top - h - 4);
    setPos({ top, right: Math.max(8, window.innerWidth - r.right) });
  }, [anchor]);
  useEffect(() => {
    const close = () => onClose();
    const key = (e) => {
      const items = [...(ref.current?.querySelectorAll('button') || [])];
      const i = items.indexOf(document.activeElement);
      if (e.key === 'Escape' || e.key === 'Tab') {
        e.preventDefault(); e.stopPropagation(); onClose(); anchor.focus();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
      }
    };
    window.addEventListener('click', close);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', key, true);
    };
  }, [anchor, onClose]);
  useEffect(() => { if (pos) ref.current?.querySelector('button')?.focus({ preventScroll: true }); }, [pos]);
  return createPortal(
    <div ref={ref} className="tu-menu" role="menu" style={pos ? { top: pos.top, right: pos.right } : { visibility: 'hidden' }}
      onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>{children}</div>,
    document.body,
  );
}

function Item({ c, active, onOpen, onRename, onPin, onDelete }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(c.title);
  const [menu, setMenu] = useState(null); // the "more" button the menu is anchored to
  const closeMenu = useRef(() => setMenu(null)).current;
  useEffect(() => setTitle(c.title), [c.title]);
  const commit = () => { setEditing(false); if (title.trim() && title.trim() !== c.title) onRename(title.trim()); else setTitle(c.title); };
  if (editing) {
    return (
      <div className="tu-item active">
        <input className="tu-rename" autoFocus value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { setTitle(c.title); setEditing(false); } }} />
      </div>
    );
  }
  return (
    <div className={`tu-item ${active ? 'active' : ''} ${menu ? 'menu-open' : ''}`}>
      <button className="tu-item-main" onClick={onOpen} title={c.title}>
        {c.questionId && <span className="tu-q-dot" title={t('About a question from the bank')}>Q</span>}
        <span className="tu-item-title">{c.title}</span>
      </button>
      <button className="tu-item-more" aria-label={t('Chat options')} aria-haspopup="menu" aria-expanded={!!menu}
        onClick={(e) => { e.stopPropagation(); setMenu(menu ? null : e.currentTarget); }}><Icon.more width="16" height="16" /></button>
      {menu && (
        <Menu anchor={menu} onClose={closeMenu}>
          <button role="menuitem" onClick={() => { setMenu(null); onPin(); }}>{c.pinned ? t('Unpin') : t('Pin')}</button>
          <button role="menuitem" onClick={() => { setMenu(null); setEditing(true); }}>{t('Rename')}</button>
          <button role="menuitem" className="danger" onClick={() => { setMenu(null); onDelete(); }}>{t('Delete')}</button>
        </Menu>
      )}
    </div>
  );
}

export default function ChatList({ chats, activeId, query, onQuery, onNew, onOpen, onRename, onPin, onDelete, loading }) {
  const t = useT();
  const now = Date.now();
  const groups = {};
  (chats || []).forEach((c) => { (groups[bucket(c, now)] ||= []).push(c); });
  return (
    <div className="tu-list">
      <button className="btn btn-primary tu-new" onClick={onNew}><span style={{ fontSize: 18, lineHeight: 1 }}>+</span> {t('New chat')}</button>
      <div className="tu-search">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder={t('Search chats')} aria-label={t('Search chats')} />
      </div>
      <div className="tu-list-scroll">
        {loading && !chats && <div className="tu-list-empty"><span className="spinner" /></div>}
        {chats && !chats.length && <div className="tu-list-empty">{query ? t('Nothing found') : t('Your chats will appear here.')}</div>}
        {ORDER.filter((g) => groups[g]).map((g) => (
          <div key={g}>
            <div className="tu-group">{t(g)}</div>
            {groups[g].map((c) => (
              <Item key={c.id} c={c} active={c.id === activeId} onOpen={() => onOpen(c.id)} onRename={(title) => onRename(c.id, title)} onPin={() => onPin(c)} onDelete={() => onDelete(c)} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
