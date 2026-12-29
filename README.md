# ANODOS

Free-forever gym tracking (Train) and a friend-rivalry layer (Compete).
Expo / React Native app, with an Express + Prisma + Postgres backend in
`server/`.

## Run it locally

### 1. Backend

Needs Node 22.13+ and a Postgres database, local or Supabase.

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

Password reset emails need a [Resend](https://resend.com) API key and a verified
sending domain. During development, `EMAIL_TO_CONSOLE=true` prints the codes in
the server log instead.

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

- Accounts, device sessions, password change and reset, profile and
  photo
- Workout logging that survives restarts and being offline
- History and personal records
- A streak of days trained. Everyone chooses 1 to 5 rest days a week, which never
  break it, and the other days are their weekly goal
- Friend search and requests
- A 30-day Compete trial per account
- PR battles and consistency battles between two friends who both have Compete,
  and a leaderboard of everyone in your circle who has it
- An activity feed of friends' workouts and the records they beat. Sharing is off
  until a user turns it on, and only covers workouts from then on
- Challenges between two friends: most training days, weight lifted or reps in 7,
  14 or 30 days. They start the day after they are accepted, and workouts uploaded
  up to one day after the end still count

## Not built yet

- RevenueCat billing. When a trial ends, Compete locks again. For development,
  `COMPETE_TEST_MODE=true` on the backend unlocks it for everyone
- Push notifications (tokens can be stored, nothing is sent)
- Camera rep counting
