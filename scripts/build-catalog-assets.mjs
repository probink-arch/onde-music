import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const source = JSON.parse(readFileSync(path.join(root, 'src/data/catalog-data.json'), 'utf8'));
const outDir = path.join(root, 'public/data');
mkdirSync(outDir, { recursive: true });

function hashOf(value) {
  return createHash('sha256').update(value).digest('hex').slice(0, 12);
}

function writeJson(name, data) {
  const body = JSON.stringify(data);
  const version = hashOf(body);
  const file = `${name}.${version}.json`;
  writeFileSync(path.join(outDir, file), body);
  writeFileSync(path.join(outDir, `${name}.json`), body);
  return { file, version, bytes: Buffer.byteLength(body) };
}

function isRap(track) {
  return track.genre === 'hiphop' || String(track.genre).startsWith('rap') || Boolean(track.tags?.includes('rap'));
}

function hasGenre(track, genre) {
  if (genre === 'rap') return isRap(track);
  return track.genre === genre || Boolean(track.tags?.includes(genre));
}

function slimTrack(track) {
  return {
    id: track.id,
    title: track.title,
    artist: track.artist,
    featuredArtists: track.featuredArtists,
    album: track.album,
    albumId: track.albumId,
    genre: track.genre,
    tags: track.tags,
    duration: track.duration,
    audioUrl: track.audioUrl ?? '',
    color: track.color,
    artworkUrl: track.artworkUrl,
    isrc: track.isrc,
    releaseDate: track.releaseDate,
    providerId: track.providerId,
    source: track.source,
    playback: track.playback,
    rank: track.rank,
    artistPicture: track.artistPicture,
  };
}

const tracks = source.map(slimTrack);
const byId = new Map(tracks.map((track) => [track.id, track]));

const rapFr = tracks.filter((track) => hasGenre(track, 'rap-fr')).slice(0, 14);
const rapUs = tracks.filter((track) => hasGenre(track, 'rap-us')).slice(0, 14);
const trending = [...tracks].sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0)).slice(0, 14);
const newest = [...tracks]
  .filter((track) => track.releaseDate)
  .sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''))
  .slice(0, 14);

const historicalIds = Array.from({ length: 16 }, (_, index) => `t${index + 1}`);
const homeIds = new Set([...historicalIds, ...rapFr, ...rapUs, ...trending, ...newest].map((id) => (typeof id === 'string' ? id : id.id)));
const homeTracks = [...homeIds].map((id) => byId.get(id)).filter(Boolean);

const searchIndex = tracks.map((track) => ({
  id: track.id,
  title: track.title,
  artist: track.artist,
  album: track.album,
  albumId: track.albumId,
  genre: track.genre,
  tags: track.tags,
  duration: track.duration,
  color: track.color,
  artworkUrl: track.artworkUrl,
  isrc: track.isrc,
  featuredArtists: track.featuredArtists,
  rank: track.rank,
}));

const artists = new Map();
const albums = new Map();
for (const track of tracks) {
  const names = [track.artist, ...(track.featuredArtists ?? [])];
  for (const name of names) {
    const current = artists.get(name) ?? {
      name,
      picture: name === track.artist ? track.artistPicture : undefined,
      artworkUrl: track.artworkUrl,
      trackCount: 0,
      rank: 0,
    };
    current.trackCount += 1;
    current.rank = Math.max(current.rank, track.rank ?? 0);
    if (name === track.artist) current.picture = current.picture ?? track.artistPicture;
    artists.set(name, current);
  }
  const albumId = track.albumId || `${track.artist}|${track.album}`;
  const album = albums.get(albumId) ?? {
    id: albumId,
    title: track.album,
    artist: track.artist,
    artworkUrl: track.artworkUrl,
    color: track.color,
    releaseDate: track.releaseDate,
    trackIds: [],
    duration: 0,
  };
  album.trackIds.push(track.id);
  album.duration += track.duration;
  albums.set(albumId, album);
}

const tracksAsset = writeJson('catalog-tracks', tracks);
const searchAsset = writeJson('catalog-search', searchIndex);
const homeAsset = writeJson('catalog-home', { tracks: homeTracks });
writeFileSync(path.join(root, 'src/data/catalog-home.json'), JSON.stringify({ tracks: homeTracks }));
const artistsAsset = writeJson(
  'catalog-artists',
  [...artists.values()].sort((a, b) => b.rank - a.rank || b.trackCount - a.trackCount),
);
const albumsAsset = writeJson('catalog-albums', [...albums.values()]);

const manifest = {
  version: tracksAsset.version,
  tracks: tracksAsset,
  search: searchAsset,
  home: homeAsset,
  artists: artistsAsset,
  albums: albumsAsset,
  counts: {
    tracks: tracks.length,
    artists: artists.size,
    albums: albums.size,
    homeTracks: homeTracks.length,
  },
};
writeFileSync(path.join(outDir, 'catalog-manifest.json'), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify(manifest, null, 2));
