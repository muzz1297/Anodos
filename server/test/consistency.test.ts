import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consistency, parseTimeZone } from '../src/lib/consistency';
import {
  parseRestDays,
  restDayStatus,
  SINCE_ALWAYS,
  type RestDayPlan,
} from '../src/lib/restDays';

// A Wednesday.
const NOW = new Date('2026-06-17T12:00:00Z');
const at = (...dates: string[]) =>
  dates.map((date) => new Date(date.length > 10 ? date : `${date}T10:00:00Z`));

test('counts days, not workouts', () => {
  const result = consistency(
    at('2026-06-17T06:00:00Z', '2026-06-17T09:00:00Z', '2026-06-15'),
    [],
    'UTC',
    NOW
  );
  assert.equal(result.days_this_week, 2);
  assert.equal(result.days_last_30, 2);
});

test('the week starts on Monday and the window is 30 days', () => {
  const result = consistency(
    at('2026-06-15', '2026-06-14', '2026-05-19', '2026-05-18'),
    [],
    'UTC',
    NOW
  );
  assert.equal(result.days_this_week, 1);
  assert.equal(result.days_last_30, 3);
});

test('the day follows the time zone', () => {
  // Sunday 20:00 in UTC is already Monday in India.
  const late = at('2026-06-14T20:00:00Z');
  assert.equal(consistency(late, [], 'UTC', NOW).days_this_week, 0);
  assert.equal(consistency(late, [], 'Asia/Kolkata', NOW).days_this_week, 1);
});

const plan = (days: number[], from?: string): RestDayPlan => ({
  days,
  starts_on: from ? new Date(from) : SINCE_ALWAYS,
});
const [THURSDAY, SATURDAY, SUNDAY] = [3, 5, 6];
const streak = (plans: RestDayPlan[], ...dates: string[]) =>
  consistency(at(...dates), plans, 'UTC', NOW).streak_days;

test('there is no streak until rest days are chosen', () => {
  assert.equal(streak([], '2026-06-16', '2026-06-17'), null);
  assert.equal(streak([plan([SUNDAY])]), 0);
});

test('rest days keep the streak, a missed training day ends it', () => {
  const rest = [plan([SUNDAY])];
  const [fri, sat, sun, mon, tue, wed] = [12, 13, 14, 15, 16, 17].map(
    (day) => `2026-06-${day}`
  );

  // Sunday is bridged, and today can still be trained.
  assert.equal(streak(rest, sat, mon, tue), 3);
  assert.equal(streak(rest, sat, mon, tue, wed), 4);
  // Training on a rest day counts too.
  assert.equal(streak(rest, sat, sun, mon, tue), 4);
  // Saturday was missed.
  assert.equal(streak(rest, fri, mon, tue), 2);
  // Yesterday was missed.
  assert.equal(streak(rest, sat, mon), 0);
  assert.equal(streak([plan([SATURDAY, SUNDAY])], fri, mon, tue), 3);
});

test('changing rest days does not rewrite earlier weeks', () => {
  // Thursdays off until 14 June, Sundays off from the 15th.
  const plans = [plan([THURSDAY, SUNDAY]), plan([SUNDAY], '2026-06-15')];
  const dates = [10, 12, 13, 15, 16].map((day) => `2026-06-${day}`);

  assert.equal(streak(plans, ...dates), 5);
  assert.equal(streak([plan([SUNDAY])], ...dates), 4);
  assert.deepEqual(restDayStatus(plans, Date.UTC(2026, 5, 14) / 864e5), {
    rest_days: [THURSDAY, SUNDAY],
    next_rest_days: { days: [SUNDAY], starts_on: '2026-06-15' },
  });
});

test('rest days must be one to five different weekdays', () => {
  assert.deepEqual(parseRestDays([6, 2]), [2, 6]);
  for (const bad of [
    undefined,
    6,
    [],
    [7],
    [-1],
    [1.5],
    ['1'],
    [1, 1],
    [0, 1, 2, 3, 4, 5],
  ]) {
    assert.equal(parseRestDays(bad), null, JSON.stringify(bad));
  }
});

test('workouts dated in the future are ignored', () => {
  assert.deepEqual(consistency(at('2026-06-19', '2027-01-01'), [], 'UTC', NOW), {
    days_this_week: 0,
    days_last_30: 0,
    streak_days: null,
  });
});

test('an unknown time zone falls back to UTC', () => {
  assert.equal(parseTimeZone('Not/AZone'), 'UTC');
  assert.equal(parseTimeZone(undefined), 'UTC');
  assert.equal(parseTimeZone('Asia/Kolkata'), 'Asia/Kolkata');
});
