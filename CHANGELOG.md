# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.1.0] - 2026-12-03

### Added

- First version of the Catlink integration, created from the Gladys JavaScript template.
- Catlink cloud connection with the phone number and password of the account (automatic server region, signed requests, encrypted password, session token kept in `/data`).
- Self-cleaning litter boxes (Scooper SE / Pro, Scooper C1, Open-X C08, Scooper Pro Ultra read-only): state, cleaning switch, mode, litter and deodorant days left, cleanings, alert, temperature and humidity (Scooper Pro).
- Feeders: state, "dispense a portion" switch, alert.
- PurePro water fountains: state, mode, water level, filter life, water temperature, alert.
- Cloud / unreachable connection badge on every device.
- Scene triggers: new activity, new alert, device offline or back online.
- Scene actions: clean the litter box, dispense food, refresh the devices.
- Dashboard widget "Catlink devices", with clean, pause and feed shortcuts.
- "Test the connection" button in the configuration screen.
- Manifest and documentation in English, French, German and Spanish.

### Changed

- `@gladysassistant/integration-sdk` checked at its latest version (0.16.1).

### Removed

- Example devices, weather driver and their tests, inherited from the template.

[Unreleased]: https://github.com/prohand/gladys-catlink/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/prohand/gladys-catlink/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-catlink/releases/tag/v1.1.0
