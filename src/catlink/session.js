// -----------------------------------------------------------------------------
// Session token store.
//
// Catlink keeps one session per account: every login logs the previous one
// out. Keeping the token across restarts avoids a login (and logging the
// other session out) each time the container starts. The file lives in /data,
// the only writable volume of the container; it holds the session token,
// never the password.
// -----------------------------------------------------------------------------

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'session' });

export const DEFAULT_SESSION_FILE = '/data/catlink-session.json';

/** Token store backed by a JSON file. Failures are logged, never thrown. */
export function createFileSession(filePath = DEFAULT_SESSION_FILE) {
  return {
    async load() {
      try {
        return JSON.parse(await readFile(filePath, 'utf8'));
      } catch {
        return null;
      }
    },
    async save(session) {
      try {
        await mkdir(dirname(filePath), { recursive: true });
        await writeFile(filePath, JSON.stringify(session), { mode: 0o600 });
      } catch (err) {
        logger.warn(`Could not keep the Catlink session (${err.code ?? err.message})`);
      }
    },
    async clear() {
      await rm(filePath, { force: true }).catch(() => {});
    },
  };
}

/** Token store kept in memory (tests, or a container without /data). */
export function createMemorySession(initial = null) {
  let value = initial;
  return {
    async load() {
      return value;
    },
    async save(session) {
      value = session;
    },
    async clear() {
      value = null;
    },
  };
}
