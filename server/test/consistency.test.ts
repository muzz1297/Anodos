import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consistency, parseTimeZone } from '../src/lib/consistency';

// A Wednesday.
const NOW = new Date('2026-06-17T12:00:00Z');
const at = (...dates: string[]) =>
  dates.map((date) => new Date(date.length > 10 ? date : `${date}T10:00:00Z`));

test('counts days, not workouts', () => {
  const result = consistency(
    at('2026-06-17T06:00:00Z', '2026-06-17T09:00:00Z', '2026-06-15'),
    3,
    'UTC',
    NOW
  );
  assert.equal(result.days_this_week, 2);
  assert.equal(result.days_last_30, 2);
});

test('the week starts on Monday and the window is 30 days', () => {
  const result = consistency(
    at('2026-06-15', '2026-06-14', '2026-05-19', '2026-05-18'),
    2,
    'UTC',
    NOW
  );
  assert.equal(result.days_this_week, 1);
  assert.equal(result.days_last_30, 3);
});

test('the day follows the time zone', () => {
  // Sunday 20:00 in UTC is already Monday in India.
  const late = at('2026-06-14T20:00:00Z');
  assert.equal(consistency(late, 2, 'UTC', NOW).days_this_week, 0);
  assert.equal(consistency(late, 2, 'Asia/Kolkata', NOW).days_this_week, 1);
});

test('an unfinished week does not break the streak, a missed one does', () => {
  const twoWeeks = ['2026-06-08', '2026-06-10', '2026-06-01', '2026-06-03'];
  const streak = (...dates: string[]) =>
    consistency(at(...dates), 2, 'UTC', NOW).goal_streak_weeks;

  assert.equal(streak(...twoWeeks), 2);
  assert.equal(streak(...twoWeeks, '2026-06-15', '2026-06-16'), 3);
  // Good weeks before a missed week don't count.
  assert.equal(streak(...twoWeeks, '2026-05-18', '2026-05-19'), 2);
  assert.equal(streak(), 0);
});

test('workouts dated in the future are ignored', () => {
  assert.deepEqual(consistency(at('2026-06-19', '2027-01-01'), 2, 'UTC', NOW), {
    days_this_week: 0,
    days_last_30: 0,
    goal_streak_weeks: 0,
  });
});

test('an unknown time zone falls back to UTC', () => {
  assert.equal(parseTimeZone('Not/AZone'), 'UTC');
  assert.equal(parseTimeZone(undefined), 'UTC');
  assert.equal(parseTimeZone('Asia/Kolkata'), 'Asia/Kolkata');
});
