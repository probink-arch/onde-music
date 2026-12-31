export type LyricLine = {
  time: number;
  text: string;
};

export type LyricsResult = {
  lines: LyricLine[];
  plain: string;
};

function parseSynced(raw: string): LyricLine[] {
  return raw
    .split('\n')
    .map((line) => {
      const match = line.match(/\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)/);
      if (!match) return null;
      return {
        time: Number(match[1]) * 60 + Number(match[2]),
        text: match[3]?.trim() ?? '',
      };
    })
    .filter((line): line is LyricLine => Boolean(line && line.text));
}

async function readLyrics(url: string) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) return null;
  return (await response.json()) as {
    syncedLyrics?: string | null;
    plainLyrics?: string | null;
    instrumental?: boolean;
  };
}

export async function fetchLyricsDirect(title: string, artist: string): Promise<LyricsResult> {
  const cleanArtist = artist.split(',')[0]?.trim() || artist;
  const params = new URLSearchParams({ track_name: title, artist_name: cleanArtist });
  let payload = await readLyrics(`https://lrclib.net/api/get?${params.toString()}`);

  if (!payload?.syncedLyrics && !payload?.plainLyrics) {
    const search = await fetch(`https://lrclib.net/api/search?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (search.ok) {
      const results = (await search.json()) as { syncedLyrics?: string | null; plainLyrics?: string | null }[];
      payload = results.find((item) => item.syncedLyrics || item.plainLyrics) ?? null;
    }
  }

  const synced = payload?.syncedLyrics ? parseSynced(payload.syncedLyrics) : [];
  const plain = payload?.plainLyrics?.trim() ?? '';
  if (synced.length > 0) return { lines: synced, plain };
  if (plain) {
    return {
      lines: plain.split('\n').filter(Boolean).map((text) => ({ time: 0, text })),
      plain,
    };
  }
  return { lines: [], plain: '' };
}
