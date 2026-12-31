
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { convertWeight, type WeightUnit } from '../lib/units';

export interface ActiveSet {
  id: string;
  setNumber: number;
  weight: string;
  reps: string;
  rpe?: number;
  notes?: string;
  isCompleted: boolean;
  loggedVia: 'MANUAL' | 'CAMERA_COUNT';
  cameraCountedReps?: number;
  /** Its video, unless that was deleted again (see videoStore). */
  videoId?: string;
}

export interface ActiveExercise {
  exerciseId: string;
  name: string;
  muscleGroup: string;
  isBodyweight: boolean;
  supportsCamera: boolean;
  sets: ActiveSet[];
}

export interface CompletedWorkout {
  id: string;
  workoutType: string;
  unitPreference?: 'kg' | 'lb';
  exercises: ActiveExercise[];
  startedAt: number;
  completedAt: number;
  durationSeconds: number;
}

interface WorkoutState {
  isActive: boolean;
  workoutType: string;
  unitPreference: 'kg' | 'lb';
  exercises: ActiveExercise[];
  startedAt: number | null;
  /** Finished workouts that are not uploaded yet, newest first. */
  completedWorkouts: CompletedWorkout[];
  /** The user this data belongs to. */
  accountId: string | null;
  resetForAccount: () => void;
  switchAccount: (userId: string) => void;
  adoptAccount: (userId: string) => void;
  markSynced: (workoutId: string) => void;
  discardWorkout: () => void;

  startWorkout: (type: string) => void;
toggleUnit: () => void;
setUnitPreference: (unit: 'kg' | 'lb') => void; addExercise: (exercise: {
  id: string;
  name: string;
  muscleGroup: string;
  isBodyweight: boolean;
  supportsCamera?: boolean;
}) => void;
  removeExercise: (exerciseId: string) => void;
  addSet: (exerciseId: string) => void;
  updateSet: (
    exerciseId: string,
    setId: string,
    fields: Partial<ActiveSet>
  ) => void;
  finishWorkout: () => void;
}

const createSet = (setNumber: number): ActiveSet => ({
  id: `${Date.now()}-${Math.random()}`,
  setNumber,
  weight: '',
  reps: '',
  isCompleted: false,
  loggedVia: 'MANUAL',
});

const convertInput = (value: string, from: WeightUnit, to: WeightUnit) => {
  const weight = Number(value);

  if (!value.trim() || !Number.isFinite(weight)) return value;

  return String(Number(convertWeight(weight, from, to).toFixed(2)));
};

