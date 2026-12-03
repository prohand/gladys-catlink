import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_KINDS,
  buildDevice,
  buildStates,
  deviceIds,
  resolveKind,
} from '../src/devices/index.js';
import { litterBox } from '../src/devices/litterBox.js';
import { feeder } from '../src/devices/feeder.js';
import { fountain } from '../src/devices/fountain.js';
import { alertText, isOnline, toNumber } from '../src/devices/features.js';

const gladys = createFakeGladys();

// One device of every supported Catlink type.
const ALL_TYPES = DEVICE_KINDS.flatMap((kind) =>
  Object.keys(kind.profiles).map((deviceType, index) => ({
    id: `${kind.key}-${index}`,
    deviceName: `${deviceType} device`,
    deviceType,
  })),
);

const entryOf = (raw) => ({ raw, ...resolveKind(raw.deviceType) });

// A fake client recording the commands.
function recordingClient() {
  const commands = [];
  return { commands, command: async (path, params) => commands.push({ path, params }) };
}

test('every supported Catlink type resolves to a kind, unknown ones to null', () => {
  for (const raw of ALL_TYPES) {
    assert.ok(resolveKind(raw.deviceType), raw.deviceType);
  }
  assert.equal(resolveKind('COLLAR_X'), null);
  assert.equal(resolveKind(undefined), null);
});

test('Gladys accepts the discovery payload of every supported type', async () => {
  const fresh = createFakeGladys();
  const devices = ALL_TYPES.map((raw) => buildDevice(fresh, entryOf(raw)));
  await fresh.publishDiscoveredDevices(devices);
  assert.equal(fresh.fake.discoveredDevices.length, ALL_TYPES.length);
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const raw of ALL_TYPES) {
    const device = buildDevice(gladys, entryOf(raw));
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
    const ids = device.features.map((feature) => feature.external_id);
    assert.equal(new Set(ids).size, ids.length, `${device.name}: unique feature ids`);
  }
});

test('external ids are built from the Catlink cloud id, never from the name', () => {
  const raw = { id: 'abc', deviceName: 'Old name', deviceType: 'SCOOPER' };
  const before = buildDevice(gladys, entryOf(raw));
  const after = buildDevice(gladys, entryOf({ ...raw, deviceName: 'New name' }));
  assert.equal(before.external_id, after.external_id);
  assert.equal(before.external_id, gladys.externalIds('litter-box', 'abc').device);
  assert.equal(before.should_poll, false, 'the service refreshes on its own timer');
});

test('a device without a name gets its model label', () => {
  const device = buildDevice(gladys, entryOf({ id: '9', deviceType: 'PUREPRO' }));
  assert.equal(device.name, 'Catlink PurePro');
});

test('mode features declare the options of their model only', () => {
  const modeOf = (deviceType) =>
    buildDevice(gladys, entryOf({ id: '1', deviceType })).features.find((f) =>
      f.external_id.endsWith(':mode'),
    );
  assert.deepEqual(
    modeOf('SCOOPER').supported_options.map((o) => o.value),
    ['00', '01', '02', '03'],
  );
  assert.deepEqual(
    modeOf('C08').supported_options.map((o) => o.value),
    ['00', '01', '02'],
  );
  assert.equal(modeOf('C08').type, DEVICE_FEATURE_TYPES.TEXT.SELECT);
  assert.equal(modeOf('VISUAL_PRO_ULTRA'), undefined, 'the Pro Ultra is read-only');
});

test('a litter box snapshot reads the counters, the mode and the climate', () => {
  const profile = litterBox.profiles.SCOOPER;
  const snapshot = litterBox.snapshot(
    profile,
    {
      workStatus: '01',
      workModel: '02',
      litterCountdown: '7',
      deodorantCountdown: 3,
      inductionTimes: '10',
      manualTimes: 2,
      temperature: '21.5',
      humidity: '-',
      currentMessage: 'Device online',
    },
    {},
  );
  assert.equal(snapshot.busy, true);
  assert.equal(snapshot.alert, '', '"Device online" is not an alert');
  assert.equal(snapshot.modeLabel.en, 'Scheduled');
  assert.deepEqual(snapshot.values, {
    status: { text: 'Cleaning' },
    cleaning: 1,
    mode: { text: '02' },
    litter_days: 7,
    deodorant_days: 3,
    clean_count: 12,
    alert: { text: 'OK' },
    temperature: 21.5,
    humidity: undefined,
  });
});

test('a full waste bin becomes an alert', () => {
  const snapshot = litterBox.snapshot(
    litterBox.profiles.LITTER_BOX_599,
    { workStatus: '00', deviceErrorList: [{ errkey: 'garbage_tobe_full_abnormal' }] },
    {},
  );
  assert.equal(snapshot.alert, 'Waste bin full');
});

test('the Pro Ultra counts its cleanings from totalCleanTimes', () => {
  const snapshot = litterBox.snapshot(
    litterBox.profiles.VISUAL_PRO_ULTRA,
    { totalCleanTimes: 42, litterCountdown: 5 },
    {},
  );
  assert.equal(snapshot.values.clean_count, 42);
  assert.equal(snapshot.values.cleaning, undefined);
  assert.equal(snapshot.values.status.text, 'Unknown');
});

