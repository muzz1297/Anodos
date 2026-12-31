import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

/** Plays a filmed set over and over. */
export function LiftPlayer({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (created) => {
    created.loop = true;
    // The videos have no sound, so whatever music is playing keeps playing.
    created.muted = true;
    created.audioMixingMode = 'mixWithOthers';
    created.play();
  });
  const { status } = useEvent(player, 'statusChange', {
    status: player.status,
  });

  if (status === 'error') {
    return (
      <View style={styles.missing}>
        <Text style={styles.missingText}>
          This video can't be played. Its file may be gone from this phone.
        </Text>
      </View>
    );
  }

  return (
    <VideoView
      player={player}
      style={styles.video}
      contentFit="contain"
      nativeControls
    />
  );
}

const styles = StyleSheet.create({
  video: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  missing: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  missingText: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
});