export const useWorkoutStore = create<WorkoutState>()(
  persist(
    (set, get) => ({
      isActive: false,
      workoutType: 'PUSH',
      unitPreference: 'kg',
      exercises: [],
      startedAt: null,
      completedWorkouts: [],
      accountId: null,

      startWorkout: (type) =>
        set({
          isActive: true,
          workoutType: type,
          exercises: [],
          startedAt: Date.now(),
        }),
resetForAccount: () =>
  set({
    isActive: false,
    workoutType: 'PUSH',
    unitPreference: 'kg',
    exercises: [],
    startedAt: null,
    completedWorkouts: [],
    accountId: null,
  }),

      // Logging in again after a session expired keeps the user's own data.
      switchAccount: (userId) => {
        if (get().accountId === userId) return;

        get().resetForAccount();
        set({ accountId: userId });
      },

      // Data saved before accounts were tracked belongs to whoever is logged in.
      adoptAccount: (userId) => {
        if (get().accountId === null) set({ accountId: userId });
      },

      markSynced: (workoutId) =>
        set((state) => ({
          completedWorkouts: state.completedWorkouts.filter(
            (workout) => workout.id !== workoutId
          ),
        })),

      discardWorkout: () =>
        set({ isActive: false, exercises: [], startedAt: null }),

     toggleUnit: () => {
  const state = get();

  const newUnit = state.unitPreference === 'kg' ? 'lb' : 'kg';

  set((currentState) => ({
    unitPreference: newUnit,
    exercises: currentState.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((workoutSet) => ({
        ...workoutSet,
        weight: convertInput(
          workoutSet.weight,
          currentState.unitPreference,
          newUnit
        ),
      })),
    })),
  }));
},

setUnitPreference: (unit) => {
  const state = get();

  if (state.unitPreference === unit) return;

  set((currentState) => ({
    unitPreference: unit,
    exercises: currentState.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((workoutSet) => ({
        ...workoutSet,
        weight: convertInput(
          workoutSet.weight,
          currentState.unitPreference,
          unit
        ),
      })),
    })),
  }));
},
      addExercise: (exercise) => {
        const normalizedName = exercise.name
          .toLowerCase()
          .replace(/[\s-]/g, '');

        const isCamera = ['pushups', 'pullups'].includes(normalizedName);

        set((state) => {
          if (
            state.exercises.some(
              (item) => item.exerciseId === exercise.id
            )
          ) {
            return state;
          }

          return {
            exercises: [
              ...state.exercises,
              {
                exerciseId: exercise.id,
                name: exercise.name,
                muscleGroup: exercise.muscleGroup,
                isBodyweight: exercise.isBodyweight,
                supportsCamera: exercise.supportsCamera ?? isCamera,
                sets: [createSet(1)],
              },
            ],
          };
        });
      },

      removeExercise: (exerciseId) =>
        set((state) => ({
          exercises: state.exercises.filter(
            (exercise) => exercise.exerciseId !== exerciseId
          ),
        })),

      addSet: (exerciseId) =>
        set((state) => ({
          exercises: state.exercises.map((exercise) =>
            exercise.exerciseId !== exerciseId
              ? exercise
              : {
                  ...exercise,
                  sets: [
                    ...exercise.sets,
                    createSet(exercise.sets.length + 1),
                  ],
                }
          ),
        })),

      updateSet: (exerciseId, setId, fields) =>
        set((state) => ({
          exercises: state.exercises.map((exercise) =>
            exercise.exerciseId !== exerciseId
              ? exercise
              : {
                  ...exercise,
                  sets: exercise.sets.map((workoutSet) =>
                    workoutSet.id === setId
                      ? { ...workoutSet, ...fields }
                      : workoutSet
                  ),
                }
          ),
        })),

      finishWorkout: () => {
        const state = get();

        if (!state.isActive || !state.startedAt) {
          return;
        }

        const hasCompletedSet = state.exercises.some((exercise) =>
          exercise.sets.some(
            (workoutSet) =>
              workoutSet.isCompleted &&
              Number(workoutSet.reps) > 0
          )
        );

        // Do not save empty workouts or sessions with no completed sets.
        if (state.exercises.length === 0 || !hasCompletedSet) {
          return;
        }

        const completedAt = Date.now();

        const completedWorkout: CompletedWorkout = {
          id: `${completedAt}-${Math.random()}`,
          workoutType: state.workoutType,
          unitPreference: state.unitPreference,
          exercises: state.exercises.map((exercise) => ({
            ...exercise,
            sets: exercise.sets.map((workoutSet) => ({ ...workoutSet })),
          })),
          startedAt: state.startedAt,
          completedAt,
          durationSeconds: Math.floor(
            (completedAt - state.startedAt) / 1000
          ),
        };

        set((currentState) => ({
          isActive: false,
          exercises: [],
          startedAt: null,
          completedWorkouts: [
            completedWorkout,
            ...currentState.completedWorkouts,
          ],
        }));
      },
    }),
    {
      name: 'anodos-workout-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        unitPreference: state.unitPreference,
        completedWorkouts: state.completedWorkouts,
        accountId: state.accountId,
        // The workout in progress survives the app being closed.
        isActive: state.isActive,
        workoutType: state.workoutType,
        exercises: state.exercises,
        startedAt: state.startedAt,
      }),
    }
  )
);
