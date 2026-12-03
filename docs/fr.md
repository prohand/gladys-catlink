# Catlink

Pilotez vos litières autonettoyantes, distributeurs de croquettes et fontaines à eau Catlink depuis Gladys Assistant. L'intégration passe par le cloud Catlink, comme l'application mobile Catlink : une connexion Internet est nécessaire.

## Appareils pris en charge

| Appareil                               | Dans Gladys                                                                                                                   |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Scooper SE / Pro (`SCOOPER`)           | état, nettoyage (marche/arrêt), mode, jours de litière et de désodorisant restants, nettoyages, alerte, température, humidité |
| Scooper C1 (`LITTER_BOX_599`)          | état, nettoyage (marche/arrêt), mode, jours de litière et de désodorisant restants, nettoyages, alerte                        |
| Open-X / C08 (`C08`)                   | état, nettoyage (marche/arrêt), mode, jours de litière et de désodorisant restants, nettoyages, alerte                        |
| Scooper Pro Ultra (`VISUAL_PRO_ULTRA`) | lecture seule : jours de litière et de désodorisant restants, nettoyages, alerte                                              |
| Distributeurs (`FEEDER`)               | état, bouton « distribuer une portion », alerte ; croquettes restantes dans la gamelle dans le widget                         |
| Fontaine PurePro (`PUREPRO`)           | état, mode (continu, éco, intelligent), niveau d'eau, durée de vie du filtre, température de l'eau, alerte                    |

Les autres appareils Catlink sont ignorés (les logs indiquent leur type) : ouvrez une issue pour les demander.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Catlink** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Catlink ne garde **qu'une session par compte** : chaque connexion depuis Gladys déconnecte l'application mobile, et inversement. Créez un second compte Catlink, partagez-lui vos appareils depuis l'application (réglages de l'appareil → partager), et utilisez ce second compte dans Gladys.

Dans l'onglet **Configuration** de l'intégration :

- **Indicatif téléphonique du pays** : chiffres seulement, par exemple `33` pour la France, `32` pour la Belgique, `41` pour la Suisse.
- **Numéro de téléphone** : le numéro du compte Catlink, sans l'indicatif du pays (`612345678` ou `0612345678`).
- **Mot de passe** : le mot de passe du compte Catlink. Il est envoyé chiffré, et jamais écrit dans les logs.
- **Région du serveur** : laissez **Automatique**, l'intégration trouve le serveur de votre compte.
- **Intervalle de rafraîchissement** : fréquence de lecture des appareils, en secondes (120 par défaut, 60 minimum).

Enregistrez, puis cliquez sur **Tester la connexion** : le message indique le nombre d'appareils trouvés. Les appareils apparaissent ensuite dans l'onglet **Découverte** : ajoutez ceux que vous voulez. Le jeton de session est conservé dans le volume de l'intégration : un redémarrage ne se reconnecte pas.

## Utilisation

Les fonctionnalités des appareils portent leur nom anglais dans Gladys.

- L'interrupteur **Cleaning** (nettoyage) d'une litière lance (marche) ou met en pause (arrêt) un cycle de nettoyage.
- La liste **Mode** change le mode d'une litière (automatique, manuel, programmé…) ou d'une fontaine.
- L'interrupteur **Dispense a portion** (distribuer une portion) d'un distributeur distribue une portion, puis revient tout seul sur arrêt.
- La fonctionnalité **Alert** (alerte) affiche l'alerte en cours de l'appareil (bac plein, blocage, manque de croquettes…), ou `OK`.
- Le badge de connexion de chaque appareil indique **cloud**, ou **injoignable** quand l'appareil ou le cloud Catlink est hors ligne.

## Scènes et tableaux de bord

**Déclencheurs** (éditeur de scènes → « Catlink »), chacun peut être limité à un appareil :

- **Nouvelle activité Catlink** : une nouvelle entrée dans l'historique d'un appareil (passage d'un chat, nettoyage, repas, boisson…). Variables : `event`, `time`, `details` (par exemple le nom et le poids du chat).
- **Alerte Catlink** : un appareil signale une nouvelle alerte. Variable : `message`.
- **Appareil Catlink hors ligne ou revenu** : filtre sur « Hors ligne » ou « De retour en ligne ». Variable : `state` (`offline` ou `online`).

Rien n'est déclenché pour ce qui existait déjà au démarrage de l'intégration.

**Actions** :

- **Nettoyer la litière** : lance ou met en pause le nettoyage. Sortie : `success`.
- **Distribuer des croquettes** : 1 à 10 portions d'un distributeur. Sortie : `portions`.
- **Actualiser les appareils Catlink** : relit tout de suite chaque appareil, par exemple avant une condition. Sorties : `device_count`, `alert_count`.

**Widget de tableau de bord « Appareils Catlink »** : sans appareil choisi, une ligne par appareil (état, alerte, hors ligne en rouge) et un bouton d'actualisation. Avec un appareil choisi dans les réglages du widget : ses valeurs en direct (jours de litière et de désodorisant, nettoyages, ou niveau d'eau, filtre et température, ou croquettes restantes), son état, son mode, son alerte et sa connexion, et les raccourcis **Nettoyer** / **Pause** ou **Nourrir**.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-catlink/issues). Cette intégration n'est pas affiliée à Catlink.
