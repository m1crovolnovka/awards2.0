const TOKEN_KEY = 'ga_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export class NetworkError extends Error {
  constructor(message = 'Backend unreachable') {
    super(message);
    this.name = 'NetworkError';
  }
}

/** Empty in dev (Vite proxy). Set VITE_API_URL in production, e.g. https://xxx.onrender.com */
export function apiBase(): string {
  const base = import.meta.env.VITE_API_URL as string | undefined;
  return base ? base.replace(/\/$/, '') : '';
}

function resolveUrl(path: string): string {
  if (path.startsWith('http')) return path;
  return `${apiBase()}${path}`;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  // Only skip JWT on public login endpoints — NOT on /api/auth/me or admin credential change
  const isPublicLogin =
    path === '/api/auth/telegram' ||
    path.startsWith('/api/auth/telegram/') ||
    path === '/api/auth/admin/login';
  const token = isPublicLogin ? null : getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res: Response;
  try {
    res = await fetch(resolveUrl(path), { ...init, headers });
  } catch {
    throw new NetworkError();
  }

  // Don't wipe session when public Telegram login itself returns 401
  if (res.status === 401 && !isPublicLogin) {
    setToken(null);
  }
  if (!res.ok) {
    let message = res.statusText;
    try {
      const data = await res.json();
      message = data.error || message;
    } catch {
      /* ignore */
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return res.json();
  return res.blob() as Promise<T>;
}

/** Fetch protected image as object URL */
export async function fetchImageObjectUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const token = getToken();
  try {
    const res = await fetch(resolveUrl(path), {
      cache: 'no-store',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function downloadBlob(path: string, filename: string) {
  const blob = await api<Blob>(path);
  const url = URL.createObjectURL(blob as Blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function pingBackend(): Promise<boolean> {
  try {
    const res = await fetch(resolveUrl('/api/public/health'), { method: 'GET' });
    return res.ok;
  } catch {
    return false;
  }
}
