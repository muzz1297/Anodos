import type { LiftVideo } from '../store/videoStore';
import { formatWeight, type WeightUnit } from './units';

/** For example "80.0 kg × 5 reps  •  31 Dec 2026". */
export const describeLift = (video: LiftVideo, unit: WeightUnit) => {
  const date = new Date(video.filmedAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  if (video.reps === null) return date;

  const reps = `${video.reps} ${video.reps === 1 ? 'rep' : 'reps'}`;
  const lift =
    video.weight === null
      ? reps
      : `${formatWeight(video.weight, unit)} ${unit} × ${reps}`;

  return `${lift}  •  ${date}`;
};
