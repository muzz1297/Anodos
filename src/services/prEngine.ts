export interface CompletedSet {
  exerciseId: string;
  weight: number;
  reps: number;
  unit: 'kg' | 'lb';
}

export interface ExistingPRBests {
  maxWeight: number;
  maxReps: number;
  maxVolume: number;
  maxE1RM: number;
}

export interface DetectedPR {
  exerciseId: string;
  kind: 'WEIGHT' | 'REPS' | 'VOLUME' | 'E1RM';
  previous: number;
  newValue: number;
  label: string;
}

export function calculateE1RM(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export function evaluateWorkoutPRs(
  workoutSetsByExercise: Map<string, CompletedSet[]>,
  historicalBests: Map<string, ExistingPRBests>
): DetectedPR[] {
  const detectedPRs: DetectedPR[] = [];

  workoutSetsByExercise.forEach((sets, exerciseId) => {
    const history = historicalBests.get(exerciseId) ?? {
      maxWeight: 0,
      maxReps: 0,
      maxVolume: 0,
      maxE1RM: 0,
    };

    let sessionMaxWeight = 0;
    let sessionMaxReps = 0;
    let sessionMaxE1RM = 0;
    let sessionTotalVolume = 0;

    for (const set of sets) {
      if (set.reps <= 0) continue;
      if (set.weight > sessionMaxWeight) sessionMaxWeight = set.weight;
      if (set.reps > sessionMaxReps) sessionMaxReps = set.reps;
      const e1rm = calculateE1RM(set.weight, set.reps);
      if (e1rm > sessionMaxE1RM) sessionMaxE1RM = e1rm;
      sessionTotalVolume += set.weight * set.reps;
    }

    if (sessionMaxWeight > history.maxWeight && sessionMaxWeight > 0) {
      detectedPRs.push({ exerciseId, kind: 'WEIGHT', previous: history.maxWeight, newValue: sessionMaxWeight, label: 'Heaviest Weight Lifted' });
    }
    if (sessionMaxReps > history.maxReps && sessionMaxReps > 0) {
      detectedPRs.push({ exerciseId, kind: 'REPS', previous: history.maxReps, newValue: sessionMaxReps, label: 'Most Reps in a Set' });
    }
    if (sessionMaxE1RM > history.maxE1RM && sessionMaxE1RM > 0) {
      detectedPRs.push({ exerciseId, kind: 'E1RM', previous: history.maxE1RM, newValue: sessionMaxE1RM, label: 'Estimated 1RM (Estimate, not a tested max)' });
    }
    if (sessionTotalVolume > history.maxVolume && sessionTotalVolume > 0) {
      detectedPRs.push({ exerciseId, kind: 'VOLUME', previous: history.maxVolume, newValue: sessionTotalVolume, label: 'Total Volume Moved' });
    }
  });

  return detectedPRs;
}
