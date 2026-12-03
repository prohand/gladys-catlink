import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setup } from './helpers/setup.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const outputsOf = (key) =>
  manifest.scene_actions.find((action) => action.key === key).outputs.map((o) => o.key);

// Every key the handler resolves must be a declared output (the core drops
// the others).
function assertDeclaredOutputs(key, data) {
  for (const output of Object.keys(data)) {
    assert.ok(outputsOf(key).includes(output), `${key}: output "${output}" is not declared`);
  }
}

test('clean_litter_box starts, then pauses the cleaning', async () => {
  const { gladys, cloud, idOf } = await setup();
  const device = idOf('1001').device;
  const ack = await gladys.fake.sceneAction('clean_litter_box', { device, command: 'start' });
  assert.deepEqual(ack, { success: true, data: { outputs: { success: true } } });
  assert.equal(cloud.commands.at(-1).params.cmd, '01');
  await gladys.fake.sceneAction('clean_litter_box', { device, command: 'pause' });
  assert.equal(cloud.commands.at(-1).params.cmd, '00');
  assertDeclaredOutputs('clean_litter_box', ack.data.outputs);
});

test('clean_litter_box fails on a device that is not a litter box', async () => {
  const { gladys, idOf } = await setup();
  const ack = await gladys.fake.sceneAction('clean_litter_box', { device: idOf('1002').device });
  assert.equal(ack.success, false);
  assert.match(ack.error, /not a litter box/);
});

test('dispense_food dispenses the requested portions', async () => {
  const { gladys, cloud, idOf } = await setup();
  const ack = await gladys.fake.sceneAction('dispense_food', {
    device: idOf('1002').device,
    portions: 3,
  });
  assert.deepEqual(ack, { success: true, data: { outputs: { portions: 3 } } });
  assert.deepEqual(cloud.commands.at(-1), {
    path: 'token/device/feeder/foodOut',
    params: { ...cloud.commands.at(-1).params, footOutNum: '3', deviceId: '1002' },
  });
  assertDeclaredOutputs('dispense_food', ack.data.outputs);
});

test('dispense_food fails on a device that is not a feeder', async () => {
  const { gladys, idOf } = await setup();
  const ack = await gladys.fake.sceneAction('dispense_food', { device: idOf('1001').device });
  assert.equal(ack.success, false);
});

test('refresh_devices counts the devices and the alerts', async () => {
  const { gladys, cloud } = await setup();
  cloud.details['1002'].error = 'Food shortage';
  const ack = await gladys.fake.sceneAction('refresh_devices', {});
  assert.deepEqual(ack, {
    success: true,
    data: { outputs: { device_count: 3, alert_count: 1 } },
  });
  assertDeclaredOutputs('refresh_devices', ack.data.outputs);
});

test('the scene events carry only the keys their trigger declares', async () => {
  const { gladys, cloud, service } = await setup();
  cloud.details['1001'].currentMessage = 'Litter box jammed';
  cloud.details['1003'].onlineStatus = 'OFFLINE';
  cloud.logs['1002'] = [{ time: '07:00', event: 'Food out', firstSection: '2 portions' }];
  await service.refresh();
  cloud.logs['1002'] = [
    { time: '12:00', event: 'Food out', firstSection: '1 portion' },
    ...cloud.logs['1002'],
  ];
  await service.refresh();
  const keys = new Set(gladys.fake.sceneEvents.map((event) => event.key));
  assert.deepEqual([...keys].sort(), ['activity_logged', 'alert_raised', 'connection_changed']);
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((t) => t.key === key);
    const declared = [...trigger.fields, ...trigger.variables].map((f) => f.key);
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `${key}: data.${name} is not declared`);
      assert.ok(value === null || typeof value !== 'object', `${key}: data.${name} primitive`);
    }
    const select = trigger.fields.find((f) => f.options);
    if (select) {
      assert.ok(select.options.some((o) => o.value === data[select.key]));
    }
  }
});
