// One dialog system for the whole app: centered modals, side drawers, bottom sheets, the ⌘K palette and confirm().
// Every variant renders into <body> through a portal, locks page scroll, closes on Esc / backdrop, keeps focus inside,
// scrolls its own body (header and action row stay put) and animates in and out the same way.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icons';
import { useT } from '../i18n';

const EXIT_MS = 200;

// ---- scroll lock shared by every open dialog (nested dialogs keep the page locked until the last one closes)
let locks = 0;
let saved = null;
function lockScroll() {
  if (locks++ > 0) return;
  const sw = window.innerWidth - document.documentElement.clientWidth;
  saved = { overflow: document.body.style.overflow, paddingRight: document.body.style.paddingRight };
  document.body.style.overflow = 'hidden';
  if (sw > 0) document.body.style.paddingRight = `${sw}px`;
}
function unlockScroll() {
  if (--locks > 0 || !saved) return;
  document.body.style.overflow = saved.overflow;
  document.body.style.paddingRight = saved.paddingRight;
  saved = null;
}

// ---- only the top-most dialog reacts to Esc / Tab
const stack = [];

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * <Modal open onClose title subtitle size footer variant>
 * - size: sm (420) · md (560, default) · lg (760) · xl (960)
 * - variant: 'center' (default) · 'drawer' (slides from the right) · 'sheet' (bottom sheet) · 'palette' (top-aligned, no header)
 * - footer: action buttons, pinned under the scrolling body
 * - dismissible: false keeps it open on backdrop click / Esc (for in-flight saves)
 * Children may also put a `.modal-actions` row last instead of using `footer`: it sticks to the bottom.
 */
export function Modal({ open = true, onClose, title, subtitle, size = 'md', footer, variant = 'center', dismissible = true, children, className = '', head, label }) {
  const t = useT();
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const panel = useRef(null);
  const root = useRef(null);
  const animatedOut = useRef(false);
  const id = useRef(Symbol('modal'));
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (open) { setMounted(true); setClosing(false); animatedOut.current = false; return undefined; }
    if (!mounted) return undefined;
    setClosing(true);
    animatedOut.current = true;
    const tm = setTimeout(() => { setMounted(false); setClosing(false); }, EXIT_MS);
    return () => clearTimeout(tm);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (!mounted) return undefined;
    lockScroll();
    stack.push(id.current);
    const prev = document.activeElement;
    const first = panel.current?.querySelector('[autofocus], [data-autofocus]') || panel.current?.querySelector(FOCUSABLE);
    (first || panel.current)?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (stack[stack.length - 1] !== id.current) return;
      if (e.key === 'Escape' && dismissible) { e.stopPropagation(); close.current?.(); }
      if (e.key === 'Tab' && panel.current) {
        const els = [...panel.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
        if (!els.length) return;
        const a = els[0], b = els[els.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); }
        else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); }
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      const i = stack.indexOf(id.current);
      if (i >= 0) stack.splice(i, 1);
      unlockScroll();
      // Parents usually close a dialog by unmounting it: play the same exit animation on a detached copy.
      if (!animatedOut.current && root.current && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        const ghost = root.current.cloneNode(true);
        ghost.classList.add('closing');
        ghost.setAttribute('aria-hidden', 'true');
        document.body.appendChild(ghost);
        const from = root.current.querySelector('.ui-modal-body'), to = ghost.querySelector('.ui-modal-body');
        if (from && to) to.scrollTop = from.scrollTop;
        setTimeout(() => ghost.remove(), EXIT_MS);
      }
      if (prev && prev.focus && document.contains(prev)) prev.focus({ preventScroll: true });
    };
  }, [mounted]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!mounted) return null;
  const showHead = variant !== 'palette' && (title || head);
  return createPortal(
    <div ref={root} className={`ui-modal-root v-${variant} ${closing ? 'closing' : ''}`}>
      <div className="ui-modal-back" onMouseDown={(e) => { if (dismissible && e.target === e.currentTarget) onClose?.(); }} />
      <div className="ui-modal-wrap" onMouseDown={(e) => { if (dismissible && e.target === e.currentTarget) onClose?.(); }}>
        <div ref={panel} className={`ui-modal s-${size} ${className}`} role="dialog" aria-modal="true" aria-label={label || (typeof title === 'string' ? title : undefined)} tabIndex={-1}>
          {variant === 'sheet' && <div className="ui-modal-grip" aria-hidden="true" />}
          {showHead && (
            <header className="ui-modal-head">
              <div className="ui-modal-titles">
                {head || <h3 className="ui-modal-title">{title}</h3>}
                {subtitle && <div className="ui-modal-sub">{subtitle}</div>}
              </div>
              {dismissible && <button type="button" className="ui-modal-x" onClick={onClose} aria-label={t('Close')}><Icon.close /></button>}
            </header>
          )}
          <div className="ui-modal-body">{children}</div>
          {footer && <footer className="ui-modal-foot">{footer}</footer>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------- confirm()
// Promise-based replacement for window.confirm with the same look as every other dialog.
let pending = null;
const subs = new Set();
const emit = () => subs.forEach((f) => f());

/** await confirmDialog('Delete this?', { title, confirmLabel, danger }) → true | false */
export function confirmDialog(message, opts = {}) {
  if (pending) pending.resolve(false);
  return new Promise((resolve) => {
    pending = { message, ...opts, resolve, open: true };
    emit();
  });
}

export function DialogHost() {
  const t = useT();
  const cur = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => pending);
  const answer = (v) => {
    if (!pending) return;
    const p = pending;
    pending = { ...p, open: false };
    emit();
    p.resolve(v);
    setTimeout(() => { if (pending && !pending.open) { pending = null; emit(); } }, EXIT_MS + 20);
  };
  if (!cur) return null;
  const danger = cur.danger ?? /delete|remove|reset|archive|leave|удал|сброс/i.test(cur.message + (cur.confirmLabel || ''));
  return (
    <Modal open={cur.open} onClose={() => answer(false)} size="sm" title={cur.title || t('Are you sure?')} label={cur.title || t('Are you sure?')}
      footer={<>
        <button type="button" {...(danger ? { 'data-autofocus': true } : {})} className="btn btn-ghost" onClick={() => answer(false)}>{cur.cancelLabel || t('Cancel')}</button>
        <button type="button" {...(danger ? {} : { 'data-autofocus': true })} className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => answer(true)}>{cur.confirmLabel || t('Confirm')}</button>
      </>}>
      <p className="ui-modal-text">{cur.message}</p>
    </Modal>
  );
}
