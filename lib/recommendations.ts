import { CATALOG, getTrackById, trackHasGenre } from '@/data/catalog';
import {
  artistAllTracks,
  getAlbumById,
  getArtistById,
  popularArtists,
  similarArtists,
  type IndexedArtist,
} from '@/lib/catalog-index';
import { tracksByGenre } from '@/lib/catalog-query';
import { normalize } from '@/lib/text';
import type { Genre, LibraryTrack, Playlist, Track } from '@/types/music';

export type TasteSignals = {
  playlists: Playlist[];
  recentIds: string[];
  favoriteIds: string[];
  followedArtistIds: string[];
  viewedAlbumIds: string[];
};

const ARTIST_GENRE = new Map<string, Genre>();
let MIXES: { id: string; title: string; genre: 'rap-fr' | 'rap-us' | 'drill' | 'trap' | 'pop' | 'electro' | 'chanson'; tracks: Track[] }[] = [];

export function rebuildRecommendations() {
  ARTIST_GENRE.clear();
  for (const track of CATALOG) {
    const key = normalize(track.artist);
    if (!ARTIST_GENRE.has(key)) ARTIST_GENRE.set(key, track.genre);
  }
  MIXES = [
    { id: 'mix-rap-fr', title: 'Rap français', genre: 'rap-fr' as const, tracks: tracksByGenre('rap-fr', 18) },
    { id: 'mix-rap-us', title: 'Rap US', genre: 'rap-us' as const, tracks: tracksByGenre('rap-us', 18) },
    { id: 'mix-drill', title: 'Drill', genre: 'drill' as const, tracks: tracksByGenre('drill', 16) },
    { id: 'mix-trap', title: 'Trap', genre: 'trap' as const, tracks: tracksByGenre('trap', 16) },
    { id: 'mix-pop', title: 'Pop actuelle', genre: 'pop' as const, tracks: tracksByGenre('pop', 14) },
    { id: 'mix-electro', title: 'Nuit électro', genre: 'electro' as const, tracks: tracksByGenre('electro', 14) },
    { id: 'mix-chanson', title: 'Variété française', genre: 'chanson' as const, tracks: tracksByGenre('chanson', 14) },
  ].filter((mix) => mix.tracks.length > 0);
  tasteCacheKey = '';
  tasteCacheScore = [];
  recommendCache = new Map();
  mixesCacheKey = '';
  mixesCache = [];
}

let tasteCacheKey = '';
let tasteCacheScore: { track: Track; score: number }[] = [];
let recommendCache = new Map<string, Track[]>();
let mixesCacheKey = '';
let mixesCache: { id: string; title: string; tracks: Track[] }[] = [];

function tasteKey(signals: TasteSignals) {
  return [
    signals.recentIds.join(','),
    signals.favoriteIds.join(','),
    signals.followedArtistIds.join(','),
    signals.viewedAlbumIds.join(','),
    signals.playlists.map((playlist) => `${playlist.id}:${playlist.updatedAt ?? playlist.importedAt}:${playlist.tracks.length}`).join('|'),
  ].join('#');
}

function genreFromTrack(track: LibraryTrack): Genre | undefined {
  if (track.genre) return track.genre;
  return ARTIST_GENRE.get(normalize(track.artist));
}

export function tasteLevel(signals: TasteSignals) {
  const events =
    signals.recentIds.length +
    signals.favoriteIds.length +
    signals.followedArtistIds.length +
    signals.viewedAlbumIds.length +
    signals.playlists.reduce((total, playlist) => total + playlist.tracks.length, 0);
  if (events >= 12) return 3;
  if (events >= 4) return 2;
  return 1;
}

