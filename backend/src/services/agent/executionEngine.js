const prisma = require('../../config/prisma');
const { extractTextFromPdf } = require('../pdfService');
const { createAutopilotPlan } = require('./planner');
const tools = require('./tools');

function updatePlanStep(plan, stepOrder, patch) {
  return plan.map((step) =>
    step.stepOrder === stepOrder ? { ...step, ...patch } : step
  );
}

/**
 * Helper to execute one planned step with full Black Box action logging,
 * timing, error capture, and optional fault injection for testing Scenario 4.
 */
async function runTrackedStep({
  executionId,
  userId,
  stepOrder,
  actionName,
  toolUsed,
  inputSummary,
  plan,
  simulateFailureStep,
  fn,
}) {
  const startTime = new Date();
  let updatedPlan = updatePlanStep(plan, stepOrder, {
    status: 'RUNNING',
    startTime: startTime.toISOString(),
    errorMessage: null,
  });

  await prisma.agentExecution.update({
    where: { id: executionId },
    data: {
      status: 'RUNNING',
      currentStep: stepOrder,
      planJson: updatedPlan,
    },
  });

  try {
    if (simulateFailureStep && Number(simulateFailureStep) === stepOrder) {
      throw new Error(
        `Simulated database failure during step ${stepOrder} (${toolUsed}) for verification testing.`
      );
    }

    const { result, outputSummary } = await fn();
    const completionTime = new Date();

    await tools.recordAgentAction({
      executionId,
      userId,
      stepOrder,
      actionName,
      toolUsed,
      inputSummary,
      outputSummary,
      status: 'SUCCESS',
      startedAt: startTime,
      completedAt: completionTime,
    });

    updatedPlan = updatePlanStep(updatedPlan, stepOrder, {
      status: 'COMPLETED',
      completionTime: completionTime.toISOString(),
      output: outputSummary,
      errorMessage: null,
    });

    await prisma.agentExecution.update({
      where: { id: executionId },
      data: {
        planJson: updatedPlan,
      },
    });

    return { result, plan: updatedPlan };
  } catch (err) {
    const completionTime = new Date();
    const errMsg = err.message || 'Unknown execution error';

    await tools.recordAgentAction({
      executionId,
      userId,
      stepOrder,
      actionName,
      toolUsed,
      inputSummary,
      outputSummary: null,
      status: 'FAILED',
      errorDetails: errMsg,
      startedAt: startTime,
      completedAt: completionTime,
    });

    updatedPlan = updatePlanStep(updatedPlan, stepOrder, {
      status: 'FAILED',
      completionTime: completionTime.toISOString(),
      errorMessage: errMsg,
    });

    const hasCompletedEarlier = updatedPlan.some((s) => s.status === 'COMPLETED');
    await prisma.agentExecution.update({
      where: { id: executionId },
      data: {
        status: hasCompletedEarlier ? 'PARTIAL' : 'FAILED',
        errorMessage: `Step ${stepOrder} (${actionName}) failed: ${errMsg}`,
        planJson: updatedPlan,
      },
    });

    err.executionId = executionId;
    throw err;
  }
}

/**
 * Phase 1 of Agent Execution:
 * Creates execution plan, validates PDF (Step 1), extracts opportunity JSON (Step 2).
 * Leaves execution in PENDING state so the student can verify/correct extraction before Steps 3-8,
 * or immediately continue via executeRemainingWorkflow().
 */
