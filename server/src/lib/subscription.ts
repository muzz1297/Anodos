import { createHash, timingSafeEqual } from 'crypto';
import type { PrismaClient } from '@prisma/client';

// Google charges the user and RevenueCat keeps track of it. Its API is the only
// source for who has paid: nothing the app or a webhook claims is believed.

export const canCheckSubscriptions = () =>
  Boolean(
    process.env.REVENUECAT_SECRET_KEY && process.env.REVENUECAT_PROJECT_ID
  );

type Entitlements = { items: { expires_at: number | null }[] };

/** Null without a subscription. The project only sells Compete. */
async function findSubscription(
  userId: string
): Promise<{ ends_at: Date | null } | null> {
  const api = process.env.REVENUECAT_API_URL ?? 'https://api.revenuecat.com/v2';
  const response = await fetch(
    `${api}/projects/${process.env.REVENUECAT_PROJECT_ID}/customers/${userId}/active_entitlements`,
    {
      headers: { Authorization: `Bearer ${process.env.REVENUECAT_SECRET_KEY}` },
      signal: AbortSignal.timeout(10_000),
    }
  );

  // RevenueCat has never heard of them, so they have never bought anything.
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`RevenueCat answered with ${response.status}`);
  }

  const { items } = (await response.json()) as Entitlements;
  if (items.length === 0) return null;

  const ends = items.map(({ expires_at }) => expires_at ?? Infinity);
  const latest = Math.max(...ends);

  return {
    ends_at:
      latest === Infinity
        ? null
        : // Still active after its end, for example while Google retries a
          // payment. Look again tomorrow.
          new Date(Math.max(latest, Date.now() + 24 * 60 * 60 * 1000)),
  };
}

/** Saves what RevenueCat knows about this user right now. */
export async function refreshSubscription(db: PrismaClient, userId: string) {
  const subscription = await findSubscription(userId);

  await db.user.updateMany({
    where: { id: userId },
    data: {
      compete_subscription_status: subscription ? 'active' : 'none',
      compete_subscription_ends_at: subscription?.ends_at ?? null,
    },
  });
}

/** The webhook sends the password that was typed in on RevenueCat's website. */
export function isFromRevenueCat(authorization: string | undefined) {
  const expected = process.env.REVENUECAT_WEBHOOK_AUTH;
  if (!expected || !authorization) return false;

  const hash = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(hash(authorization), hash(expected));
}

/** Everyone a webhook event is about. A transfer is about two accounts. */
export function customersIn(event: any): string[] {
  const ids = [
    event?.app_user_id,
    event?.original_app_user_id,
    event?.aliases,
    event?.transferred_from,
    event?.transferred_to,
  ].flat();

  return [...new Set(ids.filter((id): id is string => typeof id === 'string'))];
}
