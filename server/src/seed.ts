import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding initial ANODOS cohort...');
  const userA = await prisma.user.upsert({
    where: { username: 'testuser' },
    update: {},
    create: {
      unique_id: 'ANODOS-7F3K9Q',
      email: 'you@test.com',
      name: 'Alex Hunter',
      username: 'testuser',
      experience_level: 'Intermediate',
      goals: ['Strength'],
      compete_subscription_status: 'none'
    }
  });

  const userB = await prisma.user.upsert({
    where: { username: 'mvance' },
    update: {},
    create: {
      unique_id: 'ANODOS-9K2P4L',
      email: 'marcus@test.com',
      name: 'Marcus Vance',
      username: 'mvance',
      experience_level: 'Advanced',
      goals: ['Strength'],
      compete_subscription_status: 'active'
    }
  });

  const conn = await prisma.connection.upsert({
    where: { user_a_id_user_b_id: { user_a_id: userA.id, user_b_id: userB.id } },
    update: {},
    create: {
      user_a_id: userA.id,
      user_b_id: userB.id,
      status: 'CONNECTED'
    }
  });

  await prisma.rivalry.upsert({
    where: { connection_id: conn.id },
    update: {},
    create: {
      connection_id: conn.id,
      score_a: 38,
      score_b: 44,
      user_a_has_compete_access: false,
      user_b_has_compete_access: true
    }
  });

  console.log('Seed complete: Created Alex (ANODOS-7F3K9Q) and Marcus (ANODOS-9K2P4L)');
}

main().finally(async () => await prisma.$disconnect());
