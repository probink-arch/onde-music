import { CATALOG, GENRE_LABELS, isRapTrack, trackHasGenre } from '@/data/catalog';
import { normalize } from '@/lib/text';
import type { BrowseGenre, Genre, Track } from '@/types/music';

export type IndexedArtist = {
  id: string;
  name: string;
  picture?: string;
  artworkUrl?: string;
  genres: Genre[];
  trackCount: number;
  mainCount: number;
  rank: number;
  rap: boolean;
};

export type IndexedAlbum = {
  id: string;
  title: string;
  artist: string;
  artistId: string;
  artworkUrl?: string;
  color: string;
  releaseDate?: string;
  year?: string;
  tracks: Track[];
  duration: number;
};

function slugify(value: string) {
  return normalize(value).replace(/\s+/g, '-') || 'inconnu';
}

export function artistIdFromName(name: string) {
  return slugify(name);
}

export function albumIdFromTrack(track: Track) {
  return track.albumId || `album-${slugify(track.artist)}-${slugify(track.album)}`;
}

function pickCanonicalName(spellings: Map<string, number>, mainSpellings: Map<string, number>) {
  const ranked = [...(mainSpellings.size ? mainSpellings : spellings).entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return ranked[0]?.[0] ?? 'Artiste';
}

type ArtistBucket = {
  spellings: Map<string, number>;
  mainSpellings: Map<string, number>;
  picture?: string;
  artworkUrl?: string;
  genres: Map<Genre, number>;
  tracks: Track[];
  rank: number;
};

let artistBuckets = new Map<string, ArtistBucket>();
let albumBuckets = new Map<string, IndexedAlbum>();

export let ARTISTS: IndexedArtist[] = [];
export let ALBUMS: IndexedAlbum[] = [];

let ARTISTS_BY_ID = new Map<string, IndexedArtist>();
let ALBUMS_BY_ID = new Map<string, IndexedAlbum>();
let TRACKS_BY_ARTIST = new Map<string, Track[]>();
let ALBUMS_BY_ARTIST = new Map<string, IndexedAlbum[]>();
const POPULAR_ARTISTS = new Map<string, IndexedArtist[]>();
const ALBUMS_BY_GENRE = new Map<string, IndexedAlbum[]>();
let NEWEST_ALBUMS: IndexedAlbum[] = [];
const SIMILAR_ARTISTS = new Map<string, IndexedArtist[]>();
let ARTIST_SEARCH: { artist: IndexedArtist; haystack: string }[] = [];
let ALBUM_SEARCH: { album: IndexedAlbum; haystack: string }[] = [];

export function rebuildCatalogIndex() {
  artistBuckets = new Map();
  albumBuckets = new Map();
  POPULAR_ARTISTS.clear();
  ALBUMS_BY_GENRE.clear();
  SIMILAR_ARTISTS.clear();

for (const track of CATALOG) {
  const names = [track.artist, ...(track.featuredArtists ?? [])];
  for (const name of names) {
    const id = artistIdFromName(name);
    const current = artistBuckets.get(id) ?? {
      spellings: new Map<string, number>(),
      mainSpellings: new Map<string, number>(),
      genres: new Map<Genre, number>(),
      tracks: [],
      rank: 0,
    };
    current.spellings.set(name, (current.spellings.get(name) ?? 0) + 1);
    if (name === track.artist) {
      current.mainSpellings.set(name, (current.mainSpellings.get(name) ?? 0) + 1);
      current.picture = current.picture ?? track.artistPicture;
    }
    current.artworkUrl = current.artworkUrl ?? track.artworkUrl;
    current.genres.set(track.genre, (current.genres.get(track.genre) ?? 0) + 1);
    for (const tag of track.tags ?? []) {
      if (tag in GENRE_LABELS && tag !== 'rap') {
        current.genres.set(tag as Genre, (current.genres.get(tag as Genre) ?? 0) + 1);
      }
    }
    if (!current.tracks.some((item) => item.id === track.id)) current.tracks.push(track);
    current.rank = Math.max(current.rank, track.rank ?? 0);
    artistBuckets.set(id, current);
  }

  const albumId = albumIdFromTrack(track);
  const album = albumBuckets.get(albumId);
  if (album) {
    album.tracks.push(track);
    album.duration += track.duration;
    if ((track.releaseDate ?? '') < (album.releaseDate ?? '9999')) album.releaseDate = track.releaseDate ?? album.releaseDate;
    continue;
  }
  albumBuckets.set(albumId, {
    id: albumId,
    title: track.album,
    artist: track.artist,
    artistId: artistIdFromName(track.artist),
    artworkUrl: track.artworkUrl,
    color: track.color,
    releaseDate: track.releaseDate,
    year: track.releaseDate?.slice(0, 4),
    tracks: [track],
    duration: track.duration,
  });
}

ARTISTS = [...artistBuckets.entries()]
  .map(([id, bucket]) => ({
    id,
    name: pickCanonicalName(bucket.spellings, bucket.mainSpellings),
    picture: bucket.picture,
    artworkUrl: bucket.artworkUrl,
    genres: [...bucket.genres.entries()].sort((a, b) => b[1] - a[1]).map(([genre]) => genre),
    trackCount: bucket.tracks.length,
    mainCount: bucket.tracks.filter((track) => artistIdFromName(track.artist) === id).length,
    rank: bucket.rank,
    rap: bucket.tracks.some((track) => isRapTrack(track)),
  }))
  .sort((a, b) => b.rank - a.rank || b.trackCount - a.trackCount);

ALBUMS = [...albumBuckets.values()].sort(
  (a, b) => b.tracks.length - a.tracks.length || (b.tracks[0]?.rank ?? 0) - (a.tracks[0]?.rank ?? 0),
);

ARTISTS_BY_ID = new Map(ARTISTS.map((artist) => [artist.id, artist]));
ALBUMS_BY_ID = new Map(ALBUMS.map((album) => [album.id, album]));
TRACKS_BY_ARTIST = new Map<string, Track[]>();
ALBUMS_BY_ARTIST = new Map<string, IndexedAlbum[]>();
NEWEST_ALBUMS = [...ALBUMS]
  .filter((album) => album.releaseDate)
  .sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
ARTIST_SEARCH = ARTISTS.map((artist) => ({ artist, haystack: normalize(artist.name) }));
ALBUM_SEARCH = ALBUMS.map((album) => ({ album, haystack: normalize(`${album.title} ${album.artist}`) }));

for (const artist of ARTISTS) {
  const tracks = (artistBuckets.get(artist.id)?.tracks ?? []).sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0));
  TRACKS_BY_ARTIST.set(artist.id, tracks);
  ALBUMS_BY_ARTIST.set(artist.id, []);
}

