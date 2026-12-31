import { PixelRatio } from 'react-native';

const DEEZER_SIZE = /\/\d+x\d+-/;
const DEEZER_BUCKETS = [56, 96, 128, 160, 256, 500, 1000];

function bucketCap(displaySize: number) {
  if (displaySize <= 64) return 128;
  if (displaySize <= 112) return 160;
  if (displaySize <= 180) return 256;
  if (displaySize <= 280) return 500;
  return 1000;
}

export function sizedArtworkUrl(url: string | undefined, displaySize: number) {
  if (!url) return url;
  if (!DEEZER_SIZE.test(url)) return url;
  const needed = Math.ceil(displaySize * Math.max(1, PixelRatio.get() || 1));
  const cap = bucketCap(displaySize);
  const target = Math.min(needed, cap);
  const pixels = DEEZER_BUCKETS.find((bucket) => bucket >= target) ?? cap;
  return url.replace(DEEZER_SIZE, `/${pixels}x${pixels}-`);
}
