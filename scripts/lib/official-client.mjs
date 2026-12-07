import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

export const OFFICIAL_ORIGIN = 'https://summerofcode.withgoogle.com';
export const PROGRAMS_URL = `${OFFICIAL_ORIGIN}/api/archive/programs/`;
export const sha256 = (value) =>
  createHash('sha256').update(value).digest('hex');

export function assertOfficialEndpoint(value) {
  const url = new URL(value);
  const publicList =
    /^\/api\/archive\/programs\/(?:\d{4}\/(?:organizations|projects)\/)?$/.test(
      url.pathname,
    );
  const publicDetail =
    /^\/api\/archive\/(?:programs\/\d{4}\/organizations\/[A-Za-z0-9_-]+|projects\/[A-Za-z0-9_-]+)\/$/.test(
      url.pathname,
    );
  if (
    url.origin !== OFFICIAL_ORIGIN ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (!publicList && !publicDetail)
  )
    throw new Error(`Not an allowed public Google archive endpoint: ${value}`);
  return url.href;
}

export async function atomicWrite(file, contents) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  try {
    await fs.writeFile(temporary, contents);
    await fs.rename(temporary, file);
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

export function createOfficialClient({
  cacheDirectory,
  offline = false,
  refresh = false,
  fetcher = fetch,
  sleep = delay,
  attempts = 4,
  now = () => new Date().toISOString(),
} = {}) {
  if (!cacheDirectory) throw new Error('A cache directory is required.');
  if (offline && refresh)
    throw new Error('Offline and refresh cannot be combined.');
  return async function getSource(input) {
    const url = assertOfficialEndpoint(input);
    const key = sha256(url);
    const bodyFile = path.join(cacheDirectory, `${key}.body.json`);
    const receiptFile = path.join(cacheDirectory, `${key}.receipt.json`);
    if (!refresh) {
      let receipt;
      try {
        receipt = JSON.parse(await fs.readFile(receiptFile, 'utf8'));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      if (receipt) {
        const bytes = await fs.readFile(bodyFile);
        if (receipt.url !== url || receipt.sha256 !== sha256(bytes)) {
          throw new Error(
            `Cached source failed integrity verification: ${url}`,
          );
        }
        return { receipt, data: JSON.parse(bytes.toString('utf8')) };
      }
    }
    if (offline) throw new Error(`No verified cached source for ${url}`);

    let lastError;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      let retryAfter = 1000 * 2 ** attempt;
      try {
        const response = await fetcher(url, {
          redirect: 'error',
          signal: AbortSignal.timeout(30_000),
          headers: {
            Accept: 'application/json',
            'User-Agent': 'GSoC-Organizations independent archive importer',
          },
        });
        if (!response.ok) {
          const error = new Error(
            `Google archive returned HTTP ${response.status}: ${url}`,
          );
          error.retryable = response.status === 429 || response.status >= 500;
          const wait = response.headers.get('Retry-After');
          const seconds = wait && /^\d+$/.test(wait) ? Number(wait) : NaN;
          const milliseconds = Number.isFinite(seconds)
            ? seconds * 1000
            : Date.parse(wait ?? '') - Date.now();
          if (milliseconds > 60_000) {
            error.retryable = false;
            error.message += ' (retry later as requested by the source)';
          } else if (milliseconds > 0) retryAfter = milliseconds;
          await response.body?.cancel();
          throw error;
        }
        if (
          !response.headers.get('Content-Type')?.includes('application/json')
        ) {
          throw Object.assign(new Error(`Expected JSON from ${url}`), {
            retryable: false,
          });
        }
        const bytes = Buffer.from(await response.arrayBuffer());
        let data;
        try {
          data = JSON.parse(bytes.toString('utf8'));
        } catch {
          throw Object.assign(new Error(`Invalid JSON from ${url}`), {
            retryable: false,
          });
        }
        const receipt = {
          url,
          retrievedAt: now(),
          sha256: sha256(bytes),
          bytes: bytes.length,
          etag: response.headers.get('ETag'),
          lastModified: response.headers.get('Last-Modified'),
        };
        await atomicWrite(bodyFile, bytes);
        await atomicWrite(receiptFile, `${JSON.stringify(receipt, null, 2)}\n`);
        // Keep archive retrieval sequential and modest, including retries.
        await sleep(200);
        return { receipt, data };
      } catch (error) {
        lastError = error;
        if (error.retryable === false || attempt === attempts - 1) throw error;
        await sleep(retryAfter);
      }
    }
    throw lastError;
  };
}
