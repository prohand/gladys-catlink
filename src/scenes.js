// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`, SDK v0.14+, Gladys 5.1+).
//
// Each handler receives the RESOLVED fields (a `"source": "devices"` field is
// the chosen device external_id) and resolves the declared `outputs`.
// Throwing fails this action only: the scene logs it and continues.
//
// The scene TRIGGERS are fired by the refresh of src/service.js.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { MAX_PORTIONS } from './devices/feeder.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Start or pause the cleaning cycle of a litter box.
  async clean_litter_box(service, { fields }) {
    const start = (fields.command ?? 'start') !== 'pause';
    logger.info(`Scene action clean_litter_box <- ${fields.device} (${start ? 'start' : 'pause'})`);
    await service.clean(fields.device, start);
    return { success: true };
  },

  // Dispense food from a feeder.
  async dispense_food(service, { fields }) {
    const portions = Math.min(MAX_PORTIONS, Math.max(1, Math.round(Number(fields.portions ?? 1))));
    logger.info(`Scene action dispense_food <- ${fields.device} (${portions})`);
    const dispensed = await service.feed(fields.device, portions);
    return { portions: dispensed };
  },

  // Re-read every device now (e.g. before a condition on a feature).
  async refresh_devices(service) {
    logger.info('Scene action refresh_devices');
    const { devices, alerts } = await service.refresh();
    return { device_count: devices, alert_count: alerts };
  },
};
