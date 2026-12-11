const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, requireRole } = require('../middleware/auth');
const { evaluateStudentEligibility } = require('../services/eligibilityService');

const router = express.Router();

router.use(authenticate, requireRole('STUDENT'));

router.get('/', async (req, res, next) => {
  try {
    const { status } = req.query;
    const where = { userId: req.user.id };
    if (status && ['ELIGIBLE', 'NOT_ELIGIBLE', 'NEEDS_REVIEW'].includes(status)) {
      where.status = status;
    }

    const results = await prisma.eligibilityResult.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: {
        opportunity: {
          select: {
            id: true,
            companyName: true,
            jobTitle: true,
            jobLocation: true,
            salaryOrStipend: true,
            deadlineText: true,
            applicationDeadline: true,
            minCgpa: true,
            requiredDegree: true,
            eligibleDepartments: true,
            backlogRequirement: true,
            requiredSkills: true,
          },
        },
      },
    });

    return res.json({ results });
  } catch (err) {
    next(err);
  }
});

router.post('/re-evaluate/:opportunityId', async (req, res, next) => {
  try {
    const opportunityId = Number(req.params.opportunityId);
    const opportunity = await prisma.opportunity.findUnique({ where: { id: opportunityId } });
    if (!opportunity || opportunity.createdByUserId !== req.user.id) {
      return res.status(404).json({ error: 'Opportunity not found.' });
    }

    const profile = await prisma.studentProfile.findUnique({ where: { userId: req.user.id } });
    if (!profile) {
      return res.status(400).json({ error: 'Complete your student profile before evaluating eligibility.' });
    }

    const evaluation = evaluateStudentEligibility(profile, opportunity);

    const updated = await prisma.eligibilityResult.upsert({
      where: {
        opportunityId_userId: { opportunityId, userId: req.user.id },
      },
      update: {
        status: evaluation.status,
        explanation: evaluation.explanation,
        criteriaBreakdown: evaluation.criteriaBreakdown,
        evaluationMode: evaluation.evaluationMode,
      },
      create: {
        opportunityId,
        userId: req.user.id,
        status: evaluation.status,
        explanation: evaluation.explanation,
        criteriaBreakdown: evaluation.criteriaBreakdown,
        evaluationMode: evaluation.evaluationMode,
      },
      include: { opportunity: true },
    });

    await prisma.application.updateMany({
      where: { opportunityId, userId: req.user.id },
      data: { eligibilityStatus: evaluation.status },
    });

    return res.json({ result: updated, message: 'Eligibility re-evaluated against current profile.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
