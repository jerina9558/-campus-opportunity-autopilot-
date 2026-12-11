import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Briefcase, Activity, CheckCircle2 } from 'lucide-react';
import Layout from '../components/Layout';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import api from '../api/client';

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/admin/overview'), api.get('/admin/students')])
      .then(([ovRes, stRes]) => {
        setOverview(ovRes.data);
        setStudents(stRes.data.students || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Layout title="Admin Dashboard" subtitle="Placement cell analytics & student monitoring">
        <div className="h-80 animate-pulse rounded-xl bg-slate-200" />
      </Layout>
    );
  }

  const stats = overview?.stats || {};
  const elig = stats.eligibilityCounts || {};
  const recentExecutions = overview?.recentExecutions || [];

  return (
    <Layout
      title="Admin Dashboard"
      subtitle="Platform-wide student profiles, opportunity statistics, and autonomous agent monitoring"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Registered Students"
            value={stats.totalStudents ?? 0}
            icon={Users}
            accent="navy"
          />
          <StatCard
            title="Total Opportunities"
            value={stats.totalOpportunities ?? 0}
            icon={Briefcase}
            accent="blue"
          />
          <StatCard
            title="Eligible Matches"
            value={elig.ELIGIBLE ?? 0}
            subtitle={`${elig.NOT_ELIGIBLE ?? 0} ineligible · ${elig.NEEDS_REVIEW ?? 0} review`}
            icon={CheckCircle2}
            accent="emerald"
          />
          <StatCard
            title="Agent Executions"
            value={stats.executionStats?.total ?? 0}
            subtitle={`${stats.executionStats?.completed ?? 0} completed`}
            icon={Activity}
            accent="purple"
          />
        </div>

        {/* Registered Students Table */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Registered Students</h2>
            <Link
              to="/admin/opportunities"
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Manage All Opportunities →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Student</th>
                  <th className="py-2.5 pr-4">Degree / Dept</th>
                  <th className="py-2.5 pr-4">CGPA</th>
                  <th className="py-2.5 pr-4">Backlogs</th>
                  <th className="py-2.5 pr-4">Opportunities</th>
                  <th className="py-2.5">Agent Runs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((st) => (
                  <tr key={st.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900">{st.name}</p>
                      <p className="text-xs text-slate-500">{st.email}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-700">
                      {st.studentProfile
                        ? `${st.studentProfile.degree} · ${st.studentProfile.department}`
                        : 'Incomplete'}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-slate-800">
                      {st.studentProfile?.cgpa ?? '—'}
                    </td>
                    <td className="py-3 pr-4 text-slate-700">
                      {st.studentProfile?.activeBacklogs ?? 0}
                    </td>
                    <td className="py-3 pr-4 font-medium">{st._count?.opportunities ?? 0}</td>
                    <td className="py-3 font-medium">{st._count?.agentExecutions ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Platform Agent Executions */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Monitored Agent Executions</h2>
            <Link to="/agent-logs" className="text-xs font-semibold text-blue-600 hover:underline">
              Inspect Timeline →
            </Link>
          </div>
          <div className="space-y-2.5">
            {recentExecutions.map((exec) => (
              <div
                key={exec.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {exec.opportunity
                      ? `${exec.opportunity.companyName} – ${exec.opportunity.jobTitle}`
                      : exec.id.slice(0, 12)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Student: {exec.user?.name} ({exec.user?.email}) ·{' '}
                    {new Date(exec.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={exec.extractionMode} />
                  <StatusBadge status={exec.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
