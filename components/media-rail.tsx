import { type ReactElement } from 'react';
import { FlatList, StyleSheet, type ListRenderItem } from 'react-native';

type MediaRailProps<T> = {
  data: T[];
  itemWidth: number;
  keyExtractor: (item: T, index: number) => string;
  renderItem: ListRenderItem<T>;
  gap?: number;
};

export function MediaRail<T>({ data, itemWidth, keyExtractor, renderItem, gap = 14 }: MediaRailProps<T>): ReactElement | null {
  if (data.length === 0) return null;
  const stride = itemWidth + gap;

  return (
    <FlatList
      horizontal
      data={data}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      showsHorizontalScrollIndicator={false}
      initialNumToRender={3}
      maxToRenderPerBatch={2}
      windowSize={2}
      updateCellsBatchingPeriod={40}
      removeClippedSubviews
      getItemLayout={(_, index) => ({ length: stride, offset: stride * index, index })}
      contentContainerStyle={[styles.rail, { gap }]}
    />
  );
}

const styles = StyleSheet.create({
  rail: {
    paddingRight: 8,
  },
});
