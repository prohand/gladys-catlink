import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { DEVICES_WIDGET } from '../src/widgets.js';
import { setup } from './helpers/setup.js';

const content = async (gladys, settings = {}) => {
  const ack = await gladys.fake.widgetGet(DEVICES_WIDGET, { settings });
  assert.equal(ack.success, true, ack.error);
  return ack.data.content;
};

test('the overview lists every device, rendered exactly as sent', async () => {
  const { gladys, cloud, service } = await setup();
  cloud.details['1002'].error = 'Food shortage';
  cloud.details['1003'].onlineStatus = 'OFFLINE';
  await service.refresh();
  const widget = await content(gladys);
  assert.deepEqual(validateWidgetContent(widget), []);
  const status = widget.components.find((c) => c.type === 'status');
  assert.deepEqual(
    status.items.map((item) => [item.label, item.color]),
    [
      ['Bathroom litter', 'success'],
      ['Kitchen feeder', 'warning'],
      ['Fountain', 'danger'],
    ],
  );
});

test('the overview of an empty account explains what to do', async () => {
  const { gladys } = await setup({ config: {} });
  const widget = await content(gladys);
  assert.deepEqual(validateWidgetContent(widget), []);
  assert.equal(widget.components[0].type, 'text');
});

test('every device view is valid, with live tiles on published features', async () => {
  const { gladys, idOf } = await setup();
  const published = new Set(
    gladys.fake.discoveredDevices.flatMap((d) => d.features.map((f) => f.external_id)),
  );
  for (const id of ['1001', '1002', '1003']) {
    const widget = await content(gladys, { device: idOf(id).device });
    assert.deepEqual(validateWidgetContent(widget), [], `device ${id}`);
    for (const tile of widget.components.filter((c) => c.device_feature)) {
      assert.ok(published.has(tile.device_feature), tile.device_feature);
    }
  }
});

test('a device that left the account shows a message', async () => {
  const { gladys } = await setup();
  const widget = await content(gladys, { device: 'ext:test-integration:feeder:gone' });
  assert.deepEqual(validateWidgetContent(widget), []);
  assert.equal(widget.components[0].type, 'text');
});

test('every button of every view is handled and answers a short toast', async () => {
  const { gladys, idOf } = await setup();
  const views = [{}, ...['1001', '1002', '1003'].map((id) => ({ device: idOf(id).device }))];
  const seen = new Set();
  for (const settings of views) {
    const widget = await content(gladys, settings);
    for (const button of widget.components.filter((c) => c.type === 'button')) {
      const ack = await gladys.fake.widgetAction(
        DEVICES_WIDGET,
        button.action.key,
        button.action.params ?? {},
        { settings },
      );
      assert.equal(ack.success, true, `${button.action.key}: ${ack.error}`);
      seen.add(button.action.key);
    }
  }
  assert.deepEqual([...seen].sort(), ['clean', 'feed', 'pause', 'refresh']);
});

test('the litter box buttons send the clean and pause commands', async () => {
  const { gladys, cloud, idOf } = await setup();
  const params = { device: idOf('1001').device };
  await gladys.fake.widgetAction(DEVICES_WIDGET, 'clean', params, { settings: params });
  assert.equal(cloud.commands.at(-1).params.cmd, '01');
  await gladys.fake.widgetAction(DEVICES_WIDGET, 'pause', params, { settings: params });
  assert.equal(cloud.commands.at(-1).params.cmd, '00');
});

test('an unknown widget action fails, so the user sees the error', async () => {
  const { gladys } = await setup();
  const ack = await gladys.fake.widgetAction(DEVICES_WIDGET, 'explode', {}, { settings: {} });
  assert.equal(ack.success, false);
  assert.match(ack.error, /Unknown widget action/);
});
