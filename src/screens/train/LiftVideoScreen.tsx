import React from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { LiftPlayer } from '../../components/LiftPlayer';
import { describeLift, weightLabel } from '../../lib/lifts';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { deleteVideo, videoUri } from '../../services/liftVideos';
import { useVideoStore } from '../../store/videoStore';
import { useWorkoutStore } from '../../store/workoutStore';
import { colors } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'LiftVideo'>;

/** Shows a kept video. */
export default function LiftVideoScreen({ navigation, route }: Props) {
  const { videoId } = route.params;
  const video = useVideoStore((state) =>
    state.videos.find((item) => item.id === videoId)
  );
  const unit = useWorkoutStore((state) => state.unitPreference);

  const confirmDelete = () =>
    Alert.alert(
      'Delete this video?',
      "It is only on this phone, so this can't be undone. Your workout stays.",
      [
        { text: 'KEEP', style: 'cancel' },
        {
          text: 'DELETE',
          style: 'destructive',
          onPress: () => {
            navigation.goBack();
            deleteVideo(videoId);
          },
        },
      ]
    );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topRow}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.topButton}
        >
          <Text style={styles.topText}>‹ BACK</Text>
        </TouchableOpacity>
        {video && (
          <TouchableOpacity onPress={confirmDelete} style={styles.topButton}>
            <Text style={styles.topText}>DELETE VIDEO</Text>
          </TouchableOpacity>
        )}
      </View>
      {video && (
        <>
          <Text style={styles.title}>{video.exerciseName}</Text>
          <Text style={styles.details}>{describeLift(video, unit)}</Text>
          <LiftPlayer
            uri={videoUri(video.id)}
            title={weightLabel(video, unit)}
            subtitle={video.exerciseName}
          />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  topButton: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  topText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '900',
    paddingHorizontal: 20,
  },
  details: {
    color: colors.textMuted,
    fontSize: 14,
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 16,
  },
});