for (const album of ALBUMS) {
  const artistIds = new Set<string>([album.artistId]);
  for (const track of album.tracks) {
    for (const name of track.featuredArtists ?? []) artistIds.add(artistIdFromName(name));
  }
  for (const artistId of artistIds) {
    const list = ALBUMS_BY_ARTIST.get(artistId);
    if (list) list.push(album);
    else ALBUMS_BY_ARTIST.set(artistId, [album]);
  }
}
}

export function getArtistById(id: string) {
  return ARTISTS_BY_ID.get(id);
}

export function getArtistByName(name: string) {
  return ARTISTS_BY_ID.get(artistIdFromName(name));
}

export function getAlbumById(id: string) {
  return ALBUMS_BY_ID.get(id);
}

export function artistAllTracks(artistId: string) {
  return TRACKS_BY_ARTIST.get(artistId) ?? [];
}

export function artistMainTracks(artistId: string) {
  return artistAllTracks(artistId).filter((track) => artistIdFromName(track.artist) === artistId);
}

export function artistCollaborations(artistId: string) {
  return artistAllTracks(artistId).filter((track) => artistIdFromName(track.artist) !== artistId);
}

export function artistAlbums(artistId: string) {
  return (ALBUMS_BY_ARTIST.get(artistId) ?? []).filter((album) => album.tracks.length > 1);
}

export function artistSingles(artistId: string) {
  return (ALBUMS_BY_ARTIST.get(artistId) ?? []).filter((album) => album.tracks.length <= 1);
}

export function similarArtists(artistId: string, limit = 10) {
  const cached = SIMILAR_ARTISTS.get(artistId);
  if (cached) return cached.slice(0, limit);
  const artist = getArtistById(artistId);
  if (!artist) return [];
  const genreSet = new Set(artist.genres);
  const collaborators = new Set(
    artistAllTracks(artistId).flatMap((track) => [track.artist, ...(track.featuredArtists ?? [])].map(artistIdFromName)),
  );
  const ranked = ARTISTS.filter((item) => item.id !== artistId)
    .map((item) => {
      const sharedGenres = item.genres.filter((genre) => genreSet.has(genre)).length;
      const collab = collaborators.has(item.id) ? 4 : 0;
      return { artist: item, score: sharedGenres * 2 + collab + (item.rap === artist.rap ? 1 : 0) };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || b.artist.rank - a.artist.rank)
    .map((item) => item.artist);
  SIMILAR_ARTISTS.set(artistId, ranked);
  return ranked.slice(0, limit);
}

export function popularArtists(limit = 14, genre?: BrowseGenre) {
  const cacheKey = genre ?? '';
  let ranked = POPULAR_ARTISTS.get(cacheKey);
  if (!ranked) {
    ranked = ARTISTS.filter((artist) => {
      if (!genre) return true;
      if (genre === 'rap') return artist.rap;
      const mains = artistMainTracks(artist.id);
      const pool = mains.length ? mains : artistAllTracks(artist.id);
      if (pool.length === 0) return false;
      const matches = pool.filter((track) => trackHasGenre(track, genre)).length;
      return artist.genres[0] === genre || matches / pool.length >= 0.5;
    });
    POPULAR_ARTISTS.set(cacheKey, ranked);
  }
  return ranked.slice(0, limit);
}

export function albumsByGenre(genre: BrowseGenre, limit = 14) {
  let albums = ALBUMS_BY_GENRE.get(genre);
  if (!albums) {
    albums = ALBUMS.filter((album) => album.tracks.some((track) => trackHasGenre(track, genre)));
    ALBUMS_BY_GENRE.set(genre, albums);
  }
  return albums.slice(0, limit);
}

export function newestAlbums(limit = 14) {
  return NEWEST_ALBUMS.slice(0, limit);
}

export function searchArtists(query: string, limit = 12) {
  const key = normalize(query);
  if (!key) return [];
  return ARTIST_SEARCH.filter((item) => item.haystack.includes(key))
    .slice(0, limit)
    .map((item) => item.artist);
}

export function searchAlbums(query: string, limit = 12) {
  const key = normalize(query);
  if (!key) return [];
  return ALBUM_SEARCH.filter((item) => item.haystack.includes(key))
    .slice(0, limit)
    .map((item) => item.album);
}

export function genreLabelsForArtist(artist: IndexedArtist) {
  return artist.genres.slice(0, 4).map((genre) => GENRE_LABELS[genre] ?? genre);
}
