// -----------------------------------------------------------------------------
// Catlink cloud client.
//
// Catlink devices have no documented local API: the mobile app, and the Home
// Assistant integration this one reproduces (hasscc/catlink), talk to the
// Catlink cloud. Every request is signed (MD5 of the sorted parameters plus a
// fixed key), the password travels RSA-encrypted, and the session token comes
// from a phone number + password login. Catlink keeps ONE session per
// account: logging in elsewhere logs the mobile app out, hence the advice (in
// the docs) to share the devices with a second account, and the token kept in
// /data so a restart does not log in again.
// -----------------------------------------------------------------------------

import { createHash, createPublicKey, publicEncrypt, constants } from 'node:crypto';

// API servers by region. `auto` tries them in this order until one accepts
// the credentials.
export const API_SERVERS = {
  global: 'https://app.catlinks.cn/api/',
  china: 'https://app-sh.catlinks.cn/api/',
  usa: 'https://app-usa.catlinks.cn/api/',
  singapore: 'https://app-sgp.catlinks.cn/api/',
};

export const REGIONS = ['auto', ...Object.keys(API_SERVERS)];

// Public values of the Catlink mobile app (not secrets of the user): the key
// that signs the parameters, and the RSA public key the password is
// encrypted with.
const SIGN_KEY = '00109190907746a7ad0e2139b6d09ce47551770157fe4ac5922f3a5454c82712';
const RSA_PUBLIC_KEY =
  'MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCCA9I+iEl2AI8dnhdwwxPxHVK8iNAt6aTq6UhNsLsguWS5qtbLnuGz2RQdfNS' +
  'aKSU2B6D/vE2gb1fM6f1A5cKndqF/riWGWn1EfL3FFQZduOTxoA0RTQzhrTa5LHcJ/an/NuHUwShwIOij0Mf4g8faTe4FT7/HdA' +
  'oK7uW0cG9mZwIDAQAB';

// The app identifies itself this way; the API refuses unknown clients.
const APP_HEADERS = {
  'User-Agent': 'CATLINK/4.1.5 (iPhone; iOS 26.2.1; Scale/3.00)',
  app_version: '4.1.5',
  system_version: '26.2.1',
};

// returnCode of an expired or revoked token: log in again, once.
export const RETURN_CODE_ILLEGAL_TOKEN = 1002;

const REQUEST_TIMEOUT_MS = 30_000;

export class CatlinkApiError extends Error {
  constructor(message, { code, path } = {}) {
    super(message);
    this.name = 'CatlinkApiError';
    this.code = code;
    this.path = path;
  }
}

// The credentials were refused (or are missing): retrying will not help.
export class CatlinkAuthError extends CatlinkApiError {
  constructor(message, options) {
    super(message, options);
    this.name = 'CatlinkAuthError';
  }
}

const md5 = (text) => createHash('md5').update(text).digest('hex');
const sha1 = (text) => createHash('sha1').update(text).digest('hex');

/**
 * Signature of a request: the parameters sorted by key, `key=value` joined
 * with `&`, followed by the app key, MD5 in upper case.
 */
