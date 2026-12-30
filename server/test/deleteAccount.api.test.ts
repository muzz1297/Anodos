import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  baseUrl,
  befriend,
  call,
  describeApi,
  emails,
  login,
  PASSWORD,
  photos,
  prisma,
  register,
  set,
  storage,
  WEBHOOK_AUTH,
  workout,
} from './helpers';

const page = async (path: string, fields: Record<string, string>) => {
  const response = await fetch(baseUrl + path, {
    method: 'POST',
    body: new URLSearchParams(fields),
  });
  return { status: response.status, html: await response.text() };
};

const exists = async (email: string) =>
  (await prisma.user.count({ where: { email } })) === 1;

const deleteInApp = (token: string, password: unknown = PASSWORD) =>
  call('POST', '/api/auth/delete-account', { token, body: { password } });

describeApi('Account deletion', () => {
  const uploadPhoto = async (token: string) => {
    const form = new FormData();
    form.append('photo', new Blob(['x'], { type: 'image/png' }), 'me.png');
    const { status } = await fetch(`${baseUrl}/api/auth/profile-photo`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    assert.equal(status, 200);
  };
  const photosOf = (id: string) =>
    [...photos].filter((photo) => photo.startsWith(`${id}/`)).length;

  test('deletes everything of that user and nothing of anyone else', async () => {
    const [me, friend, other] = [
      await register(),
      await register(),
      await register(),
    ];
    // One friendship each way around, and one between the others.
    await befriend(me, friend);
    await befriend(other, me);
    await befriend(friend, other);

    for (const { token, user } of [me, friend]) {
      await uploadPhoto(token);
      const { status } = await call('POST', '/api/workouts/sync', {
        token,
        body: workout(`del-${user.id}`, [
          { exerciseId: 'bench-press', sets: [set(100, 5)] },
        ]),
      });
      assert.equal(status, 201);
      await call('PATCH', '/api/auth/rest-days', {
        token,
        body: { rest_days: [6] },
      });
      await prisma.pushToken.create({
        data: {
          user_id: user.id,
          expo_push_token: `ExponentPushToken[${user.id}]`,
          platform: 'android',
        },
      });
    }
    const challenge = (creator_id: string, opponent_id: string) =>
      prisma.challenge.create({
        data: { creator_id, opponent_id, metric: 'REPS', days: 7 },
      });
    await challenge(me.user.id, friend.user.id);
    await challenge(friend.user.id, me.user.id);
    await challenge(friend.user.id, other.user.id);

    await prisma.block.create({
      data: { blocker_id: me.user.id, blocked_id: other.user.id },
    });
    await prisma.report.create({
      data: {
        reporter_id: other.user.id,
        reported_id: me.user.id,
        reason: 'NAME',
      },
    });

    // Every column that points to a user, so a new table can't be forgotten.
    const columns = await prisma.$queryRaw<{ t: string; c: string }[]>`
      select k.conrelid::regclass::text as t, a.attname as c
      from pg_constraint k
      join pg_attribute a on a.attrelid = k.conrelid and a.attnum = any(k.conkey)
      where k.contype = 'f' and k.confrelid = '"User"'::regclass
      union select '"User"', 'id'`;
    const rows = async (id: string) => {
      let total = 0;
      for (const { t, c } of columns) {
        const [{ n }] = await prisma.$queryRawUnsafe<{ n: number }[]>(
          `select count(*)::int as n from ${t} where "${c}" = $1`,
          id
        );
        total += n;
      }
      return total;
    };
    const sets = () =>
      prisma.workoutSet.count({
        where: {
          workout_exercise: {
            workout_session: { client_id: `del-${friend.user.id}` },
          },
        },
      });
    const before = await rows(friend.user.id);
    // User, login, 2 friendships, 3 challenges, workout, record, rest days, phone.
    assert.equal(before, 11);
    assert.equal(photosOf(me.user.id), 1);

    assert.equal((await deleteInApp(me.token)).status, 200);

    assert.equal(await rows(me.user.id), 0);
    assert.equal(photosOf(me.user.id), 0);
    // The friend only lost one friendship and two challenges.
    assert.equal(await rows(friend.user.id), before - 3);
    assert.equal(await sets(), 1);
    assert.equal(photosOf(friend.user.id), 1);

    // Logged out, and the friend's screens still work.
    const { status, data } = await call('GET', '/api/auth/me', {
      token: me.token,
    });
    assert.equal(status, 401);
    assert.equal(data.code, 'SESSION_REVOKED');
    assert.equal((await login(me.email)).status, 401);
    for (const path of [
      '/api/friends',
      '/api/leaderboard',
      '/api/activity',
      '/api/challenges',
    ]) {
      const { status } = await call('GET', path, { token: friend.token });
      assert.ok([200, 403].includes(status), `${path}: ${status}`);
    }

    // The email address is free again.
    const { user } = await register({ email: me.email });
    assert.notEqual(user.id, me.user.id);
  });

  test('needs the right password', async () => {
    const { token, email } = await register();

    assert.equal((await deleteInApp(token, 'wrong')).status, 401);
    assert.equal((await deleteInApp(token, '')).status, 400);
    assert.equal((await deleteInApp(token, { not: 'text' })).status, 400);
    assert.equal(
      (
        await call('POST', '/api/auth/delete-account', {
          body: { password: PASSWORD },
        })
      ).status,
      401
    );
    assert.equal(await exists(email), true);
  });

  test('keeps the account if the photo cannot be deleted', async () => {
    const { token, email, user } = await register();
    await uploadPhoto(token);

    storage.down = true;
    try {
      assert.equal((await deleteInApp(token)).status, 500);
    } finally {
      storage.down = false;
    }

    assert.equal(await exists(email), true);
    assert.equal((await deleteInApp(token)).status, 200);
    assert.equal(photosOf(user.id), 0);
  });

  test('RevenueCat may still send events for a deleted user', async () => {
    const { token, user } = await register();
    await deleteInApp(token);

    const { status } = await fetch(`${baseUrl}/api/webhooks/revenuecat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: WEBHOOK_AUTH,
      },
      body: JSON.stringify({ event: { app_user_id: user.id } }),
    });
    assert.equal(status, 200);
  });

  test('the web page deletes with the password', async () => {
    const response = await fetch(`${baseUrl}/delete-account`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type')!, /text\/html/);

    const { email } = await register();
    const confirm = 'yes';

    const wrong = await page('/delete-account', {
      email,
      password: 'wrong',
      confirm,
    });
    assert.equal(wrong.status, 401);
    // The same answer for an address without an account.
    const unknown = await page('/delete-account', {
      email: `nobody-${email}`,
      password: 'wrong',
      confirm,
    });
    assert.equal(unknown.status, 401);
    assert.equal(unknown.html.split(`nobody-${email}`).join(email), wrong.html);

    const unconfirmed = await page('/delete-account', {
      email,
      password: PASSWORD,
    });
    assert.equal(unconfirmed.status, 400);
    assert.equal(await exists(email), true);

    const done = await page('/delete-account', {
      email: ` ${email.toUpperCase()} `,
      password: PASSWORD,
      confirm,
    });
    assert.equal(done.status, 200);
    assert.match(done.html, /Your account is deleted/);
    assert.equal(await exists(email), false);
  });

  test('the web page deletes with an emailed code', async () => {
    const { email } = await register();
    const { email: otherEmail } = await register();

    const before = emails.length;
    const sent = await page('/delete-account/code', { email });
    assert.equal(sent.status, 200);
    for (let i = 0; i < 40 && emails.length === before; i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    const { text } = emails[before];
    assert.match(text, /delete your account/);
    const code = text.match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)![0];

    const confirm = 'yes';
    for (const fields of [
      { email, code: 'AAAA-AAAA' },
      { email, code: '' },
      { email: otherEmail, code },
    ]) {
      const { status, html } = await page('/delete-account', {
        ...fields,
        confirm,
      });
      assert.equal(status, 401);
      assert.match(html, /name="code"/);
    }
    assert.equal(await exists(email), true);

    const done = await page('/delete-account', { email, code, confirm });
    assert.equal(done.status, 200);
    assert.equal(await exists(email), false);
    assert.equal(await exists(otherEmail), true);
  });

  test('the web page shows typed text as text, and limits attempts', async () => {
    const email = '"><script>alert(1)</script>@x.dev';
    let answer = await page('/delete-account', { email, password: 'x' });
    assert.doesNotMatch(answer.html, /<script/);

    for (let i = 0; i < 10; i++) {
      answer = await page('/delete-account', { email, password: 'x' });
    }
    assert.equal(answer.status, 429);
    assert.match(answer.html, /<h1>[\s\S]*Too many attempts/);
  });
});
