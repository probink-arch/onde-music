import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { fetchLyrics } from '@/lib/lyrics-fetch';
import type { LyricLine } from '@/lib/lyrics';

type LyricsPanelProps = {
  title: string;
  artist: string;
  currentTime: number;
  onSeek: (seconds: number) => void;
};

type ScrollHandle = {
  scrollTo: (options: { y: number; animated: boolean }) => void;
};

export function LyricsPanel({ title, artist, currentTime, onSeek }: LyricsPanelProps) {
  const scrollRef = useRef<ScrollHandle | null>(null);
  const [lines, setLines] = useState<LyricLine[]>([]);
  const [status, setStatus] = useState('Chargement des paroles…');
  const activeIndex = lines.reduce((current, line, index) => (line.time <= currentTime + 0.15 ? index : current), 0);

  useEffect(() => {
    let cancelled = false;
    fetchLyrics(title, artist)
      .then((result) => {
        if (cancelled) return;
        setLines(result.lines);
        setStatus(result.lines.length === 0 ? 'Paroles indisponibles pour ce titre.' : '');
      })
      .catch(() => {
        if (!cancelled) setStatus('Paroles indisponibles pour ce titre.');
      });
    return () => {
      cancelled = true;
    };
  }, [artist, title]);

  useEffect(() => {
    if (lines.length === 0) return;
    scrollRef.current?.scrollTo({ y: Math.max(activeIndex - 2, 0) * 40, animated: true });
  }, [activeIndex, lines.length]);

  return (
    <View style={styles.panel}>
      {status ? (
        <ThemedText themeColor="textSecondary" style={styles.status}>
          {status}
        </ThemedText>
      ) : (
        <ScrollView
          ref={(node) => {
            scrollRef.current = node;
          }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}>
          {lines.map((line, index) => {
            const active = index === activeIndex;
            return (
              <ThemedText
                key={`${line.time}-${index}`}
                onPress={() => {
                  if (line.time > 0) onSeek(line.time);
                }}
                style={[styles.line, active && styles.active]}>
                {line.text}
              </ThemedText>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    flex: 1,
    minHeight: 180,
  },
  status: {
    textAlign: 'center',
    marginTop: Spacing.four,
  },
  list: {
    paddingVertical: Spacing.five,
    gap: Spacing.three,
  },
  line: {
    textAlign: 'center',
    color: '#6F6982',
    fontSize: 20,
    lineHeight: 28,
  },
  active: {
    color: '#F4F1FA',
    fontSize: 24,
    lineHeight: 32,
    fontWeight: '700',
  },
});
