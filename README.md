# ANODOS

Free-forever gym tracking (Train) and a friend-rivalry layer (Compete).
Expo / React Native app, with an Express + Prisma + Postgres backend in
`server/`.

## Run it locally

### 1. Backend

Needs Node 20.19+ and a Postgres database, local or Supabase.

```
cd server
npm install
cp .env.example .env     # then fill it in
npx prisma generate
npx prisma db push       # creates the tables
npm run seed             # exercise library, required to log workouts
npm run dev
```

`npm run seed:demo` adds two connected demo users. They have no password, so
they are only useful for looking at data.

Profile photos need a public Supabase storage bucket named `profile-photos`.

### 2. Mobile app

```
npm install
npx expo start
```

In development the app finds the backend on port 8080 of the computer running
Expo, so the phone only has to be on the same network. For any other backend,
and for every release build, set `EXPO_PUBLIC_API_URL` (see `.env.example`).
Release builds need an `https` address.

## Tests

```
cd server
npm test
```

The API tests are skipped unless `TEST_DATABASE_URL` points at a throwaway
Postgres database:

```
docker run -d --name anodos-test-db -e POSTGRES_PASSWORD=test -p 55432:5432 postgres:16-alpine
export TEST_DATABASE_URL=postgresql://postgres:test@localhost:55432/postgres
DATABASE_URL=$TEST_DATABASE_URL DIRECT_URL=$TEST_DATABASE_URL npx prisma db push
npm test
```

Type checks: `npx tsc --noEmit` in the root, `npm run typecheck` in `server/`.

## What works

- Accounts, device sessions, password change, profile and photo
- Workout logging that survives restarts and being offline
- History, personal records, weekly goal and streak
- Friend search and requests, PR battles between friends

## Not built yet

- Starting the 30-day Compete trial, and RevenueCat billing. Until then
  Compete is locked for everyone, except in development with
  `COMPETE_TEST_MODE=true` on the backend
- Consistency battles, challenges, leaderboards and the activity feed
- Password reset
- Push notifications (tokens can be stored, nothing is sent)
- Camera rep counting
