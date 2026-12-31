import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** A filmed set. The video itself is a file on this phone, see liftVideos.ts. */
export interface LiftVideo {
  /** Also the name of the file. */
  id: string;
  /** Several people can use one phone. Each only sees their own videos. */
  accountId: string | null;
  exerciseId: string;
  exerciseName: string;
  isBodyweight: boolean;
  /** In kg. Null for bodyweight, or if none was entered. */
  weight: number | null;
  /** Null until the set is marked as done. */
  reps: number | null;
  filmedAt: number;
  bytes: number;
}

interface VideoState {
  videos: LiftVideo[];
  add: (video: LiftVideo) => void;
  update: (id: string, fields: Partial<LiftVideo>) => void;
  remove: (id: string) => void;
}

/** Unlike workouts, videos survive logging out: they exist nowhere else. */
export const useVideoStore = create<VideoState>()(
  persist(
    (set) => ({
      videos: [],

      add: (video) => set((state) => ({ videos: [video, ...state.videos] })),

      update: (id, fields) =>
        set((state) => ({
          videos: state.videos.map((video) =>
            video.id === id ? { ...video, ...fields } : video
          ),
        })),

      remove: (id) =>
        set((state) => ({
          videos: state.videos.filter((video) => video.id !== id),
        })),
    }),
    {
      name: 'anodos-lift-videos',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
