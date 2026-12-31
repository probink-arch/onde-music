import { isTrustedArtworkUrl } from '@/lib/artwork';
import { extractPaletteFromUrl, fallbackPalette } from '@/lib/palette-extract';

export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get('url')?.trim() ?? '';
  if (!isTrustedArtworkUrl(url)) {
    return Response.json({ error: 'Pochette non autorisée.' }, { status: 400 });
  }

  try {
    const palette = await extractPaletteFromUrl(url);
    return Response.json(palette);
  } catch {
    return Response.json(fallbackPalette());
  }
}
