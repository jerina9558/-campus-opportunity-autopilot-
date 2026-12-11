import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Terminal,
  Wrench,
} from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import api from '../api/client';

export default function AgentActivityLogsPage() {
  const [executions, setExecutions] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);

  const loadExecutions = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/agent/executions');
      const list = data.executions || [];
      setExecutions(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExecutions();
  }, []);

  const selected = executions.find((e) => e.id === selectedId) || executions[0] || null;

  const handleRetry = async (executionId) => {
    setRetrying(true);
    try {
      const { data } = await api.post(`/agent/executions/${executionId}/retry`);
      setExecutions((prev) => prev.map((e) => (e.id === executionId ? data.execution : e)));
    } catch (err) {
      alert(err.response?.data?.error || 'Retry failed.');
    } finally {
      setRetrying(false);
    }
  };

  return (
    <Layout
      title="Agent Activity Log (Black Box)"
      subtitle="Full verifiable timeline of every planner step, backend tool call, and database action"
    >
      {loading ? (
        <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />
      ) : executions.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No agent executions recorded yet. Upload a placement notification PDF to see the agent in action.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left Execution Selector */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Recent Executions ({executions.length})
            </h2>
            <div className="space-y-2.5 max-h-[72vh] overflow-y-auto pr-1">
              {executions.map((exec) => {
                const isSelected = selected?.id === exec.id;
                return (
                  <button
                    key={exec.id}
                    type="button"
                    onClick={() => setSelectedId(exec.id)}
                    className={`w-full rounded-xl border p-4 text-left transition ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/50 shadow-sm'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900">
                        {exec.opportunity
                          ? `${exec.opportunity.companyName} – ${exec.opportunity.jobTitle}`
                          : `Workflow ${exec.id.slice(0, 8)}`}
                      </p>
                      <StatusBadge status={exec.status} />
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-slate-500">
                      ID: {exec.id.slice(0, 14)}...
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{exec.actionLogs?.length || 0} logged actions</span>
                      <span>{new Date(exec.createdAt).toLocaleString()}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Black Box Timeline */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            {selected && (
              <>
                <div className="mb-6 flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Terminal className="h-5 w-5 text-navy-800" />
                      <h3 className="text-lg font-bold text-slate-900">
                        Execution Timeline
                      </h3>
                      <StatusBadge status={selected.status} />
                      <StatusBadge status={selected.extractionMode} />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                      <span>
                        <strong>Execution ID:</strong> <code>{selected.id}</code>
                      </span>
                      <span>
                        <strong>User ID:</strong> #{selected.userId} ({selected.user?.name})
                      </span>
                      <span>
                        <strong>Started:</strong> {new Date(selected.startedAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {['PENDING', 'FAILED', 'PARTIAL'].includes(selected.status) && (
                    <button
                      type="button"
                      disabled={retrying}
                      onClick={() => handleRetry(selected.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                        selected.status === 'PENDING'
                          ? 'bg-blue-600 hover:bg-blue-700'
                          : 'bg-amber-600 hover:bg-amber-700'
                      }`}
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`} />
                      {retrying
                        ? 'Executing...'
                        : selected.status === 'PENDING'
                        ? 'Run Remaining Steps'
                        : 'Retry Failed Task'}
                    </button>
                  )}
                </div>

                {selected.status === 'PENDING' && !selected.errorMessage && (
                  <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-medium text-blue-800">
                    Execution paused after extraction awaiting confirmation. Click <strong>Run Remaining Steps</strong> to execute Steps 3–8 now.
                  </div>
                )}

                {selected.errorMessage && (
                  <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                    <strong>Execution Error:</strong> {selected.errorMessage}
                  </div>
                )}

                <div className="relative space-y-4 pl-6 before:absolute before:bottom-3 before:left-2.5 before:top-3 before:w-0.5 before:bg-slate-200">
                  {(selected.actionLogs || []).map((log) => {
                    const isSuccess = log.status === 'SUCCESS';
                    const isFailed = log.status === 'FAILED';
                    return (
                      <div key={log.id} className="relative rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                        <span
                          className={`absolute -left-6 top-4 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white ${
                            isSuccess
                              ? 'bg-emerald-500 text-white'
                              : isFailed
                              ? 'bg-rose-500 text-white'
                              : 'bg-blue-500 text-white'
                          }`}
                        >
                          {isSuccess ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : isFailed ? (
                            <XCircle className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                        </span>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {log.stepOrder}. {log.actionName}
                            </span>
                            <StatusBadge status={log.status} />
                          </div>
                          <span className="text-[11px] text-slate-500">
                            {new Date(log.startedAt).toLocaleTimeString()}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center gap-1.5 font-mono text-xs text-purple-700">
                          <Wrench className="h-3.5 w-3.5" />
                          <span>Tool: {log.toolUsed}</span>
                        </div>

                        <div className="mt-2.5 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                          <div className="rounded-lg bg-white p-2.5 border border-slate-200">
                            <p className="font-semibold text-slate-500 uppercase text-[10px]">Input Summary</p>
                            <p className="mt-0.5 text-slate-700">{log.inputSummary}</p>
                          </div>
                          <div className="rounded-lg bg-white p-2.5 border border-slate-200">
                            <p className="font-semibold text-slate-500 uppercase text-[10px]">
                              {isFailed ? 'Error Details' : 'Output Summary'}
                            </p>
                            <p className={`mt-0.5 ${isFailed ? 'text-rose-700 font-medium' : 'text-slate-700'}`}>
                              {isFailed ? log.errorDetails : log.outputSummary || 'Completed'}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
