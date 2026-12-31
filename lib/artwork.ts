import { normalize } from '@/lib/text';
import type { LibraryTrack } from '@/types/music';

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'application/json',
  'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
};

const MUSICBRAINZ_HEADERS = {
  'User-Agent': 'OndeMusic/1.0 (https://onde.music; artwork lookup)',
  Accept: 'application/json',
};

const TRUSTED_HOSTS = [
  'dzcdn.net',
  'deezer.com',
  'mzstatic.com',
  'scdn.co',
  'sndcdn.com',
  'coverartarchive.org',
  'archive.org',
];

export type ArtworkQuery = {
  title: string;
  artist: string;
  album?: string;
  isrc?: string;
  artworkUrl?: string;
};

export type ArtworkMatch = {
  artworkUrl: string;
  album?: string;
  isrc?: string;
};

const memoryCache = new Map<string, ArtworkMatch | null>();

function cacheKey(query: ArtworkQuery) {
  return [normalize(query.artist), normalize(query.title), normalize(query.album ?? ''), query.isrc ?? '', query.artworkUrl ?? ''].join(
    '|',
  );
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function isTrustedArtworkUrl(url?: string) {
  if (!url || !/^https:\/\//i.test(url)) return false;
  const host = hostOf(url);
  return TRUSTED_HOSTS.some((trusted) => host === trusted || host.endsWith(`.${trusted}`));
}

export function upgradeArtworkUrl(url: string) {
  return url
    .replace('{w}x{h}', '1000x1000')
    .replace('{f}', 'jpg')
    .replace(/\/\d+x\d+bb\./, '/1000x1000bb.')
    .replace(/\/\d+x\d+cw\./, '/1000x1000cw.')
    .replace(/-\d+x\d+\.(jpg|png|webp)/i, '-t500x500.$1')
    .replace(/-large\.(jpg|png|webp)/i, '-t500x500.$1')
    .replace(/\/\d+x\d+-000000-80-0-0\.jpg/, '/1000x1000-000000-80-0-0.jpg');
}

export function largestArtwork(sources?: { url?: string; width?: number | null; height?: number | null }[]) {
  const ranked = [...(sources ?? [])]
    .filter((source) => source.url)
    .sort((a, b) => (b.width ?? 0) - (a.width ?? 0));
  return ranked[0]?.url;
}

function coreTitle(value: string) {
  return normalize(value)
    .replace(
      /\b(remaster(?:ed)?|radio edit|explicit|clean|deluxe|bonus|mono|stereo|version|edit|mix|feat|ft)\b/g,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function titlesMatch(wanted: string, candidate: string) {
  const left = coreTitle(wanted);
  const right = coreTitle(candidate);
  if (!left || !right) return false;
  if (left === right) return true;
  const shorter = left.length <= right.length ? left : right;
  const longer = left.length <= right.length ? right : left;
  return shorter.length >= 4 && (longer.startsWith(`${shorter} `) || longer.startsWith(shorter));
}

function artistsMatch(wanted: string, candidate: string) {
  const hay = normalize(candidate);
  if (!hay) return false;
  return wanted
    .split(/,|&| feat\.? | ft\.? /i)
    .map((part) => normalize(part))
    .filter(Boolean)
    .some((part) => hay.includes(part) || part.includes(hay));
}

function unwantedVersion(candidate: string, wanted: string) {
  const flags = ['remix', 'cover', 'karaoke', 'nightcore', 'sped up', 'slowed', '8d', 'instrumental', 'tribute'];
  const hay = normalize(candidate);
  const need = normalize(wanted);
  return flags.some((flag) => hay.includes(flag) && !need.includes(flag));
}

function albumBonus(wanted: string | undefined, candidate: string | undefined) {
  if (!wanted || !candidate) return 0;
  const left = normalize(wanted);
  const right = normalize(candidate);
  if (!left || !right) return 0;
  if (left === right || right.includes(left) || left.includes(right)) return 6;
  return 0;
}

async function fetchJson<T>(url: string, headers: Record<string, string> = BROWSER_HEADERS): Promise<T | null> {
  try {
    const response = await fetch(url, { headers });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

type DeezerTrack = {
  title?: string;
  isrc?: string;
  artist?: { name?: string };
  album?: { title?: string; cover_xl?: string; cover_big?: string };
};

function deezerCover(track: DeezerTrack | null | undefined) {
  const cover = track?.album?.cover_xl || track?.album?.cover_big;
  return cover ? upgradeArtworkUrl(cover) : undefined;
}

function verifiedDeezer(track: DeezerTrack | null | undefined, query: ArtworkQuery) {
  if (!track?.title || !track.artist?.name) return null;
  if (unwantedVersion(track.title, query.title)) return null;
  if (!titlesMatch(query.title, track.title) || !artistsMatch(query.artist, track.artist.name)) return null;
  const artworkUrl = deezerCover(track);
  if (!artworkUrl) return null;
  return {
    artworkUrl,
    album: track.album?.title,
    isrc: track.isrc,
    score: 10 + albumBonus(query.album, track.album?.title),
  };
}

async function fromDeezerIsrc(query: ArtworkQuery) {
  if (!query.isrc) return null;
  const track = await fetchJson<DeezerTrack>(`https://api.deezer.com/track/isrc:${encodeURIComponent(query.isrc)}`);
  return verifiedDeezer(track, query);
}

async function fromDeezerSearch(query: ArtworkQuery) {
  const strict = `artist:"${query.artist.split(',')[0]?.trim() ?? query.artist}" track:"${query.title}"`;
  const payload = await fetchJson<{ data?: DeezerTrack[] }>(
    `https://api.deezer.com/search?q=${encodeURIComponent(strict)}&limit=8`,
  );
  const ranked = (payload?.data ?? [])
    .map((track) => verifiedDeezer(track, query))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .sort((a, b) => b.score - a.score);
  if (ranked[0]) return ranked[0];

  const loose = await fetchJson<{ data?: DeezerTrack[] }>(
    `https://api.deezer.com/search?q=${encodeURIComponent(`${query.artist} ${query.title}`)}&limit=8`,
  );
  return (
    (loose?.data ?? [])
      .map((track) => verifiedDeezer(track, query))
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .sort((a, b) => b.score - a.score)[0] ?? null
  );
}

type ItunesHit = {
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
};

async function fromItunes(query: ArtworkQuery) {
  const term = `${query.artist} ${query.title}`.trim();
  const payload = await fetchJson<{ results?: ItunesHit[] }>(
    `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=8`,
  );
  const ranked = (payload?.results ?? [])
    .map((hit) => {
      if (!hit.trackName || !hit.artistName || !hit.artworkUrl100) return null;
      if (unwantedVersion(hit.trackName, query.title)) return null;
      if (!titlesMatch(query.title, hit.trackName) || !artistsMatch(query.artist, hit.artistName)) return null;
      return {
        artworkUrl: upgradeArtworkUrl(hit.artworkUrl100),
        album: hit.collectionName,
        score: 8 + albumBonus(query.album, hit.collectionName),
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .sort((a, b) => b.score - a.score);
  return ranked[0] ?? null;
}

async function fromMusicBrainz(query: ArtworkQuery) {
  if (!query.isrc) return null;
  const payload = await fetchJson<{
    recordings?: { title?: string; releases?: { id?: string; title?: string }[]; 'artist-credit'?: { name?: string }[] }[];
  }>(`https://musicbrainz.org/ws/2/recording?query=${encodeURIComponent(`isrc:${query.isrc}`)}&fmt=json`, MUSICBRAINZ_HEADERS);
  const recording = payload?.recordings?.[0];
  if (!recording?.title || !titlesMatch(query.title, recording.title)) return null;
  const artist = recording['artist-credit']?.map((item) => item.name).filter(Boolean).join(' ') ?? '';
  if (artist && !artistsMatch(query.artist, artist)) return null;
  const releaseId = recording.releases?.[0]?.id;
  if (!releaseId) return null;
  const artworkUrl = `https://coverartarchive.org/release/${releaseId}/front-500`;
  try {
    const response = await fetch(artworkUrl, { method: 'HEAD', headers: MUSICBRAINZ_HEADERS, redirect: 'follow' });
    if (!response.ok) return null;
  } catch {
    return null;
  }
  return { artworkUrl, album: recording.releases?.[0]?.title, isrc: query.isrc };
}

export async function resolveArtwork(query: ArtworkQuery): Promise<ArtworkMatch | null> {
  const key = cacheKey(query);
  if (memoryCache.has(key)) return memoryCache.get(key) ?? null;

  if (query.artworkUrl && isTrustedArtworkUrl(query.artworkUrl)) {
    const match = { artworkUrl: upgradeArtworkUrl(query.artworkUrl), album: query.album, isrc: query.isrc };
    memoryCache.set(key, match);
    return match;
  }

  const match =
    (await fromDeezerIsrc(query)) ||
    (await fromDeezerSearch(query)) ||
    (await fromItunes(query)) ||
    (await fromMusicBrainz(query));

  const resolved = match ? { artworkUrl: match.artworkUrl, album: match.album, isrc: match.isrc } : null;
  if (resolved) memoryCache.set(key, resolved);
  return resolved;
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

export async function fillMissingArtwork(tracks: LibraryTrack[]) {
  return mapPool(tracks, 3, async (track) => {
    if (track.artworkUrl && isTrustedArtworkUrl(track.artworkUrl)) {
      return { ...track, artworkUrl: upgradeArtworkUrl(track.artworkUrl) };
    }
    const match = await resolveArtwork({
      title: track.title,
      artist: track.artist,
      album: track.album,
      isrc: track.isrc,
    });
    if (!match) return { ...track, artworkUrl: undefined };
    return {
      ...track,
      artworkUrl: match.artworkUrl,
      album: track.album || match.album,
      isrc: track.isrc || match.isrc,
    };
  });
}
