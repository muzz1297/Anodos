
import 'dotenv/config';
import multer from 'multer';
import { ACTIVITY_SELECT, describeActivity } from './lib/activity';
import {
  addDays,
  CHALLENGE_INCLUDE,
  CHALLENGE_LENGTHS,
  CHALLENGE_METRICS,
  challengeDates,
  challengeDaysLeft,
  challengePhase,
  challengeScore,
  isOpen,
  isResultDue,
  METRIC_NAMES,
} from './lib/challenges';
import {
  COMPETE_SELECT,
  competeStatus,
  RENEWAL_DAYS,
  subscriptionNeedsCheck,
} from './lib/compete';
import {
  canCheckSubscriptions,
  customersIn,
  isFromRevenueCat,
  refreshSubscription,
} from './lib/subscription';
import { consistency, dayNumberIn, parseTimeZone } from './lib/consistency';
import { deleteAccount } from './lib/deleteAccount';
import { deleteAccountPage } from './lib/deleteAccountPage';
import { canSendEmail } from './lib/email';
import {
  createResetCode,
  hashResetCode,
  RESET_CODE_MINUTES,
  sendResetCode,
} from './lib/passwordReset';
import {
  blockUser,
  friendshipOf,
  isBlocked,
  lockPair,
  removeFriend,
} from './lib/people';
import { isExpoPushToken, sendPush, type PushMessage } from './lib/push';
import {
  emailReport,
  MAX_REPORT_LENGTH,
  REPORT_REASONS,
} from './lib/reports';
import {
  dateOfDay,
  parseRestDays,
  REST_DAY_SELECT,
  restDayStatus,
  SINCE_ALWAYS,
  weekStart,
  type RestDayPlan,
} from './lib/restDays';
import { privacyPage } from './lib/privacyPage';
import { repCounter } from './lib/repCounter';
import { supabaseAdmin } from './lib/supabase';
import { supportEmail } from './lib/webPage';
import {
  bestLifts,
  isBetterLift,
  parseCompletedWorkout,
  WorkoutValidationError,
} from './lib/workouts';

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'crypto';
import { Prisma, PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();
export const app = express();
const COMPETE_TEST_MODE =
  process.env.NODE_ENV !== 'production' &&
  process.env.COMPETE_TEST_MODE === 'true';
const JWT_SECRET: jwt.Secret = process.env.JWT_SECRET || (() => {
  throw new Error('JWT_SECRET is missing from server/.env');
})();

// Using the app keeps a phone logged in. One that hasn't been used for this long
// has to log in again. Tokens carry no end date of their own: every request
// checks the session they belong to.
const SESSION_IDLE_DAYS = 30;

/** Sessions last used before this are over. */
const oldestLiveSession = () =>
  new Date(Date.now() - SESSION_IDLE_DAYS * 24 * 60 * 60 * 1000);

// Number of reverse proxies in front of the server. Needed when hosted, or
// every user appears to share the proxy's IP address in the rate limits.
if (process.env.TRUST_PROXY) {
  app.set('trust proxy', Number(process.env.TRUST_PROXY));
}

const TOO_MANY_ATTEMPTS = {
  error: 'Too many attempts. Please wait a few minutes and try again.',
  code: 'RATE_LIMITED',
};

/** For limits shared with the web page, where JSON would look broken. */
const tooManyAttempts = (req: Request) =>
  req.path.startsWith('/delete-account')
    ? deleteAccountPage({ error: TOO_MANY_ATTEMPTS.error })
    : TOO_MANY_ATTEMPTS;

const requestEmail = (req: Request) =>
  String(req.body?.email ?? '').trim().toLowerCase();

const loginKey = (req: Request) =>
  `${ipKeyGenerator(req.ip ?? '')}|${requestEmail(req)}`;

// Only failed logins count, per account and network.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooManyAttempts,
  keyGenerator: loginKey,
});

// Stops anyone from flooding an inbox, whatever network they use.
const resetEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooManyAttempts,
  keyGenerator: requestEmail,
});

const resetNetworkLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooManyAttempts,
});

const resetCodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: TOO_MANY_ATTEMPTS,
  keyGenerator: loginKey,
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: TOO_MANY_ATTEMPTS,
});

const passwordChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: TOO_MANY_ATTEMPTS,
  keyGenerator: (req) => (req as AuthenticatedRequest).authUserId ?? '',
});

// Each new challenge notifies the other person.
const challengeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: TOO_MANY_ATTEMPTS,
  keyGenerator: (req) => (req as AuthenticatedRequest).authUserId ?? '',
});

// Each one asks RevenueCat, which allows 480 a minute for all users together.
const subscriptionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: TOO_MANY_ATTEMPTS,
  keyGenerator: (req) => (req as AuthenticatedRequest).authUserId ?? '',
});

// Each one sends an email.
const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: TOO_MANY_ATTEMPTS,
  keyGenerator: (req) => (req as AuthenticatedRequest).authUserId ?? '',
});

const REST_DAYS_ERROR = 'Choose between 1 and 5 rest days';

/** Not awaited: the answer to the user shouldn't wait for Expo. */
const notify = (userId: string, message: PushMessage) =>
  void sendPush(prisma, userId, oldestLiveSession(), message);

const displayName = (user: { name: string | null; username: string }) =>
  user.name || user.username;

// The only user fields that may leave the server.
const PUBLIC_USER_SELECT = {
  id: true,
  unique_id: true,
  email: true,
  username: true,
  name: true,
  profile_photo_url: true,
  experience_level: true,
  goals: true,
  weekly_workout_days: true,
  unit_preference: true,
  compete_subscription_status: true,
  created_at: true,
} satisfies Prisma.UserSelect;

type AuthenticatedRequest = Request & {
  authUserId?: string;
  authSessionId?: string;
};

app.use(helmet());
app.use(cors());
app.use(express.json());

const profilePhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
  fileFilter: (_req, file, callback) => {
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return callback(
        Object.assign(
          new Error('Only JPG, PNG and WebP images are allowed.'),
          { status: 400, expose: true }
        )
      );
    }

    callback(null, true);
  },
});

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

// Generate a unique ANODOS ID
function generateAnodosId(): string {
  return `ANODOS-${randomBytes(4).toString('hex').toUpperCase()}`;
}


async function authenticateToken(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const authReq = req as AuthenticatedRequest;
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Authentication required',
    });
  }

  const token = authHeader.split(' ')[1];

  let decoded: jwt.JwtPayload;

  try {
    decoded = jwt.verify(token, JWT_SECRET) as jwt.JwtPayload;
  } catch {
    return res.status(401).json({
      error: 'Session expired. Please log in again.',
      code: 'SESSION_INVALID',
    });
  }

  if (
    typeof decoded.sub !== 'string' ||
    !Number.isInteger(decoded.sessionVersion) ||
    typeof decoded.sessionId !== 'string'
  ) {
    return res.status(401).json({
      error: 'Invalid session. Please log in again.',
      code: 'SESSION_INVALID',
    });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        session_version: true,
      },
    });

    if (!user || user.session_version !== decoded.sessionVersion) {
      return res.status(401).json({
        error: 'Session expired. Please log in again.',
        code: 'SESSION_REVOKED',
      });
    }

    const session = await prisma.deviceSession.findUnique({
      where: {
        session_id: decoded.sessionId,
      },
    });

    if (
      !session ||
      session.user_id !== user.id ||
      session.revoked_at !== null ||
      session.last_active <= oldestLiveSession()
    ) {
      return res.status(401).json({
        error: 'This device session is no longer active.',
        code: 'DEVICE_SESSION_REVOKED',
      });
    }

    // Once a minute is precise enough and avoids a write on every request.
    if (Date.now() - session.last_active.getTime() > 60 * 1000) {
      await prisma.deviceSession.updateMany({
        where: {
          session_id: decoded.sessionId,
        },
        data: {
          last_active: new Date(),
        },
      });
    }

    authReq.authUserId = user.id;
    authReq.authSessionId = session.session_id;

    return next();
  } catch (error) {
    console.error('Authentication error:', error);

    return res.status(500).json({
      error: 'Authentication service unavailable',
    });
  }
}

// HEALTH CHECK
app.get('/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    // The visitor's own address, so that "npm run check-online" can tell whether
    // TRUST_PROXY is right.
    res.json({ status: 'healthy', timestamp: new Date(), ip: req.ip });
  } catch (error) {
    console.error('Health check failed:', error);
    res.status(500).json({ status: 'unhealthy' });
  }
});

// PRIVACY POLICY, linked from the app and the Play Store
app.get('/privacy', (_req, res) => {
  res.send(privacyPage());
});

// THE CAMERA SCREEN OF THE APP
app.use('/rep-counter', repCounter);

// WHERE USERS CAN GET HELP
app.get('/api/support', (_req, res) => {
  res.json({ email: supportEmail() });
});

// USER REGISTRATION

app.post('/api/auth/register', registerLimiter, async (req, res) => {
  try {
    const {
      email,
      username,
      password,
      name,
      experience_level,
      goals,
      rest_days,
      deviceName,
      deviceType,
      terms_accepted,
      terms_version,
    } = req.body;

    if (!email || !username || !password) {
      return res.status(400).json({
        error: 'Email, username and password are required',
      });
    }

    if (terms_accepted !== true || terms_version !== '1.0') {
      return res.status(400).json({
        error: 'You must accept the current ANODOS Terms & Conditions to register.',
        code: 'TERMS_ACCEPTANCE_REQUIRED',
      });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const cleanUsername = String(username).trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        error: 'Invalid email address',
      });
    }

    if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
      return res.status(400).json({
        error:
          'Username must be 3-20 characters and contain only letters, numbers or underscores',
      });
    }

    // bcrypt ignores everything after 72 bytes.
    if (
      typeof password !== 'string' ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    ) {
      return res.status(400).json({
        error: 'Password must contain between 8 and 72 characters',
      });
    }

    const restDays = parseRestDays(rest_days);

    // Without them the app asks later, before it shows a streak.
    if (rest_days !== undefined && !restDays) {
      return res.status(400).json({ error: REST_DAYS_ERROR });
    }

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email: cleanEmail },
          { username: cleanUsername },
        ],
      },
    });

    if (existingUser) {
      return res.status(409).json({
        error: 'Email or username is already registered',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const sessionId = randomBytes(32).toString('hex');

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          unique_id: generateAnodosId(),
          terms_version: '1.0',
          terms_accepted_at: new Date(),
          email: cleanEmail,
          password_hash: passwordHash,
          username: cleanUsername,
          name: name ? String(name).trim() : null,
          experience_level: experience_level
            ? String(experience_level)
            : null,
          goals: Array.isArray(goals)
            ? goals.filter(
                (goal: unknown) => typeof goal === 'string'
              )
            : [],
          ...(restDays && {
            rest_day_plans: {
              create: { days: restDays, starts_on: SINCE_ALWAYS },
            },
          }),
        },
        select: { ...PUBLIC_USER_SELECT, session_version: true },
      });

      await tx.deviceSession.create({
        data: {
          user_id: user.id,
          session_id: sessionId,
          device_name:
            typeof deviceName === 'string' && deviceName.trim()
              ? deviceName.trim().slice(0, 100)
              : 'Unknown Device',
          device_type:
            typeof deviceType === 'string' && deviceType.trim()
              ? deviceType.trim().slice(0, 30)
              : 'mobile',
        },
      });

      return user;
    });

    const { session_version, ...publicUser } = result;

    const token = jwt.sign(
      {
        sub: result.id,
        sessionVersion: session_version,
        sessionId,
      },
      JWT_SECRET
    );

    return res.status(201).json({
      message: 'Account created successfully',
      token,
      user: publicUser,
    });
  } catch (error) {
    // Two registrations raced for the same email or username.
    if (isUniqueViolation(error)) {
      return res.status(409).json({
        error: 'Email or username is already registered',
      });
    }

    console.error('Registration error:', error);

    return res.status(500).json({
      error: 'Unable to create account',
    });
  }
});



