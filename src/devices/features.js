// -----------------------------------------------------------------------------
// Feature builders shared by the device kinds.
//
// Every feature carries `name`, `min`, `max`, `read_only` and `has_feedback`:
// Gladys stores them NOT NULL (see CLAUDE.md). A text feature has no range,
// hence min 0 / max 0. The feature `key` becomes the end of the feature
// external_id: it is forever, never rename one.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';

export const textFeature = (key, name) => ({
  key,
  name,
  category: DEVICE_FEATURE_CATEGORIES.TEXT,
  type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
  min: 0,
  max: 0,
  read_only: true,
  has_feedback: false,
  keep_history: false,
});

// A choice among the modes of THIS model (no generic value set describes a
// litter box mode): the options are declared per device, the state is the
// selected option value, sent back as a string by onSetValue.
export const selectFeature = (key, name, options) => ({
  key,
  name,
  category: DEVICE_FEATURE_CATEGORIES.TEXT,
  type: DEVICE_FEATURE_TYPES.TEXT.SELECT,
  min: 0,
  max: 0,
  read_only: false,
  has_feedback: true,
  keep_history: false,
  supported_options: Object.entries(options).map(([value, label], index) => ({
    value,
    label,
    sort_order: index,
  })),
});

export const switchFeature = (key, name, { hasFeedback = true } = {}) => ({
  key,
  name,
  category: DEVICE_FEATURE_CATEGORIES.SWITCH,
  type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
  min: 0,
  max: 1,
  read_only: false,
  has_feedback: hasFeedback,
  keep_history: true,
});

export const daysFeature = (key, name) => ({
  key,
  name,
  category: DEVICE_FEATURE_CATEGORIES.DURATION,
  type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
  unit: DEVICE_FEATURE_UNITS.DAYS,
  min: 0,
  max: 365,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

export const counterFeature = (key, name) => ({
  key,
  name,
  category: DEVICE_FEATURE_CATEGORIES.COUNTER_SENSOR,
  type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
  min: 0,
  max: 1_000_000,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

export const temperatureFeature = (key, name, { min = -20, max = 60 } = {}) => ({
  key,
  name,
  category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
  type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
  unit: DEVICE_FEATURE_UNITS.CELSIUS,
  min,
  max,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

export const humidityFeature = (key, name) => ({
  key,
  name,
  category: DEVICE_FEATURE_CATEGORIES.HUMIDITY_SENSOR,
  type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
  unit: DEVICE_FEATURE_UNITS.PERCENT,
  min: 0,
  max: 100,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

export const waterLevelFeature = (key, name) => ({
  key,
  name,
  category: DEVICE_FEATURE_CATEGORIES.LEVEL_SENSOR,
  type: DEVICE_FEATURE_TYPES.LEVEL_SENSOR.LIQUID_LEVEL_PERCENT,
  unit: DEVICE_FEATURE_UNITS.PERCENT,
  min: 0,
  max: 100,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

export const lifeRemainingFeature = (key, name) => ({
  key,
  name,
  category: DEVICE_FEATURE_CATEGORIES.MAINTENANCE,
  type: DEVICE_FEATURE_TYPES.MAINTENANCE.LIFE_REMAINING,
  unit: DEVICE_FEATURE_UNITS.PERCENT,
  min: 0,
  max: 100,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

/** A finite number from an API value ("12", 12, "12.5"), or undefined. */
export function toNumber(value) {
  if (value === null || value === undefined || value === '') {
    return undefined;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

// Messages some models report while everything is fine.
const NOT_AN_ALERT = /^(device online|normal( operation)?|ok|none)$/i;

/** The alert text of a device, or '' when there is none. */
export function alertText(...candidates) {
  for (const candidate of candidates) {
    const text = typeof candidate === 'string' ? candidate.trim() : '';
    if (text && !NOT_AN_ALERT.test(text)) {
      return text;
    }
  }
  return '';
}

/** Online flag of a device, from the detail first, then the list entry. */
export function isOnline(detail, raw) {
  for (const source of [detail, raw]) {
    if (typeof source?.online === 'boolean') {
      return source.online;
    }
    if (typeof source?.onlineStatus === 'string') {
      return source.onlineStatus.toUpperCase() === 'ONLINE';
    }
  }
  // Nothing says otherwise and the cloud answered: assume online.
  return true;
}
