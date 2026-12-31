import type { BrowseGenre, Genre, ServiceId, Track } from '@/types/music';

export let CATALOG: Track[] = [];

export const GENRE_LABELS: Record<BrowseGenre, string> = {
  rap: 'Rap',
  'rap-fr': 'Rap français',
  'rap-us': 'Rap US',
  drill: 'Drill',
  trap: 'Trap',
  cloud: 'Cloud rap',
  oldschool: 'Old school',
  melodic: 'Rap mélodique',
  conscious: 'Rap conscient',
  underground: 'Underground',
  hiphop: 'Hip-hop',
  pop: 'Pop',
  electro: 'Électro',
  house: 'House',
  techno: 'Techno',
  rnb: 'R&B',
  rock: 'Rock',
  jazz: 'Jazz',
  reggaeton: 'Reggaeton',
  afrobeat: 'Afrobeat',
  dancehall: 'Dancehall',
  classique: 'Classique',
  lofi: 'Lo-fi',
  indie: 'Indie',
  chanson: 'Variété française',
  chill: 'Chill',
};

export const BROWSE_GENRES: BrowseGenre[] = [
  'rap',
  'rap-fr',
  'rap-us',
  'drill',
  'trap',
  'oldschool',
  'melodic',
  'underground',
  'cloud',
  'conscious',
  'hiphop',
  'pop',
  'electro',
  'house',
  'techno',
  'rnb',
  'rock',
  'jazz',
  'reggaeton',
  'afrobeat',
  'dancehall',
  'classique',
  'lofi',
  'indie',
  'chanson',
  'chill',
];

export const GENRE_COLORS: Record<BrowseGenre, string> = {
  rap: '#7C5CFF',
  'rap-fr': '#5B3DF5',
  'rap-us': '#3D2A8C',
  drill: '#8B1E3F',
  trap: '#C4452D',
  cloud: '#4C6FFF',
  oldschool: '#8A6A32',
  melodic: '#C45C8A',
  conscious: '#2F6F62',
  underground: '#3A3450',
  hiphop: '#6D4AFF',
  pop: '#FF5C8A',
  electro: '#6D4AFF',
  house: '#FF7A3D',
  techno: '#2BB8A8',
  rnb: '#C45C6A',
  rock: '#C9842A',
  jazz: '#3D6BFF',
  reggaeton: '#E0A100',
  afrobeat: '#D4782A',
  dancehall: '#2FA36B',
  classique: '#8A7A62',
  lofi: '#6B7C8A',
  indie: '#3D8B8A',
  chanson: '#A85C6A',
  chill: '#1FA38A',
};

export const SERVICES: {
  id: ServiceId;
  name: string;
  hint: string;
  color: string;
}[] = [
  { id: 'spotify', name: 'Spotify', hint: 'Colle le lien d’une playlist publique', color: '#1DB954' },
  { id: 'apple', name: 'Apple Music', hint: 'Colle le lien d’une playlist publique', color: '#FC3C44' },
  { id: 'youtube', name: 'YouTube Music', hint: 'Colle le lien d’une playlist publique', color: '#FF0033' },
  { id: 'soundcloud', name: 'SoundCloud', hint: 'Colle le lien d’une playlist publique', color: '#FF5500' },
  { id: 'deezer', name: 'Deezer', hint: 'Colle le lien d’une playlist publique', color: '#A238FF' },
];

export const SAMPLE_IMPORTS: Record<ServiceId, { name: string; lines: string }> = {
  spotify: {
    name: 'Découvertes Spotify',
    lines: `Daft Punk - Get Lucky
Dua Lipa - Levitating
Kendrick Lamar - HUMBLE.
Tame Impala - The Less I Know The Better
The Weeknd - Blinding Lights`,
  },
  apple: {
    name: 'Favoris Apple Music',
    lines: `Norah Jones - Don't Know Why
Claude Debussy - Clair de lune
Air - La femme d'argent
Queen - Bohemian Rhapsody
Billie Eilish - bad guy`,
  },
  youtube: {
    name: 'Mix YouTube Music',
    lines: `Drake - God's Plan
Daft Punk - One More Time
The Weeknd - Blinding Lights
Arctic Monkeys - Do I Wanna Know?
Nirvana - Smells Like Teen Spirit`,
  },
  soundcloud: {
    name: 'Likes SoundCloud',
    lines: `Daft Punk - One More Time
Air - La femme d'argent
Miles Davis - So What
Kendrick Lamar - HUMBLE.
Tame Impala - The Less I Know The Better`,
  },
  deezer: {
    name: 'Flow Deezer',
    lines: `Dua Lipa - Levitating
Ludwig van Beethoven - Für Elise
Queen - Bohemian Rhapsody
Tame Impala - The Less I Know The Better
Billie Eilish - bad guy`,
  },
};

let TRACKS_BY_ID = new Map<string, Track>();

export function replaceCatalogTracks(tracks: Track[]) {
  CATALOG = tracks;
  TRACKS_BY_ID = new Map(tracks.map((track) => [track.id, track]));
}

export function getTrackById(id: string) {
  return TRACKS_BY_ID.get(id);
}

export function matchingCatalogTrack(track: { catalogId?: string; title: string; artist: string }) {
  if (!track.catalogId) return undefined;
  const catalog = getTrackById(track.catalogId);
  if (!catalog) return undefined;
  if (catalog.title !== track.title || catalog.artist !== track.artist) return undefined;
  return catalog;
}

export function catalogAsLibraryTrack(track: Track) {
  return {
    id: track.id,
    title: track.title,
    artist: track.artist,
    album: track.album,
    genre: track.genre,
    catalogId: track.id,
    duration: track.duration,
    artworkUrl: track.artworkUrl,
    isrc: track.isrc,
    albumId: track.albumId,
    featuredArtists: track.featuredArtists,
  };
}

export function isRapTrack(track: Track) {
  return track.genre === 'hiphop' || track.genre.startsWith('rap') || Boolean(track.tags?.includes('rap'));
}

export function trackHasGenre(track: Track, genre: BrowseGenre) {
  if (genre === 'rap') return isRapTrack(track);
  if (track.genre === genre) return true;
  return Boolean(track.tags?.includes(genre));
}

export function genreLabel(genre?: Genre | BrowseGenre) {
  if (!genre) return '';
  return GENRE_LABELS[genre] ?? genre;
}
