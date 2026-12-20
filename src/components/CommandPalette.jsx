import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../i18n';
import { Icon } from './Icons';
import { Modal } from './Modal';

/**
 * ⌘K / Ctrl+K quick switcher: jump to any page or run a common action from the keyboard.
 * `items`: [{ id, group, label, hint, icon, run }]
 */
export default function CommandPalette({ open, onClose, items }) {
  const t = useT();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const input = useRef(null);
  const list = useRef(null);

  useEffect(() => { if (open) { setQ(''); setSel(0); setTimeout(() => input.current?.focus(), 0); } }, [open]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items;
    return items.filter((it) => `${it.label} ${it.hint || ''} ${it.keywords || ''}`.toLowerCase().includes(s));
  }, [q, items]);

  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => { list.current?.querySelector('.palette-item.on')?.scrollIntoView({ block: 'nearest' }); }, [sel]);

  const run = (it) => { onClose(); setTimeout(it.run, 0); };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((v) => Math.min(shown.length - 1, v + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((v) => Math.max(0, v - 1)); }
    else if (e.key === 'Enter' && shown[sel]) { e.preventDefault(); run(shown[sel]); }
  };

  let lastGroup = null;
  return (
    <Modal open={open} onClose={onClose} variant="palette" label={t('Quick actions')}>
      <div className="palette" onKeyDown={onKey}>
        <div className="palette-input">
          <Icon.search />
          <input ref={input} data-autofocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search pages and actions…')} aria-label={t('Search pages and actions…')} />
          <span className="kbd">Esc</span>
        </div>
        <div className="palette-list" ref={list} role="listbox">
          {!shown.length && <div className="muted" style={{ padding: '18px 14px' }}>{t('Nothing found.')}</div>}
          {shown.map((it, i) => {
            const head = it.group !== lastGroup ? <div className="palette-group">{it.group}</div> : null;
            lastGroup = it.group;
            const Ico = it.icon || Icon.send;
            return (
              <div key={it.id}>
                {head}
                <button role="option" aria-selected={i === sel} className={`palette-item ${i === sel ? 'on' : ''}`} onMouseMove={() => setSel(i)} onClick={() => run(it)}>
                  <Ico /><span>{it.label}</span>{it.hint && <small>{it.hint}</small>}
                </button>
              </div>
            );
          })}
        </div>
        <div className="palette-foot"><span>↑↓ {t('to navigate')}</span><span>↵ {t('to open')}</span></div>
      </div>
    </Modal>
  );
}
