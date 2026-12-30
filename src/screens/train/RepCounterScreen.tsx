import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import { useKeepAwake } from 'expo-keep-awake';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { API_BASE_URL } from '../../lib/api';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { useWorkoutStore } from '../../store/workoutStore';
import { colors, radii } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'RepCounter'>;

const PAGE = `${API_BASE_URL}/rep-counter/`;

/** The numbers sent by the page, or null if it's something else. */
const parseResult = (data: string) => {
  try {
    const { type, reps, counted } = JSON.parse(data);
    const isCount = (value: unknown) =>
      Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 9999;

    return type === 'done' && reps > 0 && isCount(reps) && isCount(counted)
      ? { reps: Number(reps), counted: Number(counted) }
      : null;
  } catch {
    return null;
  }
};

/**
 * Counts the reps of one set with the camera. The counting happens on the phone,
 * in a page that the backend serves (server/public/rep-counter).
 */
export default function RepCounterScreen({ navigation, route }: Props) {
  const { exerciseId, setId } = route.params;
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [failed, setFailed] = useState(false);

  // Nobody touches the phone during a set.
  useKeepAwake();

  // The user may come back from the phone's settings.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void getPermission();
    });

    return () => subscription.remove();
  }, [getPermission]);

  const handleMessage = (event: WebViewMessageEvent) => {
    const result = parseResult(event.nativeEvent.data);

    if (!result) return;

    useWorkoutStore.getState().updateSet(exerciseId, setId, {
      reps: String(result.reps),
      cameraCountedReps: result.counted,
      loggedVia: 'CAMERA_COUNT',
      isCompleted: true,
    });
    navigation.goBack();
  };

  const renderContent = () => {
    if (!permission) return <Loading />;

    if (!permission.granted) {
      return (
        <Message
          title="Camera needed"
          text="ANODOS counts your reps by watching you through the camera. The video stays on your phone. It is never saved or sent anywhere."
          button={permission.canAskAgain ? 'CONTINUE' : 'OPEN PHONE SETTINGS'}
          onPress={() =>
            permission.canAskAgain
              ? requestPermission()
              : Linking.openSettings()
          }
        />
      );
    }

    if (failed || !API_BASE_URL) {
      return (
        <Message
          title="The camera counter didn't load"
          text="Check your connection and try again. You can always type in your reps yourself."
          button="TRY AGAIN"
          onPress={() => setFailed(false)}
        />
      );
    }

    return (
      <WebView
        source={{ uri: `${PAGE}?exercise=${encodeURIComponent(exerciseId)}` }}
        style={styles.page}
        containerStyle={styles.page}
        // Only our own page gets the camera.
        originWhitelist={[API_BASE_URL]}
        mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        bounces={false}
        overScrollMode="never"
        startInLoadingState
        renderLoading={() => <Loading />}
        renderError={() => <View style={styles.page} />}
        onMessage={handleMessage}
        onError={() => setFailed(true)}
        onHttpError={() => setFailed(true)}
        onRenderProcessGone={() => setFailed(true)}
        onContentProcessDidTerminate={() => setFailed(true)}
      />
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
      {renderContent()}
    </SafeAreaView>
  );
}

const Loading = () => (
  <View style={styles.loading}>
    <ActivityIndicator size="large" color={colors.ember} />
  </View>
);

const Message = (props: {
  title: string;
  text: string;
  button: string;
  onPress: () => void;
}) => (
  <View style={styles.message}>
    <Text style={styles.title}>{props.title}</Text>
    <Text style={styles.text}>{props.text}</Text>
    <TouchableOpacity style={styles.button} onPress={props.onPress}>
      <Text style={styles.buttonText}>{props.button}</Text>
    </TouchableOpacity>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  page: {
    flex: 1,
    backgroundColor: colors.ground,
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
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ground,
  },
  message: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 60,
    gap: 16,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '900',
  },
  text: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  button: {
    backgroundColor: colors.ember,
    borderRadius: radii.button,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: {
    color: colors.ground,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
