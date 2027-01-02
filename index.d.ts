/** TypeScript declarations for memecoin-api. */

export interface CallOptions {
  /** API key; defaults to process.env.MEMECOINAPI_KEY. */
  key?: string;
  /** Per-request timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  signal?: AbortSignal;
  baseUrl?: string;
  /** Retry GET requests on HTTP 429/5xx and network errors. `true` = 2 retries. */
  retry?: boolean | number;
  /** Base delay for retry/reconnect backoff in milliseconds (default 250). */
  baseDelayMs?: number;
  /** Endpoint-specific query/body parameters. */
  [param: string]: unknown;
}

/** Every endpoint resolves with the API response `data` payload. */
export type Endpoint = (...args: any[]) => Promise<any>;

export const memecoin: Record<string, Endpoint>;
export const crypto: Record<string, Endpoint>;
export const API: string;
export const KEY_URL: string;

export function call(
  path: string,
  options?: CallOptions & {
    query?: Record<string, unknown>;
    body?: unknown;
    auth?: boolean;
  },
): Promise<any>;

export class MemecoinApiError extends Error {
  status: number | undefined;
  code: string | undefined;
  retryAfter: number | null;
  toJSON(): Pick<MemecoinApiError, 'name' | 'message' | 'status' | 'code' | 'retryAfter'>;
  constructor(message: string, status?: number, code?: string);
}

/** Defaults applied to every call made through a client; per-call values win. */
export interface ClientOptions {
  key?: string;
  baseUrl?: string;
  timeoutMs?: number;
}

/** A client whose endpoint, stream, and call methods share configured defaults. */
export interface Client {
  memecoin: typeof memecoin;
  crypto: typeof crypto;
  stream: typeof stream;
  call: typeof call;
}

export function createClient(defaults?: ClientOptions): Client;

export interface StreamOptions {
  /** Stream channel to subscribe to (default 'launches'). */
  channel?: string;
  /** Optional mint address to filter the subscription. */
  mint?: string;
  onEvent?: (event: any) => void;
  onError?: (event: Event) => void;
  onClose?: (event: CloseEvent) => void;
  /** Reconnect (and resubscribe) after an unexpected close. */
  reconnect?: boolean;
  /** Maximum reconnect attempts (default 5). */
  maxReconnects?: number;
  /** Base delay for reconnect backoff in milliseconds (default 250). */
  baseDelayMs?: number;
  /** API key; defaults to process.env.MEMECOINAPI_KEY. */
  key?: string;
  /** API base URL; defaults to MEMECOINAPI_URL or the package API URL. */
  baseUrl?: string;
  /** Abort to close the stream and cancel pending reconnects. */
  signal?: AbortSignal;
  WebSocketImpl?: typeof WebSocket;
}

export interface StreamHandle {
  /** Stop reconnecting and close the socket. */
  close: () => void;
  /** The current underlying socket, if connected. */
  readonly socket: WebSocket | null;
}

export function stream(options?: StreamOptions): StreamHandle;

declare const _default: {
  memecoin: typeof memecoin;
  crypto: typeof crypto;
  stream: typeof stream;
  call: typeof call;
  createClient: typeof createClient;
};
export default _default;
