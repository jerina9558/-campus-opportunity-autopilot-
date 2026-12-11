const prisma = require('../../config/prisma');
const { extractOpportunityWithAI, parseDateSafe } = require('../llmService');
const { evaluateStudentEligibility } = require('../eligibilityService');
const { buildPreparationPlan } = require('../preparationService');
const {
  buildOpportunityDedupeKey,
  normalizeStringArray,
  redactSensitiveSummary,
} = require('../../utils/sanitize');

/**
 * Tool 8: recordAgentAction()
 * Persists a Black Box audit record for every tool invocation without storing secrets.
 */
async function recordAgentAction({
  executionId,
  userId,
  stepOrder,
  actionName,
  toolUsed,
  inputSummary,
  outputSummary = null,
  status = 'RUNNING',
  errorDetails = null,
  startedAt = new Date(),
  completedAt = null,
}) {
  return prisma.agentActionLog.create({
    data: {
      executionId,
      userId,
      stepOrder,
      actionName,
      toolUsed,
      inputSummary: redactSensitiveSummary(inputSummary),
      outputSummary: outputSummary ? redactSensitiveSummary(outputSummary) : null,
      status,
      errorDetails: errorDetails ? redactSensitiveSummary(errorDetails) : null,
      startedAt,
      completedAt,
    },
  });
}

/**
 * Tool 1: extractOpportunityDetails()
 */
async function extractOpportunityDetails(rawText) {
  return extractOpportunityWithAI(rawText);
}

/**
 * Tool 2: getStudentProfile()
 */
async function getStudentProfile(userId) {
  const profile = await prisma.studentProfile.findUnique({
    where: { userId },
  });
  if (!profile) {
    const err = new Error(
      'Student profile not found. Please complete your academic profile before running the eligibility autopilot.'
    );
    err.statusCode = 400;
    throw err;
  }
  return profile;
}

/**
 * Tool 3: evaluateEligibility()
 */
async function evaluateEligibility(profile, opportunityData) {
  return evaluateStudentEligibility(profile, opportunityData);
}

/**
 * Tool 4: saveOpportunity()
 * Persists the opportunity and eligibility result to MySQL, prevents accidental duplicates,
 * and verifies database persistence before returning.
 */
async function saveOpportunity({
  userId,
  executionId = null,
  opportunityData,
  eligibilityResult,
  fileMeta,
  rawText,
  extractionMode,
  rawJson,
  dbClient = prisma,
}) {
  const eligibleDepartments = normalizeStringArray(opportunityData.eligibleDepartments);
  const requiredSkills = normalizeStringArray(opportunityData.requiredSkills);
  const deadlineText = opportunityData.deadlineText || 'Not specified';
  const dedupeKey = buildOpportunityDedupeKey(
    opportunityData.companyName,
    opportunityData.jobTitle,
    deadlineText
  );

  // Prevent duplicate opportunity creation for the same student
  const existing = await dbClient.opportunity.findUnique({
    where: {
      createdByUserId_dedupeKey: {
        createdByUserId: userId,
        dedupeKey,
      },
    },
  });

  if (existing) {
    const err = new Error(
      `Duplicate opportunity detected: "${existing.companyName} - ${existing.jobTitle}" (Deadline: ${existing.deadlineText}) is already saved in your workspace (Opportunity #${existing.id}).`
    );
    err.statusCode = 409;
    throw err;
  }

  const parsedDeadline =
    opportunityData.applicationDeadline instanceof Date
      ? opportunityData.applicationDeadline
      : parseDateSafe(opportunityData.applicationDeadline || deadlineText);

  const created = await dbClient.opportunity.create({
    data: {
      createdByUserId: userId,
      companyName: opportunityData.companyName,
      jobTitle: opportunityData.jobTitle,
      jobDescription: opportunityData.jobDescription || 'Not specified',
      jobLocation: opportunityData.jobLocation || 'Not specified',
      requiredDegree: opportunityData.requiredDegree || 'Not specified',
      eligibleDepartments,
      minCgpa: opportunityData.minCgpa ?? null,
      minTenthPercentage: opportunityData.minTenthPercentage ?? null,
      minTwelfthPercentage: opportunityData.minTwelfthPercentage ?? null,
      backlogRequirement: opportunityData.backlogRequirement || 'Not specified',
      maxActiveBacklogs: opportunityData.maxActiveBacklogs ?? null,
      requiredSkills,
      salaryOrStipend: opportunityData.salaryOrStipend || 'Not specified',
      applicationDeadline: parsedDeadline,
      deadlineText,
      assessmentInfo: opportunityData.assessmentInfo || 'Not specified',
      otherConditions: opportunityData.otherConditions || 'Not specified',
      sourceFileName: fileMeta?.originalName || null,
      sourceFilePath: fileMeta?.storedPath || null,
      extractedRawText: rawText || null,
      extractionMode: extractionMode || 'DETERMINISTIC_FALLBACK',
      extractionRawJson: rawJson || opportunityData,
      dedupeKey,
    },
  });

  // Verification: confirm opportunity exists in MySQL
  const verifiedOpp = await dbClient.opportunity.findUnique({
    where: { id: created.id },
  });
  if (!verifiedOpp) {
    throw new Error('Database verification failed: Opportunity record was not persisted.');
  }

  // Link persistent PDF binary stored in MySQL during Phase 1 to this Opportunity
  if (executionId) {
    await dbClient.opportunityFile.updateMany({
      where: { executionId },
      data: { opportunityId: verifiedOpp.id },
    });
  }

  // Persist eligibility result alongside opportunity
  const savedEligibility = await dbClient.eligibilityResult.upsert({
    where: {
      opportunityId_userId: {
        opportunityId: created.id,
        userId,
      },
    },
    update: {
      status: eligibilityResult.status,
      explanation: eligibilityResult.explanation,
      criteriaBreakdown: eligibilityResult.criteriaBreakdown,
      evaluationMode: eligibilityResult.evaluationMode,
    },
    create: {
      opportunityId: created.id,
      userId,
      status: eligibilityResult.status,
      explanation: eligibilityResult.explanation,
      criteriaBreakdown: eligibilityResult.criteriaBreakdown,
      evaluationMode: eligibilityResult.evaluationMode,
    },
  });

  const verifiedElig = await dbClient.eligibilityResult.findUnique({
    where: { id: savedEligibility.id },
  });
  if (!verifiedElig) {
    throw new Error('Database verification failed: Eligibility result was not persisted.');
  }

  return { opportunity: verifiedOpp, eligibilityRecord: verifiedElig };
}

