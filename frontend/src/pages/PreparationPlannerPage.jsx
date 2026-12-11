import React, { useEffect, useState } from 'react';
import { CheckSquare, Square, Plus, Trash2, Target } from 'lucide-react';
import Layout from '../components/Layout';
import api from '../api/client';

export default function PreparationPlannerPage() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newTaskByOpp, setNewTaskByOpp] = useState({});

  const loadTasks = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/preparation');
      setTasks(data.tasks || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const toggleTask = async (task) => {
    try {
      const { data } = await api.patch(`/preparation/${task.id}`, {
        isCompleted: !task.isCompleted,
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...data.task } : t)));
    } catch {}
  };

  const addCustomTask = async (opportunityId) => {
    const title = (newTaskByOpp[opportunityId] || '').trim();
    if (!title) return;
    try {
      const { data } = await api.post('/preparation', {
        opportunityId,
        title,
        category: 'Custom',
        priority: 'MEDIUM',
      });
      setTasks((prev) => [...prev, data.task]);
      setNewTaskByOpp((prev) => ({ ...prev, [opportunityId]: '' }));
    } catch {}
  };

  const deleteTask = async (taskId) => {
    try {
      await api.delete(`/preparation/${taskId}`);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    } catch {}
  };

  // Group tasks by opportunity
  const grouped = tasks.reduce((acc, task) => {
    const oppId = task.opportunityId;
    if (!acc[oppId]) {
      acc[oppId] = {
        opportunity: task.opportunity,
        items: [],
      };
    }
    acc[oppId].items.push(task);
    return acc;
  }, {});

  const totalCount = tasks.length;
  const completedCount = tasks.filter((t) => t.isCompleted).length;
  const overallPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <Layout
      title="Preparation Planner"
      subtitle="Role-tailored technical checklists generated from job requirements and your skill gaps"
    >
      <div className="space-y-6">
        {/* Overall Progress Banner */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-purple-50 p-3 text-purple-600">
                <Target className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Overall Preparation Progress</h2>
                <p className="text-xs text-slate-500">
                  {completedCount} of {totalCount} checklist items completed
                </p>
              </div>
            </div>
            <span className="text-2xl font-extrabold text-navy-800">{overallPct}%</span>
          </div>
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-purple-600 transition-all duration-300"
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </div>

        {loading ? (
          <div className="h-64 animate-pulse rounded-xl bg-slate-200" />
        ) : Object.keys(grouped).length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No preparation plans yet. Upload a placement notification PDF to generate one automatically!
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(grouped).map(([oppId, group]) => {
              const done = group.items.filter((i) => i.isCompleted).length;
              const pct = Math.round((done / group.items.length) * 100);
              return (
                <div
                  key={oppId}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">
                        {group.opportunity?.companyName} – {group.opportunity?.jobTitle}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {done}/{group.items.length} tasks done ({pct}%)
                      </p>
                    </div>
                    <div className="w-36 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {group.items.map((task) => (
                      <div
                        key={task.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition ${
                          task.isCompleted
                            ? 'border-emerald-200 bg-emerald-50/40'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleTask(task)}
                          className="flex flex-1 items-center gap-3 text-left"
                        >
                          {task.isCompleted ? (
                            <CheckSquare className="h-5 w-5 shrink-0 text-emerald-600" />
                          ) : (
                            <Square className="h-5 w-5 shrink-0 text-slate-400" />
                          )}
                          <div>
                            <p
                              className={`text-sm font-medium ${
                                task.isCompleted ? 'line-through text-slate-400' : 'text-slate-800'
                              }`}
                            >
                              {task.title}
                            </p>
                            <div className="mt-1 flex items-center gap-2">
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                {task.category}
                              </span>
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                  task.priority === 'HIGH'
                                    ? 'bg-rose-50 text-rose-700'
                                    : 'bg-blue-50 text-blue-700'
                                }`}
                              >
                                {task.priority}
                              </span>
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTask(task.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Remove task"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Add Custom Task */}
                  <div className="mt-4 flex gap-2">
                    <input
                      type="text"
                      placeholder="Add custom preparation task..."
                      value={newTaskByOpp[oppId] || ''}
                      onChange={(e) =>
                        setNewTaskByOpp((prev) => ({ ...prev, [oppId]: e.target.value }))
                      }
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => addCustomTask(Number(oppId))}
                      className="inline-flex items-center gap-1 rounded-lg bg-navy-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-700"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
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
