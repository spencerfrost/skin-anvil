import assert from 'node:assert/strict';
import { after, afterEach, before, mock, test } from 'node:test';
import express from 'express';

import fetchSkin from '../src/controllers/fetchSkin.js';

const realFetch = globalThis.fetch;
const UUID = '069a79f444e94726a5befca90e38aaf5';
const PNG = new Uint8Array([137, 80, 78, 71]);

const skinImage = () =>
  new Response(PNG, { headers: { 'Content-Type': 'image/png' } });
const knownPlayer = () => Response.json({ id: UUID });
const timeout = () => {
  throw new DOMException('Timed out', 'TimeoutError');
};

let server;
let calls;

// Stands in for the two outside services
const stubServices = ({ mojang = knownPlayer, skins = skinImage } = {}) => {
  calls = [];
  mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);
    return new URL(url).hostname.endsWith('mojang.com') ? mojang() : skins();
  });
};

const lookUp = (name) =>
  realFetch(`http://localhost:${server.address().port}/${name}`);

before(async () => {
  const app = express();
  app.get('/:name', fetchSkin);
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
});

afterEach(() => mock.restoreAll());
after(() => server.close());

// The controller logs failures, which would clutter the test output
const silenceLogs = () => {
  mock.method(console, 'error', () => {});
  mock.method(console, 'warn', () => {});
};

test('returns the skin image for a known player', async () => {
  stubServices();
  const response = await lookUp('Notch');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), PNG);
});

test('rejects invalid names without calling any service', async () => {
  stubServices();
  for (const name of ['bad-name', 'a%2Fb', 'a'.repeat(37)]) {
    assert.equal((await lookUp(name)).status, 400);
  }
  assert.deepEqual(calls, []);
});

test('returns 404 for an unknown name, without fetching a skin', async () => {
  stubServices({ mojang: () => new Response('{}', { status: 404 }) });
  assert.equal((await lookUp('nobody')).status, 404);
  assert.equal(calls.length, 1);
});

test('returns 404 for an unknown UUID', async () => {
  stubServices({ mojang: () => new Response(null, { status: 204 }) });
  assert.equal((await lookUp(UUID)).status, 404);
});

test('removes the dashes from UUIDs', async () => {
  stubServices();
  await lookUp('069a79f4-44e9-4726-a5be-fca90e38aaf5');
  assert.deepEqual(calls, [
    `https://sessionserver.mojang.com/session/minecraft/profile/${UUID}`,
    `https://mineskin.eu/skin/${UUID}`,
  ]);
});

test('still fetches the skin when Mojang is down or rate limiting', async () => {
  silenceLogs();
  for (const mojang of [timeout, () => new Response('', { status: 429 })]) {
    stubServices({ mojang });
    assert.equal((await lookUp('Notch')).status, 200);
  }
});

test('returns 404 when the skin service has no such player', async () => {
  stubServices({ skins: () => new Response('', { status: 404 }) });
  assert.equal((await lookUp('Notch')).status, 404);
});

test('returns 504 when the skin service times out', async () => {
  silenceLogs();
  stubServices({ skins: timeout });
  assert.equal((await lookUp('Notch')).status, 504);
});

test('returns 502 when the skin service fails or sends no image', async () => {
  silenceLogs();
  for (const skins of [
    () => new Response('', { status: 500 }),
    () => new Response('<html>', { headers: { 'Content-Type': 'text/html' } }),
  ]) {
    stubServices({ skins });
    assert.equal((await lookUp('Notch')).status, 502);
  }
});
