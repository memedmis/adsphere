import { PrismaClient, UserRole, OrganizationType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const MIN_ADMIN_PASSWORD_LENGTH = 12;

function readEnv(key: string, fallback: string): string {
  const value = process.env[key]?.trim();
  return value || fallback;
}

/** Reads the first non-empty variable from `keys`, or stops the seed with a clear message. */
function requireEnv(keys: string[], hint: string): string {
  for (const key of keys) {
    const value = process.env[key]?.trim();
    if (value) return value;
  }
  throw new Error(`${keys[0]} is not set. ${hint}`);
}

function readAdminPassword(): string {
  const password = requireEnv(['ADMIN_PASSWORD', 'OPS_PASSWORD'], 'Set ADMIN_PASSWORD in apps/api/.env before seeding.');
  if (password.length < MIN_ADMIN_PASSWORD_LENGTH) {
    throw new Error(`ADMIN_PASSWORD must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters.`);
  }
  return password;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);
}

async function main() {
  const email = requireEnv(['ADMIN_EMAIL', 'OPS_EMAIL'], 'Set ADMIN_EMAIL in apps/api/.env before seeding.').toLowerCase();
  const password = readAdminPassword();
  const orgName = readEnv('ORG_NAME', 'AdSphere');
  const passwordHash = await bcrypt.hash(password, 12);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await prisma.user.update({
      where: { email },
      data: { passwordHash, role: UserRole.CLIENT, emailVerified: true },
    });
    console.log('Seed admin password reset to ADMIN_PASSWORD:', email);
    return;
  }

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      firstName: 'İşletme',
      lastName: 'Yöneticisi',
      role: UserRole.CLIENT,
      emailVerified: true,
    },
  });

  let slug = slugify(orgName);
  let counter = 1;
  while (await prisma.organization.findUnique({ where: { slug } })) {
    slug = `${slugify(orgName)}-${counter++}`;
  }

  const organization = await prisma.organization.create({
    data: {
      name: orgName,
      slug,
      type: OrganizationType.CLIENT,
    },
  });

  await prisma.organizationMember.create({
    data: {
      organizationId: organization.id,
      userId: user.id,
      role: UserRole.CLIENT,
    },
  });

  console.log('Seed completed successfully');
  console.log('Org:     ', orgName);
  console.log('Email:   ', email);
  console.log('Password: (from ADMIN_PASSWORD)');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
