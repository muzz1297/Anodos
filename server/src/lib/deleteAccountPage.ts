import { backupNote, escapeHtml, webPage } from './webPage';

// The web page where people can delete their account without the app. Google
// Play requires one.

type Page = {
  /** SENT: a code was emailed, so ask for that instead of the password. */
  step?: 'START' | 'SENT' | 'DELETED';
  email?: string;
  error?: string;
};

const SUBSCRIPTION = `<p><strong>Deleting your account doesn't cancel a subscription.</strong> If you
pay for Compete, cancel it in
<a href="https://play.google.com/store/account/subscriptions">Google Play</a>, or you will keep
being charged.</p>`;

const DELETED = `<h1>Your account is deleted</h1>
<p>Your ANODOS account and its data are gone. You can remove the app from your phone.</p>
${SUBSCRIPTION}`;

const form = ({ step, email = '', error }: Page) => {
  const emailField = `<label>Email
    <input type="email" name="email" value="${escapeHtml(email)}" autocomplete="email" required>
  </label>`;

  return `<h1>Delete your ANODOS account</h1>
${error ? `<p role="alert">${escapeHtml(error)}</p>` : ''}
${
  step === 'SENT'
    ? '<p role="status">If an account uses this email, a code is on its way. Enter it below to delete the account.</p>'
    : `<p>Log in below to delete your account. You don't need the app. If you still have it, you can
also open Settings &gt; Delete Account there.</p>`
}
<form method="post" action="/delete-account">
  ${emailField}
  ${
    step === 'SENT'
      ? `<label>Code from the email
    <input name="code" autocomplete="one-time-code" autocapitalize="characters" required>
  </label>`
      : `<label>Password
    <input type="password" name="password" autocomplete="current-password" required>
  </label>`
  }
  <label class="check">
    <input type="checkbox" name="confirm" value="yes" required>
    I understand that this can't be undone.
  </label>
  <button class="delete">Delete my account</button>
</form>
${
  step === 'SENT'
    ? '<p><a href="/delete-account">Start again</a></p>'
    : `<h2>Forgot your password?</h2>
<p>We can email you a code to use instead.</p>
<form method="post" action="/delete-account/code">
  ${emailField}
  <button>Email me a code</button>
</form>`
}
<h2>What is deleted</h2>
<p>This happens immediately and for good:</p>
<ul>
  <li>your name, username, email address, password and photo</li>
  <li>all workouts, personal records, rest days and settings</li>
  <li>your friendships, battles and challenges, also for the friends you shared them with</li>
</ul>
<h2>What is kept</h2>
<p>If you bought a subscription, Google and our payment service RevenueCat keep the record of the
payment. RevenueCat knows you by a random number, which it also keeps, but not by your name or email
address.</p>
${backupNote()}
${SUBSCRIPTION}
<p><a href="/privacy">Privacy Policy</a></p>`;
};

export const deleteAccountPage = (page: Page = {}) =>
  webPage(
    'Delete your ANODOS account',
    page.step === 'DELETED' ? DELETED : form(page)
  );
