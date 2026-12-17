
import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { colors, radii } from '../../theme';
import { apiRequest } from '../../lib/api';import {
  evaluateWorkoutPRs,
  calculateE1RM,
  type ExistingPRBests,
  type CompletedSet,
} from '../../services/prEngine';
import { useWorkoutStore } from '../../store/workoutStore';

import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/RootNavigator';
import CompeteScreen from '../compete/CompeteScreen';
import SearchFriendsScreen from '../friends/SearchFriendsScreen';
import ProfileScreen from '../profile/ProfileScreen';


type DashboardTab = 'TRAIN' | 'COMPETE' | 'FRIENDS' | 'PROFILE';

const getDateKey = (timestamp: number) => {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getWeekStart = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  const day = date.getDay();
  date.setDate(date.getDate() - (day === 0 ? 6 : day - 1));
  return date.getTime();
};


const calculateStreak = (
  workouts: { completedAt: number }[],
  weeklyGoal: number
) => {
  const workoutDaysByWeek = new Map<string, Set<string>>();

  workouts.forEach((workout) => {
    const date = new Date(workout.completedAt);

    // Monday-start week
    const weekStart = new Date(date);
    weekStart.setHours(0, 0, 0, 0);
    weekStart.setDate(
      weekStart.getDate() - (weekStart.getDay() === 0 ? 6 : weekStart.getDay() - 1)
    );

    const weekKey = getDateKey(weekStart.getTime());
    const dayKey = getDateKey(workout.completedAt);

    if (!workoutDaysByWeek.has(weekKey)) {
      workoutDaysByWeek.set(weekKey, new Set());
    }

    workoutDaysByWeek.get(weekKey)!.add(dayKey);
  });

  const currentWeekStart = new Date();
  currentWeekStart.setHours(0, 0, 0, 0);
  currentWeekStart.setDate(
    currentWeekStart.getDate() -
      (currentWeekStart.getDay() === 0 ? 6 : currentWeekStart.getDay() - 1)
  );

  let streak = 0;
  const cursor = new Date(currentWeekStart);

  // If this week's target is not yet complete, start with last week.
  const currentWeekKey = getDateKey(cursor.getTime());
  const currentWeekDays = workoutDaysByWeek.get(currentWeekKey)?.size ?? 0;

  if (currentWeekDays >= weeklyGoal) {
    streak += currentWeekDays;
  } else {
    cursor.setDate(cursor.getDate() - 7);
  }

  // Add actual workout days from each completed target week.
  while (true) {
    const weekKey = getDateKey(cursor.getTime());
    const daysTrained = workoutDaysByWeek.get(weekKey)?.size ?? 0;

    if (daysTrained < weeklyGoal) {
      break;
    }

    streak += daysTrained;
    cursor.setDate(cursor.getDate() - 7);
  }

  return streak;
};


const formatDate = (timestamp: number) =>
  new Date(timestamp).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  });

const formatDuration = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  }

  return `${minutes} min`;
};


type DashboardWorkoutSet = {
  isCompleted: boolean;
  weight: string;
  reps: string;
};

type DashboardWorkoutExercise = {
  name: string;
  isBodyweight: boolean;
  sets: DashboardWorkoutSet[];
};

type DashboardWorkout = {
  id: string;
  workoutType: string;
  completedAt: number;
  durationSeconds: number;
  exercises: DashboardWorkoutExercise[];
};

const asNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const normalizeCloudWorkout = (row: any): DashboardWorkout | null => {
  if (!row || typeof row !== 'object') return null;

  const rawExercises = Array.isArray(row.exercises) ? row.exercises : [];
  const exercises: DashboardWorkoutExercise[] = rawExercises.map((entry: any) => {
    const exerciseInfo = entry.exercise ?? entry.exerciseRecord ?? entry;
    const rawSets = Array.isArray(entry.sets) ? entry.sets : [];

    return {
      name: String(exerciseInfo.name ?? entry.name ?? 'Exercise'),
      isBodyweight: Boolean(
        exerciseInfo.isBodyweight ??
        exerciseInfo.is_bodyweight ??
        entry.isBodyweight ??
        entry.is_bodyweight
      ),
      sets: rawSets.map((set: any) => ({
        isCompleted: Boolean(set.isCompleted ?? set.is_completed),
        weight: String(set.weight ?? '0'),
        reps: String(set.reps ?? '0'),
      })),
    };
  });

  const completedValue =
    row.completedAt ??
    row.completed_at ??
    row.finishedAt ??
    row.finished_at ??
    row.createdAt ??
    row.created_at;

  const completedAt = typeof completedValue === 'number'
    ? completedValue
    : completedValue
      ? new Date(completedValue).getTime()
      : Date.now();

  return {
    id: String(row.clientId ?? row.client_id ?? row.id ?? `${completedAt}`),
    workoutType: String(row.workoutType ?? row.workout_type ?? row.type ?? 'WORKOUT'),
    completedAt: Number.isFinite(completedAt) ? completedAt : Date.now(),
    durationSeconds: asNumber(
      row.durationSeconds ?? row.duration_seconds ?? row.duration
    ),
    exercises,
  };
};

type Props = NativeStackScreenProps<RootStackParamList, 'MainTabs'>;

export default function MainTabsScreen({ navigation }: Props) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('TRAIN');

  const completedWorkouts = useWorkoutStore(
    (state) => state.completedWorkouts
  );

  // Cloud history is the primary dashboard source when the request succeeds.
  // Local completed workouts remain available if the user is offline.
  const [cloudWorkouts, setCloudWorkouts] = useState<DashboardWorkout[] | null>(null);
  const [weeklyWorkoutGoal, setWeeklyWorkoutGoal] = useState(4);
  const [monthlyPRCount, setMonthlyPRCount] = useState(0);
  useEffect(() => {
    let isMounted = true;

    const loadCloudHistory = async () => {
      try {
        const response = await apiRequest('/api/workouts/history');
        const rows = Array.isArray(response)
          ? response
          : Array.isArray(response?.workouts)
            ? response.workouts
            : Array.isArray(response?.history)
              ? response.history
              : null;

        if (!rows) {
          throw new Error('Workout history response was not a list.');
        }

        const normalized = rows
         .map(normalizeCloudWorkout)
        .filter(
                 (workout: DashboardWorkout | null): workout is DashboardWorkout =>
                  workout !== null
                );
        if (isMounted) setCloudWorkouts(normalized);
      } catch (error) {
        console.warn('Could not load cloud workout history; showing local history.', error);
        if (isMounted) setCloudWorkouts(null);
      }
    };

    loadCloudHistory();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const loadMonthlyPRs = async () => {
      try {
        const response = (await apiRequest(
          '/api/personal-records'
        )) as {
          records: {
            achieved_at: string;
          }[];
        };

        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();

        const count = (response.records || []).filter((record) => {
          const achievedDate = new Date(record.achieved_at);

          return (
            achievedDate.getMonth() === currentMonth &&
            achievedDate.getFullYear() === currentYear
          );
        }).length;

        setMonthlyPRCount(count);
      } catch (error) {
        console.warn('Could not load monthly PRs:', error);
      }
    };

    loadMonthlyPRs();
  }, []);

 useEffect(() => {
  let isMounted = true;

  const loadUserProfile = async () => {
    try {
      const response = await apiRequest('/api/auth/me');
      const days = Number(response?.user?.weekly_workout_days);

      if (isMounted && Number.isFinite(days) && days >= 2 && days <= 6) {
        setWeeklyWorkoutGoal(days);
      }
    } catch (error) {
      console.warn('Could not load weekly workout goal:', error);
    }
  };

  loadUserProfile();

  return () => {
    isMounted = false;
  };
}, []);
  const dashboardWorkouts = useMemo(() => {
    if (cloudWorkouts === null) return completedWorkouts;

    // Keep legacy/local sessions too, while avoiding the same synced session twice.
    const cloudKeys = new Set(
      cloudWorkouts.flatMap((workout) => [workout.id, (workout as any).clientId].filter(Boolean))
    );
   const localOnly = completedWorkouts.filter(
      (workout: any) => !cloudKeys.has(workout.id) && !cloudKeys.has(workout.clientId)
    );

    return [...cloudWorkouts, ...localOnly].sort(
      (a, b) => b.completedAt - a.completedAt
    );
  }, [cloudWorkouts, completedWorkouts]);
  const isWorkoutActive = useWorkoutStore((state) => state.isActive);
  const workoutType = useWorkoutStore((state) => state.workoutType);
  const startWorkout = useWorkoutStore((state) => state.startWorkout);

  const stats = useMemo(() => {
    const weekStart = getWeekStart();

   const workoutsThisWeek = dashboardWorkouts.filter(
  (workout) => workout.completedAt >= weekStart
).length;

const workoutDaysThisWeek = new Set(
  dashboardWorkouts
    .filter((workout) => workout.completedAt >= weekStart)
    .map((workout) => getDateKey(workout.completedAt))
).size;

    const totalVolume = dashboardWorkouts.reduce(
      (total,workout) =>
        total +
        workout.exercises.reduce(
          (exerciseTotal,exercise) =>
            exerciseTotal +
            exercise.sets.reduce((setTotal, workoutSet) => {
              if (!workoutSet.isCompleted) return setTotal;

              const weight = exercise.isBodyweight
                ? 0
                : Number.parseFloat(workoutSet.weight) || 0;
              const reps = Number.parseInt(workoutSet.reps, 10) || 0;

              return setTotal + weight * reps;
            }, 0),
          0
        ),
      0
    );

const lastWorkout = dashboardWorkouts.reduce(
  (latest, workout) =>
    new Date(workout.completedAt).getTime() >
    new Date(latest.completedAt).getTime()
      ? workout
      : latest,
  dashboardWorkouts[0] ?? null
);

    return {
      totalWorkouts: dashboardWorkouts.length,
      workoutsThisWeek,
      workoutDaysThisWeek,
      streak: calculateStreak(dashboardWorkouts, weeklyWorkoutGoal),
      totalVolume,
      lastWorkout: lastWorkout?.completedAt ?? null,
    };
 }, [dashboardWorkouts, weeklyWorkoutGoal]);

  const recentWorkouts = dashboardWorkouts.slice(0, 4);
  const weeklyProgressPercent = Math.min(
  100,
  (stats.workoutDaysThisWeek / weeklyWorkoutGoal) * 100
);

