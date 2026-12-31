import { fillMissingArtwork, resolveArtwork } from '@/lib/artwork';
import type { LibraryTrack } from '@/types/music';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const title = url.searchParams.get('title')?.trim() ?? '';
  const artist = url.searchParams.get('artist')?.trim() ?? '';
  if (!title) {
    return Response.json({ error: 'Titre manquant.' }, { status: 400 });
  }

  try {
    const match = await resolveArtwork({
      title,
      artist: artist || 'Artiste inconnu',
      album: url.searchParams.get('album')?.trim() || undefined,
      isrc: url.searchParams.get('isrc')?.trim() || undefined,
      artworkUrl: url.searchParams.get('artworkUrl')?.trim() || undefined,
    });
    return Response.json(match ?? { artworkUrl: null });
  } catch {
    return Response.json({ error: 'Pochette indisponible.' }, { status: 422 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { tracks?: LibraryTrack[] };
    const tracks = Array.isArray(body.tracks) ? body.tracks : [];
    if (tracks.length === 0) {
      return Response.json({ error: 'Aucun titre à illustrer.' }, { status: 400 });
    }
    const filled = await fillMissingArtwork(tracks.slice(0, 300));
    return Response.json({ tracks: filled });
  } catch {
    return Response.json({ error: 'Pochettes indisponibles.' }, { status: 422 });
  }
}
