import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, ExternalLink, Search, Pencil, X } from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import api from '../api/client';

export default function AdminOpportunitiesPage() {
  const [opportunities, setOpportunities] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/opportunities');
      setOpportunities(data.opportunities || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this opportunity record?')) return;
    try {
      await api.delete(`/admin/opportunities/${id}`);
      setOpportunities((prev) => prev.filter((o) => o.id !== id));
    } catch (err) {
      alert(err.response?.data?.error || 'Delete failed.');
    }
  };

  const openEdit = (opp) => {
    setEditing({
      id: opp.id,
      companyName: opp.companyName || '',
      jobTitle: opp.jobTitle || '',
      jobLocation: opp.jobLocation || 'Not specified',
      salaryOrStipend: opp.salaryOrStipend || 'Not specified',
      minCgpa: opp.minCgpa ?? '',
      deadlineText: opp.deadlineText || 'Not specified',
      requiredDegree: opp.requiredDegree || 'Not specified',
      eligibleDepartments: Array.isArray(opp.eligibleDepartments)
        ? opp.eligibleDepartments.join(', ')
        : '',
      requiredSkills: Array.isArray(opp.requiredSkills) ? opp.requiredSkills.join(', ') : '',
      jobDescription: opp.jobDescription || 'Not specified',
      backlogRequirement: opp.backlogRequirement || 'Not specified',
      assessmentInfo: opp.assessmentInfo || 'Not specified',
      otherConditions: opp.otherConditions || 'Not specified',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const payload = {
        ...editing,
        eligibleDepartments: editing.eligibleDepartments
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        requiredSkills: editing.requiredSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const { data } = await api.patch(`/admin/opportunities/${editing.id}`, payload);
      setOpportunities((prev) =>
        prev.map((o) => (o.id === editing.id ? { ...o, ...data.opportunity } : o))
      );
      setEditing(null);
    } catch (err) {
      alert(err.response?.data?.error || 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = opportunities.filter(
    (o) =>
      o.companyName.toLowerCase().includes(search.toLowerCase()) ||
      o.jobTitle.toLowerCase().includes(search.toLowerCase()) ||
      (o.createdBy?.name || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Layout
      title="Admin Opportunity Management"
      subtitle="View, inspect, edit, and manage all placement opportunities across students"
    >
      <div className="space-y-5">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by company, role, or student..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-4 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="h-64 animate-pulse bg-slate-100" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Company & Role</th>
                    <th className="px-5 py-3.5">Owner Student</th>
                    <th className="px-5 py-3.5">Min CGPA</th>
                    <th className="px-5 py-3.5">Eligibility</th>
                    <th className="px-5 py-3.5">Deadline</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((opp) => {
                    const elig = opp.eligibilityResults?.[0];
                    return (
                      <tr key={opp.id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-4">
                          <p className="font-bold text-slate-900">{opp.companyName}</p>
                          <p className="text-xs text-slate-500">{opp.jobTitle}</p>
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-600">
                          {opp.createdBy?.name}
                        </td>
                        <td className="px-5 py-4 text-xs font-semibold">
                          {opp.minCgpa ?? 'Not specified'}
                        </td>
                        <td className="px-5 py-4">
                          {elig ? <StatusBadge status={elig.status} /> : '—'}
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-600">{opp.deadlineText}</td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Link
                              to={`/opportunities/${opp.id}`}
                              className="rounded-lg bg-blue-50 p-1.5 text-blue-600 hover:bg-blue-100"
                              title="Inspect"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Link>
                            <button
                              onClick={() => openEdit(opp)}
                              className="rounded-lg bg-amber-50 p-1.5 text-amber-600 hover:bg-amber-100"
                              title="Edit Opportunity"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(opp.id)}
                              className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                              title="Delete Opportunity"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Edit Opportunity Record</h3>
              <button onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Company</label>
                  <input
                    required
                    value={editing.companyName}
                    onChange={(e) => setEditing({ ...editing, companyName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Job Title</label>
                  <input
                    required
                    value={editing.jobTitle}
                    onChange={(e) => setEditing({ ...editing, jobTitle: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Min CGPA</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editing.minCgpa}
                    onChange={(e) => setEditing({ ...editing, minCgpa: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Deadline</label>
                  <input
                    value={editing.deadlineText}
                    onChange={(e) => setEditing({ ...editing, deadlineText: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-navy-800 px-4 py-2 text-xs font-semibold text-white"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
