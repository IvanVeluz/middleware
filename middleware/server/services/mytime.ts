import { config } from '../config.js';

export interface MyTimeRequestOptions {
  baseUrl?: string;
  apiKey?: string;
  subdomain?: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  query?: Record<string, string>;
  extraHeaders?: Record<string, string>;
  body?: unknown;
}

export interface UpstreamResponse {
  ok: boolean;
  status: number;
  statusText: string;
  latencyMs: number;
  url: string;
  headers: Record<string, string>;
  data: unknown;
}

export async function requestMyTime(options: MyTimeRequestOptions): Promise<UpstreamResponse> {
  const baseUrl = (options.baseUrl || config.mytime.baseUrl).replace(/\/+$/, '');
  const apiKey = options.apiKey !== undefined ? options.apiKey : config.mytime.apiKey;
  const subdomain = options.subdomain !== undefined ? options.subdomain : config.mytime.subdomain;
  const normalizedPath = options.path.startsWith('/') ? options.path : `/${options.path}`;

  const url = new URL(`${baseUrl}${normalizedPath}`);
  if (options.query) {
    for (const [key, value] of Object.entries(options.query)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, value);
      }
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.extraHeaders || {}),
  };

  if (apiKey) {
    headers['x-api-key'] = apiKey;
  }
  if (subdomain) {
    headers['X-Subdomain'] = subdomain;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const start = performance.now();
  const res = await fetch(url.toString(), {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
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
    url: url.toString(),
    headers: responseHeaders,
    data: parsed,
  };
}