// USER LOGIN
app.post('/api/auth/login', loginLimiter, async (req, res) => {
  try {
    const { email, password, deviceName, deviceType } = req.body;

    if (!email || !password || typeof password !== 'string') {
      return res.status(400).json({
        error: 'Email and password are required',
      });
    }

    const user = await prisma.user.findUnique({
      where: {
        email: String(email).trim().toLowerCase(),
      },
      select: {
        ...PUBLIC_USER_SELECT,
        password_hash: true,
        session_version: true,
      },
    });

    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password',
      });
    }

    if (!user.password_hash) {
      return res.status(401).json({
        error: 'This account has no password yet. Use "Forgot password" to set one.',
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        error: 'Invalid email or password',
      });
    }

    // Create a unique session for this login
    const sessionId = randomBytes(32).toString('hex');

    const session = await prisma.deviceSession.create({
      data: {
        user_id: user.id,
        session_id: sessionId,
        device_name:
          typeof deviceName === 'string' && deviceName.trim()
            ? deviceName.trim().slice(0, 100)
            : 'Unknown Device',
        device_type:
          typeof deviceType === 'string' && deviceType.trim()
            ? deviceType.trim().slice(0, 30)
            : 'mobile',
      },
    });

    const token = jwt.sign(
      {
        sub: user.id,
        sessionVersion: user.session_version,
        sessionId: session.session_id,
      },
      JWT_SECRET
    );

    const { password_hash, session_version, ...safeUser } = user;

    return res.json({
      message: 'Login successful',
      token,
      user: safeUser,
    });
  } catch (error) {
    console.error('Login error:', error);

    return res.status(500).json({
      error: 'Unable to log in',
    });
  }
});

/** Proves that someone owns the account's email address. */
async function emailCode(email: string, purpose: 'reset' | 'delete') {
  const code = createResetCode();
  const { count } = await prisma.user.updateMany({
    where: { email },
    data: {
      password_reset_token_hash: hashResetCode(code, String(JWT_SECRET)),
      password_reset_expires_at: new Date(
        Date.now() + RESET_CODE_MINUTES * 60 * 1000
      ),
    },
  });

  // Not awaited: a slower answer would reveal that the account exists.
  if (count > 0) {
    sendResetCode(email, code, purpose).catch((error) =>
      console.error('Code email error:', error)
    );
  }
}

const withValidCode = (email: string, code: string) => ({
  email,
  password_reset_token_hash: hashResetCode(code, String(JWT_SECRET)),
  password_reset_expires_at: { gt: new Date() },
});

const isEmailAddress = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// SEND A PASSWORD RESET CODE
app.post(
  '/api/auth/forgot-password',
  resetNetworkLimiter,
  resetEmailLimiter,
  async (req, res) => {
    try {
      const email = requestEmail(req);

      if (!isEmailAddress(email)) {
        return res.status(400).json({ error: 'Invalid email address' });
      }

      if (!canSendEmail()) {
        console.error('Password reset: RESEND_API_KEY or EMAIL_FROM is missing');
        return res.status(503).json({
          error: 'Password reset is not available right now.',
        });
      }

      await emailCode(email, 'reset');

      return res.json({
        message: 'If an account uses this email, a code is on its way.',
      });
    } catch (error) {
      console.error('Forgot password error:', error);

      return res.status(500).json({ error: 'Unable to reset password' });
    }
  }
);

// SET A NEW PASSWORD WITH A RESET CODE
app.post('/api/auth/reset-password', resetCodeLimiter, async (req, res) => {
  try {
    const { code, newPassword } = req.body;

    if (typeof code !== 'string' || !code.trim()) {
      return res.status(400).json({ error: 'Enter the code from the email' });
    }

    if (
      typeof newPassword !== 'string' ||
      newPassword.length < 8 ||
      Buffer.byteLength(newPassword) > 72
    ) {
      return res.status(400).json({
        error: 'New password must contain between 8 and 72 characters',
      });
    }

    const validCode = withValidCode(requestEmail(req), code);
    const user = await prisma.user.findFirst({
      where: validCode,
      select: { id: true },
    });
    const passwordHash = user && (await bcrypt.hash(newPassword, 12));

    // Checks the code again while using it up, so it works only once.
    const changed =
      user &&
      (await prisma.$transaction(async (tx) => {
        const { count } = await tx.user.updateMany({
          where: { id: user.id, ...validCode },
          data: {
            password_hash: passwordHash,
            password_reset_token_hash: null,
            password_reset_expires_at: null,
            session_version: { increment: 1 },
          },
        });

        if (count === 0) return false;

        // Whoever knew the old password is logged out everywhere.
        await tx.deviceSession.updateMany({
          where: { user_id: user.id, revoked_at: null },
          data: { revoked_at: new Date() },
        });

        return true;
      }));

    if (!changed) {
      return res.status(400).json({
        error: 'This code is wrong or has expired. You can request a new one.',
        code: 'RESET_CODE_INVALID',
      });
    }

    // Forgotten-password attempts must not block the login that follows.
    loginLimiter.resetKey(loginKey(req));

    return res.json({ message: 'Password changed. You can log in now.' });
  } catch (error) {
    console.error('Reset password error:', error);

    return res.status(500).json({ error: 'Unable to reset password' });
  }
});

// LOGOUT FROM THIS DEVICE
app.post('/api/auth/logout', authenticateToken, async (req, res) => {
  try {
    await prisma.deviceSession.updateMany({
      where: {
        session_id: (req as AuthenticatedRequest).authSessionId!,
        revoked_at: null,
      },
      data: { revoked_at: new Date() },
    });

    return res.json({ message: 'Successfully logged out' });
  } catch (error) {
    console.error('Logout error:', error);

    return res.status(500).json({ error: 'Unable to log out' });
  }
});

// LOGOUT FROM ALL DEVICES
app.post('/api/auth/logout-all', authenticateToken, async (req, res) => {
  try {
    const authReq = req as AuthenticatedRequest;

 await prisma.$transaction([
  prisma.user.update({
    where: {
      id: authReq.authUserId!,
    },
    data: {
      session_version: {
        increment: 1,
      },
    },
  }),

  prisma.deviceSession.updateMany({
    where: {
      user_id: authReq.authUserId!,
      revoked_at: null,
    },
    data: {
      revoked_at: new Date(),
    },
  }),
]);
    return res.json({
      message: 'Successfully logged out from all devices',
    });
  } catch (error) {
    console.error('Logout all devices error:', error);

    return res.status(500).json({
      error: 'Unable to log out from all devices',
    });
  }
});

// GET CURRENT USER
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const authReq = req as AuthenticatedRequest;

    const user = await prisma.user.findUnique({
      where: { id: authReq.authUserId },
      select: { ...PUBLIC_USER_SELECT, ...COMPETE_SELECT, ...REST_DAY_SELECT },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const {
      compete_trial_started_at,
      compete_trial_consumed,
      compete_subscription_ends_at,
      rest_day_plans,
      ...publicUser
    } = user;
    const today = dayNumberIn(parseTimeZone(req.query.tz))(new Date());

    // Normally RevenueCat's webhook was here first. Not awaited: the app asks
    // again within a minute.
    if (subscriptionNeedsCheck(user) && canCheckSubscriptions()) {
      refreshSubscription(prisma, user.id).catch((error) =>
        console.error('Subscription check error:', error)
      );
    }

    return res.json({
      user: {
        ...publicUser,
        ...restDayStatus(rest_day_plans, today),
        compete: competeStatus(user),
      },
    });
  } catch (error) {
    console.error('Profile error:', error);

    return res.status(500).json({
      error: 'Unable to retrieve profile'
    });
  }
});

// CHOOSE REST DAYS
// The first choice counts at once. A change starts next Monday, so a missed day
// can't be turned into a rest day afterwards.
app.patch('/api/auth/rest-days', authenticateToken, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).authUserId!;
    const days = parseRestDays(req.body.rest_days);

    if (!days) {
      return res.status(400).json({ error: REST_DAYS_ERROR });
    }

    const today = dayNumberIn(parseTimeZone(req.query.tz))(new Date());
    const loadPlans = () =>
      prisma.restDayPlan.findMany({
        where: { user_id: userId },
        orderBy: { starts_on: 'asc' },
      });
    const current = restDayStatus(await loadPlans(), today).rest_days;

    if (current?.join() === days.join()) {
      // Back to what already applies: drop the change that was planned.
      await prisma.restDayPlan.deleteMany({
        where: { user_id: userId, starts_on: { gt: dateOfDay(today) } },
      });
    } else {
      const starts_on = current
        ? dateOfDay(weekStart(today) + 7)
        : SINCE_ALWAYS;

      await prisma.restDayPlan.upsert({
        where: { user_id_starts_on: { user_id: userId, starts_on } },
        update: { days },
        create: { user_id: userId, days, starts_on },
      });
    }

    return res.json(restDayStatus(await loadPlans(), today));
  } catch (error) {
    console.error('Rest days error:', error);

    return res.status(500).json({ error: 'Unable to save your rest days' });
  }
});

