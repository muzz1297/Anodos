import type { Report } from '@prisma/client';
import { canSendEmail, sendEmail } from './email';
import { supportEmail } from './webPage';

/** The app shows the same list. */
export const REPORT_REASONS: Record<string, string> = {
  NAME: 'Offensive name or username',
  HARASSMENT: 'Harassment or unwanted requests',
  IMPERSONATION: 'Pretends to be someone else',
  CHEATING: 'Made-up workouts',
  UNDERAGE: 'Under 18',
  OTHER: 'Something else',
};

export const MAX_REPORT_LENGTH = 1000;

type Person = { username: string; name: string | null; unique_id: string };

const describe = ({ name, username, unique_id }: Person) =>
  `${name ? `${name}, ` : ''}@${username}, ${unique_id}`;

/** The report is already saved, so a failed email doesn't lose it. */
export async function emailReport(
  report: Report,
  reporter: Person,
  reported: Person
) {
  const to = supportEmail();

  if (!to || !canSendEmail()) {
    console.error(
      `Report ${report.id} is saved but not emailed: SUPPORT_EMAIL, RESEND_API_KEY or EMAIL_FROM is missing`
    );
    return;
  }

  await sendEmail({
    to,
    subject: `ANODOS report: ${REPORT_REASONS[report.reason]}`,
    text: [
      `Reported: ${describe(reported)}`,
      `Reported by: ${describe(reporter)}`,
      `Reason: ${REPORT_REASONS[report.reason]}`,
      '',
      report.details ?? 'No details given.',
      '',
      'To delete the reported account for good, run this in server/:',
      `npm run remove-user -- ${reported.unique_id}`,
    ].join('\n'),
  });
}
