import { loadImage } from './loadImage';
import { readSkinPixels } from './skinPixels';

// Decoded 64x64 pixels by image URL, so merging never waits for an image.
// An image must be in here before its URL enters the project. Treat the pixels
// as read-only.
const cache = new Map();

export const decodeImage = async (url) =>
  cache.get(url) ?? readSkinPixels(await loadImage(url));

export const cachePixels = (url, pixels) => cache.set(url, pixels);

export const getPixels = (url) => {
  const pixels = cache.get(url);
  if (!pixels) throw new Error('A skin image was not loaded');
  return pixels;
};

// Drops every image not in `urls`.
export const keepOnly = (urls) => {
  const needed = new Set(urls);
  for (const url of cache.keys()) {
    if (!needed.has(url)) cache.delete(url);
  }
};
