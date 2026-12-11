const express = require('express');
const prisma = require('../config/prisma');
const { authenticate } = require('../middleware/auth');
const { executeRemainingWorkflow } = require('../services/agent/executionEngine');

const router = express.Router();

router.use(authenticate);

router.get('/executions', async (req, res, next) => {
  try {
    const where = req.user.role === 'ADMIN' ? {} : { userId: req.user.id };
    const executions = await prisma.agentExecution.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 50,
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

router.get('/executions/:id', async (req, res, next) => {
  try {
    const execution = await prisma.agentExecution.findUnique({
      where: { id: req.params.id },
      include: {
        user: { select: { id: true, name: true, email: true } },
        opportunity: { select: { id: true, companyName: true, jobTitle: true } },
        actionLogs: { orderBy: [{ stepOrder: 'asc' }, { id: 'asc' }] },
      },
    });

    if (!execution) {
      return res.status(404).json({ error: 'Agent execution not found.' });
    }
    if (req.user.role !== 'ADMIN' && execution.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    return res.json({ execution });
  } catch (err) {
    next(err);
  }
});

router.post('/executions/:id/retry', async (req, res, next) => {
  try {
    const existing = await prisma.agentExecution.findUnique({
      where: { id: req.params.id },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Agent execution not found.' });
    }
    if (req.user.role !== 'ADMIN' && existing.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    if (existing.status === 'COMPLETED') {
      return res.status(400).json({ error: 'This execution is already completed.' });
    }

    const updated = await executeRemainingWorkflow({
      executionId: existing.id,
      userId: existing.userId,
      simulateFailureStep: null,
    });

    return res.json({
      message: 'Failed tasks retried and completed successfully.',
      execution: updated,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
