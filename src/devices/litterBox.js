// -----------------------------------------------------------------------------
// Device kind: SELF-CLEANING LITTER BOX (Scooper SE / Pro, Scooper C1,
// Open-X C08, Scooper Pro Ultra).
//
// The models share the same data (work status, mode, litter and deodorant
// countdowns, cleaning count, alert) but not the same endpoints: each one
// has its profile below, mirroring the Home Assistant integration. The Pro
// Ultra uses another API family that only reports the countdowns: it gets no
// command (read-only device), like in Home Assistant.
// -----------------------------------------------------------------------------

import { TEXTS } from '../i18n.js';
import {
  alertText,
  counterFeature,
  daysFeature,
  humidityFeature,
  isOnline,
  selectFeature,
  switchFeature,
  temperatureFeature,
  textFeature,
  toNumber,
} from './features.js';

// Feature keys: the end of the feature external_ids, never renamed.
export const LITTER_FEATURES = {
  STATUS: 'status',
  CLEANING: 'cleaning',
  MODE: 'mode',
  LITTER_DAYS: 'litter_days',
  DEODORANT_DAYS: 'deodorant_days',
  CLEAN_COUNT: 'clean_count',
  ALERT: 'alert',
  TEMPERATURE: 'temperature',
  HUMIDITY: 'humidity',
};

// workStatus codes.
const WORK_STATUS = {
  '00': { text: 'Idle', label: TEXTS.idle },
  '01': { text: 'Cleaning', label: TEXTS.cleaning },
  '02': { text: 'Needs reset', label: TEXTS.needsReset },
};

const MODE_LABELS = {
  '00': { text: 'Automatic', label: TEXTS.modeAuto },
  '01': { text: 'Manual', label: TEXTS.modeManual },
  '02': { text: 'Scheduled', label: TEXTS.modeScheduled },
  '03': { text: 'Empty', label: TEXTS.modeEmpty },
};

const modes = (...codes) => Object.fromEntries(codes.map((code) => [code, MODE_LABELS[code]]));

const LITTERBOX_LOGS = { path: 'token/litterbox/stats/log/top5', key: 'scooperLogTop5' };

// Per-model endpoints. `clean(on)` builds the start (true) / pause (false)
// command, `modePath` the mode change, `null` when the model has none.
const PROFILES = {
  SCOOPER: {
    label: 'Scooper',
    detailPath: 'token/device/info',
    logs: { path: 'token/device/scooper/stats/log/top5', key: 'scooperLogTop5' },
    modePath: 'token/device/changeMode',
    modes: modes('00', '01', '02', '03'),
    clean: (on) => ({ path: 'token/device/actionCmd', params: { cmd: on ? '01' : '00' } }),
    climate: true,
  },
  LITTER_BOX_599: {
    label: 'Scooper C1',
    detailPath: 'token/litterbox/info',
    logs: LITTERBOX_LOGS,
    modePath: 'token/litterbox/changeMode',
    modes: modes('00', '01', '02'),
    clean: (on) => ({ path: 'token/litterbox/actionCmd', params: { cmd: on ? '01' : '00' } }),
  },
  C08: {
    label: 'Open-X',
    detailPath: 'token/litterbox/info/c08',
    logs: LITTERBOX_LOGS,
    modePath: 'token/litterbox/changeMode',
    modes: modes('00', '01', '02'),
    clean: (on) => ({
      path: 'token/litterbox/actionCmd/v3',
      params: { action: on ? 'RUN' : 'PAUSE', behavior: 'CLEAN' },
    }),
  },
  VISUAL_PRO_ULTRA: {
    label: 'Scooper Pro Ultra',
    detailPath: 'token/visualScooper/briefInfo',
    logs: null,
    modePath: null,
    modes: null,
    clean: null,
  },
};

function features(profile) {
  const list = [textFeature(LITTER_FEATURES.STATUS, 'State')];
  if (profile.clean) {
    list.push(switchFeature(LITTER_FEATURES.CLEANING, 'Cleaning'));
  }
  if (profile.modes) {
    const options = Object.fromEntries(
      Object.entries(profile.modes).map(([code, mode]) => [code, mode.text]),
    );
    list.push(selectFeature(LITTER_FEATURES.MODE, 'Mode', options));
  }
  list.push(
    daysFeature(LITTER_FEATURES.LITTER_DAYS, 'Litter days left'),
    daysFeature(LITTER_FEATURES.DEODORANT_DAYS, 'Deodorant days left'),
    counterFeature(LITTER_FEATURES.CLEAN_COUNT, 'Cleanings'),
    textFeature(LITTER_FEATURES.ALERT, 'Alert'),
  );
  if (profile.climate) {
    list.push(
      temperatureFeature(LITTER_FEATURES.TEMPERATURE, 'Temperature'),
      humidityFeature(LITTER_FEATURES.HUMIDITY, 'Humidity'),
    );
  }
  return list;
}

