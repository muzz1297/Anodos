import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { timeAgo, type Activity } from '../lib/activity';
import { plural } from '../lib/compete';
import { formatWeight } from '../lib/units';
import { useWorkoutStore } from '../store/workoutStore';
import { colors } from '../theme';

export default function ActivityItem({ activity }: { activity: Activity }) {
  const unit = useWorkoutStore((state) => state.unitPreference);
  const { user, records } = activity;
  const name = user.name || user.username;
  const minutes = Math.max(1, Math.round(activity.duration_seconds / 60));

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
        </View>

        <View style={styles.who}>
          <Text style={styles.name} numberOfLines={1}>
            {activity.is_me ? 'You' : name}
          </Text>
          <Text style={styles.muted}>{timeAgo(activity.completed_at)}</Text>
        </View>
      </View>

      <Text style={styles.workout} numberOfLines={2}>
        {activity.workout_type}
      </Text>
      <Text style={styles.muted}>
        {[
          plural(activity.exercise_count, 'exercise'),
          plural(activity.set_count, 'set'),
          `${minutes} min`,
        ].join(' · ')}
      </Text>

      {records.map((record) => (
        <Text key={record.name} style={styles.record}>
          🏆 {record.name}:{' '}
          {record.is_bodyweight && record.weight === 0
            ? plural(record.reps, 'rep')
            : `${formatWeight(record.weight, unit)} ${unit} × ${record.reps}`}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    marginBottom: 11,
  },
  top: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: 'rgba(255,113,59,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: { color: colors.ember, fontSize: 17, fontWeight: '900' },
  who: { flex: 1 },
  name: { color: colors.textPrimary, fontSize: 13, fontWeight: '900' },
  muted: { color: colors.textMuted, fontSize: 11, marginTop: 4 },
  workout: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  record: {
    color: '#45D483',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 10,
  },
});
