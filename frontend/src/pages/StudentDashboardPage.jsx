import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  XCircle,
  Send,
  CalendarClock,
  Target,
  UploadCloud,
  ArrowRight,
  Activity,
  BellRing,
} from 'lucide-react';
import Layout from '../components/Layout';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import api from '../api/client';

export default function StudentDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedSlice, setSelectedSlice] = useState(null);

  useEffect(() => {
    api
      .get('/dashboard/student')
      .then((res) => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Layout title="Student Dashboard" subtitle="Autonomous placement overview">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-200" />
          ))}
        </div>
      </Layout>
    );
  }

  const stats = data?.stats || {};
  const breakdown = data?.statusBreakdown || {};
  const recentExecutions = data?.recentExecutions || [];
  const upcomingReminders = data?.upcomingReminders || [];

  const eligibilityChartData = [
    { label: 'Eligible', count: stats.eligibleOpportunities || 0, color: '#10b981' },
    { label: 'Not Eligible', count: stats.notEligibleOpportunities || 0, color: '#f43f5e' },
    { label: 'Needs Review', count: stats.needsReviewOpportunities || 0, color: '#f59e0b' },
  ];
  const totalChart = eligibilityChartData.reduce((acc, item) => acc + item.count, 0);

  const statusEntries = Object.entries(breakdown);

  return (
    <Layout
      title="Student Dashboard"
      subtitle="Real-time placement metrics, deadlines, and autonomous agent executions"
    >
      <div className="space-y-6">
        {/* Quick CTA Banner */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-navy-900 via-navy-800 to-indigo-900 p-6 text-white shadow-sm sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-300">
              AI Placement Autopilot
            </p>
            <h2 className="mt-1 text-xl font-bold">
              Have a new placement or internship PDF notification?
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Let the agent extract criteria, evaluate your eligibility, update your tracker, and
              build your prep checklist automatically.
            </p>
          </div>
          <Link
            to="/upload"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500"
          >
            <UploadCloud className="h-4 w-4" />
            Upload Opportunity PDF
          </Link>
        </div>

        {/* 6 Required Dashboard KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            title="Total Opportunities"
            value={stats.totalOpportunities ?? 0}
            subtitle="Processed placement notices"
            icon={Briefcase}
            accent="navy"
          />
          <StatCard
            title="Eligible Opportunities"
            value={stats.eligibleOpportunities ?? 0}
            subtitle={`${stats.needsReviewOpportunities ?? 0} needing manual review`}
            icon={CheckCircle2}
            accent="emerald"
          />
          <StatCard
            title="Not Eligible"
            value={stats.notEligibleOpportunities ?? 0}
            subtitle="With criterion explanations"
            icon={XCircle}
            accent="rose"
          />
          <StatCard
            title="Applications Submitted"
            value={stats.applicationsSubmitted ?? 0}
            subtitle="Applied / Assessment / Interview"
            icon={Send}
            accent="blue"
          />
          <StatCard
            title="Upcoming Deadlines"
            value={stats.upcomingDeadlines ?? 0}
            subtitle={
              stats.overdueDeadlines > 0
                ? `${stats.overdueDeadlines} overdue reminder(s)!`
                : 'All reminders on schedule'
            }
            icon={CalendarClock}
            accent="amber"
          />
          <StatCard
            title="Preparation Progress"
            value={`${stats.preparationProgress ?? 0}%`}
            subtitle={`${stats.completedPrepTasks ?? 0} of ${stats.totalPrepTasks ?? 0} tasks done`}
            icon={Target}
            accent="purple"
          />
        </div>

        {/* Interactive Charts Row */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Interactive Eligibility Breakdown Chart */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Eligibility Breakdown</h3>
                <p className="text-xs text-slate-500">Click any category to inspect details</p>
              </div>
              <Link
                to="/eligibility"
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                View All →
              </Link>
            </div>

            {totalChart === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                Upload your first placement PDF to visualize eligibility breakdown.
              </p>
            ) : (
              <div className="flex flex-col items-center gap-6 sm:flex-row">
                {/* Interactive SVG Ring */}
                <svg viewBox="0 0 120 120" className="h-40 w-40 shrink-0 -rotate-90">
                  {(() => {
                    let offset = 0;
                    const radius = 44;
                    const circumference = 2 * Math.PI * radius;
                    return eligibilityChartData.map((slice) => {
                      const pct = totalChart > 0 ? slice.count / totalChart : 0;
                      const dash = pct * circumference;
                      const el = (
                        <circle
                          key={slice.label}
                          cx="60"
                          cy="60"
                          r={radius}
                          fill="transparent"
                          stroke={slice.color}
                          strokeWidth={selectedSlice === slice.label ? 20 : 16}
                          strokeDasharray={`${dash} ${circumference}`}
                          strokeDashoffset={-offset}
                          className="cursor-pointer transition-all duration-200"
                          onClick={() =>
                            setSelectedSlice(selectedSlice === slice.label ? null : slice.label)
                          }
                        />
                      );
                      offset += dash;
                      return el;
                    });
                  })()}
                </svg>

                <div className="flex-1 space-y-3 w-full">
                  {eligibilityChartData.map((slice) => {
                    const pct = totalChart > 0 ? Math.round((slice.count / totalChart) * 100) : 0;
                    const active = selectedSlice === slice.label;
                    return (
                      <button
                        key={slice.label}
                        type="button"
                        onClick={() => setSelectedSlice(active ? null : slice.label)}
                        className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition ${
                          active
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: slice.color }}
                          />
                          <span className="text-sm font-semibold text-slate-800">{slice.label}</span>
                        </div>
                        <span className="text-sm font-bold text-slate-900">
                          {slice.count} <span className="text-xs font-normal text-slate-500">({pct}%)</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Application Pipeline Interactive Bar Chart */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Application Pipeline</h3>
                <p className="text-xs text-slate-500">Current stage across tracked opportunities</p>
              </div>
              <Link to="/tracker" className="text-xs font-semibold text-blue-600 hover:underline">
                Open Tracker →
              </Link>
            </div>

            {statusEntries.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No tracked applications yet.
              </p>
            ) : (
              <div className="space-y-3">
                {statusEntries.map(([st, cnt]) => {
                  const maxCount = Math.max(...statusEntries.map(([, c]) => c), 1);
                  const widthPct = Math.round((cnt / maxCount) * 100);
                  return (
                    <div key={st} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">{st.replace(/_/g, ' ')}</span>
                        <span className="font-bold text-slate-900">{cnt}</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-600 to-purple-600 transition-all duration-500"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Recent Agent Activity + Upcoming Deadlines */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Recent Agent Executions */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-purple-600" />
                <h3 className="text-base font-bold text-slate-900">Recent Agent Executions</h3>
              </div>
              <Link
                to="/agent-logs"
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Full Black Box Log →
              </Link>
            </div>

            {recentExecutions.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No agent executions yet.</p>
            ) : (
              <div className="space-y-3">
                {recentExecutions.map((exec) => (
                  <Link
                    key={exec.id}
                    to="/agent-logs"
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5 transition hover:border-blue-300 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {exec.opportunity
                          ? `${exec.opportunity.companyName} – ${exec.opportunity.jobTitle}`
                          : `Execution ${exec.id.slice(0, 8)}`}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {exec.actionLogs?.length || 0} tool actions ·{' '}
                        {new Date(exec.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge status={exec.status} />
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Deadline Reminders */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-amber-600" />
                <h3 className="text-base font-bold text-slate-900">Active Deadline Reminders</h3>
              </div>
              <Link to="/reminders" className="text-xs font-semibold text-blue-600 hover:underline">
                Manage Reminders →
              </Link>
            </div>

            {upcomingReminders.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No pending deadline reminders.
              </p>
            ) : (
              <div className="space-y-3">
                {upcomingReminders.map((rem) => {
                  const isOverdue = new Date(rem.dueDate) < new Date();
                  return (
                    <div
                      key={rem.id}
                      className={`flex items-center justify-between rounded-lg border p-3.5 ${
                        isOverdue ? 'border-rose-200 bg-rose-50/50' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{rem.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Due: {new Date(rem.dueDate).toLocaleDateString()}
                        </p>
                      </div>
                      <StatusBadge status={isOverdue ? 'OVERDUE' : 'UPCOMING'} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
