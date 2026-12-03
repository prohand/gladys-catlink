// -----------------------------------------------------------------------------
// Device registry.
//
// A Catlink account lists devices of several kinds; each kind lives in its own
// file and exposes the same shape:
//   - key                    : the `type` of gladys.externalIds (forever)
//   - icon                   : Feather icon of the dashboard widget rows
//   - profiles               : per Catlink `deviceType` (endpoints, modes...)
//   - features(profile)      : the feature specs published to Gladys
//   - snapshot(profile, detail, raw): what the device says right now
//     ({ online, alert, busy, statusLabel, modeLabel, values })
//   - tiles                  : live tiles of the dashboard widget
//   - setValue(client, entry, featureKey, value): run a Gladys command
// -----------------------------------------------------------------------------

import { litterBox } from './litterBox.js';
import { feeder } from './feeder.js';
import { fountain } from './fountain.js';

export const DEVICE_KINDS = [litterBox, feeder, fountain];

// Scene trigger keys the service fires (src/service.js): each one must be
// declared in the manifest `scene_triggers`, checked by the tests.
export const SCENE_TRIGGERS = {
  ACTIVITY: 'activity_logged',
  ALERT: 'alert_raised',
  CONNECTION: 'connection_changed',
};
export const SCENE_TRIGGER_KEYS = Object.values(SCENE_TRIGGERS);

/** The kind and profile of a Catlink `deviceType`, or null when unsupported. */
export function resolveKind(deviceType) {
  for (const kind of DEVICE_KINDS) {
    const profile = kind.profiles[deviceType];
    if (profile) {
      return { kind, profile };
    }
  }
  return null;
}

/** The ids of a Catlink device in Gladys: its cloud id is the platform id. */
export function deviceIds(gladys, kind, catlinkId) {
  return gladys.externalIds(kind.key, String(catlinkId));
}

/**
 * The discovery payload of one Catlink device.
 * @param {object} gladys SDK client
 * @param {{ raw: object, kind: object, profile: object }} entry
 */
export function buildDevice(gladys, { raw, kind, profile }) {
  const ids = deviceIds(gladys, kind, raw.id);
  const name = String(raw.deviceName || '').trim() || `Catlink ${profile.label}`;
  return {
    name,
    external_id: ids.device,
    model: raw.model ? String(raw.model) : profile.label,
    // The service refreshes every device from one account-wide request on
    // its own timer (one cloud call for the list, not one per device):
    // Gladys has nothing to poll.
    should_poll: false,
    features: kind.features(profile).map(({ key, ...feature }) => ({
      ...feature,
      external_id: ids.feature(key),
    })),
    params: [{ name: 'catlink_type', value: String(raw.deviceType) }],
  };
}

/**
 * The states of a snapshot, in the publishStates format. A value the cloud
 * did not report (undefined) is skipped rather than published as 0.
 */
export function buildStates(ids, snapshot) {
  const states = [];
  for (const [key, value] of Object.entries(snapshot.values)) {
    if (value === undefined || value === null) {
      continue;
    }
    const state = { device_feature_external_id: ids.feature(key) };
    if (typeof value === 'object') {
      state.text = value.text;
    } else {
      state.state = value;
    }
    states.push(state);
  }
  return states;
}