function scoreCatalog(signals: TasteSignals) {
  const key = tasteKey(signals);
  if (key === tasteCacheKey && tasteCacheScore.length > 0) return tasteCacheScore;

  const genreScore = new Map<string, number>();
  const artistScore = new Map<string, number>();
  const knownCatalogIds = new Set<string>();
  const seen = new Set(signals.recentIds);

  for (const playlist of signals.playlists) {
    for (const track of playlist.tracks) {
      if (track.catalogId) knownCatalogIds.add(track.catalogId);
      const genre = genreFromTrack(track);
      if (genre) genreScore.set(genre, (genreScore.get(genre) ?? 0) + 2);
      artistScore.set(normalize(track.artist), (artistScore.get(normalize(track.artist)) ?? 0) + 3);
    }
  }

  for (const id of signals.favoriteIds) {
    const track = getTrackById(id);
    if (!track) continue;
    genreScore.set(track.genre, (genreScore.get(track.genre) ?? 0) + 3);
    artistScore.set(normalize(track.artist), (artistScore.get(normalize(track.artist)) ?? 0) + 4);
  }

  for (const id of signals.recentIds) {
    const track = getTrackById(id);
    if (!track) continue;
    genreScore.set(track.genre, (genreScore.get(track.genre) ?? 0) + 1);
    artistScore.set(normalize(track.artist), (artistScore.get(normalize(track.artist)) ?? 0) + 2);
  }

  for (const artistId of signals.followedArtistIds) {
    const artist = getArtistById(artistId);
    if (!artist) continue;
    artistScore.set(normalize(artist.name), (artistScore.get(normalize(artist.name)) ?? 0) + 6);
    for (const genre of artist.genres) genreScore.set(genre, (genreScore.get(genre) ?? 0) + 2);
  }

  for (const albumId of signals.viewedAlbumIds) {
    const tracks = getAlbumById(albumId)?.tracks ?? [];
    for (const track of tracks) {
      genreScore.set(track.genre, (genreScore.get(track.genre) ?? 0) + 1);
      artistScore.set(normalize(track.artist), (artistScore.get(normalize(track.artist)) ?? 0) + 2);
    }
  }

  const similarBoost = new Map<string, number>();
  if (tasteLevel(signals) >= 2) {
    for (const artistId of signals.followedArtistIds) {
      for (const similar of similarArtists(artistId, 6)) {
        similarBoost.set(similar.id, (similarBoost.get(similar.id) ?? 0) + 3);
      }
    }
  }

  tasteCacheScore = CATALOG.map((track) => {
    let score = 1;
    score += genreScore.get(track.genre) ?? 0;
    for (const tag of track.tags ?? []) score += (genreScore.get(tag) ?? 0) * 0.4;
    score += artistScore.get(normalize(track.artist)) ?? 0;
    for (const featured of track.featuredArtists ?? []) score += (artistScore.get(normalize(featured)) ?? 0) * 0.5;
    score += similarBoost.get(normalize(track.artist).replace(/\s+/g, '-')) ?? 0;
    if (seen.has(track.id)) score -= 3;
    if (knownCatalogIds.has(track.id)) score -= 1;
    if (tasteLevel(signals) === 1) score += (track.rank ?? 0) / 1_000_000;
    return { track, score };
  }).sort((a, b) => b.score - a.score);
  tasteCacheKey = key;
  recommendCache = new Map();
  mixesCacheKey = '';
  return tasteCacheScore;
}

export function recommendTracks(
  playlists: Playlist[],
  recentIds: string[],
  limit = 8,
  extra?: Partial<TasteSignals>,
): Track[] {
  const signals: TasteSignals = {
    playlists,
    recentIds,
    favoriteIds: extra?.favoriteIds ?? [],
    followedArtistIds: extra?.followedArtistIds ?? [],
    viewedAlbumIds: extra?.viewedAlbumIds ?? [],
  };
  const cacheKey = `${tasteKey(signals)}|${limit}`;
  const cached = recommendCache.get(cacheKey);
  if (cached) return cached;

  const scored = scoreCatalog(signals);
  const hasTaste = tasteLevel(signals) > 1;
  const pool = hasTaste
    ? scored
    : [...scored].sort(
        (a, b) => Number(trackHasGenre(b.track, 'rap')) - Number(trackHasGenre(a.track, 'rap')) || (b.track.rank ?? 0) - (a.track.rank ?? 0),
      );
  const unique: Track[] = [];
  const usedArtists = new Map<string, number>();
  for (const item of pool) {
    const count = usedArtists.get(item.track.artist) ?? 0;
    if (count >= 2) continue;
    unique.push(item.track);
    usedArtists.set(item.track.artist, count + 1);
    if (unique.length >= limit) break;
  }
  recommendCache.set(cacheKey, unique);
  return unique;
}