/**
 * Tool 5: updateApplicationTracker()
 * Creates/updates the student's application tracker entry and verifies persistence.
 */
async function updateApplicationTracker({
  userId,
  opportunityId,
  eligibilityStatus,
  dbClient = prisma,
}) {
  let initialAppStatus = 'NEW';
  if (eligibilityStatus === 'ELIGIBLE') initialAppStatus = 'ELIGIBLE';
  if (eligibilityStatus === 'NOT_ELIGIBLE') initialAppStatus = 'NOT_ELIGIBLE';

  const appRecord = await dbClient.application.upsert({
    where: {
      opportunityId_userId: {
        opportunityId,
        userId,
      },
    },
    update: {
      eligibilityStatus,
      status: initialAppStatus,
    },
    create: {
      opportunityId,
      userId,
      eligibilityStatus,
      status: initialAppStatus,
      notes: `Auto-created by Campus Opportunity Autopilot (Eligibility: ${eligibilityStatus}).`,
    },
  });

  // Verification check
  const verified = await dbClient.application.findUnique({ where: { id: appRecord.id } });
  if (!verified) {
    throw new Error('Database verification failed: Application tracker record was not persisted.');
  }
  return verified;
}

/**
 * Tool 6: generatePreparationPlan()
 * Builds tailored checklist tasks, saves them to MySQL, and verifies task count.
 */
async function generatePreparationPlan({
  userId,
  opportunity,
  studentProfile,
  dbClient = prisma,
}) {
  const existingCount = await dbClient.preparationTask.count({
    where: { userId, opportunityId: opportunity.id },
  });
  if (existingCount > 0) {
    const existingTasks = await dbClient.preparationTask.findMany({
      where: { userId, opportunityId: opportunity.id },
    });
    return existingTasks;
  }

  const plannedTasks = buildPreparationPlan(opportunity, studentProfile);
  await dbClient.preparationTask.createMany({
    data: plannedTasks.map((t) => ({
      opportunityId: opportunity.id,
      userId,
      title: t.title,
      category: t.category,
      priority: t.priority,
      isCompleted: false,
    })),
  });

  // Verification check
  const savedTasks = await dbClient.preparationTask.findMany({
    where: { userId, opportunityId: opportunity.id },
  });
  if (savedTasks.length === 0) {
    throw new Error('Database verification failed: Preparation tasks were not persisted.');
  }
  return savedTasks;
}

/**
 * Tool 7: createDeadlineReminder()
 * Creates an in-app deadline reminder (or review reminder if deadline was unspecified) and verifies persistence.
 */
async function createDeadlineReminder({
  userId,
  opportunity,
  eligibilityStatus,
  dbClient = prisma,
}) {
  const existing = await dbClient.reminder.findFirst({
    where: { userId, opportunityId: opportunity.id },
  });
  if (existing) {
    return existing;
  }

  let dueDate = opportunity.applicationDeadline
    ? new Date(opportunity.applicationDeadline)
    : null;
  let title = `Apply: ${opportunity.companyName} – ${opportunity.jobTitle}`;
  let description = `Application deadline (${opportunity.deadlineText}) for ${opportunity.jobTitle} at ${opportunity.companyName}. Eligibility: ${eligibilityStatus}.`;

  if (!dueDate || Number.isNaN(dueDate.getTime())) {
    // Schedule a follow-up reminder 3 days from now when deadline is unspecified
    dueDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    title = `Verify Deadline: ${opportunity.companyName} – ${opportunity.jobTitle}`;
    description = `The placement notification did not specify a clear deadline. Check the placement portal and confirm eligibility (${eligibilityStatus}).`;
  }

  const created = await dbClient.reminder.create({
    data: {
      opportunityId: opportunity.id,
      userId,
      title,
      description,
      dueDate,
      isCompleted: false,
    },
  });

  // Verification check
  const verified = await dbClient.reminder.findUnique({ where: { id: created.id } });
  if (!verified) {
    throw new Error('Database verification failed: Deadline reminder was not persisted.');
  }
  return verified;
}

module.exports = {
  recordAgentAction,
  extractOpportunityDetails,
  getStudentProfile,
  evaluateEligibility,
  saveOpportunity,
  updateApplicationTracker,
  generatePreparationPlan,
  createDeadlineReminder,
};
