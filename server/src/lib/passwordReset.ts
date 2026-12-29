import { createHmac, randomInt } from 'crypto';
import { Resend } from 'resend';

export const RESET_CODE_MINUTES = 30;

// No characters that look alike (0/O, 1/I/L), since people type this.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** About 850 billion possibilities, far too many to guess in 30 minutes. */
export const createResetCode = () =>
  Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(
    ''
  );

/** Keyed, so a leaked database is not enough to work the code out. */
export const hashResetCode = (code: string, secret: string) =>
  createHmac('sha256', secret)
    // Accept it however it was typed: "abcd-2345" is ABCD2345.
    .update(`password-reset:${code.toUpperCase().replace(/[^A-Z0-9]/g, '')}`)
    .digest('hex');

// Development only: prints the code instead of sending an email.
const printsCodes = () =>
  process.env.NODE_ENV !== 'production' &&
  process.env.EMAIL_TO_CONSOLE === 'true';

export const canSendEmail = () =>
  printsCodes() ||
  Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

const EMAILS = {
  reset: {
    name: 'password reset code',
    use: 'Enter it in the app',
    result: 'choose a new password',
    otherwise: 'Your password stays the same.',
  },
  delete: {
    name: 'account deletion code',
    use: 'Enter it on the web page',
    result: 'delete your account and everything in it',
    otherwise: 'Your account stays as it is.',
  },
};

export async function sendResetCode(
  email: string,
  code: string,
  purpose: keyof typeof EMAILS
) {
  const { name, use, result, otherwise } = EMAILS[purpose];
  const readable = `${code.slice(0, 4)}-${code.slice(4)}`;

  if (printsCodes()) {
    console.log(`ANODOS ${name} for ${email}: ${readable}`);
    return;
  }

  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.EMAIL_FROM!,
    to: email,
    subject: `Your ANODOS ${name}`,
    text: [
      `Your ANODOS ${name} is ${readable}`,
      '',
      `${use} within ${RESET_CODE_MINUTES} minutes to ${result}.`,
      '',
      `If you didn't ask for this, you can ignore this email. ${otherwise} Never share this code with anyone.`,
    ].join('\n'),
  });

  if (error) throw new Error(`Resend: ${error.message}`);
}
