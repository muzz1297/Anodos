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
npm run db:update        # creates the tables and the exercise library
npm run dev
```

Run `npm run db:update` again after every change to `prisma/schema.prisma`. It also
stops Supabase from offering the tables on the web, which `npx prisma db push` alone
doesn't.

To put it online, follow [Putting the backend online](docs/going-online.md).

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

### 3. Builds for a phone

Expo's build servers don't see your `.env`, because git ignores it. Store the
backend address with Expo once, then build an APK:

```
npx eas-cli env:set --name EXPO_PUBLIC_API_URL --value https://your-backend.example --environment preview --visibility plaintext
npx eas-cli build --platform android --profile preview
```

Play Store builds use the `production` profile and need the same variable with
`--environment production`.

After installing it, go through the [phone checklist](docs/phone-checklist.md). Then
follow [Putting ANODOS in the Play Store](docs/play-store.md).

### 4. Push notifications (Android)

Notifications travel from the backend through Expo and Firebase to the phone.
They don't work in Expo Go or a simulator, only in a build on a real phone.

1. Create a [Firebase](https://console.firebase.google.com) project and add an
   Android app with the package name in `android/app/build.gradle`. Changing that
   name later means doing these steps again.
2. Download `google-services.json` into `android/app/` and commit it. Firebase
   doesn't treat it as a secret.
3. In Firebase, under Project settings > Service accounts, generate a private
   key. **This one is secret, so never commit it.** Upload it with
   `npx eas-cli credentials` (Android > Google Service Account > push notifications).
4. Make a new build: `npx eas-cli build --platform android --profile preview`.

Challenge results are sent by a timer in the backend, so it has to stay running.
Hosting that puts it to sleep sends them late.

### 5. Subscriptions (Android)

Compete is sold through Google Play. [RevenueCat](https://www.revenuecat.com) keeps
track of who has paid, and the backend asks RevenueCat. Without these steps the app
runs normally and says that subscriptions aren't available.

**Try it without Google Play.** Do step 2, then put the RevenueCat Test Store's key
(`test_...`) in `.env` as `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` and run
`npx expo start`. Purchases are pretend. That key only works in development.

1. In the Play Console, create the app and a subscription with the prices you want,
   for example one monthly and one yearly plan. Don't add a free trial there: the
   free month is built into the app.
2. On RevenueCat, create a project with one entitlement, and add every plan to that
   entitlement and to the default offering. The app shows whatever is in the
   offering. Any active entitlement unlocks Compete, so don't use this project for
   anything else.
3. Connect the Play Console app to the project, following RevenueCat's guide. Its
   public key (`goog_...`) goes into the build:

   ```
   npx eas-cli env:set --name EXPO_PUBLIC_REVENUECAT_ANDROID_KEY --value goog_... --environment preview --visibility plaintext
   ```

   and once more with `--environment production`.
4. Under API keys, create a **secret** v2 key that may read customers
   (`customer_information:customers:read`). Put it and the project ID in
   `server/.env`. **Never put the secret key in the app.**
5. Add a webhook to `https://your-backend.example/api/webhooks/revenuecat`. Its
   authorization header is the value of `REVENUECAT_WEBHOOK_AUTH` in `server/.env`.

If a user restores their purchase on a second ANODOS account, the subscription moves
there. This is RevenueCat's default, so leave "Transfer to new App User ID" on.

### 6. Account deletion

Google Play requires a way to delete an account in the app and on a web page. The
backend serves that page at `https://your-backend.example/delete-account`. Enter
this address in the Play Console, in the data deletion questions of the Data safety
form.

### 7. Privacy policy and support

Google Play requires a public privacy policy. The backend serves it at
`https://your-backend.example/privacy`, and the app links to it. Enter this address
in the Play Console.

1. Set `SUPPORT_EMAIL` and `OPERATOR_NAME` in `server/.env`. Everyone can see both,
   so use an address meant for that. If your database makes backups, set
   `BACKUP_DAYS` to how long they are kept.
2. Read the policy and check that it is true for your setup. It names Supabase,
   Resend, Expo, Firebase, Google Play and RevenueCat, and it says that everything
   sent to the server is encrypted. It was written from what the code does, not by a
   lawyer.
