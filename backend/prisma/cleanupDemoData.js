const prisma = require('../src/config/prisma');

const DEMO_STUDENT_EMAILS = [
  'aarav.sharma@campus.edu',
  'priya.nair@campus.edu',
];

const DEMO_SOURCE_FILENAMES = [
  'Veridian_Labs_Backend_Notice.pdf',
  'Apex_FinTech_Quant_Notice.pdf',
  'Orbit_AI_Cloud_Intern_Notice.pdf',
];

/**
 * Safely deletes ONLY synthetic demonstration records while preserving real user accounts,
 * real user-uploaded PDFs, and all database tables/schema.
 */
async function main() {
  console.log('[Cleanup] Inspecting database for synthetic demo records...');

  const demoUsers = await prisma.user.findMany({
    where: { email: { in: DEMO_STUDENT_EMAILS } },
    select: { id: true, email: true },
  });
  const demoUserIds = demoUsers.map((u) => u.id);

  // 1. Delete synthetic demo opportunities (by demo source filename or owned by demo student accounts)
  const deletedOpps = await prisma.opportunity.deleteMany({
    where: {
      OR: [
        { sourceFileName: { in: DEMO_SOURCE_FILENAMES } },
        ...(demoUserIds.length > 0 ? [{ createdByUserId: { in: demoUserIds } }] : []),
      ],
    },
  });

  // 2. Delete synthetic demo student users (cascades cleanly to student_profiles, executions, action_logs, etc.)
  let deletedUsersCount = 0;
  if (demoUserIds.length > 0) {
    const deletedUsers = await prisma.user.deleteMany({
      where: { id: { in: demoUserIds } },
    });
    deletedUsersCount = deletedUsers.count;
  }

  const remaining = {
    users: await prisma.user.count(),
    opportunities: await prisma.opportunity.count(),
    applications: await prisma.application.count(),
    eligibilityResults: await prisma.eligibilityResult.count(),
    preparationTasks: await prisma.preparationTask.count(),
    reminders: await prisma.reminder.count(),
    agentExecutions: await prisma.agentExecution.count(),
    agentActionLogs: await prisma.agentActionLog.count(),
    opportunityFiles: await prisma.opportunityFile.count(),
  };

  console.log(
    `[Cleanup] Removed ${deletedUsersCount} synthetic demo user(s) and ${deletedOpps.count} synthetic demo opportunity record(s).`
  );
  console.log('[Cleanup] Remaining non-demo table counts:', JSON.stringify(remaining));
}

main()
  .catch((err) => {
    console.error('[Cleanup Error]', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
