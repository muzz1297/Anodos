
import 'dotenv/config';
import multer from 'multer';
import { supabaseAdmin } from './lib/supabase';

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'crypto';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const app = express();
const PORT = process.env.PORT || 8080;
const COMPETE_TEST_MODE =
  process.env.NODE_ENV !== 'production' &&
  process.env.COMPETE_TEST_MODE === 'true';
const JWT_SECRET: jwt.Secret = process.env.JWT_SECRET || (() => {
  throw new Error('JWT_SECRET is missing from server/.env');
})();

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET is missing from server/.env');
}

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
        new Error('Only JPG, PNG and WebP images are allowed.')
      );
    }

    callback(null, true);
  },
});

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
      error: 'Invalid or expired token',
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
      session.revoked_at !== null
    ) {
      return res.status(401).json({
        error: 'This device session is no longer active.',
        code: 'DEVICE_SESSION_REVOKED',
      });
    }

    await prisma.deviceSession.update({
      where: {
        session_id: decoded.sessionId,
      },
      data: {
        last_active: new Date(),
      },
    });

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
app.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'healthy', timestamp: new Date() });
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      error: String(error)
    });
  }
});

// USER REGISTRATION

app.post('/api/auth/register', async (req, res) => {
  try {
    const {
      email,
      username,
      password,
      name,
      experience_level,
      goals,
      weekly_workout_days,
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

    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({
        error: 'Password must contain at least 8 characters',
      });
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
          weekly_workout_days: Math.min(
            6,
            Math.max(2, Number(weekly_workout_days) || 4)
          ),
        },
        select: {
          id: true,
          unique_id: true,
          email: true,
          username: true,
          name: true,
          experience_level: true,
          goals: true,
          unit_preference: true,
          created_at: true,
          weekly_workout_days: true,
          session_version: true,
          terms_version: true,
          terms_accepted_at: true,
        },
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

    const token = jwt.sign(
      {
        sub: result.id,
        sessionVersion: result.session_version,
        sessionId,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.status(201).json({
      message: 'Account created successfully',
      token,
      user: result,
    });
  } catch (error) {
    console.error('Registration error:', error);

    return res.status(500).json({
      error: 'Unable to create account',
    });
  }
});



// USER LOGIN
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password, deviceName, deviceType } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: 'Email and password are required',
      });
    }

    const user = await prisma.user.findUnique({
      where: {
        email: String(email).trim().toLowerCase(),
      },
    });

    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password',
      });
    }

    if (!user.password_hash) {
      return res.status(401).json({
        error: 'This account needs password setup. Please register a new account.',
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
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    const { password_hash, ...safeUser } = user;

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
      select: {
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
        created_at: true
      }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.json({ user });
  } catch (error) {
    console.error('Profile error:', error);

    return res.status(500).json({
      error: 'Unable to retrieve profile'
    });
  }
});

