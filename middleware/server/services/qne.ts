import { config } from '../config.js';
import type { UpstreamResponse } from './mytime.js';

export interface QneRequestOptions {
  baseUrl?: string;
  bearerToken?: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  query?: Record<string, string>;
  body?: unknown;
}

export interface QneSessionInfo {
  baseUrl: string;
  hasApiKey: boolean;
  authenticated: boolean;
  company: string | null;
  tenantCode: string | null;
  expiresAt: number | null;
  error?: string;
}

interface CachedQneSession {
  token: string;
  company: string | null;
  tenantCode: string | null;
  expiresAt: number;
  baseUrl: string;
  apiKey: string;
}

const REFRESH_BUFFER_MS = 60_000;
let cachedSession: CachedQneSession | null = null;
let inFlightAuth: Promise<CachedQneSession> | null = null;

function normalizeBearer(raw?: string): string {
  const token = (raw || '').trim();
  if (!token) return '';
  return /^bearer\s+/i.test(token) ? token : `Bearer ${token}`;
}

function decodeJwtExpMs(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      exp?: number;
    };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

async function fetchJson(
  url: string,
  init: RequestInit
): Promise<UpstreamResponse> {
  const start = performance.now();
  const res = await fetch(url, init);
  const latencyMs = Math.round(performance.now() - start);

  const rawText = await res.text();
  let parsed: unknown = rawText;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = rawText;
    }
  }

  const responseHeaders: Record<string, string> = {};
  res.headers.forEach((value, key) => {
    responseHeaders[key] = value;
  });

  return {
    ok: res.ok,
    status: res.status,
    statusText: res.statusText,
    latencyMs,
    url,
    headers: responseHeaders,
    data: parsed,
  };
}

export async function pingQne(baseUrl?: string): Promise<UpstreamResponse> {
  const base = (baseUrl || config.qne.baseUrl).replace(/\/+$/, '');
  return fetchJson(`${base}/api/Auth/ApiVer`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
}

/**
 * QNE Integrator Auth (My Apps API key GUID -> JWT Bearer token):
 * GET /api/auth/connect?api-key={GUID}
 */
export async function connectQneWithApiKey(
  apiKey?: string,
  baseUrl?: string
): Promise<UpstreamResponse> {
  const base = (baseUrl || config.qne.baseUrl).replace(/\/+$/, '');
  const key = (apiKey || config.qne.apiKey).trim();
  const url = new URL(`${base}/api/auth/connect`);
  url.searchParams.set('api-key', key);

  return fetchJson(url.toString(), {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
}

function isSessionValid(session: CachedQneSession | null, base: string, key: string): boolean {
  if (!session) return false;
  if (session.baseUrl !== base || session.apiKey !== key) return false;
  return Date.now() < session.expiresAt - REFRESH_BUFFER_MS;
}

/**
 * Automatically logs in using QNE_API_KEY and caches the Bearer token in memory.
 */
export async function ensureQneSession(
  forceRefresh = false,
  baseUrl?: string
): Promise<CachedQneSession> {
  const base = (baseUrl || config.qne.baseUrl).replace(/\/+$/, '');
  const key = config.qne.apiKey.trim();

  if (!key) {
    throw new Error('QNE_API_KEY is not configured in .env');
  }

  if (!forceRefresh && isSessionValid(cachedSession, base, key)) {
    return cachedSession!;
  }

  if (inFlightAuth) {
    return inFlightAuth;
  }

  inFlightAuth = (async () => {
    const res = await connectQneWithApiKey(key, base);
    if (!res.ok || !res.data || typeof res.data !== 'object') {
      throw new Error(`QNE auto-auth failed (HTTP ${res.status})`);
    }

    const envelope = res.data as {
      code?: string;
      message?: string;
      data?: {
        token?: string;
        company?: string;
        tenantCode?: string;
        expired?: number;
      };
      token?: string;
    };

    const inner = envelope.data;
    const token = inner?.token || envelope.token;
    if (!token) {
      throw new Error(envelope.message || 'QNE /api/auth/connect response did not include a token');
    }

    const expiresAt =
      (typeof inner?.expired === 'number' && inner.expired > Date.now() ? inner.expired : null) ??
      decodeJwtExpMs(token) ??
      Date.now() + 60 * 60 * 1000;

    const session: CachedQneSession = {
      token,
      company: inner?.company ?? null,
      tenantCode: inner?.tenantCode ?? null,
      expiresAt,
      baseUrl: base,
      apiKey: key,
    };

    cachedSession = session;
    return session;
  })();

  try {
    return await inFlightAuth;
  } finally {
    inFlightAuth = null;
  }
}

export function getQneSessionStatus(): QneSessionInfo {
  const base = config.qne.baseUrl;
  const key = config.qne.apiKey.trim();
  const valid = isSessionValid(cachedSession, base, key);
  return {
    baseUrl: base,
    hasApiKey: Boolean(key),
    authenticated: valid || Boolean(config.qne.bearerToken.trim()),
    company: valid ? cachedSession!.company : null,
    tenantCode: valid ? cachedSession!.tenantCode : null,
    expiresAt: valid ? cachedSession!.expiresAt : null,
  };
}

/**
 * QNE User Login Auth (email/username + password -> JWT Bearer token):
 * POST /api/Auth/Token
 */
export async function loginQne(
  payload: Record<string, unknown>,
  baseUrl?: string
): Promise<UpstreamResponse> {
  const base = (baseUrl || config.qne.baseUrl).replace(/\/+$/, '');
  return fetchJson(`${base}/api/Auth/Token`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}

export async function requestQne(options: QneRequestOptions): Promise<UpstreamResponse> {
  const base = (options.baseUrl || config.qne.baseUrl).replace(/\/+$/, '');
  const normalizedPath = options.path.startsWith('/') ? options.path : `/${options.path}`;
  const url = new URL(`${base}${normalizedPath}`);

  if (options.query) {
    for (const [key, value] of Object.entries(options.query)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, value);
      }
    }
  }

  const explicitBearer = normalizeBearer(options.bearerToken || config.qne.bearerToken);
  let usedAutoSession = false;

  const buildHeaders = async (forceRefresh = false): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (explicitBearer) {
      headers.Authorization = explicitBearer;
    } else if (config.qne.apiKey.trim()) {
      const session = await ensureQneSession(forceRefresh, base);
      headers.Authorization = `Bearer ${session.token}`;
      usedAutoSession = true;
    }

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    return headers;
  };

  const init = async (forceRefresh = false): Promise<RequestInit> => ({
    method: options.method || 'GET',
    headers: await buildHeaders(forceRefresh),
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  let response = await fetchJson(url.toString(), await init(false));

  // If the cached Bearer token was invalidated early, refresh once and retry
  if (response.status === 401 && usedAutoSession) {
    cachedSession = null;
    response = await fetchJson(url.toString(), await init(true));
  }

  return response;
}
