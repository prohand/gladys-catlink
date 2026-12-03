import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_TRANSPORTS } from '@gladysassistant/integration-sdk';
import { SCENE_TRIGGERS } from '../src/devices/index.js';
import { DEVICES_WIDGET } from '../src/service.js';
import { CONFIG, setup } from './helpers/setup.js';

// The last transport published for each device (the wire format Gladys gets).
const lastTransports = (gladys) =>
  new Map(gladys.fake.transports.map((entry) => [entry.device_external_id, entry.transport]));

test('a refresh publishes the supported devices and skips the unknown ones', async () => {
  const { gladys } = await setup();
  const names = gladys.fake.discoveredDevices.map((device) => device.name);
  assert.deepEqual(names, ['Bathroom litter', 'Kitchen feeder', 'Fountain']);
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('a refresh publishes the states of every device', async () => {
  const { gladys, idOf } = await setup();
  const litter = idOf('1001');
  assert.equal(gladys.fake.lastState(litter.feature('litter_days')), 12);
  assert.equal(gladys.fake.lastState(litter.feature('clean_count')), 32);
  assert.equal(gladys.fake.lastState(litter.feature('temperature')), 22.5);
  assert.equal(gladys.fake.lastState(litter.feature('cleaning')), 0);
  const fountain = idOf('1003');
  assert.equal(gladys.fake.lastState(fountain.feature('water_level')), 80);
  assert.equal(gladys.fake.lastState(fountain.feature('filter_life')), 64);
  const texts = gladys.fake.states.filter((state) => state.text !== undefined);
  assert.ok(texts.some((state) => state.text === 'INTERMITTENT_SPRING'));
});

test('unchanged values are not published again', async () => {
  const { gladys, service } = await setup();
  const count = gladys.fake.states.length;
  await service.refresh();
  assert.equal(gladys.fake.states.length, count);
});

test('the discovered devices are only re-published when the list changes', async () => {
  const { gladys, service, cloud } = await setup();
  const publications = () =>
    gladys.fake.requests.filter((r) => r.method === 'POST' && r.path.includes('discover')).length;
  const before = publications();
  await service.refresh();
  assert.equal(publications(), before);
  cloud.devices[0].deviceName = 'Renamed litter';
  await service.refresh();
  assert.equal(publications(), before + 1);
  assert.equal(gladys.fake.discoveredDevices[0].name, 'Renamed litter');
});

test('the scan request re-publishes the devices', async () => {
  const { gladys } = await setup({ refresh: false });
  assert.deepEqual(await gladys.fake.scanRequest(), undefined);
  assert.equal(gladys.fake.discoveredDevices.length, 3);
});

test('each device reports its transport: cloud, or unreachable when offline', async () => {
  const { gladys, service, cloud, idOf } = await setup();
  assert.equal(lastTransports(gladys).get(idOf('1001').device), DEVICE_TRANSPORTS.CLOUD);
  cloud.details['1001'].online = false;
  await service.refresh();
  assert.equal(lastTransports(gladys).get(idOf('1001').device), DEVICE_TRANSPORTS.UNREACHABLE);
});

test('a cloud outage marks every device unreachable and the integration disconnected', async () => {
  const { gladys, service, cloud, idOf } = await setup();
  cloud.down = true;
  await assert.rejects(service.refresh());
  assert.equal(lastTransports(gladys).get(idOf('1002').device), DEVICE_TRANSPORTS.UNREACHABLE);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  cloud.down = false;
  await service.refresh();
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(lastTransports(gladys).get(idOf('1002').device), DEVICE_TRANSPORTS.CLOUD);
});

test('refused credentials are reported in the configuration screen', async () => {
  const { gladys, service, cloud } = await setup({ refresh: false });
  cloud.refuseLogin = true;
  await assert.rejects(service.refresh());
  const status = gladys.fake.connectionStatus;
  assert.equal(status.connected, false);
  assert.match(JSON.stringify(status), /refused/);
});

test('without credentials, the integration asks for them and calls nobody', async () => {
  const { gladys, service, cloud } = await setup({ config: {}, refresh: false });
  assert.deepEqual(await service.refresh(), { devices: 0, alerts: 0 });
  assert.equal(cloud.calls.length, 0);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(JSON.stringify(gladys.fake.connectionStatus), /phone number/);
});

test('no scene event on the first observation of a device', async () => {
  const { cloud, gladys, service } = await setup({ refresh: false });
  cloud.details['1001'].currentMessage = 'Waste bin full';
  cloud.details['1003'].onlineStatus = 'OFFLINE';
  cloud.logs['1001'] = [{ time: '10:00', event: 'Cat came' }];
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0, 'a restart replays nothing');
});

test('a new alert fires alert_raised once', async () => {
  const { cloud, gladys, service, idOf } = await setup();
  assert.equal(gladys.fake.sceneEvents.length, 0, 'nothing on the first refresh');
  cloud.details['1002'].error = 'Food shortage';
  await service.refresh();
  await service.refresh();
  const alerts = gladys.fake.sceneEvents.filter((e) => e.key === SCENE_TRIGGERS.ALERT);
  assert.equal(alerts.length, 1);
  assert.deepEqual(alerts[0].data, { device: idOf('1002').device, message: 'Food shortage' });
  assert.equal(gladys.fake.lastState(idOf('1002').feature('alert')), 'Food shortage');
});

test('a device going offline then back fires connection_changed both ways', async () => {
  const { cloud, gladys, service, idOf } = await setup();
  cloud.details['1003'].onlineStatus = 'OFFLINE';
  await service.refresh();
  cloud.details['1003'].onlineStatus = 'ONLINE';
  await service.refresh();
  const events = gladys.fake.sceneEvents.filter((e) => e.key === SCENE_TRIGGERS.CONNECTION);
  assert.deepEqual(
    events.map((e) => e.data),
    [
      { device: idOf('1003').device, state: 'offline' },
      { device: idOf('1003').device, state: 'online' },
    ],
  );
});

test('new log entries fire activity_logged, oldest first, never the known ones', async () => {
  const { cloud, gladys, service, idOf } = await setup({ refresh: false });
  cloud.logs['1001'] = [{ time: '08:00', event: 'Auto clean' }];
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the existing log is the baseline');
  cloud.logs['1001'] = [
    { time: '09:30', event: 'Cat came', firstSection: 'Felix', secondSection: '4.2kg' },
    { time: '09:00', event: 'Manual clean' },
    { time: '08:00', event: 'Auto clean' },
  ];
  await service.refresh();
  const events = gladys.fake.sceneEvents.filter((e) => e.key === SCENE_TRIGGERS.ACTIVITY);
  assert.deepEqual(
    events.map((e) => e.data),
    [
      { device: idOf('1001').device, event: 'Manual clean', time: '09:00', details: '' },
      { device: idOf('1001').device, event: 'Cat came', time: '09:30', details: 'Felix 4.2kg' },
    ],
  );
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 2, 'no replay');
});

