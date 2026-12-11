const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireRole('STUDENT'));

function computeUrgency(reminder) {
  if (reminder.isCompleted) return 'COMPLETED';
  const now = new Date();
  const due = new Date(reminder.dueDate);
  const diffHours = (due.getTime() - now.getTime()) / (1000 * 60 * 60);
  if (diffHours < 0) return 'OVERDUE';
  if (diffHours <= 72) return 'DUE_SOON';
  return 'UPCOMING';
}

router.get('/', async (req, res, next) => {
  try {
    const rows = await prisma.reminder.findMany({
      where: { userId: req.user.id },
      orderBy: [{ isCompleted: 'asc' }, { dueDate: 'asc' }],
      include: {
        opportunity: {
          select: {
            id: true,
            companyName: true,
            jobTitle: true,
            deadlineText: true,
          },
        },
      },
    });

    const reminders = rows.map((r) => ({
      ...r,
      urgency: computeUrgency(r),
    }));

    return res.json({ reminders });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.reminder.findUnique({ where: { id } });
    if (!existing || existing.userId !== req.user.id) {
      return res.status(404).json({ error: 'Reminder not found.' });
    }

    const isCompleted =
      typeof req.body.isCompleted === 'boolean' ? req.body.isCompleted : !existing.isCompleted;

    const updated = await prisma.reminder.update({
      where: { id },
      data: {
        isCompleted,
        completedAt: isCompleted ? new Date() : null,
      },
      include: {
        opportunity: {
          select: { id: true, companyName: true, jobTitle: true, deadlineText: true },
        },
      },
    });

    return res.json({
      reminder: { ...updated, urgency: computeUrgency(updated) },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
