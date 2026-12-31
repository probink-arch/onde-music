import { SymbolView } from 'expo-symbols';

const ICONS = {
  play: { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause', web: 'pause' },
  previous: { ios: 'backward.fill', android: 'skip_previous', web: 'skip_previous' },
  next: { ios: 'forward.fill', android: 'skip_next', web: 'skip_next' },
  heart: { ios: 'heart', android: 'favorite_border', web: 'favorite_border' },
  heartFill: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
  shuffle: { ios: 'shuffle', android: 'shuffle', web: 'shuffle' },
  repeat: { ios: 'repeat', android: 'repeat', web: 'repeat' },
  repeatOne: { ios: 'repeat.1', android: 'repeat_one', web: 'repeat_one' },
  queue: { ios: 'list.bullet', android: 'queue_music', web: 'queue_music' },
  lyrics: { ios: 'quote.bubble', android: 'lyrics', web: 'lyrics' },
  close: { ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  clear: { ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' },
  home: { ios: 'house', android: 'home', web: 'home' },
  music: { ios: 'music.note', android: 'music_note', web: 'music_note' },
  more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22, color = '#F4F1FA' }: { name: IconName; size?: number; color?: string }) {
  return <SymbolView name={ICONS[name]} size={size} tintColor={color} />;
}
