// Supabase can offer every table on the web to anyone with the project's public
// key. Row level security without any rules blocks that. The backend isn't
// affected, because it owns the tables.
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const main = async () => {
  const tables = await prisma.$queryRaw<{ name: string }[]>`
    SELECT quote_ident(tablename) AS name
    FROM pg_tables
    WHERE schemaname = 'public' AND NOT rowsecurity
  `;

  for (const { name } of tables) {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE public.${name} ENABLE ROW LEVEL SECURITY`
    );
  }

  console.log(`Protected ${tables.length} new tables.`);
};

main()
  .catch((error) => {
    console.error('Protecting the tables failed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
