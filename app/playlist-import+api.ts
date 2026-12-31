import { PlaylistImportError, resolvePlaylistDirect } from '@/lib/playlist-resolve';

export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get('url')?.trim();
  if (!url) {
    return Response.json({ error: 'Colle un lien de playlist.' }, { status: 400 });
  }

  try {
    const playlist = await resolvePlaylistDirect(url);
    return Response.json(playlist);
  } catch (error) {
    const message = error instanceof PlaylistImportError ? error.message : 'Import impossible pour ce lien.';
    return Response.json({ error: message }, { status: 422 });
  }
}
