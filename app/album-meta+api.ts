import { loadAlbumMetaDirect } from '@/lib/album-meta';

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('id')?.trim() ?? '';
  if (!id) {
    return Response.json({ error: 'Album manquant.' }, { status: 400 });
  }

  try {
    const album = await loadAlbumMetaDirect(id);
    if (!album) return Response.json({ error: 'Album introuvable.' }, { status: 404 });
    return Response.json(album);
  } catch {
    return Response.json({ error: 'Album indisponible.' }, { status: 422 });
  }
}
