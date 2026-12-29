// The web page where people can delete their account without the app. Google
// Play requires one. It works without JavaScript, which the server's security
// headers would block inside a page.

type Page = {
  /** SENT: a code was emailed, so ask for that instead of the password. */
  step?: 'START' | 'SENT' | 'DELETED';
  email?: string;
  error?: string;
};

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

const STYLE = `
  body { margin: 0; background: #0B0E14; color: #F5F6FA; font: 16px/1.55 system-ui, sans-serif; }
  main { max-width: 480px; margin: 0 auto; padding: 48px 24px; }
  .brand { color: #FF6B35; font-weight: 800; letter-spacing: 2px; margin: 0; }
  h1 { font-size: 30px; line-height: 1.2; margin: 8px 0 16px; }
  h2 { font-size: 18px; margin: 32px 0 8px; }
  p, ul { color: #B4B9C9; }
  ul { padding-left: 20px; }
  a { color: #FF8A5C; }
  form { background: #141821; border: 1px solid #262C3A; border-radius: 16px; padding: 20px; margin: 24px 0; }
  label { display: block; font-weight: 600; margin-bottom: 16px; }
  input:not([type=checkbox]) { box-sizing: border-box; width: 100%; margin-top: 6px; padding: 12px; font: inherit; color: inherit; background: #0B0E14; border: 1px solid #5C6479; border-radius: 10px; }
  .check { font-weight: 400; }
  button { width: 100%; padding: 14px; font: inherit; font-weight: 700; color: #F5F6FA; background: none; border: 1px solid #5C6479; border-radius: 12px; cursor: pointer; }
  .delete { background: #B3261E; border-color: #B3261E; }
  [role=alert] { color: #FFB4AB; border: 1px solid #B3261E; border-radius: 12px; padding: 12px 16px; }
`;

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
payment. RevenueCat knows you by a random number, not by your name or email address.</p>
${SUBSCRIPTION}`;
};

export const deleteAccountPage = (page: Page = {}) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Delete your ANODOS account</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<p class="brand">ANODOS</p>
${page.step === 'DELETED' ? DELETED : form(page)}
</main>
</body>
</html>
`;
