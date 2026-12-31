
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { colors, radii } from '../../theme';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import {
  deleteVideo,
  describeVideos,
  videosIn,
} from '../../services/liftVideos';
import { useVideoStore } from '../../store/videoStore';
import { useWorkoutStore, type ActiveExercise } from '../../store/workoutStore';
import { apiRequest } from '../../lib/api';
import { cleanRepsInput, cleanWeightInput } from '../../lib/units';

type Props = NativeStackScreenProps<RootStackParamList, 'Workout'>;

type ExerciseOption = {
  id: string;
  name: string;
  muscleGroup: string;
  isBodyweight: boolean;
  supportsCamera: boolean;
};



const FILTERS = ['All', 'Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core'];

function formatTime(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

export default function WorkoutScreen({ navigation }: Props) {
  const {
    isActive,
    workoutType,
    exercises,
    startedAt,
    unitPreference,
    startWorkout,
    toggleUnit,
    addExercise,
    removeExercise,
    addSet,
    updateSet,
    finishWorkout,
    discardWorkout,
  } = useWorkoutStore();
  const videos = useVideoStore((state) => state.videos);

  const [search, setSearch] = useState('');
  const [sessionName, setSessionName] = useState('');
  const [showStartModal, setShowStartModal] = useState(!isActive);
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [exerciseLibrary, setExerciseLibrary] = useState<ExerciseOption[]>([]);
  const [loadingExercises, setLoadingExercises] = useState(true); 
  const [exerciseError, setExerciseError] = useState('');

const loadExercises = async () => {
  try {
    setLoadingExercises(true);
    setExerciseError('');

    const response = await apiRequest('/api/exercises');

    const mappedExercises: ExerciseOption[] = response.exercises.map(
      (item: any) => ({
        id: item.exercise_id,
        name: item.name,
        muscleGroup: item.muscle_group,
        isBodyweight: item.is_bodyweight,
        supportsCamera: item.supports_camera,
      })
    );

    setExerciseLibrary(mappedExercises);
  } catch (error) {
    console.error('Exercise library error:', error);
    setExerciseError('Unable to load exercises. Check your connection.');
  } finally {
    setLoadingExercises(false);
  }
};

useEffect(() => {
  loadExercises();
}, []);



  useEffect(() => {
    if (!startedAt) {
      setElapsedSeconds(0);
      return;
    }

    const updateTimer = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);

    return () => clearInterval(timer);
  }, [startedAt]);

  const addedExerciseIds = useMemo(
    () => new Set(exercises.map((exercise) => exercise.exerciseId)),
    [exercises]
  );

  const filteredExercises = useMemo(() => {
    const query = search.trim().toLowerCase();

    return exerciseLibrary.filter((exercise) => {
      const matchesSearch =
        !query ||
        exercise.name.toLowerCase().includes(query) ||
        exercise.muscleGroup.toLowerCase().includes(query);

      const matchesFilter =
        selectedFilter === 'All' || exercise.muscleGroup === selectedFilter;

      return matchesSearch && matchesFilter;
    });
  }, [search, selectedFilter, exerciseLibrary]);

  const completedSets = exercises.reduce(
    (total, exercise) =>
      total + exercise.sets.filter((workoutSet) => workoutSet.isCompleted).length,
    0
  );

  const totalSets = exercises.reduce(
    (total, exercise) => total + exercise.sets.length,
    0
  );
  const handleStartWorkout = () => {
  const name = sessionName.trim();

  if (!name) {
    Alert.alert('Enter workout name', 'Please give your workout a name.');
    return;
  }

  startWorkout(name);
  setShowStartModal(false);
  };
  const handleAddExercise = (exercise: ExerciseOption) => {
    if (addedExerciseIds.has(exercise.id)) {
      return;
    }

    addExercise({
      id: exercise.id,
      name: exercise.name,
      muscleGroup: exercise.muscleGroup,
      isBodyweight: exercise.isBodyweight,
      supportsCamera: exercise.supportsCamera,
    });
  };

  const handleRemoveExercise = (exercise: ActiveExercise) => {
    const videoIds = videosIn([exercise]);

    if (videoIds.length === 0) {
      removeExercise(exercise.exerciseId);
      return;
    }

    Alert.alert(
      `Remove ${exercise.name}?`,
      'The videos you filmed of it are deleted too.',
      [
        { text: 'Keep it', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            removeExercise(exercise.exerciseId);
            videoIds.forEach(deleteVideo);
          },
        },
      ]
    );
  };

  const handleFinish = () => {
    if (exercises.length === 0) {
      Alert.alert(
        'No exercises added',
        'Add at least one exercise before finishing your workout.'
      );
      return;
    }

    const hasCompletedSet = exercises.some((exercise) =>
      exercise.sets.some(
        (workoutSet) =>
          workoutSet.isCompleted && Number(workoutSet.reps) > 0
      )
    );

    if (!hasCompletedSet) {
      Alert.alert(
        'Complete a set first',
        'Mark at least one set as completed and enter your reps.'
      );
      return;
    }

    Alert.alert(
      'Finish workout?',
      `You've completed ${completedSets} of ${totalSets} sets. Your workout will be saved to your history.`,
      [
        { text: 'Keep training', style: 'cancel' },
        {
          text: 'Finish workout',
          onPress: () => {
            // Saved on this device; the dashboard uploads it when it opens.
            describeVideos(exercises, unitPreference);
            finishWorkout();
            navigation.goBack();
          },
        },
      ]
    );
  };

  const handleDiscard = () => {
    Alert.alert(
      'Discard workout?',
      'Everything recorded in this session will be deleted, including its videos.',
      [
        { text: 'Keep training', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            videosIn(exercises).forEach(deleteVideo);
            discardWorkout();
            navigation.goBack();
          },
        },
      ]
    );
  };

  return (
  <>
    <Modal
      visible={showStartModal}
      transparent
      animationType="fade"
      onRequestClose={() => navigation.goBack()}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>NAME YOUR SESSION</Text>

          <TextInput
            value={sessionName}
            onChangeText={setSessionName}
            placeholder="e.g. Back & Biceps"
            placeholderTextColor={colors.textMuted}
            style={styles.modalInput}
            autoFocus
            maxLength={40}
          />

          <TouchableOpacity
            style={styles.modalStartButton}
            onPress={handleStartWorkout}
          >
            <Text style={styles.modalStartText}>START WORKOUT →</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.modalCancelButton}
          >
            <Text style={styles.modalCancelText}>CANCEL</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>

    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Text style={styles.backText}>‹ BACK</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={toggleUnit} style={styles.unitButton}>
            <Text style={styles.unitText}>{unitPreference.toUpperCase()}  ↔</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.eyebrow}>ANODOS / TRAINING SESSION</Text>
        <Text style={styles.title}>LET'S WORK.</Text>
        <Text style={styles.subtitle}>{workoutType} SESSION</Text>

        <View style={styles.timerCard}>
          <View>
            <Text style={styles.smallLabel}>SESSION DURATION</Text>
            <Text style={styles.timer}>{formatTime(elapsedSeconds)}</Text>
          </View>
          <View style={styles.liveIndicator}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>IN PROGRESS</Text>
          </View>
        </View>

        <View style={styles.progressRow}>
          <View>
            <Text style={styles.smallLabel}>SETS COMPLETED</Text>
            <Text style={styles.progressNumber}>
              {completedSets}
              <Text style={styles.progressTotal}> / {totalSets}</Text>
            </Text>
          </View>
          <View style={styles.progressRight}>
            <Text style={styles.smallLabel}>EXERCISES</Text>
            <Text style={styles.progressNumber}>{exercises.length}</Text>
          </View>
        </View>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>YOUR EXERCISES</Text>
          <Text style={styles.sectionCaption}>SESSION LOG</Text>
        </View>

        {exercises.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Start with an exercise.</Text>
            <Text style={styles.description}>
              Choose an exercise below. You can record weight, reps and every
              working set as you train.
            </Text>
          </View>
        ) : (
          exercises.map((exercise) => (
            <View key={exercise.exerciseId} style={styles.exerciseCard}>
              <View style={styles.exerciseHeader}>
                <View style={styles.exerciseHeading}>
                  <Text style={styles.exerciseName}>{exercise.name}</Text>
                  <Text style={styles.exerciseMuscle}>
                    {exercise.muscleGroup.toUpperCase()}
                    {exercise.supportsCamera ? '  •  CAMERA COUNTS REPS' : ''}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => handleRemoveExercise(exercise)}
                  style={styles.removeButton}
                >
                  <Text style={styles.removeText}>REMOVE</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.setHeader}>
                <Text style={[styles.setHeaderText, styles.setNumberColumn]}>SET</Text>
                <Text style={[styles.setHeaderText, styles.setInputColumn]}>
                  {exercise.isBodyweight ? 'REPS' : `WEIGHT (${unitPreference})`}
                </Text>
                {!exercise.isBodyweight && (
                  <Text style={[styles.setHeaderText, styles.setInputColumn]}>REPS</Text>
                )}
                {exercise.supportsCamera && (
                  <Text style={[styles.setHeaderText, styles.cameraColumn]}>COUNT</Text>
                )}
                <Text style={[styles.setHeaderText, styles.cameraColumn]}>VIDEO</Text>
                <Text style={[styles.setHeaderText, styles.doneColumn]}>DONE</Text>
              </View>

              {exercise.sets.map((workoutSet) => (
                <View key={workoutSet.id} style={styles.setRow}>
                  <Text style={[styles.setNumber, styles.setNumberColumn]}>
                    {workoutSet.setNumber}
                  </Text>

                  {!exercise.isBodyweight && (
                    <TextInput
                      value={workoutSet.weight}
                      onChangeText={(value) =>
                        updateSet(exercise.exerciseId, workoutSet.id, {
                          weight: cleanWeightInput(value),
                        })
                      }
                      placeholder="0"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="decimal-pad"
                      style={[styles.setInput, styles.setInputColumn]}
                    />
                  )}

                  <TextInput
                    value={workoutSet.reps}
                    onChangeText={(value) =>
                      updateSet(exercise.exerciseId, workoutSet.id, {
                        reps: cleanRepsInput(value),
                      })
                    }
                    placeholder="0"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                    style={[styles.setInput, styles.setInputColumn]}
                  />

                  {exercise.supportsCamera && (
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`Count set ${workoutSet.setNumber} with the camera`}
                      style={[styles.doneButton, styles.cameraColumn]}
                      onPress={() =>
                        navigation.navigate('RepCounter', {
                          exerciseId: exercise.exerciseId,
                          setId: workoutSet.id,
                        })
                      }
                    >
                      <Text style={styles.cameraButtonText}>CAMERA</Text>
                    </TouchableOpacity>
                  )}

                  <VideoButton
                    setNumber={workoutSet.setNumber}
                    filmed={videos.some(({ id }) => id === workoutSet.videoId)}
                    onFilm={() =>
                      navigation.navigate('FilmSet', {
                        exerciseId: exercise.exerciseId,
                        setId: workoutSet.id,
                      })
                    }
                    onWatch={() => {
                      // The weight may have changed since filming.
                      describeVideos(exercises, unitPreference);
                      navigation.navigate('LiftVideo', {
                        videoId: workoutSet.videoId!,
                      });
                    }}
                  />

                  <TouchableOpacity
                    style={[
                      styles.doneButton,
                      styles.doneColumn,
                      workoutSet.isCompleted && styles.doneButtonActive,
                    ]}
                    onPress={() =>
                      updateSet(exercise.exerciseId, workoutSet.id, {
                        isCompleted: !workoutSet.isCompleted,
                      })
                    }
                  >
                    <Text style={styles.doneButtonText}>
                      {workoutSet.isCompleted ? '✓' : '○'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ))}

              <TouchableOpacity
                style={styles.addSetButton}
                onPress={() => addSet(exercise.exerciseId)}
              >
                <Text style={styles.addSetText}>＋ ADD SET</Text>
              </TouchableOpacity>
            </View>
          ))
        )}

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>EXERCISE LIBRARY</Text>
          <Text style={styles.sectionCaption}>ADD TO SESSION</Text>
        </View>

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search exercises..."
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          autoCapitalize="none"
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterList}
        >
          {FILTERS.map((filter) => (
            <TouchableOpacity
              key={filter}
              onPress={() => setSelectedFilter(filter)}
              style={[
                styles.filterButton,
                selectedFilter === filter && styles.filterButtonActive,
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  selectedFilter === filter && styles.filterTextActive,
                ]}
              >
                {filter.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
<View style={styles.libraryList}>
  {loadingExercises ? (
    <Text style={styles.noResults}>Loading exercises...</Text>
  ) : exerciseError ? (
    <TouchableOpacity onPress={loadExercises}>
      <Text style={styles.noResults}>
        {exerciseError} Tap to retry.
      </Text>
    </TouchableOpacity>
  ) : (
    <>
      {filteredExercises.map((exercise) => {
        const isAdded = addedExerciseIds.has(exercise.id);

        return (
          <View key={exercise.id} style={styles.libraryItem}>
            <View style={styles.libraryInfo}>
              <Text style={styles.libraryName}>{exercise.name}</Text>
              <Text style={styles.libraryMuscle}>
                {exercise.muscleGroup.toUpperCase()}
                {exercise.isBodyweight ? '  •  BODYWEIGHT' : ''}
              </Text>
            </View>

            <TouchableOpacity
              disabled={isAdded}
              onPress={() => handleAddExercise(exercise)}
              style={[
                styles.addExerciseButton,
                isAdded && styles.addExerciseButtonDisabled,
              ]}
            >
              <Text style={styles.addExerciseText}>
                {isAdded ? 'ADDED' : '+ ADD'}
              </Text>
            </TouchableOpacity>
          </View>
        );
      })}

      {filteredExercises.length === 0 && (
        <Text style={styles.noResults}>
          No exercises match your search.
        </Text>
      )}
    </>
  )}
</View>
        <TouchableOpacity
          style={styles.finishButton}
          onPress={handleFinish}
        >
          <Text style={styles.finishButtonText}>
            FINISH WORKOUT →
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.discardButton}
          onPress={handleDiscard}
        >
          <Text style={styles.discardButtonText}>DISCARD WORKOUT</Text>
        </TouchableOpacity>

        <Text style={styles.footer}>
          EVERY REP COUNTS. EVERY SESSION BUILDS DISCIPLINE.
        </Text>
      </ScrollView>
    </SafeAreaView>
  </>
);
}
       

const VideoButton = (props: {
  setNumber: number;
  filmed: boolean;
  onFilm: () => void;
  onWatch: () => void;
}) => (
  <TouchableOpacity
    accessibilityRole="button"
    accessibilityLabel={
      props.filmed
        ? `Watch the video of set ${props.setNumber}`
        : `Film set ${props.setNumber}`
    }
    style={[styles.doneButton, styles.cameraColumn]}
    onPress={props.filmed ? props.onWatch : props.onFilm}
  >
    <Text style={styles.cameraButtonText}>
      {props.filmed ? '▶ PLAY' : 'FILM'}
    </Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  discardButton: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  discardButtonText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  container: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 45,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },
  backButton: {
    paddingVertical: 8,
    paddingRight: 12,
  },
  backText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  unitButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.button,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  unitText: {
    color: colors.ember,
    fontSize: 10,
    fontWeight: '900',
  },
  eyebrow: {
    color: colors.ember,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 34,
    fontWeight: '900',
    marginTop: 12,
    letterSpacing: 0.5,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginTop: 6,
  },
  timerCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: 19,
    marginTop: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  smallLabel: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  timer: {
    color: colors.textPrimary,
    fontSize: 29,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    marginTop: 7,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.ground,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 20,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.ember,
    marginRight: 7,
  },
  liveText: {
    color: colors.ember,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 18,
    marginTop: 12,
    marginBottom: 30,
  },
  progressRight: {
    alignItems: 'flex-end',
  },
  progressNumber: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '900',
    marginTop: 5,
  },
  progressTotal: {
    color: colors.textMuted,
    fontSize: 14,
  },
  sectionHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
    marginTop: 8,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  sectionCaption: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: 20,
    marginBottom: 25,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '900',
  },
  description: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 8,
  },
  exerciseCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: 15,
    marginBottom: 13,
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  exerciseHeading: {
    flex: 1,
    paddingRight: 8,
  },
  exerciseName: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '900',
  },
  exerciseMuscle: {
    color: colors.ember,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 6,
  },
  removeButton: {
    padding: 8,
  },
  removeText: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '900',
  },
  setHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  setHeaderText: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '900',
    textAlign: 'center',
  },
  setNumberColumn: {
    width: 38,
    textAlign: 'center',
  },
  setInputColumn: {
    flex: 1,
    minWidth: 0,
    marginHorizontal: 4,
  },
  doneColumn: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraColumn: {
    width: 64,
    marginRight: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraButtonText: {
    color: colors.ember,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  setNumber: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  setInput: {
    backgroundColor: colors.ground,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 8,
    color: colors.textPrimary,
    minHeight: 39,
    textAlign: 'center',
    fontSize: 13,
    paddingHorizontal: 5,
  },
  doneButton: {
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.ground,
  },
  doneButtonActive: {
    backgroundColor: colors.ember,
    borderColor: colors.ember,
  },
  doneButtonText: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '900',
  },
  addSetButton: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 13,
    marginTop: 5,
    alignItems: 'center',
  },
  addSetText: {
    color: colors.ember,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  searchInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    paddingHorizontal: 15,
    paddingVertical: 13,
    color: colors.textPrimary,
    fontSize: 13,
    marginBottom: 12,
  },
  filterList: {
    paddingBottom: 14,
    gap: 8,
  },
  filterButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  filterButtonActive: {
    backgroundColor: colors.ember,
    borderColor: colors.ember,
  },
  filterText: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '900',
  },
  filterTextActive: {
    color: colors.textPrimary,
  },
  libraryList: {
    gap: 8,
  },
  libraryItem: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  libraryInfo: {
    flex: 1,
    paddingRight: 8,
  },
  libraryName: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  libraryMuscle: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '800',
    marginTop: 5,
    letterSpacing: 0.7,
  },
  addExerciseButton: {
    backgroundColor: colors.ember,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  addExerciseButtonDisabled: {
    backgroundColor: colors.ground,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addExerciseText: {
    color: colors.textPrimary,
    fontSize: 9,
    fontWeight: '900',
  },
  noResults: {
    color: colors.textMuted,
    fontSize: 12,
    paddingVertical: 18,
    textAlign: 'center',
  },
  finishButton: {
    backgroundColor: colors.ember,
    borderRadius: radii.button,
    paddingVertical: 18,
    alignItems: 'center',
    marginTop: 28,
  },
  finishButtonText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  footer: {
    color: colors.textMuted,
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
    textAlign: 'center',
    marginTop: 22,
  },

modalOverlay: {
  flex: 1,
  backgroundColor: 'rgba(0,0,0,0.75)',
  justifyContent: 'center',
  alignItems: 'center',
  padding: 24,
},

modalCard: {
  width: '100%',
  backgroundColor: colors.surface,
  borderColor: colors.border,
  borderWidth: 1,
  borderRadius: radii.card,
  padding: 22,
},

modalTitle: {
  color: colors.textPrimary,
  fontSize: 16,
  fontWeight: '900',
  letterSpacing: 1,
  marginBottom: 18,
},

modalInput: {
  backgroundColor: colors.ground,
  borderColor: colors.border,
  borderWidth: 1,
  borderRadius: radii.button,
  paddingHorizontal: 14,
  paddingVertical: 14,
  color: colors.textPrimary,
  fontSize: 14,
  marginBottom: 14,
},

modalStartButton: {
  backgroundColor: colors.ember,
  borderRadius: radii.button,
  paddingVertical: 16,
  alignItems: 'center',
},

modalStartText: {
  color: colors.textPrimary,
  fontSize: 11,
  fontWeight: '900',
  letterSpacing: 1,
},

modalCancelButton: {
  alignItems: 'center',
  paddingVertical: 14,
},

modalCancelText: {
  color: colors.textMuted,
  fontSize: 10,
  fontWeight: '800',
  letterSpacing: 1,
},














});
