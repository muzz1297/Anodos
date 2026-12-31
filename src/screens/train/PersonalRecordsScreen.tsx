import { useWorkoutStore } from '../../store/workoutStore';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { apiRequest } from '../../lib/api';
import { describeLift } from '../../lib/lifts';
import { formatWeight } from '../../lib/units';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { videoOfRecord } from '../../services/liftVideos';
import { useVideoStore, type LiftVideo } from '../../store/videoStore';

type Props = NativeStackScreenProps<RootStackParamList, 'PersonalRecords'>;

type PersonalRecord = {
  id: string;
  exercise_id: string;
  weight: number;
  reps: number;
  achieved_at: string;
  exercise: {
    name: string;
    muscle_group: string;
    is_bodyweight: boolean;
  };
};

type PersonalRecordsResponse = {
  count: number;
  records: PersonalRecord[];
};

export default function PersonalRecordsScreen({ navigation }: Props) {
const currentUnit = useWorkoutStore(
  (state) => state.unitPreference
);
  const accountId = useWorkoutStore((state) => state.accountId);
  const allVideos = useVideoStore((state) => state.videos);
  const [records, setRecords] = useState<PersonalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

const loadRecords = useCallback(async () => {
  try {
    setLoading(true);
    setError('');

    const [response, profileResponse] = await Promise.all([
      apiRequest('/api/personal-records') as Promise<PersonalRecordsResponse>,
      apiRequest('/api/auth/me'),
    ]);

    const accountUnit = profileResponse?.user?.unit_preference;

    if (accountUnit === 'kg' || accountUnit === 'lb') {
      useWorkoutStore.getState().setUnitPreference(accountUnit);
    }

   setRecords(
  Array.isArray(response?.records)
    ? response.records
    : []
);
  } catch (err) {
    setRecords([]);
    setError(
      err instanceof Error
        ? err.message
        : 'Unable to load personal records.'
    );
  } finally {
    setLoading(false);
  }
}, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const videos = allVideos.filter((video) => video.accountId === accountId);
  const recordVideos = new Map(
    records.map((record) => [record.id, videoOfRecord(videos, record)])
  );
  const inRecords = new Set(recordVideos.values());
  const otherVideos = videos.filter((video) => !inRecords.has(video));
  const megabytes = Math.ceil(
    videos.reduce((total, video) => total + video.bytes, 0) / 1e6
  );
  const watch = (videoId: string) =>
    navigation.navigate('LiftVideo', { videoId });

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
      return 'Date unavailable';
    }

    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backText}>‹  Back</Text>
        </TouchableOpacity>

        <View style={styles.heading}>
          <Text style={styles.title}>PERSONAL RECORDS</Text>
          <Text style={styles.subtitle}>
            Your strongest performances
          </Text>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>TOTAL RECORDS</Text>
          <Text style={styles.summaryValue}>{records.length}</Text>
          <Text style={styles.summaryHint}>
            Keep pushing your limits.
          </Text>
        </View>

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={styles.stateText}>
              Loading your records...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <Text style={styles.errorText}>{error}</Text>

            <TouchableOpacity
              style={styles.retryButton}
              onPress={loadRecords}
            >
              <Text style={styles.retryText}>TRY AGAIN</Text>
            </TouchableOpacity>
          </View>
        ) : records.length === 0 ? (
          <View style={styles.centerState}>
            <Text style={styles.emptyTitle}>
              No records yet
            </Text>
            <Text style={styles.stateText}>
              Complete a workout and beat your best to create
              your first personal record.
            </Text>
          </View>
        ) : (
          <View style={styles.recordsList}>
            {records.map((record) => (
              <View key={record.id} style={styles.recordCard}>
                <View style={styles.recordTop}>
                  <View style={styles.exerciseInfo}>
                    <Text style={styles.exerciseName}>
                      {record.exercise?.name || 'Exercise'}
                    </Text>

                    <Text style={styles.muscleGroup}>
                      {record.exercise?.muscle_group || ''}
                    </Text>
                  </View>

                  <Text style={styles.prBadge}>PR</Text>
                </View>

                <View style={styles.performanceRow}>
  <View style={styles.weightContainer}>
    <Text style={styles.weightValue} numberOfLines={1}>
      {record.exercise?.is_bodyweight
        ? 'BW'
        : formatWeight(record.weight, currentUnit)}
    </Text>
    <Text style={styles.performanceLabel}>
      {record.exercise?.is_bodyweight
        ? 'BODYWEIGHT'
        : currentUnit.toUpperCase()}
    </Text>
  </View>

  <View style={styles.repsContainer}>
    <Text style={styles.repsValue} numberOfLines={1}>
      {record.reps}
    </Text>
    <Text style={styles.performanceLabel} numberOfLines={1}>
      REPS
    </Text>
  </View>
</View>

                <Text style={styles.recordDate}>
                  Achieved {formatDate(record.achieved_at)}
                </Text>

                <WatchButton
                  video={recordVideos.get(record.id)}
                  onWatch={watch}
                />
              </View>
            ))}
          </View>
        )}

        {!loading && otherVideos.length > 0 && (
          <View style={styles.otherVideos}>
            <Text style={styles.summaryLabel}>OTHER SETS YOU FILMED</Text>
            {otherVideos.map((video) => (
              <TouchableOpacity
                key={video.id}
                style={styles.videoRow}
                onPress={() => watch(video.id)}
              >
                <View style={styles.exerciseInfo}>
                  <Text style={styles.exerciseName}>{video.exerciseName}</Text>
                  <Text style={styles.muscleGroup}>
                    {describeLift(video, currentUnit)}
                  </Text>
                </View>
                <Text style={styles.playIcon}>▶</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {!loading && videos.length > 0 && (
          <Text style={styles.videoHint}>
            Your videos use {megabytes} MB and are only on this phone. They are
            gone if you remove the app or change phones.
          </Text>
        )}

        {!loading && !error && records.length > 0 && (
          <TouchableOpacity
            style={styles.refreshButton}
            onPress={loadRecords}
          >
            <Text style={styles.refreshText}>
              REFRESH RECORDS
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const WatchButton = (props: {
  video: LiftVideo | undefined;
  onWatch: (videoId: string) => void;
}) => {
  const { video, onWatch } = props;

  if (!video) return null;

  return (
    <TouchableOpacity
      style={styles.watchButton}
      onPress={() => onWatch(video.id)}
    >
      <Text style={styles.watchText}>▶  WATCH YOUR RECORD</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0E14',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  backButton: {
    marginBottom: 24,
    alignSelf: 'flex-start',
  },
  backText: {
    color: '#A7B0C0',
    fontSize: 16,
  },
  heading: {
    marginBottom: 24,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 1,
  },
  subtitle: {
    color: '#8B95A7',
    fontSize: 14,
    marginTop: 8,
  },
  summaryCard: {
    backgroundColor: '#171D29',
    borderRadius: 18,
    padding: 20,
    marginBottom: 24,
  },
  summaryLabel: {
    color: '#8B95A7',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  summaryValue: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: '800',
    marginTop: 8,
  },
  summaryHint: {
    color: '#8B95A7',
    fontSize: 13,
    marginTop: 4,
  },
  recordsList: {
    gap: 14,
  },
  recordCard: {
    backgroundColor: '#171D29',
    borderRadius: 18,
    padding: 18,
  },
  recordTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  exerciseInfo: {
    flex: 1,
    paddingRight: 12,
  },
  exerciseName: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  muscleGroup: {
    color: '#8B95A7',
    fontSize: 12,
    marginTop: 5,
  },
  prBadge: {
    color: '#0B0E14',
    backgroundColor: '#D8FF65',
    fontSize: 11,
    fontWeight: '900',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },

  performanceLabel: {
    color: '#8B95A7',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 3,
  },
  recordDate: {
    color: '#8B95A7',
    fontSize: 12,
    borderTopWidth: 1,
    borderTopColor: '#293140',
    paddingTop: 14,
  },
  watchButton: {
    borderWidth: 1,
    borderColor: '#D8FF65',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 16,
  },
  watchText: {
    color: '#D8FF65',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  otherVideos: {
    marginTop: 28,
    gap: 10,
  },
  videoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#171D29',
    borderRadius: 14,
    padding: 16,
  },
  playIcon: {
    color: '#D8FF65',
    fontSize: 18,
  },
  videoHint: {
    color: '#8B95A7',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 16,
  },
  centerState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  stateText: {
    color: '#8B95A7',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 21,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  errorText: {
    color: '#FF7777',
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#D8FF65',
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: 18,
  },
  retryText: {
    color: '#0B0E14',
    fontWeight: '800',
    fontSize: 12,
  },
  refreshButton: {
    borderWidth: 1,
    borderColor: '#354052',
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
    marginTop: 24,
  },
  refreshText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  performanceRow: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  width: '100%',
  marginTop: 22,
  marginBottom: 18,
},

weightContainer: {
  flex: 1,
  minWidth: 0,
},

weightValue: {
  color: '#FFFFFF',
  fontSize: 34,
  fontWeight: '800',
},

repsContainer: {
  width: 80,
  flexShrink: 0,
  alignItems: 'flex-end',
  marginLeft: 12,
},

repsValue: {
  color: '#FFFFFF',
  fontSize: 28,
  fontWeight: '700',
  textAlign: 'right',
},
});