async function startPdfExtractionPhase({
  userId,
  fileBuffer = null,
  filePath = null,
  originalName,
  fileSize,
  simulateFailureStep = null,
}) {
  const initialPlan = createAutopilotPlan();
  const execution = await prisma.agentExecution.create({
    data: {
      userId,
      triggerType: 'PDF_UPLOAD',
      status: 'RUNNING',
      extractionMode: 'DETERMINISTIC_FALLBACK',
      planJson: initialPlan,
      contextJson: {
        fileMeta: { originalName, storedPath: filePath, fileSize },
      },
      currentStep: 1,
    },
  });

  if (fileBuffer && Buffer.isBuffer(fileBuffer)) {
    await prisma.opportunityFile.create({
      data: {
        executionId: execution.id,
        fileName: originalName || 'notification.pdf',
        mimeType: 'application/pdf',
        fileBytes: fileBuffer,
      },
    });
  }

  let plan = initialPlan;
  let context = {
    fileMeta: { originalName, storedPath: filePath, fileSize },
  };

  // Step 1: PDF received and validated
  const step1 = await runTrackedStep({
    executionId: execution.id,
    userId,
    stepOrder: 1,
    actionName: 'PDF received',
    toolUsed: 'extractTextFromPdf()',
    inputSummary: `File: ${originalName} (${Math.round((fileSize || 0) / 1024)} KB)`,
    plan,
    simulateFailureStep,
    fn: async () => {
      const pdfData = await extractTextFromPdf(fileBuffer || filePath);
      return {
        result: pdfData,
        outputSummary: `Validated PDF (${pdfData.numPages} page(s), ${pdfData.charCount} chars extracted).`,
      };
    },
  });
  plan = step1.plan;
  context.rawText = step1.result.text;

  // Step 2: Opportunity details extracted
  const step2 = await runTrackedStep({
    executionId: execution.id,
    userId,
    stepOrder: 2,
    actionName: 'Opportunity details extracted',
    toolUsed: 'extractOpportunityDetails()',
    inputSummary: `Extracted text (${context.rawText.length} chars) from ${originalName}`,
    plan,
    simulateFailureStep,
    fn: async () => {
      const extraction = await tools.extractOpportunityDetails(context.rawText);
      const modeLabel =
        extraction.extractionMode === 'AI_LLM'
          ? 'AI LLM extraction'
          : 'Deterministic fallback parser';
      return {
        result: extraction,
        outputSummary: `${modeLabel}: ${extraction.data.companyName} – ${extraction.data.jobTitle} (Min CGPA: ${extraction.data.minCgpa ?? 'Not specified'}).`,
      };
    },
  });
  plan = step2.plan;
  context.extractedData = step2.result.data;
  context.extractionMode = step2.result.extractionMode;
  context.fallbackReason = step2.result.fallbackReason;

  const updatedExecution = await prisma.agentExecution.update({
    where: { id: execution.id },
    data: {
      status: 'PENDING',
      extractionMode: context.extractionMode,
      planJson: plan,
      contextJson: context,
      currentStep: 2,
    },
    include: { actionLogs: { orderBy: { stepOrder: 'asc' } } },
  });

  return updatedExecution;
}

/**
 * Phase 2 / Retry Engine:
 * Executes remaining steps (3 to 8) in strict order.
 * Skips any already-COMPLETED steps so retries preserve completed work and never duplicate records.
 */
