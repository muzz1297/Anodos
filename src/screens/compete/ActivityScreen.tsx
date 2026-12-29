import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ActivityItem from '../../components/ActivityItem';
import type { ActivityPage } from '../../lib/activity';
import { apiRequest } from '../../lib/api';
import { C, styles } from './BattleScreen';

export default function ActivityScreen() {
  const navigation = useNavigation();
  const [feed, setFeed] = useState<ActivityPage | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (action: () => Promise<void>) => {
    try {
      setBusy(true);
      setError('');
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }, []);

  const load = useCallback(
    () => run(async () => setFeed(await apiRequest('/api/activity'))),
    [run]
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const loadMore = () =>
    run(async () => {
      const page: ActivityPage = await apiRequest(
        `/api/activity?before=${feed!.next}`
      );
      setFeed({ ...page, activity: [...feed!.activity, ...page.activity] });
    });

  const setSharing = (enabled: boolean) =>
    run(async () => {
      await apiRequest('/api/auth/activity-sharing', 'PATCH', { enabled });
      setFeed(await apiRequest('/api/activity'));
    });

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backText}>‹  BACK</Text>
        </TouchableOpacity>

        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>ANODOS / YOUR GYM CIRCLE</Text>
            <Text style={styles.title}>ACTIVITY</Text>
            <Text style={styles.subtitle}>WHO TRAINED, AND WHAT THEY BEAT</Text>
          </View>
          <View style={styles.headerIcon}>
            <Text style={styles.headerEmoji}>✦</Text>
          </View>
        </View>

        {error ? (
          <View style={styles.messageCard}>
            <Text style={styles.messageTitle}>ACTIVITY UNAVAILABLE</Text>
            <Text style={styles.messageText}>{error}</Text>
            <TouchableOpacity onPress={load}>
              <Text style={styles.retryText}>TRY AGAIN →</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {feed ? (
          <>
            <View style={styles.introCard}>
              <Text style={styles.introTitle}>
                {feed.sharing
                  ? 'FRIENDS SEE YOUR NEW WORKOUTS'
                  : 'YOUR WORKOUTS ARE PRIVATE'}
              </Text>
              <Text style={styles.introDescription}>
                {feed.sharing
                  ? 'They see the name, length, number of exercises and sets, and any record you beat.'
                  : 'Share new workouts with your friends: the name, length, number of exercises and sets, and any record you beat. Earlier workouts stay private.'}
              </Text>
              <TouchableOpacity
                style={[
                  local.button,
                  !feed.sharing && local.primary,
                  busy && { opacity: 0.5 },
                ]}
                disabled={busy}
                onPress={() => setSharing(!feed.sharing)}
              >
                <Text
                  style={[
                    local.buttonText,
                    !feed.sharing && { color: C.white },
                  ]}
                >
                  {feed.sharing ? 'STOP SHARING' : 'SHARE MY WORKOUTS'}
                </Text>
              </TouchableOpacity>
            </View>

            {feed.activity.map((activity) => (
              <ActivityItem key={activity.id} activity={activity} />
            ))}

            {feed.activity.length === 0 && (
              <View style={styles.messageCard}>
                <Text style={styles.messageTitle}>NOTHING HERE YET</Text>
                <Text style={styles.messageText}>
                  {feed.has_friends
                    ? 'Workouts appear here once your friends turn on sharing and train.'
                    : 'Connect with friends to see when they train.'}
                </Text>
              </View>
            )}

            {feed.next && (
              <TouchableOpacity
                style={[local.button, busy && { opacity: 0.5 }]}
                disabled={busy}
                onPress={loadMore}
              >
                <Text style={local.buttonText}>SHOW MORE</Text>
              </TouchableOpacity>
            )}
          </>
        ) : (
          !error && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={C.orange} />
            </View>
          )
        )}

        <Text style={styles.bottomText}>
          BUILT BY DISCIPLINE. PROVEN BY CONSISTENCY.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  button: {
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface2,
    alignItems: 'center',
    marginTop: 16,
  },
  primary: { backgroundColor: C.orange, borderColor: C.orange },
  buttonText: {
    color: C.muted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
