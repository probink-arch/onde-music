import { router } from 'expo-router';

import { ALBUMS, albumIdFromTrack, artistIdFromName, getAlbumById, getArtistByName } from '@/lib/catalog-index';
import { normalize } from '@/lib/text';
import type { LibraryTrack, Track } from '@/types/music';

export function goBack(fallback: '/' | '/library' | '/search' | '/discover' = '/') {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace(fallback);
}

export function openArtist(nameOrId: string) {
  const artist = getArtistByName(nameOrId) ?? (nameOrId.includes('-') ? { id: nameOrId } : { id: artistIdFromName(nameOrId) });
  router.push({ pathname: '/artist/[id]', params: { id: artist.id } });
}

export function openAlbum(albumId: string) {
  router.push({ pathname: '/album/[id]', params: { id: albumId } });
}

export function openTrackAlbum(track: Track | LibraryTrack) {
  if ('albumId' in track && track.albumId) {
    openAlbum(track.albumId);
    return;
  }
  if ('album' in track && track.album && 'color' in track) {
    openAlbum(albumIdFromTrack(track));
    return;
  }
  if (track.album && track.artist) {
    const match =
      getAlbumById(albumIdFromTrack({ artist: track.artist, album: track.album } as Track)) ??
      ALBUMS.find(
        (album) => normalize(album.title) === normalize(track.album ?? '') && normalize(album.artist) === normalize(track.artist),
      );
    if (match) openAlbum(match.id);
  }
}

export function openTrackArtist(track: Track | LibraryTrack) {
  openArtist(track.artist);
}