async function executeRemainingWorkflow({
  executionId,
  userId,
  confirmedData = null,
  simulateFailureStep = null,
}) {
  const execution = await prisma.agentExecution.findFirst({
    where: { id: executionId, userId },
  });

  if (!execution) {
    const err = new Error('Agent execution not found.');
    err.statusCode = 404;
    throw err;
  }

  let plan = Array.isArray(execution.planJson) ? execution.planJson : createAutopilotPlan();
  let context = execution.contextJson && typeof execution.contextJson === 'object'
    ? { ...execution.contextJson }
    : {};

  if (confirmedData) {
    context.extractedData = {
      ...(context.extractedData || {}),
      ...confirmedData,
    };
  }

  const isCompleted = (stepOrder) =>
    plan.find((s) => s.stepOrder === stepOrder)?.status === 'COMPLETED';

  const persistContext = async (patch) => {
    context = { ...context, ...patch };
    await prisma.agentExecution.update({
      where: { id: executionId },
      data: {
        contextJson: context,
        opportunityId: context.opportunityId || execution.opportunityId || null,
      },
    });
  };

  // Refresh opportunity record if resuming after step 5
  let opportunityRecord = context.opportunityId
    ? await prisma.opportunity.findUnique({ where: { id: context.opportunityId } })
    : null;

  try {
    // Step 3: getStudentProfile()
    if (!isCompleted(3)) {
      const res = await runTrackedStep({
        executionId,
        userId,
        stepOrder: 3,
        actionName: 'Student profile retrieved',
        toolUsed: 'getStudentProfile()',
        inputSummary: `Fetching authenticated profile for User #${userId}`,
        plan,
        simulateFailureStep,
        fn: async () => {
          const profile = await tools.getStudentProfile(userId);
          return {
            result: profile,
            outputSummary: `Loaded profile: ${profile.studentName} (${profile.degree} ${profile.department}, CGPA: ${profile.cgpa ?? 'N/A'}, Backlogs: ${profile.activeBacklogs}).`,
          };
        },
      });
      plan = res.plan;
      await persistContext({ studentProfile: res.result });
    }

    // Step 4: evaluateEligibility()
    if (!isCompleted(4)) {
      const res = await runTrackedStep({
        executionId,
        userId,
        stepOrder: 4,
        actionName: 'Eligibility evaluated',
        toolUsed: 'evaluateEligibility()',
        inputSummary: `Comparing ${context.studentProfile.studentName} against ${context.extractedData.companyName} criteria`,
        plan,
        simulateFailureStep,
        fn: async () => {
          const evaluation = await tools.evaluateEligibility(
            context.studentProfile,
            context.extractedData
          );
          return {
            result: evaluation,
            outputSummary: `Result: ${evaluation.status}. ${evaluation.explanation}`,
          };
        },
      });
      plan = res.plan;
      await persistContext({ eligibilityResult: res.result });
    }

    // Step 5: saveOpportunity()
    if (!isCompleted(5)) {
      const res = await runTrackedStep({
        executionId,
        userId,
        stepOrder: 5,
        actionName: 'Opportunity saved to database',
        toolUsed: 'saveOpportunity()',
        inputSummary: `Saving ${context.extractedData.companyName} – ${context.extractedData.jobTitle}`,
        plan,
        simulateFailureStep,
        fn: async () => {
          const saved = await tools.saveOpportunity({
            userId,
            executionId,
            opportunityData: context.extractedData,
            eligibilityResult: context.eligibilityResult,
            fileMeta: context.fileMeta,
            rawText: context.rawText,
            extractionMode: context.extractionMode,
            rawJson: context.extractedData,
          });
          return {
            result: saved,
            outputSummary: `Verified in MySQL: Opportunity #${saved.opportunity.id} & EligibilityResult #${saved.eligibilityRecord.id} saved.`,
          };
        },
      });
      plan = res.plan;
      opportunityRecord = res.result.opportunity;
      await persistContext({
        opportunityId: opportunityRecord.id,
      });
    }

    if (!opportunityRecord && context.opportunityId) {
      opportunityRecord = await prisma.opportunity.findUnique({
        where: { id: context.opportunityId },
      });
    }

    if (!opportunityRecord) {
      throw new Error('Opportunity record could not be loaded for downstream workflow steps.');
    }

    // Step 6: updateApplicationTracker()
    if (!isCompleted(6)) {
      const res = await runTrackedStep({
        executionId,
        userId,
        stepOrder: 6,
        actionName: 'Application tracker updated',
        toolUsed: 'updateApplicationTracker()',
        inputSummary: `Creating/updating tracker entry for Opportunity #${context.opportunityId}`,
        plan,
        simulateFailureStep,
        fn: async () => {
          const appRecord = await tools.updateApplicationTracker({
            userId,
            opportunityId: context.opportunityId,
            eligibilityStatus: context.eligibilityResult.status,
          });
          return {
            result: appRecord,
            outputSummary: `Verified in MySQL: Application #${appRecord.id} set to status ${appRecord.status}.`,
          };
        },
      });
      plan = res.plan;
      await persistContext({ applicationId: res.result.id });
    }

    // Step 7: generatePreparationPlan()
    if (!isCompleted(7)) {
      const res = await runTrackedStep({
        executionId,
        userId,
        stepOrder: 7,
        actionName: 'Preparation plan generated',
        toolUsed: 'generatePreparationPlan()',
        inputSummary: `Generating checklist for ${opportunityRecord.jobTitle} (${(opportunityRecord.requiredSkills || []).join(', ') || 'General'})`,
        plan,
        simulateFailureStep,
        fn: async () => {
          const tasks = await tools.generatePreparationPlan({
            userId,
            opportunity: opportunityRecord,
            studentProfile: context.studentProfile,
          });
          return {
            result: tasks,
            outputSummary: `Verified in MySQL: ${tasks.length} personalized preparation checklist tasks created.`,
          };
        },
      });
      plan = res.plan;
      await persistContext({ prepTaskCount: res.result.length });
    }

    // Step 8: createDeadlineReminder()
    if (!isCompleted(8)) {
      const res = await runTrackedStep({
        executionId,
        userId,
        stepOrder: 8,
        actionName: 'Deadline reminder created',
        toolUsed: 'createDeadlineReminder()',
        inputSummary: `Creating reminder for deadline: ${opportunityRecord.deadlineText}`,
        plan,
        simulateFailureStep,
        fn: async () => {
          const reminder = await tools.createDeadlineReminder({
            userId,
            opportunity: opportunityRecord,
            eligibilityStatus: context.eligibilityResult.status,
          });
          return {
            result: reminder,
            outputSummary: `Verified in MySQL: Reminder #${reminder.id} scheduled for ${new Date(reminder.dueDate).toISOString().slice(0, 10)}.`,
          };
        },
      });
      plan = res.plan;
      await persistContext({ reminderId: res.result.id });
    }

    const finalExecution = await prisma.agentExecution.update({
      where: { id: executionId },
      data: {
        status: 'COMPLETED',
        opportunityId: context.opportunityId,
        planJson: plan,
        contextJson: context,
        currentStep: 8,
        errorMessage: null,
        completedAt: new Date(),
      },
      include: {
        opportunity: true,
        actionLogs: { orderBy: { stepOrder: 'asc' } },
      },
    });

    return finalExecution;
  } catch (err) {
    // Guarantee execution never stalls silently in RUNNING/PENDING if an unexpected error occurs
    if (!err.executionId) {
      const hasCompleted = plan.some((s) => s.status === 'COMPLETED');
      await prisma.agentExecution
        .update({
          where: { id: executionId },
          data: {
            status: hasCompleted ? 'PARTIAL' : 'FAILED',
            errorMessage: err.message || 'Unexpected workflow execution error.',
            planJson: plan,
          },
        })
        .catch(() => {});
    }
    throw err;
  }
}

module.exports = {
  startPdfExtractionPhase,
  executeRemainingWorkflow,
};
