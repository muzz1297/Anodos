import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  befriend,
  baseUrl,
  call,
  describeApi,
  emails,
  login,
  PASSWORD,
  prisma,
  register,
  runId,
  set,
  workout,
} from './helpers';

describeApi('API', () => {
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

  test('using the app keeps a phone logged in, a month without it does not', async () => {
    const daysAgo = (days: number) =>
      new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const { email, token, user } = await register();
    const lastUsed = (days: number) =>
      prisma.deviceSession.updateMany({
        where: { user_id: user.id },
        data: { created_at: daysAgo(365), last_active: daysAgo(days) },
      });

    // Logged in a year ago. Opening the app starts the month again.
    await lastUsed(29);
    assert.equal((await call('GET', '/api/auth/me', { token })).status, 200);
    const session = await prisma.deviceSession.findFirstOrThrow({
      where: { user_id: user.id },
    });
    assert.ok(session.last_active > daysAgo(1));

    await lastUsed(31);
    // Trying twice: the refused request must not count as using the app.
    for (let attempt = 0; attempt < 2; attempt++) {
      const { status, data } = await call('GET', '/api/auth/me', { token });
      assert.equal(status, 401);
      assert.equal(data.code, 'DEVICE_SESSION_REVOKED');
    }

    const { token: newToken } = (await login(email)).data;
    const { data } = await call('GET', '/api/auth/sessions', { token: newToken });
    assert.equal(data.sessions.length, 1);
  });

  test('a login has no end date of its own', async () => {
    const { email, token } = await register();
    for (const issued of [token, (await login(email)).data.token]) {
      const payload = JSON.parse(
        Buffer.from(issued.split('.')[1], 'base64url').toString()
      );
      assert.equal(payload.exp, undefined);
    }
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

  test('the activity feed only shows what people share', async () => {
    const [me, friend, stranger] = [
      await register(),
      await register(),
      await register(),
    ];
    await befriend(me, friend);

    const feed = async (who: typeof me, query = '') =>
      (await call('GET', `/api/activity${query}`, { token: who.token })).data;
    const share = (who: typeof me, enabled: unknown) =>
      call('PATCH', '/api/auth/activity-sharing', {
        token: who.token,
        body: { enabled },
      });
    let count = 0;
    const train = async (who: typeof me, weight: number, minutesAgo = 0) => {
      const completed = Date.now() - minutesAgo * 60 * 1000;
      const { status } = await call('POST', '/api/workouts/sync', {
        token: who.token,
        body: {
          ...workout(`${runId}-feed${count++}`, [
            {
              exerciseId: 'bench-press',
              sets: [
                set(weight, 5),
                { ...set(weight + 50, 5), isCompleted: false, notes: 'secret' },
              ],
            },
          ]),
          started_at: new Date(completed - 45 * 60 * 1000),
          completed_at: new Date(completed),
        },
      });
      assert.equal(status, 201);
    };

    // Private until it is turned on, and then only from that moment.
    await train(friend, 60);
    assert.deepEqual(await feed(me), {
      sharing: false,
      has_friends: true,
      activity: [],
      next: null,
    });
    assert.equal((await share(friend, 'yes')).status, 400);
    for (const who of [friend, stranger]) await share(who, true);
    assert.equal((await feed(friend)).sharing, true);
    await train(friend, 55);
    await train(friend, 80);
    await train(friend, 90);
    await train(friend, 95, -60);
    await train(stranger, 70);
    // Turning it on again must not hide anything.
    await share(friend, true);

    const { activity } = await feed(me);
    assert.deepEqual(
      activity.map(({ records }: any) =>
        records.map(({ weight, reps }: any) => [weight, reps])
      ),
      // 80 kg is still shown as a record, although it was beaten later.
      [[[90, 5]], [[80, 5]], []]
    );
    assert.equal(activity[0].user.username, friend.user.username);
    assert.equal(activity[0].is_me, false);
    assert.equal(activity[0].exercise_count, 1);
    assert.equal(activity[0].set_count, 1);
    for (const hidden of ['secret', 'email', friend.user.id]) {
      assert.ok(!JSON.stringify(activity).includes(hidden), hidden);
    }

    // Pages join up without gaps or repeats.
    const first = await feed(me, '?limit=2');
    const second = await feed(me, `?limit=2&before=${first.next}`);
    assert.deepEqual([...first.activity, ...second.activity], activity);
    assert.equal(second.next, null);

    // The friend sees their own, and stopping hides everything at once.
    assert.equal((await feed(friend)).activity[0].is_me, true);
    await share(friend, false);
    assert.deepEqual((await feed(me)).activity, []);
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

  test('the privacy policy and support address come from the settings', async () => {
    const page = async () => {
      const response = await fetch(`${baseUrl}/privacy`);
      assert.equal(response.status, 200);
      return response.text();
    };
    const support = async () =>
      (await call('GET', '/api/support')).data.email;

    // Impossible to overlook before publishing.
    assert.match(await page(), /\[SUPPORT_EMAIL is not set\]/);
    assert.match(await page(), /\[OPERATOR_NAME is not set\]/);
    assert.doesNotMatch(await page(), /backups/);
    assert.equal(await support(), null);

    process.env.SUPPORT_EMAIL = 'help@test.dev';
    process.env.OPERATOR_NAME = 'Smith & <Sons>';
    process.env.BACKUP_DAYS = '7';
    const html = await page();
    assert.doesNotMatch(html, /is not set/);
    assert.match(html, /<title>ANODOS Privacy Policy<\/title>/);
    assert.match(html, /href="mailto:help@test.dev"/);
    assert.match(html, /Smith &#38; &#60;Sons&#62;/);
    assert.match(html, /up to 7 days/);
    assert.equal(await support(), 'help@test.dev');
    assert.match(
      await (await fetch(`${baseUrl}/delete-account`)).text(),
      /up to 7 days/
    );
  });
});