// UPDATE USER PROFILE
app.patch('/api/auth/profile', authenticateToken, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).authUserId;

    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const {
      name,
      username,
      experience_level,
      goals,
      unit_preference,
    } = req.body;

    const data: any = {};

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length > 60) {
        return res.status(400).json({ error: 'Invalid name' });
      }
      data.name = name.trim() || null;
    }

    if (username !== undefined) {
      const cleanUsername = String(username).trim().toLowerCase();

      if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
        return res.status(400).json({
          error: 'Username must be 3-20 characters and use only letters, numbers or underscores',
        });
      }

      const existingUser = await prisma.user.findFirst({
        where: {
          username: cleanUsername,
          id: { not: userId },
        },
      });

      if (existingUser) {
        return res.status(409).json({ error: 'Username is already taken' });
      }

      data.username = cleanUsername;
    }

    if (experience_level !== undefined) {
      if (
        experience_level !== null &&
        typeof experience_level !== 'string'
      ) {
        return res.status(400).json({ error: 'Invalid experience level' });
      }
      data.experience_level = experience_level;
    }

    if (goals !== undefined) {
      if (
        !Array.isArray(goals) ||
        !goals.every((goal: unknown) => typeof goal === 'string')
      ) {
        return res.status(400).json({ error: 'Invalid fitness goals' });
      }
      data.goals = goals;
    }

    if (unit_preference !== undefined) {
      if (!['kg', 'lb'].includes(unit_preference)) {
        return res.status(400).json({ error: 'Unit must be kg or lb' });
      }
      data.unit_preference = unit_preference;
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: 'No profile changes provided' });
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data,
      select: PUBLIC_USER_SELECT,
    });

    return res.json({
      message: 'Profile updated successfully',
      user,
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return res.status(409).json({ error: 'Username is already taken' });
    }

    console.error('Profile update error:', error);

    return res.status(500).json({
      error: 'Unable to update profile',
    });
  }
});

// UPLOAD PROFILE PHOTO
app.post(
  '/api/auth/profile-photo',
  
  authenticateToken,
  profilePhotoUpload.single('photo'),
  async (req, res) => {
    try {
      const userId = (req as AuthenticatedRequest).authUserId;

      if (!userId) {
        return res.status(401).json({
          error: 'Authentication required',
        });
      }

      if (!req.file) {
        return res.status(400).json({
          error: 'Please select a profile photo.',
        });
      }

      const extensions: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
      };

      const extension = extensions[req.file.mimetype];

      const filePath =
        `${userId}/${randomBytes(16).toString('hex')}.${extension}`;

      const { error: uploadError } = await supabaseAdmin
        .storage
        .from('profile-photos')
        .upload(filePath, req.file.buffer, {
          contentType: req.file.mimetype,
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) {
        throw uploadError;
      }

      const { data } = supabaseAdmin
        .storage
        .from('profile-photos')
        .getPublicUrl(filePath);

      const previous = await prisma.user.findUnique({
        where: { id: userId },
        select: { profile_photo_url: true },
      });

      const user = await prisma.user.update({
        where: { id: userId },
        data: {
          profile_photo_url: data.publicUrl,
        },
        select: {
          id: true,
          profile_photo_url: true,
        },
      });

      // The replaced photo is no longer referenced, so don't keep it around.
      const previousPath = previous?.profile_photo_url
        ?.split('/profile-photos/')[1];

      if (previousPath?.startsWith(`${userId}/`)) {
        const { error: removeError } = await supabaseAdmin
          .storage
          .from('profile-photos')
          .remove([previousPath]);

        if (removeError) {
          console.error('Old profile photo cleanup error:', removeError);
        }
      }

      return res.json({
        message: 'Profile photo updated successfully.',
        user,
      });
    } catch (error) {
      console.error('Profile photo upload error:', error);

      return res.status(500).json({
        error: 'Unable to upload profile photo.',
      });
    }
  }
);

// CHANGE PASSWORD
app.patch('/api/auth/change-password', authenticateToken, passwordChangeLimiter, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).authUserId;
    const { currentPassword, newPassword } = req.body;

    if (!userId) {
      return res.status(401).json({
        error: 'Authentication required',
      });
    }

    if (
      typeof currentPassword !== 'string' ||
      typeof newPassword !== 'string' ||
      !currentPassword ||
      !newPassword
    ) {
      return res.status(400).json({
        error: 'Current password and new password are required',
      });
    }

    if (newPassword.length < 8 || Buffer.byteLength(newPassword) > 72) {
      return res.status(400).json({
        error: 'New password must contain between 8 and 72 characters',
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        error: 'Your new password must be different from your current password',
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        password_hash: true,
      },
    });

    if (!user || !user.password_hash) {
      return res.status(404).json({
        error: 'User account not found',
      });
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      user.password_hash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        error: 'Your current password is incorrect',
      });
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 12);

    // Anyone who got in with the old password must not stay logged in.
    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: {
          password_hash: newPasswordHash,
          password_reset_token_hash: null,
          password_reset_expires_at: null,
        },
      }),
      prisma.deviceSession.updateMany({
        where: {
          user_id: userId,
          session_id: { not: (req as AuthenticatedRequest).authSessionId! },
          revoked_at: null,
        },
        data: { revoked_at: new Date() },
      }),
    ]);

    return res.json({
      message: 'Password changed successfully',
    });
  } catch (error) {
    console.error('Change password error:', error);

    return res.status(500).json({
      error: 'Unable to change password',
    });
  }
});

// DELETE THE ACCOUNT
app.post(
  '/api/auth/delete-account',
  authenticateToken,
  passwordChangeLimiter,
  async (req, res) => {
    try {
      const userId = (req as AuthenticatedRequest).authUserId!;
      const { password } = req.body;

      if (typeof password !== 'string' || !password) {
        return res.status(400).json({ error: 'Enter your password' });
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { password_hash: true },
      });

      if (
        !user?.password_hash ||
        !(await bcrypt.compare(password, user.password_hash))
      ) {
        return res.status(401).json({ error: 'Your password is incorrect' });
      }

      await deleteAccount(prisma, userId);

      return res.json({ message: 'Account deleted' });
    } catch (error) {
      console.error('Delete account error:', error);

      return res.status(500).json({
        error: 'Unable to delete your account. Please try again.',
      });
    }
  }
);

const pageForm = express.urlencoded({ extended: false });

// WEB PAGE TO DELETE AN ACCOUNT WITHOUT THE APP
app.get('/delete-account', (_req, res) => {
  res.send(deleteAccountPage());
});

app.post(
  '/delete-account/code',
  pageForm,
  resetNetworkLimiter,
  resetEmailLimiter,
  async (req, res) => {
    const email = requestEmail(req);
    const fail = (status: number, error: string) =>
      res.status(status).send(deleteAccountPage({ email, error }));

    try {
      if (!isEmailAddress(email)) return fail(400, 'Enter your email address.');

      if (!canSendEmail()) {
        console.error('Delete account: RESEND_API_KEY or EMAIL_FROM is missing');
        return fail(503, "We can't send emails right now. Please try again later.");
      }

      await emailCode(email, 'delete');

      return res.send(deleteAccountPage({ step: 'SENT', email }));
    } catch (error) {
      console.error('Delete account code error:', error);

      return fail(500, 'Something went wrong. Please try again.');
    }
  }
);

app.post('/delete-account', pageForm, loginLimiter, async (req, res) => {
  const email = requestEmail(req);
  const { password, code, confirm } = req.body;
  const usesCode = typeof code === 'string';
  const fail = (status: number, error: string) =>
    res
      .status(status)
      .send(
        deleteAccountPage({ step: usesCode ? 'SENT' : 'START', email, error })
      );

  try {
    if (confirm !== 'yes') {
      return fail(400, "Confirm that you understand this can't be undone.");
    }

    const user = await prisma.user.findFirst({
      where: usesCode ? withValidCode(email, code) : { email },
      select: { id: true, password_hash: true },
    });
    const allowed =
      user &&
      (usesCode ||
        (typeof password === 'string' &&
          user.password_hash !== null &&
          (await bcrypt.compare(password, user.password_hash))));

    if (!allowed) {
      return fail(
        401,
        usesCode
          ? 'This code is wrong or has expired.'
          : 'The email or password is incorrect.'
      );
    }

    await deleteAccount(prisma, user.id);

    return res.send(deleteAccountPage({ step: 'DELETED' }));
  } catch (error) {
    console.error('Delete account page error:', error);

    return fail(500, 'Your account could not be deleted. Please try again.');
  }
});

// START THE FREE COMPETE TRIAL
app.post('/api/compete/trial', authenticateToken, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).authUserId!;

    // The conditions are part of the update, so two taps can't start it twice.
    const { count } = await prisma.user.updateMany({
      where: {
        id: userId,
        compete_trial_started_at: null,
        compete_trial_consumed: false,
        // The opposite of "subscribed" in competeStatus().
        OR: [
          { compete_subscription_status: { not: 'active' } },
          {
            compete_subscription_ends_at: {
              lte: new Date(Date.now() - RENEWAL_DAYS * 24 * 60 * 60 * 1000),
            },
          },
        ],
      },
      data: {
        compete_trial_started_at: new Date(),
        compete_trial_consumed: true,
      },
    });

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: COMPETE_SELECT,
    });
    const compete = competeStatus(user);

    if (count === 0) {
      return res.status(409).json({
        error: compete.active
          ? 'You already have ANODOS COMPETE.'
          : 'You have already used your free trial.',
        code: 'TRIAL_UNAVAILABLE',
      });
    }

    return res.status(201).json({ compete });
  } catch (error) {
    console.error('Start trial error:', error);

    return res.status(500).json({ error: 'Unable to start your free trial' });
  }
});

// LOOK UP THE USER'S SUBSCRIPTION
// The app calls this after a purchase, so nobody waits for the webhook.
app.post(
  '/api/compete/subscription/refresh',
  authenticateToken,
  subscriptionLimiter,
  async (req, res) => {
    const unavailable = {
      error: 'Unable to check your subscription. Please try again.',
      code: 'SUBSCRIPTION_CHECK_FAILED',
    };

    if (!canCheckSubscriptions()) {
      console.error('REVENUECAT_SECRET_KEY or REVENUECAT_PROJECT_ID is missing');
      return res.status(503).json(unavailable);
    }

    try {
      const userId = (req as AuthenticatedRequest).authUserId!;
      await refreshSubscription(prisma, userId);
      const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: COMPETE_SELECT,
      });

      return res.json({ compete: competeStatus(user) });
    } catch (error) {
      console.error('Subscription refresh error:', error);

      return res.status(502).json(unavailable);
    }
  }
);

