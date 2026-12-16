/**
 * Wikimedia asks hotlinkers to use thumbnails in its standard widths and rate-limits
 * originals (HTTP 429). Content may hold an original URL (small files were stored as is,
 * and frozen daily manifests keep what they held), so every photo goes through here.
 */
const STEPS = [3840, 1920, 1280, 960, 500, 330, 250, 120, 60, 40, 20];
const ORIGINAL = /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/[^/]+)\/(?!thumb\/)([0-9a-f]\/[0-9a-f]{2})\/([^/?#]+)$/;

/** A standard-width thumbnail for an original upload.wikimedia.org file; other URLs unchanged. */
export function wikiThumb(src: string, width?: number): string {
  const m = ORIGINAL.exec(src);
  if (!m) return src;
  const [, base, hash, file] = m;
  const ext = file!.split(".").pop()!.toLowerCase();
  // Only raster files are scaled as they are; skip anything unusual.
  if (!["jpg", "jpeg", "png", "gif", "webp"].includes(ext)) return src;
  const w = STEPS.find((s) => s <= (width ?? 960) && s <= 960) ?? 250;
  return `${base}/thumb/${hash}/${file}/${w}px-${file}`;
}

const WIKI = /^https:\/\/upload\.wikimedia\.org\//;
/** Our own relay URL for a Wikimedia file (see /api/img); other URLs unchanged. */
export const relayed = (src: string) => (WIKI.test(src) ? `/api/img?u=${encodeURIComponent(src)}` : src);

/** What to try, in order: thumbnail via the relay, the stored file via the relay, then direct. */
export function imageCandidates(src: string, width?: number): string[] {
  const thumb = wikiThumb(src, width);
  return [...new Set([relayed(thumb), relayed(src), src])];
}
