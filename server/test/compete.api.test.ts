import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  befriend,
  call,
  describeApi,
  PASSWORD,
  prisma,
  register,
  runId,
  set,
  trainDaysAgo,
  workout,
} from './helpers';

describeApi('Compete API', () => {
  test('rest days start the streak and later changes wait for Monday', async () => {
    const { token, user } = await register();
    const get = (path: string) => call('GET', path, { token });
    const choose = (rest_days: unknown) =>
      call('PATCH', '/api/auth/rest-days', { token, body: { rest_days } });
    // The only day missed is two days ago.
    const weekday = (daysAgo: number) =>
      (new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).getUTCDay() + 6) % 7;
    await trainDaysAgo(user.id, 0, 1, 3);

    assert.equal((await get('/api/auth/me')).data.user.rest_days, null);
    assert.equal((await get('/api/workouts/summary')).data.streak_days, null);
    assert.equal((await choose([])).status, 400);

    const first = await choose([weekday(2)]);
    assert.deepEqual(first.data, {
      rest_days: [weekday(2)],
      next_rest_days: null,
    });
    assert.equal((await get('/api/workouts/summary')).data.streak_days, 3);

    // The new plan would have broken the streak two days ago.
    const change = await choose([weekday(4)]);
    assert.deepEqual(change.data.rest_days, [weekday(2)]);
    assert.deepEqual(change.data.next_rest_days.days, [weekday(4)]);
    const start = new Date(change.data.next_rest_days.starts_on);
    assert.equal(start.getUTCDay(), 1);
    assert.ok(start.getTime() > Date.now());
    assert.equal((await get('/api/workouts/summary')).data.streak_days, 3);

    // Going back cancels it.
    await choose([weekday(2)]);
    const me = (await get('/api/auth/me')).data.user;
    assert.equal(me.next_rest_days, null);
    assert.equal(me.rest_day_plans, undefined);
  });

  test('rest days can be chosen while registering', async () => {
    const { token } = await register({ rest_days: [6, 2] });
    const { data } = await call('GET', '/api/auth/me', { token });
    assert.deepEqual(data.user.rest_days, [2, 6]);

    const bad = await call('POST', '/api/auth/register', {
      body: {
        email: `bad${runId}@test.dev`,
        username: `bad${runId}`,
        password: PASSWORD,
        terms_accepted: true,
        terms_version: '1.0',
        rest_days: [],
      },
    });
    assert.equal(bad.status, 400);
  });

  test('challenges between friends', async () => {
    const [me, rival, stranger] = [
      await register(),
      await register(),
      await register(),
    ];
    await befriend(me, rival);

    const send = (from: typeof me, to: typeof me, body: object) =>
      call('POST', `/api/rivalry/${to.user.unique_id}/challenges`, {
        token: from.token,
        body,
      });
    const act = (who: typeof me, id: string, action: string) =>
      call('PATCH', `/api/challenges/${id}`, {
        token: who.token,
        body: { action },
      }).then((r) => r.status);
    const list = async (who: typeof me) =>
      (await call('GET', '/api/challenges', { token: who.token })).data
        .challenges;
    const week = { metric: 'TRAINING_DAYS', days: 7 };

    // Both need Compete, and must be friends.
    assert.equal((await send(me, rival, week)).status, 403);
    for (const who of [me, rival, stranger]) {
      await call('POST', '/api/compete/trial', { token: who.token });
    }
    assert.equal((await send(me, stranger, week)).status, 403);
    assert.equal((await send(me, rival, { ...week, days: 8 })).status, 400);
    assert.equal((await send(me, rival, { ...week, metric: 'X' })).status, 400);

    // Both send the same challenge at once: only one is created.
    const both = await Promise.all([
      send(me, rival, week),
      send(rival, me, week),
    ]);
    assert.deepEqual(both.map((r) => r.status).sort(), [201, 409]);
    const [from, to] = both[0].status === 201 ? [me, rival] : [rival, me];
    const { id } = both.find((r) => r.status === 201)!.data.challenge;

    // Only the invited person can answer.
    assert.equal(await act(stranger, id, 'ACCEPT'), 404);
    assert.equal(await act(from, id, 'ACCEPT'), 409);
    assert.equal(await act(from, id, 'DECLINE'), 409);
    assert.equal(await act(to, id, 'WITHDRAW'), 409);
    assert.equal(await act(to, id, 'ACCEPT'), 200);
    assert.equal(await act(to, id, 'DECLINE'), 409);
    assert.equal((await list(me))[0].phase, 'UPCOMING');
    assert.equal((await list(me))[0].scores, null);
    assert.equal((await send(me, rival, week)).status, 409);

    // Pretend it started two days ago.
    const today = new Date(new Date().toISOString().slice(0, 10));
    const day = (offset: number) =>
      new Date(today.getTime() + offset * 24 * 60 * 60 * 1000);
    await prisma.challenge.update({
      where: { id },
      data: { first_day: day(-2), last_day: day(4) },
    });
    await trainDaysAgo(me.user.id, 0, 0, 1, 5);
    await trainDaysAgo(rival.user.id, 2);

    // It keeps running when a trial ends.
    await prisma.user.update({
      where: { id: me.user.id },
      data: { compete_trial_started_at: day(-40) },
    });
    const [mine] = await list(me);
    assert.equal(mine.phase, 'ACTIVE');
    assert.equal(mine.days_left, 5);
    assert.deepEqual(mine.scores, { mine: 2, rival: 1 });
    assert.deepEqual((await list(rival))[0].scores, { mine: 1, rival: 2 });
    assert.deepEqual(await list(stranger), []);
    assert.ok(!JSON.stringify(mine).includes(rival.user.id));
    assert.equal((await send(me, rival, { metric: 'REPS', days: 7 })).status, 403);

    // Leaving ends it for both.
    assert.equal(await act(rival, id, 'LEAVE'), 200);
    assert.equal(await act(me, id, 'LEAVE'), 409);
    assert.equal((await list(me))[0].phase, 'LEFT');
    assert.equal((await list(me))[0].left_by_me, false);
  });

  test('challenges can be declined or withdrawn, and end', async () => {
    const [me, rival] = [await register(), await register()];
    await befriend(me, rival);
    for (const who of [me, rival]) {
      await call('POST', '/api/compete/trial', { token: who.token });
    }
    const send = async (metric: string) =>
      (
        await call('POST', `/api/rivalry/${rival.user.unique_id}/challenges`, {
          token: me.token,
          body: { metric, days: 14 },
        })
      ).data.challenge.id;
    const act = (who: typeof me, id: string, action: string) =>
      call('PATCH', `/api/challenges/${id}`, {
        token: who.token,
        body: { action },
      }).then((r) => r.status);
    const list = async (who: typeof me) =>
      (await call('GET', '/api/challenges', { token: who.token })).data
        .challenges;
    const options = async () =>
      (
        await call('GET', `/api/rivalry/${me.user.unique_id}/challenges`, {
          token: rival.token,
        })
      ).data.open_metrics;

    const declined = await send('REPS');
    assert.deepEqual(await options(), ['REPS']);
    assert.equal(await act(rival, declined, 'DECLINE'), 200);
    assert.deepEqual(await options(), []);
    assert.equal((await list(me))[0].phase, 'DECLINED');
    assert.deepEqual(await list(rival), []);

    assert.equal(await act(me, await send('REPS'), 'WITHDRAW'), 200);
    assert.deepEqual(await list(rival), []);

    // An old challenge can't be left to avoid losing it.
    const ended = await send('VOLUME');
    await act(rival, ended, 'ACCEPT');
    const old = new Date('2026-01-14');
    await prisma.challenge.update({
      where: { id: ended },
      data: { first_day: new Date('2026-01-01'), last_day: old },
    });
    assert.equal(await act(rival, ended, 'LEAVE'), 409);
    const finished = (await list(me)).find((c: any) => c.id === ended);
    assert.equal(finished.phase, 'FINISHED');
    assert.deepEqual(await options(), []);
  });

  test('consistency battle and leaderboard', async () => {
    const [me, rival, locked, stranger] = [
      await register(),
      await register(),
      await register(),
      await register(),
    ];
    await befriend(me, rival);
    await befriend(locked, me);
    await trainDaysAgo(me.user.id, 0, 0, 2, 45);
    await trainDaysAgo(rival.user.id, 0, 1, 2);
    await trainDaysAgo(stranger.user.id, 0, 1, 2, 3);

    const get = (path: string) => call('GET', path, { token: me.token });
    const battle = (who: typeof me) =>
      get(`/api/rivalry/${who.user.unique_id}/consistency?tz=Asia/Kolkata`);

    assert.equal((await get('/api/leaderboard')).status, 403);
    assert.equal((await battle(rival)).status, 403);

    for (const who of [me, rival, stranger]) {
      await call('POST', '/api/compete/trial', { token: who.token });
    }
    await call('POST', '/api/workouts/sync', {
      token: rival.token,
      body: {
        ...workout(`${runId}-board`, [
          { exerciseId: 'push-ups', sets: [set(null, 10)] },
        ]),
        started_at: new Date(Date.now() - 60 * 60 * 1000),
        completed_at: new Date(),
      },
    });

    const { status, data } = await battle(rival);
    assert.equal(status, 200);
    assert.equal(data.currentUser.days_last_30, 2);
    assert.equal(data.rival.days_last_30, 3);

    assert.equal((await battle(locked)).status, 403);
    assert.equal((await battle(stranger)).status, 403);
    assert.equal((await battle(me)).status, 400);

    const board = (await get('/api/leaderboard?tz=Asia/Kolkata')).data;
    assert.deepEqual(
      board.players.map((player: any) => [
        player.username,
        player.is_me,
        player.days_last_30,
        player.records_last_30,
      ]),
      [
        [me.user.username, true, 2, 0],
        [rival.user.username, false, 3, 1],
      ]
    );
    assert.equal(board.friends_without_compete, 1);
    assert.ok(!JSON.stringify(board).includes('compete_trial'));
  });

  test('both rivals need Compete, and the trial can be used once', async () => {
    const [me, rival] = [await register(), await register()];
    await befriend(me, rival);

    const startTrial = (who: typeof me) =>
      call('POST', '/api/compete/trial', { token: who.token });
    const status = async (who: typeof me) =>
      (await call('GET', '/api/auth/me', { token: who.token })).data.user
        .compete;
    const battle = async () =>
      (
        await call('GET', `/api/rivalry/${rival.user.unique_id}/pr-battles`, {
          token: me.token,
        })
      ).status;
    const friend = async () =>
      (await call('GET', '/api/friends', { token: me.token })).data.friends[0];

    assert.equal((await status(me)).trial_available, true);
    assert.equal(await battle(), 403);

    // Two quick taps start one trial.
    const taps = await Promise.all([startTrial(me), startTrial(me)]);
    assert.deepEqual(taps.map((tap) => tap.status).sort(), [201, 409]);
    assert.equal((await status(me)).source, 'trial');
    assert.equal(await battle(), 403);
    assert.deepEqual((await friend()).competeAccess, {
      currentUser: true,
      friend: false,
    });

    await startTrial(rival);
    assert.equal(await battle(), 200);
    assert.ok(
      !Object.keys((await friend()).friend).some((key) =>
        key.startsWith('compete')
      )
    );

    // 31 days later it is over and can't be started again.
    await prisma.user.update({
      where: { id: me.user.id },
      data: {
        compete_trial_started_at: new Date(
          Date.now() - 31 * 24 * 60 * 60 * 1000
        ),
      },
    });
    assert.equal((await status(me)).active, false);
    assert.equal((await status(me)).trial_available, false);
    assert.equal((await startTrial(me)).status, 409);
    assert.equal(await battle(), 403);
  });
});
