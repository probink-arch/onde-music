import { StyleSheet, View } from 'react-native';

import { OfficialPlayback } from '@/components/official-playback';
import { usePlayer } from '@/context/player-context';
import { useToast } from '@/context/toast-context';
import { isOfficialPlayback } from '@/lib/full-playback';

export function OfficialPlaybackHost() {
  const { current, playing, officialSeek, reportOfficialStatus } = usePlayer();
  const { show } = useToast();

  if (!current || !isOfficialPlayback(current)) {
    return null;
  }

  return (
    <View pointerEvents="none" style={styles.hidden}>
      <OfficialPlayback
        track={current}
        playing={playing}
        seekTo={officialSeek}
        height={180}
        onStatus={reportOfficialStatus}
        onError={show}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: {
    position: 'absolute',
    width: 320,
    height: 180,
    opacity: 0,
    left: '50%',
    top: 120,
    marginLeft: -160,
    zIndex: -1,
  },
});
