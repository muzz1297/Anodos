// The few pages the backend shows in a browser. They work without JavaScript,
// which the server's security headers would block inside a page.

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

/** Where users can write to. Shown publicly, in the app and on the web. */
export const supportEmail = () => process.env.SUPPORT_EMAIL?.trim() || null;

/** The person or company behind the app. */
export const operatorName = () => process.env.OPERATOR_NAME?.trim() || null;

export const backupNote = () => {
  const days = Number(process.env.BACKUP_DAYS);

  return days > 0
    ? `<p>Our database backups can still hold deleted data for up to ${days} days. After that it is
gone there too.</p>`
    : '';
};

const STYLE = `
  body { margin: 0; background: #0B0E14; color: #F5F6FA; font: 16px/1.55 system-ui, sans-serif; }
  main { max-width: 480px; margin: 0 auto; padding: 48px 24px; }
  main.long { max-width: 680px; }
  .brand { color: #FF6B35; font-weight: 800; letter-spacing: 2px; margin: 0; }
  h1 { font-size: 30px; line-height: 1.2; margin: 8px 0 16px; }
  h2 { font-size: 18px; margin: 32px 0 8px; }
  p, ul { color: #B4B9C9; }
  strong { color: #F5F6FA; }
  ul { padding-left: 20px; }
  li { margin-bottom: 6px; }
  a { color: #FF8A5C; }
  form { background: #141821; border: 1px solid #262C3A; border-radius: 16px; padding: 20px; margin: 24px 0; }
  label { display: block; font-weight: 600; margin-bottom: 16px; }
  input:not([type=checkbox]) { box-sizing: border-box; width: 100%; margin-top: 6px; padding: 12px; font: inherit; color: inherit; background: #0B0E14; border: 1px solid #5C6479; border-radius: 10px; }
  .check { font-weight: 400; }
  button { width: 100%; padding: 14px; font: inherit; font-weight: 700; color: #F5F6FA; background: none; border: 1px solid #5C6479; border-radius: 12px; cursor: pointer; }
  .delete { background: #B3261E; border-color: #B3261E; }
  [role=alert] { color: #FFB4AB; border: 1px solid #B3261E; border-radius: 12px; padding: 12px 16px; }
`;

/** `body` is HTML, so anything a user typed has to be escaped in it. */
export const webPage = (title: string, body: string, isLong = false) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${STYLE}</style>
</head>
<body>
<main${isLong ? ' class="long"' : ''}>
<p class="brand">ANODOS</p>
${body}
</main>
</body>
</html>
`;
