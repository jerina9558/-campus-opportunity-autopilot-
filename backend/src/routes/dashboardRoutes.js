const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireRole('STUDENT'));

router.get('/student', async (req, res, next) => {
  try {
    const userId = req.user.id;

    const [opportunities, eligibilityResults, applications, prepTasks, reminders, recentExecutions] =
      await Promise.all([
        prisma.opportunity.count({ where: { createdByUserId: userId } }),
        prisma.eligibilityResult.findMany({ where: { userId } }),
        prisma.application.findMany({ where: { userId } }),
        prisma.preparationTask.findMany({ where: { userId } }),
        prisma.reminder.findMany({
          where: { userId, isCompleted: false },
          orderBy: { dueDate: 'asc' },
          include: {
            opportunity: { select: { id: true, companyName: true, jobTitle: true } },
          },
        }),
        prisma.agentExecution.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: 5,
          include: {
            opportunity: { select: { id: true, companyName: true, jobTitle: true } },
            actionLogs: { orderBy: { stepOrder: 'asc' } },
          },
        }),
      ]);

    const eligibleCount = eligibilityResults.filter((e) => e.status === 'ELIGIBLE').length;
    const notEligibleCount = eligibilityResults.filter((e) => e.status === 'NOT_ELIGIBLE').length;
    const needsReviewCount = eligibilityResults.filter((e) => e.status === 'NEEDS_REVIEW').length;

    const submittedStatuses = [
      'APPLIED',
      'ASSESSMENT_SCHEDULED',
      'INTERVIEW_SCHEDULED',
      'SELECTED',
      'REJECTED',
    ];
    const applicationsSubmitted = applications.filter((a) =>
      submittedStatuses.includes(a.status)
    ).length;

    const statusBreakdown = {};
    for (const app of applications) {
      statusBreakdown[app.status] = (statusBreakdown[app.status] || 0) + 1;
    }

    const now = new Date();
    const upcomingDeadlines = reminders.filter((r) => new Date(r.dueDate) >= now).length;
    const overdueDeadlines = reminders.filter((r) => new Date(r.dueDate) < now).length;

    const totalPrep = prepTasks.length;
    const completedPrep = prepTasks.filter((t) => t.isCompleted).length;
    const prepProgressPct = totalPrep > 0 ? Math.round((completedPrep / totalPrep) * 100) : 0;

    return res.json({
      stats: {
        totalOpportunities: opportunities,
        eligibleOpportunities: eligibleCount,
        notEligibleOpportunities: notEligibleCount,
        needsReviewOpportunities: needsReviewCount,
        applicationsSubmitted,
        upcomingDeadlines,
        overdueDeadlines,
        preparationProgress: prepProgressPct,
        completedPrepTasks: completedPrep,
        totalPrepTasks: totalPrep,
      },
      statusBreakdown,
      upcomingReminders: reminders.slice(0, 5),
      recentExecutions,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
