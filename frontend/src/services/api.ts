const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function getStoredToken(): string | null {
  return localStorage.getItem('wirecharge_token');
}

export function setStoredToken(token: string | null) {
  if (token) localStorage.setItem('wirecharge_token', token);
  else localStorage.removeItem('wirecharge_token');
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    const message = (data && data.error) || `Request failed (${res.status})`;
    const err = new Error(message) as Error & { status?: number; payload?: any };
    err.status = res.status;
    err.payload = data;
    throw err;
  }

  return data as T;
}

export function createTelemetrySocket(onMessage: (evt: { event: string; data: any }) => void): WebSocket {
  const configuredWs = (import.meta.env.VITE_WS_URL || '').replace(/\/+$/, '');
  let wsUrl: string;
  if (configuredWs) {
    wsUrl = `${configuredWs}/ws`;
  } else if (API_BASE.startsWith('https://')) {
    wsUrl = `wss://${API_BASE.slice('https://'.length)}/ws`;
  } else if (API_BASE.startsWith('http://')) {
    wsUrl = `ws://${API_BASE.slice('http://'.length)}/ws`;
  } else {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    wsUrl = `${proto}//${window.location.host}/ws`;
  }
  const ws = new WebSocket(wsUrl);
  ws.onmessage = (event) => {
    try {
      const parsed = JSON.parse(event.data);
      onMessage(parsed);
    } catch {
      // ignore malformed frames
    }
  };
  return ws;
}