function cleanCount(detail) {
  const total = toNumber(detail.totalCleanTimes);
  if (total !== undefined) {
    return total;
  }
  const induction = toNumber(detail.inductionTimes);
  const manual = toNumber(detail.manualTimes);
  if (induction === undefined && manual === undefined) {
    return undefined;
  }
  return (induction ?? 0) + (manual ?? 0);
}

// The waste bin full flag only shows up in the error list of some models.
function wasteBinFull(detail) {
  const errors = Array.isArray(detail.deviceErrorList) ? detail.deviceErrorList : [];
  return errors.some((error) => String(error?.errkey ?? '').includes('garbage_tobe_full'));
}

function snapshot(profile, detail, raw) {
  const code = String(detail.workStatus ?? '').trim();
  const status = WORK_STATUS[code];
  const modeCode = String(detail.workModel ?? '').trim();
  const mode = profile.modes?.[modeCode];
  let alert = alertText(detail.currentMessage, detail.currentError, raw.currentErrorMessage);
  if (!alert && wasteBinFull(detail)) {
    alert = 'Waste bin full';
  }
  const values = {
    [LITTER_FEATURES.STATUS]: { text: status?.text ?? (code || 'Unknown') },
    [LITTER_FEATURES.LITTER_DAYS]: toNumber(detail.litterCountdown),
    [LITTER_FEATURES.DEODORANT_DAYS]: toNumber(detail.deodorantCountdown),
    [LITTER_FEATURES.CLEAN_COUNT]: cleanCount(detail),
    [LITTER_FEATURES.ALERT]: { text: alert || 'OK' },
  };
  if (profile.clean) {
    values[LITTER_FEATURES.CLEANING] = code === '01' ? 1 : 0;
  }
  if (mode) {
    values[LITTER_FEATURES.MODE] = { text: modeCode };
  }
  if (profile.climate) {
    values[LITTER_FEATURES.TEMPERATURE] = toNumber(detail.temperature);
    values[LITTER_FEATURES.HUMIDITY] = toNumber(detail.humidity);
  }
  return {
    online: isOnline(detail, raw),
    alert,
    busy: code === '01',
    statusLabel: status?.label ?? (code ? code : TEXTS.unknown),
    modeLabel: mode?.label,
    values,
  };
}

export const litterBox = {
  key: 'litter-box',
  icon: 'trash-2',
  profiles: PROFILES,
  features,
  snapshot,
  // Live tiles of the dashboard widget, in display order.
  tiles: [
    { feature: LITTER_FEATURES.LITTER_DAYS, label: TEXTS.litter, icon: 'calendar' },
    { feature: LITTER_FEATURES.DEODORANT_DAYS, label: TEXTS.deodorant, icon: 'wind' },
    { feature: LITTER_FEATURES.CLEAN_COUNT, label: TEXTS.cleanings, icon: 'refresh-cw' },
  ],

  canClean: (profile) => Boolean(profile.clean),

  async clean(client, entry, on) {
    if (!entry.profile.clean) {
      throw new Error(`${entry.profile.label} cannot be controlled from Gladys`);
    }
    const { path, params } = entry.profile.clean(on);
    await client.command(path, { ...params, deviceId: entry.raw.id });
  },

  async setValue(client, entry, featureKey, value) {
    if (featureKey === LITTER_FEATURES.CLEANING) {
      await this.clean(client, entry, Number(value) === 1);
      return undefined;
    }
    if (featureKey === LITTER_FEATURES.MODE && entry.profile.modePath) {
      const code = String(value);
      if (!entry.profile.modes[code]) {
        throw new Error(`Unknown mode "${code}"`);
      }
      await client.command(entry.profile.modePath, { workModel: code, deviceId: entry.raw.id });
      return undefined;
    }
    throw new Error(`Feature "${featureKey}" is read-only`);
  },
};
