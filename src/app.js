// -----------------------------------------------------------------------------
// SDK wiring: every handler, registered before connect(). Kept apart from
// index.js so the tests run the whole integration against the SDK's fake
// Gladys (with a fake Catlink cloud).
// -----------------------------------------------------------------------------

import { logger } from '@gladysassistant/integration-sdk';
import { CatlinkAuthError } from './catlink/api.js';
import { CatlinkService } from './service.js';
import { SCENE_ACTIONS } from './scenes.js';
import { WIDGETS } from './widgets.js';
import { format } from './i18n.js';

const TEST_OK = {
  en: 'Connected to Catlink: {count} device(s) found.',
  fr: 'Connecté à Catlink : {count} appareil(s) trouvé(s).',
  de: 'Mit Catlink verbunden: {count} Gerät(e) gefunden.',
  es: 'Conectado a Catlink: {count} dispositivo(s) encontrado(s).',
};
const TEST_AUTH = {
  en: 'Catlink refused the phone number or the password.',
  fr: 'Catlink a refusé le numéro de téléphone ou le mot de passe.',
  de: 'Catlink hat die Telefonnummer oder das Passwort abgelehnt.',
  es: 'Catlink rechazó el número de teléfono o la contraseña.',
};
const TEST_FAILED = {
  en: 'The Catlink cloud did not answer: {error}',
  fr: "Le cloud Catlink n'a pas répondu : {error}",
  de: 'Die Catlink-Cloud hat nicht geantwortet: {error}',
  es: 'La nube de Catlink no respondió: {error}',
};

/**
 * Register every handler of the integration.
 * @param {object} gladys SDK client (real or fake)
 * @param {object} [options] forwarded to CatlinkService (createClient)
 * @returns {CatlinkService}
 */
export function registerHandlers(gladys, options = {}) {
  const service = new CatlinkService(gladys, options);

  // Discovery: re-read the account and publish its devices.
  gladys.onScanRequest(async () => {
    logger.info('onScanRequest -> refreshing the Catlink devices');
    await service.refresh({ publishDevices: true });
  });

  // A command on a feature (cleaning switch, mode, feed...).
  gladys.onSetValue(async (device, feature, value) => {
    logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
    await service.setValue(device, feature, value);
  });

  // Configuration screen button.
  gladys.onAction('test_connection', async () => {
    try {
      const { devices } = await service.testConnection();
      return format(TEST_OK, { count: devices });
    } catch (err) {
      if (err instanceof CatlinkAuthError) {
        return TEST_AUTH;
      }
      return format(TEST_FAILED, { error: err.message.slice(0, 120) });
    }
  });

  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(key, (fields) => handler(service, { fields }));
  }

  for (const [key, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(key, (request) => widget.get(service, request));
    gladys.onWidgetAction(key, (actionKey, params, { settings } = {}) =>
      widget.action(service, { actionKey, params, settings }),
    );
  }

  gladys.onConfigUpdated(async (config) => {
    logger.info('onConfigUpdated -> new configuration received');
    service.configure(config);
    service.start();
  });

  gladys.on('connected', async () => {
    try {
      service.configure(await gladys.getConfig());
      service.start();
    } catch (err) {
      logger.error('Post-connection initialization failed', err);
    }
  });

  gladys.on('disconnected', () => service.stop());

  return service;
}
