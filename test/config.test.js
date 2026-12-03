import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG, credentialsKey } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values over the defaults', () => {
  const config = normalizeConfig({
    phone_code: ' 33 ',
    phone: '0612',
    password: 'pw',
    region: 'usa',
  });
  assert.equal(config.phone_code, '33');
  assert.equal(config.phone, '0612');
  assert.equal(config.password, 'pw');
  assert.equal(config.region, 'usa');
});

test('normalizeConfig falls back to automatic for an unknown region', () => {
  assert.equal(normalizeConfig({ region: 'mars' }).region, 'auto');
});

test('normalizeConfig coerces and bounds the refresh interval', () => {
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
  assert.equal(normalizeConfig({ poll_frequency: 5 }).poll_frequency, 60);
  assert.equal(normalizeConfig({ poll_frequency: 99999 }).poll_frequency, 3600);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 120);
});

test('only an account change changes the credentials key', () => {
  const config = normalizeConfig({ phone_code: '33', phone: '1', password: 'a' });
  assert.equal(credentialsKey(config), credentialsKey({ ...config, poll_frequency: 600 }));
  assert.notEqual(credentialsKey(config), credentialsKey({ ...config, password: 'b' }));
});
