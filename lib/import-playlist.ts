import { CATALOG, SAMPLE_IMPORTS } from '@/data/catalog';
import { normalize } from '@/lib/text';
import type { ImportDraft, LibraryTrack, ServiceId } from '@/types/music';

const SERVICE_HOSTS: { id: ServiceId; hosts: string[] }[] = [
  { id: 'spotify', hosts: ['spotify.com', 'open.spotify.com'] },
  { id: 'apple', hosts: ['music.apple.com', 'itunes.apple.com'] },
  { id: 'youtube', hosts: ['music.youtube.com', 'youtube.com', 'youtu.be'] },
  { id: 'soundcloud', hosts: ['soundcloud.com'] },
  { id: 'deezer', hosts: ['deezer.com', 'deezer.page.link'] },
];

export function detectServiceFromUrl(value: string): ServiceId | null {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed.startsWith('http')) {
    return null;
  }
  try {
    const host = new URL(trimmed).hostname.replace(/^www\./, '');
    return SERVICE_HOSTS.find((entry) => entry.hosts.some((item) => host === item || host.endsWith(`.${item}`)))
      ?.id ?? null;
  } catch {
    return null;
  }
}

export function matchCatalogTrack(title: string, artist: string) {
  const titleKey = normalize(title);
  const artistKey = normalize(artist);
  return CATALOG.find((track) => {
    const sameTitle = normalize(track.title) === titleKey;
    const sameArtist = !artistKey || normalize(track.artist) === artistKey;
    return sameTitle && sameArtist;
  });
}

function parseLine(line: string): LibraryTrack | null {
  const cleaned = line.replace(/^\d+[\).\-\s]+/, '').trim();
  if (!cleaned) {
    return null;
  }

  const separators = [' - ', ' – ', ' — ', ' | ', '\t'];
  let title = cleaned;
  let artist = 'Artiste inconnu';

  for (const separator of separators) {
    if (cleaned.includes(separator)) {
      const [left, right] = cleaned.split(separator);
      if (left && right) {
        artist = left.trim();
        title = right.trim();
      }
      break;
    }
  }

  const catalog = matchCatalogTrack(title, artist === 'Artiste inconnu' ? '' : artist);
  return {
    id: `${normalize(artist)}-${normalize(title)}-${Math.random().toString(36).slice(2, 8)}`,
    title: catalog?.title ?? title,
    artist: catalog?.artist ?? artist,
    album: catalog?.album,
    genre: catalog?.genre,
    catalogId: catalog?.id,
    duration: catalog?.duration,
    artworkUrl: catalog?.artworkUrl,
    isrc: catalog?.isrc,
  };
}

export function parseTrackList(text: string): LibraryTrack[] {
  return text
    .split(/\r?\n/)
    .map(parseLine)
    .filter((track): track is LibraryTrack => track !== null);
}

export function buildImportDraft(options: {
  service: ServiceId;
  url?: string;
  list?: string;
  name?: string;
}): ImportDraft {
  const tracks = parseTrackList(options.list ?? '');
  const sample = SAMPLE_IMPORTS[options.service];
  return {
    name: options.name?.trim() || sample.name,
    source: options.service,
    sourceUrl: options.url?.trim() || undefined,
    tracks,
  };
}

export function sampleListFor(service: ServiceId) {
  return SAMPLE_IMPORTS[service];
}
