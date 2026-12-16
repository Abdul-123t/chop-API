import { getEnv } from '@/config/env';
import { ServiceUnavailableError } from '@/lib/errors';

export interface ObjectStorage {
  upload(path: string, body: Uint8Array, contentType: string): Promise<string>;
  remove(paths: string[]): Promise<void>;
  pathFromUrl(url: string): string | null;
  ownsUrl(url: string): boolean;
}

interface StorageOptions {
  url: string;
  serviceKey: string;
  bucket: string;
  fetchImpl?: typeof fetch;
}

export function createStorage({ url, serviceKey, bucket, fetchImpl = fetch }: StorageOptions): ObjectStorage {
  const base = url.replace(/\/+$/, '');
  const publicPrefix = `${base}/object/public/${bucket}/`;
  const headers = { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey };

  const pathFromUrl = (value: string) => (value.startsWith(publicPrefix) ? value.slice(publicPrefix.length) : null);

  return {
    async upload(path, body, contentType) {
      const response = await fetchImpl(`${base}/object/${bucket}/${path}`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': contentType, 'Cache-Control': 'max-age=31536000', 'x-upsert': 'false' },
        body: body as unknown as BodyInit,
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        console.error('[storage] Upload failed.', response.status, detail.slice(0, 200));
        throw new ServiceUnavailableError('Could not upload the image. Please try again.');
      }
      return `${publicPrefix}${path}`;
    },

    async remove(paths) {
      if (paths.length === 0) return;
      const response = await fetchImpl(`${base}/object/${bucket}`, {
        method: 'DELETE',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefixes: paths }),
      });
      if (!response.ok) console.error('[storage] Delete failed.', response.status);
    },

    pathFromUrl,

    ownsUrl(value) {
      return pathFromUrl(value) !== null;
    },
  };
}

let storage: ObjectStorage | null | undefined;

export function getStorage(): ObjectStorage | null {
  if (storage !== undefined) return storage;
  const env = getEnv();
  storage =
    env.STORAGE_URL && env.STORAGE_SERVICE_KEY
      ? createStorage({ url: env.STORAGE_URL, serviceKey: env.STORAGE_SERVICE_KEY, bucket: env.STORAGE_BUCKET })
      : null;
  return storage;
}

export function requireStorage(): ObjectStorage {
  const configured = getStorage();
  if (!configured) throw new ServiceUnavailableError('Photos cannot be uploaded right now. Please try again later.');
  return configured;
}

export async function removeStoredUrls(urls: Array<string | null | undefined>): Promise<void> {
  const configured = getStorage();
  if (!configured) return;
  const paths = urls.flatMap((url) => {
    const path = url ? configured.pathFromUrl(url) : null;
    return path ? [path] : [];
  });
  try {
    await configured.remove(paths);
  } catch (error) {
    console.error('[storage] Cleanup failed.', error instanceof Error ? error.message : error);
  }
}
