# Catlink

Catlink self-cleaning litter boxes, feeders and water fountains in [Gladys Assistant](https://gladysassistant.com), through the Catlink cloud — a port of the Home Assistant [Catlink integration](https://github.com/hasscc/catlink).

_Litières autonettoyantes, distributeurs de croquettes et fontaines Catlink dans Gladys Assistant._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: in development. Follow the progress in the [issues](https://github.com/prohand/gladys-catlink/issues).

## Install

From Gladys: **Integrations** → external integrations store → **Catlink** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/prohand/gladys-catlink · Open in a codespace: https://codespaces.new/prohand/gladys-catlink

The Docker image is published by the **Release** workflow as `ghcr.io/prohand/gladys-catlink:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
