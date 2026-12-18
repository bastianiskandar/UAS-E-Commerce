import 'server-only';

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { IMAGE_MAX_BYTES } from '@/lib/constants';
import { OrderError } from '@/lib/orders/service';

/**
 * Product photos live outside the app folder (UPLOAD_DIR), so they survive
 * app updates; the portable launcher points it at %LOCALAPPDATA%\Coopera\uploads.
 */
export function uploadDir(): string {
  return process.env.UPLOAD_DIR || join(process.cwd(), 'uploads');
}

export const UPLOAD_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

const CONTENT_TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const;

/** Identifies the format from the file's first bytes; the browser-supplied type is not trusted. */
function sniff(bytes: Uint8Array): keyof typeof CONTENT_TYPES | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png';
  const ascii = (from: number, to: number): string => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  return null;
}

export async function saveImage(file: File): Promise<string> {
  if (!file.size) throw new OrderError('Pilih file foto terlebih dahulu.');
  if (file.size > IMAGE_MAX_BYTES) throw new OrderError('Ukuran foto maksimal 3 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = sniff(bytes);
  if (!ext) throw new OrderError('Format foto harus JPG, PNG, atau WEBP.');
  const name = `${randomUUID()}.${ext}`;
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(join(uploadDir(), name), bytes);
  return name;
}

export async function deleteImage(name: string | null | undefined): Promise<void> {
  if (!name || !UPLOAD_NAME.test(name)) return;
  await unlink(join(uploadDir(), name)).catch(() => undefined);
}

export async function readImage(name: string): Promise<{ bytes: Buffer; contentType: string } | null> {
  const match = UPLOAD_NAME.exec(name);
  if (!match) return null;
  try {
    const bytes = await readFile(join(uploadDir(), name));
    return { bytes, contentType: CONTENT_TYPES[match[1] as keyof typeof CONTENT_TYPES] };
  } catch {
    return null;
  }
}
