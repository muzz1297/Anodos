import type { Prisma } from '@prisma/client';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Weekdays the user rests, 0 = Monday to 6 = Sunday, from a date onwards. */
export type RestDayPlan = { days: number[]; starts_on: Date };

// Oldest first, so the last plan that has started is the one in force.
export const REST_DAY_SELECT = {
  rest_day_plans: {
    select: { days: true, starts_on: true },
    orderBy: { starts_on: 'asc' },
  },
} satisfies Prisma.UserSelect;

// Days are numbered from 1 January 1970, a Thursday.
export const weekdayOf = (day: number) => (day + 3) % 7;
export const weekStart = (day: number) => day - weekdayOf(day);
export const dateOfDay = (day: number) => new Date(day * DAY_MS);

/** The first choice also covers the workouts logged before it. */
export const SINCE_ALWAYS = dateOfDay(0);

/** One to five different weekdays, or null if it is anything else. */
export function parseRestDays(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 5) {
    return null;
  }

  const valid = value.every(
    (day) => Number.isInteger(day) && day >= 0 && day <= 6
  );

  return valid && new Set(value).size === value.length
    ? [...value].sort((a, b) => a - b)
    : null;
}

export const planOn = (plans: RestDayPlan[], day: number) =>
  plans.filter((plan) => plan.starts_on <= dateOfDay(day)).pop();

/**
 * Days trained since the last missed training day. Rest days never break the
 * streak, and training on one still counts. Null until rest days are chosen.
 */
export function streakDays(
  trained: Set<number>,
  plans: RestDayPlan[],
  today: number
): number | null {
  if (plans.length === 0) return null;

  const firstDay = Math.min(...trained);
  let streak = 0;

  for (let day = today; day >= firstDay; day--) {
    if (trained.has(day)) {
      streak++;
    } else if (
      // Today isn't over yet, so it can't be missed.
      day !== today &&
      !planOn(plans, day)?.days.includes(weekdayOf(day))
    ) {
      break;
    }
  }

  return streak;
}

/** What the app shows: the plan in force and a change that is still to come. */
export function restDayStatus(plans: RestDayPlan[], today: number) {
  const next = plans.find((plan) => plan.starts_on > dateOfDay(today));

  return {
    rest_days: planOn(plans, today)?.days ?? null,
    next_rest_days: next
      ? {
          days: next.days,
          starts_on: next.starts_on.toISOString().slice(0, 10),
        }
      : null,
  };
}
