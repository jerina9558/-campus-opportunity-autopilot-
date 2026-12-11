const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, requireRole } = require('../middleware/auth');
const { applicationStatusSchema } = require('../utils/validators');

const router = express.Router();

router.use(authenticate, requireRole('STUDENT'));

router.get('/', async (req, res, next) => {
  try {
    const applications = await prisma.application.findMany({
      where: { userId: req.user.id },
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
          },
        },
      },
    });
    return res.json({ applications });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.application.findUnique({ where: { id } });
    if (!existing || existing.userId !== req.user.id) {
      return res.status(404).json({ error: 'Application record not found.' });
    }

    const parsed = applicationStatusSchema.parse(req.body);
    const updated = await prisma.application.update({
      where: { id },
      data: {
        status: parsed.status,
        notes: parsed.notes !== undefined ? parsed.notes : existing.notes,
        appliedAt:
          parsed.status === 'APPLIED' && !existing.appliedAt ? new Date() : existing.appliedAt,
      },
      include: { opportunity: true },
    });

    return res.json({ application: updated, message: 'Application status updated.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
