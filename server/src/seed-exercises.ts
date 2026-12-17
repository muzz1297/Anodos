
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const EXERCISES = [
  { id: 'bench-press', name: 'Bench Press', muscleGroup: 'Chest', isBodyweight: false, supportsCamera: false },
  { id: 'incline-bench', name: 'Incline Bench Press', muscleGroup: 'Chest', isBodyweight: false, supportsCamera: false },
  { id: 'chest-fly', name: 'Dumbbell Chest Fly', muscleGroup: 'Chest', isBodyweight: false, supportsCamera: false },
  { id: 'push-ups', name: 'Push-Ups', muscleGroup: 'Chest', isBodyweight: true, supportsCamera: true },
  { id: 'shoulder-press', name: 'Shoulder Press', muscleGroup: 'Shoulders', isBodyweight: false, supportsCamera: false },
  { id: 'lateral-raise', name: 'Lateral Raises', muscleGroup: 'Shoulders', isBodyweight: false, supportsCamera: false },
  { id: 'pull-ups', name: 'Pull-Ups', muscleGroup: 'Back', isBodyweight: true, supportsCamera: true },
  { id: 'lat-pulldown', name: 'Lat Pulldown', muscleGroup: 'Back', isBodyweight: false, supportsCamera: false },
  { id: 'barbell-row', name: 'Barbell Row', muscleGroup: 'Back', isBodyweight: false, supportsCamera: false },
  { id: 'bicep-curl', name: 'Bicep Curls', muscleGroup: 'Arms', isBodyweight: false, supportsCamera: false },
  { id: 'tricep-pushdown', name: 'Tricep Pushdown', muscleGroup: 'Arms', isBodyweight: false, supportsCamera: false },
  { id: 'squat', name: 'Barbell Squat', muscleGroup: 'Legs', isBodyweight: false, supportsCamera: false },
  { id: 'leg-press', name: 'Leg Press', muscleGroup: 'Legs', isBodyweight: false, supportsCamera: false },
  { id: 'deadlift', name: 'Deadlift', muscleGroup: 'Legs', isBodyweight: false, supportsCamera: false },
  { id: 'plank', name: 'Plank', muscleGroup: 'Core', isBodyweight: true, supportsCamera: false },
];

async function main() {
  for (const exercise of EXERCISES) {
    await prisma.exercise.upsert({
      where: {
        exercise_id: exercise.id,
      },
      update: {
        name: exercise.name,
        muscle_group: exercise.muscleGroup,
        is_bodyweight: exercise.isBodyweight,
        supports_camera: exercise.supportsCamera,
      },
      create: {
        exercise_id: exercise.id,
        name: exercise.name,
        muscle_group: exercise.muscleGroup,
        is_bodyweight: exercise.isBodyweight,
        supports_camera: exercise.supportsCamera,
      },
    });
  }

  console.log(`Successfully seeded ${EXERCISES.length} exercises.`);
}

main()
  .catch((error) => {
    console.error('Exercise seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
