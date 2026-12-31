export type ServiceId = 'spotify' | 'apple' | 'youtube' | 'soundcloud' | 'deezer';

export type Genre =
  | 'rap-fr'
  | 'rap-us'
  | 'trap'
  | 'drill'
  | 'cloud'
  | 'oldschool'
  | 'melodic'
  | 'conscious'
  | 'underground'
  | 'hiphop'
  | 'electro'
  | 'pop'
  | 'chill'
  | 'rock'
  | 'jazz'
  | 'classique'
  | 'house'
  | 'techno'
  | 'rnb'
  | 'reggaeton'
  | 'afrobeat'
  | 'dancehall'
  | 'lofi'
  | 'indie'
  | 'chanson';

export type BrowseGenre = Genre | 'rap';

export type PlaybackAvailability = 'resolve' | 'metadata';

export type Track = {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: Genre;
  duration: number;
  audioUrl: string;
  color: string;
  youtubeId?: string;
  soundcloudId?: string;
  artworkUrl?: string;
  isrc?: string;
  featuredArtists?: string[];
  albumId?: string;
  tags?: string[];
  releaseDate?: string;
  providerId?: string;
  source?: 'deezer' | 'onde';
  playback?: PlaybackAvailability;
  previewUrl?: string;
  rank?: number;
  artistPicture?: string;
  queueSource?: string;
};

export type LibraryTrack = {
  id: string;
  title: string;
  artist: string;
  album?: string;
  genre?: Genre;
  catalogId?: string;
  audioUrl?: string;
  preview?: boolean;
  duration?: number;
  sourceId?: string;
  youtubeId?: string;
  soundcloudId?: string;
  artworkUrl?: string;
  isrc?: string;
  albumId?: string;
  featuredArtists?: string[];
  queueSource?: string;
};

export type Playlist = {
  id: string;
  name: string;
  description?: string;
  coverUrl?: string;
  source: ServiceId | 'onde';
  sourceUrl?: string;
  tracks: LibraryTrack[];
  importedAt: string;
  createdAt?: string;
  updatedAt?: string;
  version?: number;
};

export type LibraryView = 'grid' | 'list';
export type LibrarySort = 'recent' | 'name' | 'artist' | 'tracks';

export type UserPreferences = {
  libraryView: LibraryView;
  librarySort: LibrarySort;
};

export type CloudUser = {
  id: string;
  email: string;
  username: string;
  avatarUrl?: string;
  createdAt: string;
};

export type SyncState = 'local' | 'idle' | 'syncing' | 'offline' | 'error' | 'pending';

export type ImportDraft = {
  name: string;
  source: ServiceId;
  sourceUrl?: string;
  tracks: LibraryTrack[];
};
