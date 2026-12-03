import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  API_SERVERS,
  CatlinkApiError,
  CatlinkAuthError,
  CatlinkClient,
  encryptPassword,
  normalizePhone,
  passwordDigest,
  signParams,
} from '../src/catlink/api.js';
import { createFileSession, createMemorySession } from '../src/catlink/session.js';
import { GLOBAL_BASE, createFakeCloud } from './helpers/fakeCloud.js';

const md5 = (text) => createHash('md5').update(text).digest('hex');

const clientFor = (cloud, options = {}) =>
  new CatlinkClient({
    phoneCode: '33',
    phone: '612345678',
    password: 'secret',
    session: createMemorySession(),
    fetch: cloud.fetch,
    ...options,
  });

test('signParams signs the sorted parameters with the app key, MD5 upper case', () => {
  const sign = signParams({ b: 2, a: 'x', noncestr: 1 });
  assert.match(sign, /^[0-9A-F]{32}$/);
  // The order of the keys does not matter: they are sorted first.
  assert.equal(sign, signParams({ noncestr: 1, a: 'x', b: 2 }));
  assert.notEqual(sign, signParams({ b: 3, a: 'x', noncestr: 1 }));
  assert.equal(
    sign,
    md5(
      'a=x&b=2&noncestr=1&key=00109190907746a7ad0e2139b6d09ce47551770157fe4ac5922f3a5454c82712',
    ).toUpperCase(),
  );
});

test('the password is hashed (MD5 then SHA-1) and RSA-encrypted', () => {
  const digest = createHash('sha1').update(md5('secret')).digest('hex').toUpperCase();
  assert.equal(passwordDigest('secret'), digest);
  const encrypted = encryptPassword('secret');
  // A 1024-bit RSA block, in base64.
  assert.equal(Buffer.from(encrypted, 'base64').length, 128);
  assert.ok(!encrypted.includes('secret'));
});

test('normalizePhone accepts the usual ways to type a number', () => {
  assert.deepEqual(normalizePhone('33', '06 12 34 56 78'), { phoneCode: '33', phone: '612345678' });
  assert.deepEqual(normalizePhone('+33', '+33 6 12 34 56 78'), {
    phoneCode: '33',
    phone: '612345678',
  });
  assert.deepEqual(normalizePhone('33', '0033612345678'), { phoneCode: '33', phone: '612345678' });
  assert.deepEqual(normalizePhone('49', '151-1234.5678'), {
    phoneCode: '49',
    phone: '15112345678',
  });
});

test('login sends the encrypted password and keeps the token', async () => {
  const cloud = createFakeCloud();
  const session = createMemorySession();
  const client = clientFor(cloud, { session });
  assert.equal(await client.login(), GLOBAL_BASE);
  const login = cloud.calls.find((call) => call.path === 'login/password');
  assert.equal(login.method, 'POST');
  assert.equal(login.params.internationalCode, '33');
  assert.equal(login.params.mobile, '612345678');
  assert.notEqual(login.params.password, 'secret', 'the password never travels in clear');
  assert.equal(client.token, 'token-1');
  assert.deepEqual(await session.load(), {
    account: '33-612345678',
    token: 'token-1',
    apiBase: GLOBAL_BASE,
  });
});

test('the automatic region tries every server until one knows the account', async () => {
  const cloud = createFakeCloud({ acceptedBase: API_SERVERS.usa });
  const client = clientFor(cloud);
  assert.equal(await client.login(), API_SERVERS.usa);
  const devices = await client.listDevices();
  assert.equal(devices.length, 4);
  assert.equal(cloud.calls.at(-1).base, API_SERVERS.usa);
});

test('a fixed region only tries its own server', async () => {
  const cloud = createFakeCloud({ acceptedBase: API_SERVERS.usa });
  const client = clientFor(cloud, { region: 'global' });
  await assert.rejects(client.login(), CatlinkAuthError);
  const bases = new Set(cloud.calls.map((call) => call.base));
  assert.deepEqual([...bases], [GLOBAL_BASE]);
});

test('refused credentials raise a CatlinkAuthError', async () => {
  const cloud = createFakeCloud();
  cloud.refuseLogin = true;
  await assert.rejects(clientFor(cloud, { region: 'global' }).listDevices(), CatlinkAuthError);
});

test('missing credentials raise a CatlinkAuthError without any request', async () => {
  const cloud = createFakeCloud();
  await assert.rejects(clientFor(cloud, { password: '' }).listDevices(), CatlinkAuthError);
  assert.equal(cloud.calls.length, 0);
});

test('a saved session is reused: no new login after a restart', async () => {
  const cloud = createFakeCloud();
  const session = createMemorySession({
    account: '33-612345678',
    token: 'token-1',
    apiBase: GLOBAL_BASE,
  });
  await clientFor(cloud, { session }).listDevices();
  assert.equal(cloud.logins, 0);
});

test('the session of another account is ignored', async () => {
  const cloud = createFakeCloud();
  const session = createMemorySession({
    account: '33-699999999',
    token: 'x',
    apiBase: GLOBAL_BASE,
  });
  await clientFor(cloud, { session }).listDevices();
  assert.equal(cloud.logins, 1);
});

test('an expired token (returnCode 1002) logs in again once and retries', async () => {
  const cloud = createFakeCloud();
  const client = clientFor(cloud);
  await client.listDevices();
  cloud.token = 'token-2';
  const devices = await client.listDevices();
  assert.equal(devices.length, 4);
  assert.equal(cloud.logins, 2);
  assert.equal(client.token, 'token-2');
});

test('an API error carries the returnCode and the message', async () => {
  const cloud = createFakeCloud();
  const client = clientFor(cloud);
  await assert.rejects(client.request('token/unknown'), (err) => {
    assert.ok(err instanceof CatlinkApiError);
    assert.equal(err.code, 404);
    return true;
  });
});

test('a network failure raises a CatlinkApiError', async () => {
  const cloud = createFakeCloud();
  cloud.down = true;
  await assert.rejects(clientFor(cloud).listDevices(), (err) => {
    assert.ok(err instanceof CatlinkApiError);
    assert.ok(!(err instanceof CatlinkAuthError), 'not a credentials problem');
    return true;
  });
});

test('commands are signed POST requests carrying the token', async () => {
  const cloud = createFakeCloud();
  const client = clientFor(cloud);
  await client.command('token/device/actionCmd', { cmd: '01', deviceId: '1001' });
  const call = cloud.calls.at(-1);
  assert.equal(call.method, 'POST');
  assert.equal(call.headers['Content-Type'], 'application/x-www-form-urlencoded');
  assert.equal(call.params.cmd, '01');
  assert.equal(call.params.token, 'token-1');
});

test('the file session survives a restart and can be cleared', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'catlink-'));
  try {
    const file = join(dir, 'nested', 'session.json');
    const session = createFileSession(file);
    assert.equal(await session.load(), null);
    await session.save({ account: 'a', token: 't', apiBase: GLOBAL_BASE });
    assert.deepEqual(JSON.parse(await readFile(file, 'utf8')).token, 't');
    assert.equal((await createFileSession(file).load()).token, 't');
    await session.clear();
    assert.equal(await session.load(), null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('a session that cannot be written does not fail the login', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'catlink-'));
  try {
    const file = join(dir, 'a-file');
    await writeFile(file, '');
    // A path below a regular file can never be created.
    const session = createFileSession(join(file, 'session.json'));
    await session.save({ token: 't' });
    assert.equal(await session.load(), null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
