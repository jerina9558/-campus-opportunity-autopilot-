import React, { useEffect, useState } from 'react';
import { BellRing, CheckCircle2, RotateCcw, Calendar } from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import api from '../api/client';

export default function DeadlineRemindersPage() {
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/reminders')
      .then((res) => setReminders(res.data.reminders || []))
      .finally(() => setLoading(false));
  }, []);

  const toggleReminder = async (rem) => {
    try {
      const { data } = await api.patch(`/reminders/${rem.id}`, {
        isCompleted: !rem.isCompleted,
      });
      setReminders((prev) => prev.map((r) => (r.id === rem.id ? data.reminder : r)));
    } catch {}
  };

  return (
    <Layout
      title="Deadline Reminders"
      subtitle="In-app application deadline alerts automatically created by the Autopilot agent"
    >
      <div className="space-y-4">
        {loading ? (
          <div className="h-64 animate-pulse rounded-xl bg-slate-200" />
        ) : reminders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No deadline reminders yet.
          </div>
        ) : (
          reminders.map((rem) => {
            const isOverdue = rem.urgency === 'OVERDUE';
            return (
              <div
                key={rem.id}
                className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 shadow-sm sm:flex-row sm:items-center ${
                  isOverdue
                    ? 'border-rose-300 bg-rose-50/50'
                    : rem.isCompleted
                    ? 'border-slate-200 bg-slate-50/60 opacity-75'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`mt-0.5 rounded-xl p-2.5 ${
                      isOverdue
                        ? 'bg-rose-100 text-rose-600'
                        : rem.isCompleted
                        ? 'bg-emerald-100 text-emerald-600'
                        : 'bg-amber-50 text-amber-600'
                    }`}
                  >
                    <BellRing className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={`text-base font-bold ${
                          rem.isCompleted ? 'line-through text-slate-500' : 'text-slate-900'
                        }`}
                      >
                        {rem.title}
                      </h3>
                      <StatusBadge status={rem.urgency} />
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{rem.description}</p>
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                      <Calendar className="h-3.5 w-3.5" />
                      Due: {new Date(rem.dueDate).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => toggleReminder(rem)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    rem.isCompleted
                      ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {rem.isCompleted ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reopen
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Completed
                    </>
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>
    </Layout>
  );
}
