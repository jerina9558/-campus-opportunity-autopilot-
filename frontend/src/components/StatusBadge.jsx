import React from 'react';

const STATUS_STYLES = {
  ELIGIBLE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  NOT_ELIGIBLE: 'bg-rose-50 text-rose-700 border-rose-200',
  NEEDS_REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  SUCCESS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  PARTIAL: 'bg-amber-50 text-amber-700 border-amber-200',
  RUNNING: 'bg-blue-50 text-blue-700 border-blue-200',
  PENDING: 'bg-slate-100 text-slate-700 border-slate-200',
  OVERDUE: 'bg-rose-50 text-rose-700 border-rose-200',
  DUE_SOON: 'bg-amber-50 text-amber-700 border-amber-200',
  UPCOMING: 'bg-blue-50 text-blue-700 border-blue-200',
  AI_LLM: 'bg-purple-50 text-purple-700 border-purple-200',
  DETERMINISTIC_FALLBACK: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  PASS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FAIL: 'bg-rose-50 text-rose-700 border-rose-200',
  UNCERTAIN: 'bg-amber-50 text-amber-700 border-amber-200',
  NOT_SPECIFIED: 'bg-slate-100 text-slate-600 border-slate-200',
  INFO: 'bg-blue-50 text-blue-700 border-blue-200',
  NEW: 'bg-slate-100 text-slate-700 border-slate-200',
  INTERESTED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  APPLIED: 'bg-blue-50 text-blue-700 border-blue-200',
  ASSESSMENT_SCHEDULED: 'bg-purple-50 text-purple-700 border-purple-200',
  INTERVIEW_SCHEDULED: 'bg-violet-50 text-violet-700 border-violet-200',
  SELECTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
};

const LABELS = {
  ELIGIBLE: 'ELIGIBLE',
  NOT_ELIGIBLE: 'NOT ELIGIBLE',
  NEEDS_REVIEW: 'NEEDS REVIEW',
  AI_LLM: 'AI LLM Extraction',
  DETERMINISTIC_FALLBACK: 'Deterministic Fallback',
  ASSESSMENT_SCHEDULED: 'Assessment Scheduled',
  INTERVIEW_SCHEDULED: 'Interview Scheduled',
  DUE_SOON: 'Due Soon',
  NOT_SPECIFIED: 'Not Specified',
};

export default function StatusBadge({ status, className = '' }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  const label = LABELS[status] || String(status || '').replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${style} ${className}`}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
