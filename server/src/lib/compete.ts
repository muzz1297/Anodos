import type { Prisma } from '@prisma/client';

export const TRIAL_DAYS = 30;

/** The user fields that decide Compete access. Not for sending to other users. */
export const COMPETE_SELECT = {
  compete_trial_started_at: true,
  compete_trial_consumed: true,
  compete_subscription_status: true,
} satisfies Prisma.UserSelect;

type CompeteFields = {
  compete_trial_started_at: Date | null;
  compete_trial_consumed: boolean;
  compete_subscription_status: string;
};

export type CompeteStatus = {
  active: boolean;
  source: 'subscription' | 'trial' | null;
  trial_available: boolean;
  trial_ends_at: Date | null;
};

/** Access belongs to the user, so one trial covers all their rivalries. */
export function competeStatus(
  user: CompeteFields,
  now = new Date()
): CompeteStatus {
  const subscribed = user.compete_subscription_status === 'active';
  const startedAt = user.compete_trial_started_at;
  const trialEndsAt = startedAt
    ? new Date(startedAt.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000)
    : null;
  const onTrial = trialEndsAt !== null && now < trialEndsAt;

  return {
    active: subscribed || onTrial,
    source: subscribed ? 'subscription' : onTrial ? 'trial' : null,
    trial_available: !subscribed && !startedAt && !user.compete_trial_consumed,
    trial_ends_at: trialEndsAt,
  };
}
