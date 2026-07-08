import "dotenv/config";
import { randomBytes, scryptSync } from "node:crypto";
import { PrismaClient, Role } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg(process.env.DATABASE_URL ?? "");
const prisma = new PrismaClient({ adapter });

function hashPassword(password: string, salt: string) {
  return scryptSync(password, salt, 64).toString("hex");
}

async function main() {
  const username = process.env.SEED_SUPERUSER_USERNAME;
  const password = process.env.SEED_SUPERUSER_PASSWORD;

  if (!username || !password) {
    throw new Error("Set SEED_SUPERUSER_USERNAME and SEED_SUPERUSER_PASSWORD before seeding.");
  }

  const salt = randomBytes(16).toString("hex");
  const passwordHash = hashPassword(password, salt);

  await prisma.user.upsert({
    where: { username },
    update: {
      passwordHash,
      salt,
      role: Role.SUPERUSER
    },
    create: {
      username,
      passwordHash,
      salt,
      role: Role.SUPERUSER
    }
  });

  console.log(`Seeded super user "${username}".`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