// REVENUECAT WEBHOOK: something changed for these users
app.post('/api/webhooks/revenuecat', async (req, res) => {
  if (!isFromRevenueCat(req.headers.authorization)) {
    return res.status(401).json({ error: 'Not allowed' });
  }

  try {
    const users = await prisma.user.findMany({
      where: { id: { in: customersIn(req.body?.event) } },
      select: { id: true },
    });
    await Promise.all(users.map(({ id }) => refreshSubscription(prisma, id)));

    return res.json({ received: true });
  } catch (error) {
    // Anything but a 200 makes RevenueCat try again later.
    console.error('RevenueCat webhook error:', error);

    return res.status(500).json({ error: 'Unable to update the subscription' });
  }
});

// GET USER RIVALRIES (AUTHENTICATED)
app.get(
  '/api/rivalry/:userId',
  authenticateToken,
  async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;

      const user = await prisma.user.findUnique({
        where: { id: authReq.authUserId }
      });

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      if (req.params.userId !== user.unique_id) {
        return res.status(403).json({
          error: 'You can only access your own rivalries'
        });
      }

      const connections = await prisma.connection.findMany({
      where: {
  status: 'ACCEPTED',
  OR: [
    { user_a_id: user.id },
    { user_b_id: user.id }
  ]
},
        include: {
          rivalry: true,
          user_a: {
            select: {
              unique_id: true,
              name: true,
              username: true,
              experience_level: true
            }
          },
          user_b: {
            select: {
              unique_id: true,
              name: true,
              username: true,
              experience_level: true
            }
          }
        }
      });

      return res.json({ connections });
    } catch (error) {
      console.error('Rivalry error:', error);

      return res.status(500).json({
        error: 'Unable to retrieve rivalries'
      });
    }
  }
);

// ==========================================
// ANODOS BATTLE API
// ==========================================

const RIVAL_SELECT = {
  id: true,
  unique_id: true,
  unit_preference: true,
  ...REST_DAY_SELECT,
  ...COMPETE_SELECT,
} satisfies Prisma.UserSelect;

const hasCompete = (user: Parameters<typeof competeStatus>[0]) =>
  COMPETE_TEST_MODE || competeStatus(user).active;

/** Loads both sides of a battle, or answers why there can't be one. */
async function loadBattle(
  req: Request,
  res: Response,
  rivalId = String(req.params.userId)
) {
  const currentUserId = (req as AuthenticatedRequest).authUserId!;

  // Rivals are found by their public ANODOS ID.
  const rival = await prisma.user.findUnique({
    where: { unique_id: rivalId },
    select: RIVAL_SELECT,
  });

  if (!rival) {
    res.status(404).json({ error: 'Rival not found' });
    return null;
  }

  if (rival.id === currentUserId) {
    res.status(400).json({ error: 'You cannot compete against yourself' });
    return null;
  }

  const connection = await prisma.connection.findFirst({
    where: {
      status: 'ACCEPTED',
      OR: [
        { user_a_id: currentUserId, user_b_id: rival.id },
        { user_a_id: rival.id, user_b_id: currentUserId },
      ],
    },
  });

  if (!connection) {
    res.status(403).json({
      error: 'You must be connected to this user to battle',
    });
    return null;
  }

  const currentUser = await prisma.user.findUniqueOrThrow({
    where: { id: currentUserId },
    select: RIVAL_SELECT,
  });

  if (!hasCompete(currentUser) || !hasCompete(rival)) {
    res.status(403).json({
      error: hasCompete(currentUser)
        ? 'Your rival needs ANODOS COMPETE too'
        : 'You need ANODOS COMPETE to battle',
      code: 'COMPETE_ACCESS_REQUIRED',
    });
    return null;
  }

  return { currentUser, rival, connection };
}

/** Training consistency of several users, keyed by user id. */
async function loadConsistency(
  users: { id: string; rest_day_plans: RestDayPlan[] }[],
  timeZone: string
) {
  const workouts = await prisma.workoutSession.findMany({
    where: {
      user_id: { in: users.map((user) => user.id) },
      completed_at: { not: null },
    },
    select: { user_id: true, completed_at: true },
  });

  return new Map(
    users.map((user) => [
      user.id,
      consistency(
        workouts
          .filter((workout) => workout.user_id === user.id)
          .map((workout) => workout.completed_at!),
        user.rest_day_plans,
        timeZone
      ),
    ])
  );
}

// CONSISTENCY BATTLE
app.get(
  '/api/rivalry/:userId/consistency',
  authenticateToken,
  async (req, res) => {
    try {
      const battle = await loadBattle(req, res);
      if (!battle) return;

      const { currentUser, rival } = battle;
      const stats = await loadConsistency(
        [currentUser, rival],
        parseTimeZone(req.query.tz)
      );

      return res.json({
        currentUser: stats.get(currentUser.id),
        rival: stats.get(rival.id),
      });
    } catch (error) {
      console.error('Consistency battle error:', error);

      return res.status(500).json({
        error: 'Unable to load the consistency battle',
      });
    }
  }
);

// LEADERBOARD
// The user and every friend who has Compete.
app.get('/api/leaderboard', authenticateToken, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).authUserId!;
    const select = {
      ...RIVAL_SELECT,
      username: true,
      name: true,
    } satisfies Prisma.UserSelect;

    const me = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select,
    });

    if (!hasCompete(me)) {
      return res.status(403).json({
        error: 'You need ANODOS COMPETE to see the leaderboard',
        code: 'COMPETE_ACCESS_REQUIRED',
      });
    }

    const connections = await prisma.connection.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [{ user_a_id: userId }, { user_b_id: userId }],
      },
      select: {
        user_a: { select },
        user_b: { select },
      },
    });
    const friends = connections.map(({ user_a, user_b }) =>
      user_a.id === userId ? user_b : user_a
    );
    const players = [me, ...friends.filter(hasCompete)];

    const stats = await loadConsistency(players, parseTimeZone(req.query.tz));
    const recentRecords = await prisma.personalRecord.groupBy({
      by: ['user_id'],
      where: {
        user_id: { in: players.map((player) => player.id) },
        achieved_at: { gt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      },
      _count: true,
    });
    const recordCounts = new Map(
      recentRecords.map((row) => [row.user_id, row._count])
    );

    return res.json({
      players: players.map((player) => ({
        unique_id: player.unique_id,
        username: player.username,
        name: player.name,
        is_me: player.id === userId,
        ...stats.get(player.id)!,
        records_last_30: recordCounts.get(player.id) ?? 0,
      })),
      friends_without_compete: friends.length - (players.length - 1),
    });
  } catch (error) {
    console.error('Leaderboard error:', error);

    return res.status(500).json({ error: 'Unable to load the leaderboard' });
  }
});

// ACTIVITY FEED
// Workouts of the user and their friends, newest first. Only from people who
// share them. Works without Compete.
app.get('/api/activity', authenticateToken, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).authUserId!;
    const limit = Math.floor(
      Math.min(50, Math.max(1, Number(req.query.limit) || 20))
    );
    const before = req.query.before ? String(req.query.before) : null;
    const select = { id: true, activity_shared_since: true };

    const [me, connections] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: userId }, select }),
      prisma.connection.findMany({
        where: {
          status: 'ACCEPTED',
          OR: [{ user_a_id: userId }, { user_b_id: userId }],
        },
        select: { user_a: { select }, user_b: { select } },
      }),
    ]);
    const friends = connections.map(({ user_a, user_b }) =>
      user_a.id === userId ? user_b : user_a
    );
    const workouts = await prisma.workoutSession.findMany({
      where: {
        // Nobody can pin a workout to the top by dating it in the future.
        completed_at: { lte: new Date() },
        OR: [me, ...friends].flatMap(({ id, activity_shared_since }) =>
          activity_shared_since
            ? [{ user_id: id, completed_at: { gte: activity_shared_since } }]
            : []
        ),
      },
      select: ACTIVITY_SELECT,
      orderBy: [{ completed_at: 'desc' }, { id: 'desc' }],
      // One extra shows whether there is another page.
      take: limit + 1,
      ...(before && { cursor: { id: before }, skip: 1 }),
    });
    const page = workouts.slice(0, limit);

    return res.json({
      sharing: me.activity_shared_since !== null,
      has_friends: friends.length > 0,
      activity: page.map((workout) => describeActivity(workout, userId)),
      next: workouts.length > limit ? page[limit - 1].id : null,
    });
  } catch (error) {
    console.error('Activity error:', error);

    return res.status(500).json({ error: 'Unable to load the activity' });
  }
});

// SHARE WORKOUTS WITH FRIENDS
// Off until the user turns it on, and then only for workouts from that moment.
app.patch(
  '/api/auth/activity-sharing',
  authenticateToken,
  async (req, res) => {
    try {
      const id = (req as AuthenticatedRequest).authUserId!;
      const { enabled } = req.body;

      if (typeof enabled !== 'boolean') {
        return res.status(400).json({ error: 'enabled must be true or false' });
      }

      if (enabled) {
        // Turning it on twice keeps the first moment.
        await prisma.user.updateMany({
          where: { id, activity_shared_since: null },
          data: { activity_shared_since: new Date() },
        });
      } else {
        await prisma.user.update({
          where: { id },
          data: { activity_shared_since: null },
        });
      }

      return res.json({ sharing: enabled });
    } catch (error) {
      console.error('Activity sharing error:', error);

      return res.status(500).json({ error: 'Unable to change sharing' });
    }
  }
);

// PR BATTLE
app.get(
  '/api/rivalry/:userId/pr-battles',
  authenticateToken,
  async (req, res) => {
    try {
      const battle = await loadBattle(req, res);
      if (!battle) return;

      const { currentUser, rival } = battle;
      const currentUserId = currentUser.id;

      // Retrieve personal records for both users.
      const records = await prisma.personalRecord.findMany({
        where: {
          user_id: {
            in: [currentUserId, rival.id],
          },
        },
        include: {
          exercise: {
            select: {
              exercise_id: true,
              name: true,
              muscle_group: true,
              is_bodyweight: true,
            },
          },
        },
        orderBy: {
          achieved_at: 'desc',
        },
      });

      const currentUserRecords = records.filter(
        (record) => record.user_id === currentUserId
      );

      const rivalRecords = records.filter(
        (record) => record.user_id === rival.id
      );
  
      return res.json({
  message: 'PR battle records retrieved successfully',
  currentUserRecords,
  rivalRecords,
  currentUserUnitPreference: currentUser.unit_preference,
  rivalUnitPreference: rival.unit_preference,
});
    } catch (error) {
      console.error('PR battle records error:', error);

      return res.status(500).json({
        error: 'Unable to retrieve PR battle records',
      });
    }
  }
);

