const bcrypt = require('bcryptjs');
const prisma = require('../src/config/prisma');

/**
 * Manual admin bootstrap script.
 * Does NOT seed synthetic demo students or synthetic placement opportunities.
 */
async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@campus.edu').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123';
  const adminHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: 'Placement Cell Admin',
      email: adminEmail,
      passwordHash: adminHash,
      role: 'ADMIN',
    },
  });

  console.log(`[Bootstrap] Ensured admin account exists: ${adminEmail}`);
}

main()
  .catch((err) => {
    console.error('[Bootstrap Error]', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