export function mixesFromCatalog() {
  return MIXES;
}

function uniqueTracks(tracks: Track[], used: Set<string>, limit: number) {
  const picked: Track[] = [];
  for (const track of tracks) {
    if (used.has(track.id)) continue;
    used.add(track.id);
    picked.push(track);
    if (picked.length >= limit) break;
  }
  if (picked.length < Math.min(limit, 8)) {
    for (const track of tracks) {
      if (picked.some((item) => item.id === track.id)) continue;
      picked.push(track);
      if (picked.length >= limit) break;
    }
  }
  return picked;
}

export function personalizedMixes(signals: TasteSignals) {
  const key = tasteKey(signals);
  if (key === mixesCacheKey && mixesCache.length > 0) return mixesCache;

  const used = new Set<string>();
  const forYou = uniqueTracks(recommendTracks(signals.playlists, signals.recentIds, 32, signals), used, 16);
  const preferredArtistIds = [
    ...signals.followedArtistIds,
    ...signals.favoriteIds
      .map((id) => getTrackById(id)?.artist)
      .filter((name): name is string => Boolean(name))
      .map((name) => normalize(name).replace(/\s+/g, '-')),
    ...signals.recentIds
      .map((id) => getTrackById(id)?.artist)
      .filter((name): name is string => Boolean(name))
      .map((name) => normalize(name).replace(/\s+/g, '-')),
  ];
  const preferredTracks = [...new Set(preferredArtistIds)].flatMap((id) => artistAllTracks(id));
  const followedTracks = uniqueTracks(preferredTracks.length ? preferredTracks : forYou, used, 16);
  const rapFr = uniqueTracks(
    recommendTracks(signals.playlists, signals.recentIds, 48, signals).filter((track) => trackHasGenre(track, 'rap-fr')),
    used,
    16,
  );
  const rapUs = uniqueTracks(
    recommendTracks(signals.playlists, signals.recentIds, 48, signals).filter((track) => trackHasGenre(track, 'rap-us')),
    used,
    16,
  );
  const next = uniqueTracks(
    recommendTracks(signals.playlists, signals.recentIds, 32, signals).filter((track) => !signals.recentIds.includes(track.id)),
    used,
    12,
  );
  mixesCache = [
    { id: 'mix-day', title: 'Découvertes du jour', tracks: forYou },
    { id: 'mix-followed', title: 'Tes artistes préférés', tracks: followedTracks.length ? followedTracks : forYou.slice(0, 12) },
    { id: 'mix-rap-fr-you', title: 'Rap français pour toi', tracks: rapFr.length ? rapFr : tracksByGenre('rap-fr', 16) },
    { id: 'mix-rap-us-you', title: 'Rap US pour toi', tracks: rapUs.length ? rapUs : tracksByGenre('rap-us', 16) },
    { id: 'mix-next', title: 'À écouter ensuite', tracks: next },
  ].filter((mix) => mix.tracks.length > 0);
  mixesCacheKey = key;
  return mixesCache;
}

export function artistsToDiscover(signals: TasteSignals, limit = 12): IndexedArtist[] {
  const known = new Set<string>([
    ...signals.followedArtistIds,
    ...signals.recentIds
      .map((id) => getTrackById(id)?.artist)
      .filter((name): name is string => Boolean(name))
      .map((name) => normalize(name).replace(/\s+/g, '-')),
  ]);
  const preferred = recommendTracks(signals.playlists, signals.recentIds, 20, signals);
  const genreHint = preferred[0]?.genre;
  return popularArtists(40, genreHint)
    .filter((artist) => !known.has(artist.id))
    .slice(0, limit);
}
