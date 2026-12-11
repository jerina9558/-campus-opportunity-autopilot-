/**
 * AI Agent Planner
 * Constructs an ordered, verifiable execution plan for processing a campus placement opportunity.
 */
function createAutopilotPlan() {
  return [
    {
      stepOrder: 1,
      taskName: 'PDF received and validated',
      toolName: 'extractTextFromPdf()',
      status: 'PENDING',
      startTime: null,
      completionTime: null,
      output: null,
      errorMessage: null,
    },
    {
      stepOrder: 2,
      taskName: 'Opportunity details extracted',
      toolName: 'extractOpportunityDetails()',
      status: 'PENDING',
      startTime: null,
      completionTime: null,
      output: null,
      errorMessage: null,
    },
    {
      stepOrder: 3,
      taskName: 'Student profile retrieved',
      toolName: 'getStudentProfile()',
      status: 'PENDING',
      startTime: null,
      completionTime: null,
      output: null,
      errorMessage: null,
    },
    {
      stepOrder: 4,
      taskName: 'Eligibility evaluated',
      toolName: 'evaluateEligibility()',
      status: 'PENDING',
      startTime: null,
      completionTime: null,
      output: null,
      errorMessage: null,
    },
    {
      stepOrder: 5,
      taskName: 'Opportunity saved to database',
      toolName: 'saveOpportunity()',
      status: 'PENDING',
      startTime: null,
      completionTime: null,
      output: null,
      errorMessage: null,
    },
    {
      stepOrder: 6,
      taskName: 'Application tracker updated',
      toolName: 'updateApplicationTracker()',
      status: 'PENDING',
      startTime: null,
      completionTime: null,
      output: null,
      errorMessage: null,
    },
    {
      stepOrder: 7,
      taskName: 'Preparation plan generated',
      toolName: 'generatePreparationPlan()',
      status: 'PENDING',
      startTime: null,
      completionTime: null,
      output: null,
      errorMessage: null,
    },
    {
      stepOrder: 8,
      taskName: 'Deadline reminder created',
      toolName: 'createDeadlineReminder()',
      status: 'PENDING',
      startTime: null,
      completionTime: null,
      output: null,
      errorMessage: null,
    },
  ];
}

module.exports = { createAutopilotPlan };
