import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, ExternalLink, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import api from '../api/client';

export default function EligibilityResultsPage() {
  const [results, setResults] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [reEvaluatingId, setReEvaluatingId] = useState(null);

  const loadResults = async (statusFilter = filter) => {
    setLoading(true);
    try {
      const params = statusFilter !== 'ALL' ? { status: statusFilter } : {};
      const { data } = await api.get('/eligibility', { params });
      setResults(data.results || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResults(filter);
  }, [filter]);

  const handleReEvaluate = async (opportunityId) => {
    setReEvaluatingId(opportunityId);
    try {
      await api.post(`/eligibility/re-evaluate/${opportunityId}`);
      await loadResults(filter);
    } catch (err) {
      alert(err.response?.data?.error || 'Re-evaluation failed.');
    } finally {
      setReEvaluatingId(null);
    }
  };

  return (
    <Layout
      title="Eligibility Results"
      subtitle="Transparent rule-by-rule comparison against your academic profile"
    >
      <div className="space-y-6">
        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'ALL', label: 'All Results' },
            { key: 'ELIGIBLE', label: 'Eligible' },
            { key: 'NOT_ELIGIBLE', label: 'Not Eligible' },
            { key: 'NEEDS_REVIEW', label: 'Needs Review' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                filter === tab.key
                  ? 'bg-navy-800 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-44 animate-pulse rounded-xl bg-slate-200" />
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm font-medium text-slate-600">
              {filter === 'ALL'
                ? 'No opportunities found. Upload a recruitment notification PDF to get started.'
                : 'No eligibility evaluations match this filter.'}
            </p>
            <Link
              to="/upload"
              className="mt-3 inline-block rounded-lg bg-navy-800 px-4 py-2 text-xs font-semibold text-white"
            >
              Upload Placement PDF
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {results.map((item) => {
              const breakdown = Array.isArray(item.criteriaBreakdown) ? item.criteriaBreakdown : [];
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-lg font-bold text-slate-900">
                          {item.opportunity?.companyName} – {item.opportunity?.jobTitle}
                        </h3>
                        <StatusBadge status={item.status} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Location: {item.opportunity?.jobLocation} · Salary: {item.opportunity?.salaryOrStipend} · Deadline: {item.opportunity?.deadlineText}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleReEvaluate(item.opportunityId)}
                        disabled={reEvaluatingId === item.opportunityId}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${
                            reEvaluatingId === item.opportunityId ? 'animate-spin' : ''
                          }`}
                        />
                        Re-evaluate
                      </button>
                      <Link
                        to={`/opportunities/${item.opportunityId}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        Details
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>

                  <p className="mt-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800">
                    {item.explanation}
                  </p>

                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {breakdown.map((crit, idx) => (
                      <div
                        key={idx}
                        className={`rounded-xl border p-3 ${
                          crit.status === 'PASS'
                            ? 'border-emerald-200 bg-emerald-50/40'
                            : crit.status === 'FAIL'
                            ? 'border-rose-200 bg-rose-50/50'
                            : crit.status === 'UNCERTAIN'
                            ? 'border-amber-200 bg-amber-50/50'
                            : 'border-slate-200 bg-slate-50/50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800">{crit.criterion}</span>
                          {crit.status === 'PASS' ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          ) : crit.status === 'FAIL' ? (
                            <XCircle className="h-4 w-4 text-rose-600" />
                          ) : crit.status === 'UNCERTAIN' ? (
                            <AlertTriangle className="h-4 w-4 text-amber-600" />
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          Req: <strong>{crit.required}</strong> · You: <strong>{crit.studentValue}</strong>
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">{crit.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}
