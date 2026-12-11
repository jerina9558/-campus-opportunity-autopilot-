const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const bcrypt = require('bcryptjs');

const app = require('../src/app');
const prisma = require('../src/config/prisma');

let server;
let baseUrl;
let studentToken;
let secondStudentToken;
let adminToken;
let eligibleOppId;

const studentEmailRaw = '  New.Student@Campus.Edu  ';
const studentEmailNorm = 'new.student@campus.edu';
const studentPassword = 'MySecurePassword@123';

async function apiJson(route, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function uploadPdf(route, { token, filePath, filename = 'test.pdf', extraFields = {} }) {
  const form = new FormData();
  const buffer = fs.readFileSync(filePath);
  const blob = new Blob([buffer], { type: 'application/pdf' });
  form.append('pdf', blob, filename);
  for (const [k, v] of Object.entries(extraFields)) {
    form.append(k, String(v));
  }

  const res = await fetch(`${baseUrl}${route}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test.before(async () => {
  await prisma.$connect();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}/api`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await prisma.$disconnect();
});

test('1. MySQL 8.0 schema tables and clean non-demo initial database verification', async () => {
  const tablesRaw = await prisma.$queryRawUnsafe('SHOW TABLES');
  const tableNames = tablesRaw.map((row) => Object.values(row)[0]).sort();
  const expectedTables = [
    'agent_action_logs',
    'agent_executions',
    'applications',
    'eligibility_results',
    'opportunities',
    'opportunity_files',
    'preparation_tasks',
    'reminders',
    'student_profiles',
    'users',
  ].sort();
  assert.deepEqual(tableNames, expectedTables);

  // Ensure seed.js did NOT seed synthetic demo students or synthetic demo opportunities
  const demoStudent = await prisma.user.findUnique({ where: { email: 'aarav.sharma@campus.edu' } });
  assert.equal(demoStudent, null);
  const oppsCount = await prisma.opportunity.count();
  assert.equal(oppsCount, 0);
});

test('2. Registration -> MySQL verification -> Login -> Duplicate & Invalid Login rejection', async () => {
  const health = await apiJson('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.status, 'ok');

  // Register student with mixed case + whitespace email
  const regRes = await apiJson('/auth/register', {
    method: 'POST',
    body: {
      name: '  Rohan Verma ',
      email: studentEmailRaw,
      password: studentPassword,
    },
  });
  assert.equal(regRes.status, 201, JSON.stringify(regRes.data));
  assert.ok(regRes.data.token);
  assert.equal(regRes.data.user.email, studentEmailNorm);
  assert.equal(regRes.data.user.role, 'STUDENT');

  // Verify user exists in MySQL with hashed password
  const dbUser = await prisma.user.findUnique({ where: { email: studentEmailNorm } });
  assert.ok(dbUser);
  assert.notEqual(dbUser.passwordHash, studentPassword);
  assert.equal(await bcrypt.compare(studentPassword, dbUser.passwordHash), true);

  // Verify duplicate email registration rejected (409)
  const dupReg = await apiJson('/auth/register', {
    method: 'POST',
    body: {
      name: 'Duplicate User',
      email: studentEmailNorm.toUpperCase(),
      password: studentPassword,
    },
  });
  assert.equal(dupReg.status, 409);

  // Verify invalid login rejected (401)
  const badLogin = await apiJson('/auth/login', {
    method: 'POST',
    body: { email: studentEmailNorm, password: 'WrongPassword!' },
  });
  assert.equal(badLogin.status, 401);

  // Verify login with exact registered email & password
  const loginRes = await apiJson('/auth/login', {
    method: 'POST',
    body: { email: studentEmailRaw, password: studentPassword },
  });
  assert.equal(loginRes.status, 200, JSON.stringify(loginRes.data));
  assert.ok(loginRes.data.token);
  studentToken = loginRes.data.token;

  // Verify /auth/me validates JWT
  const me = await apiJson('/auth/me', { token: studentToken });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, studentEmailNorm);

  // Populate student profile for eligibility tests
  const profRes = await apiJson('/profile', {
    method: 'PUT',
    token: studentToken,
    body: {
      studentName: 'Rohan Verma',
      email: studentEmailNorm,
      degree: 'B.Tech',
      department: 'CSE',
      graduationYear: 2027,
      cgpa: 7.65,
      tenthPercentage: 88.4,
      twelfthPercentage: 84.0,
      activeBacklogs: 0,
      technicalSkills: ['Java', 'SQL', 'React', 'JavaScript'],
      preferredJobRoles: ['Software Developer'],
    },
  });
  assert.equal(profRes.status, 200);
  assert.equal(profRes.data.profile.cgpa, 7.65);

  // Register second student for isolation check, and verify blank optional strings save as null (not 0)
  const reg2 = await apiJson('/auth/register', {
    method: 'POST',
    body: {
      name: 'Second Student',
      email: 'second.student@campus.edu',
      password: studentPassword,
    },
  });
  assert.equal(reg2.status, 201);
  secondStudentToken = reg2.data.token;

  const blankProfRes = await apiJson('/profile', {
    method: 'PUT',
    token: secondStudentToken,
    body: {
      studentName: 'Second Student',
      email: 'second.student@campus.edu',
      degree: 'B.Tech',
      department: 'CSE',
      graduationYear: 2027,
      cgpa: '',
      tenthPercentage: '',
      twelfthPercentage: '',
      activeBacklogs: 0,
      technicalSkills: [],
      preferredJobRoles: [],
    },
  });
  assert.equal(blankProfRes.status, 200);
  assert.equal(blankProfRes.data.profile.cgpa, null);
  assert.equal(blankProfRes.data.profile.tenthPercentage, null);
  assert.equal(blankProfRes.data.profile.twelfthPercentage, null);

  // Login Admin created by seed.js bootstrap
  const adm = await apiJson('/auth/login', {
    method: 'POST',
    body: { email: 'admin@campus.edu', password: 'Admin@123' },
  });
  assert.equal(adm.status, 200);
  adminToken = adm.data.token;
});

test('3. Scenario 1 (Real PDF Upload - Eligible): extraction, 8-step agent, MySQL LONGBLOB PDF retrieval, & logs', async () => {
  const pdfPath = path.resolve(__dirname, '../../demo-pdfs/01_ABC_Technologies_Software_Developer_Eligible.pdf');
  const uploadRes = await uploadPdf('/opportunities/upload', {
    token: studentToken,
    filePath: pdfPath,
    filename: 'placement_notice_eligible.pdf',
  });

  assert.equal(uploadRes.status, 201, JSON.stringify(uploadRes.data));
  const ext = uploadRes.data.extractedData;
  assert.equal(ext.companyName, 'ABC Technologies');
  assert.equal(ext.jobTitle, 'Software Developer');
  assert.equal(ext.minCgpa, 7);

  const execId = uploadRes.data.execution.id;
  const execRes = await apiJson(`/opportunities/${execId}/execute`, {
    method: 'POST',
    token: studentToken,
    body: { opportunityData: ext },
  });

  assert.equal(execRes.status, 200);
  assert.equal(execRes.data.execution.status, 'COMPLETED');
  eligibleOppId = execRes.data.opportunity.id;

  // Verify saved opportunity, eligibility, prep tasks, reminder
  const oppDetail = await apiJson(`/opportunities/${eligibleOppId}`, { token: studentToken });
  assert.equal(oppDetail.status, 200);
  assert.equal(oppDetail.data.opportunity.hasOriginalPdf, true);
  assert.equal(oppDetail.data.opportunity.eligibilityResults[0].status, 'ELIGIBLE');
  assert.ok(oppDetail.data.opportunity.preparationTasks.length >= 4);
  assert.equal(oppDetail.data.opportunity.reminders.length, 1);

  // Verify original PDF persisted in MySQL opportunity_files and streams back cleanly
  const storedFile = await prisma.opportunityFile.findUnique({ where: { opportunityId: eligibleOppId } });
  assert.ok(storedFile && storedFile.fileBytes.length > 500);
  const pdfStreamRes = await fetch(`${baseUrl}/opportunities/${eligibleOppId}/pdf`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(pdfStreamRes.status, 200);
  assert.equal(pdfStreamRes.headers.get('content-type'), 'application/pdf');

  // Verify all 8 Black Box agent action logs and confirm no secret leaks
  const logRes = await apiJson(`/agent/executions/${execId}`, { token: studentToken });
  assert.equal(logRes.status, 200);
  assert.equal(logRes.data.execution.actionLogs.length, 8);
  assert.ok(logRes.data.execution.actionLogs.every((l) => l.status === 'SUCCESS'));
  const serializedLogs = JSON.stringify(logRes.data.execution.actionLogs);
  assert.ok(!serializedLogs.includes(studentPassword));
  assert.ok(!serializedLogs.includes('hackathon-test-jwt-secret'));
});

test('4. Duplicate opportunity prevention blocks re-uploading the exact same opportunity', async () => {
  const pdfPath = path.resolve(__dirname, '../../demo-pdfs/01_ABC_Technologies_Software_Developer_Eligible.pdf');
  const uploadRes = await uploadPdf('/opportunities/upload', {
    token: studentToken,
    filePath: pdfPath,
    filename: 'placement_notice_duplicate.pdf',
  });
  assert.equal(uploadRes.status, 201, JSON.stringify(uploadRes.data));

  const execRes = await apiJson(`/opportunities/${uploadRes.data.execution.id}/execute`, {
    method: 'POST',
    token: studentToken,
    body: { opportunityData: uploadRes.data.extractedData },
  });
  assert.equal(execRes.status, 409);
  assert.match(execRes.data.error, /Duplicate opportunity detected/i);
});

test('5. Scenario 2 (Not Eligible) & Scenario 3 (Needs Review) via real PDF uploads', async () => {
  const pdf2Path = path.resolve(__dirname, '../../demo-pdfs/02_Vertex_Quant_Systems_Analyst_NotEligible.pdf');
  const up2 = await uploadPdf('/opportunities/upload', {
    token: studentToken,
    filePath: pdf2Path,
    filename: 'vertex_quant.pdf',
    extraFields: { autoExecute: 'true' },
  });
  assert.equal(up2.status, 201, JSON.stringify(up2.data));
  const opp2 = await apiJson(`/opportunities/${up2.data.execution.opportunityId}`, { token: studentToken });
  assert.equal(opp2.data.opportunity.eligibilityResults[0].status, 'NOT_ELIGIBLE');
  assert.match(opp2.data.opportunity.eligibilityResults[0].explanation, /CGPA 7\.65 is below/i);

  const pdf3Path = path.resolve(__dirname, '../../demo-pdfs/03_NovaCloud_Intern_NeedsReview.pdf');
  const up3 = await uploadPdf('/opportunities/upload', {
    token: studentToken,
    filePath: pdf3Path,
    filename: 'novacloud.pdf',
    extraFields: { autoExecute: 'true' },
  });
  assert.equal(up3.status, 201, JSON.stringify(up3.data));
  const opp3 = await apiJson(`/opportunities/${up3.data.execution.opportunityId}`, { token: studentToken });
  assert.equal(opp3.data.opportunity.eligibilityResults[0].status, 'NEEDS_REVIEW');
});

test('6. Scenario 4: Failed DB execution records error, avoids false success, and retries cleanly', async () => {
  const pdfPath = path.resolve(__dirname, '../../demo-pdfs/01_ABC_Technologies_Software_Developer_Eligible.pdf');
  const uploadRes = await uploadPdf('/opportunities/upload', {
    token: studentToken,
    filePath: pdfPath,
    filename: 'fault_test.pdf',
  });
  assert.equal(uploadRes.status, 201, JSON.stringify(uploadRes.data));
  const execId = uploadRes.data.execution.id;

  const failRes = await apiJson(`/opportunities/${execId}/execute`, {
    method: 'POST',
    token: studentToken,
    body: {
      opportunityData: { ...uploadRes.data.extractedData, companyName: 'FaultTest Corp' },
      simulateFailureStep: 6,
    },
  });
  assert.equal(failRes.status, 500);

  const failedState = await apiJson(`/agent/executions/${execId}`, { token: studentToken });
  assert.equal(failedState.status, 200);
  assert.equal(failedState.data.execution.status, 'PARTIAL');
  const step6Log = failedState.data.execution.actionLogs.find((l) => l.stepOrder === 6);
  assert.equal(step6Log.status, 'FAILED');

  const retryRes = await apiJson(`/agent/executions/${execId}/retry`, {
    method: 'POST',
    token: studentToken,
  });
  assert.equal(retryRes.status, 200);
  assert.equal(retryRes.data.execution.status, 'COMPLETED');
});

test('7. Security, RBAC, Admin Management, and Invalid PDF rejection', async () => {
  const studentOnAdmin = await apiJson('/admin/overview', { token: studentToken });
  assert.equal(studentOnAdmin.status, 403);

  const adminOverview = await apiJson('/admin/overview', { token: adminToken });
  assert.equal(adminOverview.status, 200);
  assert.ok(adminOverview.data.stats.totalStudents >= 2);

  const crossAccess = await apiJson(`/opportunities/${eligibleOppId}`, { token: secondStudentToken });
  assert.equal(crossAccess.status, 403);

  const fakePdfPath = path.resolve(__dirname, '../package.json');
  const form = new FormData();
  const blob = new Blob([fs.readFileSync(fakePdfPath)], { type: 'application/pdf' });
  form.append('pdf', blob, 'malicious.pdf');
  const fakeRes = await fetch(`${baseUrl}/opportunities/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: form,
  });
  assert.equal(fakeRes.status, 400);
});

test('8. Dashboard KPIs, Tracker, Prep Planner CRUD, Reminders & Empty Student Profile handling', async () => {
  const dashRes = await apiJson('/dashboard/student', { token: studentToken });
  assert.equal(dashRes.status, 200);
  assert.equal(dashRes.data.stats.totalOpportunities, 4);

  const appsRes = await apiJson('/applications', { token: studentToken });
  assert.equal(appsRes.status, 200);
  const appId = appsRes.data.applications[0].id;
  const patchApp = await apiJson(`/applications/${appId}`, {
    method: 'PATCH',
    token: studentToken,
    body: { status: 'APPLIED', notes: 'Applied via portal' },
  });
  assert.equal(patchApp.status, 200);
  assert.equal(patchApp.data.application.status, 'APPLIED');

  const createPrep = await apiJson('/preparation', {
    method: 'POST',
    token: studentToken,
    body: {
      opportunityId: eligibleOppId,
      title: 'Mock interview practice',
      category: 'Custom',
      priority: 'HIGH',
    },
  });
  assert.equal(createPrep.status, 201);
  const customTaskId = createPrep.data.task.id;

  const togglePrep = await apiJson(`/preparation/${customTaskId}`, {
    method: 'PATCH',
    token: studentToken,
    body: { isCompleted: true },
  });
  assert.equal(togglePrep.status, 200);
  assert.equal(togglePrep.data.task.isCompleted, true);

  const delPrep = await apiJson(`/preparation/${customTaskId}`, {
    method: 'DELETE',
    token: studentToken,
  });
  assert.equal(delPrep.status, 200);

  const remRes = await apiJson('/reminders', { token: studentToken });
  assert.equal(remRes.status, 200);
  const remId = remRes.data.reminders[0].id;
  const patchRem = await apiJson(`/reminders/${remId}`, {
    method: 'PATCH',
    token: studentToken,
    body: { isCompleted: true },
  });
  assert.equal(patchRem.status, 200);
  assert.equal(patchRem.data.reminder.urgency, 'COMPLETED');

  // Fresh student with empty CGPA gets NEEDS_REVIEW
  const pdfPath = path.resolve(__dirname, '../../demo-pdfs/01_ABC_Technologies_Software_Developer_Eligible.pdf');
  const up = await uploadPdf('/opportunities/upload', {
    token: secondStudentToken,
    filePath: pdfPath,
    filename: 'empty_profile_check.pdf',
    extraFields: { autoExecute: 'true' },
  });
  assert.equal(up.status, 201, JSON.stringify(up.data));
  const opp = await apiJson(`/opportunities/${up.data.execution.opportunityId}`, {
    token: secondStudentToken,
  });
  assert.equal(opp.data.opportunity.eligibilityResults[0].status, 'NEEDS_REVIEW');
});