test('a refresh that changed something nudges the widget', async () => {
  const { cloud, gladys, service } = await setup();
  const nudges = () => gladys.fake.widgetRefreshes.filter((key) => key === DEVICES_WIDGET).length;
  const before = nudges();
  await service.refresh();
  assert.equal(nudges(), before, 'nothing changed');
  cloud.details['1001'].litterCountdown = '11';
  await service.refresh();
  assert.equal(nudges(), before + 1);
});

test('the cleaning switch starts the cleaning and the state follows', async () => {
  const { cloud, gladys, idOf } = await setup();
  const litter = idOf('1001');
  const device = gladys.fake.discoveredDevices.find((d) => d.external_id === litter.device);
  const feature = device.features.find((f) => f.external_id === litter.feature('cleaning'));
  cloud.details['1001'].workStatus = '01'; // what the cloud reports after the command
  assert.deepEqual(await gladys.fake.setValue(device, feature, 1), { success: true });
  assert.equal(cloud.commands.at(-1).path, 'token/device/actionCmd');
  assert.equal(cloud.commands.at(-1).params.cmd, '01');
  assert.equal(gladys.fake.lastState(litter.feature('cleaning')), 1);
});

test('the feeder switch dispenses one portion and goes back to off', async () => {
  const { cloud, gladys, idOf } = await setup();
  const ids = idOf('1002');
  const device = gladys.fake.discoveredDevices.find((d) => d.external_id === ids.device);
  const feature = device.features.find((f) => f.external_id === ids.feature('feed'));
  assert.deepEqual(await gladys.fake.setValue(device, feature, 1), { success: true });
  assert.equal(cloud.commands.at(-1).path, 'token/device/feeder/foodOut');
  assert.equal(cloud.commands.at(-1).params.footOutNum, '1');
  assert.equal(gladys.fake.lastState(ids.feature('feed')), 0);
});

test('the mode select changes the mode', async () => {
  const { cloud, gladys, idOf } = await setup();
  const ids = idOf('1003');
  const device = gladys.fake.discoveredDevices.find((d) => d.external_id === ids.device);
  const feature = device.features.find((f) => f.external_id === ids.feature('mode'));
  assert.deepEqual(await gladys.fake.setValue(device, feature, 'INDUCTION_SPRING'), {
    success: true,
  });
  assert.deepEqual(cloud.commands.at(-1).params.runMode, 'INDUCTION_SPRING');
});

test('a command on an unknown device fails', async () => {
  const { gladys } = await setup();
  const ack = await gladys.fake.setValue(
    { external_id: 'ext:test-integration:litter-box:nope' },
    { external_id: 'ext:test-integration:litter-box:nope:cleaning' },
    1,
  );
  assert.equal(ack.success, false);
});

test('the test_connection action logs in and reports the devices found', async () => {
  const { gladys, cloud } = await setup({ refresh: false });
  const ack = await gladys.fake.action('test_connection', {});
  assert.equal(ack.success, true);
  assert.match(JSON.stringify(ack.data), /3 device/);
  assert.equal(cloud.logins, 1);
});

test('the test_connection action explains refused credentials', async () => {
  const { gladys, cloud } = await setup({ refresh: false });
  cloud.refuseLogin = true;
  const ack = await gladys.fake.action('test_connection', {});
  assert.equal(ack.success, true);
  assert.match(JSON.stringify(ack.data), /refused/);
});

test('connecting reads the configuration and starts refreshing', async () => {
  const { gladys, service } = await setup({ refresh: false });
  await gladys.connect();
  try {
    await new Promise((resolve) => setTimeout(resolve, 10));
    await service.queue;
    assert.equal(gladys.fake.discoveredDevices.length, 3);
  } finally {
    service.stop();
    await gladys.disconnect();
  }
});

test('a configuration update with new credentials starts over', async () => {
  const { gladys, service, cloud } = await setup();
  const before = cloud.logins;
  await gladys.fake.configUpdated({ ...CONFIG, phone: '0699999999' });
  service.stop();
  await service.refresh();
  assert.equal(cloud.logins, before + 1);
  assert.equal(service.config.phone, '0699999999');
});
