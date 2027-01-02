import test from 'node:test';
import assert from 'node:assert/strict';
import { memecoin, crypto, API, createClient } from '../index.js';

let calls = [];
test('client timeout defaults and per-call overrides', async () => {
  const originalTimeout = AbortSignal.timeout;
  const observed = [];
  AbortSignal.timeout = (ms) => {
    observed.push(ms);
    return originalTimeout.call(AbortSignal, ms);
  };
  try {
    const client = createClient({ timeoutMs: 5000 });
    await client.memecoin.launches();
    await client.memecoin.launches({ timeoutMs: 1000 });
    await client.crypto.price('example');
    assert.deepEqual(observed, [5000, 1000, 5000]);
  } finally {
    AbortSignal.timeout = originalTimeout;
  }
});

test('client key and base URL defaults apply to endpoints and per-call values win', async () => {
  calls = [];
  const client = createClient({ key: 'c2a_default', baseUrl: 'https://client.test/', timeoutMs: 5000 });
  await client.memecoin.launches();
  await client.call('/v1/memecoin/launches');
  await client.memecoin.launches({ key: 'c2a_override', baseUrl: 'https://override.test/', timeoutMs: 1000 });
  await client.memecoin.launches({ key: undefined, baseUrl: undefined, timeoutMs: undefined });

  assert.equal(calls[0].url, 'https://client.test/v1/memecoin/launches');
  assert.equal(calls[0].init.headers.authorization, 'Bearer c2a_default');
  assert.equal(calls[1].url, 'https://client.test/v1/memecoin/launches');
  assert.equal(calls[1].init.headers.authorization, 'Bearer c2a_default');
  assert.equal(calls[2].url, 'https://override.test/v1/memecoin/launches');
  assert.equal(calls[2].init.headers.authorization, 'Bearer c2a_override');
  assert.equal(calls[3].url, 'https://client.test/v1/memecoin/launches');
  assert.equal(calls[3].init.headers.authorization, 'Bearer c2a_default');
});

test('client binds stream key and base URL defaults with per-call overrides', () => {
  const urls = [];
  class FakeSocket {
    constructor(url) { this.url = url; urls.push(url); }
    send() {}
    close() {}
  }

  const client = createClient({ key: 'c2a_stream_default', baseUrl: 'https://stream.test/' });
  client.stream({ WebSocketImpl: FakeSocket }).close();
  client.stream({ key: 'c2a_stream_override', baseUrl: 'https://override.test/', WebSocketImpl: FakeSocket }).close();

  assert.equal(urls[0], 'wss://stream.test/v1/memecoin/stream?key=c2a_stream_default');
  assert.equal(urls[1], 'wss://override.test/v1/memecoin/stream?key=c2a_stream_override');
});

globalThis.fetch = async (url, init = {}) => { calls.push({ url: String(url), init }); return new Response(JSON.stringify({ data: { ok: true } }), { status: 200 }); };
process.env.MEMECOINAPI_KEY = 'c2a_test';

test('every catalog endpoint has a function', () => {
  assert.equal(Object.keys(memecoin).length + Object.keys(crypto).length, 88);
  for (const f of [...Object.values(memecoin), ...Object.values(crypto)]) assert.equal(typeof f, 'function');
});

test('path, query and auth', async () => {
  calls = [];
  assert.deepEqual(await memecoin.firstBuyers('8o9YbJHdhhpJgyPoWDRZBqvJkKCiKZYuVkW6Qpccpump', { limit: 5 }), { ok: true });
  assert.equal(calls[0].url, API + '/v1/memecoin/token/8o9YbJHdhhpJgyPoWDRZBqvJkKCiKZYuVkW6Qpccpump/first-buyers?limit=5');
  assert.equal(calls[0].init.headers.authorization, 'Bearer c2a_test');
});

test('POST body', async () => {
  calls = [];
  await memecoin.prices({ mints: ['8o9YbJHdhhpJgyPoWDRZBqvJkKCiKZYuVkW6Qpccpump'] });
  assert.equal(calls[0].init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].init.body), { mints: ['8o9YbJHdhhpJgyPoWDRZBqvJkKCiKZYuVkW6Qpccpump'] });
});

test('missing path value fails before any request', async () => {
  calls = [];
  assert.throws(() => memecoin.safety(), /Missing mint/);
  assert.equal(calls.length, 0);
});

test('missing key fails before any request', async () => {
  delete process.env.MEMECOINAPI_KEY; calls = [];
  await assert.rejects(memecoin.trending(), (e) => e.code === 'missing_api_key');
  assert.equal(calls.length, 0);
  process.env.MEMECOINAPI_KEY = 'c2a_test';
});

test('public crypto endpoints work without a key', async () => {
  delete process.env.MEMECOINAPI_KEY; calls = [];
  try {
    await crypto.status();
    await crypto.feed();
    assert.equal(calls.length, 2);
    for (const request of calls) assert.equal(request.init.headers.authorization, undefined);
    await assert.rejects(memecoin.trending(), (error) => error.code === 'missing_api_key');
  } finally {
    process.env.MEMECOINAPI_KEY = 'c2a_test';
  }
});

