import { base64ToBytes, bytesToBase64 } from '../lib/crypto';
import type { LibraryBackend } from './backends';

/**
 * Images are stored once each, as files named after a hash of their content. Records on disk
 * refer to them as "asset:<name>"; in memory they are ordinary data URLs, so the rest of the
 * app does not need to know about files. The same photo used by five CVs is one file.
 */

const DATA_URL = /^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/i;
const REF = /^asset:([a-f0-9]{16,64}\.(?:png|jpg|webp|gif))$/;
const MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
};

/** Every "asset:" reference in a stored record (any depth). */
export function assetRefs(value: unknown, found = new Set<string>()): Set<string> {
  if (typeof value === 'string') {
    const match = REF.exec(value);
    if (match) found.add(match[1]);
  } else if (Array.isArray(value)) value.forEach((item) => assetRefs(item, found));
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => assetRefs(item, found));
  return found;
}

async function hashHex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return [...digest.slice(0, 16)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  // Without Web Crypto (insecure http pages): FNV-1a in two lanes, good enough to de-duplicate.
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (const byte of bytes) {
    a = Math.imul(a ^ byte, 0x01000193) >>> 0;
    b = Math.imul(b ^ byte, 0x811c9dc5) >>> 0;
  }
  return (
    a.toString(16).padStart(8, '0') +
    b.toString(16).padStart(8, '0') +
    bytes.length.toString(16).padStart(8, '0')
  );
}

export class AssetStore {
  private nameOf = new Map<string, string>();
  private urlOf = new Map<string, string>();
  private existing: Set<string> | null = null;

  constructor(private backend: LibraryBackend) {}

  private async known(): Promise<Set<string>> {
    if (!this.existing)
      this.existing = new Set(
        (await this.backend.list('assets')).map((path) => path.slice('assets/'.length)),
      );
    return this.existing;
  }

  /** Writes the image if it is new and returns its reference. */
  private async store(dataUrl: string): Promise<string> {
    const cached = this.nameOf.get(dataUrl);
    if (cached) return `asset:${cached}`;
    const match = DATA_URL.exec(dataUrl)!;
    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const bytes = base64ToBytes(match[2]);
    const name = `${await hashHex(bytes)}.${ext}`;
    const known = await this.known();
    if (!known.has(name)) {
      await this.backend.writeBlob(`assets/${name}`, new Blob([bytes], { type: MIME[ext] }));
      known.add(name);
    }
    this.nameOf.set(dataUrl, name);
    this.urlOf.set(name, dataUrl);
    return `asset:${name}`;
  }

  /** A copy of `value` with every image replaced by a reference, writing new images as files. */
  async toStorable<T>(value: T): Promise<T> {
    if (typeof value === 'string') return (DATA_URL.test(value) ? await this.store(value) : value) as T;
    if (Array.isArray(value)) return (await Promise.all(value.map((item) => this.toStorable(item)))) as T;
    if (value && typeof value === 'object') {
      const entries = await Promise.all(
        Object.entries(value).map(async ([key, item]) => [key, await this.toStorable(item)] as const),
      );
      return Object.fromEntries(entries) as T;
    }
    return value;
  }

  /** A copy of `value` with every reference replaced by its image; missing images are reported. */
  async fromStorable<T>(value: T, problems: string[]): Promise<T> {
    if (typeof value === 'string') {
      const match = REF.exec(value);
      if (!match) return value;
      const name = match[1];
      const cached = this.urlOf.get(name);
      if (cached) return cached as T;
      const blob = await this.backend.readBlob(`assets/${name}`);
      if (!blob) {
        problems.push(`The image assets/${name} is missing, so it was left out.`);
        return undefined as T;
      }
      const ext = name.split('.').pop()!;
      const url = `data:${MIME[ext]};base64,${bytesToBase64(new Uint8Array(await blob.arrayBuffer()))}`;
      this.urlOf.set(name, url);
      this.nameOf.set(url, name);
      return url as T;
    }
    if (Array.isArray(value))
      return (await Promise.all(value.map((item) => this.fromStorable(item, problems)))) as T;
    if (value && typeof value === 'object') {
      const entries = await Promise.all(
        Object.entries(value).map(
          async ([key, item]) => [key, await this.fromStorable(item, problems)] as const,
        ),
      );
      return Object.fromEntries(entries) as T;
    }
    return value;
  }

  /** Forget the list of files on disk (after the library was cleared or replaced). */
  reset() {
    this.existing = null;
  }
}
