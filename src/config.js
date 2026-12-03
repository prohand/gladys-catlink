// -----------------------------------------------------------------------------
// Integration configuration.
//
// The configuration is filled in by the user in Gladys, from the `config_schema`
// declared in `gladys-assistant-integration.json`. The SDK fetches it
// (`gladys.getConfig()`) and notifies every change (`gladys.onConfigUpdated()`).
// This module provides the defaults and normalizes the received object, so the
// rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

import { REGIONS } from './catlink/api.js';

// Defaults: they MUST match the `default` values of the manifest
// `config_schema` (checked by test/manifest.test.js).
export const DEFAULT_CONFIG = {
  phone_code: '',
  phone: '',
  password: '',
  region: 'auto',
  // Seconds between two refreshes of the Catlink devices.
  poll_frequency: 120,
};

export const MIN_POLL_FREQUENCY = 60;
export const MAX_POLL_FREQUENCY = 3600;

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const pollFrequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  const region = String(raw.region ?? DEFAULT_CONFIG.region);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    phone_code: String(raw.phone_code ?? '').trim(),
    phone: String(raw.phone ?? '').trim(),
    password: String(raw.password ?? ''),
    region: REGIONS.includes(region) ? region : DEFAULT_CONFIG.region,
    // Form values may arrive as strings; keep the refresh within the bounds
    // the manifest declares.
    poll_frequency: Number.isFinite(pollFrequency)
      ? Math.min(MAX_POLL_FREQUENCY, Math.max(MIN_POLL_FREQUENCY, pollFrequency))
      : DEFAULT_CONFIG.poll_frequency,
  };
}

/** What identifies the account: a change means a new login. */
export function credentialsKey(config) {
  return JSON.stringify([config.phone_code, config.phone, config.password, config.region]);
}
