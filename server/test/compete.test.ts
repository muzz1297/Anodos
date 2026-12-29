import assert from 'node:assert/strict';
import { test } from 'node:test';
import { competeStatus, subscriptionNeedsCheck } from '../src/lib/compete';

const START = new Date('2026-01-01T00:00:00Z');
const daysLater = (days: number) =>
  new Date(START.getTime() + days * 24 * 60 * 60 * 1000);

const user = (overrides: object = {}) => ({
  compete_trial_started_at: null,
  compete_trial_consumed: false,
  compete_subscription_status: 'none',
  compete_subscription_ends_at: null,
  ...overrides,
});
const onTrial = user({
  compete_trial_started_at: START,
  compete_trial_consumed: true,
});

test('a new user can start a trial', () => {
  assert.deepEqual(competeStatus(user()), {
    active: false,
    source: null,
    trial_available: true,
    trial_ends_at: null,
  });
});

test('the trial lasts exactly 30 days', () => {
  assert.equal(competeStatus(onTrial, daysLater(29.99)).source, 'trial');
  assert.equal(competeStatus(onTrial, daysLater(30)).active, false);
  assert.equal(competeStatus(onTrial, daysLater(30)).trial_available, false);
  assert.deepEqual(competeStatus(onTrial).trial_ends_at, daysLater(30));
});

test('a subscription outlives the trial and hides the offer', () => {
  const subscribed = { ...onTrial, compete_subscription_status: 'active' };
  assert.equal(competeStatus(subscribed, daysLater(90)).source, 'subscription');
  assert.equal(
    competeStatus(user({ compete_subscription_status: 'active' }))
      .trial_available,
    false
  );
});

test('a paid period gets one extra day for the renewal to arrive', () => {
  const paid = user({
    compete_subscription_status: 'active',
    compete_subscription_ends_at: START,
  });
  assert.equal(subscriptionNeedsCheck(paid, daysLater(-0.1)), false);
  assert.equal(subscriptionNeedsCheck(paid, daysLater(0)), true);
  assert.equal(competeStatus(paid, daysLater(0.99)).source, 'subscription');
  assert.equal(competeStatus(paid, daysLater(1)).active, false);
});
