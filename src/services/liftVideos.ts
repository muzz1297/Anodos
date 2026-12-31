import { Directory, File, Paths } from 'expo-file-system';

import { convertWeight, type WeightUnit } from '../lib/units';
import { useVideoStore, type LiftVideo } from '../store/videoStore';
import { useWorkoutStore, type ActiveExercise } from '../store/workoutStore';

// Only the app can read this folder, and phones don't add it to the gallery.
const folder = () => new Directory(Paths.document, 'lift-videos');

/** The folder's address can change when the app is updated, so never store it. */
export const videoUri = (id: string) => new File(folder(), id).uri;

/** Also fine if the file is already gone. */
export const deleteFile = (uri: string) => {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch (error) {
    console.warn('Video file not deleted:', error);
  }
};

/** Moves a new recording out of the camera's temporary folder. */
export async function keepVideo(
  recordingUri: string,
  exercise: ActiveExercise
): Promise<string> {
  folder().create({ intermediates: true, idempotent: true });

  const recording = new File(recordingUri);
  const filmedAt = Date.now();
  const id = `${filmedAt}${recording.extension || '.mp4'}`;
  const bytes = recording.size ?? 0;

  await recording.move(new File(folder(), id));
  useVideoStore.getState().add({
    id,
    accountId: useWorkoutStore.getState().accountId,
    exerciseId: exercise.exerciseId,
    exerciseName: exercise.name,
    isBodyweight: exercise.isBodyweight,
    weight: null,
    reps: null,
    filmedAt,
    bytes,
  });

  return id;
}

export const deleteVideo = (id: string) => {
  deleteFile(videoUri(id));
  useVideoStore.getState().remove(id);
};

export const deleteVideosOf = (accountId: string | null) =>
  useVideoStore
    .getState()
    .videos.filter((video) => video.accountId === accountId)
    .forEach((video) => deleteVideo(video.id));

/** The videos of these exercises that haven't been deleted. */
export const videosIn = (exercises: ActiveExercise[]) => {
  const existing = new Set(
    useVideoStore.getState().videos.map((video) => video.id)
  );

  return exercises
    .flatMap((exercise) => exercise.sets.map((set) => set.videoId))
    .filter((id): id is string => id !== undefined && existing.has(id));
};

export const weightInKg = (weight: string, unit: WeightUnit) =>
  Number(weight) > 0 ? convertWeight(Number(weight), unit, 'kg') : null;

/**
 * Copies weight and reps from the workout. Reps only count once the set is done,
 * so until then its video can't be taken for a record.
 */
export const describeVideos = (
  exercises: ActiveExercise[],
  unit: WeightUnit
) => {
  for (const exercise of exercises) {
    for (const set of exercise.sets) {
      if (!set.videoId) continue;

      useVideoStore.getState().update(set.videoId, {
        reps: set.isCompleted && Number(set.reps) > 0 ? Number(set.reps) : null,
        weight: exercise.isBodyweight ? null : weightInKg(set.weight, unit),
      });
    }
  }
};

type RecordedLift = { exercise_id: string; weight: number; reps: number };

/** The video of a personal record: same exercise, weight and reps. */
export const videoOfRecord = (videos: LiftVideo[], record: RecordedLift) =>
  videos
    .filter(
      (video) =>
        video.exerciseId === record.exercise_id &&
        video.reps === record.reps &&
        // Converting from lb may round differently here and on the server.
        Math.abs((video.weight ?? 0) - record.weight) < 0.05
    )
    // Repeating a lift isn't a new record, so the first one is the record.
    .sort((a, b) => a.filmedAt - b.filmedAt)[0];
