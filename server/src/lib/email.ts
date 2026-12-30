import { Resend } from 'resend';

/** Development only: emails are printed instead of sent. */
export const printsEmails = () =>
  process.env.NODE_ENV !== 'production' &&
  process.env.EMAIL_TO_CONSOLE === 'true';

export const canSendEmail = () =>
  printsEmails() ||
  Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export async function sendEmail(email: {
  to: string;
  subject: string;
  text: string;
}) {
  if (printsEmails()) {
    console.log(`Email to ${email.to}: ${email.subject}\n${email.text}`);
    return;
  }

  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.EMAIL_FROM!,
    ...email,
  });

  if (error) throw new Error(`Resend: ${error.message}`);
}
