// -----------------------------------------------------------------------------
// User-facing texts shown by the code (widget contents, action messages,
// connection statuses), in the four languages of the manifest. Gladys picks
// the user's language from these objects; `en` is the mandatory fallback.
//
// Device feature states (text features) stay in English: Gladys stores them
// as plain strings, without a language.
// -----------------------------------------------------------------------------

export const TEXTS = {
  // Device states.
  idle: { en: 'Idle', fr: 'En veille', de: 'Bereit', es: 'En espera' },
  cleaning: { en: 'Cleaning', fr: 'Nettoyage', de: 'Reinigung', es: 'Limpiando' },
  needsReset: {
    en: 'Needs a reset',
    fr: 'Réinitialisation requise',
    de: 'Zurücksetzen nötig',
    es: 'Requiere reinicio',
  },
  dispensing: { en: 'Dispensing', fr: 'Distribution', de: 'Ausgabe', es: 'Dispensando' },
  running: { en: 'Running', fr: 'En marche', de: 'In Betrieb', es: 'En marcha' },
  unknown: { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' },
  offline: { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' },
  online: { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' },
  noAlert: { en: 'None', fr: 'Aucune', de: 'Keine', es: 'Ninguna' },

  // Modes.
  modeAuto: { en: 'Automatic', fr: 'Automatique', de: 'Automatisch', es: 'Automático' },
  modeManual: { en: 'Manual', fr: 'Manuel', de: 'Manuell', es: 'Manual' },
  modeScheduled: { en: 'Scheduled', fr: 'Programmé', de: 'Zeitplan', es: 'Programado' },
  modeEmpty: { en: 'Empty', fr: 'Vidage', de: 'Entleeren', es: 'Vaciado' },
  modeFlowing: { en: 'Flowing', fr: 'Continu', de: 'Durchfluss', es: 'Continuo' },
  modeEco: { en: 'Eco', fr: 'Éco', de: 'Eco', es: 'Eco' },
  modeSmart: { en: 'Smart', fr: 'Intelligent', de: 'Smart', es: 'Inteligente' },

  // Widget labels (tiles ≤ 24 characters, status rows ≤ 40).
  state: { en: 'State', fr: 'État', de: 'Zustand', es: 'Estado' },
  mode: { en: 'Mode', fr: 'Mode', de: 'Modus', es: 'Modo' },
  alert: { en: 'Alert', fr: 'Alerte', de: 'Warnung', es: 'Alerta' },
  connection: { en: 'Connection', fr: 'Connexion', de: 'Verbindung', es: 'Conexión' },
  litter: { en: 'Litter', fr: 'Litière', de: 'Streu', es: 'Arena' },
  deodorant: { en: 'Deodorant', fr: 'Désodorisant', de: 'Deodorant', es: 'Desodorante' },
  cleanings: { en: 'Cleanings', fr: 'Nettoyages', de: 'Reinigungen', es: 'Limpiezas' },
  temperature: { en: 'Temperature', fr: 'Température', de: 'Temperatur', es: 'Temperatura' },
  humidity: { en: 'Humidity', fr: 'Humidité', de: 'Feuchtigkeit', es: 'Humedad' },
  waterLevel: { en: 'Water level', fr: "Niveau d'eau", de: 'Wasserstand', es: 'Nivel de agua' },
  filter: { en: 'Filter', fr: 'Filtre', de: 'Filter', es: 'Filtro' },
  foodInBowl: { en: 'Food in bowl', fr: 'Croquettes', de: 'Futter im Napf', es: 'Comida' },

  // Widget buttons (≤ 24 characters).
  clean: { en: 'Clean', fr: 'Nettoyer', de: 'Reinigen', es: 'Limpiar' },
  pause: { en: 'Pause', fr: 'Pause', de: 'Pause', es: 'Pausa' },
  feed: { en: 'Feed', fr: 'Nourrir', de: 'Füttern', es: 'Alimentar' },
  refresh: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },

  // Widget empty states.
  noDevice: {
    en: 'No Catlink device yet: check the configuration of the integration.',
    fr: "Aucun appareil Catlink pour l'instant : vérifiez la configuration de l'intégration.",
    de: 'Noch kein Catlink-Gerät: Prüfen Sie die Konfiguration der Integration.',
    es: 'Aún no hay dispositivos Catlink: revise la configuración de la integración.',
  },
  deviceNotFound: {
    en: 'This device is not in the Catlink account any more.',
    fr: "Cet appareil n'est plus dans le compte Catlink.",
    de: 'Dieses Gerät ist nicht mehr im Catlink-Konto.',
    es: 'Este dispositivo ya no está en la cuenta Catlink.',
  },

  // Toasts and action messages.
  cleaningStarted: {
    en: 'Cleaning started.',
    fr: 'Nettoyage lancé.',
    de: 'Reinigung gestartet.',
    es: 'Limpieza iniciada.',
  },
  cleaningPaused: {
    en: 'Cleaning paused.',
    fr: 'Nettoyage mis en pause.',
    de: 'Reinigung angehalten.',
    es: 'Limpieza en pausa.',
  },
  foodDispensed: {
    en: 'Food dispensed.',
    fr: 'Croquettes distribuées.',
    de: 'Futter ausgegeben.',
    es: 'Comida dispensada.',
  },
  refreshed: {
    en: 'Devices refreshed.',
    fr: 'Appareils actualisés.',
    de: 'Geräte aktualisiert.',
    es: 'Dispositivos actualizados.',
  },

  // Connection statuses (Configuration screen).
  notConfigured: {
    en: 'Enter the phone number and the password of your Catlink account.',
    fr: 'Saisissez le numéro de téléphone et le mot de passe de votre compte Catlink.',
    de: 'Geben Sie die Telefonnummer und das Passwort Ihres Catlink-Kontos ein.',
    es: 'Introduzca el número de teléfono y la contraseña de su cuenta Catlink.',
  },
  authRefused: {
    en: 'Catlink refused the phone number or the password.',
    fr: 'Catlink a refusé le numéro de téléphone ou le mot de passe.',
    de: 'Catlink hat die Telefonnummer oder das Passwort abgelehnt.',
    es: 'Catlink rechazó el número de teléfono o la contraseña.',
  },
  cloudUnreachable: {
    en: 'The Catlink cloud cannot be reached, new attempt at the next refresh.',
    fr: 'Le cloud Catlink est injoignable, nouvel essai au prochain rafraîchissement.',
    de: 'Die Catlink-Cloud ist nicht erreichbar, neuer Versuch bei der nächsten Aktualisierung.',
    es: 'No se puede acceder a la nube de Catlink, nuevo intento en la próxima actualización.',
  },
};

/**
 * A text with `{name}` placeholders filled in every language.
 * @param {Record<string, string>} text multi-language object
 * @param {Record<string, string | number>} values
 */
export function format(text, values) {
  return Object.fromEntries(
    Object.entries(text).map(([lang, value]) => [
      lang,
      value.replace(/\{(\w+)\}/g, (match, name) => String(values[name] ?? match)),
    ]),
  );
}

/** Truncate every language of a text (or a plain string) to `max` characters. */
export function truncate(text, max) {
  const cut = (value) => (value.length > max ? `${value.slice(0, max - 1)}…` : value);
  if (typeof text === 'string') {
    return cut(text);
  }
  return Object.fromEntries(Object.entries(text).map(([lang, value]) => [lang, cut(value)]));
}
