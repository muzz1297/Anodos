import type { Prisma } from '@prisma/client';

const DAY = 24 * 60 * 60 * 1000;

export const TRIAL_DAYS = 30;

/** Time for the news of a renewal to arrive before Compete locks. */
export const RENEWAL_DAYS = 1;

/** The user fields that decide Compete access. Not for sending to other users. */
export const COMPETE_SELECT = {
  compete_trial_started_at: true,
  compete_trial_consumed: true,
  compete_subscription_status: true,
  compete_subscription_ends_at: true,
} satisfies Prisma.UserSelect;

type CompeteFields = {
  compete_trial_started_at: Date | null;
  compete_trial_consumed: boolean;
  compete_subscription_status: string;
  compete_subscription_ends_at: Date | null;
};

export type CompeteStatus = {
  active: boolean;
  source: 'subscription' | 'trial' | null;
  trial_available: boolean;
  trial_ends_at: Date | null;
};

/** The paid period is over, so there should be news: a renewal, or the end. */
export const subscriptionNeedsCheck = (user: CompeteFields, now = new Date()) =>
  user.compete_subscription_status === 'active' &&
  user.compete_subscription_ends_at !== null &&
  user.compete_subscription_ends_at <= now;

/** Access belongs to the user, so one trial covers all their rivalries. */
export function competeStatus(
  user: CompeteFields,
  now = new Date()
): CompeteStatus {
  const paidUntil = user.compete_subscription_ends_at;
  const subscribed =
    user.compete_subscription_status === 'active' &&
    (!paidUntil || now.getTime() < paidUntil.getTime() + RENEWAL_DAYS * DAY);
  const startedAt = user.compete_trial_started_at;
  const trialEndsAt = startedAt
    ? new Date(startedAt.getTime() + TRIAL_DAYS * DAY)
    : null;
  const onTrial = trialEndsAt !== null && now < trialEndsAt;

  return {
    active: subscribed || onTrial,
    source: subscribed ? 'subscription' : onTrial ? 'trial' : null,
    trial_available: !subscribed && !startedAt && !user.compete_trial_consumed,
    trial_ends_at: trialEndsAt,
  };
}
