# ANODOS

Free-forever gym tracking (Train) + paid friend-rivalry layer (Compete), with a
30-day free trial, unique-ID friend search, and a planned on-device camera rep counter.

## Run it locally

### 1. Backend
```
cd server
npm install
# requires a local Postgres instance; see README notes below
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run dev
```

### 2. Mobile app
```
npm install
npx expo start
```
Scan the QR code with Expo Go (iOS/Android) or press `a` / `i` for an emulator.

## What's in this starter

This is a working **skeleton**, not the full 11-phase build: it has the
dark Ember/Indigo theme, the ANODOS logo, a functioning Zustand workout
store, the PR-detection engine (weight/reps/e1RM/volume), a Train tab you
can log sets in, and a Compete tab showing the locked-rivalry paywall card.

Not included yet (scaffolded in the product blueprint but not wired up here):
camera rep counting, full navigation/screens for Rivals/Challenges/Leaderboards,
RevenueCat billing, push notifications, and the full Prisma schema beyond
User/Connection/Rivalry. Treat this as the foundation to build the remaining
phases on top of.
