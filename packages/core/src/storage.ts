import { createHash, randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { PayloadTooLargeError, UnsupportedMediaTypeError } from './errors.js';

/*
 * File storage abstraction. Local disk for development and single-node deployments;
 * object storage (S3-compatible) can implement the same interface. Keys are generated
 * by NEXUS (never from user input), but are still validated so that a bug elsewhere
 * cannot turn into path traversal.
 */

export interface StoredObject {
  size: number;
  checksum: string; // sha256 hex
}

export interface StorageProvider {
  put(key: string, body: Readable, options: { maxBytes: number }): Promise<StoredObject>;
  get(key: string): Promise<{ stream: Readable; size: number } | null>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  healthy(): Promise<boolean>;
}

const KEY_PATTERN = /^[a-z0-9][a-z0-9_-]*(\/[a-z0-9][a-z0-9_.-]*)*$/i;

export function assertSafeKey(key: string): void {
  if (
    key.length === 0 ||
    key.length > 512 ||
    !KEY_PATTERN.test(key) ||
    key.includes('..') ||
    key.includes('\\')
  ) {
    throw new Error(`Invalid storage key: ${JSON.stringify(key)}`);
  }
}

class SizeLimiter extends Transform {
  bytes = 0;
  private readonly hash = createHash('sha256');
  constructor(private readonly maxBytes: number) {
    super();
  }
  override _transform(
    chunk: Buffer,
    _enc: BufferEncoding,
    cb: (err?: Error | null, data?: Buffer) => void,
  ): void {
    this.bytes += chunk.length;
    if (this.bytes > this.maxBytes) {
      cb(new PayloadTooLargeError(this.maxBytes));
      return;
    }
    this.hash.update(chunk);
    cb(null, chunk);
  }
  digest(): string {
    return this.hash.digest('hex');
  }
}

export class LocalDiskStorage implements StorageProvider {
  private readonly root: string;

  constructor(rootDir: string) {
    this.root = resolve(rootDir);
  }

  /** Resolves a key to a path guaranteed to be inside the storage root. */
  pathFor(key: string): string {
    assertSafeKey(key);
    const full = resolve(this.root, key);
    const rel = relative(this.root, full);
    if (rel.startsWith('..') || isAbsolute(rel) || rel === '' || rel.split(sep).includes('..')) {
      throw new Error('Storage key escapes the storage root');
    }
    return full;
  }

  async put(key: string, body: Readable, options: { maxBytes: number }): Promise<StoredObject> {
    const target = this.pathFor(key);
    await mkdir(dirname(target), { recursive: true });
    const temp = `${target}.${randomBytes(6).toString('hex')}.partial`;
    const limiter = new SizeLimiter(options.maxBytes);
    try {
      await pipeline(body, limiter, createWriteStream(temp, { flags: 'wx', mode: 0o640 }));
      await rename(temp, target);
    } catch (err) {
      await rm(temp, { force: true });
      throw err;
    }
    return { size: limiter.bytes, checksum: limiter.digest() };
  }

  async get(key: string): Promise<{ stream: Readable; size: number } | null> {
    const path = this.pathFor(key);
    try {
      const s = await stat(path);
      if (!s.isFile()) return null;
      return { stream: createReadStream(path), size: s.size };
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    await rm(this.pathFor(key), { force: true });
  }

  async exists(key: string): Promise<boolean> {
    try {
      return (await stat(this.pathFor(key))).isFile();
    } catch {
      return false;
    }
  }

  async healthy(): Promise<boolean> {
    try {
      await mkdir(this.root, { recursive: true });
      return true;
    } catch {
      return false;
    }
  }
}

// ---------------------------------------------------------------------------
// Upload validation
// ---------------------------------------------------------------------------

interface TypeRule {
  ext: string[];
  /** Served inline (raster images, PDF); everything else is forced to download. */
  inline: boolean;
  magic?: (head: Buffer) => boolean;
}

const startsWith = (sig: number[]) => (b: Buffer) => sig.every((v, i) => b[i] === v);

export const ALLOWED_UPLOAD_TYPES: Readonly<Record<string, TypeRule>> = {
  'image/png': {
    ext: ['png'],
    inline: true,
    magic: startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  'image/jpeg': { ext: ['jpg', 'jpeg'], inline: true, magic: startsWith([0xff, 0xd8, 0xff]) },
  'image/gif': {
    ext: ['gif'],
    inline: true,
    magic: (b) =>
      b.subarray(0, 6).toString('latin1') === 'GIF87a' ||
      b.subarray(0, 6).toString('latin1') === 'GIF89a',
  },
  'image/webp': {
    ext: ['webp'],
    inline: true,
    magic: (b) =>
      b.subarray(0, 4).toString('latin1') === 'RIFF' &&
      b.subarray(8, 12).toString('latin1') === 'WEBP',
  },
  'application/pdf': {
    ext: ['pdf'],
    inline: true,
    magic: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-',
  },
  'text/plain': { ext: ['txt', 'log', 'md'], inline: false },
  'text/csv': { ext: ['csv'], inline: false },
  'application/json': { ext: ['json'], inline: false },
  'application/zip': { ext: ['zip'], inline: false, magic: startsWith([0x50, 0x4b]) },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    ext: ['docx'],
    inline: false,
    magic: startsWith([0x50, 0x4b]),
  },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {
    ext: ['xlsx'],
    inline: false,
    magic: startsWith([0x50, 0x4b]),
  },
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': {
    ext: ['pptx'],
    inline: false,
    magic: startsWith([0x50, 0x4b]),
  },
};

/**
 * Normalizes a client-provided filename for storage and Content-Disposition: strips
 * directories, control/bidi characters and reserved characters; bounds the length.
 */
export function sanitizeFilename(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? '';
  let name = base
    .normalize('NFC')
    // eslint-disable-next-line no-control-regex -- rejecting control characters is the point
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/["<>:|?*]/g, '_')
    .replace(/^\.+/, '')
    .trim();
  if (name.length === 0) name = 'file';
  if (name.length > 200) {
    const dot = name.lastIndexOf('.');
    const ext = dot > 0 && name.length - dot <= 10 ? name.slice(dot) : '';
    name = name.slice(0, 200 - ext.length) + ext;
  }
  return name;
}

export interface UploadCheck {
  contentType: string;
  inline: boolean;
}

/**
 * Validates declared type, extension and leading bytes. Unknown or mismatching uploads
 * are rejected; SVG/HTML are not accepted at all (stored-XSS vectors).
 */
export function validateUpload(filename: string, declaredType: string, head: Buffer): UploadCheck {
  const type = declaredType.split(';')[0]?.trim().toLowerCase() ?? '';
  const rule = ALLOWED_UPLOAD_TYPES[type];
  if (!rule) throw new UnsupportedMediaTypeError(`File type ${type || 'unknown'} is not allowed`);
  const ext = filename.includes('.') ? (filename.split('.').pop()?.toLowerCase() ?? '') : '';
  if (!rule.ext.includes(ext))
    throw new UnsupportedMediaTypeError(`Extension .${ext || '?'} does not match ${type}`);
  if (rule.magic && !rule.magic(head))
    throw new UnsupportedMediaTypeError('File content does not match its declared type');
  if (!rule.magic) {
    // Text-like types: refuse binary content and anything that looks like HTML.
    const sample = head.subarray(0, 512).toString('utf8');
    if (head.includes(0) || /<\s*(script|html|svg|iframe)/i.test(sample)) {
      throw new UnsupportedMediaTypeError('File content is not plain text');
    }
  }
  return { contentType: type, inline: rule.inline };
}

/** RFC 6266 Content-Disposition with an ASCII fallback and UTF-8 filename*. */
export function contentDisposition(filename: string, inline: boolean): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}
