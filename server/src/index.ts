import 'dotenv/config';
import { app, sendChallengeResults } from './app';
import { operatorName, supportEmail } from './lib/webPage';

const PORT = process.env.PORT || 8080;

app.listen(PORT, () => {
  console.log(`ANODOS Server listening on port ${PORT}`);

  if (!supportEmail() || !operatorName()) {
    console.warn(
      'SUPPORT_EMAIL or OPERATOR_NAME is missing, so the privacy policy is incomplete.'
    );
  }
});

// Results are sent from 9:00 in the players' time zone.
setInterval(
  () =>
    sendChallengeResults().catch((error) =>
      console.error('Challenge results error:', error)
    ),
  10 * 60 * 1000
);
