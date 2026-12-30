import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  befriend,
  call,
  describeApi,
  emails,
  prisma,
  pushes,
  register,
} from './helpers';

type User = Awaited<ReturnType<typeof register>>;

const DAY = 24 * 60 * 60 * 1000;

describeApi('Removing, blocking and reporting', () => {
  const people = async (count: number) => {
    const users: User[] = [];
    for (let i = 0; i < count; i++) users.push(await register());
    return users;
  };
  const get = async ({ token }: User, path: string) =>
    (await call('GET', path, { token })).data;
  const friendsOf = async (user: User) =>
    (await get(user, '/api/friends')).friends.map((f: any) => f.friend.id);
  const finds = async (user: User, other: User) =>
    (await get(user, `/api/friends/search?q=${other.user.username}`)).users
      .length === 1;
  const request = ({ token }: User, to: User) =>
    call('POST', '/api/friends/requests', {
      token,
      body: { targetUserId: to.user.id },
    });
  const remove = ({ token }: User, friend: User) =>
    call('DELETE', `/api/friends/${friend.user.unique_id}`, { token });
  const block = ({ token }: User, other: User) =>
    call('POST', '/api/blocks', {
      token,
      body: { unique_id: other.user.unique_id },
    });
  const unblock = ({ token }: User, other: User) =>
    call('DELETE', `/api/blocks/${other.user.unique_id}`, { token });
  const blockedBy = async (user: User) =>
    (await get(user, '/api/blocks')).blocked.map((p: any) => p.unique_id);
  const challenge = (from: User, to: User, status: string, startedDaysAgo = 0) =>
    prisma.challenge.create({
      data: {
        creator_id: from.user.id,
        opponent_id: to.user.id,
        metric: 'REPS',
        days: 7,
        status,
        ...(status === 'ACCEPTED' && {
          first_day: new Date(Date.now() - startedDaysAgo * DAY),
          last_day: new Date(Date.now() - (startedDaysAgo - 6) * DAY),
        }),
      },
    });
  const phases = async (user: User) =>
    (await get(user, '/api/challenges')).challenges.map((c: any) => c.phase);

  test('removing a friend ends what they share', async () => {
    const [me, friend, other] = await people(3);
    await befriend(friend, me);
    await befriend(me, other);
    for (const { token } of [me, friend]) {
      await call('POST', '/api/compete/trial', { token });
    }
    const battle = async () =>
      (
        await call('GET', `/api/rivalry/${friend.user.unique_id}/pr-battles`, {
          token: me.token,
        })
      ).status;
    assert.equal(await battle(), 200);

    await challenge(friend, me, 'PENDING');
    const running = await challenge(friend, me, 'ACCEPTED', 3);
    await challenge(me, friend, 'ACCEPTED', 20);
    const unrelated = await challenge(me, other, 'PENDING');
    const pushesBefore = pushes.length;

    assert.equal((await remove(me, friend)).status, 200);

    assert.deepEqual(await friendsOf(me), [other.user.id]);
    assert.deepEqual(await friendsOf(friend), []);
    assert.equal(await battle(), 403);
    assert.deepEqual((await phases(friend)).sort(), ['FINISHED', 'LEFT']);
    const left = await prisma.challenge.findUnique({
      where: { id: running.id },
    });
    assert.equal(left!.left_by_id, me.user.id);
    assert.ok(
      await prisma.challenge.findUnique({ where: { id: unrelated.id } })
    );
    assert.equal(pushes.length, pushesBefore);

    // A second tap, a stranger, and yourself.
    assert.equal((await remove(me, friend)).status, 404);
    assert.equal((await remove(friend, other)).status, 404);
    assert.equal((await remove(me, me)).status, 404);

    // They can become friends again.
    assert.equal(await finds(friend, me), true);
    await befriend(friend, me);
    assert.deepEqual(await friendsOf(friend), [me.user.id]);
  });

  test('blocking keeps two people apart', async () => {
    const [me, them] = await people(2);
    await befriend(me, them);
    await challenge(me, them, 'ACCEPTED', 3);
    await challenge(them, me, 'ACCEPTED', 20);

    assert.equal((await block(me, them)).status, 201);
    assert.equal((await block(me, them)).status, 201);

    for (const [from, to] of [
      [me, them],
      [them, me],
    ]) {
      assert.deepEqual(await friendsOf(from), []);
      assert.deepEqual(await phases(from), []);
      assert.equal(await finds(from, to), false);
      const refused = await request(from, to);
      assert.equal(refused.status, 404);
      // Exactly what someone gets for a user who doesn't exist.
      const unknown = await call('POST', '/api/friends/requests', {
        token: from.token,
        body: { targetUserId: 'nobody' },
      });
      assert.deepEqual(refused, unknown);
    }

    assert.deepEqual(await blockedBy(me), [them.user.unique_id]);
    assert.deepEqual(await blockedBy(them), []);

    // Only the person who blocked can undo it.
    await unblock(them, me);
    assert.equal(await finds(them, me), false);

    // Both blocked: one of them giving in isn't enough.
    await block(them, me);
    await unblock(me, them);
    assert.equal(await finds(me, them), false);
    await unblock(them, me);
    assert.equal(await finds(me, them), true);
    assert.deepEqual(await friendsOf(me), []);
    assert.equal((await request(them, me)).status, 201);
  });

  test('blocking also removes an open request', async () => {
    const [me, them] = await people(2);
    await request(them, me);
    await block(me, them);

    assert.equal((await get(me, '/api/friends/requests/incoming')).count, 0);
    assert.equal((await block(me, me)).status, 404);
  });

  test('taps at the same moment', async () => {
    const [me, them] = await people(2);
    const pair = {
      OR: [
        { user_a_id: me.user.id, user_b_id: them.user.id },
        { user_a_id: them.user.id, user_b_id: me.user.id },
      ],
    };

    for (let i = 0; i < 8; i++) {
      await Promise.all([request(them, me), block(me, them), request(me, them)]);
      assert.equal(await prisma.connection.count({ where: pair }), 0);
      await unblock(me, them);

      const both = await Promise.all([request(me, them), request(them, me)]);
      assert.deepEqual(both.map(({ status }) => status).sort(), [201, 409]);
      assert.equal(await prisma.connection.count({ where: pair }), 1);
      await prisma.connection.deleteMany({ where: pair });
    }
  });

  test('reports are saved and emailed', async () => {
    const [me, them] = await people(2);
    const report = (body: object, { token } = me) =>
      call('POST', '/api/reports', {
        token,
        body: { unique_id: them.user.unique_id, ...body },
      });
    const saved = () =>
      prisma.report.findMany({
        where: { reported_id: them.user.id },
        orderBy: { created_at: 'asc' },
      });

    // Without a support address nothing is lost.
    assert.equal((await report({ reason: 'NAME' })).status, 201);
    assert.equal((await saved()).length, 1);

    process.env.SUPPORT_EMAIL = 'help@test.dev';
    const before = emails.length;
    const { status, data } = await report({
      reason: 'OTHER',
      details: '  Sends me requests every day.  ',
    });
    assert.equal(status, 201);
    assert.deepEqual(data, { message: 'Report sent' });
    for (let i = 0; i < 40 && emails.length === before; i++) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    const { to, text } = emails[before];
    assert.equal(to, 'help@test.dev');
    assert.match(text, /Sends me requests every day\.\n/);
    assert.ok(text.includes(`Reported: @${them.user.username}`));
    assert.ok(text.includes(`Reported by: @${me.user.username}`));
    assert.equal((await saved())[1].details, 'Sends me requests every day.');

    for (const body of [
      {},
      { reason: 'toString' },
      { reason: ['NAME'] },
      { reason: 'OTHER', details: '   ' },
      { reason: 'NAME', details: 'x'.repeat(1001) },
    ]) {
      assert.equal((await report(body)).status, 400, JSON.stringify(body));
    }
    for (const unique_id of ['nobody', me.user.unique_id, { not: 'x' }]) {
      assert.equal((await report({ reason: 'NAME', unique_id })).status, 404);
    }
    assert.equal((await saved()).length, 2);

    // The ten above count, so this inbox can't be flooded.
    assert.equal((await report({ reason: 'NAME' })).status, 429);
    assert.equal((await report({ reason: 'NAME' }, them)).status, 404);
  });
});
