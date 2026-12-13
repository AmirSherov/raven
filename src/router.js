import { useEffect, useState } from 'react';

export function parseHash() {
  const h = window.location.hash.replace(/^#\/?/, '') || 'dashboard';
  const [path, query = ''] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  return { name: parts[0] || 'dashboard', param: parts[1], query: new URLSearchParams(query) };
}

export function useRoute() {
  const [route, setRoute] = useState(parseHash);
  useEffect(() => {
    const on = () => { setRoute(parseHash()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function go(path) { window.location.hash = '/' + path.replace(/^\//, ''); }
