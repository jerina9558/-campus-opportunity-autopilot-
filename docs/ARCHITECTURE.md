# Hackathon Architecture Explanation – Campus Opportunity Autopilot

**Track:** Vlinder AI Agent Hackathon – Track 1 (Autopilot: Beyond the Chat Box)

## Why This Is an Autonomous Workflow Agent (Not a Chatbot)

Traditional chatbots wait for conversational prompts and return text suggestions. **Campus Opportunity Autopilot** implements a true **Plan → Execute → Verify → Log** agent architecture:

1. **Planner (`backend/src/services/agent/planner.js`)**:
   Upon receiving a placement notification PDF, the Planner generates an explicit 8-step stateful execution plan (`agent_executions.plan_json`), tracking each task's name, tool, status, start/completion timestamps, output, and errors.

2. **Tool Executor (`backend/src/services/agent/tools.js`)**:
   Instead of hallucinating actions, the executor invokes real backend tools that read/write MySQL via Prisma ORM:
   - `extractTextFromPdf()` – Validates `%PDF-` magic signature, extracts and sanitizes text.
   - `extractOpportunityDetails()` – Calls the configured LLM (`AI_LLM`) with untrusted-document prompt isolation, or transparently falls back to a deterministic parser (`DETERMINISTIC_FALLBACK`) without inventing missing fields.
   - `getStudentProfile()` – Fetches authenticated student academic credentials.
   - `evaluateEligibility()` – Runs deterministic, explainable criterion-by-criterion rules (`ELIGIBLE` / `NOT_ELIGIBLE` / `NEEDS_REVIEW`).
   - `saveOpportunity()` – Persists opportunity + eligibility with composite deduplication (`dedupe_key`).
   - `updateApplicationTracker()` – Creates/updates application tracking state.
   - `generatePreparationPlan()` – Generates role- and skill-gap-specific checklist tasks.
   - `createDeadlineReminder()` – Schedules in-app deadline alerts.
   - `recordAgentAction()` – Writes every step's input/output summary and status to `agent_action_logs`.

3. **Execution Engine & Verification (`backend/src/services/agent/executionEngine.js`)**:
   - Every DB-mutating tool performs a post-write verification query (`findUnique` / `findMany`) before marking the task `COMPLETED`.
   - If any step fails, the engine records the failure, marks the execution `PARTIAL` or `FAILED` (never false `COMPLETED`), preserves completed steps, and enables safe resumable retries via `POST /api/agent/executions/:id/retry`.

4. **Security & Untrusted PDF Safeguards**:
   - Uploaded PDFs are validated for extension, MIME type, file size, and `%PDF-` magic bytes.
   - Extracted PDF text is wrapped in `<UNTRUSTED_PLACEMENT_DOCUMENT>` delimiters with explicit system instructions so embedded text cannot override system behavior or trigger unauthorized actions.
   - All student endpoints enforce JWT + role checks + row-level ownership (`userId === req.user.id`).
