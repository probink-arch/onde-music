import { type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MiniPlayer } from '@/components/mini-player';
import { BottomTabInset, MaxContentWidth, MiniPlayerHeight, Palette, Spacing } from '@/constants/theme';
import { usePlayer } from '@/context/player-context';

type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  contentContainerStyle?: ScrollViewProps['contentContainerStyle'];
};

export function Screen({ children, scroll = true, contentContainerStyle }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const { current } = usePlayer();
  const dock = current ? MiniPlayerHeight + Spacing.three : 0;
  const bottom = insets.bottom + BottomTabInset + Spacing.four + dock;

  if (!scroll) {
    return (
      <View style={styles.fill}>
        <View
          style={[
            styles.unscrolled,
            { paddingTop: insets.top + Spacing.three, paddingBottom: bottom },
          ]}>
          {children}
        </View>
        <MiniPlayer />
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.three, paddingBottom: bottom },
          contentContainerStyle,
        ]}
        showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      <MiniPlayer />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: Palette.bg,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: 20,
    gap: 28,
  },
  unscrolled: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: 20,
    gap: 16,
  },
});