app.patch('/api/auth/weekly-goal', authenticateToken, async (req, res) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const weeklyWorkoutDays = req.body.weekly_workout_days;

    if (
      !Number.isInteger(weeklyWorkoutDays) ||
      weeklyWorkoutDays < 2 ||
      weeklyWorkoutDays > 6
    ) {
      return res.status(400).json({
        error: 'Weekly workout goal must be between 2 and 6 days',
      });
    }

    const user = await prisma.user.update({
      where: {
        id: authReq.authUserId,
      },
      data: {
        weekly_workout_days: weeklyWorkoutDays,
      },
      select: {
        weekly_workout_days: true,
      },
    });

    return res.json({ user });
  } catch (error) {
    console.error('Weekly goal update error:', error);

    return res.status(500).json({
      error: 'Unable to update weekly workout goal',
    });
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
      weekly_workout_days,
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

    if (weekly_workout_days !== undefined) {
      if (
        !Number.isInteger(weekly_workout_days) ||
        weekly_workout_days < 2 ||
        weekly_workout_days > 6
      ) {
        return res.status(400).json({
          error: 'Weekly workout goal must be between 2 and 6 days',
        });
      }
      data.weekly_workout_days = weekly_workout_days;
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
      select: {
        id: true,
        unique_id: true,
        name: true,
        username: true,
        email: true,
        profile_photo_url: true,
        experience_level: true,
        goals: true,
        weekly_workout_days: true,
        unit_preference: true,
        created_at: true,
      },
    });

    return res.json({
      message: 'Profile updated successfully',
      user,
    });
  } catch (error) {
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
app.patch('/api/auth/change-password', authenticateToken, async (req, res) => {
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

    if (newPassword.length < 8 || newPassword.length > 72) {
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

    await prisma.user.update({
      where: { id: userId },
      data: {
        password_hash: newPasswordHash,
      },
    });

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
// ANODOS PR BATTLE API
// ==========================================

app.get(
  '/api/rivalry/:userId/pr-battles',
  authenticateToken,
  async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const currentUserId = authReq.authUserId;

      if (!currentUserId) {
        return res.status(401).json({
          error: 'Authentication required',
        });
      }

      const rivalUniqueId = String(req.params.userId);

      // Find the rival using their public ANODOS ID.
     const rival = await prisma.user.findUnique({
  where: { unique_id: rivalUniqueId },
  select: {
    id: true,
    unit_preference: true,
  },
});

      if (!rival) {
        return res.status(404).json({
          error: 'Rival not found',
        });
      }

      if (rival.id === currentUserId) {
        return res.status(400).json({
          error: 'You cannot compete against yourself',
        });
      }
  
      const currentUser = await prisma.user.findUnique({
  where: { id: currentUserId },
  select: {
    unit_preference: true,
  },
});
      // Verify that both users are connected.
      const connection = await prisma.connection.findFirst({
        where: {
          status: 'ACCEPTED',
          OR: [
            {
              user_a_id: currentUserId,
              user_b_id: rival.id,
            },
            {
              user_a_id: rival.id,
              user_b_id: currentUserId,
            },
          ],
        },
        include: {
          rivalry: true,
        },
      });

      if (!connection) {
        return res.status(403).json({
          error: 'You must be connected to this user to compare PRs',
        });
      }

      // Both users must have access.
      const isUserA = connection.user_a_id === currentUserId;

      const currentUserAccess =
        COMPETE_TEST_MODE ||
        Boolean(
          connection.rivalry &&
          (isUserA
            ? connection.rivalry.user_a_has_compete_access
            : connection.rivalry.user_b_has_compete_access)
        );

      const rivalAccess =
        COMPETE_TEST_MODE ||
        Boolean(
          connection.rivalry &&
          (isUserA
            ? connection.rivalry.user_b_has_compete_access
            : connection.rivalry.user_a_has_compete_access)
        );

      if (!currentUserAccess || !rivalAccess) {
        return res.status(403).json({
          error: 'Both users need ANODOS COMPETE access',
          code: 'COMPETE_ACCESS_REQUIRED',
        });
      }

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
  currentUserUnitPreference: currentUser?.unit_preference || 'kg',
  rivalUnitPreference: rival.unit_preference || 'kg',
});
    } catch (error) {
      console.error('PR battle records error:', error);

      return res.status(500).json({
        error: 'Unable to retrieve PR battle records',
      });
    }
  }
);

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

      const finishedWorkout = await prisma.workoutSession.update({
        where: { id: workoutId },
        data: {
          completed_at: completedAt,
          duration_seconds: durationSeconds,
        },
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

      const {
        client_id,
        workout_type,
        unit_preference,
        started_at,
        completed_at,
        exercises,
      } = req.body;

      if (
        typeof client_id !== 'string' ||
        !client_id.trim() ||
        typeof workout_type !== 'string' ||
        !workout_type.trim() ||
        !['kg', 'lb'].includes(unit_preference) ||
        !Array.isArray(exercises)
      ) {
        return res.status(400).json({
          error: 'Invalid completed workout data',
        });
      }

      const startedAt = new Date(started_at);
      const completedAt = new Date(completed_at);

      if (
        !Number.isFinite(startedAt.getTime()) ||
        !Number.isFinite(completedAt.getTime()) ||
        completedAt <= startedAt
      ) {
        return res.status(400).json({
          error: 'Invalid workout dates',
        });
      }

      // Prevent duplicate cloud sessions when a save is retried.
      const existingWorkout = await prisma.workoutSession.findFirst({
        where: {
          client_id,
          user_id: userId,
        },
      });

      if (existingWorkout) {
        return res.json({
          message: 'Workout was already synced',
          workout: existingWorkout,
          alreadySynced: true,
        });
      }

      if (exercises.length === 0) {
        return res.status(400).json({
          error: 'Workout must contain at least one exercise',
        });
      }

    const hasCompletedSet = exercises.some((exercise: any) =>
  Array.isArray(exercise.sets) &&
  exercise.sets.some(
    (set: any) =>
      (set.isCompleted === true || set.is_completed === true) &&
      Number(set.reps) > 0
  )
);

      if (!hasCompletedSet) {
        return res.status(400).json({
          error: 'Complete at least one set before syncing',
        });
      }

      const durationSeconds = Math.floor(
        (completedAt.getTime() - startedAt.getTime()) / 1000
      );

     const workout = await prisma.$transaction(async (tx) => {
     const savedWorkout = await tx.workoutSession.create({
        data: {
          client_id,
          user_id: userId,
          workout_type: workout_type.trim(),
          unit_preference: 'kg',
          started_at: startedAt,
          completed_at: completedAt,
          duration_seconds: durationSeconds,

          exercises: {
            create: exercises.map((exercise: any, index: number) => ({
              order_index: index,
              exercise: {
                connect: {
                  exercise_id: exercise.exerciseId,
                },
              },
              sets: {
                create: (exercise.sets || []).map((set: any) => ({
                  set_number: set.setNumber,
                 weight:
  set.weight !== '' && set.weight != null
    ? (
        unit_preference === 'lb'
          ? Number(set.weight) * 0.45359237
          : Number(set.weight)
      )
    : null,
                  reps:
                    set.reps !== '' && set.reps != null
                      ? Number(set.reps)
                      : null,
                  rpe: set.rpe ?? null,
                  notes: set.notes ?? null,
                  is_completed: set.isCompleted === true,
                  logged_via: set.loggedVia ?? 'MANUAL',
                  camera_counted_reps:
                    set.cameraCountedReps ?? null,
                })),
              },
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
      // Check completed sets and update personal records.
      for (const workoutExercise of savedWorkout.exercises) {
        const exerciseId = workoutExercise.exercise.exercise_id;
        const isBodyweight = workoutExercise.exercise.is_bodyweight;

        for (const set of workoutExercise.sets) {
          if (!set.is_completed || !set.reps || set.reps <= 0) {
            continue;
          }

          if (set.weight == null && !isBodyweight) {
            continue;
          }

         const weightInKg = set.weight ?? 0;

          const recordKey = {
            user_id_exercise_id: {
              user_id: userId,
              exercise_id: exerciseId,
            },
          };

          const currentRecord = await tx.personalRecord.findUnique({
            where: recordKey,
          });

          const isNewRecord =
            !currentRecord ||
            weightInKg > currentRecord.weight ||
            (weightInKg === currentRecord.weight &&
              set.reps > currentRecord.reps);

          if (isNewRecord) {
            await tx.personalRecord.upsert({
              where: recordKey,
              create: {
                user_id: userId,
                exercise_id: exerciseId,
                weight: weightInKg,
                reps: set.reps,
                achieved_at: completedAt,
              },
              update: {
                weight: weightInKg,
                reps: set.reps,
                achieved_at: completedAt,
              },
            });
          }
        }
      }

      return savedWorkout;
    });
      return res.status(201).json({
        message: 'Workout synced successfully',
        workout,
        alreadySynced: false,
      });
    } catch (error) {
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

      const workouts = await prisma.workoutSession.findMany({
        where: {
          user_id: userId,
          completed_at: { not: null },
        },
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
        orderBy: { completed_at: 'desc' },
        take: 50,
      });

      return res.json({
        count: workouts.length,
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
        } else if (connection?.status === 'PENDING') {
          relationship =
            connection.user_a_id === userId ? 'SENT' : 'RECEIVED';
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

      const existingConnection = await prisma.connection.findFirst({
        where: {
          OR: [
            { user_a_id: userId, user_b_id: targetUserId },
            { user_a_id: targetUserId, user_b_id: userId },
          ],
        },
      });

      if (existingConnection) {
        if (existingConnection.status === 'ACCEPTED') {
          return res.status(409).json({
            error: 'You are already connected',
          });
        }

        if (existingConnection.status === 'PENDING') {
          return res.status(409).json({
            error:
              existingConnection.user_a_id === userId
                ? 'Friend request already sent'
                : 'This user has already sent you a friend request',
          });
        }

        return res.status(409).json({
          error: 'A previous connection request already exists',
        });
      }

      const request = await prisma.connection.create({
        data: {
          user_a_id: userId,
          user_b_id: targetUserId,
          status: 'PENDING',
        },
        select: {
          id: true,
          status: true,
          user_b: {
            select: {
              username: true,
              unique_id: true,
              name: true,
            },
          },
        },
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
          await tx.rivalry.create({
            data: {
              connection_id: requestId,
            },
          });
        }

        return updatedConnection;
      });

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

// GET ACCEPTED FRIENDS
app.get('/api/friends', authenticateToken, async (req, res) => {
  console.log('🔥 FRIENDS GET ROUTE HIT');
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
          },
        },
        user_b: {
          select: {
            id: true,
            unique_id: true,
            username: true,
            name: true,
            experience_level: true,
          },
        },
        rivalry: true,
      },
    });

 const friends = connections.map((connection) => {
  const isUserA = connection.user_a_id === userId;

  return {
    connectionId: connection.id,

    friend: isUserA
      ? connection.user_b
      : connection.user_a,

   competeAccess: {
  currentUser:
    COMPETE_TEST_MODE ||
    Boolean(
      connection.rivalry &&
      (isUserA
        ? connection.rivalry.user_a_has_compete_access
        : connection.rivalry.user_b_has_compete_access)
    ),

  friend:
    COMPETE_TEST_MODE ||
    Boolean(
      connection.rivalry &&
      (isUserA
        ? connection.rivalry.user_b_has_compete_access
        : connection.rivalry.user_a_has_compete_access)
          ),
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
          status: 'PENDING',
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
        requests,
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
        typeof expo_push_token !== 'string' ||
        !expo_push_token.trim() ||
        !['ios', 'android'].includes(platform)
      ) {
        return res.status(400).json({
          error: 'Valid push token and platform are required',
        });
      }

      await prisma.pushToken.upsert({
        where: {
          expo_push_token: expo_push_token.trim(),
        },
        update: {
          user_id: userId,
          platform,
        },
        create: {
          user_id: userId,
          expo_push_token: expo_push_token.trim(),
          platform,
        },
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

console.log('PR BATTLE ROUTE REGISTERED');

app.listen(PORT, () => {
  console.log(`ANODOS Server listening on port ${PORT}`);
});

  console.log(`ANODOS Server listening on port ${PORT}`);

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