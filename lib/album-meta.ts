import { Platform } from 'react-native';

import { CATALOG } from '@/data/catalog';
import { getAlbumById } from '@/lib/catalog-index';
import type { Track } from '@/types/music';

export type AlbumReleaseType = 'album' | 'ep' | 'single' | 'unknown';

export type AlbumMeta = {
  id: string;
  title: string;
  artist: string;
  artworkUrl?: string;
  releaseDate?: string;
  recordType: AlbumReleaseType;
  duration?: number;
  tracks: Track[];
  source: 'catalog' | 'deezer';
};

const cache = new Map<string, AlbumMeta>();
let PROVIDER_TRACKS = new Map(CATALOG.filter((track) => track.providerId).map((track) => [track.providerId as string, track]));
let ISRC_TRACKS = new Map(CATALOG.filter((track) => track.isrc).map((track) => [track.isrc as string, track]));

export function rebuildAlbumLookups() {
  PROVIDER_TRACKS = new Map(CATALOG.filter((track) => track.providerId).map((track) => [track.providerId as string, track]));
  ISRC_TRACKS = new Map(CATALOG.filter((track) => track.isrc).map((track) => [track.isrc as string, track]));
}

function mapRecordType(value?: string): AlbumReleaseType {
  if (value === 'album' || value === 'ep' || value === 'single') return value;
  return 'unknown';
}

function catalogAlbumMeta(albumId: string): AlbumMeta | null {
  const album = getAlbumById(albumId);
  if (!album) return null;
  return {
    id: albumId,
    title: album.title,
    artist: album.artist,
    artworkUrl: album.artworkUrl,
    releaseDate: album.releaseDate,
    recordType: album.tracks.length === 1 ? 'single' : 'unknown',
    duration: album.duration,
    tracks: album.tracks,
    source: 'catalog',
  };
}

function trackFromDeezer(
  row: {
    id?: number;
    title?: string;
    duration?: number;
    isrc?: string;
    artist?: { name?: string };
    contributors?: { name?: string }[];
  },
  album: { id: string; title: string; artist: string; artworkUrl?: string; releaseDate?: string; genre: Track['genre']; color: string },
): Track | null {
  if (!row.id || !row.title) return null;
  const existing = PROVIDER_TRACKS.get(String(row.id)) ?? (row.isrc ? ISRC_TRACKS.get(row.isrc) : undefined);
  if (existing) return existing;
  const featured = (row.contributors ?? [])
    .map((item) => item.name)
    .filter((name): name is string => Boolean(name) && name !== (row.artist?.name || album.artist));
  return {
    id: `dz-${row.id}`,
    title: row.title,
    artist: row.artist?.name || album.artist,
    featuredArtists: featured.length ? featured : undefined,
    album: album.title,
    albumId: album.id,
    genre: album.genre,
    duration: Number(row.duration) || 0,
    audioUrl: '',
    color: album.color,
    artworkUrl: album.artworkUrl,
    isrc: row.isrc,
    releaseDate: album.releaseDate,
    providerId: String(row.id),
    source: 'deezer',
    playback: 'resolve',
  };
}

async function fetchDeezerAlbum(albumId: string): Promise<AlbumMeta | null> {
  const [albumResponse, tracksResponse] = await Promise.all([
    fetch(`https://api.deezer.com/album/${albumId}`),
    fetch(`https://api.deezer.com/album/${albumId}/tracks?limit=100`),
  ]);
  if (!albumResponse.ok) return null;
  const album = (await albumResponse.json()) as {
    id?: number;
    title?: string;
    record_type?: string;
    release_date?: string;
    duration?: number;
    cover_xl?: string;
    artist?: { name?: string };
    error?: unknown;
  };
  if (!album.id || album.error) return null;
  const tracksPayload = tracksResponse.ok ? ((await tracksResponse.json()) as { data?: unknown[] }) : { data: [] };
  const catalog = catalogAlbumMeta(albumId);
  const seed = catalog?.tracks[0] ?? getAlbumById(albumId)?.tracks[0];
  const mapped = (Array.isArray(tracksPayload.data) ? tracksPayload.data : [])
    .map((row) =>
      trackFromDeezer(row as Parameters<typeof trackFromDeezer>[0], {
        id: albumId,
        title: album.title || catalog?.title || 'Album',
        artist: album.artist?.name || catalog?.artist || 'Artiste',
        artworkUrl: album.cover_xl || catalog?.artworkUrl,
        releaseDate: album.release_date || catalog?.releaseDate,
        genre: seed?.genre ?? 'pop',
        color: seed?.color ?? '#7C5CFF',
      }),
    )
    .filter((track): track is Track => Boolean(track));

  const tracks = mapped.length > 0 ? mapped : (catalog?.tracks ?? []);
  return {
    id: albumId,
    title: album.title || catalog?.title || 'Album',
    artist: album.artist?.name || catalog?.artist || 'Artiste',
    artworkUrl: album.cover_xl || catalog?.artworkUrl,
    releaseDate: album.release_date || catalog?.releaseDate,
    recordType: mapRecordType(album.record_type),
    duration: album.duration || tracks.reduce((total, track) => total + track.duration, 0),
    tracks,
    source: 'deezer',
  };
}

export async function loadAlbumMeta(albumId: string): Promise<AlbumMeta | null> {
  const cached = cache.get(albumId);
  if (cached) return cached;
  const fallback = catalogAlbumMeta(albumId);

  try {
    if (Platform.OS === 'web') {
      const response = await fetch(`/album-meta?id=${encodeURIComponent(albumId)}`);
      if (response.ok) {
        const payload = (await response.json()) as AlbumMeta;
        if (payload?.tracks) {
          cache.set(albumId, payload);
          return payload;
        }
      }
    } else if (/^\d+$/.test(albumId)) {
      const remote = await fetchDeezerAlbum(albumId);
      if (remote) {
        cache.set(albumId, remote);
        return remote;
      }
    }
  } catch {
    // Keep the catalog fallback when the public album endpoint is unavailable.
  }

  if (fallback) cache.set(albumId, fallback);
  return fallback;
}

export async function loadAlbumMetaDirect(albumId: string) {
  if (/^\d+$/.test(albumId)) {
    const remote = await fetchDeezerAlbum(albumId);
    if (remote) return remote;
  }
  return catalogAlbumMeta(albumId);
}
