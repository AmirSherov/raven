import { useEffect, useState, useRef } from 'react';
import { api, getTokens } from '../../api';
import { setQuestions } from '../../data/bank';
import { channel } from './ExamGate';

export function useDevtoolsDetector(enabled, signals, report) {
  const [suspect, set] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let count = 0,
      last = 0,
      consoleRead = false,
      previous = '',
      base;
    // WebKit eagerly serializes a logged DOM node even with no inspector.
    // In that engine the console probe is only corroborating evidence.
    const eagerConsole = /AppleWebKit/.test(navigator.userAgent) && !/Chrom(e|ium)/.test(navigator.userAgent);
    const measure = () => [outerWidth - innerWidth, outerHeight - innerHeight];
    const check = () => {
      const values = measure(),
        scale = devicePixelRatio;
      if (!base || base.scale !== scale) base = { scale, x: Math.min(values[0], 30), y: Math.min(values[1], 135) };
      const hits = [];
      if (values[0] - base.x > 160 || values[1] - base.y > 200) hits.push('size');
      // Never inspect page contents. A paused debugger delays this function.
      const start = performance.now();
      debugger;
      if (performance.now() - start > 100) hits.push('debugger');
      const probe = document.createElement('span');
      Object.defineProperty(probe, 'id', {
        get() {
          consoleRead = true;
          return '';
        },
      });
      console.debug(probe);
      if (consoleRead && (!eagerConsole || hits.length)) hits.push('console');
      consoleRead = false;
      signals.current = hits;
      set(hits.length > 0);
      if (!hits.length) {
        count = 0;
        previous = '';
        return;
      }
      if (Date.now() - last > 900) {
        count++;
        last = Date.now();
      }
      const kind = hits.includes('debugger') || hits.length > 1 || count >= 2 ? 'devtools' : 'devtools_suspected';
      if (previous !== kind) {
        report(kind, hits.join(' + '));
        previous = kind;
      }
    };
    check();
    const timer = setInterval(check, 1000);
    window.addEventListener('resize', check);
    return () => {
      clearInterval(timer);
      window.removeEventListener('resize', check);
    };
  }, [enabled]);
  return suspect;
}

export function useNavigationLock(id, uid, locked, report) {
  useEffect(() => {
    if (!locked) return;
    window.examOwner = id;
    setQuestions([]);
    channel?.postMessage({ uid, id });
    const route = '#/exam/' + id;
    history.pushState(null, '', route);
    const back = (e) => {
      if (e.type === 'hashchange' && location.hash === route) return;
      e.stopImmediatePropagation();
      history.replaceState(null, '', route);
      history.pushState(null, '', route);
      report('nav_attempt');
    };
    const unload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', unload);
    window.addEventListener('hashchange', back, true);
    window.addEventListener('popstate', back, true);
    return () => {
      window.examOwner = null;
      window.removeEventListener('beforeunload', unload);
      window.removeEventListener('hashchange', back, true);
      window.removeEventListener('popstate', back, true);
    };
  }, [locked, id]);
}

export function useExamGuard(room, locked) {
  const { data, path, signals, socket, refresh } = room;
  const [pending, wait] = useState(false);
  const [away, setAway] = useState(false);
  const latest = useRef();
  latest.current = { data, locked };
  const report = (kind, detail = '') => {
    const { data, locked } = latest.current;
    if (!locked && !['devtools', 'devtools_suspected'].includes(kind)) return;
    const nonce = Date.now() + '-' + Math.random();
    const body = { type: 'violation', kind, detail, nonce };
    const severe = [
      'blur',
      'hidden',
      'pagehide',
      'fullscreen',
      'devtools',
      'devtools_attempt',
      'second_tab',
      'nav_attempt',
    ].includes(kind);
    if (severe && data.status === 'running') wait(true);
    if (socket.current?.readyState === 1) socket.current.send(JSON.stringify(body));
    if (severe)
      navigator.sendBeacon?.('/api' + path + '/events', JSON.stringify({ ...body, token: getTokens()?.accessToken }));
    api
      .post(path + '/events', body)
      .then(refresh)
      .catch(() => {})
      .finally(() => {
        if (severe) wait(false);
      });
  };
  useNavigationLock(data.id, data.me.userId, locked, report);
  const suspect = useDevtoolsDetector(
    ['joined', 'invited', 'ready', 'in_progress'].includes(data.me.status),
    signals,
    report,
  );
  useEffect(() => {
    if (!locked) return;
    const abort = new AbortController();
    const on = (el, type, fn) => el.addEventListener(type, fn, { capture: true, signal: abort.signal });
    let blur,
      resize,
      lost = false;
    const check = () => {
      const gone = document.hidden || (!document.hasFocus() && document.activeElement?.tagName !== 'IFRAME');
      if (gone && !lost) report(document.hidden ? 'hidden' : 'blur');
      lost = gone;
      setAway(gone);
    };
    on(window, 'blur', () => {
      clearTimeout(blur);
      blur = setTimeout(check, 350);
    });
    on(window, 'focus', check);
    on(document, 'visibilitychange', check);
    on(window, 'pagehide', () => report('pagehide'));
    on(document, 'fullscreenchange', () => {
      if (data.rules.fullscreen && !document.fullscreenElement) report('fullscreen');
    });
    on(window, 'resize', () => {
      clearTimeout(resize);
      resize = setTimeout(() => {
        if (innerWidth < screen.availWidth * 0.68) report('resize');
      }, 500);
    });
    if (data.rules.blockCopy)
      for (const type of ['copy', 'cut', 'paste', 'contextmenu', 'dragstart', 'selectstart']) {
        on(document, type, (e) => {
          if (type === 'selectstart' && e.target.closest?.('input,textarea')) return;
          e.preventDefault();
          if (type !== 'selectstart') report(type);
        });
      }
    on(window, 'keydown', (e) => {
      const k = (e.code.startsWith('Key') ? e.code.slice(3) : e.key).toLowerCase(),
        mod = e.ctrlKey || e.metaKey;
      const dev = k === 'f12' || (mod && (k === 'u' || ((e.shiftKey || e.altKey) && ['i', 'j', 'c', 'k'].includes(k))));
      if (dev || k === 'printscreen' || (mod && ['s', 'p'].includes(k))) {
        e.preventDefault();
        if (!e.repeat) report(dev ? 'devtools_attempt' : 'shortcut', k);
      }
    });
    return () => {
      abort.abort();
      clearTimeout(blur);
      clearTimeout(resize);
    };
  }, [locked]);
  return { pending, suspect, away };
}