export function signParams(params) {
  const pairs = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`);
  pairs.push(`key=${SIGN_KEY}`);
  return md5(pairs.join('&')).toUpperCase();
}

/** Upper-case SHA-1 of the lower-case MD5 of the password. */
export function passwordDigest(password) {
  return sha1(md5(String(password))).toUpperCase();
}

/**
 * The password as the login expects it: the digest above, RSA-encrypted
 * (PKCS#1 v1.5) with the app public key, in base64.
 */
export function encryptPassword(password) {
  const digest = passwordDigest(password);
  const key = createPublicKey({
    key: Buffer.from(RSA_PUBLIC_KEY, 'base64'),
    format: 'der',
    type: 'spki',
  });
  return publicEncrypt({ key, padding: constants.RSA_PKCS1_PADDING }, Buffer.from(digest)).toString(
    'base64',
  );
}

/**
 * Split what the user typed into the calling code and the national number:
 * "+33 6 12 34 56 78" with code "33" gives "612345678". Spaces, dots,
 * dashes and a leading national 0 are dropped.
 */
export function normalizePhone(phoneCode, phone) {
  const code = String(phoneCode ?? '').replace(/\D/g, '');
  let number = String(phone ?? '').replace(/[^\d+]/g, '');
  if (number.startsWith('+')) {
    number = number.slice(1);
    if (code && number.startsWith(code)) {
      number = number.slice(code.length);
    }
  } else if (number.startsWith('00') && code && number.startsWith(`00${code}`)) {
    number = number.slice(2 + code.length);
  }
  return { phoneCode: code, phone: number.replace(/^0+/, '') };
}

export class CatlinkClient {
  /**
   * @param {object} options
   * @param {string} options.phoneCode   international calling code, e.g. "33"
   * @param {string} options.phone       national number
   * @param {string} options.password    clear password (never logged)
   * @param {string} [options.region]    a key of API_SERVERS, or "auto"
   * @param {string} [options.language]  language of the texts the API returns
   * @param {object} [options.session]   token store (see session.js)
   * @param {Function} [options.fetch]   fetch implementation (tests)
   */
  constructor({ phoneCode, phone, password, region = 'auto', language = 'en_US', session, fetch }) {
    const normalized = normalizePhone(phoneCode, phone);
    this.phoneCode = normalized.phoneCode;
    this.phone = normalized.phone;
    this.password = password;
    this.region = region;
    this.language = language;
    this.session = session;
    this.fetch = fetch ?? globalThis.fetch;
    this.token = null;
    this.apiBase = API_SERVERS[region] ?? null;
    this.loginPromise = null;
  }

  // Identifies the account in the session store: a token is only reused for
  // the account (and region choice) it was issued to.
  get account() {
    return `${this.phoneCode}-${this.phone}`;
  }

  get hasCredentials() {
    return Boolean(this.phoneCode && this.phone && this.password);
  }

  async restoreSession() {
    if (this.token || !this.session) {
      return;
    }
    const saved = await this.session.load();
    if (saved?.account !== this.account || !saved.token || !saved.apiBase) {
      return;
    }
    if (this.region !== 'auto' && saved.apiBase !== API_SERVERS[this.region]) {
      return;
    }
    this.token = saved.token;
    this.apiBase = saved.apiBase;
  }

  async ensureLoggedIn() {
    await this.restoreSession();
    if (!this.token) {
      await this.login();
    }
  }

  /**
   * Log in and keep the token. Concurrent callers share the same attempt.
   * Resolves the API base that accepted the credentials.
   */
  login() {
    if (!this.loginPromise) {
      this.loginPromise = this.doLogin().finally(() => {
        this.loginPromise = null;
      });
    }
    return this.loginPromise;
  }

  async doLogin() {
    if (!this.hasCredentials) {
      throw new CatlinkAuthError('Phone number and password are required');
    }
    this.token = null;
    const bases =
      this.region === 'auto'
        ? [...new Set([this.apiBase, ...Object.values(API_SERVERS)].filter(Boolean))]
        : [API_SERVERS[this.region] ?? API_SERVERS.global];
    const password = encryptPassword(this.password);
    let lastError;
    for (const base of bases) {
      try {
        const data = await this.call(
          base,
          'login/password',
          {
            platform: 'ANDROID',
            internationalCode: this.phoneCode,
            mobile: this.phone,
            password,
          },
          'POST',
        );
        if (!data?.token) {
          throw new CatlinkAuthError('The login answered without a token', { path: 'login' });
        }
        this.token = data.token;
        this.apiBase = base;
        await this.session?.save({ account: this.account, token: this.token, apiBase: base });
        return base;
      } catch (err) {
        lastError = err;
      }
    }
    if (lastError instanceof CatlinkApiError && !(lastError instanceof CatlinkAuthError)) {
      // Catlink answered, and refused: the credentials are wrong (or the
      // account lives in a region the user excluded).
      if (lastError.code !== undefined) {
        throw new CatlinkAuthError(`Login refused: ${lastError.message}`, {
          code: lastError.code,
          path: 'login',
        });
      }
    }
    throw lastError;
  }

  /**
   * One signed request, without the login logic. Resolves `data` of a
   * `returnCode: 0` answer, throws a CatlinkApiError otherwise.
   */
  async call(base, path, params = {}, method = 'GET') {
    const signed = { ...params, noncestr: Date.now() };
    if (this.token) {
      signed.token = this.token;
    }
    signed.sign = signParams(signed);
    const query = new URLSearchParams(Object.entries(signed).map(([k, v]) => [k, String(v)]));
    const url = new URL(path, base);
    const init = {
      method,
      headers: { ...APP_HEADERS, language: this.language, token: this.token ?? '' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    };
    if (method === 'GET') {
      url.search = query.toString();
    } else {
      init.headers['Content-Type'] = 'application/x-www-form-urlencoded';
      init.body = query.toString();
    }
    let response;
    try {
      response = await this.fetch(url.toString(), init);
    } catch (err) {
      throw new CatlinkApiError(`Catlink cloud unreachable: ${err.message}`, { path });
    }
    if (!response.ok) {
      throw new CatlinkApiError(`Catlink cloud answered HTTP ${response.status}`, { path });
    }
    let body;
    try {
      body = await response.json();
    } catch {
      throw new CatlinkApiError('Catlink cloud answered an invalid JSON body', { path });
    }
    const code = Number(body?.returnCode ?? 0);
    if (code !== 0) {
      throw new CatlinkApiError(body?.msg || body?.message || `returnCode ${code}`, {
        code,
        path,
      });
    }
    return body?.data ?? {};
  }

  /**
   * Authenticated request: logs in when needed, and once more when the token
   * expired (returnCode 1002).
   */
  async request(path, params = {}, method = 'GET') {
    await this.ensureLoggedIn();
    try {
      return await this.call(this.apiBase, path, params, method);
    } catch (err) {
      if (err.code !== RETURN_CODE_ILLEGAL_TOKEN) {
        throw err;
      }
      await this.session?.clear?.();
      await this.login();
      return this.call(this.apiBase, path, params, method);
    }
  }

  // --- Endpoints -------------------------------------------------------------

  async listDevices() {
    const data = await this.request('token/device/union/list/sorted', { type: 'NONE' });
    return Array.isArray(data?.devices) ? data.devices : [];
  }

  async getDeviceInfo(path, deviceId) {
    const data = await this.request(path, { deviceId });
    // Most endpoints wrap the detail in `deviceInfo`, the fountain's does not.
    return data?.deviceInfo ?? data ?? {};
  }

  async getLogs(path, responseKey, deviceId) {
    const data = await this.request(path, { deviceId });
    const logs = data?.[responseKey];
    return Array.isArray(logs) ? logs : [];
  }

  async command(path, params) {
    return this.request(path, params, 'POST');
  }
}
