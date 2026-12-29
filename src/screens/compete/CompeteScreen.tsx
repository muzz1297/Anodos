
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type {
  Rival,
  RootStackParamList,
} from '../../navigation/RootNavigator';

import React, { useCallback, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { apiRequest } from '../../lib/api';
import type { Challenge } from '../../lib/challenges';
import {
  daysLeft,
  plural,
  rivalryState,
  type CompeteStatus,
} from '../../lib/compete';

const C = {
  bg: '#0B0E14',
  surface: '#141821',
surface2: '#1B202C',
border: '#262C3A',
  white: '#FFFFFF',
  muted: '#8B95A5',
  orange: '#FF713B',
  orangeSoft: 'rgba(255,113,59,0.12)',
};

export default function CompeteScreen() {
  const navigation =
  useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [rivals, setRivals] = useState<Rival[]>([]);
const [loadingRivals, setLoadingRivals] = useState(true);
const [rivalsError, setRivalsError] = useState('');

const [challenges, setChallenges] = useState<Challenge[] | null>(null);
const [compete, setCompete] = useState<CompeteStatus | null>(null);
const [startingTrial, setStartingTrial] = useState(false);

const loadRivals = useCallback(async () => {
  try {
    setRivalsError('');

    const [profile, response, challengeResponse] = await Promise.all([
      apiRequest('/api/auth/me'),
      apiRequest('/api/friends'),
      apiRequest('/api/challenges'),
    ]);

    setCompete(profile.user.compete);
    setRivals(response.friends);
    setChallenges(challengeResponse.challenges);
  } catch (error) {
    console.warn('Failed to load rivals:', error);
    setRivalsError('Unable to load your gym circle.');
  } finally {
    setLoadingRivals(false);
  }
}, []);

useFocusEffect(
  useCallback(() => {
    loadRivals();
  }, [loadRivals])
);

const startTrial = async () => {
  try {
    setStartingTrial(true);
    await apiRequest('/api/compete/trial', 'POST');
    Alert.alert(
      'YOUR FREE MONTH HAS STARTED',
      'Battles unlock with every friend who also has ANODOS COMPETE.'
    );
  } catch (error) {
    Alert.alert(
      'Trial not started',
      error instanceof Error ? error.message : 'Please try again.'
    );
  } finally {
    setStartingTrial(false);
    loadRivals();
  }
};

const statusLabel = !compete
  ? null
  : compete.source === 'trial' && compete.trial_ends_at
    ? `TRIAL · ${daysLeft(compete.trial_ends_at)}`
    : compete.active
      ? 'ACTIVE'
      : 'LOCKED';

const invites =
  challenges?.filter(
    ({ phase, created_by_me }) => phase === 'PENDING' && !created_by_me
  ).length ?? 0;
const running = challenges?.filter(({ phase }) => phase === 'ACTIVE');
const leading = running?.filter(
  ({ scores }) => scores && scores.mine > scores.rival
);

return (
  <View style={styles.container}>
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>
              ANODOS / YOUR GYM COMMUNITY
            </Text>
            <Text style={styles.title}>COMPETE</Text>
            <Text style={styles.subtitle}>
              YOUR ARENA. YOUR RIVALS.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Text style={styles.headerIconText}>⚔</Text>
          </View>
        </View>

        {/* ARENA OVERVIEW */}
        <View style={styles.arenaCard}>
          <View style={styles.arenaTop}>
            <View>
              <Text style={styles.cardEyebrow}>
                YOUR RIVALRY STATUS
              </Text>
              <Text style={styles.arenaTitle}>
                YOUR ARENA
              </Text>
            </View>
            {statusLabel && (
              <View style={styles.previewBadge}>
                <Text style={styles.previewText}>{statusLabel}</Text>
              </View>
            )}
          </View>

          <Text style={styles.arenaDescription}>
            Your friends. Your competition. Your progress.
          </Text>

          <View style={styles.statsRow}>
        {[
  { value: String(rivals.length), label: 'RIVALS' },
  { value: String(running?.length ?? '—'), label: 'CHALLENGES' },
  { value: String(leading?.length ?? '—'), label: 'LEADING' },
].map((item) => (
  <View key={item.label} style={styles.statCard}>
    <Text style={styles.statValue}>{item.value}</Text>
    <Text style={styles.statLabel}>{item.label}</Text>
  </View>
))}
          </View>
        </View>

        {/* RIVALS */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>YOUR RIVALS</Text>
              <Text style={styles.sectionSubtitle}>
                THE PEOPLE WHO PUSH YOU
              </Text>
            </View>
          </View>

          {loadingRivals ? (
  <View style={styles.rivalCard}>
    <Text style={styles.rivalDescription}>
      Loading your gym circle...
    </Text>
  </View>
) : rivalsError ? (
  <View style={styles.rivalCard}>
    <Text style={styles.rivalDescription}>{rivalsError}</Text>
    <TouchableOpacity onPress={loadRivals}>
      <Text style={styles.viewAll}>TRY AGAIN →</Text>
    </TouchableOpacity>
  </View>
) : rivals.length === 0 ? (
  <View style={styles.rivalCard}>
    <View style={styles.rivalTop}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>+</Text>
      </View>
      <View style={styles.rivalInfo}>
        <Text style={styles.rivalName}>YOUR GYM CIRCLE</Text>
        <Text style={styles.rivalDescription}>
          Connect with friends to start competing.
        </Text>
      </View>
    </View>
  </View>
) : (
  rivals.map((item) => (
   <TouchableOpacity
  key={item.connectionId}
  style={[styles.rivalCard, { marginBottom: 12 }]}
  activeOpacity={0.85}
  onPress={() =>
    navigation.navigate('RivalProfile', {
      rival: item,
    })
  }
>
      <View style={styles.rivalTop}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(item.friend.name || item.friend.username)
              .charAt(0)
              .toUpperCase()}
          </Text>
        </View>

        <View style={styles.rivalInfo}>
          <Text style={styles.rivalName}>
            {item.friend.name || item.friend.username}
          </Text>

          <Text style={styles.rivalDescription}>
            @{item.friend.username}
          </Text>

          <Text style={styles.rivalDescription}>
            {item.friend.experience_level || 'Gym member'}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.rivalBottom}>
        <Text style={styles.mutedSmall}>
          RIVALRY COMPARISONS
        </Text>
        <Text
  style={[
    styles.lockedText,
    rivalryState(item.competeAccess) === 'ACTIVE' && { color: '#45D483' },
  ]}
>
  {rivalryState(item.competeAccess)}
</Text>
      </View>
    </TouchableOpacity>
  ))
)}
        </View>

        {/* BATTLE ARENA */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>BATTLE ARENA</Text>
              <Text style={styles.sectionSubtitle}>
                PICK YOUR COMPETITION
              </Text>
            </View>
            <Text style={styles.sectionIcon}>⚡</Text>
          </View>

          <View style={styles.battleGrid}>
            <TouchableOpacity
  style={styles.battleCard}
  activeOpacity={0.8}
  onPress={() => navigation.navigate('PRBattles')}
>
              <View style={styles.battleIcon}>
                <Text style={styles.battleEmoji}>🏋️</Text>
              </View>
              <Text style={styles.battleTitle}>PR BATTLES</Text>
              <Text style={styles.battleDescription}>
                Who lifts heavier?
              </Text>
              <Text style={styles.battleArrow}>EXPLORE →</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.battleCard}
              activeOpacity={0.8}
              onPress={() => navigation.navigate('ConsistencyBattle')}
            >
              <View style={styles.battleIcon}>
                <Text style={styles.battleEmoji}>🔥</Text>
              </View>
              <Text style={styles.battleTitle}>CONSISTENCY</Text>
              <Text style={styles.battleDescription}>
                Who shows up more?
              </Text>
              <Text style={styles.battleArrow}>EXPLORE →</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.battleCard}
              activeOpacity={0.8}
              onPress={() => navigation.navigate('Challenges')}
            >
              <View style={styles.battleIcon}>
                <Text style={styles.battleEmoji}>🎯</Text>
              </View>
              <Text style={styles.battleTitle}>CHALLENGES</Text>
              <Text style={styles.battleDescription}>
                Pick a contest. Win it.
              </Text>
              <Text style={styles.battleArrow}>
                {invites > 0
                  ? `${plural(invites, 'INVITE').toUpperCase()} →`
                  : 'EXPLORE →'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.battleCard}
              activeOpacity={0.8}
              onPress={() => navigation.navigate('Leaderboard')}
            >
              <View style={styles.battleIcon}>
                <Text style={styles.battleEmoji}>📊</Text>
              </View>
              <Text style={styles.battleTitle}>LEADERBOARD</Text>
              <Text style={styles.battleDescription}>
                See who's leading.
              </Text>
              <Text style={styles.battleArrow}>EXPLORE →</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ACTIVITY FEED */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>GYM ACTIVITY</Text>
              <Text style={styles.sectionSubtitle}>
                YOUR COMMUNITY IN MOTION
              </Text>
            </View>
            <Text style={styles.sectionIcon}>✦</Text>
          </View>

          <View style={styles.activityCard}>
            <View style={styles.activityHeader}>
              <View style={styles.activityIcon}>
                <Text style={styles.activityEmoji}>✦</Text>
              </View>
              <View style={styles.activityInfo}>
                <Text style={styles.activityTitle}>
                  THE ARENA STARTS HERE
                </Text>
                <Text style={styles.activitySubtitle}>
                  Every rep has a story.
                </Text>
              </View>
            </View>

            <Text style={styles.activityDescription}>
              Your rivals' workouts, personal records,
              challenges and achievements will appear here.
            </Text>

            <View style={styles.activityFooter}>
              <View style={styles.liveDot} />
              <Text style={styles.footerText}>
                BUILT AROUND YOUR CONNECTIONS
              </Text>
            </View>
          </View>
        </View>

        {/* PREMIUM CTA */}
        {compete && !compete.active && (
        <View style={styles.premiumCard}>
          <View style={styles.premiumIcon}>
            <Text style={styles.premiumEmoji}>⚔</Text>
          </View>

          <Text style={styles.premiumEyebrow}>
            TAKE YOUR TRAINING FURTHER
          </Text>
          <Text style={styles.premiumTitle}>
            {compete.trial_available
              ? 'YOUR RIVALS ARE WAITING.'
              : 'YOUR FREE MONTH IS OVER.'}
          </Text>
          <Text style={styles.premiumDescription}>
            {compete.trial_available
              ? 'Battle your friends over personal records with ANODOS COMPETE.'
              : 'Subscriptions are coming soon. Your workouts and records are safe, and TRAIN stays free.'}
          </Text>

          {compete.trial_available && (
            <>
              <TouchableOpacity
                style={[
                  styles.premiumButton,
                  startingTrial && { opacity: 0.6 },
                ]}
                activeOpacity={0.85}
                disabled={startingTrial}
                onPress={startTrial}
              >
                <Text style={styles.premiumButtonText}>
                  {startingTrial ? 'STARTING...' : 'START YOUR FREE MONTH →'}
                </Text>
              </TouchableOpacity>

              <Text style={styles.premiumNote}>
                30 days free. No payment details needed.
              </Text>
            </>
          )}
        </View>
        )}

        <Text style={styles.bottomText}>
          BUILT BY DISCIPLINE. PROVEN BY CONSISTENCY.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
 container: {
  flex: 1,
  width: '100%',
  backgroundColor: '#0B0E14',
},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 26,
  },
  eyebrow: {
    color: C.muted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  title: {
    color: C.white,
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  subtitle: {
    color: C.muted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginTop: 6,
  },
  headerIcon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: C.orangeSoft,
    borderWidth: 1,
    borderColor: 'rgba(255,113,59,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconText: {
    color: C.orange,
    fontSize: 25,
  },
  arenaCard: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 22,
    padding: 18,
    marginBottom: 30,
  },
  arenaTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardEyebrow: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  arenaTitle: {
    color: C.white,
    fontSize: 23,
    fontWeight: '900',
    marginTop: 7,
  },
  previewBadge: {
    backgroundColor: C.orangeSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  previewText: {
    color: C.orange,
    fontSize: 9,
    fontWeight: '900',
  },
  arenaDescription: {
    color: C.muted,
    fontSize: 12,
    marginTop: 8,
    marginBottom: 18,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: C.surface2,
    borderRadius: 13,
    padding: 12,
  },
  statValue: {
    color: C.white,
    fontSize: 23,
    fontWeight: '900',
  },
  statLabel: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 5,
  },
  section: {
    marginBottom: 30,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    color: C.white,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
  sectionSubtitle: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 5,
  },
  viewAll: {
    color: C.orange,
    fontSize: 10,
    fontWeight: '900',
  },
  rivalCard: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    padding: 16,
  },
  rivalTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: C.orangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  avatarText: {
    color: C.orange,
    fontSize: 27,
    fontWeight: '500',
  },
  rivalInfo: {
    flex: 1,
  },
  rivalName: {
    color: C.white,
    fontSize: 13,
    fontWeight: '900',
  },
  rivalDescription: {
    color: C.muted,
    fontSize: 11,
    marginTop: 5,
  },
  divider: {
    height: 1,
    backgroundColor: C.border,
    marginVertical: 16,
  },
  rivalBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  mutedSmall: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  lockedText: {
    color: C.orange,
    fontSize: 9,
    fontWeight: '900',
  },
  sectionIcon: {
    color: C.orange,
    fontSize: 21,
  },
  battleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  battleCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    padding: 14,
    minHeight: 155,
  },
  battleIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.orangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  battleEmoji: {
    fontSize: 18,
  },
  battleTitle: {
    color: C.white,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  battleDescription: {
    color: C.muted,
    fontSize: 10,
    marginTop: 6,
  },
  battleArrow: {
    color: C.orange,
    fontSize: 9,
    fontWeight: '900',
    marginTop: 16,
  },
  activityCard: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    padding: 17,
  },
  activityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  activityIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: C.orangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  activityEmoji: {
    color: C.orange,
    fontSize: 20,
  },
  activityInfo: {
    flex: 1,
  },
  activityTitle: {
    color: C.white,
    fontSize: 12,
    fontWeight: '900',
  },
  activitySubtitle: {
    color: C.muted,
    fontSize: 10,
    marginTop: 5,
  },
  activityDescription: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 19,
    marginTop: 16,
  },
  activityFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 14,
    marginTop: 16,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: C.orange,
    marginRight: 8,
  },
  footerText: {
    color: C.muted,
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  premiumCard: {
    backgroundColor: '#171B27',
    borderWidth: 1,
    borderColor: 'rgba(255,113,59,0.35)',
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    marginBottom: 25,
  },
  premiumIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: C.orangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },
  premiumEmoji: {
    color: C.orange,
    fontSize: 23,
  },
  premiumEyebrow: {
    color: C.orange,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.3,
  },
  premiumTitle: {
    color: C.white,
    fontSize: 19,
    fontWeight: '900',
    textAlign: 'center',
    marginTop: 10,
  },
  premiumDescription: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 10,
  },
  premiumButton: {
    backgroundColor: C.orange,
    borderRadius: 12,
    paddingVertical: 15,
    paddingHorizontal: 18,
    width: '100%',
    alignItems: 'center',
    marginTop: 20,
  },
  premiumButtonText: {
    color: '#080B14',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  premiumNote: {
    color: C.muted,
    fontSize: 9,
    marginTop: 12,
  },
  bottomText: {
    color: '#596477',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
    textAlign: 'center',
  },
scrollView: {
  flex: 1,
  width: '100%',
  backgroundColor: '#0B0E14',
},

content: {
  flexGrow: 1,
  width: '100%',
  backgroundColor: '#0B0E14',
  paddingHorizontal: 22,
  paddingTop: 18,
  paddingBottom: 40,  
},
});
