import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  call,
  describeApi,
  login,
  prisma,
  pushes,
  register,
  runId,
  trainDaysAgo,
} from './helpers';

describeApi('Push notifications', () => {
  type User = Awaited<ReturnType<typeof register>>;

  const phone = (name: string) => `ExponentPushToken[${runId}${name}]`;

  const addPhone = async (token: string, name: string) => {
    const { status } = await call('POST', '/api/notifications/register-token', {
      token,
      body: { expo_push_token: phone(name), platform: 'android' },
    });
    assert.equal(status, 200);
  };

  /** Notifications are sent after the answer, so give them a moment. */
  const sentDuring = async (action: () => Promise<unknown>) => {
    const before = pushes.length;
    await action();
    await new Promise((resolve) => setTimeout(resolve, 300));
    return pushes
      .slice(before)
      .map(({ to, title, channelId, data }) => ({
        to,
        title,
        channelId,
        screen: data.screen,
      }))
      .sort((a, b) => a.to.localeCompare(b.to));
  };

  const request = (from: User, to: User) =>
    call('POST', '/api/friends/requests', {
      token: from.token,
      body: { targetUserId: to.user.id },
    });

  const answer = (who: User, id: string, action: string) =>
    call('PATCH', `/api/friends/requests/${id}/respond`, {
      token: who.token,
      body: { action },
    });

  test('friend requests and challenges notify the other person', async () => {
    const [me, friend] = [await register(), await register()];
    await addPhone(me.token, 'a-me');
    await addPhone(friend.token, 'a-friend');

    let id = '';
    assert.deepEqual(
      await sentDuring(async () => {
        id = (await request(me, friend)).data.request.id;
      }),
      [
        {
          to: phone('a-friend'),
          title: 'New friend request',
          channelId: 'friends',
          screen: 'FRIENDS',
        },
      ]
    );
    assert.deepEqual(
      await sentDuring(() => answer(friend, id, 'ACCEPT')),
      [
        {
          to: phone('a-me'),
          title: 'Friend request accepted',
          channelId: 'friends',
          screen: 'FRIENDS',
        },
      ]
    );

    for (const who of [me, friend]) {
      await call('POST', '/api/compete/trial', { token: who.token });
    }
    const [invite] = await sentDuring(async () => {
      const { data } = await call(
        'POST',
        `/api/rivalry/${friend.user.unique_id}/challenges`,
        { token: me.token, body: { metric: 'REPS', days: 7 } }
      );
      id = data.challenge.id;
    });
    assert.equal(invite.to, phone('a-friend'));
    assert.equal(invite.title, `${me.user.username} challenges you`);
    assert.equal(invite.screen, 'CHALLENGES');

    const accepted = await sentDuring(() =>
      call('PATCH', `/api/challenges/${id}`, {
        token: friend.token,
        body: { action: 'ACCEPT' },
      })
    );
    assert.deepEqual(accepted.map(({ to, title }) => [to, title]), [
      [phone('a-me'), 'Challenge accepted'],
    ]);
  });

  test('saying no is not announced', async () => {
    const [me, other] = [await register(), await register()];
    await addPhone(me.token, 'n-me');
    const { data } = await request(me, other);
    assert.deepEqual(
      await sentDuring(() => answer(other, data.request.id, 'REJECT')),
      []
    );
  });

  test('only phones that are logged in are notified', async () => {
    const target = await register();
    const phones = {
      active: target.token,
      loggedOut: (await login(target.email)).data.token,
      unused: (await login(target.email)).data.token,
      gone: (await login(target.email)).data.token,
      handedOn: (await login(target.email)).data.token,
    };
    for (const [name, token] of Object.entries(phones)) {
      await addPhone(token, name);
    }

    await call('POST', '/api/auth/logout', { token: phones.loggedOut });
    const { session_id } = await prisma.pushToken.findUniqueOrThrow({
      where: { expo_push_token: phone('unused') },
    });
    await prisma.deviceSession.update({
      where: { session_id: session_id! },
      data: { last_active: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) },
    });
    // Someone else logs in on that phone.
    await addPhone((await register()).token, 'handedOn');

    const requestFromNewUser = async () => request(await register(), target);
    const sent = (await sentDuring(requestFromNewUser)).map(({ to }) => to);
    assert.deepEqual(sent.sort(), [phone('active'), phone('gone')].sort());

    // Expo said the app was removed from it, so it isn't tried again.
    const again = (await sentDuring(requestFromNewUser)).map(({ to }) => to);
    assert.deepEqual(again, [phone('active')]);

    await call('POST', '/api/auth/logout-all', { token: target.token });
    assert.deepEqual(await sentDuring(requestFromNewUser), []);
  });

  test('a made-up phone address is refused', async () => {
    const { token } = await register();
    for (const expo_push_token of ['x', 'ExponentPushToken[]', 5, undefined]) {
      const { status } = await call('POST', '/api/notifications/register-token', {
        token,
        body: { expo_push_token, platform: 'android' },
      });
      assert.equal(status, 400);
    }
  });

  test('both players hear the result once, in the morning', async () => {
    const { sendChallengeResults } =
      require('../src/app') as typeof import('../src/app');
    const [me, rival] = [await register(), await register()];
    await addPhone(me.token, 'r-me');
    await addPhone(rival.token, 'r-rival');

    const DAY = 24 * 60 * 60 * 1000;
    const today = Math.floor(Date.now() / DAY) * DAY;
    // Ended two days ago, so it became final last night.
    await prisma.challenge.create({
      data: {
        creator_id: me.user.id,
        opponent_id: rival.user.id,
        metric: 'TRAINING_DAYS',
        days: 7,
        status: 'ACCEPTED',
        first_day: new Date(today - 8 * DAY),
        last_day: new Date(today - 2 * DAY),
      },
    });
    await trainDaysAgo(me.user.id, 3, 4);
    await trainDaysAgo(rival.user.id, 5);
    await prisma.workoutSession.updateMany({
      where: { user_id: { in: [me.user.id, rival.user.id] } },
      data: { created_at: new Date(today - 3 * DAY) },
    });

    const at = (hour: number) => new Date(today + hour * 60 * 60 * 1000);
    const send = async (hour: number) =>
      (await sentDuring(() => sendChallengeResults(at(hour)))).map(
        ({ to, title }) => [to, title]
      );

    assert.deepEqual(await send(8), []);
    // Two servers at the same moment.
    const results = await sentDuring(() =>
      Promise.all([sendChallengeResults(at(9)), sendChallengeResults(at(9))])
    );
    assert.deepEqual(results.map(({ to, title }) => [to, title]), [
      [phone('r-me'), `You beat ${rival.user.username}! 🏆`],
      [phone('r-rival'), `${me.user.username} won this one`],
    ]);
    assert.deepEqual(await send(10), []);
  });
});
