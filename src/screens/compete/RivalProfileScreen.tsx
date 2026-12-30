
import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { PersonMenuButton } from '../../components/PersonMenuButton';
import { rivalryState } from '../../lib/compete';
import type { RootStackParamList } from '../../navigation/RootNavigator';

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

type RivalProfileRoute = RouteProp<RootStackParamList, 'RivalProfile'>;

export default function RivalProfileScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<RivalProfileRoute>();

  const { rival } = route.params;
  const friend = rival.friend;
  const state = rivalryState(rival.competeAccess);
  const isCompeteActive = state === 'ACTIVE';

  const displayName = friend.name || friend.username;
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.8}
          >
            <Text style={styles.backIcon}>‹</Text>
          </TouchableOpacity>

          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>RIVAL PROFILE</Text>
            <Text style={styles.headerSubtitle}>YOUR COMPETITION</Text>
          </View>

          <PersonMenuButton person={friend} isFriend />
        </View>

        {/* PROFILE CARD */}
        <View style={styles.profileCard}>
          <View style={styles.profileTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>

            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{displayName}</Text>
              <Text style={styles.username}>@{friend.username}</Text>

              <View style={styles.levelBadge}>
                <Text style={styles.levelText}>
                  {friend.experience_level || 'GYM MEMBER'}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.profileDivider} />

          <View style={styles.profileFooter}>
            <View>
              <Text style={styles.footerLabel}>CONNECTION STATUS</Text>
              <Text style={styles.footerValue}>CONNECTED</Text>
            </View>

            <View style={styles.connectedDot} />
          </View>
        </View>

        {/* RIVALRY OVERVIEW */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>HEAD TO HEAD</Text>
              <Text style={styles.sectionSubtitle}>
                YOUR RIVALRY OVERVIEW
              </Text>
            </View>

            <Text style={styles.sectionIcon}>⚔</Text>
          </View>

          {isCompeteActive ? (
  <View style={styles.lockedCard}>
    <View style={styles.lockIcon}>
      <Text style={styles.lockEmoji}>⚔️</Text>
    </View>

    <Text style={styles.lockedTitle}>
      RIVALRY ACTIVE
    </Text>

    <Text style={styles.lockedDescription}>
      You're both ready to compete. Track your performance,
      compare progress and prove who's putting in the work.
    </Text>

    <View style={styles.lockedDivider} />

    <View style={styles.lockedFeatures}>
      <Text style={styles.lockedFeature}>✓ Head-to-head scores</Text>
      <Text style={styles.lockedFeature}>✓ Performance comparisons</Text>
      <Text style={styles.lockedFeature}>✓ Rivalry progress</Text>
    </View>
  </View>
) : (
  <View style={styles.lockedCard}>
    <View style={styles.lockIcon}>
      <Text style={styles.lockEmoji}>🔒</Text>
    </View>

    <Text style={styles.lockedTitle}>
      RIVALRY COMPARISONS LOCKED
    </Text>

    <Text style={styles.lockedDescription}>
      {state === 'RIVAL LOCKED'
        ? `You're ready. ${displayName} needs ANODOS COMPETE too, and can get it from their Compete tab.`
        : 'Get ANODOS COMPETE from the Compete tab to battle your friends.'}
    </Text>

    <View style={styles.lockedDivider} />

    <View style={styles.lockedFeatures}>
      <Text style={styles.lockedFeature}>• Head-to-head scores</Text>
      <Text style={styles.lockedFeature}>• Performance comparisons</Text>
      <Text style={styles.lockedFeature}>• Rivalry progress</Text>
    </View>
  </View>
)}
        </View>

        {/* COMPETITION CATEGORIES */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>COMPETITION</Text>
              <Text style={styles.sectionSubtitle}>
                CHOOSE YOUR BATTLE
              </Text>
            </View>
            <Text style={styles.sectionIcon}>⚡</Text>
          </View>

          <TouchableOpacity
  style={styles.battleCard}
  activeOpacity={0.8}
  disabled={!isCompeteActive}
  onPress={() => navigation.navigate('PRBattles', { rival })}
>

            <View style={styles.battleInfo}>
              <Text style={styles.battleTitle}>PR BATTLES</Text>
              <Text style={styles.battleDescription}>
                Compare personal records and lifting progress.
              </Text>
            </View>

           <Text
  style={[
    styles.battleLock,
    isCompeteActive && { color: '#45C486' },
  ]}
>
  {state}
</Text>
         </TouchableOpacity>

          <TouchableOpacity
            style={styles.battleCard}
            activeOpacity={0.8}
            disabled={!isCompeteActive}
            onPress={() => navigation.navigate('ConsistencyBattle', { rival })}
          >
            <View style={styles.battleIcon}>
              <Text style={styles.battleEmoji}>🔥</Text>
            </View>

            <View style={styles.battleInfo}>
              <Text style={styles.battleTitle}>CONSISTENCY</Text>
              <Text style={styles.battleDescription}>
                Compare gym attendance and training streaks.
              </Text>
            </View>

            <Text
              style={[
                styles.battleLock,
                isCompeteActive && { color: '#45C486' },
              ]}
            >
              {state}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.battleCard}
            activeOpacity={0.8}
            disabled={!isCompeteActive}
            onPress={() => navigation.navigate('NewChallenge', { rival })}
          >
            <View style={styles.battleIcon}>
              <Text style={styles.battleEmoji}>🎯</Text>
            </View>

            <View style={styles.battleInfo}>
              <Text style={styles.battleTitle}>CHALLENGE</Text>
              <Text style={styles.battleDescription}>
                Who trains or lifts more in 7, 14 or 30 days?
              </Text>
            </View>

            <Text
              style={[
                styles.battleLock,
                isCompeteActive && { color: '#45C486' },
              ]}
            >
              {state}
            </Text>
          </TouchableOpacity>
        </View>

        {/* PREMIUM CTA */}
        <View style={styles.premiumCard}>
          <Text style={styles.premiumEyebrow}>
            BUILT FOR COMPETITION
          </Text>

          <Text style={styles.premiumTitle}>
            DON'T JUST TRAIN. COMPETE.
          </Text>

          <Text style={styles.premiumDescription}>
            Turn your gym connection into a rivalry.
            Track progress, challenge each other and prove
            who's putting in the work.
          </Text>

          <View style={styles.premiumButton}>
            <Text style={styles.premiumButtonText}>
              ANODOS COMPETE
            </Text>
          </View>
        </View>

        <Text style={styles.bottomText}>
          BUILT BY DISCIPLINE. PROVEN BY CONSISTENCY.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.bg,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 45,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 30,
  },
  backButton: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: {
    color: C.white,
    fontSize: 35,
    lineHeight: 38,
    marginTop: -5,
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    color: C.white,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  headerSubtitle: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginTop: 5,
  },
  profileCard: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 23,
    padding: 19,
    marginBottom: 32,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 23,
    backgroundColor: C.orangeSoft,
    borderWidth: 1,
    borderColor: 'rgba(255,113,59,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  avatarText: {
    color: C.orange,
    fontSize: 38,
    fontWeight: '900',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    color: C.white,
    fontSize: 23,
    fontWeight: '900',
  },
  username: {
    color: C.muted,
    fontSize: 13,
    marginTop: 5,
  },
  levelBadge: {
    alignSelf: 'flex-start',
    backgroundColor: C.orangeSoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
    marginTop: 10,
  },
  levelText: {
    color: C.orange,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  profileDivider: {
    height: 1,
    backgroundColor: C.border,
    marginVertical: 19,
  },
  profileFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerLabel: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },
  footerValue: {
    color: C.white,
    fontSize: 12,
    fontWeight: '900',
    marginTop: 6,
  },
  connectedDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#45C486',
  },
  section: {
    marginBottom: 30,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    color: C.white,
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1,
  },
  sectionSubtitle: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 5,
  },
  sectionIcon: {
    color: C.orange,
    fontSize: 23,
  },
  lockedCard: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    padding: 19,
  },
  lockIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: C.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },
  lockEmoji: {
    fontSize: 19,
  },
  lockedTitle: {
    color: C.white,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  lockedDescription: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 19,
    marginTop: 9,
  },
  lockedDivider: {
    height: 1,
    backgroundColor: C.border,
    marginVertical: 16,
  },
  lockedFeatures: {
    gap: 10,
  },
  lockedFeature: {
    color: C.muted,
    fontSize: 11,
  },
  battleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 17,
    padding: 13,
    marginBottom: 11,
  },
  battleIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: C.orangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  battleEmoji: {
    fontSize: 19,
  },
  battleInfo: {
    flex: 1,
  },
  battleTitle: {
    color: C.white,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  battleDescription: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 5,
  },
  battleLock: {
    color: C.orange,
    fontSize: 8,
    fontWeight: '900',
    marginLeft: 5,
  },
  premiumCard: {
    backgroundColor: '#171B27',
    borderWidth: 1,
    borderColor: 'rgba(255,113,59,0.35)',
    borderRadius: 22,
    padding: 21,
    alignItems: 'center',
    marginBottom: 25,
  },
  premiumEyebrow: {
    color: C.orange,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.3,
  },
  premiumTitle: {
    color: C.white,
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
    marginTop: 12,
  },
  premiumDescription: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 11,
  },
  premiumButton: {
    width: '100%',
    backgroundColor: C.orange,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 20,
  },
  premiumButtonText: {
    color: '#080B14',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  bottomText: {
    color: '#596477',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
    textAlign: 'center',
  },
});
