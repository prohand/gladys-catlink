// -----------------------------------------------------------------------------
// In-memory Catlink cloud for the tests: a `fetch` implementation that
// answers like the Catlink API (signed requests, token, returnCode), so the
// tests never touch the network. Not a test file itself (node --test loads
// it, it declares no test).
// -----------------------------------------------------------------------------

import { signParams } from '../../src/catlink/api.js';

export const GLOBAL_BASE = 'https://app.catlinks.cn/api/';

const DETAIL_PATHS = new Set([
  'token/device/info',
  'token/litterbox/info',
  'token/litterbox/info/c08',
  'token/visualScooper/briefInfo',
  'token/device/feeder/detail',
]);

export const SAMPLE_DEVICES = [
  { id: '1001', deviceName: 'Bathroom litter', deviceType: 'SCOOPER', model: 'Scooper Pro' },
  { id: '1002', deviceName: 'Kitchen feeder', deviceType: 'FEEDER', model: 'Feeder Young' },
  { id: '1003', deviceName: 'Fountain', deviceType: 'PUREPRO', model: 'PurePro' },
  { id: '1004', deviceName: 'Collar', deviceType: 'COLLAR_X', model: 'Unknown' },
];

export const sampleDetails = () => ({
  1001: {
    workStatus: '00',
    workModel: '00',
    litterCountdown: '12',
    deodorantCountdown: 20,
    inductionTimes: '30',
    manualTimes: '2',
    temperature: '22.5',
    humidity: '41',
    currentMessage: 'Device online',
    online: true,
  },
  1002: { foodOutStatus: 'IDLE', weight: 35, online: true, error: '' },
  1003: {
    runMode: 'INTERMITTENT_SPRING',
    waterLevelNum: 80,
    filterElementTimeCountdown: 64,
    waterTemperature: 18.5,
    onlineStatus: 'ONLINE',
  },
});

/**
 * @param {object} [options]
 * @param {string} [options.acceptedBase] the region that knows the account
 */
export function createFakeCloud({ acceptedBase = GLOBAL_BASE } = {}) {
  const cloud = {
    devices: structuredClone(SAMPLE_DEVICES),
    details: sampleDetails(),
    logs: {},
    token: 'token-1',
    acceptedBase,
    refuseLogin: false,
    down: false,
    logins: 0,
    calls: [],
    commands: [],
  };

  const reply = (body) => ({ ok: true, status: 200, json: async () => body });

  cloud.fetch = async (url, init) => {
    if (cloud.down) {
      throw new TypeError('fetch failed');
    }
    const parsed = new URL(url);
    const base = `${parsed.origin}/api/`;
    const path = parsed.pathname.replace(/^\/api\//, '');
    const params = Object.fromEntries(
      init.method === 'GET' ? parsed.searchParams : new URLSearchParams(init.body),
    );
    cloud.calls.push({ base, path, method: init.method, params, headers: init.headers });

    // Every request is signed: check it like the API does.
    const { sign, ...unsigned } = params;
    if (sign !== signParams(unsigned)) {
      return reply({ returnCode: 9, msg: 'Bad sign' });
    }

    if (path === 'login/password') {
      if (base !== cloud.acceptedBase) {
        return reply({ returnCode: 30001, msg: 'User does not exist' });
      }
      if (cloud.refuseLogin) {
        return reply({ returnCode: 30002, msg: 'Wrong password' });
      }
      cloud.logins += 1;
      return reply({ returnCode: 0, data: { token: cloud.token } });
    }
    if (params.token !== cloud.token || init.headers.token !== cloud.token) {
      return reply({ returnCode: 1002, msg: 'Illegal token' });
    }
    if (init.method === 'POST') {
      cloud.commands.push({ path, params });
      return reply({ returnCode: 0, data: {} });
    }
    if (path === 'token/device/union/list/sorted') {
      return reply({ returnCode: 0, data: { devices: cloud.devices } });
    }
    if (DETAIL_PATHS.has(path)) {
      return reply({ returnCode: 0, data: { deviceInfo: cloud.details[params.deviceId] ?? {} } });
    }
    if (path === 'token/device/purepro/detail') {
      // The fountain endpoint does not wrap its detail.
      return reply({ returnCode: 0, data: cloud.details[params.deviceId] ?? {} });
    }
    if (path.endsWith('/log/top5')) {
      const key = path.includes('feeder')
        ? 'feederLogTop5'
        : path.includes('purepro')
          ? 'pureLogTop5'
          : 'scooperLogTop5';
      return reply({ returnCode: 0, data: { [key]: cloud.logs[params.deviceId] ?? [] } });
    }
    return reply({ returnCode: 404, msg: `Unknown path ${path}` });
  };

  return cloud;
}
