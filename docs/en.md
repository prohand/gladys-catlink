# Catlink

Control your Catlink self-cleaning litter boxes, food dispensers and water fountains from Gladys Assistant. The integration talks to the Catlink cloud, like the Catlink mobile app: an Internet connection is needed.

## Supported devices

| Device                                 | In Gladys                                                                                               |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Scooper SE / Pro (`SCOOPER`)           | state, cleaning (on/off), mode, litter and deodorant days left, cleanings, alert, temperature, humidity |
| Scooper C1 (`LITTER_BOX_599`)          | state, cleaning (on/off), mode, litter and deodorant days left, cleanings, alert                        |
| Open-X / C08 (`C08`)                   | state, cleaning (on/off), mode, litter and deodorant days left, cleanings, alert                        |
| Scooper Pro Ultra (`VISUAL_PRO_ULTRA`) | read only: litter and deodorant days left, cleanings, alert                                             |
| Feeders (`FEEDER`)                     | state, "dispense a portion" button, alert; food left in the bowl in the widget                          |
| PurePro fountain (`PUREPRO`)           | state, mode (flowing, eco, smart), water level, filter life, water temperature, alert                   |

Other Catlink devices are ignored (the logs name their type): open an issue to ask for them.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Catlink** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Catlink keeps **a single session per account**: each login from Gladys logs the mobile app out, and the other way round. Create a second Catlink account, share your devices with it from the app (device settings → share), and use this second account in Gladys.

In the **Configuration** tab of the integration:

- **Country calling code**: digits only, for example `33` for France, `32` for Belgium, `41` for Switzerland, `1` for the United States.
- **Phone number**: the number of the Catlink account, without the country calling code (`612345678` or `0612345678`).
- **Password**: the password of the Catlink account. It is sent encrypted, and never written in the logs.
- **Server region**: leave **Automatic**, the integration finds the server of your account.
- **Refresh interval**: how often the devices are read, in seconds (120 by default, 60 minimum).

Save, then click **Test the connection**: the message shows the number of devices found. The devices then appear in the **Discovery** tab: add the ones you want. The session token is kept in the integration volume, so a restart does not log in again.

## Usage

- The **Cleaning** switch of a litter box starts (on) or pauses (off) a cleaning cycle.
- The **Mode** list changes the mode of a litter box (automatic, manual, scheduled…) or of a fountain.
- The **Dispense a portion** switch of a feeder dispenses one portion, then goes back to off by itself.
- The **Alert** feature shows the current alert of the device (waste bin full, jam, food shortage…), or `OK`.
- The connection badge of each device shows **cloud**, or **unreachable** when the device or the Catlink cloud is offline.

## Scenes and dashboards

**Triggers** (scene editor → "Catlink"), each one can be limited to a device:

- **New Catlink activity**: a new entry in the activity log of a device (cat visit, cleaning, meal, drink…). Variables: `event`, `time`, `details` (for example the cat name and weight).
- **Catlink alert**: a device reports a new alert. Variable: `message`.
- **Catlink device offline or back online**: filter on "Offline" or "Back online". Variable: `state` (`offline` or `online`).

Nothing is fired for what was already there when the integration started.

**Actions**:

- **Clean the litter box**: start or pause the cleaning. Output: `success`.
- **Dispense food**: 1 to 10 portions from a feeder. Output: `portions`.
- **Refresh the Catlink devices**: read every device now, for example before a condition. Outputs: `device_count`, `alert_count`.

**Dashboard widget "Catlink devices"**: without a chosen device, one row per device (state, alert, offline in red) and a refresh button. With a device chosen in the widget settings: its live values (litter and deodorant days, cleanings, or water level, filter and temperature, or the food left in the bowl), its state, mode, alert and connection, and the **Clean** / **Pause** or **Feed** shortcuts.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/prohand/gladys-catlink/issues). This integration is not affiliated with Catlink.