// CHALLENGES
type ChallengeWithPlayers = Prisma.ChallengeGetPayload<{
  include: typeof CHALLENGE_INCLUDE;
}>;

/** A challenge as one of its two players sees it. */
async function describeChallenge(
  challenge: ChallengeWithPlayers,
  userId: string
) {
  const { creator, opponent, metric, first_day, last_day } = challenge;
  const createdByMe = creator.id === userId;
  const rival = createdByMe ? opponent : creator;
  const phase = challengePhase(challenge);
  let scores = null;

  if (['ACTIVE', 'CLOSING', 'FINISHED'].includes(phase)) {
    const workouts = await prisma.workoutSession.findMany({
      where: {
        user_id: { in: [userId, rival.id] },
        // Wide enough for every time zone. The score checks the exact days.
        completed_at: { gte: addDays(first_day!, -1), lt: addDays(last_day!, 2) },
      },
      select: {
        user_id: true,
        completed_at: true,
        created_at: true,
        exercises: {
          select: {
            sets: { select: { is_completed: true, weight: true, reps: true } },
          },
        },
      },
    });
    const scoreOf = (playerId: string) =>
      challengeScore(
        metric,
        challenge,
        workouts.filter((workout) => workout.user_id === playerId)
      );

    scores = { mine: scoreOf(userId), rival: scoreOf(rival.id) };
  }

  return {
    id: challenge.id,
    metric,
    days: challenge.days,
    phase,
    created_by_me: createdByMe,
    left_by_me: challenge.left_by_id === userId,
    rival: {
      unique_id: rival.unique_id,
      username: rival.username,
      name: rival.name,
    },
    days_left: challengeDaysLeft(challenge),
    scores,
  };
}

/** Metrics these two are already competing over, or have an open invite for. */
async function openMetrics(
  db: Prisma.TransactionClient,
  userId: string,
  rivalId: string
) {
  const challenges = await db.challenge.findMany({
    where: {
      status: { in: ['PENDING', 'ACCEPTED'] },
      OR: [
        { creator_id: userId, opponent_id: rivalId },
        { creator_id: rivalId, opponent_id: userId },
      ],
    },
  });

  return challenges.filter(isOpen).map((challenge) => challenge.metric);
}

// Open challenges and the 20 latest that ended. Works without Compete, so a
// challenge can be finished after a trial runs out.
app.get('/api/challenges', authenticateToken, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).authUserId!;
    const mine = { OR: [{ creator_id: userId }, { opponent_id: userId }] };
    const open: Prisma.ChallengeWhereInput = {
      OR: [
        { status: 'PENDING' },
        // Three days cover the last uploads in every time zone.
        { status: 'ACCEPTED', last_day: { gte: addDays(new Date(), -3) } },
      ],
    };
    const [current, ended] = await Promise.all([
      prisma.challenge.findMany({
        where: { AND: [mine, open] },
        include: CHALLENGE_INCLUDE,
        orderBy: { created_at: 'desc' },
      }),
      prisma.challenge.findMany({
        where: {
          AND: [mine],
          OR: [
            { status: 'ACCEPTED', last_day: { lt: addDays(new Date(), -3) } },
            { status: 'LEFT' },
            // Only the person who was turned down needs to know.
            { status: 'DECLINED', creator_id: userId },
          ],
        },
        include: CHALLENGE_INCLUDE,
        orderBy: { created_at: 'desc' },
        take: 20,
      }),
    ]);

    return res.json({
      challenges: await Promise.all(
        [...current, ...ended].map((challenge) =>
          describeChallenge(challenge, userId)
        )
      ),
    });
  } catch (error) {
    console.error('Challenges error:', error);

    return res.status(500).json({ error: 'Unable to load your challenges' });
  }
});

// What can still be challenged between these two.
app.get(
  '/api/rivalry/:userId/challenges',
  authenticateToken,
  async (req, res) => {
    try {
      const battle = await loadBattle(req, res);
      if (!battle) return;

      const { currentUser, rival } = battle;

      return res.json({
        rival_id: rival.unique_id,
        open_metrics: await openMetrics(prisma, currentUser.id, rival.id),
      });
    } catch (error) {
      console.error('Challenge options error:', error);

      return res.status(500).json({ error: 'Unable to load challenges' });
    }
  }
);

app.post(
  '/api/rivalry/:userId/challenges',
  authenticateToken,
  challengeLimiter,
  async (req, res) => {
    try {
      const { metric, days } = req.body;

      if (
        !CHALLENGE_METRICS.includes(metric) ||
        !CHALLENGE_LENGTHS.includes(days)
      ) {
        return res.status(400).json({ error: 'Invalid challenge' });
      }

      const battle = await loadBattle(req, res);
      if (!battle) return;

      const { currentUser, rival, connection } = battle;
      const challenge = await prisma.$transaction(async (tx) => {
        // One at a time, or both friends could send the same challenge at once.
        await lockPair(tx, currentUser.id, rival.id);

        const friends = await tx.connection.count({
          where: { id: connection.id, status: 'ACCEPTED' },
        });
        const open = await openMetrics(tx, currentUser.id, rival.id);
        if (friends === 0 || open.includes(metric)) return null;

        return tx.challenge.create({
          data: {
            creator_id: currentUser.id,
            opponent_id: rival.id,
            metric,
            days,
          },
          include: CHALLENGE_INCLUDE,
        });
      });

      if (!challenge) {
        return res.status(409).json({
          error: 'You two already have this challenge open',
        });
      }

      notify(rival.id, {
        title: `${displayName(challenge.creator)} challenges you`,
        body: `${METRIC_NAMES[metric]} in ${days} days. Do you accept?`,
        screen: 'CHALLENGES',
      });

      return res.status(201).json({
        challenge: await describeChallenge(challenge, currentUser.id),
      });
    } catch (error) {
      console.error('Create challenge error:', error);

      return res.status(500).json({ error: 'Unable to send the challenge' });
    }
  }
);

app.patch('/api/challenges/:id', authenticateToken, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).authUserId!;
    const { action } = req.body;
    const id = String(req.params.id);

    if (!['ACCEPT', 'DECLINE', 'WITHDRAW', 'LEAVE'].includes(action)) {
      return res.status(400).json({ error: 'Invalid action' });
    }

    const challenge = await prisma.challenge.findFirst({
      where: { id, OR: [{ creator_id: userId }, { opponent_id: userId }] },
      include: CHALLENGE_INCLUDE,
    });

    if (!challenge) {
      return res.status(404).json({ error: 'Challenge not found' });
    }

    // Each update names the state it expects, so only one of two taps counts.
    let changed = { count: 0 };

    if (action === 'WITHDRAW') {
      changed = await prisma.challenge.deleteMany({
        where: { id, creator_id: userId, status: 'PENDING' },
      });
    } else if (action === 'LEAVE') {
      if (['UPCOMING', 'ACTIVE'].includes(challengePhase(challenge))) {
        changed = await prisma.challenge.updateMany({
          where: { id, status: 'ACCEPTED' },
          data: { status: 'LEFT', left_by_id: userId },
        });
      }
    } else if (action === 'DECLINE') {
      changed = await prisma.challenge.updateMany({
        where: { id, opponent_id: userId, status: 'PENDING' },
        data: { status: 'DECLINED' },
      });
    } else if (challenge.opponent_id === userId) {
      // Both still need Compete to start.
      const battle = await loadBattle(req, res, challenge.creator.unique_id);
      if (!battle) return;

      const time_zone = parseTimeZone(req.query.tz);

      changed = await prisma.challenge.updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status: 'ACCEPTED',
          time_zone,
          ...challengeDates(challenge.days, time_zone),
        },
      });
    }

    if (changed.count === 0) {
      return res.status(409).json({
        error: 'This challenge has already changed',
      });
    }

    if (action === 'ACCEPT') {
      notify(challenge.creator_id, {
        title: 'Challenge accepted',
        body: `${METRIC_NAMES[challenge.metric]} against ${displayName(challenge.opponent)} starts tomorrow.`,
        screen: 'CHALLENGES',
      });
    }

    return res.json({ message: 'Challenge updated' });
  } catch (error) {
    console.error('Update challenge error:', error);

    return res.status(500).json({ error: 'Unable to update the challenge' });
  }
});

/** Tells both players who won, once. Called regularly by index.ts. */
export async function sendChallengeResults(now = new Date()) {
  const finished = await prisma.challenge.findMany({
    where: {
      status: 'ACCEPTED',
      result_sent_at: null,
      // Old news after a week, for example when the server was down.
      last_day: { gte: addDays(now, -7), lt: now },
    },
    include: CHALLENGE_INCLUDE,
  });

  for (const challenge of finished.filter((item) => isResultDue(item, now))) {
    // Claimed first, so two running servers can't both send it.
    const { count } = await prisma.challenge.updateMany({
      where: { id: challenge.id, result_sent_at: null },
      data: { result_sent_at: now },
    });

    if (count === 0) continue;

    const { creator, opponent, metric } = challenge;
    const { scores } = await describeChallenge(challenge, creator.id);
    const lead = scores ? scores.mine - scores.rival : 0;

    for (const [player, rival, playerLead] of [
      [creator, opponent, lead],
      [opponent, creator, -lead],
    ] as const) {
      const name = displayName(rival);

      notify(player.id, {
        title:
          playerLead > 0
            ? `You beat ${name}! 🏆`
            : playerLead < 0
              ? `${name} won this one`
              : `You tied with ${name}`,
        body: `${METRIC_NAMES[metric]} in ${challenge.days} days. See the final score.`,
        screen: 'CHALLENGES',
      });
    }
  }
}

// ==========================================
// ANODOS WORKOUT API
// ==========================================

