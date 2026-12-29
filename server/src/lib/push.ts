import type { PrismaClient } from '@prisma/client';

export type PushMessage = {
  title: string;
  body: string;
  /** The screen that opens on a tap, and the Android category it belongs to. */
  screen: 'FRIENDS' | 'CHALLENGES';
};

type ExpoResult = {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
};

const RECEIPT_DELAY_MS = 15 * 60 * 1000;

export const isExpoPushToken = (value: unknown): value is string =>
  typeof value === 'string' && /^Expo(nent)?PushToken\[[^\]\s]+\]$/.test(value);

async function askExpo(path: string, body: object) {
  const url = process.env.EXPO_PUSH_URL || 'https://exp.host/--/api/v2/push';
  const accessToken = process.env.EXPO_ACCESS_TOKEN;
  const response = await fetch(`${url}/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) throw new Error(`Expo answered ${response.status}`);

  return ((await response.json()) as { data: any }).data;
}

/**
 * Notifies a user on every phone where they are logged in. Never throws, so
 * callers don't have to wait for it: a failed notification must not fail the
 * request that caused it.
 */
export async function sendPush(
  db: PrismaClient,
  userId: string,
  activeSince: Date,
  { title, body, screen }: PushMessage
): Promise<void> {
  // A phone the app was removed from. Anything else is worth a log line.
  const handleResult = async (token: string, result: ExpoResult) => {
    if (result.status === 'ok') return;

    if (result.details?.error === 'DeviceNotRegistered') {
      await db.pushToken.deleteMany({ where: { expo_push_token: token } });
    } else {
      console.error('Push notification error:', result.message);
    }
  };

  try {
    const tokens = await db.pushToken.findMany({
      where: {
        user_id: userId,
        // Logging out must stop notifications, however the session ended.
        session: { revoked_at: null, last_active: { gt: activeSince } },
      },
      // Expo takes at most 100 messages at a time.
      take: 100,
      orderBy: { updated_at: 'desc' },
    });

    if (tokens.length === 0) return;

    const tickets: ExpoResult[] = await askExpo(
      'send',
      tokens.map(({ expo_push_token }) => ({
        to: expo_push_token,
        title,
        body,
        data: { screen },
        channelId: screen.toLowerCase(),
        sound: 'default',
        priority: 'high',
      }))
    );
    const tokenByReceipt = new Map<string, string>();

    for (const [index, ticket] of tickets.entries()) {
      const token = tokens[index].expo_push_token;
      await handleResult(token, ticket);
      if (ticket.id) tokenByReceipt.set(ticket.id, token);
    }

    if (tokenByReceipt.size === 0) return;

    // Whether Google or Apple accepted it is only known later.
    setTimeout(async () => {
      try {
        const receipts: Record<string, ExpoResult> = await askExpo(
          'getReceipts',
          { ids: [...tokenByReceipt.keys()] }
        );

        for (const [id, receipt] of Object.entries(receipts)) {
          await handleResult(tokenByReceipt.get(id)!, receipt);
        }
      } catch (error) {
        console.error('Push receipt error:', error);
      }
    }, RECEIPT_DELAY_MS).unref();
  } catch (error) {
    console.error('Push notification error:', error);
  }
}
