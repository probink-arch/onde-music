import { matchingCatalogTrack } from '@/data/catalog';
import { resolveArtwork } from '@/lib/artwork';
import { normalize } from '@/lib/text';
import type { LibraryTrack, Track } from '@/types/music';

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/json',
  'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
};

const YOUTUBE_HEADERS = {
  ...BROWSER_HEADERS,
  Cookie:
    'CONSENT=YES+; SOCS=CAISNQgDEitib3FfaWRlbnRpdHlmcm9udGVuZHVpc2VydmVyXzIwMjQwMzE3LjA4X3AwGgJlbiACGgYIgJnSsgY',
};

type YoutubeHit = {
  id: string;
  title: string;
  channel: string;
  duration: number;
};

const cache = new Map<string, Track | null>();

function cleanSearchTitle(title: string) {
  return title
    .replace(/\s*[\(\[][^)\]]*(official|video|audio|lyrics|clip|visuali[sz]er|feat\.?|ft\.?)[^)\]]*[\)\]]/gi, '')
    .replace(/\s+(feat\.?|ft\.?)\s+.+$/i, '')
    .trim();
}

function parseClock(value?: string) {
  if (!value) return 0;
  const parts = value.split(':').map((part) => Number(part));
  if (parts.some((part) => Number.isNaN(part))) return 0;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

function extractJsonObject(html: string, marker: string) {
  const idx = html.indexOf(marker);
  if (idx < 0) return null;
  const start = html.indexOf('{', idx);
  if (start < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < html.length; i += 1) {
    const char = html[i];
    if (inStr) {
      if (esc) esc = false;
      else if (char === '\\') esc = true;
      else if (char === '"') inStr = false;
      continue;
    }
    if (char === '"') inStr = true;
    else if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return html.slice(start, i + 1);
    }
  }
  return null;
}

function walkYoutubeHits(node: unknown, hits: YoutubeHit[]) {
  if (Array.isArray(node)) {
    for (const item of node) walkYoutubeHits(item, hits);
    return;
  }
  if (!node || typeof node !== 'object') return;
  const record = node as Record<string, unknown>;
  const video = record.videoRenderer as
    | {
        videoId?: string;
        title?: { runs?: { text?: string }[] };
        ownerText?: { runs?: { text?: string }[] };
        lengthText?: { simpleText?: string };
      }
    | undefined;
  if (video?.videoId) {
    hits.push({
      id: video.videoId,
      title: video.title?.runs?.[0]?.text ?? '',
      channel: video.ownerText?.runs?.[0]?.text ?? '',
      duration: parseClock(video.lengthText?.simpleText),
    });
  }
  for (const value of Object.values(record)) walkYoutubeHits(value, hits);
}

function unwantedVersion(candidate: string, wanted: string) {
  const flags = ['remix', 'cover', 'karaoke', 'nightcore', 'sped up', 'slowed', '8d', 'instrumental'];
  const hay = normalize(candidate);
  const need = normalize(wanted);
  return flags.some((flag) => hay.includes(flag) && !need.includes(flag));
}

function scoreHit(hit: YoutubeHit, title: string, artist: string, duration?: number) {
  if (!hit.title || (hit.duration > 0 && hit.duration < 45)) return -1;
  if (unwantedVersion(hit.title, title)) return -1;
  const wantedTitle = normalize(cleanSearchTitle(title) || title);
  const wantedArtist = normalize(artist.split(',')[0] ?? artist);
  const hay = normalize(`${hit.title} ${hit.channel}`);
  if (!wantedTitle || !hay.includes(wantedTitle)) return -1;
  let score = 10;
  if (wantedArtist && hay.includes(wantedArtist)) score += 8;
  if (normalize(hit.channel).includes(wantedArtist)) score += 4;
  if (duration && hit.duration) {
    const delta = Math.abs(hit.duration - duration);
    if (delta <= 8) score += 8;
    else if (delta <= 20) score += 4;
    else if (delta > 45) score -= 6;
  }
  if (hit.duration >= 90) score += 2;
  return score;
}

