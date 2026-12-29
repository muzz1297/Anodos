
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
  completedWorkouts: CompletedWorkout[];
  resetForAccount: () => void;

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

const convertWeight = (
  value: string,
  from: 'kg' | 'lb',
  to: 'kg' | 'lb'
): string => {
  if (!value.trim()) return '';

  const number = Number(value);

  if (!Number.isFinite(number)) return value;

  const converted =
    from === 'kg'
      ? number * 2.2046226218
      : number / 2.2046226218;

  return converted.toFixed(2).replace(/\.?0+$/, '');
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
  }),
     toggleUnit: () => {
  const state = get();

  const newUnit = state.unitPreference === 'kg' ? 'lb' : 'kg';

  set((currentState) => ({
    unitPreference: newUnit,
    exercises: currentState.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((workoutSet) => ({
        ...workoutSet,
        weight: convertWeight(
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
        weight: convertWeight(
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
      }),
    }
  )
);
