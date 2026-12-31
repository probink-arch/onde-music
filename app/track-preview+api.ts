import { resolveFullTracksDirect } from '@/lib/full-playback';
import type { LibraryTrack } from '@/types/music';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { tracks?: LibraryTrack[] };
    const tracks = Array.isArray(body.tracks) ? body.tracks : [];
    if (tracks.length === 0) {
      return Response.json({ error: 'Aucun titre à lire.' }, { status: 400 });
    }
    const playable = await resolveFullTracksDirect(tracks);
    return Response.json({ tracks: playable });
  } catch {
    return Response.json({ error: 'Lecture impossible pour ces titres.' }, { status: 422 });
  }
}
