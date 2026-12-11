# REST API Documentation – Campus Opportunity Autopilot

Base URL: `http://localhost:5000/api`

All protected endpoints require header:
`Authorization: Bearer <JWT_TOKEN>`

---

## Health
- `GET /health` — Returns service health and active AI mode (`LLM` or `DETERMINISTIC_FALLBACK`).

## Authentication
- `POST /api/auth/register` — Register a new Student account (`{ name, email, password }`).
- `POST /api/auth/login` — Authenticate Student or Admin (`{ email, password }`). Returns `{ token, user }`.
- `GET /api/auth/me` — Get current authenticated user and student profile.

## Student Profile (`STUDENT` role only)
- `GET /api/profile` — Fetch authenticated student's profile.
- `PUT /api/profile` — Create/update academic & technical profile (`studentName, email, degree, department, graduationYear, cgpa, tenthPercentage, twelfthPercentage, activeBacklogs, technicalSkills, preferredJobRoles`).

## Opportunities & PDF Workflow (`STUDENT` role; `GET /:id` and `GET /:id/pdf` also accessible to `ADMIN`)
- `POST /api/opportunities/upload` — Upload placement PDF (`multipart/form-data` field `pdf`). Validates file type/magic bytes/size, creates Agent Execution Plan, runs Steps 1–2 (`extractTextFromPdf()`, `extractOpportunityDetails()`). Optional `autoExecute=true` runs Steps 3–8 immediately.
- `POST /api/opportunities/demo-sample` — Trigger extraction on one of the bundled synthetic demo PDFs (`{ sampleKey: "eligible" | "not_eligible" | "needs_review" }`).
- `POST /api/opportunities/:executionId/execute` — Confirm/correct extracted fields and run Steps 3–8 (`getStudentProfile()`, `evaluateEligibility()`, `saveOpportunity()`, `updateApplicationTracker()`, `generatePreparationPlan()`, `createDeadlineReminder()`).
- `GET /api/opportunities` — List all opportunities owned by the authenticated student.
- `GET /api/opportunities/:id` — Fetch single opportunity with eligibility breakdown, tracker status, preparation tasks, reminders, and agent executions.
- `GET /api/opportunities/:id/pdf` — Stream original uploaded PDF file.
- `DELETE /api/opportunities/:id` — Delete opportunity owned by the student (or Admin).

## Eligibility Engine (`STUDENT`)
- `GET /api/eligibility?status=ELIGIBLE|NOT_ELIGIBLE|NEEDS_REVIEW` — List eligibility evaluations for the student.
- `POST /api/eligibility/re-evaluate/:opportunityId` — Re-run deterministic eligibility comparison after profile updates.

## Application Tracker (`STUDENT`)
- `GET /api/applications` — List tracked applications for the student.
- `PATCH /api/applications/:id` — Update application status (`NEW`, `ELIGIBLE`, `NOT_ELIGIBLE`, `INTERESTED`, `APPLIED`, `ASSESSMENT_SCHEDULED`, `INTERVIEW_SCHEDULED`, `SELECTED`, `REJECTED`) and notes.

## Preparation Planner (`STUDENT`)
- `GET /api/preparation` — List personalized preparation checklist tasks.
- `POST /api/preparation` — Add a custom preparation task (`{ opportunityId, title, category, priority }`).
- `PATCH /api/preparation/:id` — Toggle `isCompleted`.
- `DELETE /api/preparation/:id` — Delete custom task.

## Deadline Reminders (`STUDENT`)
- `GET /api/reminders` — List reminders with computed urgency (`OVERDUE`, `DUE_SOON`, `UPCOMING`, `COMPLETED`).
- `PATCH /api/reminders/:id` — Mark reminder completed or reopen.

## Agent Activity Log (`STUDENT` scoped / `ADMIN` global)
- `GET /api/agent/executions` — List agent executions with action logs.
- `GET /api/agent/executions/:id` — Inspect Black Box timeline for a specific execution.
- `POST /api/agent/executions/:id/retry` — Resume a `FAILED` or `PARTIAL` execution from the failed task without duplicating completed steps.

## Student Dashboard (`STUDENT`)
- `GET /api/dashboard/student` — Aggregate KPIs, status distribution, upcoming reminders, and recent agent executions.

## Admin Console (`ADMIN` role only)
- `GET /api/admin/overview` — Platform-wide KPIs and monitored executions.
- `GET /api/admin/students` — List registered students with academic stats and counts.
- `GET /api/admin/opportunities` — List all opportunities across students.
- `PATCH /api/admin/opportunities/:id` — Update any opportunity record.
- `DELETE /api/admin/opportunities/:id` — Delete any opportunity record.
- `GET /api/admin/executions` — Inspect all platform agent executions.