test('endpoint options forward caller abort and timeout', async () => {
  const original = globalThis.fetch;
  const keepAlive = setTimeout(() => {}, 5000);
  const controller = new AbortController();
  globalThis.fetch = (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  try {
    const request = memecoin.launches({ signal: controller.signal });
    controller.abort();
    await assert.rejects(request, (error) => error.name === 'AbortError');
    await assert.rejects(memecoin.launches({ timeoutMs: 25 }), (error) => error.name === 'TimeoutError');
  } finally {
    clearTimeout(keepAlive);
    globalThis.fetch = original;
  }
});

test('base URL can be overridden per call or through the current environment', async () => {
  calls = [];
  await memecoin.launches({ baseUrl: 'https://example.test/', key: 'test' });
  assert.equal(calls[0].url, 'https://example.test/v1/memecoin/launches');
  process.env.MEMECOINAPI_URL = 'https://environment.test/';
  try {
    await memecoin.launches({ key: 'test' });
    assert.equal(calls[1].url, 'https://environment.test/v1/memecoin/launches');
  } finally {
    delete process.env.MEMECOINAPI_URL;
  }
});
import { call, stream, MemecoinApiError } from '../index.js';

const mockFetch = globalThis.fetch;
const jsonRes = (status, body) => ({ ok: status < 300, status, headers: { get: () => null }, json: async () => body });

test('GET retry with backoff on 5xx', async () => {
  let n = 0;
  globalThis.fetch = async () => (++n < 3 ? jsonRes(500, { error: { message: 'boom' } }) : jsonRes(200, { data: { ok: true } }));
  try {
    assert.deepEqual(await call('/v1/memecoin/new', { retry: 2, baseDelayMs: 1 }), { ok: true });
    assert.equal(n, 3);
  } finally { globalThis.fetch = mockFetch; }
});

for (const failure of ['429', 'network']) {
  test(`abort during ${failure} backoff cancels the GET without another fetch`, async () => {
    const controller = new AbortController();
    let attempts = 0;
    globalThis.fetch = async (_, { signal }) => {
      attempts++;
      signal.throwIfAborted();
      if (failure === 'network') throw new TypeError('offline');
      return new Response('{}', { status: 429, headers: { 'Retry-After': '1' } });
    };
    try {
      const pending = call('/v1/memecoin/new', { retry: 1, baseDelayMs: 1000, signal: controller.signal });
      // Let the mocked fetch settle and enter backoff before cancelling.
      await new Promise((resolve) => setImmediate(resolve));
      controller.abort();
      await assert.rejects(Promise.race([
        pending,
        new Promise((resolve) => setImmediate(resolve)),
      ]), { name: 'AbortError' });
      assert.equal(attempts, 1);
    } finally { globalThis.fetch = mockFetch; }
  });
}

test('no retry on 4xx or POST', async () => {
  let n = 0;
  globalThis.fetch = async () => { n += 1; return jsonRes(404, { error: { message: 'nope', code: 'not_found' } }); };
  try {
    await assert.rejects(call('/v1/memecoin/new', { retry: 2, baseDelayMs: 1 }), (e) => e.status === 404);
    assert.equal(n, 1);
  } finally { globalThis.fetch = mockFetch; }
  n = 0;
  globalThis.fetch = async () => { n += 1; return jsonRes(500, { error: { message: 'boom' } }); };
  try {
    await assert.rejects(call('/v1/memecoin/new', { body: {}, retry: 2, baseDelayMs: 1 }), (e) => e.status === 500);
    assert.equal(n, 1);
  } finally { globalThis.fetch = mockFetch; }
});

test('stream onError/onClose and reconnect resubscribes', async () => {
  const instances = [];
  class FakeSocket {
    constructor(url) { this.url = url; this.sent = []; instances.push(this); }
    send(data) { this.sent.push(JSON.parse(data)); }
    close() { this.onclose?.({}); }
  }
  let errors = 0;
  let closes = 0;
  const handle = stream({
    key: 'c2a_test', reconnect: true, maxReconnects: 2, baseDelayMs: 1,
    WebSocketImpl: FakeSocket, onError: () => { errors += 1; }, onClose: () => { closes += 1; },
  });
  instances[0].onopen();
  assert.deepEqual(instances[0].sent, [{ subscribe: 'launches' }]);
  instances[0].onerror({});
  instances[0].onclose({});
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.equal(errors, 1);
  assert.equal(closes, 1);
  assert.equal(instances.length, 2);
  instances[1].onopen();
  assert.deepEqual(instances[1].sent, [{ subscribe: 'launches' }]);
  handle.close();
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.equal(instances.length, 2);
});

test('stream requires an API key and ignores subscribed/malformed frames', () => {
  class FakeSocket {
    constructor(url) { this.url = url; }
    send() {}
    close() {}
  }
  assert.throws(
    () => stream({ key: '', WebSocketImpl: FakeSocket }),
    (e) => e.status === 401 && e.code === 'missing_api_key',
  );
  const events = [];
  const handle = stream({ key: 'c2a_test', WebSocketImpl: FakeSocket, onEvent: (e) => events.push(e) });
  handle.socket.onmessage({ data: JSON.stringify({ type: 'subscribed', channel: 'launches' }) });
  handle.socket.onmessage({ data: 'not json' });
  handle.socket.onmessage({ data: JSON.stringify({ type: 'launch', mint: 'abc' }) });
  assert.deepEqual(events, [{ type: 'launch', mint: 'abc' }]);
  handle.close();
});

test('null trailing options resolve cleanly without throwing', async () => {
  calls = [];
  assert.deepEqual(await memecoin.launches(null), { ok: true });
  assert.deepEqual(await memecoin.firstBuyers('8o9YbJHdhhpJgyPoWDRZBqvJkKCiKZYuVkW6Qpccpump', null), { ok: true });
  assert.equal(calls.length, 2);
});

test('429 errors expose Retry-After seconds and serialize to JSON', async () => {
  const original = globalThis.fetch;
  try {
    for (const [header, expected] of [['5', 5], ['0', 0], [null, null], ['-1', null], ['invalid', null]]) {
      globalThis.fetch = async () => new Response(JSON.stringify({
        error: { message: 'Slow down', code: 'rate_limit' },
      }), { status: 429, headers: header === null ? {} : { 'Retry-After': header } });
      await assert.rejects(call('/v1/memecoin/new', { key: 'test' }), (err) => {
        assert.ok(err instanceof MemecoinApiError);
        assert.equal(err.status, 429);
        assert.equal(err.retryAfter, expected);
        assert.deepEqual(JSON.parse(JSON.stringify(err)), {
          name: 'MemecoinApiError', message: 'Slow down', status: 429, code: 'rate_limit', retryAfter: expected,
        });
        return true;
      });
    }
  } finally { globalThis.fetch = original; }
});

test('stream validates channel and optional mint before opening WebSocket', () => {
  let constructed = 0;
  class TrackingSocket {
    constructor(url) { constructed += 1; this.url = url; this.sent = []; }
    send(payload) { this.sent.push(JSON.parse(payload)); }
    close() {}
  }

  for (const badChannel of ['', '   ', null, 123]) {
    assert.throws(
      () => stream({ key: 'c2a_test', channel: badChannel, WebSocketImpl: TrackingSocket }),
      (e) => e instanceof MemecoinApiError && e.status === 400 && e.code === 'bad_channel',
    );
  }
  for (const badMint of ['not-a-mint', '   ', 123, 'too-short']) {
    assert.throws(
      () => stream({ key: 'c2a_test', channel: 'trades', mint: badMint, WebSocketImpl: TrackingSocket }),
      (e) => e instanceof MemecoinApiError && e.status === 400 && e.code === 'bad_address',
    );
  }
  assert.equal(constructed, 0);

  const validMint = '8o9YbJHdhhpJgyPoWDRZBqvJkKCiKZYuVkW6Qpccpump';
  const h1 = stream({ key: 'c2a_test', channel: 'trades', mint: validMint, WebSocketImpl: TrackingSocket });
  h1.socket.onopen();
  assert.deepEqual(h1.socket.sent, [{ subscribe: 'trades', mint: validMint }]);
  h1.close();

  const h2 = stream({ key: 'c2a_test', channel: 'launches', mint: '', WebSocketImpl: TrackingSocket });
  h2.socket.onopen();
  assert.deepEqual(h2.socket.sent, [{ subscribe: 'launches' }]);
  h2.close();

  assert.equal(constructed, 2);
});

test('an already aborted client stream never opens a socket', () => {
  const client = createClient({ key: 'synthetic' });
  const handle = client.stream({
    signal: AbortSignal.abort(),
    WebSocketImpl: class { constructor() { assert.fail('unexpected connection'); } },
  });
  assert.equal(handle.socket, null);
  handle.close();
});

test('abort closes the active stream exactly once and prevents reconnect', () => {
  const controller = new AbortController();
  let closes = 0;
  class Socket {
    close() { closes++; this.onclose({}); }
  }
  const handle = stream({ key: 'synthetic', WebSocketImpl: Socket, signal: controller.signal, reconnect: true });
  controller.abort();
  assert.equal(closes, 1);
  handle.close();
  assert.equal(closes, 1);
});

test('abort during backoff cancels the scheduled connection', async () => {
  const controller = new AbortController();
  let connections = 0;
  class Socket {
    constructor() { connections++; }
    close() {}
  }
  const handle = stream({ key: 'synthetic', WebSocketImpl: Socket, signal: controller.signal, reconnect: true, baseDelayMs: 1 });
  handle.socket.onclose({});
  controller.abort();
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.equal(connections, 1);
});