async function searchYoutube(title: string, artist: string, duration?: number) {
  const query = `${artist} ${cleanSearchTitle(title) || title}`.trim();
  const response = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`, {
    headers: YOUTUBE_HEADERS,
  });
  if (!response.ok) return null;
  const html = await response.text();
  const raw = extractJsonObject(html, 'ytInitialData');
  if (!raw) return null;
  const hits: YoutubeHit[] = [];
  walkYoutubeHits(JSON.parse(raw), hits);
  const ranked = hits
    .map((hit) => ({ hit, score: scoreHit(hit, title, artist, duration) }))
    .filter((item) => item.score >= 10)
    .sort((a, b) => b.score - a.score);
  return ranked[0]?.hit ?? null;
}

async function artworkFor(track: LibraryTrack) {
  const match = await resolveArtwork({
    title: track.title,
    artist: track.artist,
    album: track.album,
    isrc: track.isrc,
    artworkUrl: track.artworkUrl,
  });
  return match?.artworkUrl;
}

function toOfficialTrack(
  track: LibraryTrack,
  hit: { youtubeId?: string; soundcloudId?: string; duration?: number; artworkUrl?: string },
): Track {
  const catalog = matchingCatalogTrack(track);
  return {
    id: track.id,
    title: track.title,
    artist: track.artist,
    album: track.album ?? catalog?.album ?? '',
    genre: track.genre ?? catalog?.genre ?? 'pop',
    duration: hit.duration || track.duration || catalog?.duration || 0,
    audioUrl: '',
    color: catalog?.color ?? '#6D4AFF',
    youtubeId: hit.youtubeId,
    soundcloudId: hit.soundcloudId,
    artworkUrl: hit.artworkUrl,
    isrc: track.isrc ?? catalog?.isrc,
    albumId: track.albumId ?? catalog?.albumId,
    featuredArtists: track.featuredArtists ?? catalog?.featuredArtists,
    artistPicture: catalog?.artistPicture,
    releaseDate: catalog?.releaseDate,
    rank: catalog?.rank,
    tags: catalog?.tags,
    providerId: catalog?.providerId,
    source: catalog?.source,
  };
}

export async function resolveFullTrack(track: LibraryTrack): Promise<Track | null> {
  const catalog = matchingCatalogTrack(track);
  const seed: LibraryTrack = {
    ...track,
    title: catalog?.title ?? track.title,
    artist: catalog?.artist ?? track.artist,
    album: track.album ?? catalog?.album,
    genre: track.genre ?? catalog?.genre,
    duration: track.duration ?? catalog?.duration,
    artworkUrl: track.artworkUrl ?? catalog?.artworkUrl,
    isrc: track.isrc ?? catalog?.isrc,
    albumId: track.albumId ?? catalog?.albumId,
    featuredArtists: track.featuredArtists ?? catalog?.featuredArtists,
  };

  const cacheKey = `${normalize(seed.artist)}|${normalize(seed.title)}|${seed.youtubeId ?? ''}|${seed.soundcloudId ?? ''}`;
  if (cache.has(cacheKey)) {
    const cached = cache.get(cacheKey);
    return cached ? { ...cached, id: track.id, artworkUrl: cached.artworkUrl ?? seed.artworkUrl } : null;
  }

  const artworkUrl = await artworkFor(seed);
  let resolved: Track | null = null;
  if (seed.soundcloudId) {
    resolved = toOfficialTrack(seed, {
      soundcloudId: seed.soundcloudId,
      duration: seed.duration,
      artworkUrl,
    });
  } else if (seed.youtubeId) {
    resolved = toOfficialTrack(seed, {
      youtubeId: seed.youtubeId,
      duration: seed.duration,
      artworkUrl,
    });
  } else {
    const hit = await searchYoutube(seed.title, seed.artist, seed.duration);
    if (hit) {
      resolved = toOfficialTrack(seed, {
        youtubeId: hit.id,
        duration: hit.duration || seed.duration,
        artworkUrl,
      });
    }
  }

  cache.set(cacheKey, resolved);
  return resolved ? { ...resolved, id: track.id } : null;
}

async function mapPool<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>) {
  const output = new Array<R>(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next;
      next += 1;
      output[index] = await worker(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return output;
}

export async function resolveFullTracksDirect(tracks: LibraryTrack[]) {
  const resolved = await mapPool(tracks, 3, (track) => resolveFullTrack(track));
  return resolved.filter((track): track is Track => Boolean(track));
}

export function isOfficialPlayback(track: Track | null | undefined) {
  return Boolean(track?.youtubeId || track?.soundcloudId);
}
