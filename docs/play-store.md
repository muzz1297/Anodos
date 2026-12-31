# Putting ANODOS in the Play Store

This guide goes from a finished app to a published one, with texts and answers you can
copy. The rules are from Google's help pages, read in December 2026. If the Play Console
shows something else, follow the Play Console.

**Plan about a month.** With a new personal developer account, Google asks for a test
with 12 people over 14 days before you can publish.

## Before you start

- [ ] The backend is online on [your own domain](going-online.md#5-connect-the-app).
- [ ] `SUPPORT_EMAIL` and `OPERATOR_NAME` are set, and `/privacy` on your backend's
      address says nothing "is not set".
- [ ] The final package name is chosen (now `com.anonymous.anodos`). It can never change
      after the first upload.
- [ ] Notifications and subscriptions are set up, if you want them from the start
      (README, "Push notifications" and "Subscriptions").
- [ ] The [phone checklist](phone-checklist.md) is done.

## 1. Developer account

Sign up at the [Play Console](https://play.google.com/console/signup). It costs $25 once,
and Google doesn't accept prepaid cards. You have to be 18 or older. Google may ask for an
ID and a credit card in your legal name, and for an Android phone with the Play Console
app.

## 2. Build for the store

Store the backend address for these builds, then build:

```
npx eas-cli env:set --name EXPO_PUBLIC_API_URL --value https://api.your-domain.com --environment production --visibility plaintext
npx eas-cli build --platform android --profile production
```

- Let Expo create the signing key when it asks. The APK from GitHub doesn't work here,
  because it is signed with a key that everyone can see.
- Subscriptions also need `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` with
  `--environment production`.
- You get an `.aab` file. Upload it under Testing > **Internal testing** first and install
  it from there.

For later versions, change `version` in `app.json` and `versionName` in
`android/app/build.gradle`. Expo counts up the internal version number by itself.

## 3. Store listing

| | |
| --- | --- |
| App name | `ANODOS: Gym Tracker & Rivals` |
| Category | Health & Fitness |
| Icon | [store/icon-512.png](store/icon-512.png) |
| Feature graphic | [store/feature-graphic.png](store/feature-graphic.png) |
| Screenshots | 2 to 8, taken on a phone |

Good screenshots: a workout in progress, the camera counting reps, personal records, a
battle with a friend, and the leaderboard. Use made-up accounts, because everyone can see
the names in them.

**Short description** (up to 80 characters)

```
Log your workouts, count reps with the camera and compete with your gym friends.
```

**Full description**

```
ANODOS is for people who take their training seriously, and for the friends who push them.

TRAIN
• Log exercises, sets, weights and reps in kg or lb
• Let the camera count your push-ups and pull-ups
• Film your lifts and watch your records again. Videos stay on your phone
• Keep logging without a connection. Workouts upload when you're back online
• See your history and personal records
• Build a streak around the rest days you choose

COMPETE
• Add friends by username or ANODOS ID
• Compare personal records and training days
• Challenge a friend for 7, 14 or 30 days: most training days, weight or reps
• Follow the leaderboard of your circle

Training features cost nothing. COMPETE starts with a 30-day trial. After that it needs a subscription, which you can cancel in Google Play at any time. You aren't charged when the trial ends.

YOUR DATA
• Friends only see your workouts if you turn on sharing
• Remove, block or report people at any time
• Delete your account in the app or on our website

ANODOS is not a medical device and does not diagnose, treat, cure or prevent any medical condition. Ask a doctor before you start a new training program, and stop if something hurts.
```

## 4. App content

Under Policy > App content. Read each answer before you send it, because you are
responsible for it.

| Question | Answer |
| --- | --- |
| Privacy policy | `https://api.your-domain.com/privacy` |
| Ads | No |
| Sign-in details | Yes, login needed. See below |
| Target age | 18 and over |
| Content rating | Category: not a game. Users can interact: yes. Shares location: no. Digital purchases: yes |
| Health apps | Activity and fitness |
| News, government, financial features | No |

**Sign-in details.** Google's reviewers need an account that shows everything:

1. Create two accounts, add them as friends, and log a workout with each.
2. Tap START YOUR FREE MONTH on both.
3. Give Google the email address and password of one of them.
4. The free month ends after 30 days. If the reviewers need the account later, give both
   accounts the entitlement on RevenueCat.

## 5. Data safety

These answers match what the app and the server store. "Shared" is No everywhere, because
Google doesn't count companies that only process data for you, such as Supabase or
RevenueCat.

| Question | Answer |
| --- | --- |
| Does the app collect data? | Yes |
| Encrypted in transit? | Yes |
| How do users create an account? | Username and password |
| Address for deleting an account | `https://api.your-domain.com/delete-account` |

| Data type | Required? | Purpose |
| --- | --- | --- |
| Name | Required | App functionality, account management |
| Email address | Required | App functionality, account management |
| User IDs (username, ANODOS ID) | Required | App functionality, account management |
| Fitness info | Required | App functionality |
| Photos (profile photo) | Optional | App functionality |
| Purchase history | Optional | App functionality |
| Other user-generated content (reports) | Optional | App functionality, security |
| App interactions (when a phone was last used) | Required | Security |
| Device or other IDs (address for notifications, IP address) | Required | App functionality, security |

- **None of it is "ephemeral":** the server stores all of it.
- **The IP address** stops repeated login attempts, and Render may keep it in its logs.
  Google has no separate type for it, and "Device or other IDs" fits best.
- **The camera and the filmed sets aren't in the list.** Google leaves out data that never
  leaves the phone.
- If the app starts to store something new, change this form and the privacy policy.

## 6. Test and publish

1. Under Testing > **Closed testing**, upload the build and invite people by email. Google
   may take a few days to approve it.
2. A personal account needs **at least 12 testers who stay in the test for 14 days in a
   row**. Invite more than 12. If someone leaves and comes back, their 14 days start again.
3. Fix what they find, and upload new builds to the same test.
4. On the Dashboard, choose **Apply for production**. Google asks how the test went, so
   take notes. The answer usually comes within 7 days.
5. Publish.