const handleStartWorkout = () => {
  navigation.navigate('Workout');
};

 return (
  <SafeAreaView style={styles.container}>

    {activeTab === 'FRIENDS' ? (
      <View style={{ flex: 1 }}>
        <SearchFriendsScreen />
      </View>
    ) : (
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        {activeTab === 'TRAIN' && (
          <>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>
              ANODOS / YOUR TRAINING SPACE
            </Text>
            <Text style={styles.logo}>ANODOS</Text>
          </View>

          <TouchableOpacity
          
  style={styles.settingsButton}  
  onPress={() => navigation.navigate('Settings')}
  activeOpacity={0.8}
>
 <Text style={{ fontSize: 30, color: '#F26A3D' }}>
  ⚙
</Text>
</TouchableOpacity>

        </View>

        {/* WELCOME */}
        <View style={styles.welcome}>
          <Text style={styles.welcomeLabel}>WELCOME BACK</Text>
          <Text style={styles.title}>BUILD YOUR</Text>
          <Text style={styles.titleAccent}>DISCIPLINE.</Text>
          <Text style={styles.subtitle}>
            Every session counts. Every rep moves you forward.
          </Text>
        </View>
          </>
)}

        

        {activeTab === 'TRAIN' ? (
          <>
            {/* TRAINING OVERVIEW */}
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>YOUR TRAINING</Text>
              <Text style={styles.sectionCaption}>PERSONAL PROGRESS</Text>
            </View>
            <TouchableOpacity
  onPress={() => navigation.navigate('PersonalRecords')}
  style={{
    backgroundColor: '#171D29',
    borderWidth: 1,
    borderColor: '#354052',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  }}
>
  <Text
    style={{
      color: '#D8FF65',
      fontSize: 14,
      fontWeight: '800',
    }}
  >
    🏆 PERSONAL RECORDS
  </Text>

  <Text
    style={{
      color: '#8B95A7',
      fontSize: 12,
      marginTop: 6,
    }}
  >
    View your strongest lifts and achievements →
  </Text>
</TouchableOpacity>
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>PRs THIS MONTH</Text>
<Text style={styles.statValue}>
  {monthlyPRCount}
</Text>
<Text style={styles.statHint}>PERSONAL RECORDS</Text>
              </View>

              <View style={styles.statCard}>
                <Text style={styles.statLabel}>THIS WEEK</Text>
                <Text style={styles.statValue}>
                  {stats.workoutsThisWeek}
                </Text>
                <Text style={styles.statHint}>SESSIONS</Text>
              </View>

              <View style={styles.statCard}>
                <Text style={styles.statLabel}>STREAK</Text>
                <Text style={styles.statValue}>
                  {stats.streak}
                </Text>
                <Text style={styles.statHint}>CONSISTENCY STREAK</Text>
              </View>

              <View style={styles.statCard}>
               
<Text style={styles.statLabel}>LAST WORKOUT</Text>
<Text style={styles.statValueSmall}>
  {stats.lastWorkout
    ? new Date(stats.lastWorkout).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      })
    : '—'}
</Text>
<Text style={styles.statHint}>
  {stats.lastWorkout
    ? new Date(stats.lastWorkout).toLocaleDateString('en-IN', {
        weekday: 'long',
      })
    : 'NO WORKOUT YET'}
</Text>

              </View>
            </View>

            {/* START WORKOUT */}
            <View style={styles.startCard}>
              <Text style={styles.cardEyebrow}>READY TO PUT IN WORK?</Text>

              <Text style={styles.startTitle}>
                {isWorkoutActive
                  ? 'YOUR SESSION IS ACTIVE.'
                  : 'YOUR NEXT SESSION STARTS HERE.'}
              </Text>

              <Text style={styles.description}>
                {isWorkoutActive
                  ? `${workoutType} session started. Continue to your workout tracking screen when it is available.`
                  : 'Start a training session and begin recording your exercises, sets and reps.'}
              </Text>

              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  isWorkoutActive && styles.disabledButton,
                ]}
                onPress={handleStartWorkout}
                disabled={false}
                activeOpacity={0.85}
              ><Text style={styles.primaryButtonText}>
                {isWorkoutActive ? 'CONTINUE WORKOUT' : 'START WORKOUT'}
              </Text>
              </TouchableOpacity>
            </View>
{/* WEEKLY WORKOUT GOAL */}
<View style={styles.weeklyGoalCard}>
  <View style={styles.weeklyGoalHeader}>
    <Text style={styles.weeklyGoalLabel}>WEEKLY GOAL</Text>

    <Text style={styles.weeklyGoalValue}>
      {stats.workoutDaysThisWeek} / {weeklyWorkoutGoal} DAYS
    </Text>
  </View>

  <View style={styles.weeklyGoalTrack}>
    <View
      style={[
        styles.weeklyGoalFill,
        { width: `${weeklyProgressPercent}%` },
      ]}
    />
  </View>

  <Text style={styles.weeklyGoalFooter}>
    {stats.workoutDaysThisWeek >= weeklyWorkoutGoal
      ? 'WEEKLY TARGET COMPLETE. KEEP IT GOING.'
      : `${weeklyWorkoutGoal - stats.workoutDaysThisWeek} MORE DAYS TO HIT YOUR TARGET`}
  </Text>
</View>
            {/* RECENT WORKOUTS */}
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>RECENT SESSIONS</Text>
              <Text style={styles.sectionCaption}>
                {dashboardWorkouts.length} COMPLETED
              </Text>
            </View>

            {recentWorkouts.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.cardEyebrow}>
                  YOUR JOURNEY STARTS HERE
                </Text>
                <Text style={styles.emptyTitle}>No workouts yet.</Text>
                <Text style={styles.description}>
                  Your completed sessions will appear here once you
                  start recording your training history.
                </Text>
              </View>
            ) : (
              recentWorkouts.map((workout) => {
                const completedSets = workout.exercises.reduce(
                  (total, exercise) =>
                    total +
                    exercise.sets.filter(
                      (workoutSet) => workoutSet.isCompleted
                    ).length,
                  0
                );

                return (
                 <TouchableOpacity
  key={workout.id}
  style={styles.historyCard}
  activeOpacity={0.85}
  onPress={() =>
    navigation.navigate('WorkoutDetails', { workout })
  }
>
                    <View style={styles.historyTop}>
                      <Text style={styles.historyType}>
                        {workout.workoutType} DAY
                      </Text>
                      <Text style={styles.historyDate}>
                        {formatDate(workout.completedAt)}
                      </Text>
                    </View>

                    <Text style={styles.historyExercises}>
                      {workout.exercises.length} exercises
                    </Text>

                    <View style={styles.historyBottom}>
                      <Text style={styles.historyMeta}>
                        {completedSets} completed sets
                      </Text>
                      <Text style={styles.historyMeta}>
                        {formatDuration(workout.durationSeconds)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
            {/* VIEW ALL HISTORY */}
  <TouchableOpacity
   onPress={() => navigation.navigate('WorkoutHistory')}
   activeOpacity={0.85}
   style={{
    borderWidth: 1,
    borderColor: colors.ember,
    borderRadius: radii.button,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 25,
  }}
>
  <Text
    style={{
      color: colors.ember,
      fontSize: 11,
      fontWeight: '900',
      letterSpacing: 1,
    }}
  >
    VIEW ALL HISTORY →
  </Text>
</TouchableOpacity>
          </>
           
     ) : activeTab === 'COMPETE' ? (
  <CompeteScreen />
) : (
  <ProfileScreen />
)}

        {/* FOOTER */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            BUILT BY DISCIPLINE. PROVEN BY CONSISTENCY.
          </Text>
          <Text style={styles.version}>
            ANODOS • YOUR TRAINING, YOUR RECORD.
          </Text>
        </View>
      </ScrollView>
    )}
{/* FIXED BOTTOM NAVIGATION */}
<View style={styles.bottomNav}>
  {(['TRAIN', 'COMPETE', 'FRIENDS', 'PROFILE'] as DashboardTab[]).map((tab) => (
    <TouchableOpacity
      key={tab}
      style={[
        styles.bottomNavItem,
        activeTab === tab && styles.bottomNavActive,
      ]}
      onPress={() => setActiveTab(tab)}
      activeOpacity={0.8}
    >
      <Text
        style={[
          styles.bottomNavText,
          activeTab === tab && styles.bottomNavActiveText,
          
        ]}
        numberOfLines={1}
      >
       {tab === 'TRAIN'
  ? '▤'
  : tab === 'COMPETE'
  ? '⚔'
  : tab === 'FRIENDS'
  ? '👥'
  : '👤'}
      </Text>

      <Text
  style={[
    styles.bottomNavLabel,
    activeTab === tab && styles.bottomNavActiveText,
  ]}
  numberOfLines={1}
  adjustsFontSizeToFit
  minimumFontScale={0.75}
>
  {tab}
</Text>
    </TouchableOpacity>
  ))}
</View>

</SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  content: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  logo: {
    color: colors.textPrimary,
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 5,
  },
 avatar: {
  width: 52,
  height: 52,
  borderRadius: 26,
  backgroundColor: '#087FE5',
  borderWidth: 3,
  borderColor: '#075A9E',
  alignItems: 'center',
  justifyContent: 'center',
  elevation: 8,
},
  avatarText: {
    color: colors.ember,
    fontSize: 16,
    fontWeight: '900',
  },
  welcome: {
    marginTop: 42,
    marginBottom: 28,
  },
  welcomeLabel: {
    color: colors.ember,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 12,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 1,
  },
  titleAccent: {
    color: colors.ember,
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 1,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 12,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 5,
    marginBottom: 30,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: radii.button,
  },
  activeTab: {
    backgroundColor: colors.ember,
  },
  tabText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  activeTabText: {
    color: colors.textPrimary,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    marginTop: 8,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
  sectionCaption: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 25,
  },
  statCard: {
    width: '48%',
    minHeight: 112,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: 16,
    justifyContent: 'center',
  },
  statLabel: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  statValue: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: '900',
    marginTop: 8,
  },
  statValueSmall: {
    color: colors.textPrimary,
    fontSize: 23,
    fontWeight: '900',
    marginTop: 12,
  },
  statHint: {
    color: colors.ember,
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 5,
  },
  startCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: 20,
    marginBottom: 28,
  },
  cardEyebrow: {
    color: colors.ember,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  startTitle: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '900',
    marginTop: 18,
    lineHeight: 27,
  },
  description: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 21,
    marginTop: 10,
  },
  primaryButton: {
    backgroundColor: colors.ember,
    borderRadius: radii.button,
    alignItems: 'center',
    paddingVertical: 16,
    marginTop: 22,
  },
  disabledButton: {
    opacity: 0.55,
  },
  primaryButtonText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: 22,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 23,
    fontWeight: '900',
    marginTop: 22,
  },
  weeklyGoalCard: {
  backgroundColor: colors.surface,
  borderColor: colors.border,
  borderWidth: 1,
  borderRadius: radii.card,
  padding: 17,
  marginBottom: 24,
},

