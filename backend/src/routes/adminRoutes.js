const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, requireRole } = require('../middleware/auth');
const { opportunityDataSchema } = require('../utils/validators');
const { normalizeStringArray } = require('../utils/sanitize');
const { parseDateSafe } = require('../services/llmService');

const router = express.Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/overview', async (req, res, next) => {
  try {
    const [
      totalStudents,
      totalOpportunities,
      applications,
      eligibilityResults,
      executions,
    ] = await Promise.all([
      prisma.user.count({ where: { role: 'STUDENT' } }),
      prisma.opportunity.count(),
      prisma.application.findMany(),
      prisma.eligibilityResult.findMany(),
      prisma.agentExecution.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          user: { select: { id: true, name: true, email: true } },
          opportunity: { select: { id: true, companyName: true, jobTitle: true } },
          actionLogs: { orderBy: { stepOrder: 'asc' } },
        },
      }),
    ]);

    const appStatusCounts = {};
    for (const a of applications) {
      appStatusCounts[a.status] = (appStatusCounts[a.status] || 0) + 1;
    }

    const eligibilityCounts = {
      ELIGIBLE: eligibilityResults.filter((e) => e.status === 'ELIGIBLE').length,
      NOT_ELIGIBLE: eligibilityResults.filter((e) => e.status === 'NOT_ELIGIBLE').length,
      NEEDS_REVIEW: eligibilityResults.filter((e) => e.status === 'NEEDS_REVIEW').length,
    };

    const executionStats = {
      total: executions.length,
      completed: executions.filter((e) => e.status === 'COMPLETED').length,
      failedOrPartial: executions.filter((e) => ['FAILED', 'PARTIAL'].includes(e.status)).length,
    };

    return res.json({
      stats: {
        totalStudents,
        totalOpportunities,
        totalApplications: applications.length,
        eligibilityCounts,
        appStatusCounts,
        executionStats,
      },
      recentExecutions: executions,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/students', async (req, res, next) => {
  try {
    const students = await prisma.user.findMany({
      where: { role: 'STUDENT' },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        studentProfile: true,
        _count: {
          select: {
            opportunities: true,
            applications: true,
            agentExecutions: true,
          },
        },
      },
    });

    return res.json({ students });
  } catch (err) {
    next(err);
  }
});

router.get('/opportunities', async (req, res, next) => {
  try {
    const opportunities = await prisma.opportunity.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        eligibilityResults: true,
        applications: true,
      },
    });
    return res.json({ opportunities });
  } catch (err) {
    next(err);
  }
});

router.patch('/opportunities/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.opportunity.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Opportunity not found.' });
    }

    const parsed = opportunityDataSchema.parse(req.body);
    const deadlineDate = parseDateSafe(parsed.deadlineText);

    const updated = await prisma.opportunity.update({
      where: { id },
      data: {
        companyName: parsed.companyName,
        jobTitle: parsed.jobTitle,
        jobDescription: parsed.jobDescription,
        jobLocation: parsed.jobLocation,
        requiredDegree: parsed.requiredDegree,
        eligibleDepartments: normalizeStringArray(parsed.eligibleDepartments),
        minCgpa: parsed.minCgpa,
        minTenthPercentage: parsed.minTenthPercentage,
        minTwelfthPercentage: parsed.minTwelfthPercentage,
        backlogRequirement: parsed.backlogRequirement,
        maxActiveBacklogs: parsed.maxActiveBacklogs,
        requiredSkills: normalizeStringArray(parsed.requiredSkills),
        salaryOrStipend: parsed.salaryOrStipend,
        deadlineText: parsed.deadlineText,
        applicationDeadline: deadlineDate,
        assessmentInfo: parsed.assessmentInfo,
        otherConditions: parsed.otherConditions,
      },
    });

    return res.json({ opportunity: updated, message: 'Opportunity updated successfully.' });
  } catch (err) {
    next(err);
  }
});

router.delete('/opportunities/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.opportunity.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Opportunity not found.' });
    }
    await prisma.opportunity.delete({ where: { id } });
    return res.json({ message: 'Opportunity deleted by admin.' });
  } catch (err) {
    next(err);
  }
});

router.get('/executions', async (req, res, next) => {
  try {
    const executions = await prisma.agentExecution.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: { select: { id: true, name: true, email: true } },
        opportunity: { select: { id: true, companyName: true, jobTitle: true } },
        actionLogs: { orderBy: { stepOrder: 'asc' } },
      },
    });
    return res.json({ executions });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
