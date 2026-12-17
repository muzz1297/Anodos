
import React from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

const ORANGE = '#FF713B';
const BACKGROUND = '#080B14';
const SURFACE = '#121827';
const BORDER = '#252F42';
const MUTED = '#8B95A5';

export default function CompeteScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>ANODOS / YOUR GYM COMMUNITY</Text>
            <Text style={styles.title}>COMPETE</Text>
            <Text style={styles.subtitle}>
              THE PEOPLE WHO PUSH YOU
            </Text>
          </View>

          <View style={styles.headerBadge}>
            <Text style={styles.headerBadgeText}>⚔</Text>
          </View>
        </View>

        {/* YOUR CIRCLE */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>YOUR CIRCLE</Text>

          <View style={styles.circleCard}>
            <View style={styles.circleTop}>
              <View style={styles.circleIcon}>
                <Text style={styles.circleIconText}>+</Text>
              </View>

              <View style={styles.circleCopy}>
                <Text style={styles.circleTitle}>
                  YOUR PEOPLE. YOUR PACE.
                </Text>
                <Text style={styles.circleDescription}>
                  Connect with your gym friends and turn
                  consistency into friendly competition.
                </Text>
              </View>
            </View>

            <View style={styles.cardDivider} />

            <View style={styles.circleBottom}>
              <Text style={styles.circleBottomText}>
                CONNECTIONS
              </Text>
              <Text style={styles.circleBottomValue}>START WITH ONE</Text>
            </View>
          </View>
        </View>

        {/* RIVALRY OVERVIEW */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>RIVALRY OVERVIEW</Text>
            <Text style={styles.sectionHint}>YOUR COMPETITION</Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statIcon}>⚔</Text>
              <Text style={styles.statValue}>—</Text>
              <Text style={styles.statLabel}>RIVALS</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statIcon}>↗</Text>
              <Text style={styles.statValue}>—</Text>
              <Text style={styles.statLabel}>BATTLES</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statIcon}>◎</Text>
              <Text style={styles.statValue}>—</Text>
              <Text style={styles.statLabel}>LEADS</Text>
            </View>
          </View>
        </View>

        {/* GYM ACTIVITY */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>GYM ACTIVITY</Text>
            <Text style={styles.sectionHint}>YOUR COMMUNITY</Text>
          </View>

          <View style={styles.activityCard}>
            <View style={styles.activityHeader}>
              <View style={styles.activityIcon}>
                <Text style={styles.activityIconText}>✦</Text>
              </View>

              <View style={styles.activityHeading}>
                <Text style={styles.activityTitle}>
                  THE FEED STARTS HERE
                </Text>
                <Text style={styles.activitySubtitle}>
                  Every rep has a story.
                </Text>
              </View>
            </View>

            <Text style={styles.activityDescription}>
              Your connections' workouts, personal records,
              weekly goals and rivalry updates will appear
              here as your gym community grows.
            </Text>

            <View style={styles.activityFooter}>
              <View style={styles.liveDot} />
              <Text style={styles.activityFooterText}>
                BUILT AROUND YOUR CONNECTIONS
              </Text>
            </View>
          </View>
        </View>

      
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BACKGROUND,
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 30,
  },

  eyebrow: {
    color: MUTED,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.7,
    marginBottom: 10,
  },

  title: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 1.5,
  },

  subtitle: {
    color: MUTED,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginTop: 7,
  },

  headerBadge: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 113, 59, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255, 113, 59, 0.35)',
  },

  headerBadgeText: {
    color: ORANGE,
    fontSize: 25,
  },

  section: {
    marginBottom: 28,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },

  sectionLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.2,
    marginBottom: 14,
  },

  sectionHint: {
    color: MUTED,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },

  circleCard: {
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 22,
    padding: 18,
  },

  circleTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  circleIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 113, 59, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 113, 59, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },

  circleIconText: {
    color: ORANGE,
    fontSize: 28,
    fontWeight: '500',
  },

  circleCopy: {
    flex: 1,
  },

  circleTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginBottom: 8,
  },

  circleDescription: {
    color: MUTED,
    fontSize: 12,
    lineHeight: 19,
  },

  cardDivider: {
    height: 1,
    backgroundColor: BORDER,
    marginVertical: 18,
  },

  circleBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  circleBottomText: {
    color: MUTED,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },

  circleBottomValue: {
    color: ORANGE,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
  },

  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },

  statCard: {
    flex: 1,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 8,
    alignItems: 'center',
  },

  statIcon: {
    color: ORANGE,
    fontSize: 19,
    marginBottom: 10,
  },

  statValue: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '900',
  },

  statLabel: {
    color: MUTED,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 6,
  },

  activityCard: {
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 22,
    padding: 18,
  },

  activityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },

  activityIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 113, 59, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  activityIconText: {
    color: ORANGE,
    fontSize: 20,
  },

  activityHeading: {
    flex: 1,
  },

  activityTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.5,
  },

  activitySubtitle: {
    color: MUTED,
    fontSize: 11,
    marginTop: 5,
  },

  activityDescription: {
    color: MUTED,
    fontSize: 12,
    lineHeight: 20,
  },

  activityFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: BORDER,
  },

  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: ORANGE,
    marginRight: 8,
  },

  activityFooterText: {
    color: MUTED,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },

  footer: {
    color: '#596477',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 18,
  },
});
