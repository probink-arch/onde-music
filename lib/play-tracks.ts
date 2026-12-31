import { catalogAsLibraryTrack } from '@/data/catalog';
import { resolvePlayableTrack } from '@/lib/playlist-fetch';
import type { LibraryTrack, Track } from '@/types/music';

function asLibraryTrack(track: Track | LibraryTrack): LibraryTrack {
  if ('color' in track) {
    return catalogAsLibraryTrack(track);
  }
  return track;
}

async function resolveMany(tracks: LibraryTrack[], concurrency = 4) {
  const resolved: (Track | null)[] = new Array(tracks.length).fill(null);
  let cursor = 0;

  async function worker() {
    while (cursor < tracks.length) {
      const index = cursor;
      cursor += 1;
      resolved[index] = await resolvePlayableTrack(tracks[index]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, tracks.length) }, () => worker()));
  return resolved.filter((track): track is Track => Boolean(track));
}

export async function playResolvedQueue(
  tracks: (Track | LibraryTrack)[],
  startIndex: number,
  playQueue: (tracks: Track[], startIndex?: number, source?: string) => void,
  appendQueue: (tracks: Track[], source?: string) => void,
  source?: string,
) {
  if (tracks.length === 0) return;
  const ordered = tracks.map(asLibraryTrack);
  const safeIndex = Math.min(Math.max(startIndex, 0), ordered.length - 1);
  const sequence = [...ordered.slice(safeIndex), ...ordered.slice(0, safeIndex)];
  const first = await resolvePlayableTrack(sequence[0]);
  if (!first) throw new Error('Lecture impossible pour ce titre.');
  playQueue([{ ...first, queueSource: source }], 0, source);

  const rest = await resolveMany(sequence.slice(1));
  if (rest.length > 0) appendQueue(rest.map((track) => ({ ...track, queueSource: source })), source);
}
