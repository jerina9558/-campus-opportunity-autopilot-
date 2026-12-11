# Campus Opportunity Autopilot

**Vlinder AI Agent Hackathon – Beyond the Chat Box | Track 1: AUTOPILOT**

An AI-powered autonomous placement workflow agent that reads uploaded placement/internship PDFs, plans and executes multi-step backend actions, evaluates student eligibility with clear explanations, updates MySQL records, builds personalized preparation checklists, creates deadline reminders, and logs every tool execution in a Black Box timeline.

---

## Problem Statement

College students receive placement and internship notices via PDFs and emails and spend repetitive hours manually reading criteria, checking CGPA/backlog eligibility, tracking deadlines, maintaining spreadsheets, and figuring out what to prepare. **Campus Opportunity Autopilot** replaces that manual effort with one verifiable autonomous workflow.

## Core Features

- **Autonomous 8-Step Agent Engine**: Planner → Tool Executor → DB Verification → Resumable Retry on Failure.
- **PDF Validation & Untrusted-Data Extraction**: Validates `.pdf` MIME type, 5 MB limit, and `%PDF-` magic header; extracts structured JSON via configurable LLM API or transparent Deterministic Fallback (never invents missing values; marks them `"Not specified"`).
- **Student Verification Step**: Displays extracted fields before final execution so students can review or correct extraction errors.
- **Explainable Eligibility Engine**: Compares CGPA, Degree, Department, 10th %, 12th %, Active Backlogs, and Skills to classify `ELIGIBLE`, `NOT_ELIGIBLE`, or `NEEDS_REVIEW` with criterion-by-criterion explanations.
- **Application Tracker**: Tracks all 9 placement stages (`NEW` through `SELECTED` / `REJECTED`) with duplicate opportunity prevention.
- **Personalized Preparation Planner**: Generates skill-gap and assessment-tailored checklist items with interactive progress tracking.
- **In-App Deadline Reminders**: Highlights overdue, due-soon, and upcoming deadlines.
- **Black Box Agent Activity Log**: Step-by-step audit timeline showing Execution ID, User ID, Tool used, Input/Output summaries, timestamps, status, and one-click retry for failed tasks.
- **Role-Based Access Control**: Student workspace (strictly scoped to authenticated user) and Admin Console (student directory, opportunity management, platform analytics, and agent monitoring).

## Technology Stack

- **Frontend**: React 18, Vite, JavaScript, Tailwind CSS, Lucide React, Axios, React Router
- **Backend**: Node.js, Express.js, Zod, Multer, `pdf-parse`, bcryptjs, JWT, Helmet
- **Database**: MySQL 8.0 + Prisma ORM (9 relational tables)
- **AI**: Configurable LLM service (`OpenAI` / `Gemini` / `OpenAI-compatible`) with deterministic local fallback

## System Architecture

```text
[React + Vite UI]
       │  Axios + JWT
       ▼
[Express REST API + RBAC Middleware]
       │
       ├──► [PDF Service (pdf-parse + %PDF- check)]
       ├──► [AI Agent Planner & Execution Engine]
       │         ├── 1. extractTextFromPdf()
       │         ├── 2. extractOpportunityDetails()  [LLM or Deterministic Fallback]
       │         ├── 3. getStudentProfile()
       │         ├── 4. evaluateEligibility()
       │         ├── 5. saveOpportunity()            [Dedupe + DB Verification]
       │         ├── 6. updateApplicationTracker()   [DB Verification]
       │         ├── 7. generatePreparationPlan()    [DB Verification]
       │         ├── 8. createDeadlineReminder()     [DB Verification]
       │         └──    recordAgentAction()          [Black Box Audit Log]
       ▼
[MySQL Database via Prisma ORM]
```

## Database Design (9 Relational Tables)

- `users` — Student & Admin credentials (`bcrypt` password hashes, role enum)
- `student_profiles` — Academic & technical profile linked 1:1 to `users`
- `opportunities` — Extracted placement notices, source PDF path, extraction mode, `dedupe_key`
- `eligibility_results` — Status (`ELIGIBLE` / `NOT_ELIGIBLE` / `NEEDS_REVIEW`), explanation, JSON criteria breakdown
- `applications` — Application tracking pipeline with 9 statuses
- `preparation_tasks` — Tailored preparation checklist items
- `reminders` — Deadline alerts with due dates & completion tracking
- `agent_executions` — Execution ID, status, planned steps JSON, context, retry state
- `agent_action_logs` — Black Box audit records per step & tool invocation

## Installation & Setup

