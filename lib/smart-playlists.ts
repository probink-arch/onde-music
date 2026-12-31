import { CATALOG, getTrackById } from '@/data/catalog';
import { getAlbumById } from '@/lib/catalog-index';
import type { LibraryTrack, Playlist, Track } from '@/types/music';

export type SmartPlaylistId =
  | 'smart-recent-adds'
  | 'smart-most-played'
  | 'smart-recent-favorites'
  | 'smart-never-played'
  | 'smart-by-genre'
  | 'smart-recent-discoveries'
  | 'smart-waiting';

export const SMART_PLAYLISTS: { id: SmartPlaylistId; name: string; description: string }[] = [
  { id: 'smart-recent-adds', name: 'Mes derniers ajouts', description: 'Titres ajoutés récemment à tes playlists et favoris.' },
  { id: 'smart-most-played', name: 'Mes titres les plus écoutés', description: 'Classement basé uniquement sur tes lectures réelles dans Onde.' },
  { id: 'smart-recent-favorites', name: 'Mes favoris récents', description: 'Les derniers titres ajoutés aux favoris.' },
  { id: 'smart-never-played', name: 'Mes morceaux jamais écoutés', description: 'Titres de ta bibliothèque sans lecture enregistrée.' },
  { id: 'smart-by-genre', name: 'Mes titres par genre', description: 'Ta bibliothèque regroupée selon les genres connus.' },
  { id: 'smart-recent-discoveries', name: 'Mes découvertes récentes', description: 'Titres écoutés récemment pour la première fois.' },
  { id: 'smart-waiting', name: 'Mes morceaux en attente d’écoute', description: 'Favoris et ajouts pas encore relancés récemment.' },
];

function findTrack(playlists: Playlist[], id: string): Track | LibraryTrack | undefined {
  return (
    getTrackById(id) ??
    playlists.flatMap((playlist) => playlist.tracks).find((track) => track.id === id || track.catalogId === id)
  );
}

function personalTracks(playlists: Playlist[], favoriteIds: string[], savedAlbumIds: string[]) {
  const tracks: (Track | LibraryTrack)[] = [];
  const seen = new Set<string>();
  const push = (track: Track | LibraryTrack | undefined) => {
    if (!track || seen.has(track.id)) return;
    seen.add(track.id);
    tracks.push(track);
  };
  for (const playlist of playlists) {
    for (const track of playlist.tracks) push(track);
  }
  for (const id of favoriteIds) push(findTrack(playlists, id));
  for (const albumId of savedAlbumIds) {
    for (const track of getAlbumById(albumId)?.tracks ?? []) push(track);
  }
  return tracks;
}

export function isSmartPlaylistId(id: string): id is SmartPlaylistId {
  return SMART_PLAYLISTS.some((item) => item.id === id);
}

export function buildSmartPlaylist(
  id: SmartPlaylistId,
  input: {
    playlists: Playlist[];
    favoriteIds: string[];
    recentIds: string[];
    savedAlbumIds: string[];
    playCounts: Record<string, number>;
    queueIds?: string[];
  },
): Playlist {
  const meta = SMART_PLAYLISTS.find((item) => item.id === id)!;
  const library = personalTracks(input.playlists, input.favoriteIds, input.savedAlbumIds);
  const played = new Set(input.recentIds);
  let tracks: (Track | LibraryTrack)[] = [];

  if (id === 'smart-recent-adds') {
    const fromPlaylists = [...input.playlists]
      .sort((a, b) => (b.updatedAt ?? b.importedAt).localeCompare(a.updatedAt ?? a.importedAt))
      .flatMap((playlist) => [...playlist.tracks].reverse());
    tracks = [...input.favoriteIds.map((fav) => findTrack(input.playlists, fav)), ...fromPlaylists].filter(
      (track): track is Track | LibraryTrack => Boolean(track),
    );
  } else if (id === 'smart-most-played') {
    tracks = library
      .filter((track) => (input.playCounts[track.id] ?? 0) > 0)
      .sort((a, b) => (input.playCounts[b.id] ?? 0) - (input.playCounts[a.id] ?? 0));
  } else if (id === 'smart-recent-favorites') {
    tracks = input.favoriteIds.map((fav) => findTrack(input.playlists, fav)).filter((track): track is Track | LibraryTrack => Boolean(track));
  } else if (id === 'smart-never-played') {
    tracks = library.filter((track) => !played.has(track.id) && (input.playCounts[track.id] ?? 0) === 0);
  } else if (id === 'smart-by-genre') {
    tracks = [...library].sort((a, b) => {
      const genreA = ('genre' in a && a.genre) || getTrackById(a.id)?.genre || '';
      const genreB = ('genre' in b && b.genre) || getTrackById(b.id)?.genre || '';
      return String(genreA).localeCompare(String(genreB)) || a.title.localeCompare(b.title);
    });
  } else if (id === 'smart-recent-discoveries') {
    tracks = input.recentIds
      .filter((trackId) => (input.playCounts[trackId] ?? 0) <= 1)
      .map((trackId) => findTrack(input.playlists, trackId) ?? getTrackById(trackId))
      .filter((track): track is Track | LibraryTrack => Boolean(track));
  } else if (id === 'smart-waiting') {
    const recent = new Set(input.recentIds.slice(0, 8));
    tracks = library.filter((track) => !recent.has(track.id));
  }

  const unique: LibraryTrack[] = [];
  const seen = new Set<string>();
  for (const track of tracks) {
    if (seen.has(track.id)) continue;
    seen.add(track.id);
    unique.push({
      id: track.id,
      title: track.title,
      artist: track.artist,
      album: track.album,
      genre: 'genre' in track ? track.genre : undefined,
      catalogId: 'catalogId' in track ? track.catalogId ?? track.id : track.id,
      duration: track.duration,
      artworkUrl: track.artworkUrl,
      isrc: 'isrc' in track ? track.isrc : undefined,
      albumId: 'albumId' in track ? track.albumId : undefined,
      featuredArtists: 'featuredArtists' in track ? track.featuredArtists : undefined,
    });
  }

  return {
    id,
    name: meta.name,
    description: meta.description,
    source: 'onde',
    tracks: unique.slice(0, 80),
    importedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: 1,
  };
}

export function catalogSizeHint() {
  return CATALOG.length;
}
