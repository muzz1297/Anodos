import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

const TITLE_SECONDS = 3;

type Props = {
  uri: string;
  /** Shown large at the start of the video, for example the weight. */
  title: string;
  subtitle: string;
};

/** Plays a filmed set over and over. */
export function LiftPlayer({ uri, title, subtitle }: Props) {
  const player = useVideoPlayer(uri, (created) => {
    created.loop = true;
    // The videos have no sound, so whatever music is playing keeps playing.
    created.muted = true;
    created.audioMixingMode = 'mixWithOthers';
    created.timeUpdateEventInterval = 0.25;
    created.play();
  });
  const { status } = useEvent(player, 'statusChange', {
    status: player.status,
  });

  const time = useEvent(player, 'timeUpdate');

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
    <View style={styles.video}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="contain"
        nativeControls
      />
      {title !== '' && (time?.currentTime ?? 0) < TITLE_SECONDS && (
        <View style={styles.titleArea} pointerEvents="none">
          <View style={styles.titleBox}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle.toUpperCase()}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  video: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  titleArea: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBox: {
    alignItems: 'center',
    backgroundColor: 'rgba(11,14,20,0.72)',
    borderRadius: 18,
    paddingHorizontal: 28,
    paddingVertical: 18,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 46,
    fontWeight: '900',
  },
  subtitle: {
    color: colors.ember,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginTop: 4,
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
