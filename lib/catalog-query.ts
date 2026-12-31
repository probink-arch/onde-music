import { CATALOG, GENRE_LABELS, isRapTrack, trackHasGenre } from '@/data/catalog';
import { normalize } from '@/lib/text';
import type { BrowseGenre, Track } from '@/types/music';

export type CatalogArtist = {
  name: string;
  picture?: string;
  artworkUrl?: string;
  trackCount: number;
  rap: boolean;
};

export type CatalogAlbum = {
  key: string;
  title: string;
  artist: string;
  artworkUrl?: string;
  isrc?: string;
  color: string;
  tracks: Track[];
};

let SEARCH_INDEX = CATALOG.map((track) => ({
  track,
  haystack: normalize(
    [track.title, track.artist, track.album, ...(track.featuredArtists ?? []), GENRE_LABELS[track.genre], ...(track.tags ?? []).map((tag) => GENRE_LABELS[tag as BrowseGenre] ?? tag)].join(
      ' ',
    ),
  ),
}));

const SEARCH_CACHE = new Map<string, Track[]>();

export function searchCatalog(query: string, genre: BrowseGenre | null) {
  const key = normalize(query);
  const cacheKey = `${genre ?? ''}|${key}`;
  const cached = SEARCH_CACHE.get(cacheKey);
  if (cached) return cached;
  const hits = SEARCH_INDEX.filter(({ track, haystack }) => {
    if (genre && !trackHasGenre(track, genre)) return false;
    if (!key) return true;
    return haystack.includes(key);
  }).map((item) => item.track);
  SEARCH_CACHE.set(cacheKey, hits);
  return hits;
}

export function catalogSuggestions(query: string, limit = 6) {
  const key = normalize(query);
  if (!key) return [];
  const hits: Track[] = [];
  for (const item of SEARCH_INDEX) {
    if (!item.haystack.includes(key)) continue;
    hits.push(item.track);
    if (hits.length >= limit) break;
  }
  return hits;
}

const GENRE_TRACKS = new Map<BrowseGenre, Track[]>();
let TRENDING = [...CATALOG].sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0));
let NEWEST = [...CATALOG]
  .filter((track) => track.releaseDate)
  .sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
const SAMPLE_BY_GENRE = new Map<BrowseGenre, Track | undefined>();
const NEWEST_BY_GENRE = new Map<BrowseGenre, Track[]>();

export function rebuildCatalogQuery() {
  SEARCH_CACHE.clear();
  GENRE_TRACKS.clear();
  SAMPLE_BY_GENRE.clear();
  NEWEST_BY_GENRE.clear();
  SEARCH_INDEX = CATALOG.map((track) => ({
    track,
    haystack: normalize(
      [track.title, track.artist, track.album, ...(track.featuredArtists ?? []), GENRE_LABELS[track.genre], ...(track.tags ?? []).map((tag) => GENRE_LABELS[tag as BrowseGenre] ?? tag)].join(
        ' ',
      ),
    ),
  }));
  TRENDING = [...CATALOG].sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0));
  NEWEST = [...CATALOG]
    .filter((track) => track.releaseDate)
    .sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
}

export function tracksByGenre(genre: BrowseGenre, limit?: number) {
  let tracks = GENRE_TRACKS.get(genre);
  if (!tracks) {
    tracks = CATALOG.filter((track) => trackHasGenre(track, genre));
    GENRE_TRACKS.set(genre, tracks);
  }
  return typeof limit === 'number' ? tracks.slice(0, limit) : tracks;
}

export function trendingTracks(limit = 16) {
  return TRENDING.slice(0, limit);
}

export function newestTracks(limit = 16, genre?: BrowseGenre) {
  if (!genre) return NEWEST.slice(0, limit);
  let pool = NEWEST_BY_GENRE.get(genre);
  if (!pool) {
    pool = NEWEST.filter((track) => trackHasGenre(track, genre));
    NEWEST_BY_GENRE.set(genre, pool);
  }
  return pool.slice(0, limit);
}

export function catalogAlbums(limit?: number) {
  const map = new Map<string, CatalogAlbum>();
  for (const track of CATALOG) {
    const key = `${track.artist}|${track.album}`;
    const current = map.get(key);
    if (current) {
      current.tracks.push(track);
      continue;
    }
    map.set(key, {
      key,
      title: track.album,
      artist: track.artist,
      artworkUrl: track.artworkUrl,
      isrc: track.isrc,
      color: track.color,
      tracks: [track],
    });
  }
  const albums = [...map.values()].sort((a, b) => b.tracks.length - a.tracks.length || (b.tracks[0]?.rank ?? 0) - (a.tracks[0]?.rank ?? 0));
  return typeof limit === 'number' ? albums.slice(0, limit) : albums;
}

export function catalogArtists(limit?: number) {
  const map = new Map<string, CatalogArtist>();
  for (const track of CATALOG) {
    const names = [track.artist, ...(track.featuredArtists ?? [])];
    for (const name of names) {
      const current = map.get(name);
      if (current) {
        current.trackCount += 1;
        current.rap = current.rap || isRapTrack(track);
        continue;
      }
      map.set(name, {
        name,
        picture: name === track.artist ? track.artistPicture : undefined,
        artworkUrl: track.artworkUrl,
        trackCount: 1,
        rap: isRapTrack(track),
      });
    }
  }
  const artists = [...map.values()].sort((a, b) => Number(b.rap) - Number(a.rap) || b.trackCount - a.trackCount);
  return typeof limit === 'number' ? artists.slice(0, limit) : artists;
}

export function artistTracks(name: string) {
  return CATALOG.filter((track) => track.artist === name || track.featuredArtists?.includes(name));
}

export function albumTracks(artist: string, album: string) {
  return CATALOG.filter((track) => track.artist === artist && track.album === album);
}

export function sampleTrackForGenre(genre: BrowseGenre) {
  if (!SAMPLE_BY_GENRE.has(genre)) {
    SAMPLE_BY_GENRE.set(genre, CATALOG.find((track) => trackHasGenre(track, genre)));
  }
  return SAMPLE_BY_GENRE.get(genre);
}
