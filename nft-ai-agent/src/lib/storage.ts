// Supabase Storage helpers for artwork uploads (bucket: nft-artworks).
// The bucket is private — images are read back through short-lived signed
// URLs (24 h); data: and external http(s) URLs pass through untouched.

import { supabase } from './supabase';

export const ARTWORKS_BUCKET = 'nft-artworks';
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const SIGNED_URL_TTL = 60 * 60 * 24; // 24 hours

export type UploadResult = { path: string } | { error: string };

/** Upload one image file into the caller's own folder (<uid>/<file>). */
export async function uploadArtwork(file: File): Promise<UploadResult> {
  if (!supabase) return { error: 'Backend not configured — storage upload requires Supabase.' };
  if (!file.type.startsWith('image/')) return { error: 'Only image files are allowed (PNG, JPG, WEBP, GIF).' };
  if (file.size > MAX_BYTES) return { error: 'Image is larger than 5 MB — compress it before uploading.' };

  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) return { error: 'You must be signed in to upload artwork.' };

  const safe = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 60) || 'artwork.png';
  const path = `${user.id}/${Date.now()}-${safe}`;

  const { error } = await supabase.storage.from(ARTWORKS_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) return { error: `Upload failed: ${error.message}` };
  return { path };
}

/** Convert a data: URL into a File so previews can be uploaded to storage. */
export function dataUrlToFile(dataUrl: string, fallbackName = 'artwork.png'): File {
  const [meta, body] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(meta)?.[1] ?? 'image/png';
  const ext = mime.split('/')[1]?.replace('svg+xml', 'svg') ?? 'png';
  const bin = atob(body ?? '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const name = fallbackName.includes('.') ? fallbackName : `${fallbackName}.${ext}`;
  return new File([bytes], name, { type: mime });
}

/** True when a stored value is a storage path rather than a full URL. */
export function isStoragePath(value: string): boolean {
  return Boolean(value) && !/^(https?:|data:|blob:)/.test(value);
}

/**
 * Resolve an artwork image value to something displayable:
 * storage paths → 24-hour signed URL; data:/http(s) → unchanged.
 * Returns '' when the signed URL cannot be created (missing file / no access).
 */
export async function resolveArtworkSrc(value: string): Promise<string> {
  if (!value) return '';
  if (!isStoragePath(value)) return value;
  if (!supabase) return '';
  const { data, error } = await supabase.storage.from(ARTWORKS_BUCKET).createSignedUrl(value, SIGNED_URL_TTL);
  if (error || !data?.signedUrl) return '';
  return data.signedUrl;
}
