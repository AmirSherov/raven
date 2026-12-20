// Thin API client: bearer tokens, silent refresh on 401, and readable errors.
const TOKENS_KEY = 'raven-auth-v1';

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const getTokens = () => { try { return JSON.parse(localStorage.getItem(TOKENS_KEY)) || null; } catch { return null; } };
export const setTokens = (t) => { try { localStorage.setItem(TOKENS_KEY, JSON.stringify({ accessToken: t.accessToken, refreshToken: t.refreshToken })); } catch { /* storage unavailable */ } };
export const clearTokens = () => { try { localStorage.removeItem(TOKENS_KEY); } catch { /* ignore */ } };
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
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try { res = await fetch('/api' + path, { method, headers, body: payload, signal }); }
  catch { throw new ApiError(0, 'Network error. Check your connection.'); }
  return res;
}

let refreshing = null;
async function refresh() {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const t = getTokens();
    if (!t?.refreshToken) throw new ApiError(401, 'Not signed in');
    const res = await send('POST', '/auth/refresh', { body: { refreshToken: t.refreshToken } });
    if (!res.ok) {
      const now = getTokens(); // another tab may have rotated the token while we were waiting
      if (now && now.refreshToken !== t.refreshToken) return now;
      if (res.status === 401 || res.status === 403) throw new ApiError(401, 'Session expired');
      throw new ApiError(res.status, 'Could not refresh session');
    }
    const data = await res.json();
    setTokens(data);
    return data;
  })().finally(() => { refreshing = null; });
  return refreshing;
}

export async function request(method, path, opts = {}) {
  const { auth = true, raw = false } = opts;
  let res = await send(method, path, { ...opts, token: auth ? getTokens()?.accessToken : undefined });
  if (res.status === 401 && auth && getTokens()?.refreshToken) {
    try {
      const fresh = await refresh();
      res = await send(method, path, { ...opts, token: fresh.accessToken });
    } catch (e) {
      if (e.status === 401) { clearTokens(); onAuthLost(); }
      throw e;
    }
  }
  if (res.status === 401 && auth) { clearTokens(); onAuthLost(); }
  if (res.status === 423) {
    const { examId } = await res.clone().json();
    if (examId) window.dispatchEvent(new CustomEvent('exam-lock', { detail: examId }));
  }
  if (raw) return res;
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, messageOf(data, res.status));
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