// GET EXERCISE LIBRARY
app.get('/api/exercises', async (_req, res) => {
  try {
    const exercises = await prisma.exercise.findMany({
      orderBy: [
        { muscle_group: 'asc' },
        { name: 'asc' },
      ],
    });

    return res.json({ exercises });
  } catch (error) {
    console.error('Exercise library error:', error);
    return res.status(500).json({
      error: 'Unable to retrieve exercises',
    });
  }
});

// START WORKOUT
app.post('/api/workouts', authenticateToken, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).authUserId;

    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const workoutType = String(req.body.workout_type || '').trim();
    const unitPreference =
  req.body.unit_preference === 'lb' ? 'lb' : 'kg';
    if (!workoutType || workoutType.length > 30) {
      return res.status(400).json({
        error: 'A valid workout_type is required',
      });
    }

    const workout = await prisma.workoutSession.create({
  data: {
    user_id: userId,
    workout_type: workoutType,
    unit_preference: unitPreference,
    started_at: new Date(),
  },
});

    return res.status(201).json({
      message: 'Workout started successfully',
      workout,
    });
  } catch (error) {
    console.error('Start workout error:', error);
    return res.status(500).json({
      error: 'Unable to start workout',
    });
  }
});

// ADD EXERCISE TO WORKOUT
app.post(
  '/api/workouts/:id/exercises',
  authenticateToken,
  async (req, res) => {
    try {
      const userId = (req as AuthenticatedRequest).authUserId;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const workoutId = String(req.params.id);
      const exerciseId = String(req.body.exercise_id || '').trim();

      if (!exerciseId) {
        return res.status(400).json({
          error: 'exercise_id is required',
        });
      }

      const workout = await prisma.workoutSession.findFirst({
        where: {
          id: workoutId,
          user_id: userId,
          completed_at: null,
        },
      });

      if (!workout) {
        return res.status(404).json({
          error: 'Active workout not found',
        });
      }

      const exercise = await prisma.exercise.findUnique({
        where: { exercise_id: exerciseId },
      });

      if (!exercise) {
        return res.status(404).json({
          error: 'Exercise not found in library',
        });
      }

      const orderIndex = await prisma.workoutExercise.count({
        where: { workout_session_id: workoutId },
      });

      const workoutExercise = await prisma.workoutExercise.create({
        data: {
          workout_session_id: workoutId,
          exercise_id: exercise.id,
          order_index: orderIndex,
        },
        include: {
          exercise: true,
          sets: true,
        },
      });

      return res.status(201).json({
        message: 'Exercise added successfully',
        workoutExercise,
      });
    } catch (error) {
      console.error('Add exercise error:', error);
      return res.status(500).json({
        error: 'Unable to add exercise',
      });
    }
  }
);

// RECORD WORKOUT SET
app.post(
  '/api/workouts/:id/exercises/:exerciseId/sets',
  authenticateToken,
  async (req, res) => {
    try {
      const userId = (req as AuthenticatedRequest).authUserId;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const workoutId = String(req.params.id);
      const workoutExerciseId = String(req.params.exerciseId);
      const {
        set_number,
        weight,
        reps,
        rpe,
        notes,
        is_completed,
        logged_via,
        camera_counted_reps,
      } = req.body;

      if (!Number.isInteger(set_number) || set_number < 1) {
        return res.status(400).json({
          error: 'set_number must be a positive integer',
        });
      }

      if (
        weight != null &&
        (typeof weight !== 'number' || !Number.isFinite(weight) || weight < 0)
      ) {
        return res.status(400).json({ error: 'Invalid weight' });
      }

      if (
        reps != null &&
        (!Number.isInteger(reps) || reps < 0)
      ) {
        return res.status(400).json({ error: 'Invalid reps' });
      }

      if (
        rpe != null &&
        (typeof rpe !== 'number' || !Number.isFinite(rpe) || rpe < 0 || rpe > 10)
      ) {
        return res.status(400).json({ error: 'RPE must be between 0 and 10' });
      }

      if (
        camera_counted_reps != null &&
        (!Number.isInteger(camera_counted_reps) || camera_counted_reps < 0)
      ) {
        return res.status(400).json({
          error: 'Invalid camera_counted_reps',
        });
      }

      if (
        logged_via != null &&
        !['MANUAL', 'CAMERA_COUNT'].includes(logged_via)
      ) {
        return res.status(400).json({ error: 'Invalid logged_via value' });
      }

     const workoutExercise = await prisma.workoutExercise.findFirst({
  where: {
    id: workoutExerciseId,
    workout_session_id: workoutId,
    workout_session: {
      user_id: userId,
      completed_at: null,
    },
  },
  include: {
    workout_session: {
      select: {
        unit_preference: true,
      },
    },
  },
});

      if (!workoutExercise) {
        return res.status(404).json({
          error: 'Exercise not found in your active workout',
        });
      }
      const weightInKg =
  weight == null
    ? null
    : workoutExercise.workout_session.unit_preference === 'lb'
      ? weight * 0.45359237
      : weight;


      const set = await prisma.workoutSet.create({
        data: {
          workout_exercise_id: workoutExerciseId,
          set_number,
          weight: weightInKg,
          reps: reps ?? null,
          rpe: rpe ?? null,
          notes: typeof notes === 'string' ? notes : null,
          is_completed: is_completed === true,
          logged_via: logged_via ?? 'MANUAL',
          camera_counted_reps: camera_counted_reps ?? null,
        },
      });

      return res.status(201).json({
        message: 'Set recorded successfully',
        set,
      });
    } catch (error) {
      console.error('Record set error:', error);
      return res.status(500).json({
        error: 'Unable to record set',
      });
    }
  }
);

// Raises the user's records with the best completed set of each exercise.
async function updatePersonalRecords(
  tx: Prisma.TransactionClient,
  userId: string,
  exercises: (Parameters<typeof bestLifts>[0][number] & { id: string })[],
  achievedAt: Date
) {
  const best = bestLifts(exercises);

  const currentRecords = await tx.personalRecord.findMany({
    where: { user_id: userId, exercise_id: { in: [...best.keys()] } },
  });
  const currentByExercise = new Map(
    currentRecords.map((record) => [record.exercise_id, record])
  );

  for (const [exerciseId, lift] of best) {
    const current = currentByExercise.get(exerciseId);
    if (!isBetterLift(lift, current)) continue;

    // The first time an exercise is logged there is nothing to beat.
    if (current) {
      await tx.workoutExercise.updateMany({
        where: {
          id: {
            in: exercises
              .filter(({ exercise }) => exercise.exercise_id === exerciseId)
              .map(({ id }) => id),
          },
        },
        data: { beat_record: true },
      });
    }

    await tx.personalRecord.upsert({
      where: {
        user_id_exercise_id: { user_id: userId, exercise_id: exerciseId },
      },
      create: {
        user_id: userId,
        exercise_id: exerciseId,
        ...lift,
        achieved_at: achievedAt,
      },
      update: { ...lift, achieved_at: achievedAt },
    });
  }
}

// FINISH WORKOUT
app.post(
  '/api/workouts/:id/finish',
  authenticateToken,
  async (req, res) => {
    try {
      const userId = (req as AuthenticatedRequest).authUserId;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

    const workoutId = String(req.params.id);

      const workout = await prisma.workoutSession.findFirst({
        where: {
          id: workoutId,
          user_id: userId,
          completed_at: null,
        },
        include: {
          exercises: {
            include: {
              exercise: true,
              sets: true,
            },
          },
        },
      });

      if (!workout) {
        return res.status(404).json({
          error: 'Active workout not found',
        });
      }

      const hasCompletedSet = workout.exercises.some((exercise) =>
        exercise.sets.some(
          (set) => set.is_completed && set.reps != null && set.reps > 0
        )
      );

      if (!hasCompletedSet) {
        return res.status(400).json({
          error: 'Complete at least one set before finishing the workout',
        });
      }

      const completedAt = new Date();
      const durationSeconds = Math.max(
        0,
        Math.floor(
          (completedAt.getTime() - workout.started_at.getTime()) / 1000
        )
      );

      const finishedWorkout = await prisma.$transaction(async (tx) => {
        await updatePersonalRecords(
          tx,
          userId,
          workout.exercises,
          completedAt
        );

        return tx.workoutSession.update({
          where: { id: workoutId },
          data: {
            completed_at: completedAt,
            duration_seconds: durationSeconds,
          },
        });
      });

      return res.json({
        message: 'Workout completed successfully',
        workout: finishedWorkout,
      });
    } catch (error) {
      console.error('Finish workout error:', error);
      return res.status(500).json({
        error: 'Unable to finish workout',
      });
    }
  }
);

/**
 * SYNC A COMPLETED WORKOUT
 * Saves the completed workout and all its exercises/sets atomically.
 */
app.post(
  '/api/workouts/sync',
  authenticateToken,
  async (req, res) => {
    try {
      const userId = (req as AuthenticatedRequest).authUserId;

      if (!userId) {
        return res.status(401).json({
          error: 'Authentication required',
        });
      }

      const parsed = parseCompletedWorkout(req.body);

      const findExisting = () =>
        prisma.workoutSession.findFirst({
          where: {
            client_id: parsed.clientId,
            user_id: userId,
          },
        });

      const alreadySynced = (workout: object) =>
        res.json({
          message: 'Workout was already synced',
          workout,
          alreadySynced: true,
        });

      // Prevent duplicate cloud sessions when a save is retried.
      const existingWorkout = await findExisting();

      if (existingWorkout) return alreadySynced(existingWorkout);

      const exerciseIds = [
        ...new Set(parsed.exercises.map((exercise) => exercise.exerciseId)),
      ];
      const knownExercises = await prisma.exercise.count({
        where: { exercise_id: { in: exerciseIds } },
      });

      if (knownExercises !== exerciseIds.length) {
        return res.status(400).json({
          error: 'Workout contains an unknown exercise',
        });
      }

      try {
        const workout = await prisma.$transaction(
          async (tx) => {
            const savedWorkout = await tx.workoutSession.create({
              data: {
                client_id: parsed.clientId,
                user_id: userId,
                workout_type: parsed.workoutType,
                // Weights are converted to kg before they are stored.
                unit_preference: 'kg',
                started_at: parsed.startedAt,
                completed_at: parsed.completedAt,
                duration_seconds: parsed.durationSeconds,
                exercises: {
                  create: parsed.exercises.map((exercise, index) => ({
                    order_index: index,
                    exercise: {
                      connect: { exercise_id: exercise.exerciseId },
                    },
                    sets: { createMany: { data: exercise.sets } },
                  })),
                },
              },
              include: {
                exercises: {
                  include: {
                    exercise: true,
                    sets: true,
                  },
                },
              },
            });

            await updatePersonalRecords(
              tx,
              userId,
              savedWorkout.exercises,
              parsed.completedAt
            );

            return savedWorkout;
          },
          // The default 5 seconds is tight for a long workout on a remote DB.
          { timeout: 15000 }
        );

        return res.status(201).json({
          message: 'Workout synced successfully',
          workout,
          alreadySynced: false,
        });
      } catch (error) {
        // A retry of the same save finished first.
        const savedByRetry = isUniqueViolation(error)
          ? await findExisting()
          : null;

        if (savedByRetry) return alreadySynced(savedByRetry);

        throw error;
      }
    } catch (error) {
      if (error instanceof WorkoutValidationError) {
        return res.status(400).json({ error: error.message });
      }

      console.error('Workout sync error:', error);

      return res.status(500).json({
        error: 'Unable to sync workout',
      });
    }
  }
);

