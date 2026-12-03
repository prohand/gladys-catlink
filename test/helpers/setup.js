// Shared setup of the integration tests: the SDK's fake Gladys wired to the
// integration (src/app.js), talking to the fake Catlink cloud.

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { CatlinkClient } from '../../src/catlink/api.js';
import { createMemorySession } from '../../src/catlink/session.js';
import { registerHandlers } from '../../src/app.js';
import { createFakeCloud } from './fakeCloud.js';

export const CONFIG = {
  phone_code: '33',
  phone: '0612345678',
  password: 'secret',
  region: 'auto',
  poll_frequency: 120,
};

/**
 * @param {object} [options]
 * @param {object} [options.config] Gladys configuration of the integration
 * @param {boolean} [options.refresh] run a first refresh (default true)
 */
export async function setup({ config = CONFIG, refresh = true } = {}) {
  const cloud = createFakeCloud();
  const gladys = createFakeGladys({ config });
  const service = registerHandlers(gladys, {
    createClient: (cfg) =>
      new CatlinkClient({
        phoneCode: cfg.phone_code,
        phone: cfg.phone,
        password: cfg.password,
        region: cfg.region,
        session: createMemorySession(),
        fetch: cloud.fetch,
      }),
  });
  service.configure(config);
  if (refresh) {
    await service.refresh();
  }
  const idOf = (catlinkId) =>
    [...service.entries.values()].find((entry) => entry.raw.id === catlinkId)?.ids;
  return { cloud, gladys, service, idOf };
}
