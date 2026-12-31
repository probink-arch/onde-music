import { type ReactElement, type ReactNode } from 'react';
import { FlatList, StyleSheet, type ListRenderItem } from 'react-native';

import { TrackRow } from '@/components/track-row';
import type { LibraryTrack, Track } from '@/types/music';

type TrackListProps<T extends Track | LibraryTrack> = {
  tracks: T[];
  header?: ReactNode;
  footer?: ReactNode;
  empty?: ReactNode;
  showDuration?: boolean;
  numbered?: boolean;
  onPlay: (track: T, index: number) => void;
  onMore?: (track: T) => void;
  onEndReached?: () => void;
};

export function TrackList<T extends Track | LibraryTrack>({
  tracks,
  header,
  footer,
  empty,
  showDuration,
  numbered,
  onPlay,
  onMore,
  onEndReached,
}: TrackListProps<T>): ReactElement {
  const renderItem: ListRenderItem<T> = ({ item, index }) => (
    <TrackRow
      track={item}
      index={numbered ? index + 1 : undefined}
      showDuration={showDuration}
      onPress={() => onPlay(item, index)}
      onMore={onMore ? () => onMore(item) : undefined}
    />
  );

  return (
    <FlatList
      data={tracks}
      keyExtractor={(item, index) => `${item.id}-${index}`}
      renderItem={renderItem}
      ListHeaderComponent={header ? <>{header}</> : undefined}
      ListFooterComponent={footer ? <>{footer}</> : undefined}
      ListEmptyComponent={empty ? <>{empty}</> : undefined}
      initialNumToRender={12}
      maxToRenderPerBatch={8}
      windowSize={7}
      updateCellsBatchingPeriod={40}
      removeClippedSubviews
      onEndReached={onEndReached}
      onEndReachedThreshold={0.6}
      showsVerticalScrollIndicator={false}
      style={styles.list}
      contentContainerStyle={styles.content}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  content: {
    paddingBottom: 24,
    gap: 0,
  },
});
