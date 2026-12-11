import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import api from '../api/client';

const STATUS_OPTIONS = [
  'NEW',
  'ELIGIBLE',
  'NOT_ELIGIBLE',
  'INTERESTED',
  'APPLIED',
  'ASSESSMENT_SCHEDULED',
  'INTERVIEW_SCHEDULED',
  'SELECTED',
  'REJECTED',
];

export default function ApplicationTrackerPage() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [filterStatus, setFilterStatus] = useState('ALL');

  const fetchApplications = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/applications');
      setApplications(data.applications || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const handleStatusChange = async (appId, newStatus) => {
    setUpdatingId(appId);
    try {
      const { data } = await api.patch(`/applications/${appId}`, { status: newStatus });
      setApplications((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, ...data.application } : a))
      );
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const filtered =
    filterStatus === 'ALL'
      ? applications
      : applications.filter((a) => a.status === filterStatus);

  return (
    <Layout
      title="Application Tracker"
      subtitle="Track every placement opportunity from eligibility evaluation through selection"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Automatic duplicate opportunity prevention active</span>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-500">Filter Status:</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="ALL">All ({applications.length})</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="h-64 animate-pulse bg-slate-100" />
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {applications.length === 0
                ? 'No opportunities found. Upload a recruitment notification PDF to get started.'
                : 'No applications match the selected filter.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Company & Role</th>
                    <th className="px-5 py-3.5">Deadline</th>
                    <th className="px-5 py-3.5">Eligibility</th>
                    <th className="px-5 py-3.5">Application Status</th>
                    <th className="px-5 py-3.5">Last Updated</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((app) => (
                    <tr key={app.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-900">{app.opportunity?.companyName}</p>
                        <p className="text-xs text-slate-500">{app.opportunity?.jobTitle}</p>
                      </td>
                      <td className="px-5 py-4 text-xs font-medium text-slate-700">
                        {app.opportunity?.deadlineText || 'Not specified'}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={app.eligibilityStatus} />
                      </td>
                      <td className="px-5 py-4">
                        <select
                          disabled={updatingId === app.id}
                          value={app.status}
                          onChange={(e) => handleStatusChange(app.id, e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-600 focus:outline-none"
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500">
                        {new Date(app.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          to={`/opportunities/${app.opportunityId}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                        >
                          Inspect
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
