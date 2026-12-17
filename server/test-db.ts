import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        unique_id: true,
        email: true,
        username: true,
      },
    });

    console.log('SUPABASE DATABASE CONNECTED');
    console.log('Users found:', users.length);
    console.table(users);
  } catch (error) {
    console.error('DATABASE TEST FAILED:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();