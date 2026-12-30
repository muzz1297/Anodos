import type { Prisma, PrismaClient } from '@prisma/client';
import { challengePhase } from './challenges';

const between = (from: string, to: string, userId: string, otherId: string) => ({
  OR: [
    { [from]: userId, [to]: otherId },
    { [from]: otherId, [to]: userId },
  ],
});

export const friendshipOf = (
  userId: string,
  otherId: string
): Prisma.ConnectionWhereInput =>
  between('user_a_id', 'user_b_id', userId, otherId);

const challengesOf = (
  userId: string,
  otherId: string
): Prisma.ChallengeWhereInput =>
  between('creator_id', 'opponent_id', userId, otherId);

/**
 * Until the transaction ends, nothing else changes between these two. Otherwise
 * a request or challenge could slip through while one of them blocks the other.
 */
export const lockPair = (
  tx: Prisma.TransactionClient,
  userId: string,
  otherId: string
) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${[userId, otherId].sort().join()}))`;

/** It doesn't matter who blocked whom. */
export const isBlocked = async (
  tx: Prisma.TransactionClient,
  userId: string,
  otherId: string
) =>
  (await tx.block.count({
    where: between('blocker_id', 'blocked_id', userId, otherId),
  })) > 0;

async function deleteConnection(
  tx: Prisma.TransactionClient,
  where: Prisma.ConnectionWhereInput
) {
  await tx.rivalry.deleteMany({ where: { connection: where } });
  return (await tx.connection.deleteMany({ where })).count > 0;
}

/** False if they weren't friends. */
export const removeFriend = (
  db: PrismaClient,
  userId: string,
  friendId: string
) =>
  db.$transaction(async (tx) => {
    await lockPair(tx, userId, friendId);

    const removed = await deleteConnection(tx, {
      ...friendshipOf(userId, friendId),
      status: 'ACCEPTED',
    });
    if (!removed) return false;

    const challenges = challengesOf(userId, friendId);
    await tx.challenge.deleteMany({
      where: { ...challenges, status: 'PENDING' },
    });

    // Like leaving them. One that only waits for its result still gets it.
    const running = (
      await tx.challenge.findMany({
        where: { ...challenges, status: 'ACCEPTED' },
      })
    ).filter((item) => ['UPCOMING', 'ACTIVE'].includes(challengePhase(item)));

    await tx.challenge.updateMany({
      where: { id: { in: running.map(({ id }) => id) } },
      data: { status: 'LEFT', left_by_id: userId },
    });

    return true;
  });

/** Also ends the friendship and removes every trace of it for both. */
export const blockUser = (
  db: PrismaClient,
  userId: string,
  blockedId: string
) =>
  db.$transaction(async (tx) => {
    await lockPair(tx, userId, blockedId);
    await tx.block.createMany({
      data: { blocker_id: userId, blocked_id: blockedId },
      skipDuplicates: true,
    });
    await deleteConnection(tx, friendshipOf(userId, blockedId));
    await tx.challenge.deleteMany({ where: challengesOf(userId, blockedId) });
  });
