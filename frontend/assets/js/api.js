// API client. All calls go through the gateway at /api/*. Adds the JWT bearer
// token, parses the { data, meta } / { error } envelope, and centralises 401
// handling (auto-logout).
const TOKEN_KEY = 'erp_token';
const USER_KEY = 'erp_user';

function getConfiguredApiBase() {
  const fromWindow = (window.__ERP_API_BASE__ || '').trim();
  const fromQuery = new URLSearchParams(window.location.search).get('apiBase') || '';
  const raw = (fromQuery || fromWindow || '').trim();
  if (!raw) return '/api';
  const normalized = raw.replace(/\/+$/, '');
  if (!normalized) return '/api';
  if (/^https?:\/\//i.test(normalized)) {
    return normalized.endsWith('/api') ? normalized : `${normalized}/api`;
  }
  return normalized.endsWith('/api') ? normalized : `${normalized}/api`;
}

function buildApiUrl(path) {
  const base = getConfiguredApiBase();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (/^https?:\/\//i.test(base)) return `${base}${normalizedPath}`;
  return `${base}${normalizedPath}`;
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(t) {
  if (t) localStorage.setItem(TOKEN_KEY, t);
  else localStorage.removeItem(TOKEN_KEY);
}
export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
}
export function setStoredUser(u) {
  if (u) localStorage.setItem(USER_KEY, JSON.stringify(u));
  else localStorage.removeItem(USER_KEY);
}

async function request(method, path, body, isForm) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (isForm) {
    payload = body; // FormData -> browser sets multipart headers
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const res = await fetch(buildApiUrl(path), { method, headers, body: payload });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    if (res.status === 401 && token) {
      setToken(null);
      setStoredUser(null);
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }
    const err = new Error((data && data.error) || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  del: (path) => request('DELETE', path),
  upload: (file, fields = {}) => {
    const fd = new FormData();
    fd.append('file', file);
    for (const [k, v] of Object.entries(fields)) {
      if (v !== undefined && v !== null && v !== '') fd.append(k, v);
    }
    return request('POST', '/documents/upload', fd, true);
  },
  importExcel: (resource, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request('POST', `/import/${resource}`, fd, true);
  },
  // Authenticated file download (reports/exports) -> triggers a browser save.
  download: async (path, filename) => {
    const headers = {};
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(buildApiUrl(path), { headers });
    if (!res.ok) throw new Error(`Download failed (${res.status})`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'download';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

// Build a query string from an object, skipping empty values.
export function qstr(params = {}) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') q.append(k, v);
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}
