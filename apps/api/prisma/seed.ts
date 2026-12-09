import { PrismaClient, UserRole, OrganizationType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function readEnv(key: string, fallback: string): string {
  const value = process.env[key]?.trim();
  return value || fallback;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);
}

async function main() {
  const email = readEnv('ADMIN_EMAIL', readEnv('OPS_EMAIL', 'admin@adsphere.io')).toLowerCase();
  const password = readEnv('ADMIN_PASSWORD', readEnv('OPS_PASSWORD', 'Admin123!'));
  const orgName = readEnv('ORG_NAME', 'AdSphere');
  const passwordHash = await bcrypt.hash(password, 12);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await prisma.user.update({
      where: { email },
      data: { passwordHash, role: UserRole.CLIENT, emailVerified: true },
    });
    console.log('Seed admin password reset:', email);
    console.log('Password:', password);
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
  console.log('Password:', password);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
