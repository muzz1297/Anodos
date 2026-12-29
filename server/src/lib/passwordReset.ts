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

export async function sendResetCode(email: string, code: string) {
  const readable = `${code.slice(0, 4)}-${code.slice(4)}`;

  if (printsCodes()) {
    console.log(`Password reset code for ${email}: ${readable}`);
    return;
  }

  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.EMAIL_FROM!,
    to: email,
    subject: 'Your ANODOS password reset code',
    text: [
      `Your ANODOS password reset code is ${readable}`,
      '',
      `Enter it in the app within ${RESET_CODE_MINUTES} minutes to choose a new password.`,
      '',
      "If you didn't ask for this, you can ignore this email. Your password stays the same. Never share this code with anyone.",
    ].join('\n'),
  });

  if (error) throw new Error(`Resend: ${error.message}`);
}