weeklyGoalHeader: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
},

weeklyGoalLabel: {
  color: colors.textMuted,
  fontSize: 10,
  fontWeight: '900',
  letterSpacing: 1.2,
},

weeklyGoalValue: {
  color: colors.ember,
  fontSize: 13,
  fontWeight: '900',
},

weeklyGoalTrack: {
  height: 8,
  backgroundColor: colors.border,
  borderRadius: 4,
  overflow: 'hidden',
  marginTop: 16,
},

weeklyGoalFill: {
  height: '100%',
  backgroundColor: colors.ember,
  borderRadius: 4,
},

weeklyGoalFooter: {
  color: colors.textMuted,
  fontSize: 9,
  fontWeight: '800',
  letterSpacing: 0.7,
  marginTop: 12,
},
  historyCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: 17,
    marginBottom: 10,
  },
  historyTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyType: {
    color: colors.ember,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  historyDate: {
    color: colors.textMuted,
    fontSize: 11,
  },
  historyExercises: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 13,
  },
  historyBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  historyMeta: {
    color: colors.textMuted,
    fontSize: 10,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 22,
  },
  emptyHint: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  footer: {
    alignItems: 'center',
    marginTop: 38,
    gap: 9,
  },
  footerText: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    textAlign: 'center',
  },
  version: {
    color: colors.textMuted,
    fontSize: 8,
    letterSpacing: 1,
  },
 
