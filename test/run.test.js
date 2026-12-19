import test from 'node:test';
import assert from 'node:assert/strict';
import { memecoin, crypto, API } from '../index.js';

let calls = [];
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
import { call, stream } from '../index.js';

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
