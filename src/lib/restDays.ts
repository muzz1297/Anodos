/** 0 = Monday to 6 = Sunday, as on the server. */
export const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const MAX_REST_DAYS = 5;

export type RestDayStatus = {
  /** Null until the user has chosen. */
  rest_days: number[] | null;
  next_rest_days: { days: number[]; starts_on: string } | null;
};

/** Every day that isn't a rest day is a training day. */
export const trainingDaysPerWeek = (profile: {
  rest_days?: number[] | null;
  weekly_workout_days: number;
}) =>
  profile.rest_days
    ? 7 - profile.rest_days.length
    : profile.weekly_workout_days;

export const isRestDayToday = (restDays: number[] | null) =>
  restDays?.includes((new Date().getDay() + 6) % 7) ?? false;

export const listWeekdays = (days: number[]) =>
  days.map((day) => WEEKDAYS[day]).join(', ');
