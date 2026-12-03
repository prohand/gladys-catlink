// -----------------------------------------------------------------------------
// Catlink service: the link between the Catlink cloud and Gladys.
//
// One refresh = the device list of the account, then the detail (and the
// recent activity log) of every supported device. From there it publishes:
//   - the discovered devices, when the list changed;
//   - the feature states (only the changed ones, see publishChangedStates);
//   - the transport badge of each device (cloud, or unreachable when the
//     device or the cloud is offline);
//   - the scene events: a new activity in the log, a new alert, a device
//     going offline or back online. Never on the first observation of a
//     device, so a restart does not replay what was already there.
//
// The refresh runs on its own timer (`poll_frequency` seconds), not on
// Gladys' per-device polling: one list request serves all the devices.
// -----------------------------------------------------------------------------

import { createLogger, DEVICE_TRANSPORTS } from '@gladysassistant/integration-sdk';
import { CatlinkAuthError, CatlinkClient } from './catlink/api.js';
import { createFileSession } from './catlink/session.js';
import { credentialsKey, normalizeConfig } from './config.js';
import {
  SCENE_TRIGGERS,
  buildDevice,
  buildStates,
  deviceIds,
  resolveKind,
} from './devices/index.js';
import { TEXTS } from './i18n.js';

const logger = createLogger({ name: 'catlink' });

// Key of the dashboard widget (manifest `widgets`), nudged when a device changed.
export const DEVICES_WIDGET = 'catlink_devices';

// Re-send an unchanged value every 30 minutes, so it stays recently dated.
const STATE_HEARTBEAT_MS = 30 * 60 * 1000;

// At most this many activity events per device and refresh: a log the
// service has not seen for a long time is not a burst of new events.
const MAX_ACTIVITY_EVENTS = 3;

const logKey = (log) =>
  JSON.stringify([log?.time, log?.event, log?.firstSection, log?.secondSection]);

const logDetails = (log) =>
  [log?.firstSection, log?.secondSection]
    .filter((part) => part !== undefined && part !== null && String(part).trim() !== '')
    .join(' ')
    .trim();

export class CatlinkService {
  /**
   * @param {object} gladys SDK client
   * @param {object} [options]
   * @param {(config: object) => CatlinkClient} [options.createClient]
   */
  constructor(gladys, { createClient } = {}) {
    this.gladys = gladys;
    this.createClient =
      createClient ??
      ((config) =>
        new CatlinkClient({
          phoneCode: config.phone_code,
          phone: config.phone,
          password: config.password,
          region: config.region,
          session: createFileSession(),
        }));
    this.config = normalizeConfig();
    this.client = null;
    this.clientKey = null;
    // Catlink devices by Gladys device external_id.
    this.entries = new Map();
    this.publishedSignature = null;
    this.unsupported = new Set();
    this.lastError = null;
    this.connected = null;
    this.timer = null;
    this.generation = 0;
    this.queue = Promise.resolve();
  }

  /** Apply a (new) configuration. A credentials change means a new login. */
  configure(rawConfig) {
    this.config = normalizeConfig(rawConfig);
    const key = credentialsKey(this.config);
    if (key !== this.clientKey) {
      this.clientKey = key;
      this.client = this.createClient(this.config);
      this.entries.clear();
      this.publishedSignature = null;
      this.connected = null;
    }
    return this.config;
  }

  get isConfigured() {
    return Boolean(this.client?.hasCredentials);
  }

  // --- Refresh loop ----------------------------------------------------------

  start() {
    this.stop();
    // A loop belongs to one start(): a refresh still running when stop() is
    // called must not re-arm the timer.
    const generation = this.generation;
    const loop = async () => {
      await this.refresh().catch(() => {});
      if (generation === this.generation) {
        this.timer = setTimeout(loop, this.config.poll_frequency * 1000);
        this.timer.unref?.();
      }
    };
    this.timer = setTimeout(loop, 0);
    this.timer.unref?.();
  }