3. Answer the Data safety form in the Play Console the same way. The
   [Play Store guide](docs/play-store.md#5-data-safety) has the answers.

The text is in `server/src/lib/privacyPage.ts`. Update it whenever the app starts to
collect, share or keep something new, together with the answers in the guide.

### 8. Reports

When someone reports a user, the report is saved in the `Report` table and emailed
to `SUPPORT_EMAIL`. Google Play expects you to act on reports, so read them. The
email contains the ANODOS ID of the reported person. To delete their account, run
this in `server/`:

```
npm run remove-user -- ANODOS-1234ABCD            # shows who it is
npm run remove-user -- ANODOS-1234ABCD --delete   # deletes them for good
```

It can't be undone, and it uses the database and photo storage in `server/.env`.

### 9. Camera rep counting

The camera screen is a page that the backend serves at `/rep-counter/`, shown inside
the app. The body tracking in it is Google's
[MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker)
(Apache 2.0). It runs on the phone, and the page's security headers stop it from
sending anything to other servers, including MediaPipe's own usage statistics.

- Phones only allow the camera on an `https` address, so it doesn't work with a
  backend on your own computer. In a browser on that computer,
  `http://localhost:8080/rep-counter/?exercise=push-ups` does work.
- A phone downloads about 10 MB the first time and then keeps it.
- The rules for what counts are in `server/public/rep-counter/counter.mjs`. They are
  tested with movements from real videos, including exercises that must not count.
  It looks for one person, so nobody else should be in the picture.

### 10. Filming sets

Every set in a workout has a FILM button. The videos are files in the app's own folder
on the phone, and nothing is uploaded. They have no sound, so the app doesn't need the
microphone.

- `src/services/liftVideos.ts` keeps and deletes the files and finds the video of a
  personal record: the one with the same exercise, weight and reps.
- Videos survive logging out, because they exist nowhere else, but only the account that
  filmed them sees them. Deleting the account in the app deletes them.
- The app draws the weight over the first 3 seconds while playing. It isn't part of the
  file, so correcting the weight in the workout also corrects the video.
- Android's backups leave the videos out. On an iPhone, iCloud Backup would include them,
  and Expo has no setting for that. Before releasing an iPhone version, either accept this
  or exclude the `lift-videos` folder with a small native module (`isExcludedFromBackup`).
- One minute takes about 30 MB. A video can be up to 2 minutes long.

Sharing them with friends is planned but not built, see
[Sharing PR videos with friends](docs/sharing-pr-videos.md).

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

### Automatic checks

GitHub runs all of this on every pull request and on main. It also builds the
Android app and opens it in an emulator, to check that it starts. The results are at
the bottom of the pull request and under **Actions**.

To get the app onto a phone, open a finished run under Actions while logged in to
GitHub, download `anodos-apk`, unzip it and install `app-release.apk`. Android first
asks whether to allow apps from this source.

The app needs to know where your backend is. Set its address once, under Settings >
Secrets and variables > Actions > Variables, or with this command, and then start a
new run:

```
gh variable set EXPO_PUBLIC_API_URL --body https://your-backend.example
```

`EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` works the same way. Without the address the app
opens, but nobody can log in. The repository is public, so anyone with a GitHub
account can download these builds.

These builds are for testing. They are signed with a key that is in this repository,
so the Play Store doesn't accept them, and Android asks you to uninstall the app
before switching to a build from Expo, or back.

## What works

- Accounts, device sessions, password change and reset, profile and
  photo. A phone stays logged in until it goes 30 days without opening the app
- Deleting the account and all its data, in the app or on a web page
- A privacy policy, and help with the most common questions
- Workout logging that survives restarts and being offline
- Counting push-ups and pull-ups with the camera, see
  [Camera rep counting](#9-camera-rep-counting)
- Filming sets and watching the video of a personal record. Videos stay on the phone,
  see [Filming sets](#10-filming-sets)
- History and personal records
- A streak of days trained. Everyone chooses 1 to 5 rest days a week, which never
  break it, and the other days are their weekly goal
- Friend search and requests, and removing, blocking and reporting people
- A 30-day Compete trial per account, then a subscription through Google Play
- PR battles and consistency battles between two friends who both have Compete,
  and a leaderboard of everyone in your circle who has it
- An activity feed of friends' workouts and the records they beat. Sharing is off
  until a user turns it on, and only covers workouts from then on
- Push notifications for friend requests, challenges and their results. The app
  only asks for permission after someone sends a request or joins a challenge
- Challenges between two friends: most training days, weight lifted or reps in 7,
  14 or 30 days. They start the day after they are accepted, and workouts uploaded
  up to one day after the end still count

## For development

`COMPETE_TEST_MODE=true` on the backend unlocks Compete for everyone.
