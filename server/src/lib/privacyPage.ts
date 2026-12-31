import {
  backupNote,
  escapeHtml,
  operatorName,
  supportEmail,
  webPage,
} from './webPage';

// Has to match what the app and the server really do. When a change collects,
// shares or keeps something new, update the text and the date, and the Data
// safety form in the Play Console.
const UPDATED = '31 December 2026';

// Visible on the page, so a missing setting is noticed before publishing.
const missing = (setting: string) => `<strong>[${setting} is not set]</strong>`;

export const privacyPage = () => {
  const email = supportEmail();
  const operator = operatorName();
  const contact = email
    ? `<a href="mailto:${escapeHtml(encodeURI(email))}">${escapeHtml(email)}</a>`
    : missing('SUPPORT_EMAIL');

  return webPage(
    'ANODOS Privacy Policy',
    `<h1>Privacy Policy</h1>
<p>Last updated: ${UPDATED}</p>
<p>ANODOS is a workout tracker in which you can also compete with friends. This policy says what the
app knows about you, who else sees it, and how to have it deleted.</p>
<p>ANODOS is run by ${operator ? escapeHtml(operator) : missing('OPERATOR_NAME')}. For anything about your
data, write to ${contact}.</p>

<h2>In short</h2>
<ul>
  <li>We use your data to run the app. We don't sell it, and there is no advertising in the app.</li>
  <li>The app doesn't use your location, contacts or microphone. It uses the camera only while you have it
  count your push-ups or pull-ups or film a set, and those videos are never sent to us.</li>
  <li>You can delete your account and its data at any time.</li>
</ul>

<h2>What we collect</h2>
<ul>
  <li><strong>Your account:</strong> name, username, email address and password. We only store the password
  in a scrambled form that can't be turned back. We also store when you accepted the Terms.</li>
  <li><strong>Your profile:</strong> training experience, goals, rest days and units, and a photo if you
  add one.</li>
  <li><strong>Your training:</strong> workouts with their times, exercises, sets, weights and reps, and the
  personal records in them. If the camera counted your reps, we store the number it counted.</li>
  <li><strong>Friends and competition:</strong> friend requests, friendships and challenges, and who you
  have blocked.</li>
  <li><strong>Reports:</strong> if you report someone, who you reported and what you wrote. The person isn't
  told who reported them.</li>
  <li><strong>Your phone:</strong> its name or model, whether it runs Android or iOS, and when you logged in
  and last used the app on it. You see this list under Settings &gt; Privacy &amp; Security. If you allow
  notifications, we also store the address they are sent to.</li>
  <li><strong>Your subscription:</strong> whether you have used the free month or have a subscription, and
  until when. We never see your card or bank details, because you pay Google.</li>
  <li><strong>Your IP address:</strong> the server uses it for up to an hour to stop repeated login
  attempts. Our hosting company may also keep it in its logs.</li>
</ul>
<p>We use all this to show you your training, to run the features you use with friends, to send the
notifications and emails you ask for, to handle subscriptions, and to keep accounts safe.</p>
<p>A workout that isn't uploaded yet is stored on your phone only.</p>

<h2>The camera</h2>
<p>You can let the camera count your push-ups and pull-ups. The app asks for permission the first time. Your
phone itself looks for the position of your arms and body in the picture. The video and those positions are not
saved, and they are not sent to us or anyone else. Without the camera, you can type in your reps yourself.</p>
<p>You can also film your sets. These videos have no sound. The app saves the ones you keep on your phone and
doesn't upload them, so neither we nor your friends can see them. On an iPhone, your own iCloud backup can
include them if you have it turned on. You can delete each one in the app. Deleting your
account in the app deletes all of yours on that phone, and so does removing the app. Logging out doesn't.</p>

<h2>What other users see</h2>
<ul>
  <li><strong>Everyone with an account</strong> can find you by your username or ANODOS ID, and then sees
  those, your name and your training experience.</li>
  <li><strong>Friends who have Compete, if you have it too,</strong> also see your personal records, how many
  days you trained and your streak, in battles and on the leaderboard.</li>
  <li><strong>The other person in a challenge</strong> sees your score in it.</li>
  <li><strong>All your friends</strong> see your new workouts if you turn on activity sharing. It is off until
  you do, and you can turn it off again under Settings &gt; Activity Sharing.</li>
</ul>
<p>The app shows your photo only to you. It is stored at a long, random web address that anyone who has
the address could open.</p>
<p>Nobody sees your email address except us and the services below.</p>

<h2>Services we use</h2>
<p>These companies handle data for us, and only what they need for their part:</p>
<ul>
  <li><strong>Supabase</strong> stores our database and the photos.</li>
  <li><strong>Our hosting company</strong> runs the server that the app talks to.</li>
  <li><strong>Resend</strong> sends our emails, such as password reset codes. It gets your email address and
  the text of the email.</li>
  <li><strong>Expo and Google Firebase</strong> deliver notifications. They get the notification's text, which
  can include a friend's name, and the address of your phone.</li>
  <li><strong>Google Play</strong> handles payments, under
  <a href="https://policies.google.com/privacy">Google's own privacy policy</a>.</li>
  <li><strong>RevenueCat</strong> keeps track of subscriptions. It gets a random account number, technical
  details of your phone and app such as the country and version, and your purchases, but not your name,
  email address or training.</li>
</ul>
<p>Their servers may be in other countries than yours. Apart from this, we only pass data on if the law
requires it.</p>

<h2>How we protect it</h2>
<p>Everything between the app and our server is encrypted on the way. Your login is kept in your phone's
protected storage. You can log out any phone under Settings &gt; Privacy &amp; Security.</p>

<h2>How long we keep it</h2>
<p>We keep your data until you delete your account, even if you stop using the app. Deleting takes effect
immediately and covers everything listed above, except:</p>
<ul>
  <li>Google and RevenueCat keep records of purchases. RevenueCat also keeps the random account number.</li>
  <li>Emails and notifications that were already sent, including reports emailed to us, and server logs, stay with the services above until
  they delete them.</li>
</ul>
${backupNote()}

<h2>Your choices</h2>
<ul>
  <li>Change your profile and photo in the app, under Settings &gt; Edit Profile and on your profile.</li>
  <li>Remove or block someone: tap ••• next to their name. Someone you block can't find you, contact you
  or see your training.</li>
  <li>Turn activity sharing and notifications on or off in Settings.</li>
  <li>Delete your account under Settings &gt; Delete Account, or
  <a href="/delete-account">on this website</a>.</li>
  <li>Write to ${contact} to get a copy of your data, to correct something you can't change yourself, or to
  complain. You can also complain to the data protection authority where you live.</li>
</ul>

<h2>Age</h2>
<p>ANODOS is only for people aged 18 or over. If you know of a younger user, please write to us and we will
delete the account.</p>

<h2>Changes</h2>
<p>When this policy changes, we update this page and the date at the top.</p>`,
    true
  );
};
