export type CompeteStatus = {
  active: boolean;
  source: 'subscription' | 'trial' | null;
  trial_available: boolean;
  trial_ends_at: string | null;
};

export type CompeteAccess = { currentUser: boolean; friend: boolean };

/** Both people need Compete. Says who is missing it. */
export const rivalryState = (access: CompeteAccess | null) => {
  if (!access?.currentUser) return 'LOCKED';
  return access.friend ? 'ACTIVE' : 'RIVAL LOCKED';
};

export const daysLeft = (endsAt: string) => {
  const days = Math.max(
    0,
    Math.ceil((new Date(endsAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
  );

  return `${days} ${days === 1 ? 'DAY' : 'DAYS'} LEFT`;
};