  stop() {
    this.generation += 1;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /**
   * Refresh everything. Calls are serialized: a refresh asked while another
   * runs (a command, the widget button) starts right after it.
   * @param {{ publishDevices?: boolean }} [options] publish the discovered
   *   devices even when the list did not change (scan request)
   */
  refresh(options = {}) {
    const run = this.queue.catch(() => {}).then(() => this.doRefresh(options));
    this.queue = run;
    return run;
  }

  async doRefresh({ publishDevices = false } = {}) {
    if (!this.isConfigured) {
      await this.setConnected(false, TEXTS.notConfigured);
      if (publishDevices) {
        await this.gladys.publishDiscoveredDevices([]);
      }
      return { devices: 0, alerts: 0 };
    }
    const changes = [];
    await this.cloud(async () => this.syncEntries(await this.client.listDevices()));
    await this.publishDevices(publishDevices);
    for (const entry of this.entries.values()) {
      changes.push(await this.cloud(() => this.refreshEntry(entry)));
    }
    await this.publishStates();
    await this.publishTransports();
    await this.setConnected(true);
    if (changes.some(Boolean)) {
      this.gladys.requestWidgetRefresh(DEVICES_WIDGET);
    }
    return {
      devices: this.entries.size,
      alerts: [...this.entries.values()].filter((entry) => entry.snapshot?.alert).length,
    };
  }

  // Keep one entry per supported device of the list, in the list order.
  syncEntries(list) {
    const next = new Map();
    for (const raw of list) {
      if (!raw?.id) {
        continue;
      }
      const resolved = resolveKind(raw.deviceType);
      if (!resolved) {
        if (!this.unsupported.has(raw.deviceType)) {
          this.unsupported.add(raw.deviceType);
          logger.warn(`Catlink device type "${raw.deviceType}" is not supported yet, skipped`);
        }
        continue;
      }
      const ids = deviceIds(this.gladys, resolved.kind, raw.id);
      const previous = this.entries.get(ids.device);
      next.set(ids.device, {
        ...(previous ?? { snapshot: null, logKeys: null }),
        ...resolved,
        ids,
        raw,
      });
    }
    this.entries = next;
  }

  async publishDevices(force) {
    const devices = [...this.entries.values()].map((entry) => buildDevice(this.gladys, entry));
    const signature = JSON.stringify(devices);
    if (force || signature !== this.publishedSignature) {
      await this.gladys.publishDiscoveredDevices(devices);
      this.publishedSignature = signature;
    }
  }

  /**
   * Read one device and fire its scene events. Resolves true when something
   * the widget shows changed.
   */
  async refreshEntry(entry) {
    const { kind, profile, raw } = entry;
    let detail;
    try {
      detail = await this.client.getDeviceInfo(profile.detailPath, raw.id);
    } catch (err) {
      if (err instanceof CatlinkAuthError) {
        throw err;
      }
      logger.warn(`Could not read ${raw.deviceName ?? raw.id}: ${err.message}`);
      return false;
    }
    const previous = entry.snapshot;
    const snapshot = kind.snapshot(profile, detail ?? {}, raw);
    entry.snapshot = snapshot;

    if (previous) {
      if (previous.online !== snapshot.online) {
        await this.fireEvent(SCENE_TRIGGERS.CONNECTION, {
          device: entry.ids.device,
          state: snapshot.online ? 'online' : 'offline',
        });
      }
      if (snapshot.alert && snapshot.alert !== previous.alert) {
        await this.fireEvent(SCENE_TRIGGERS.ALERT, {
          device: entry.ids.device,
          message: snapshot.alert.slice(0, 1000),
        });
      }
    }
    await this.refreshLogs(entry);
    return JSON.stringify(previous) !== JSON.stringify(snapshot);
  }

  async refreshLogs(entry) {
    const { profile, raw } = entry;
    if (!profile.logs) {
      return;
    }
    let logs;
    try {
      logs = await this.client.getLogs(profile.logs.path, profile.logs.key, raw.id);
    } catch (err) {
      logger.debug(`Could not read the activity of ${raw.id}: ${err.message}`);
      return;
    }
    const keys = logs.map(logKey);
    if (entry.logKeys) {
      const known = new Set(entry.logKeys);
      // The log lists the most recent entry first: fire the new ones oldest
      // first, so the scenes see them in order.
      const fresh = logs.filter((log) => !known.has(logKey(log)));
      for (const log of fresh.slice(0, MAX_ACTIVITY_EVENTS).reverse()) {
        await this.fireEvent(SCENE_TRIGGERS.ACTIVITY, {
          device: entry.ids.device,
          event: String(log?.event ?? '').slice(0, 1000),
          time: String(log?.time ?? '').slice(0, 100),
          details: logDetails(log).slice(0, 1000),
        });
      }
    }
    entry.logKeys = keys;
  }

  async fireEvent(key, data) {
    try {
      await this.gladys.publishSceneEvent(key, data);
    } catch (err) {
      logger.warn(`Scene event ${key} refused: ${err.message}`);
    }
  }

  async publishStates() {
    const states = [...this.entries.values()]
      .filter((entry) => entry.snapshot)
      .flatMap((entry) => buildStates(entry.ids, entry.snapshot));
    if (states.length > 0) {
      await this.gladys.publishChangedStates(states, { heartbeat: STATE_HEARTBEAT_MS });
    }
  }

  async publishTransports({ unreachable = false } = {}) {
    const transports = [...this.entries.values()].map((entry) => ({
      external_id: entry.ids.device,
      transport:
        unreachable || entry.snapshot?.online === false
          ? DEVICE_TRANSPORTS.UNREACHABLE
          : DEVICE_TRANSPORTS.CLOUD,
    }));
    if (transports.length > 0) {
      await this.gladys.publishTransports(transports);
    }
  }

  // Run a cloud step: a failure updates the connection status and the
  // transport badges, then rejects the refresh.
  async cloud(step) {
    try {
      return await step();
    } catch (err) {
      await this.onCloudError(err);
      throw err;
    }
  }

  async onCloudError(err) {
    this.lastError = err;
    if (err instanceof CatlinkAuthError) {
      logger.error(`Catlink login refused: ${err.message}`);
      await this.setConnected(false, TEXTS.authRefused);
    } else {
      logger.warn(`Catlink refresh failed: ${err.message}`);
      await this.setConnected(false, TEXTS.cloudUnreachable);
    }
    await this.publishTransports({ unreachable: true }).catch(() => {});
  }

  // Publish the connection status only when it changes.
  async setConnected(connected, message) {
    const signature = JSON.stringify([connected, message ?? null]);
    if (signature === this.connected) {
      return;
    }
    this.connected = signature;
    await this.gladys.setConnectionStatus(connected, message).catch((err) => {
      this.connected = null;
      logger.warn(`Could not publish the connection status: ${err.message}`);
    });
  }

  // --- Commands --------------------------------------------------------------

  /** The Catlink device behind a Gladys device external_id. */
  findEntry(externalId) {
    return this.entries.get(externalId);
  }

  requireEntry(externalId) {
    const entry = this.findEntry(externalId);
    if (!entry) {
      throw new Error(`Unknown Catlink device: ${externalId}`);
    }
    return entry;
  }

  /** Re-read the devices after a command, without failing the command. */
  async refreshAfterCommand() {
    await this.refresh().catch((err) => logger.warn(`Refresh failed: ${err.message}`));
  }

  async setValue(device, feature, value) {
    const entry = this.requireEntry(device.external_id);
    const prefix = `${entry.ids.device}:`;
    const featureKey = feature.external_id.startsWith(prefix)
      ? feature.external_id.slice(prefix.length)
      : feature.external_id;
    const result = await entry.kind.setValue(this.client, entry, featureKey, value);
    if (result?.reset !== undefined) {
      await this.gladys.publishState(feature.external_id, result.reset);
    }
    await this.refreshAfterCommand();
  }

  async clean(externalId, start = true) {
    const entry = this.requireEntry(externalId);
    if (typeof entry.kind.clean !== 'function') {
      throw new Error(`${entry.raw.deviceName ?? externalId} is not a litter box`);
    }
    await entry.kind.clean(this.client, entry, start);
    await this.refreshAfterCommand();
  }

  async feed(externalId, portions = 1) {
    const entry = this.requireEntry(externalId);
    if (typeof entry.kind.feed !== 'function') {
      throw new Error(`${entry.raw.deviceName ?? externalId} is not a feeder`);
    }
    const count = await entry.kind.feed(this.client, entry, portions);
    await this.refreshAfterCommand();
    return count;
  }

  /** Log in from scratch and list the devices (manifest action). */
  async testConnection() {
    if (!this.isConfigured) {
      throw new CatlinkAuthError('Phone number and password are required');
    }
    await this.client.login();
    return this.refresh({ publishDevices: true });
  }
}
