const express = require('express');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const prisma = require('../config/prisma');
const { authenticate, requireRole } = require('../middleware/auth');
const { uploadPdfMiddleware, UPLOAD_DIR } = require('../middleware/upload');
const { opportunityDataSchema } = require('../utils/validators');
const { normalizeStringArray } = require('../utils/sanitize');
const {
  startPdfExtractionPhase,
  executeRemainingWorkflow,
} = require('../services/agent/executionEngine');

const router = express.Router();

const DEMO_PDF_MAP = {
  eligible: '01_ABC_Technologies_Software_Developer_Eligible.pdf',
  not_eligible: '02_Vertex_Quant_Systems_Analyst_NotEligible.pdf',
  needs_review: '03_NovaCloud_Intern_NeedsReview.pdf',
};

router.use(authenticate);

/**
 * Upload placement notification PDF and run Phase 1 (Validate PDF + Extract Structured Details).
 */
router.post(
  '/upload',
  requireRole('STUDENT'),
  uploadPdfMiddleware.single('pdf'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Please select a valid PDF file to upload.' });
      }

      const simulateFailureStep =
        process.env.NODE_ENV !== 'production' && req.body?.simulateFailureStep
          ? Number(req.body.simulateFailureStep)
          : null;

      let execution = await startPdfExtractionPhase({
        userId: req.user.id,
        fileBuffer: req.file.buffer,
        originalName: req.file.originalname,
        fileSize: req.file.size,
        simulateFailureStep,
      });

      const autoExecute = req.body?.autoExecute === 'true' || req.body?.autoExecute === true;
      if (autoExecute) {
        execution = await executeRemainingWorkflow({
          executionId: execution.id,
          userId: req.user.id,
          simulateFailureStep,
        });
      }

      return res.status(201).json({
        execution,
        extractedData: execution.contextJson?.extractedData || null,
        extractionMode: execution.extractionMode,
        fallbackReason: execution.contextJson?.fallbackReason || null,
        rawTextPreview: (execution.contextJson?.rawText || '').slice(0, 1200),
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * Trigger real PDF extraction pipeline using one of the bundled synthetic demo PDFs.
 */
router.post('/demo-sample', requireRole('STUDENT'), async (req, res, next) => {
  try {
    const sampleKey = req.body?.sampleKey;
    const fileName = DEMO_PDF_MAP[sampleKey];
    if (!fileName) {
      return res.status(400).json({ error: 'Invalid sampleKey. Choose eligible, not_eligible, or needs_review.' });
    }

    const bundledPath = path.resolve(__dirname, '../../demo-pdfs', fileName);
    const rootDemoPath = path.resolve(__dirname, '../../../demo-pdfs', fileName);
    const demoSourcePath = fs.existsSync(bundledPath) ? bundledPath : rootDemoPath;
    if (!fs.existsSync(demoSourcePath)) {
      return res.status(404).json({ error: `Demo PDF file "${fileName}" not found on server.` });
    }

    const fileBuffer = fs.readFileSync(demoSourcePath);

    const execution = await startPdfExtractionPhase({
      userId: req.user.id,
      fileBuffer,
      originalName: fileName,
      fileSize: fileBuffer.length,
    });

    return res.status(201).json({
      execution,
      extractedData: execution.contextJson?.extractedData || null,
      extractionMode: execution.extractionMode,
      fallbackReason: execution.contextJson?.fallbackReason || null,
      rawTextPreview: (execution.contextJson?.rawText || '').slice(0, 1200),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Confirm (and optionally edit) extracted details and execute Steps 3-8 of the Autonomous Agent.
 */
router.post('/:executionId/execute', requireRole('STUDENT'), async (req, res, next) => {
  try {
    const { executionId } = req.params;
    const rawConfirmed = req.body?.opportunityData || req.body;
    const validated = opportunityDataSchema.parse(rawConfirmed);

    const confirmedData = {
      ...validated,
      eligibleDepartments: normalizeStringArray(validated.eligibleDepartments),
      requiredSkills: normalizeStringArray(validated.requiredSkills),
    };

    const simulateFailureStep =
      process.env.NODE_ENV !== 'production' && req.body?.simulateFailureStep
        ? Number(req.body.simulateFailureStep)
        : null;

    const execution = await executeRemainingWorkflow({
      executionId,
      userId: req.user.id,
      confirmedData,
      simulateFailureStep,
    });

    return res.json({
      message: 'Autonomous agent workflow completed successfully.',
      execution,
      opportunity: execution.opportunity,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', requireRole('STUDENT'), async (req, res, next) => {
  try {
    const opportunities = await prisma.opportunity.findMany({
      where: { createdByUserId: req.user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        eligibilityResults: { where: { userId: req.user.id } },
        applications: { where: { userId: req.user.id } },
        preparationTasks: { where: { userId: req.user.id } },
        reminders: { where: { userId: req.user.id } },
      },
    });
    return res.json({ opportunities });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      return res.status(400).json({ error: 'Invalid opportunity ID.' });
    }

    const opportunity = await prisma.opportunity.findUnique({
      where: { id },
      include: {
        eligibilityResults: true,
        applications: true,
        preparationTasks: { orderBy: { id: 'asc' } },
        reminders: true,
        agentExecutions: {
          orderBy: { createdAt: 'desc' },
          include: { actionLogs: { orderBy: { stepOrder: 'asc' } } },
        },
        sourceFile: {
          select: { id: true, fileName: true },
        },
      },
    });

    if (!opportunity) {
      return res.status(404).json({ error: 'Opportunity not found.' });
    }

    if (req.user.role !== 'ADMIN' && opportunity.createdByUserId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied. You do not own this opportunity.' });
    }

    const hasOriginalPdf = Boolean(
      opportunity.sourceFile || (opportunity.sourceFilePath && fs.existsSync(opportunity.sourceFilePath))
    );

    return res.json({ opportunity: { ...opportunity, hasOriginalPdf } });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/pdf', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const opportunity = await prisma.opportunity.findUnique({
      where: { id },
      include: { sourceFile: true },
    });
    if (!opportunity) {
      return res.status(404).json({ error: 'Opportunity not found.' });
    }
    if (req.user.role !== 'ADMIN' && opportunity.createdByUserId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${opportunity.sourceFileName || opportunity.sourceFile?.fileName || 'notification.pdf'}"`
    );

    if (opportunity.sourceFile?.fileBytes) {
      return res.send(Buffer.from(opportunity.sourceFile.fileBytes));
    }

    if (opportunity.sourceFilePath && fs.existsSync(opportunity.sourceFilePath)) {
      return fs.createReadStream(opportunity.sourceFilePath).pipe(res);
    }

    return res.status(404).json({ error: 'Original PDF file is unavailable for this seeded record.' });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const opportunity = await prisma.opportunity.findUnique({ where: { id } });
    if (!opportunity) {
      return res.status(404).json({ error: 'Opportunity not found.' });
    }
    if (req.user.role !== 'ADMIN' && opportunity.createdByUserId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    await prisma.opportunity.delete({ where: { id } });
    return res.json({ message: 'Opportunity deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
