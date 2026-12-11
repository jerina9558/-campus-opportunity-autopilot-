const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireRole('STUDENT'));

router.get('/', async (req, res, next) => {
  try {
    const where = { userId: req.user.id };
    if (req.query.opportunityId) {
      where.opportunityId = Number(req.query.opportunityId);
    }

    const tasks = await prisma.preparationTask.findMany({
      where,
      orderBy: [{ isCompleted: 'asc' }, { id: 'asc' }],
      include: {
        opportunity: {
          select: {
            id: true,
            companyName: true,
            jobTitle: true,
            requiredSkills: true,
            deadlineText: true,
          },
        },
      },
    });

    return res.json({ tasks });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { opportunityId, title, category, priority } = req.body;
    const opp = await prisma.opportunity.findUnique({ where: { id: Number(opportunityId) } });
    if (!opp || opp.createdByUserId !== req.user.id) {
      return res.status(404).json({ error: 'Opportunity not found.' });
    }
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Task title is required.' });
    }

    const task = await prisma.preparationTask.create({
      data: {
        opportunityId: opp.id,
        userId: req.user.id,
        title: String(title).trim().slice(0, 300),
        category: String(category || 'Custom').trim().slice(0, 80),
        priority: ['HIGH', 'MEDIUM', 'LOW'].includes(priority) ? priority : 'MEDIUM',
      },
      include: {
        opportunity: {
          select: { id: true, companyName: true, jobTitle: true },
        },
      },
    });

    return res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.preparationTask.findUnique({ where: { id } });
    if (!existing || existing.userId !== req.user.id) {
      return res.status(404).json({ error: 'Preparation task not found.' });
    }

    const isCompleted =
      typeof req.body.isCompleted === 'boolean' ? req.body.isCompleted : !existing.isCompleted;

    const task = await prisma.preparationTask.update({
      where: { id },
      data: {
        isCompleted,
        completedAt: isCompleted ? new Date() : null,
      },
    });

    return res.json({ task });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.preparationTask.findUnique({ where: { id } });
    if (!existing || existing.userId !== req.user.id) {
      return res.status(404).json({ error: 'Preparation task not found.' });
    }
    await prisma.preparationTask.delete({ where: { id } });
    return res.json({ message: 'Preparation task removed.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