### 1. Prerequisites
- Node.js v18+ (tested on v22.18.0)
- MySQL 8.0+ running locally (e.g., MySQL Server 8.0 or XAMPP MySQL)

### 2. Environment Configuration
Copy `.env.example` to `backend/.env` (and root `.env` if needed):
```bash
cp .env.example backend/.env
```
Update `DATABASE_URL` in `backend/.env`:
```env
DATABASE_URL="mysql://root:@localhost:3306/campus_autopilot"
JWT_SECRET="your-strong-secret-key"
```
*(Leave `LLM_API_KEY=""` to run in Deterministic Fallback Demo Mode, or provide an OpenAI/Gemini API key to enable live LLM extraction.)*

### 3. Backend Setup & Database Migration
```bash
cd backend
npm install
npx prisma generate
npx prisma db push
node prisma/seed.js
npm run dev
```

### 4. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

## Demo Login Credentials (Synthetic Data)

| Role | Email | Password | Profile Highlights |
|------|-------|----------|--------------------|
| **Student** | `aarav.sharma@campus.edu` | `Student@123` | B.Tech CSE, CGPA 7.65, 0 Backlogs, Java/SQL/React |
| **Student 2** | `priya.nair@campus.edu` | `Student@123` | B.Tech ECE, CGPA 8.92, 0 Backlogs |
| **Admin** | `admin@campus.edu` | `Admin@123` | Placement Cell Administrator |

### Bundled Demo PDFs (`demo-pdfs/`)
1. `01_ABC_Technologies_Software_Developer_Eligible.pdf` → **ELIGIBLE**
2. `02_Vertex_Quant_Systems_Analyst_NotEligible.pdf` → **NOT ELIGIBLE**
3. `03_NovaCloud_Intern_NeedsReview.pdf` → **NEEDS REVIEW**

*(You can drag-and-drop these PDFs or use the 1-click Hackathon Demo PDF buttons on the Upload page.)*

## Testing

Run the automated end-to-end integration test suite (requires MySQL configured in `DATABASE_URL`):
```bash
cd backend
npm test
```
The test suite (`backend/tests/autopilot.test.js`) validates:
- Eligible, Not Eligible, and Needs Review end-to-end workflows
- Simulated DB failure, error recording, non-false-success verification, and task retry
- Authentication, RBAC, and cross-student isolation
- Duplicate opportunity prevention, invalid PDF rejection, empty profile handling, tracker, and reminders

## Screenshots

*(Add screenshots of Student Dashboard, Upload & Extraction Review, Eligibility Breakdown, Preparation Planner, Black Box Agent Activity Timeline, and Admin Console here before submission.)*

## Cloud Deployment Guide (Vercel + Render + Managed MySQL)

1. **Managed MySQL Database** (choose one with external TCP access, e.g., **Aiven for MySQL** free tier, **TiDB Cloud Serverless**, or **Railway MySQL**):
   - Create a MySQL database named `campus_autopilot` and copy its connection string:
     `mysql://USER:PASSWORD@HOST:PORT/campus_autopilot?sslaccept=strict` (if SSL is required by provider).
2. **Backend on Render** (using [render.yaml](render.yaml)):
   - Push this repository to GitHub.
   - In Render: **New + → Blueprint** (or **Web Service** with Root Directory `backend`).
   - Build Command: `npm install && npx prisma generate`
   - Start Command: `npx prisma db push --accept-data-loss && node prisma/seed.js && npm start`
   - Set environment variables: `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL` (your Vercel URL, comma-separated if multiple), `ALLOW_VERCEL_PREVIEWS=true`, and optional `LLM_API_KEY`.
   - Uploaded PDFs are stored persistently in MySQL (`opportunity_files` `LONGBLOB`), so no external disk or S3 bucket is required.
3. **Frontend on Vercel**:
   - In Vercel: Import the repository and set **Root Directory** to `frontend`.
   - Framework Preset: `Vite` (`npm run build`, output directory `dist`).
   - Set Environment Variable: `VITE_API_URL=https://<your-render-service>.onrender.com/api`.
   - [frontend/vercel.json](frontend/vercel.json) handles SPA client-side route rewrites so refreshing nested pages never returns 404.

## Future Enhancements

- IMAP/Gmail inbox watcher to auto-ingest placement emails and PDFs on a schedule.
- Resume PDF parsing to auto-populate student technical skills and project bullet points.
- Calendar (.ics) export for assessments and application deadlines.

---
Additional documentation: [API Documentation](docs/API.md) | [Hackathon Architecture](docs/ARCHITECTURE.md)
