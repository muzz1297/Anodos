import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  baseUrl,
  billing,
  call,
  describeApi,
  prisma,
  register,
  WEBHOOK_AUTH,
} from './helpers';

const DAY = 24 * 60 * 60 * 1000;
const inDays = (days: number) => Date.now() + days * DAY;

const webhook = async (event: object, authorization?: string) =>
  (
    await fetch(`${baseUrl}/api/webhooks/revenuecat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authorization ? { Authorization: authorization } : {}),
      },
      body: JSON.stringify({ api_version: '1.0', event }),
    })
  ).status;

describeApi('Subscription API', () => {
  const compete = async (token: string) =>
    (await call('GET', '/api/auth/me', { token })).data.user.compete;
  const refresh = (token: string) =>
    call('POST', '/api/compete/subscription/refresh', { token });

  test('buying unlocks Compete, and only when RevenueCat confirms it', async () => {
    const { token, user } = await register();

    // Never bought anything.
    assert.equal((await refresh(token)).data.compete.active, false);

    billing.set(user.id, [inDays(30)]);
    const { status, data } = await refresh(token);
    assert.equal(status, 200);
    assert.equal(data.compete.source, 'subscription');
    assert.equal((await compete(token)).active, true);

    // It leaves the free month alone.
    const trial = await call('POST', '/api/compete/trial', { token });
    assert.equal(trial.status, 409);

    // The internal end date stays on the server.
    const me = (await call('GET', '/api/auth/me', { token })).data.user;
    assert.equal(me.compete_subscription_ends_at, undefined);
  });

  test('an outage changes nothing', async () => {
    const { token, user } = await register();
    billing.set(user.id, [inDays(30)]);
    await refresh(token);

    billing.set(user.id, 500);
    assert.equal((await refresh(token)).status, 502);
    assert.equal((await compete(token)).active, true);
    // RevenueCat has to send it again.
    assert.equal(await webhook({ app_user_id: user.id }, WEBHOOK_AUTH), 500);
    assert.equal((await compete(token)).active, true);
  });

  test('webhooks need the password and never decide themselves', async () => {
    const { token, user } = await register();
    const purchase = { type: 'INITIAL_PURCHASE', app_user_id: user.id };

    billing.set(user.id, [inDays(30)]);
    assert.equal(await webhook(purchase), 401);
    assert.equal(await webhook(purchase, 'wrong'), 401);
    assert.equal((await compete(token)).active, false);

    assert.equal(await webhook(purchase, WEBHOOK_AUTH), 200);
    assert.equal((await compete(token)).active, true);

    // Cancelled, but paid until the end of the month.
    const cancelled = { type: 'CANCELLATION', app_user_id: user.id };
    assert.equal(await webhook(cancelled, WEBHOOK_AUTH), 200);
    assert.equal((await compete(token)).active, true);

    billing.set(user.id, []);
    const expired = { type: 'EXPIRATION', app_user_id: user.id };
    assert.equal(await webhook(expired, WEBHOOK_AUTH), 200);
    assert.equal((await compete(token)).active, false);

    // RevenueCat's test button, and events about nobody.
    for (const event of [{ type: 'TEST', app_user_id: 'x' }, {}]) {
      assert.equal(await webhook(event, WEBHOOK_AUTH), 200);
    }
  });

  test('restoring on another account moves the subscription', async () => {
    const [from, to] = [await register(), await register()];
    billing.set(from.user.id, [inDays(30)]);
    await refresh(from.token);

    billing.set(from.user.id, []);
    billing.set(to.user.id, [inDays(30)]);
    const transfer = {
      type: 'TRANSFER',
      transferred_from: [from.user.id],
      transferred_to: [to.user.id],
    };
    assert.equal(await webhook(transfer, WEBHOOK_AUTH), 200);
    assert.equal((await compete(from.token)).active, false);
    assert.equal((await compete(to.token)).active, true);
  });

  test('a missed webhook is made up for when the app is used', async () => {
    const { token, user } = await register();
    const saved = async () =>
      (
        await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
      ).compete_subscription_ends_at;
    const endedDaysAgo = (days: number) =>
      prisma.user.update({
        where: { id: user.id },
        data: {
          compete_subscription_status: 'active',
          compete_subscription_ends_at: new Date(inDays(-days)),
        },
      });
    const until = async (done: () => Promise<boolean>) => {
      for (let i = 0; i < 100 && !(await done()); i++) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      assert.ok(await done());
    };

    // Renewed: found out before the extra day is over.
    await endedDaysAgo(0.5);
    billing.set(user.id, [inDays(30)]);
    assert.equal((await compete(token)).active, true);
    await until(async () => (await saved())!.getTime() > inDays(29));

    // Google is still trying to charge. Access stays while RevenueCat says so.
    await endedDaysAgo(3);
    billing.set(user.id, [inDays(-3)]);
    await compete(token);
    await until(async () => (await compete(token)).active);

    // Over.
    await endedDaysAgo(0.5);
    billing.set(user.id, []);
    await compete(token);
    await until(async () => !(await compete(token)).active);
    assert.equal((await compete(token)).trial_available, true);
  });

  test('a free month can start after a subscription that ended unnoticed', async () => {
    const { token, user } = await register();
    await prisma.user.update({
      where: { id: user.id },
      data: {
        compete_subscription_status: 'active',
        compete_subscription_ends_at: new Date(inDays(-2)),
      },
    });
    const { status } = await call('POST', '/api/compete/trial', { token });
    assert.equal(status, 201);
  });

  test('Compete without an end date never needs checking', async () => {
    const { token, user } = await register();
    billing.set(user.id, [inDays(5), null]);
    assert.equal((await refresh(token)).data.compete.active, true);
    const saved = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    assert.equal(saved.compete_subscription_ends_at, null);
  });
});
