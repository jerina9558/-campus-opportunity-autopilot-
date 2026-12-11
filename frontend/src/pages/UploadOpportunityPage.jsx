import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  UploadCloud,
  FileText,
  Play,
  Sparkles,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import api from '../api/client';

const MAX_PDF_BYTES = 5 * 1024 * 1024;

export default function UploadOpportunityPage() {
  const [file, setFile] = useState(null);
  const [reviewBeforeRun, setReviewBeforeRun] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [execution, setExecution] = useState(null);
  const [form, setForm] = useState(null);
  const [fallbackReason, setFallbackReason] = useState('');
  const [error, setError] = useState('');
  const [completedOppId, setCompletedOppId] = useState(null);
  const fileInputRef = useRef(null);
  const pollRef = useRef(null);

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopPolling();
  }, []);

  const startPolling = (executionId) => {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const { data } = await api.get(`/agent/executions/${executionId}`);
        if (data?.execution) {
          setExecution(data.execution);
          if (['COMPLETED', 'FAILED', 'PARTIAL'].includes(data.execution.status)) {
            stopPolling();
          }
        }
      } catch {
        // Ignore transient poll errors; main request handles errors
      }
    }, 500);
  };

  const buildFormState = (ext = {}) => ({
    companyName: ext.companyName || 'Not specified',
    jobTitle: ext.jobTitle || 'Not specified',
    jobDescription: ext.jobDescription || 'Not specified',
    jobLocation: ext.jobLocation || 'Not specified',
    requiredDegree: ext.requiredDegree || 'Not specified',
    eligibleDepartments: Array.isArray(ext.eligibleDepartments)
      ? ext.eligibleDepartments.join(', ')
      : '',
    minCgpa: ext.minCgpa ?? '',
    minTenthPercentage: ext.minTenthPercentage ?? '',
    minTwelfthPercentage: ext.minTwelfthPercentage ?? '',
    backlogRequirement: ext.backlogRequirement || 'Not specified',
    maxActiveBacklogs: ext.maxActiveBacklogs ?? '',
    requiredSkills: Array.isArray(ext.requiredSkills) ? ext.requiredSkills.join(', ') : '',
    salaryOrStipend: ext.salaryOrStipend || 'Not specified',
    deadlineText: ext.deadlineText || 'Not specified',
    assessmentInfo: ext.assessmentInfo || 'Not specified',
    otherConditions: ext.otherConditions || 'Not specified',
  });

  const populateExtracted = (data) => {
    setExecution(data.execution);
    setFallbackReason(data.fallbackReason || '');
    const initialForm = buildFormState(data.extractedData || {});
    setForm(initialForm);
    setCompletedOppId(data.execution?.opportunityId || null);
    return initialForm;
  };

  const handleFileChange = (selectedFile) => {
    setError('');
    if (!selectedFile) {
      setFile(null);
      return;
    }
    const isPdfExt = selectedFile.name.toLowerCase().endsWith('.pdf');
    const isPdfMime =
      !selectedFile.type ||
      selectedFile.type === 'application/pdf' ||
      selectedFile.type === 'application/x-pdf';
    if (!isPdfExt || !isPdfMime) {
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setError('Invalid file type. Please select a valid PDF document (.pdf).');
      return;
    }
    if (selectedFile.size > MAX_PDF_BYTES) {
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setError('File size exceeds the 5 MB upload limit.');
      return;
    }
    setFile(selectedFile);
  };

  const executeWorkflowWithPayload = async (executionId, formObj) => {
    setError('');
    setExecuting(true);
    startPolling(executionId);
    try {
      const payload = {
        ...formObj,
        eligibleDepartments: formObj.eligibleDepartments
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        requiredSkills: formObj.requiredSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const { data } = await api.post(`/opportunities/${executionId}/execute`, {
        opportunityData: payload,
      });
      setExecution(data.execution);
      setCompletedOppId(data.opportunity?.id || data.execution?.opportunityId);
    } catch (err) {
      setError(err.response?.data?.error || 'Agent execution encountered an error.');
      try {
        const res = await api.get(`/agent/executions/${executionId}`);
        setExecution(res.data.execution);
      } catch {}
    } finally {
      stopPolling();
      setExecuting(false);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please choose a placement PDF file.');
      return;
    }
    setError('');
    setExecution(null);
    setForm(null);
    setCompletedOppId(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('pdf', file);
      const { data } = await api.post('/opportunities/upload', formData);
      const initialForm = populateExtracted(data);
      setUploading(false);

      // By default, run the full 8-step autonomous workflow immediately with live polling
      if (!reviewBeforeRun && data.execution?.id) {
        await executeWorkflowWithPayload(data.execution.id, initialForm);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'PDF upload or extraction failed.');
      setUploading(false);
    }
  };

  const handleRunAutopilot = async () => {
    if (!execution || !form) return;
    await executeWorkflowWithPayload(execution.id, form);
  };

  const handleRetryFailed = async () => {
    if (!execution) return;
    setError('');
    setExecuting(true);
    startPolling(execution.id);
    try {
      const { data } = await api.post(`/agent/executions/${execution.id}/retry`);
      setExecution(data.execution);
      setCompletedOppId(data.execution?.opportunityId);
    } catch (err) {
      setError(err.response?.data?.error || 'Retry failed.');
      try {
        const res = await api.get(`/agent/executions/${execution.id}`);
        setExecution(res.data.execution);
      } catch {}
    } finally {
      stopPolling();
      setExecuting(false);
    }
  };

  const planSteps = Array.isArray(execution?.planJson) ? execution.planJson : [];

  return (
    <Layout
      title="Upload Opportunity PDF"
      subtitle="Upload a placement or internship notification PDF and run the 8-step autonomous workflow"
    >
      <div className="space-y-6">
        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Step 1: Upload Placement Notification PDF */}
        <form
          onSubmit={handleUpload}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="mb-4 flex items-center gap-2.5">
            <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                1. Upload Placement Notification (PDF)
              </h2>
              <p className="text-xs text-slate-500">
                Max 5 MB · Validated via PDF magic signature · Stored persistently in MySQL
              </p>
            </div>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-8 text-center transition hover:border-blue-500 hover:bg-blue-50/30">
            <FileText className="mb-2 h-8 w-8 text-blue-600" />
            <p className="text-sm font-semibold text-slate-800">
              {file ? file.name : 'Click to select a placement or internship PDF notification'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {file ? `${(file.size / 1024).toFixed(1)} KB ready` : 'Only text-based .pdf files up to 5 MB'}
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
            />
          </label>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={reviewBeforeRun}
                onChange={(e) => setReviewBeforeRun(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Review &amp; edit extracted fields before executing Steps 3–8
            </label>

            <button
              type="submit"
              disabled={uploading || executing || !file}
              className="inline-flex items-center gap-2 rounded-xl bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-700 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {uploading
                ? 'Extracting PDF...'
                : executing
                ? 'Running Autopilot...'
                : reviewBeforeRun
                ? 'Extract Details & Build Plan'
                : 'Upload & Run Autopilot'}
            </button>
          </div>
        </form>

        {/* Step 2: Review Extracted Fields + Live Agent Planner/Executor */}
        {execution && form && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Editable Extraction Review Form */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    2. Extracted Opportunity Information
                  </h2>
                  <p className="text-xs text-slate-500">
                    Missing details are marked &quot;Not specified&quot; and never invented.
                  </p>
                </div>
                <StatusBadge status={execution.extractionMode} />
              </div>

              {fallbackReason && (
                <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-800">
                  <strong>Extraction Source Notice:</strong> {fallbackReason}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Company Name</label>
                  <input
                    type="text"
                    value={form.companyName}
                    onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Job Title</label>
                  <input
                    type="text"
                    value={form.jobTitle}
                    onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Location</label>
                  <input
                    type="text"
                    value={form.jobLocation}
                    onChange={(e) => setForm({ ...form, jobLocation: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Salary / Stipend</label>
                  <input
                    type="text"
                    value={form.salaryOrStipend}
                    onChange={(e) => setForm({ ...form, salaryOrStipend: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Required Degree</label>
                  <input
                    type="text"
                    value={form.requiredDegree}
                    onChange={(e) => setForm({ ...form, requiredDegree: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Eligible Departments (comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="Not specified"
                    value={form.eligibleDepartments}
                    onChange={(e) => setForm({ ...form, eligibleDepartments: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Minimum CGPA</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Not specified"
                    value={form.minCgpa}
                    onChange={(e) => setForm({ ...form, minCgpa: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Application Deadline</label>
                  <input
                    type="text"
                    value={form.deadlineText}
                    onChange={(e) => setForm({ ...form, deadlineText: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Min 10th %</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="Not specified"
                    value={form.minTenthPercentage}
                    onChange={(e) => setForm({ ...form, minTenthPercentage: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Min 12th %</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="Not specified"
                    value={form.minTwelfthPercentage}
                    onChange={(e) => setForm({ ...form, minTwelfthPercentage: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Backlog Policy</label>
                  <input
                    type="text"
                    value={form.backlogRequirement}
                    onChange={(e) => setForm({ ...form, backlogRequirement: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Max Active Backlogs</label>
                  <input
                    type="number"
                    placeholder="Not specified"
                    value={form.maxActiveBacklogs}
                    onChange={(e) => setForm({ ...form, maxActiveBacklogs: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Required Technical Skills (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={form.requiredSkills}
                    onChange={(e) => setForm({ ...form, requiredSkills: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Job Description</label>
                  <textarea
                    rows={2}
                    value={form.jobDescription}
                    onChange={(e) => setForm({ ...form, jobDescription: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Assessment Information
                    </label>
                    <textarea
                      rows={2}
                      value={form.assessmentInfo}
                      onChange={(e) => setForm({ ...form, assessmentInfo: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Other Conditions
                    </label>
                    <textarea
                      rows={2}
                      value={form.otherConditions}
                      onChange={(e) => setForm({ ...form, otherConditions: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                {execution.status === 'PENDING' && (
                  <button
                    type="button"
                    disabled={executing}
                    onClick={handleRunAutopilot}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
                  >
                    <Play className="h-4 w-4" />
                    {executing ? 'Executing Agent Tools...' : 'Confirm & Run Autonomous Agent'}
                  </button>
                )}

                {['FAILED', 'PARTIAL'].includes(execution.status) && (
                  <button
                    type="button"
                    disabled={executing}
                    onClick={handleRetryFailed}
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700"
                  >
                    <RefreshCw className="h-4 w-4" />
                    {executing ? 'Retrying...' : 'Retry Failed Task'}
                  </button>
                )}

                {completedOppId && (
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to={`/opportunities/${completedOppId}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                    >
                      View Saved Opportunity
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to="/agent-logs"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Inspect Agent Log
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* Live Agent Execution Plan & Stepper */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-purple-100 text-[11px] font-bold text-purple-700"
                    aria-hidden="true"
                  >
                    AI
                  </span>
                  <h3 className="text-base font-bold text-slate-900">Agent Execution Plan</h3>
                </div>
                <StatusBadge status={execution.status} />
              </div>
              <p className="mb-3 text-xs text-slate-500">
                Execution ID: <code className="rounded bg-slate-100 px-1.5 py-0.5">{execution.id.slice(0, 12)}...</code>
              </p>

              {execution.status === 'PENDING' && !executing && (
                <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">
                  <p className="font-semibold">Awaiting Confirmation</p>
                  <p className="mt-0.5">Verify extracted details, then run Steps 3–8.</p>
                  <button
                    type="button"
                    onClick={handleRunAutopilot}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Run Steps 3–8 Now
                  </button>
                </div>
              )}

              <div className="space-y-3">
                {planSteps.map((step) => {
                  const isDone = step.status === 'COMPLETED';
                  const isFailed = step.status === 'FAILED';
                  const isRunning = step.status === 'RUNNING';
                  return (
                    <div
                      key={step.stepOrder}
                      className={`rounded-xl border p-3 ${
                        isDone
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : isFailed
                          ? 'border-rose-200 bg-rose-50/50'
                          : isRunning
                          ? 'border-blue-200 bg-blue-50/50'
                          : 'border-slate-200 bg-slate-50/50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {isDone ? (
                          <span
                            className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-bold text-white"
                            aria-hidden="true"
                          >
                            ✓
                          </span>
                        ) : isFailed ? (
                          <span
                            className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-600 text-[11px] font-bold text-white"
                            aria-hidden="true"
                          >
                            !
                          </span>
                        ) : (
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                              isRunning ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
                            }`}
                            aria-hidden="true"
                          >
                            {step.stepOrder}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-slate-900">
                              {step.stepOrder}. {step.taskName}
                            </p>
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                isDone
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : isFailed
                                  ? 'bg-rose-100 text-rose-700'
                                  : isRunning
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {step.status}
                            </span>
                          </div>
                          <p className="font-mono text-[11px] text-purple-700">{step.toolName}</p>
                          {step.output && (
                            <p className="mt-1 text-[11px] text-slate-600">{step.output}</p>
                          )}
                          {step.errorMessage && (
                            <p className="mt-1 text-[11px] font-medium text-rose-700">
                              Error: {step.errorMessage}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
