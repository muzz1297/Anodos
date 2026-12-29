// Runs the real API against a throwaway Postgres database.
// Skipped unless TEST_DATABASE_URL is set. See the README.
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createServer, type Server } from 'node:http';
import { after, before, describe } from 'node:test';
import bcrypt from 'bcryptjs';

const databaseUrl = process.env.TEST_DATABASE_URL;

export let baseUrl = '';
let server: Server;
let mailServer: Server;
let pushServer: Server;
let billingServer: Server;
let storageServer: Server;
let counter = 0;

export let prisma: typeof import('../src/app').prisma;
export const emails: { to: string; from: string; text: string }[] = [];
export const pushes: {
  to: string;
  title: string;
  body: string;
  channelId: string;
  data: { screen: string };
}[] = [];
/** What the fake RevenueCat answers: end dates per user, or an error code. */
export const billing = new Map<string, (number | null)[] | number>();
/** Paths in the fake Supabase storage. */
export const photos = new Set<string>();
export const storage = { down: false };
export const WEBHOOK_AUTH = 'webhook-password';
// Test files run in their own processes, at the same time.
export const runId = `${Date.now().toString(36)}${process.pid.toString(36)}`;

const start = async () => {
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

  // Stands in for Expo. Tokens with "gone" in them belong to a removed app.
  pushServer = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      const messages: typeof pushes = JSON.parse(body);
      pushes.push(...messages);
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          data: messages.map(({ to }) =>
            to.includes('gone')
              ? { status: 'error', details: { error: 'DeviceNotRegistered' } }
              : { status: 'ok', id: to }
          ),
        })
      );
    });
  }).listen(0);
  await new Promise((resolve) => pushServer.once('listening', resolve));
  process.env.EXPO_PUSH_URL = `http://127.0.0.1:${
    (pushServer.address() as AddressInfo).port
  }`;

  // Stands in for RevenueCat.
  billingServer = createServer((req, res) => {
    const [, userId] =
      req.url!.match(/^\/projects\/proj\/customers\/(.+)\/active_entitlements$/) ??
      [];
    const answer = billing.get(userId) ?? 404;
    const allowed = req.headers.authorization === 'Bearer sk_test';
    res.statusCode = !allowed ? 401 : typeof answer === 'number' ? answer : 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        items: Array.isArray(answer)
          ? answer.map((expires_at) => ({ entitlement_id: 'entl1', expires_at }))
          : undefined,
      })
    );
  }).listen(0);
  await new Promise((resolve) => billingServer.once('listening', resolve));
  process.env.REVENUECAT_API_URL = `http://127.0.0.1:${
    (billingServer.address() as AddressInfo).port
  }`;
  process.env.REVENUECAT_SECRET_KEY = 'sk_test';
  process.env.REVENUECAT_PROJECT_ID = 'proj';
  process.env.REVENUECAT_WEBHOOK_AUTH = WEBHOOK_AUTH;

  // Stands in for Supabase storage.
  storageServer = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString();
      const path = req.url!.replace('/storage/v1/object/', '');
      const answer = (status: number, data: unknown) => {
        res.statusCode = status;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(data));
      };

      if (storage.down) return answer(500, { message: 'down' });

      if (path === 'list/profile-photos') {
        const folder = `${JSON.parse(body).prefix}/`;
        return answer(
          200,
          [...photos]
            .filter((photo) => photo.startsWith(folder))
            .map((photo) => ({ name: photo.slice(folder.length) }))
        );
      }

      if (req.method === 'DELETE') {
        JSON.parse(body).prefixes.forEach((photo: string) =>
          photos.delete(photo)
        );
        return answer(200, []);
      }

      photos.add(path.replace('profile-photos/', ''));
      return answer(200, { Key: path, Id: path });
    });
  }).listen(0);
  await new Promise((resolve) => storageServer.once('listening', resolve));
  process.env.SUPABASE_URL = `http://127.0.0.1:${
    (storageServer.address() as AddressInfo).port
  }`;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test';

  // The app's strong hashing takes half a second per password. Test accounts
  // don't need it.
  const hash = bcrypt.hash;
  bcrypt.hash = (password: string) => hash(password, 4);

  const { app, prisma: client } = require('../src/app') as typeof import('../src/app');
  prisma = client;

  // Test files run at the same time and share the database.
  await prisma.exercise.createMany({
    data: [
      ['bench-press', false] as const,
      ['push-ups', true] as const,
    ].map(([exercise_id, is_bodyweight]) => ({
      exercise_id,
      name: exercise_id,
      muscle_group: 'Chest',
      is_bodyweight,
    })),
    skipDuplicates: true,
  });

  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};

const stop = async () => {
  server?.close();
  mailServer?.close();
  pushServer?.close();
  billingServer?.close();
  storageServer?.close();
  await prisma?.$disconnect();
};

/** Like describe(), with the API running. */
export const describeApi = (name: string, tests: () => void) =>
  describe(
    name,
    { skip: !databaseUrl && 'TEST_DATABASE_URL is not set' },
    () => {
      before(start);
      after(stop);
      tests();
    }
  );

export const call = async (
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

export const PASSWORD = 'correct horse';

export const register = async (extra: object = {}) => {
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

export const login = (email: string, password: unknown = PASSWORD) =>
  call('POST', '/api/auth/login', { body: { email, password } });

export const workout = (client_id: string, exercises: object[]) => ({
  client_id,
  workout_type: 'Push',
  unit_preference: 'kg',
  started_at: '2026-01-01T10:00:00Z',
  completed_at: '2026-01-01T11:00:00Z',
  exercises,
});

export const set = (weight: number | null, reps: number) => ({
  weight,
  reps,
  isCompleted: true,
});

export const befriend = async (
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

export const trainDaysAgo = (userId: string, ...daysAgo: number[]) =>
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