// GET WORKOUT HISTORY
app.get(
  '/api/workouts/history',
  authenticateToken,
  async (req, res) => {
    try {
      const userId = (req as AuthenticatedRequest).authUserId;

      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
      const offset = Math.max(0, Math.floor(Number(req.query.offset) || 0));
      const where = {
        user_id: userId,
        completed_at: { not: null },
      };

      const total = await prisma.workoutSession.count({ where });
      const workouts = await prisma.workoutSession.findMany({
        where,
        include: {
          exercises: {
            orderBy: { order_index: 'asc' },
            include: {
              exercise: true,
              sets: {
                orderBy: { set_number: 'asc' },
              },
            },
          },
        },
        orderBy: [{ completed_at: 'desc' }, { id: 'desc' }],
        take: Math.floor(limit),
        skip: offset,
      });

      return res.json({
        count: workouts.length,
        total,
        workouts,
      });
    } catch (error) {
      console.error('Workout history error:', error);
      return res.status(500).json({
        error: 'Unable to retrieve workout history',
      });
    }
  }
);

// GET WORKOUT SUMMARY
// The streak and every completed workout date, without the sets.
app.get('/api/workouts/summary', authenticateToken, async (req, res) => {
  try {
    const { workouts, rest_day_plans } = await prisma.user.findUniqueOrThrow({
      where: { id: (req as AuthenticatedRequest).authUserId! },
      select: {
        ...REST_DAY_SELECT,
        workouts: {
          where: { completed_at: { not: null } },
          select: { completed_at: true },
          orderBy: { completed_at: 'desc' },
        },
      },
    });
    const completedAt = workouts.map((workout) => workout.completed_at!);

    return res.json({
      total: workouts.length,
      completed_at: completedAt,
      streak_days: consistency(
        completedAt,
        rest_day_plans,
        parseTimeZone(req.query.tz)
      ).streak_days,
    });
  } catch (error) {
    console.error('Workout summary error:', error);

    return res.status(500).json({
      error: 'Unable to retrieve workout summary',
    });
  }
});

/**
 * GET PERSONAL RECORDS
 * Returns the authenticated user's personal records.
 */
app.get(
  '/api/personal-records',
  authenticateToken,
  async (req, res) => {
    try {
      const userId = (req as AuthenticatedRequest).authUserId;

      if (!userId) {
        return res.status(401).json({
          error: 'Authentication required',
        });
      }

      const records = await prisma.personalRecord.findMany({
        where: {
          user_id: userId,
        },
        include: {
          exercise: true,
        },
        orderBy: {
          achieved_at: 'desc',
        },
      });

      return res.json({
        count: records.length,
        records,
      });
    } catch (error) {
      console.error('Personal records error:', error);

      return res.status(500).json({
        error: 'Unable to retrieve personal records',
      });
    }
  }
);

// ==========================================
// ANODOS FRIENDS API
// ==========================================

// SEARCH USERS
app.get('/api/friends/search', authenticateToken, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).authUserId;
    const query = String(req.query.q || '').trim();

    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (query.length < 2) {
      return res.json({ users: [] });
    }

    const users = await prisma.user.findMany({
      where: {
        id: { not: userId },
        blocks_made: { none: { blocked_id: userId } },
        blocks_received: { none: { blocker_id: userId } },
        OR: [
          {
            username: {
              contains: query,
              mode: 'insensitive',
            },
          },
          {
            unique_id: {
              contains: query,
              mode: 'insensitive',
            },
          },
        ],
      },
      select: {
        id: true,
        unique_id: true,
        username: true,
        name: true,
        experience_level: true,
      },
      take: 20,
    });

    const results = await Promise.all(
      users.map(async (user) => {
        const connection = await prisma.connection.findFirst({
          where: {
            OR: [
              { user_a_id: userId, user_b_id: user.id },
              { user_a_id: user.id, user_b_id: userId },
            ],
          },
          select: {
            id: true,
            status: true,
            user_a_id: true,
          },
        });

        let relationship = 'NONE';

        if (connection?.status === 'ACCEPTED') {
          relationship = 'FRIENDS';
        } else if (connection?.user_a_id === userId) {
          // An ignored request looks unanswered to the person who sent it.
          relationship = 'SENT';
        } else if (connection?.status === 'PENDING') {
          relationship = 'RECEIVED';
        }

        return {
          ...user,
          relationship,
        };
      })
    );

    return res.json({ users: results });
  } catch (error) {
    console.error('Friend search error:', error);

    return res.status(500).json({
      error: 'Unable to search users',
    });
  }
});

// SEND FRIEND REQUEST
app.post(
  '/api/friends/requests',
  authenticateToken,
  async (req, res) => {
    try {
      const userId = (req as AuthenticatedRequest).authUserId;
      const targetUserId = String(req.body.targetUserId || '').trim();

      if (!userId) {
        return res.status(401).json({
          error: 'Authentication required',
        });
      }

      if (!targetUserId || targetUserId === userId) {
        return res.status(400).json({
          error: 'A valid friend ID is required',
        });
      }

      const targetUser = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true },
      });

      if (!targetUser) {
        return res.status(404).json({
          error: 'User not found',
        });
      }

      const { status, error, request } = await prisma.$transaction(
        async (tx) => {
          await lockPair(tx, userId, targetUserId);

          // The same answer as above, so nobody learns that they are blocked.
          if (await isBlocked(tx, userId, targetUserId)) {
            return { status: 404, error: 'User not found' };
          }

          const existing = await tx.connection.findFirst({
            where: friendshipOf(userId, targetUserId),
          });

          if (existing?.status === 'ACCEPTED') {
            return { status: 409, error: 'You are already connected' };
          }

          if (existing?.user_a_id === userId) {
            return { status: 409, error: 'Friend request already sent' };
          }

          if (existing?.status === 'PENDING') {
            return {
              status: 409,
              error: 'This user has already sent you a friend request',
            };
          }

          const request = {
            user_a_id: userId,
            user_b_id: targetUserId,
            status: 'PENDING',
          };

          // Someone who ignored a request can still add that person later: the
          // old request is reused in the other direction.
          return {
            status: 201,
            request: await tx.connection.upsert({
              where: { id: existing?.id ?? '' },
              update: request,
              create: request,
              select: {
                id: true,
                status: true,
                user_a: { select: { username: true, name: true } },
                user_b: {
                  select: {
                    username: true,
                    unique_id: true,
                    name: true,
                  },
                },
              },
            }),
          };
        }
      );

      if (!request) return res.status(status).json({ error });

      notify(targetUserId, {
        title: 'New friend request',
        body: `${displayName(request.user_a)} wants to join your gym circle.`,
        screen: 'FRIENDS',
      });

      return res.status(201).json({
        message: 'Friend request sent successfully',
        request,
      });
    } catch (error) {
      console.error('Send friend request error:', error);

      return res.status(500).json({
        error: 'Unable to send friend request',
      });
    }
  }
);

// GET INCOMING FRIEND REQUESTS
app.get(
  '/api/friends/requests/incoming',
  authenticateToken,
  async (req, res) => {
    try {
      const userId = (req as AuthenticatedRequest).authUserId;

      if (!userId) {
        return res.status(401).json({
          error: 'Authentication required',
        });
      }

      const requests = await prisma.connection.findMany({
        where: {
          user_b_id: userId,
          status: 'PENDING',
        },
        include: {
          user_a: {
            select: {
              id: true,
              unique_id: true,
              username: true,
              name: true,
              experience_level: true,
            },
          },
        },
        orderBy: {
          id: 'desc',
        },
      });

      return res.json({
        count: requests.length,
        requests,
      });
    } catch (error) {
      console.error('Incoming requests error:', error);

      return res.status(500).json({
        error: 'Unable to retrieve friend requests',
      });
    }
  }
);

 // ACCEPT OR REJECT FRIEND REQUEST
app.patch(
  '/api/friends/requests/:requestId/respond',
  authenticateToken,
  async (req, res) => {
    try {
      const userId = (req as AuthenticatedRequest).authUserId;
      const requestId = String(req.params.requestId);
      const action = String(req.body.action || '').toUpperCase();

      if (!userId) {
        return res.status(401).json({
          error: 'Authentication required',
        });
      }

      if (!['ACCEPT', 'REJECT'].includes(action)) {
        return res.status(400).json({
          error: 'Action must be ACCEPT or REJECT',
        });
      }

      const request = await prisma.connection.findFirst({
        where: {
          id: requestId,
          user_b_id: userId,
          status: 'PENDING',
        },
        include: { user_b: { select: { username: true, name: true } } },
      });

      if (!request) {
        return res.status(404).json({
          error: 'Pending friend request not found',
        });
      }

      const result = await prisma.$transaction(async (tx) => {
        const updatedConnection = await tx.connection.update({
          where: { id: requestId },
          data: {
            status: action === 'ACCEPT' ? 'ACCEPTED' : 'REJECTED',
          },
        });

        if (action === 'ACCEPT') {
          await tx.rivalry.upsert({
            where: { connection_id: requestId },
            update: {},
            create: { connection_id: requestId },
          });
        }

        return updatedConnection;
      });

      if (action === 'ACCEPT') {
        notify(request.user_a_id, {
          title: 'Friend request accepted',
          body: `${displayName(request.user_b)} is now in your gym circle.`,
          screen: 'FRIENDS',
        });
      }

      return res.json({
        message:
          action === 'ACCEPT'
            ? 'Friend request accepted'
            : 'Friend request rejected',
        connection: result,
      });
    } catch (error) {
      console.error('Friend request response error:', error);

      return res.status(500).json({
        error: 'Unable to respond to friend request',
      });
    }
  }
);

