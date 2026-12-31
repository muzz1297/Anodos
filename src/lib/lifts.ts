import type { LiftVideo } from '../store/videoStore';
import { formatWeight, type WeightUnit } from './units';

/** For the start of the video, for example "80 KG". Empty if there is no weight. */
export const weightLabel = (
  { isBodyweight, weight }: Pick<LiftVideo, 'isBodyweight' | 'weight'>,
  unit: WeightUnit
) => {
  if (isBodyweight) return 'BODYWEIGHT';
  if (weight === null) return '';

  return `${Number(formatWeight(weight, unit))} ${unit.toUpperCase()}`;
};

/** For example "80.0 kg × 5 reps  •  31 Dec 2026". */
export const describeLift = (video: LiftVideo, unit: WeightUnit) => {
  const date = new Date(video.filmedAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const lift = [
    video.weight !== null && `${formatWeight(video.weight, unit)} ${unit}`,
    video.reps !== null && `${video.reps} ${video.reps === 1 ? 'rep' : 'reps'}`,
  ].filter(Boolean);

  return [lift.join(' × '), date].filter(Boolean).join('  •  ');
};
