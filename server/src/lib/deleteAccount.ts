import type { PrismaClient } from '@prisma/client';
import { supabaseAdmin } from './supabase';

/**
 * Deletes the user and everything that belongs to them. Challenges and
 * friendships disappear for the other person too.
 */
export async function deleteAccount(db: PrismaClient, userId: string) {
  // Photos first. Once the user is gone, nothing points to them any more, so a
  // photo that couldn't be deleted would stay public forever.
  const photos = supabaseAdmin.storage.from('profile-photos');
  const { data: files, error: listError } = await photos.list(userId, {
    limit: 1000,
  });
  if (listError) throw listError;

  if (files.length > 0) {
    const { error } = await photos.remove(
      files.map(({ name }) => `${userId}/${name}`)
    );
    if (error) throw error;
  }

  const friendships = { OR: [{ user_a_id: userId }, { user_b_id: userId }] };

  await db.$transaction([
    db.rivalry.deleteMany({ where: { connection: friendships } }),
    db.connection.deleteMany({ where: friendships }),
    // The database deletes the rest along with the user.
    db.user.deleteMany({ where: { id: userId } }),
  ]);
}