test('buildStates skips the values the cloud did not report', () => {
  const ids = deviceIds(gladys, litterBox, '1');
  const states = buildStates(ids, { values: { a: 1, b: undefined, c: { text: 'x' } } });
  assert.deepEqual(states, [
    { device_feature_external_id: ids.feature('a'), state: 1 },
    { device_feature_external_id: ids.feature('c'), text: 'x' },
  ]);
});

test('the cleaning switch and the mode send the command of each model', async () => {
  const cases = [
    ['SCOOPER', 'token/device/actionCmd', { cmd: '01' }],
    ['LITTER_BOX_599', 'token/litterbox/actionCmd', { cmd: '01' }],
    ['C08', 'token/litterbox/actionCmd/v3', { action: 'RUN', behavior: 'CLEAN' }],
  ];
  for (const [deviceType, path, params] of cases) {
    const client = recordingClient();
    const entry = entryOf({ id: 'd1', deviceType });
    await litterBox.setValue(client, entry, 'cleaning', 1);
    assert.deepEqual(client.commands, [{ path, params: { ...params, deviceId: 'd1' } }]);
  }
  const client = recordingClient();
  const entry = entryOf({ id: 'd1', deviceType: 'C08' });
  await litterBox.setValue(client, entry, 'cleaning', 0);
  await litterBox.setValue(client, entry, 'mode', '01');
  assert.deepEqual(client.commands, [
    {
      path: 'token/litterbox/actionCmd/v3',
      params: { action: 'PAUSE', behavior: 'CLEAN', deviceId: 'd1' },
    },
    { path: 'token/litterbox/changeMode', params: { workModel: '01', deviceId: 'd1' } },
  ]);
  await assert.rejects(litterBox.setValue(client, entry, 'mode', '03'), /Unknown mode/);
  await assert.rejects(litterBox.setValue(client, entry, 'litter_days', 1), /read-only/);
});

test('the Pro Ultra refuses the commands', async () => {
  const entry = entryOf({ id: 'u', deviceType: 'VISUAL_PRO_ULTRA' });
  await assert.rejects(litterBox.clean(recordingClient(), entry, true), /cannot be controlled/);
});

test('the feeder dispenses portions, and its switch is momentary', async () => {
  const client = recordingClient();
  const entry = entryOf({ id: 'f1', deviceType: 'FEEDER' });
  assert.equal(await feeder.feed(client, entry, 3), 3);
  assert.deepEqual(await feeder.setValue(client, entry, 'feed', 1), { reset: 0 });
  assert.deepEqual(await feeder.setValue(client, entry, 'feed', 0), { reset: 0 });
  assert.deepEqual(
    client.commands.map((c) => c.params),
    [
      { footOutNum: 3, deviceId: 'f1' },
      { footOutNum: 1, deviceId: 'f1' },
    ],
  );
  await assert.rejects(feeder.feed(client, entry, 0), /between 1 and 10/);
  await assert.rejects(feeder.feed(client, entry, 11), /between 1 and 10/);
});

test('the feeder snapshot reads its status, food weight and alert', () => {
  const snapshot = feeder.snapshot(
    feeder.profiles.FEEDER,
    { foodOutStatus: 'FOOD_OUT', weight: '12', error: 'Food shortage' },
    {},
  );
  assert.equal(snapshot.busy, true);
  assert.equal(snapshot.foodWeight, 12);
  assert.equal(snapshot.alert, 'Food shortage');
  assert.deepEqual(snapshot.values.status, { text: 'Dispensing' });
});

test('the fountain reads its levels and changes its run mode', async () => {
  const snapshot = fountain.snapshot(
    fountain.profiles.PUREPRO,
    { runMode: 'INDUCTION_SPRING', waterLevelNum: 55, onlineStatus: 'OFFLINE' },
    {},
  );
  assert.equal(snapshot.online, false);
  assert.equal(snapshot.values.water_level, 55);
  assert.deepEqual(snapshot.values.mode, { text: 'INDUCTION_SPRING' });
  const client = recordingClient();
  const entry = entryOf({ id: 'p1', deviceType: 'PUREPRO' });
  await fountain.setValue(client, entry, 'mode', 'CONTINUOUS_SPRING');
  assert.deepEqual(client.commands, [
    {
      path: 'token/device/purepro/runMode',
      params: { runMode: 'CONTINUOUS_SPRING', deviceId: 'p1' },
    },
  ]);
  await assert.rejects(fountain.setValue(client, entry, 'mode', 'BOIL'), /Unknown mode/);
});

test('value helpers', () => {
  assert.equal(toNumber('12.5'), 12.5);
  assert.equal(toNumber(''), undefined);
  assert.equal(toNumber('-'), undefined);
  assert.equal(alertText('', 'Normal Operation', ' Jammed '), 'Jammed');
  assert.equal(isOnline({}, { online: false }), false);
  assert.equal(isOnline({ onlineStatus: 'ONLINE' }, {}), true);
  assert.equal(isOnline({}, {}), true);
});
