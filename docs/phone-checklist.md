# Phone checklist

So far the app has only been tested in a browser and with automated tests, and
opened in an emulator. This list covers what can only be checked on real phones.

You need two Android phones with one account each, called **A** and **B** below.
At least one should have Android 13 or newer, because older versions don't ask
for permission to send notifications.

If something goes wrong, note the step number, the phone model and Android
version, and take a screenshot.

## Before you start

- [ ] Choose the final package name (now `com.anonymous.anodos`). It can't change
      once the app is in the Play Store, and Firebase depends on it.
- [ ] [Put the backend online](going-online.md), including the check at the end.
- [ ] Give the build its address (README, "Automatic checks" or "Builds for a
      phone").
- [ ] Set up Firebase (README, "Push notifications").
- [ ] Read `/privacy` on your backend's address (README, "Privacy policy and
      support").
- [ ] Set up subscriptions (README, "Subscriptions"). In the Play Console, add the
      Google accounts of both phones as license testers, so that buying costs
      nothing. Only section 6 needs this, so it can wait.
- [ ] Install the app on both phones. Either download it from GitHub (README,
      "Automatic checks") or build it with
      `npx eas-cli build --platform android --profile preview`.

## 1. Account

- [ ] **1.1** Create an account on each phone. The keyboard never hides the field
      you are typing in, and nothing sits under the status bar or the navigation
      buttons.
- [ ] **1.2** Close the app completely and open it again. You are still logged in.
- [ ] **1.3** Restart the phone and open the app. You are still logged in.
- [ ] **1.4** Change the profile photo. The phone's photo picker opens, and the
      new photo is still there after reopening the app.
- [ ] **1.5** Log out and use FORGOT PASSWORD? The email arrives, also check spam.
      The code works, and so does logging in with the new password.

- [ ] **1.6** Open Settings > Privacy Policy. It opens in the browser, names you and
      your support address, and nothing in it says "is not set".
- [ ] **1.7** Open Settings > Help & Support and tap EMAIL US. The email app opens
      with your support address filled in.

## 2. Workouts

- [ ] **2.1** Start a workout, add an exercise and complete a few sets. The
      number keyboard opens for weight and reps.
- [ ] **2.2** Lock the phone for a few minutes. The workout timer is still right.
- [ ] **2.3** Close the app completely in the middle of the workout and reopen it.
      CONTINUE WORKOUT brings back every set.
- [ ] **2.4** Turn on airplane mode and finish the workout. It is listed with
      WAITING TO UPLOAD.
- [ ] **2.5** Turn airplane mode off and reopen the app. WAITING TO UPLOAD is gone
      and the workout is listed once.
- [ ] **2.6** In the workout history, filter by a specific date. Android's own
      calendar opens, and both choosing a date and cancelling work.
- [ ] **2.7** Use the phone's back button or gesture on several screens. It goes
      back one screen and never loses a workout.
- [ ] **2.8** Add Push-Ups and tap CAMERA next to the first set. The phone asks for
      permission to use the camera. Allow it, and you see yourself.
- [ ] **2.9** Put the phone on the floor to your side and do 10 push-ups. You hear a
      beep for each one and the number is right. Also try it with FLIP CAMERA.
- [ ] **2.10** Tap FINISH, correct the number with − or +, and tap USE THIS NUMBER.
      The set has that number and is done.
- [ ] **2.11** Do the same with Pull-Ups.
- [ ] **2.12** Do a few push-ups that don't go down far enough. They don't count.
- [ ] **2.13** Open the camera again and leave the phone alone for longer than its
      screen usually stays on. The screen stays on.
- [ ] **2.14** Take away the camera permission in the phone's settings and tap CAMERA.
      The app explains why it needs the camera.
- [ ] **2.15** Start music on the phone. Tap FILM next to a set, tap START FILMING and do
      the set. After STOP, the video plays without sound and the music never stopped.
      The weight is shown large for its first 3 seconds. Also change the weight on the
      filming screen: DONE closes the keyboard.
- [ ] **2.16** Tap KEEP VIDEO. The set now has a PLAY button that shows the video.
- [ ] **2.17** Film another set and press the phone's back button. It stops filming, and
      pressing it again asks before deleting the video.
- [ ] **2.18** Finish a workout with a filmed set that beats your record. Under Personal
      Records, that record has WATCH YOUR RECORD.
- [ ] **2.19** Log out and in again. The video is still there. Log in with another account on
      the same phone. It isn't there.

## 3. Friends and notifications

- [ ] **3.1** On B, open Settings > Notifications. Android asks for permission.
      Allow it.
- [ ] **3.2** Close the app on B. On A, send B a friend request. Android asks A
      for permission only now. Allow it. B gets "New friend request".
- [ ] **3.3** Tap the notification on B. The app opens on FRIENDS with the
      request.
- [ ] **3.4** Accept it on B. A gets "Friend request accepted".
- [ ] **3.5** On both phones, open COMPETE and tap START YOUR FREE MONTH.
- [ ] **3.6** Keep the app open on B. On A, send B a 7-day challenge. B gets a
      notification, and tapping it opens the challenges.
- [ ] **3.7** Accept it on B. A is notified, and both phones say it starts
      tomorrow. Leave this challenge running for section 5.
- [ ] **3.8** In B's phone settings, turn off "Challenges" for ANODOS. Send B
      another challenge with a different contest. B gets no notification, but the
      invite is in the app. Turn "Challenges" back on.
- [ ] **3.9** Log out on B and send B a third challenge. B gets no notification.
      Log in again on B.

- [ ] **3.10** On A, tap ••• next to B in FRIENDS and choose REPORT. The report
      arrives at your support address.
- [ ] **3.11** Block someone who isn't B, for example a third account. Neither of you
      finds the other in the search. Unblock them under Settings > Blocked People.

## 4. Activity

- [ ] **4.1** On A, turn on SHARE MY WORKOUTS, then finish a new workout. B sees
      it under GYM ACTIVITY, but none of A's older workouts.
- [ ] **4.2** Turn sharing off on A. A's workouts disappear from B.

## 5. Over the next days

- [ ] **5.1** Log at least one workout on both phones while the challenge runs.
      The score is the same on both.
- [ ] **5.2** Nine days after step 3.7, from 9 in the morning, both phones get the
      result. It takes that long because the challenge starts a day later, runs 7
      days and leaves one day for late uploads.
- [ ] **5.3** Open the app that day. You are still logged in on both phones. Being
      logged out only happens after 30 days without opening the app.

## 6. Subscription

Only with a Google account that is a license tester. Otherwise it costs real money.

- [ ] **6.1** On A, open Settings > Compete Subscription. The plans show your prices
      in the right currency.
- [ ] **6.2** Tap SUBSCRIBE and close Google's payment screen. Nothing is bought and
      no error appears.
- [ ] **6.3** Tap SUBSCRIBE again. While Google's payment screen is open, switch to
      another app and back. The payment screen is still there.
- [ ] **6.4** Finish the purchase. The screen changes to YOUR SUBSCRIPTION with the
      renewal date.
- [ ] **6.5** Tap MANAGE OR CANCEL. Google Play opens. Cancel there and go back to
      ANODOS. It says until when you keep COMPETE.
- [ ] **6.6** Wait until that time has passed. Test subscriptions only last minutes.
      The screen offers the plans again.
- [ ] **6.7** Tap a notification while the app is open in the background. The same
      app comes back, not a second copy. Buying needed a change to how Android
      starts the app, and this checks it.

## 7. Deleting an account

Do this last, with an account you don't need any more.

- [ ] **7.1** On B, open Settings > Delete Account. If B has a subscription, the
      screen says to cancel it first, and OPEN GOOGLE PLAY opens the right page.
- [ ] **7.2** Enter the password and delete the account. B is back at the start, and
      logging in no longer works.
- [ ] **7.3** On A, B is gone from the friends and challenges.
- [ ] **7.4** In Supabase, B's photo is gone from `profile-photos`.
- [ ] **7.5** Create a new account on B. In the phone's browser, open
      `/delete-account` on your backend's address, ask for a code and delete the
      account with it.
