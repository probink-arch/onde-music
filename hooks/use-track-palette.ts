import { useEffect, useState } from 'react';

import { defaultPalette, getTrackPalette, type TrackPalette } from '@/lib/palette';
import type { Track } from '@/types/music';

export function useTrackPalette(track: Track | null) {
  const trackId = track?.id;
  const artworkUrl = track?.artworkUrl;
  const color = track?.color;
  const [palette, setPalette] = useState<TrackPalette>(() => defaultPalette(color));

  useEffect(() => {
    if (!trackId) return;
    let mounted = true;
    getTrackPalette(trackId, artworkUrl, color)
      .then((next) => {
        if (mounted) setPalette(next);
      })
      .catch(() => {
        if (mounted) setPalette(defaultPalette(color));
      });
    return () => {
      mounted = false;
    };
  }, [artworkUrl, color, trackId]);

  return trackId ? palette : defaultPalette();
}