/** Finds another user by ANODOS ID, or answers that there is nobody. */
async function findPerson(req: Request, res: Response, uniqueId: unknown) {
  const person =
    typeof uniqueId === 'string'
      ? await prisma.user.findUnique({
          where: { unique_id: uniqueId },
          select: { id: true, unique_id: true, username: true, name: true },
        })
      : null;

  if (!person || person.id === (req as AuthenticatedRequest).authUserId) {
    res.status(404).json({ error: 'User not found' });
    return null;
  }

  return person;
}

// REMOVE A FRIEND
app.delete('/api/friends/:uniqueId', authenticateToken, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).authUserId!;
    const person = await findPerson(req, res, req.params.uniqueId);
    if (!person) return;

    if (!(await removeFriend(prisma, userId, person.id))) {
      return res.status(404).json({ error: "You two aren't friends" });
    }

    return res.json({ message: 'Friend removed' });
  } catch (error) {
    console.error('Remove friend error:', error);

    return res.status(500).json({ error: 'Unable to remove this friend' });
  }
});

// PEOPLE THE USER HAS BLOCKED
app.get('/api/blocks', authenticateToken, async (req, res) => {
  try {
    const blocks = await prisma.block.findMany({
      where: { blocker_id: (req as AuthenticatedRequest).authUserId! },
      select: {
        blocked: { select: { unique_id: true, username: true, name: true } },
      },
      orderBy: { created_at: 'desc' },
    });

    return res.json({ blocked: blocks.map(({ blocked }) => blocked) });
  } catch (error) {
    console.error('Blocked people error:', error);

    return res.status(500).json({ error: 'Unable to load blocked people' });
  }
});

app.post('/api/blocks', authenticateToken, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).authUserId!;
    const person = await findPerson(req, res, req.body.unique_id);
    if (!person) return;

    await blockUser(prisma, userId, person.id);

    return res.status(201).json({ message: 'Blocked' });
  } catch (error) {
    console.error('Block error:', error);

    return res.status(500).json({ error: 'Unable to block this person' });
  }
});

app.delete('/api/blocks/:uniqueId', authenticateToken, async (req, res) => {
  try {
    await prisma.block.deleteMany({
      where: {
        blocker_id: (req as AuthenticatedRequest).authUserId!,
        blocked: { unique_id: String(req.params.uniqueId) },
      },
    });

    return res.json({ message: 'Unblocked' });
  } catch (error) {
    console.error('Unblock error:', error);

    return res.status(500).json({ error: 'Unable to unblock this person' });
  }
});

// REPORT SOMEONE
app.post('/api/reports', authenticateToken, reportLimiter, async (req, res) => {
  try {
    const { unique_id, reason } = req.body;
    const details =
      typeof req.body.details === 'string' ? req.body.details.trim() : '';

    if (!Object.keys(REPORT_REASONS).includes(reason)) {
      return res.status(400).json({ error: 'Choose a reason' });
    }

    if (reason === 'OTHER' && !details) {
      return res.status(400).json({ error: 'Tell us what is wrong' });
    }

    if (details.length > MAX_REPORT_LENGTH) {
      return res.status(400).json({
        error: `Use at most ${MAX_REPORT_LENGTH} characters`,
      });
    }

    const person = await findPerson(req, res, unique_id);
    if (!person) return;

    const { reporter, ...report } = await prisma.report.create({
      data: {
        reporter_id: (req as AuthenticatedRequest).authUserId!,
        reported_id: person.id,
        reason,
        details: details || null,
      },
      include: {
        reporter: { select: { unique_id: true, username: true, name: true } },
      },
    });

    emailReport(report, reporter, person).catch((error) =>
      console.error(`Report ${report.id} is saved but not emailed:`, error)
    );

    return res.status(201).json({ message: 'Report sent' });
  } catch (error) {
    console.error('Report error:', error);

    return res.status(500).json({ error: 'Unable to send the report' });
  }
});

// GET ACCEPTED FRIENDS
app.get('/api/friends', authenticateToken, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).authUserId;

    if (!userId) {
      return res.status(401).json({
        error: 'Authentication required',
      });
    }

    const connections = await prisma.connection.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [
          { user_a_id: userId },
          { user_b_id: userId },
        ],
      },
      include: {
        user_a: {
          select: {
            id: true,
            unique_id: true,
            username: true,
            name: true,
            experience_level: true,
            ...COMPETE_SELECT,
          },
        },
        user_b: {
          select: {
            id: true,
            unique_id: true,
            username: true,
            name: true,
            experience_level: true,
            ...COMPETE_SELECT,
          },
        },
      },
    });

    const friends = connections.map((connection) => {
      const isUserA = connection.user_a_id === userId;
      const [me, friend] = isUserA
        ? [connection.user_a, connection.user_b]
        : [connection.user_b, connection.user_a];

      return {
        connectionId: connection.id,
        // Trial and subscription details stay private between friends.
        friend: {
          id: friend.id,
          unique_id: friend.unique_id,
          username: friend.username,
          name: friend.name,
          experience_level: friend.experience_level,
        },
        competeAccess: {
          currentUser: hasCompete(me),
          friend: hasCompete(friend),
        },
      };
    });

    return res.json({
      count: friends.length,
      friends,
    });
  } catch (error) {
    console.error('Friends list error:', error);

    return res.status(500).json({
      error: 'Unable to retrieve friends',
    });
  }
});

// GET SENT FRIEND REQUESTS
app.get(
  '/api/friends/requests/sent',
  authenticateToken,
  async (req, res) => {
    try {
      const userId = (req as AuthenticatedRequest).authUserId;

      if (!userId) {
        return res.status(401).json({
          error: 'Authentication required',
        });
      }

      const requests = await prisma.connection.findMany({
        where: {
          user_a_id: userId,
          status: { in: ['PENDING', 'REJECTED'] },
        },
        include: {
          user_b: {
            select: {
              id: true,
              unique_id: true,
              username: true,
              name: true,
              experience_level: true,
            },
          },
        },
        orderBy: {
          id: 'desc',
        },
      });

      return res.json({
        count: requests.length,
        // The sender is not told that a request was ignored.
        requests: requests.map((request) => ({
          ...request,
          status: 'PENDING',
        })),
      });
    } catch (error) {
      console.error('Sent requests error:', error);

      return res.status(500).json({
        error: 'Unable to retrieve sent requests',
      });
    }
  }
);
// GET ACTIVE DEVICE SESSIONS
app.get('/api/auth/sessions', authenticateToken, async (req, res) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.authUserId;

    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const sessions = await prisma.deviceSession.findMany({
      where: {
        user_id: userId,
        revoked_at: null,
        last_active: { gt: oldestLiveSession() },
      },
      orderBy: {
        last_active: 'desc',
      },
      select: {
        id: true,
        session_id: true,
        device_name: true,
        device_type: true,
        created_at: true,
        last_active: true,
      },
    });

    return res.json({
      sessions: sessions.map((session) => ({
        ...session,
        is_current: session.session_id === authReq.authSessionId,
      })),
    });
  } catch (error) {
    console.error('Get sessions error:', error);
    return res.status(500).json({
      error: 'Unable to retrieve active sessions',
    });
  }
});


// REVOKE A DEVICE SESSION
app.delete(
  '/api/auth/sessions/:session_id',
  authenticateToken,
  async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = authReq.authUserId;
      const sessionId = String(req.params.session_id);

      if (!userId) {
        return res.status(401).json({
          error: 'Authentication required',
        });
      }

      const result = await prisma.deviceSession.updateMany({
        where: {
          user_id: userId,
          session_id: sessionId,
          revoked_at: null,
        },
        data: {
          revoked_at: new Date(),
        },
      });

      if (result.count === 0) {
        return res.status(404).json({
          error: 'Active device session not found',
        });
      }

      return res.json({
        message: 'Device session revoked successfully',
      });
    } catch (error) {
      console.error('Revoke session error:', error);
      return res.status(500).json({
        error: 'Unable to revoke device session',
      });
  
    }
  }
);

// REGISTER PUSH NOTIFICATION TOKEN
app.post(
  '/api/notifications/register-token',
  authenticateToken,
  async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = authReq.authUserId;

      if (!userId) {
        return res.status(401).json({
          error: 'Authentication required',
        });
      }

      const { expo_push_token, platform } = req.body;

      if (
        !isExpoPushToken(expo_push_token) ||
        !['ios', 'android'].includes(platform)
      ) {
        return res.status(400).json({
          error: 'Valid push token and platform are required',
        });
      }

      // The phone now belongs to this login, whoever used it before.
      const owner = {
        user_id: userId,
        session_id: authReq.authSessionId!,
        platform,
      };

      await prisma.pushToken.upsert({
        where: { expo_push_token },
        update: owner,
        create: { expo_push_token, ...owner },
      });

      return res.json({
        message: 'Push notification token registered successfully',
      });
    } catch (error) {
      console.error('Register push token error:', error);
      return res.status(500).json({
        error: 'Unable to register push notification token',
      });
    }
  }
);

// REMOVE PUSH NOTIFICATION TOKEN
app.delete(
  '/api/notifications/remove-token',
  authenticateToken,
  async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = authReq.authUserId;
      const { expo_push_token } = req.body;

      if (!userId || typeof expo_push_token !== 'string') {
        return res.status(400).json({
          error: 'Valid push token is required',
        });
      }

      await prisma.pushToken.deleteMany({
        where: {
          user_id: userId,
          expo_push_token,
        },
      });

      return res.json({
        message: 'Push notification token removed successfully',
      });
    } catch (error) {
      console.error('Remove push token error:', error);
      return res.status(500).json({
        error: 'Unable to remove push notification token',
      });
    }
  }
);

// Unknown routes and middleware failures must still answer with JSON,
// because the app parses every response body.
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
});

app.use(
  (error: any, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(error);

    if (error instanceof multer.MulterError) {
      return res.status(400).json({
        error:
          error.code === 'LIMIT_FILE_SIZE'
            ? 'Profile photo must be 5 MB or smaller.'
            : 'Invalid photo upload.',
      });
    }

    const status = Number(error?.status);

    if (status >= 400 && status < 500) {
      return res.status(status).json({
        error: error.expose ? error.message : 'Invalid request',
      });
    }

    console.error('Unhandled request error:', error);
    return res.status(500).json({ error: 'Something went wrong' });
  }
);
