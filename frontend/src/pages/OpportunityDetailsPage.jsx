import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MapPin,
  DollarSign,
  Calendar,
  FileText,
  CheckCircle2,
  ListTodo,
  Activity,
  ArrowLeft,
} from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import api from '../api/client';

export default function OpportunityDetailsPage() {
  const { id } = useParams();
  const [opp, setOpp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/opportunities/${id}`)
      .then((res) => setOpp(res.data.opportunity))
      .catch((err) => setError(err.response?.data?.error || 'Failed to load opportunity.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <Layout title="Opportunity Details" subtitle="Loading opportunity record...">
        <div className="h-80 animate-pulse rounded-xl bg-slate-200" />
      </Layout>
    );
  }

  if (error || !opp) {
    return (
      <Layout title="Opportunity Details" subtitle="Record lookup">
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          {error || 'Opportunity not found.'}
        </div>
      </Layout>
    );
  }

  const eligibility = opp.eligibilityResults?.[0];
  const application = opp.applications?.[0];
  const breakdown = Array.isArray(eligibility?.criteriaBreakdown) ? eligibility.criteriaBreakdown : [];
  const prepTasks = opp.preparationTasks || [];
  const latestExec = opp.agentExecutions?.[0];

  const handlePdfAction = async (download = false) => {
    try {
      const response = await api.get(`/opportunities/${opp.id}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      if (download) {
        const a = document.createElement('a');
        a.href = url;
        a.download = opp.sourceFileName || 'placement-notification.pdf';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Original PDF file is unavailable for this record.');
    }
  };

  return (
    <Layout title={`${opp.companyName} – ${opp.jobTitle}`} subtitle="Extracted placement record & AI evaluation">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/eligibility"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Eligibility Results
          </Link>
          <div className="flex items-center gap-2">
            <StatusBadge status={opp.extractionMode} />
            {eligibility && <StatusBadge status={eligibility.status} />}
            {application && <StatusBadge status={application.status} />}
          </div>
        </div>

        {/* Summary Header Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">{opp.jobTitle}</h2>
              <p className="text-base font-semibold text-blue-700">{opp.companyName}</p>
              <div className="mt-3 flex flex-wrap gap-4 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {opp.jobLocation}
                </span>
                <span className="inline-flex items-center gap-1">
                  <DollarSign className="h-3.5 w-3.5 text-slate-400" />
                  {opp.salaryOrStipend}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  Deadline: {opp.deadlineText}
                </span>
              </div>
            </div>

            {(opp.hasOriginalPdf || opp.sourceFilePath) && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handlePdfAction(false)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <FileText className="h-4 w-4 text-blue-600" />
                  View Original PDF ({opp.sourceFileName})
                </button>
                <button
                  onClick={() => handlePdfAction(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-700"
                >
                  Download PDF
                </button>
              </div>
            )}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 md:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Job Description</p>
              <p className="mt-1 text-sm text-slate-700">{opp.jobDescription}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Assessment Process</p>
              <p className="mt-1 text-sm text-slate-700">{opp.assessmentInfo}</p>
              <p className="mt-3 text-xs font-bold uppercase tracking-wider text-slate-500">Other Conditions</p>
              <p className="mt-1 text-sm text-slate-700">{opp.otherConditions}</p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            {(opp.requiredSkills || []).map((skill) => (
              <span
                key={skill}
                className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>

        {/* Eligibility Criteria Table */}
        {eligibility && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900">Eligibility Evaluation</h3>
              </div>
              <StatusBadge status={eligibility.status} />
            </div>
            <p className="mb-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
              {eligibility.explanation}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-4">Criterion</th>
                    <th className="py-2.5 pr-4">Required</th>
                    <th className="py-2.5 pr-4">Student Profile</th>
                    <th className="py-2.5 pr-4">Result</th>
                    <th className="py-2.5">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {breakdown.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-3 pr-4 font-semibold text-slate-800">{row.criterion}</td>
                      <td className="py-3 pr-4 text-slate-600">{row.required}</td>
                      <td className="py-3 pr-4 font-medium text-slate-800">{row.studentValue}</td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="py-3 text-xs text-slate-600">{row.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Quick Links to Prep Tasks & Agent Log */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ListTodo className="h-5 w-5 text-purple-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Generated Preparation Checklist ({prepTasks.length})
                </h3>
              </div>
              <Link to="/preparation" className="text-xs font-semibold text-blue-600 hover:underline">
                Open Planner →
              </Link>
            </div>
            <ul className="space-y-2 text-sm text-slate-700">
              {prepTasks.slice(0, 5).map((t) => (
                <li key={t.id} className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      t.isCompleted ? 'bg-emerald-500' : 'bg-blue-500'
                    }`}
                  />
                  <span className={t.isCompleted ? 'line-through text-slate-400' : ''}>{t.title}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900">Agent Execution Trail</h3>
              </div>
              <Link to="/agent-logs" className="text-xs font-semibold text-blue-600 hover:underline">
                Inspect Black Box →
              </Link>
            </div>
            {latestExec ? (
              <div className="space-y-2 text-xs text-slate-600">
                <p>
                  Execution <code className="rounded bg-slate-100 px-1.5 py-0.5">{latestExec.id}</code>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {latestExec.actionLogs?.map((log) => (
                    <span
                      key={log.id}
                      className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700"
                    >
                      {log.stepOrder}. {log.actionName}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">No execution logs linked.</p>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
