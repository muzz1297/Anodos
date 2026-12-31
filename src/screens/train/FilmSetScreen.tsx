import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useKeepAwake } from 'expo-keep-awake';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { LiftPlayer } from '../../components/LiftPlayer';
import { Notice } from '../../components/Notice';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { deleteFile, keepVideo } from '../../services/liftVideos';
import { useWorkoutStore } from '../../store/workoutStore';
import { colors, radii } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'FilmSet'>;

const MAX_SECONDS = 120;
/** About 30 MB per minute. */
const BITS_PER_SECOND = 4_000_000;

const formatSeconds = (total: number) =>
  `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;

/** Films one set. The video stays on this phone. */
export default function FilmSetScreen({ navigation, route }: Props) {
  const { exerciseId, setId } = route.params;
  const exercise = useWorkoutStore((state) =>
    state.exercises.find((item) => item.exerciseId === exerciseId)
  );
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const closed = useRef(false);
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [recording, setRecording] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Nobody touches the phone during a set.
  useKeepAwake();

  useEffect(() => {
    // Set here too: in development, React runs effects twice.
    closed.current = false;

    return () => {
      closed.current = true;
    };
  }, []);

  // The user may come back from the phone's settings.
  useEffect(
    () => navigation.addListener('focus', () => void getPermission()),
    [navigation, getPermission]
  );

  useEffect(() => {
    if (startedAt === null) return;

    const timer = setInterval(
      () => setSeconds(Math.floor((Date.now() - startedAt) / 1000)),
      250
    );

    return () => clearInterval(timer);
  }, [startedAt]);

  const forget = () => {
    if (recording) deleteFile(recording);
    setRecording(null);
    setReady(false);
  };

  // The back button must not lose a lift that can't be repeated.
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (event) => {
        const { type } = event.data.action;

        if (type !== 'GO_BACK' && type !== 'POP') return;

        if (startedAt !== null) {
          event.preventDefault();
          camera.current?.stopRecording();
        } else if (recording && !saving) {
          event.preventDefault();
          Alert.alert('Delete this video?', "You haven't kept it yet.", [
            { text: 'GO BACK', style: 'cancel' },
            {
              text: 'DELETE',
              style: 'destructive',
              onPress: () => {
                deleteFile(recording);
                navigation.dispatch(event.data.action);
              },
            },
          ]);
        }
      }),
    [navigation, startedAt, recording, saving]
  );

  const film = async () => {
    setSeconds(0);
    setStartedAt(Date.now());

    try {
      const result = await camera.current?.recordAsync({
        maxDuration: MAX_SECONDS,
        // iOS only follows the bitrate if the format is given.
        codec: 'avc1',
      });

      if (!result) throw new Error('The camera returned no video.');

      if (closed.current) deleteFile(result.uri);
      else setRecording(result.uri);
    } catch (error) {
      console.warn('Filming failed:', error);
      if (!closed.current) {
        Alert.alert(
          'No video was saved',
          'Film for at least a second or two, and check that your phone has free space.'
        );
      }
    } finally {
      if (!closed.current) setStartedAt(null);
    }
  };

  const keep = async () => {
    if (!recording || !exercise) return;

    setSaving(true);

    try {
      const videoId = await keepVideo(recording, exercise);
      useWorkoutStore.getState().updateSet(exerciseId, setId, { videoId });
      navigation.goBack();
    } catch (error) {
      console.warn('Video not kept:', error);
      setSaving(false);
      Alert.alert(
        "The video couldn't be saved",
        'Check that your phone has free space and try again.'
      );
    }
  };

  const renderContent = () => {
    if (!permission) return <View style={styles.fill} />;

    if (!permission.granted) {
      return (
        <Notice
          title="Camera needed"
          text="Film your set to check your form or to prove a record. The video has no sound and stays on this phone."
          button={permission.canAskAgain ? 'CONTINUE' : 'OPEN PHONE SETTINGS'}
          onPress={() =>
            permission.canAskAgain ? requestPermission() : Linking.openSettings()
          }
        />
      );
    }

    if (failed) {
      return (
        <Notice
          title="The camera didn't start"
          text="Another app may be using it. Close that app and try again."
          button="TRY AGAIN"
          onPress={() => setFailed(false)}
        />
      );
    }

    if (recording) {
      return (
        <>
          <LiftPlayer uri={recording} />
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.button, styles.secondary]}
              disabled={saving}
              onPress={forget}
            >
              <Text style={styles.secondaryText}>FILM AGAIN</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, saving && styles.disabled]}
              disabled={saving}
              onPress={keep}
            >
              <Text style={styles.buttonText}>KEEP VIDEO</Text>
            </TouchableOpacity>
          </View>
        </>
      );
    }

    const filming = startedAt !== null;

    return (
      <>
        <CameraView
          ref={camera}
          style={styles.fill}
          mode="video"
          // Without sound the app needs no access to the microphone.
          mute
          facing={facing}
          videoQuality="720p"
          videoBitrate={BITS_PER_SECOND}
          onCameraReady={() => setReady(true)}
          onMountError={() => setFailed(true)}
        />
        <Text style={styles.hint}>
          {filming
            ? `●  ${formatSeconds(seconds)} / ${formatSeconds(MAX_SECONDS)}`
            : 'Lean your phone against something, start filming, then do your set.'}
        </Text>
        <View style={styles.actions}>
          {!filming && (
            <TouchableOpacity
              style={[styles.button, styles.secondary]}
              onPress={() => setFacing(facing === 'back' ? 'front' : 'back')}
            >
              <Text style={styles.secondaryText}>FLIP CAMERA</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.button, !ready && styles.disabled]}
            disabled={!ready}
            onPress={() => (filming ? camera.current?.stopRecording() : film())}
          >
            <Text style={styles.buttonText}>
              {filming ? 'STOP' : 'START FILMING'}
            </Text>
          </TouchableOpacity>
        </View>
      </>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        style={styles.backButton}
      >
        <Text style={styles.backText}>‹ BACK TO WORKOUT</Text>
      </TouchableOpacity>
      {exercise && <Text style={styles.title}>{exercise.name}</Text>}
      {renderContent()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  fill: {
    flex: 1,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '900',
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  hint: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    padding: 20,
  },
  button: {
    flex: 1,
    backgroundColor: colors.ember,
    borderColor: colors.ember,
    borderWidth: 1,
    borderRadius: radii.button,
    paddingVertical: 16,
    alignItems: 'center',
  },
  secondary: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  disabled: {
    opacity: 0.4,
  },
  buttonText: {
    color: colors.ground,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  secondaryText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
