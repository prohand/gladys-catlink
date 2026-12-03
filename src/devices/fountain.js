// -----------------------------------------------------------------------------
// Device kind: WATER FOUNTAIN (Catlink PurePro).
//
// Reports the water level, the filter life, the water temperature and its
// run mode (flowing, eco, smart), which Gladys can change.
// -----------------------------------------------------------------------------

import { TEXTS } from '../i18n.js';
import {
  alertText,
  isOnline,
  lifeRemainingFeature,
  selectFeature,
  temperatureFeature,
  textFeature,
  toNumber,
  waterLevelFeature,
} from './features.js';

export const FOUNTAIN_FEATURES = {
  STATUS: 'status',
  MODE: 'mode',
  WATER_LEVEL: 'water_level',
  FILTER_LIFE: 'filter_life',
  WATER_TEMPERATURE: 'water_temperature',
  ALERT: 'alert',
};

const MODES = {
  CONTINUOUS_SPRING: { text: 'Flowing', label: TEXTS.modeFlowing },
  INTERMITTENT_SPRING: { text: 'Eco', label: TEXTS.modeEco },
  INDUCTION_SPRING: { text: 'Smart', label: TEXTS.modeSmart },
};

const PROFILES = {
  PUREPRO: {
    label: 'PurePro',
    detailPath: 'token/device/purepro/detail',
    logs: { path: 'token/device/purepro/stats/log/top5', key: 'pureLogTop5' },
  },
};

function features() {
  return [
    textFeature(FOUNTAIN_FEATURES.STATUS, 'State'),
    selectFeature(
      FOUNTAIN_FEATURES.MODE,
      'Mode',
      Object.fromEntries(Object.entries(MODES).map(([code, mode]) => [code, mode.text])),
    ),
    waterLevelFeature(FOUNTAIN_FEATURES.WATER_LEVEL, 'Water level'),
    lifeRemainingFeature(FOUNTAIN_FEATURES.FILTER_LIFE, 'Filter life'),
    temperatureFeature(FOUNTAIN_FEATURES.WATER_TEMPERATURE, 'Water temperature', {
      min: 0,
      max: 60,
    }),
    textFeature(FOUNTAIN_FEATURES.ALERT, 'Alert'),
  ];
}

function snapshot(_profile, detail, raw) {
  const modeCode = String(detail.runMode ?? '').trim();
  const mode = MODES[modeCode];
  const online = isOnline(detail, raw);
  const workStatus = String(detail.workStatus ?? '').trim();
  const status = online
    ? { text: workStatus || 'Running', label: workStatus || TEXTS.running }
    : { text: 'Offline', label: TEXTS.offline };
  const alert = alertText(
    detail.currentMessage,
    detail.currentErrorMessage,
    raw.currentErrorMessage,
  );
  const values = {
    [FOUNTAIN_FEATURES.STATUS]: { text: status.text },
    [FOUNTAIN_FEATURES.WATER_LEVEL]: toNumber(detail.waterLevelNum),
    [FOUNTAIN_FEATURES.FILTER_LIFE]: toNumber(detail.filterElementTimeCountdown),
    [FOUNTAIN_FEATURES.WATER_TEMPERATURE]: toNumber(detail.waterTemperature),
    [FOUNTAIN_FEATURES.ALERT]: { text: alert || 'OK' },
  };
  if (mode) {
    values[FOUNTAIN_FEATURES.MODE] = { text: modeCode };
  }
  return {
    online,
    alert,
    busy: false,
    statusLabel: status.label,
    modeLabel: mode?.label,
    values,
  };
}

export const fountain = {
  key: 'fountain',
  icon: 'droplet',
  profiles: PROFILES,
  features,
  snapshot,
  tiles: [
    { feature: FOUNTAIN_FEATURES.WATER_LEVEL, label: TEXTS.waterLevel, icon: 'droplet' },
    { feature: FOUNTAIN_FEATURES.FILTER_LIFE, label: TEXTS.filter, icon: 'filter' },
    {
      feature: FOUNTAIN_FEATURES.WATER_TEMPERATURE,
      label: TEXTS.temperature,
      icon: 'thermometer',
    },
  ],

  async setValue(client, entry, featureKey, value) {
    if (featureKey === FOUNTAIN_FEATURES.MODE) {
      const code = String(value);
      if (!MODES[code]) {
        throw new Error(`Unknown mode "${code}"`);
      }
      await client.command('token/device/purepro/runMode', {
        runMode: code,
        deviceId: entry.raw.id,
      });
      return undefined;
    }
    throw new Error(`Feature "${featureKey}" is read-only`);
  },
};
