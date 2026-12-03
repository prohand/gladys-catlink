// -----------------------------------------------------------------------------
// Device kind: FOOD DISPENSER (Catlink feeders).
//
// The feeder reports its dispensing status, the weight of food left in the
// bowl and its alerts; the one command is "dispense N portions". In Gladys
// the command is a momentary switch: turning it on dispenses one portion,
// and it falls back to off once the order is accepted. The scene action and
// the dashboard widget dispense any number of portions.
// -----------------------------------------------------------------------------

import { TEXTS } from '../i18n.js';
import { alertText, isOnline, switchFeature, textFeature, toNumber } from './features.js';

export const FEEDER_FEATURES = {
  STATUS: 'status',
  FEED: 'feed',
  ALERT: 'alert',
};

export const MAX_PORTIONS = 10;

const PROFILES = {
  FEEDER: {
    label: 'Feeder',
    detailPath: 'token/device/feeder/detail',
    logs: { path: 'token/device/feeder/stats/log/top5', key: 'feederLogTop5' },
  },
};

function features() {
  return [
    textFeature(FEEDER_FEATURES.STATUS, 'State'),
    switchFeature(FEEDER_FEATURES.FEED, 'Dispense a portion', { hasFeedback: false }),
    textFeature(FEEDER_FEATURES.ALERT, 'Alert'),
  ];
}

// foodOutStatus is a free text ("IDLE", "FEEDING"...): shown as received.
function statusOf(detail) {
  const raw = String(detail.foodOutStatus ?? '').trim();
  if (!raw) {
    return { text: 'Unknown', label: TEXTS.unknown };
  }
  if (/idle|standby|^0+$/i.test(raw)) {
    return { text: 'Idle', label: TEXTS.idle };
  }
  if (/out|feed|run|work/i.test(raw)) {
    return { text: 'Dispensing', label: TEXTS.dispensing, busy: true };
  }
  return { text: raw, label: raw };
}

function snapshot(_profile, detail, raw) {
  const status = statusOf(detail);
  const alert = alertText(detail.error, detail.currentErrorMessage, raw.currentErrorMessage);
  return {
    online: isOnline(detail, raw),
    alert,
    busy: Boolean(status.busy),
    statusLabel: status.label,
    modeLabel: undefined,
    // Food left in the bowl, in grams: no mass unit in Gladys, shown by the
    // widget only.
    foodWeight: toNumber(detail.weight),
    values: {
      [FEEDER_FEATURES.STATUS]: { text: status.text },
      [FEEDER_FEATURES.ALERT]: { text: alert || 'OK' },
    },
  };
}

export const feeder = {
  key: 'feeder',
  icon: 'coffee',
  profiles: PROFILES,
  features,
  snapshot,
  tiles: [],

  canFeed: () => true,

  async feed(client, entry, portions = 1) {
    const count = Math.round(Number(portions));
    if (!Number.isFinite(count) || count < 1 || count > MAX_PORTIONS) {
      throw new Error(`Portions must be between 1 and ${MAX_PORTIONS}`);
    }
    // `footOutNum` (sic) is the parameter name the Catlink API expects.
    await client.command('token/device/feeder/foodOut', {
      footOutNum: count,
      deviceId: entry.raw.id,
    });
    return count;
  },

  async setValue(client, entry, featureKey, value) {
    if (featureKey === FEEDER_FEATURES.FEED) {
      if (Number(value) === 1) {
        await this.feed(client, entry, 1);
      }
      // Momentary: back to off, whatever was sent.
      return { reset: 0 };
    }
    throw new Error(`Feature "${featureKey}" is read-only`);
  },
};
