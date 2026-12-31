import { fetchLyricsDirect } from '@/lib/lyrics';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const title = url.searchParams.get('title')?.trim() ?? '';
  const artist = url.searchParams.get('artist')?.trim() ?? '';
  if (!title) {
    return Response.json({ error: 'Titre manquant.' }, { status: 400 });
  }

  try {
    const lyrics = await fetchLyricsDirect(title, artist);
    return Response.json(lyrics);
  } catch {
    return Response.json({ error: 'Paroles indisponibles.' }, { status: 422 });
  }
}
