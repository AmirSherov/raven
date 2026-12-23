// Thin API client: bearer tokens, silent refresh on 401, and readable errors.
const TOKENS_KEY = 'raven-auth-v1';

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// The browser keeps the refresh token in an HttpOnly cookie. Only a sign-in
// marker crosses tabs. Older clients are migrated on the first refresh.
let memory = null;
export function getTokens() {
  try {
    const saved = JSON.parse(localStorage.getItem(TOKENS_KEY));
    if (!saved) return memory;
    if (saved.refreshToken) return { ...saved, accessToken: undefined };
    return memory?.userId === saved.userId ? memory : saved;
  } catch { return memory; }
}
export function setTokens(t) {
  memory = { accessToken: t.accessToken, userId: t.user.id, cookie: true };
  try { localStorage.setItem(TOKENS_KEY, JSON.stringify({ userId: t.user.id, cookie: true })); } catch { /* memory only */ }
}
export function clearTokens() {
  memory = null;
  try { localStorage.removeItem(TOKENS_KEY); } catch { /* memory only */ }
}
export const TOKENS_STORAGE_KEY = TOKENS_KEY;

let onAuthLost = () => {};
export const setAuthLostHandler = (fn) => { onAuthLost = fn; };

function messageOf(body, status) {
  const d = body?.detail ?? body?.error;
  if (typeof d === 'string') return d;
  if (Array.isArray(d) && d.length) {
    const first = d[0];
    const field = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : '';
    if (field === 'email') return 'Enter a valid email address.';
    return `${field ? field + ': ' : ''}${String(first.msg || 'Invalid value').replace(/^Value error, /, '')}`;
  }
  return `Request failed (${status})`;
}

async function send(method, path, { body, form, token, signal } = {}) {
  const headers = {};
  if (path === '/me/state' || path.startsWith('/plan') || path.startsWith('/tutor')) headers['X-Timezone'] = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  if (path.startsWith('/auth/')) {
    headers['X-Raven-Session'] = 'cookie';
    if (location.protocol === 'https:') headers['X-Raven-Https'] = '1';
  }
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  if (!signal && (method === 'GET' || path.startsWith('/auth/')) && AbortSignal.timeout) signal = AbortSignal.timeout(30000);
  let res;
  try { res = await fetch('/api' + path, { method, headers, body: payload, signal }); }
  catch { throw new ApiError(0, 'Network error. Check your connection.'); }
  return res;
}

let refreshing = null;
async function refresh(previous) {
  if (refreshing) return refreshing;
  const rotate = async () => {
    const t = getTokens();
    if (!t?.cookie && !t?.refreshToken) throw new ApiError(401, 'Not signed in');
    if (t.accessToken && t.accessToken !== previous?.accessToken) return t;
    const res = await send('POST', '/auth/refresh', { body: { refreshToken: t.refreshToken } });
    if (!res.ok) {
      const now = getTokens(); // another tab may have rotated the token while we were waiting
      if (now && now.refreshToken !== t.refreshToken) return now;
      if (res.status === 401 || res.status === 403) throw new ApiError(401, 'Session expired');
      throw new ApiError(res.status, 'Could not refresh session');
    }
    const data = await res.json();
    if (!getTokens() || getTokens()?.userId !== t.userId || (t.userId && data.user.id !== t.userId)) throw new ApiError(409, 'Session changed');
    setTokens(data);
    return data;
  };
  refreshing = (navigator.locks ? navigator.locks.request('raven-refresh', rotate) : rotate()).finally(() => { refreshing = null; });
  return refreshing;
}

export async function request(method, path, opts = {}) {
  const { auth = true, raw = false } = opts;
  let previous = auth && getTokens();
  if (previous && !previous.accessToken) {
    try {
      await refresh(previous);
      const next = getTokens();
      if (!next || (previous.userId && previous.userId !== next.userId)) throw new ApiError(409, 'Session changed');
      previous = next;
    }
    catch (e) {
      if (e.status === 401) { clearTokens(); onAuthLost(); }
      throw e;
    }
  }
  const changed = () => auth && getTokens()?.userId !== previous?.userId;
  let res = await send(method, path, { ...opts, token: previous?.accessToken });
  if (changed()) throw new ApiError(409, 'Session changed');
  if (res.status === 401 && auth && previous) {
    try {
      const fresh = await refresh(previous);
      if (changed()) throw new ApiError(409, 'Session changed');
      res = await send(method, path, { ...opts, token: fresh.accessToken });
    } catch (e) {
      if (!changed() && e.status === 401) { clearTokens(); onAuthLost(); }
      throw e;
    }
  }
  if (changed()) throw new ApiError(409, 'Session changed');
  if (res.status === 401 && auth) { clearTokens(); onAuthLost(); }
  if (res.status === 423) {
    const { examId } = await res.clone().json();
    if (examId) window.dispatchEvent(new CustomEvent('exam-lock', { detail: examId }));
  }
  if (raw) return res;
  if (res.status === 204) return null;
  const data = await res.json().catch(() => {
    if (res.ok) throw new ApiError(502, 'Invalid server response');
    return null;
  });
  if (!res.ok) throw new ApiError(res.status, messageOf(data, res.status));
  if (changed()) throw new ApiError(409, 'Session changed');

  return data;
}

export const api = {
  get: (p, o) => request('GET', p, o),
  post: (p, body, o) => request('POST', p, { body, ...o }),
  put: (p, body, o) => request('PUT', p, { body, ...o }),
  patch: (p, body, o) => request('PATCH', p, { body, ...o }),
  del: (p, o) => request('DELETE', p, o),
  upload: (p, form) => request('POST', p, { form }),
};