bottomNav: {
  flexDirection: 'row',
  alignItems: 'center',
  marginHorizontal: 16,
  marginBottom: 10,
  paddingHorizontal: 8,
  paddingVertical: 7,

  backgroundColor: 'rgba(20, 25, 38, 0.82)',
  borderWidth: 1,
  borderColor: 'rgba(255, 255, 255, 0.10)',
  borderRadius: 28,

  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.25,
  shadowRadius: 16,
  elevation: 12,
},

bottomNavItem: {
  flexGrow: 1,
  flexShrink: 1,
  flexBasis: 0,
  minWidth: 0,
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: 7,
  paddingHorizontal: 0,
  borderRadius: 22,
},

bottomNavActive: {
  backgroundColor: 'rgba(255, 107, 53, 0.16)',
  borderWidth: 1,
  borderColor: 'rgba(255, 107, 53, 0.30)',
},

bottomNavText: {
  color: '#8B95A5',
  fontSize: 19,
  fontWeight: '600',
  textAlign: 'center',
},

bottomNavLabel: {
  color: '#8B95A5',
  fontSize: 9,
  fontWeight: '700',
  letterSpacing: 0.2,
  marginTop: 4,
  textAlign: 'center',
  includeFontPadding: false,
},

bottomNavActiveText: {
  color: '#FF7A45',
},
settingsButton: {
  width: 64,
  height: 64,
  borderRadius: 32,
  backgroundColor: '#171923',
  borderWidth: 2,
  borderColor: '#F26A3D',
  alignItems: 'center',
  justifyContent: 'center',
},
});
