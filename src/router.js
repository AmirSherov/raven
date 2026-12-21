import { useEffect, useState } from 'react';

import { parseRoute } from './routes.mjs';

export const parseHash = () => parseRoute(window.location.hash);

export function useRoute() {
  const [route, setRoute] = useState(parseHash);
  useEffect(() => {
    const on = () => { setRoute(parseHash());
      window.scrollTo({ top: 0, behavior: 'instant' });
      requestAnimationFrame(() => document.querySelector('main.main')?.focus({ preventScroll: true })); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function go(path) { window.location.hash = '/' + path.replace(/^\//, ''); }
