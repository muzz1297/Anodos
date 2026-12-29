// Runs the real API against a throwaway Postgres database.
// Skipped unless TEST_DATABASE_URL is set. See the README.
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createServer, type Server } from 'node:http';
import { after, before, describe, test } from 'node:test';

const databaseUrl = process.env.TEST_DATABASE_URL;

describe('API', { skip: !databaseUrl && 'TEST_DATABASE_URL is not set' }, () => {
  let baseUrl = '';
  let server: Server;
  let prisma: typeof import('../src/app').prisma;
  let mailServer: Server;
  const emails: { to: string; from: string; text: string }[] = [];
  let counter = 0;
  const runId = Date.now().toString(36);

  before(async () => {
    process.env.DATABASE_URL = databaseUrl;
    process.env.DIRECT_URL = databaseUrl;
    process.env.JWT_SECRET = 'test-secret';

    // Stands in for the Resend API, so the real client is tested.
    mailServer = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        emails.push(JSON.parse(body));
        res.setHeader('Content-Type', 'application/json');
        res.end('{"id":"test"}');
      });
    }).listen(0);
    await new Promise((resolve) => mailServer.once('listening', resolve));
    process.env.RESEND_BASE_URL = `http://127.0.0.1:${
      (mailServer.address() as AddressInfo).port
    }`;
    process.env.RESEND_API_KEY = 'test';
    process.env.EMAIL_FROM = 'ANODOS <no-reply@test.dev>';
    process.env.EMAIL_TO_CONSOLE = 'false';

    process.env.SUPABASE_URL = 'http://localhost:1';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test';

    const { app, prisma: client } = require('../src/app') as typeof import('../src/app');
    prisma = client;

    for (const [exercise_id, is_bodyweight] of [
      ['bench-press', false],
      ['push-ups', true],
    ] as const) {
      await prisma.exercise.upsert({
        where: { exercise_id },
        update: {},
        create: {
          exercise_id,
          name: exercise_id,
          muscle_group: 'Chest',
          is_bodyweight,
        },
      });
    }

    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(async () => {
    server?.close();
    mailServer?.close();
    await prisma?.$disconnect();
  });

  const call = async (
    method: string,
    path: string,
    { token, body }: { token?: string; body?: unknown } = {}
  ) => {
    const response = await fetch(baseUrl + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });

    return { status: response.status, data: (await response.json()) as any };
  };

  const PASSWORD = 'correct horse';

  const register = async (extra: object = {}) => {
    const username = `u${runId}${counter++}`;
    const email = `${username}@test.dev`;
    const { status, data } = await call('POST', '/api/auth/register', {
      body: {
        email,
        username,
        password: PASSWORD,
        terms_accepted: true,
        terms_version: '1.0',
        ...extra,
      },
    });
    assert.equal(status, 201, JSON.stringify(data));

    return { email, token: data.token as string, user: data.user };
  };

  const login = (email: string, password: unknown = PASSWORD) =>
    call('POST', '/api/auth/login', { body: { email, password } });

  const workout = (client_id: string, exercises: object[]) => ({
    client_id,
    workout_type: 'Push',
    unit_preference: 'kg',
    started_at: '2026-01-01T10:00:00Z',
    completed_at: '2026-01-01T11:00:00Z',
    exercises,
  });

  const set = (weight: number | null, reps: number) => ({
    weight,
    reps,
    isCompleted: true,
  });

  test('login and register never return secrets', async () => {
    const { email, user } = await register();
    const { status, data } = await login(email);

    assert.equal(status, 200);
    for (const returned of [user, data.user]) {
      for (const field of [
        'password_hash',
        'password_reset_token_hash',
        'password_reset_expires_at',
        'session_version',
      ]) {
        assert.ok(!(field in returned), `${field} was returned`);
      }
    }
  });

  test('a non-text password is a 400, not a crash', async () => {
    const { email } = await register();
    assert.equal((await login(email, 12345678)).status, 400);
  });

  test('repeated wrong passwords are blocked', async () => {
    const { email } = await register();
    for (let i = 0; i < 10; i++) {
      assert.equal((await login(email, 'wrong password')).status, 401);
    }
    assert.equal((await login(email)).status, 429);

    // Another account on the same network is not affected.
    const other = await register();
    assert.equal((await login(other.email)).status, 200);
  });

  test('an expired token tells the app to log out', async () => {
    const { status, data } = await call('GET', '/api/auth/me', {
      token: 'not-a-valid-token',
    });
    assert.equal(status, 401);
    assert.equal(data.code, 'SESSION_INVALID');
  });

  test('logout ends the session on the server', async () => {
    const { token } = await register();
    assert.equal(
      (await call('POST', '/api/auth/logout', { token })).status,
      200
    );
    assert.equal((await call('GET', '/api/auth/me', { token })).status, 401);
  });

  test('changing the password logs out other devices only', async () => {
    const { email, token } = await register();
    const other = (await login(email)).data.token;

    const change = await call('PATCH', '/api/auth/change-password', {
      token,
      body: { currentPassword: PASSWORD, newPassword: 'a new password' },
    });
    assert.equal(change.status, 200);
    assert.equal((await call('GET', '/api/auth/me', { token })).status, 200);
    assert.equal(
      (await call('GET', '/api/auth/me', { token: other })).status,
      401
    );
  });

  const requestCode = async (email: string) => {
    const before = emails.length;
    const { status, data } = await call('POST', '/api/auth/forgot-password', {
      body: { email },
    });
    // The email is sent after the answer.
    for (let i = 0; i < 40 && emails.length === before; i++) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    return { status, data, email: emails.slice(before)[0] };
  };

  const codeIn = (email: { text: string }) =>
    email.text.match(/code is (\S+)/)![1];

  const resetPassword = (email: string, code: string, newPassword: unknown) =>
    call('POST', '/api/auth/reset-password', {
      body: { email, code, newPassword },
    });

  test('a forgotten password can be reset once', async () => {
    const { email, token } = await register();
    // The user tried until the login was blocked.
    for (let i = 0; i < 11; i++) await login(email, 'wrong password');
    assert.equal((await login(email)).status, 429);

    const sent = await requestCode(email);
    assert.equal(sent.status, 200);
    assert.equal(sent.email.to, email);
    assert.equal(sent.email.from, 'ANODOS <no-reply@test.dev>');

    const code = codeIn(sent.email);
    assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    assert.equal((await resetPassword(email, code, 'short')).status, 400);
    assert.equal(
      (await resetPassword(email, 'AAAA-AAAA', 'brand new pass')).status,
      400
    );

    // Typed in lower case without the dash; two taps use it once.
    const typed = code.replace('-', '').toLowerCase();
    const results = await Promise.all([
      resetPassword(email, typed, 'brand new pass'),
      resetPassword(email, typed, 'brand new pass'),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 400]);

    assert.equal((await login(email, 'brand new pass')).status, 200);
    assert.equal((await login(email)).status, 401);
    assert.equal((await call('GET', '/api/auth/me', { token })).status, 401);
  });

  test('reset codes expire, are replaced, and only fit their account', async () => {
    const [user, other] = [await register(), await register()];
    const first = codeIn((await requestCode(user.email)).email);
    const second = codeIn((await requestCode(user.email)).email);
    const reset = (email: string, code: string) =>
      resetPassword(email, code, 'brand new pass').then((r) => r.status);

    assert.equal(await reset(user.email, first), 400);
    assert.equal(await reset(other.email, second), 400);

    await prisma.user.update({
      where: { id: user.user.id },
      data: { password_reset_expires_at: new Date(Date.now() - 1000) },
    });
    assert.equal(await reset(user.email, second), 400);

    const stored = await prisma.user.findUniqueOrThrow({
      where: { id: user.user.id },
    });
    assert.ok(!stored.password_reset_token_hash!.includes(second.slice(0, 4)));
  });

  test('changing the password cancels a pending reset code', async () => {
    const { email, token } = await register();
    const code = codeIn((await requestCode(email)).email);
    await call('PATCH', '/api/auth/change-password', {
      token,
      body: { currentPassword: PASSWORD, newPassword: 'a new password' },
    });
    assert.equal((await resetPassword(email, code, 'attacker pass')).status, 400);
  });

  test('forgot password does not reveal accounts or flood inboxes', async () => {
    const { email } = await register();
    const known = await requestCode(email);
    const unknown = await requestCode(`nobody${runId}@test.dev`);

    assert.deepEqual(known.data, unknown.data);
    assert.equal(known.status, unknown.status);
    assert.equal(unknown.email, undefined);

    await requestCode(email);
    await requestCode(email);
    assert.equal((await requestCode(email)).status, 429);
  });

  test('without email settings the user is told', async () => {
    const { email } = await register();
    delete process.env.RESEND_API_KEY;
    const { status } = await requestCode(email);
    process.env.RESEND_API_KEY = 'test';
    assert.equal(status, 503);
  });

  test('expired sessions are not listed as active', async () => {
    const { email, token, user } = await register();
    await login(email);
    await prisma.deviceSession.updateMany({
      where: { user_id: user.id },
      data: { created_at: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) },
    });
    await login(email);

    const { data } = await call('GET', '/api/auth/sessions', { token });
    assert.equal(data.sessions.length, 1);
  });

  test('syncing saves the workout once and keeps the best record', async () => {
    const { token } = await register();
    const body = workout(`${runId}-sync`, [
      { exerciseId: 'bench-press', sets: [set(100, 5), set(100, 8), set(90, 12)] },
      { exerciseId: 'push-ups', sets: [set(null, 30)] },
    ]);

    // The app retries while the first request is still running.
    const results = await Promise.all([
      call('POST', '/api/workouts/sync', { token, body }),
      call('POST', '/api/workouts/sync', { token, body }),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 201]);

    const history = await call('GET', '/api/workouts/history', { token });
    assert.equal(history.data.total, 1);
    assert.equal(history.data.workouts[0].exercises[0].sets.length, 3);

    const lighter = workout(`${runId}-sync2`, [
      { exerciseId: 'bench-press', sets: [set(95, 20)] },
    ]);
    await call('POST', '/api/workouts/sync', { token, body: lighter });

    const { data } = await call('GET', '/api/personal-records', { token });
    const records = Object.fromEntries(
      data.records.map((r: any) => [r.exercise_id, [r.weight, r.reps]])
    );
    assert.deepEqual(records, { 'bench-press': [100, 8], 'push-ups': [0, 30] });
  });

  test('invalid workouts are a 400 with a reason', async () => {
    const { token } = await register();
    for (const exercises of [
      [{ exerciseId: 'bench-press', sets: [set(100, 5.5)] }],
      [{ exerciseId: 'no-such-exercise', sets: [set(100, 5)] }],
    ]) {
      const { status } = await call('POST', '/api/workouts/sync', {
        token,
        body: workout(`${runId}-bad`, exercises),
      });
      assert.equal(status, 400);
    }
  });

  test('history pages and the summary covers everything', async () => {
    const { token, user } = await register();
    await prisma.workoutSession.createMany({
      data: Array.from({ length: 60 }, (_, day) => ({
        user_id: user.id,
        workout_type: 'Push',
        started_at: new Date(2026, 0, day + 1, 10),
        completed_at: new Date(2026, 0, day + 1, 11),
      })),
    });

    const first = await call('GET', '/api/workouts/history', { token });
    const second = await call('GET', '/api/workouts/history?offset=50', {
      token,
    });
    const summary = await call('GET', '/api/workouts/summary', { token });

    assert.equal(first.data.workouts.length, 50);
    assert.equal(second.data.workouts.length, 10);
    assert.equal(first.data.total, 60);
    assert.equal(summary.data.total, 60);
    assert.equal(summary.data.completed_at.length, 60);
  });

  test('an ignored request can be answered later by the person who ignored it', async () => {
    const [sender, receiver] = [await register(), await register()];
    const add = (from: typeof sender, to: typeof sender) =>
      call('POST', '/api/friends/requests', {
        token: from.token,
        body: { targetUserId: to.user.id },
      });
    const relationship = async (from: typeof sender, to: typeof sender) =>
      (
        await call('GET', `/api/friends/search?q=${to.user.username}`, {
          token: from.token,
        })
      ).data.users[0].relationship;
    const respond = (who: typeof sender, id: string, action: string) =>
      call('PATCH', `/api/friends/requests/${id}/respond`, {
        token: who.token,
        body: { action },
      });

    const { data } = await add(sender, receiver);
    await respond(receiver, data.request.id, 'REJECT');

    // The sender can't ask again and isn't told.
    assert.equal((await add(sender, receiver)).status, 409);
    assert.equal(await relationship(sender, receiver), 'SENT');
    const sent = await call('GET', '/api/friends/requests/sent', {
      token: sender.token,
    });
    assert.equal(sent.data.requests[0].status, 'PENDING');

    // The receiver changes their mind.
    assert.equal(await relationship(receiver, sender), 'NONE');
    const again = await add(receiver, sender);
    assert.equal(again.status, 201);
    assert.equal(
      (await respond(sender, again.data.request.id, 'ACCEPT')).status,
      200
    );
    assert.equal(await relationship(sender, receiver), 'FRIENDS');
  });

  const befriend = async (
    from: Awaited<ReturnType<typeof register>>,
    to: Awaited<ReturnType<typeof register>>
  ) => {
    const { data } = await call('POST', '/api/friends/requests', {
      token: from.token,
      body: { targetUserId: to.user.id },
    });
    await call('PATCH', `/api/friends/requests/${data.request.id}/respond`, {
      token: to.token,
      body: { action: 'ACCEPT' },
    });
  };

  const trainDaysAgo = (userId: string, ...daysAgo: number[]) =>
    prisma.workoutSession.createMany({
      data: daysAgo.map((days) => {
        const date = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        return {
          user_id: userId,
          workout_type: 'Push',
          started_at: date,
          completed_at: date,
        };
      }),
    });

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

  test('errors outside a route are JSON', async () => {
    const { token } = await register();
    assert.equal((await call('GET', '/nope')).status, 404);
    assert.equal(
      (await call('POST', '/api/auth/login', { body: '{broken' })).status,
      400
    );

    const form = new FormData();
    form.append('photo', new Blob(['x'], { type: 'text/plain' }), 'x.txt');
    const upload = await fetch(`${baseUrl}/api/auth/profile-photo`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    assert.equal(upload.status, 400);
    assert.match(((await upload.json()) as any).error, /Only JPG/);
  });
});
