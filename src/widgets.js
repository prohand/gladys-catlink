// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`, SDK v0.14+, Gladys 5.1+).
//
// `catlink_devices` shows the Catlink devices of the account:
//   - without a chosen device: one status row per device (state, alert,
//     offline) and a refresh button;
//   - with a chosen device (widget setting `device`): its live tiles (litter
//     and deodorant days, water level...), its state, mode, alert and
//     connection, and its shortcuts (clean / pause, feed).
// The content is declarative (core vocabulary): no HTML, no CSS.
// -----------------------------------------------------------------------------

import {
  createLogger,
  WIDGET_BUTTON_STYLES,
  WIDGET_COLORS,
} from '@gladysassistant/integration-sdk';
import { TEXTS, truncate } from './i18n.js';
import { DEVICES_WIDGET } from './service.js';

const logger = createLogger({ name: 'widgets' });

export { DEVICES_WIDGET };

// Keys of the `button` actions the content declares.
export const WIDGET_ACTIONS = {
  REFRESH: 'refresh',
  CLEAN: 'clean',
  PAUSE: 'pause',
  FEED: 'feed',
};

// Status rows hold 10 items at most.
const MAX_ROWS = 10;

function colorOf(snapshot) {
  if (!snapshot) {
    return WIDGET_COLORS.NEUTRAL;
  }
  if (!snapshot.online) {
    return WIDGET_COLORS.DANGER;
  }
  if (snapshot.alert) {
    return WIDGET_COLORS.WARNING;
  }
  return snapshot.busy ? WIDGET_COLORS.INFO : WIDGET_COLORS.SUCCESS;
}

function stateOf(snapshot) {
  if (!snapshot) {
    return TEXTS.unknown;
  }
  if (!snapshot.online) {
    return TEXTS.offline;
  }
  if (snapshot.alert) {
    return truncate(snapshot.alert, 40);
  }
  return truncate(snapshot.statusLabel, 40);
}

const refreshButton = {
  type: 'button',
  label: TEXTS.refresh,
  icon: 'refresh-cw',
  style: WIDGET_BUTTON_STYLES.SECONDARY,
  action: { key: WIDGET_ACTIONS.REFRESH },
};

function overview(service) {
  const entries = [...service.entries.values()];
  if (entries.length === 0) {
    return [{ type: 'text', variant: 'body', text: TEXTS.noDevice }, refreshButton];
  }
  return [
    {
      type: 'status',
      items: entries.slice(0, MAX_ROWS).map((entry) => ({
        label: truncate(entry.raw.deviceName || entry.profile.label, 40),
        icon: entry.kind.icon,
        value: stateOf(entry.snapshot),
        color: colorOf(entry.snapshot),
      })),
    },
    refreshButton,
  ];
}

function deviceView(entry) {
  const { kind, ids, snapshot } = entry;
  const components = kind.tiles.map((tile) => ({
    type: 'value',
    label: tile.label,
    icon: tile.icon,
    device_feature: ids.feature(tile.feature),
  }));
  if (snapshot?.foodWeight !== undefined) {
    components.push({
      type: 'value',
      label: TEXTS.foodInBowl,
      icon: 'coffee',
      value: snapshot.foodWeight,
      unit: 'g',
    });
  }
  const items = [
    {
      label: TEXTS.state,
      icon: 'activity',
      value: snapshot ? truncate(snapshot.statusLabel, 40) : TEXTS.unknown,
      color: colorOf(snapshot && { ...snapshot, alert: '' }),
    },
  ];
  if (snapshot?.modeLabel) {
    items.push({
      label: TEXTS.mode,
      icon: 'sliders',
      value: snapshot.modeLabel,
      color: WIDGET_COLORS.NEUTRAL,
    });
  }
  items.push(
    {
      label: TEXTS.alert,
      icon: 'alert-triangle',
      value: snapshot?.alert ? truncate(snapshot.alert, 40) : TEXTS.noAlert,
      color: snapshot?.alert ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS,
    },
    {
      label: TEXTS.connection,
      icon: 'wifi',
      value: snapshot?.online === false ? TEXTS.offline : TEXTS.online,
      color: snapshot?.online === false ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
    },
  );
  components.push({ type: 'status', items });

  // `params` are declared here and sent back as-is: never user input.
  const params = { device: ids.device };
  if (kind.canClean?.(entry.profile)) {
    components.push(
      {
        type: 'button',
        label: TEXTS.clean,
        icon: 'play',
        style: WIDGET_BUTTON_STYLES.PRIMARY,
        action: { key: WIDGET_ACTIONS.CLEAN, params },
      },
      {
        type: 'button',
        label: TEXTS.pause,
        icon: 'pause',
        style: WIDGET_BUTTON_STYLES.SECONDARY,
        action: { key: WIDGET_ACTIONS.PAUSE, params },
      },
    );
  }
  if (kind.canFeed?.(entry.profile)) {
    components.push({
      type: 'button',
      label: TEXTS.feed,
      icon: 'coffee',
      style: WIDGET_BUTTON_STYLES.PRIMARY,
      action: { key: WIDGET_ACTIONS.FEED, params: { ...params, portions: 1 } },
    });
  }
  components.push(refreshButton);
  return components;
}

export const WIDGETS = {
  [DEVICES_WIDGET]: {
    async get(service, { settings = {} } = {}) {
      logger.debug(`onWidgetGet <- ${DEVICES_WIDGET}`);
      let components;
      if (settings.device) {
        const entry = service.findEntry(settings.device);
        components = entry
          ? deviceView(entry)
          : [{ type: 'text', variant: 'body', text: TEXTS.deviceNotFound }, refreshButton];
      } else {
        components = overview(service);
      }
      // The service nudges the widget after every refresh that changed
      // something: the TTL is only a safety net.
      return { ttl_seconds: 300, components };
    },

    // Resolve a short toast (≤ 200 characters). Throwing shows the error.
    async action(service, { actionKey, params = {} }) {
      logger.info(`onWidgetAction <- ${DEVICES_WIDGET}.${actionKey}`);
      switch (actionKey) {
        case WIDGET_ACTIONS.REFRESH:
          await service.refresh();
          return TEXTS.refreshed;
        case WIDGET_ACTIONS.CLEAN:
          await service.clean(params.device, true);
          return TEXTS.cleaningStarted;
        case WIDGET_ACTIONS.PAUSE:
          await service.clean(params.device, false);
          return TEXTS.cleaningPaused;
        case WIDGET_ACTIONS.FEED:
          await service.feed(params.device, params.portions ?? 1);
          return TEXTS.foodDispensed;
        default:
          throw new Error(`Unknown widget action: ${actionKey}`);
      }
    },
  },
};
