// Tiny client for https://memecoinapi.com — zero dependencies, Node 18+.
import { setTimeout as sleep } from 'node:timers/promises';

export const API = (process.env.MEMECOINAPI_URL || 'https://api.memecoinapi.com').replace(/\/$/, '');
export const KEY_URL = 'https://memecoinapi.com/keys';

export class MemecoinApiError extends Error {
  constructor(message, status, code) { super(message); this.name = 'MemecoinApiError'; this.status = status; this.code = code; this.retryAfter = null; }

  toJSON() {
    const { name, message, status, code, retryAfter } = this;
    return { name, message, status, code, retryAfter };
  }
}

// Honour Retry-After (seconds or HTTP-date), else exponential backoff.
function retryDelay(res, attempt, baseDelayMs) {
  const header = res?.headers?.get?.('retry-after');
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
    const at = Date.parse(header);
    if (!Number.isNaN(at)) return Math.max(0, at - Date.now());
  }
  return baseDelayMs * 2 ** attempt;
}

/** Call one memecoinapi.com endpoint and return its `data`. opts: { key, query, body, timeoutMs, signal, baseUrl, auth, retry, baseDelayMs }. */
export async function call(path, { key = process.env.MEMECOINAPI_KEY, query, body, timeoutMs = 30000, signal, baseUrl, auth = true, retry, baseDelayMs = 250 } = {}) {
  if (auth && !key) throw new MemecoinApiError(`No API key. Make one at ${KEY_URL}, then: export MEMECOINAPI_KEY=c2a_...`, 401, 'missing_api_key');
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(query || {})) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  const qs = q.toString();
  const endpoint = (baseUrl || process.env.MEMECOINAPI_URL || API).replace(/\/$/, '');
  const method = body ? 'POST' : 'GET';
  // Retry is opt-in and GET-only: POSTs are never replayed. `retry: true` = 2 retries.
  const retries = method === 'GET' && retry ? (retry === true ? 2 : Math.max(0, Math.floor(retry) || 0)) : 0;
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(endpoint + path + (qs ? '?' + qs : ''), {
        method,
        headers: {
          ...(key ? { authorization: `Bearer ${key}` } : {}),
          accept: 'application/json',
          'user-agent': 'memecoinapi-oss',
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs),
      });
      let json = null;
      try { json = await res.json(); } catch { /* non-JSON */ }
      if (!res.ok) {
        const error = new MemecoinApiError(json?.error?.message || `HTTP ${res.status}`, res.status, json?.error?.code);
        if (attempt < retries && (res.status === 429 || res.status >= 500)) {
          await sleep(retryDelay(res, attempt, baseDelayMs), undefined, { signal });
          continue;
        }
        if (res.status === 429) {
          const value = res.headers?.get?.('retry-after')?.trim();
          if (/^\d+$/.test(value) && Number.isSafeInteger(Number(value))) error.retryAfter = Number(value);
        }
        throw error;
      }
      return json?.data;
    } catch (error) {
      if (error instanceof MemecoinApiError) throw error;
      if (attempt >= retries || signal?.aborted || error?.name === 'AbortError' || error?.name === 'TimeoutError') throw error;
      await sleep(baseDelayMs * 2 ** attempt, undefined, { signal });
    }
  }
}

/** Path segment for a mint/wallet: must look like a base58 Solana address. */
export function addr(s, what = 'address') {
  if (typeof s !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) throw new MemecoinApiError(`That doesn't look like a ${what}: ${s}`, 400, 'bad_address');
  return encodeURIComponent(s);
}
