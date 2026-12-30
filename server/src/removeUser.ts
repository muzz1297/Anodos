import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { deleteAccount } from './lib/deleteAccount';

// Deletes someone's account, for example after a report:
//   npm run remove-user -- ANODOS-1234ABCD
// Shows who it is first. Add --delete to really do it.
const prisma = new PrismaClient();

async function main() {
  const [uniqueId, confirm] = process.argv.slice(2);
  const user =
    uniqueId &&
    (await prisma.user.findUnique({ where: { unique_id: uniqueId } }));

  if (!user) {
    throw new Error(
      uniqueId ? `Nobody has the ID ${uniqueId}` : 'Give an ANODOS ID'
    );
  }

  const person = `${user.name ?? '(no name)'}, @${user.username}, ${user.email}`;

  if (confirm !== '--delete') {
    console.log(`This would delete ${person} and all their data.`);
    console.log(`To do it: npm run remove-user -- ${uniqueId} --delete`);
    return;
  }

  await deleteAccount(prisma, user.id);
  console.log(`Deleted ${person}`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
