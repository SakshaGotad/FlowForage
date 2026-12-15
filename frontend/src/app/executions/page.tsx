'use client';

import React, { useState, useEffect } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { runsApi } from '@/lib/api';

export default function ExecutionsPage() {
  const [runs, setRuns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedRun, setSelectedRun] = useState<any | null>(null);
  const [stepRuns, setStepRuns] = useState<any[]>([]);
  const [retrying, setRetrying] = useState(false);

  const loadRuns = async () => {
    try {
      setLoading(true);
      const res = await runsApi.list({
        status: statusFilter === 'all' ? undefined : statusFilter,
        search: search || undefined,
        limit: 50,
      });
      setRuns(res.runs || []);
    } catch (e) {
      console.error('Failed to load runs', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRuns();
  }, [statusFilter]);

  const handleSelectRun = async (run: any) => {
    setSelectedRun(run);
    try {
      const steps = await runsApi.getSteps(run.id);
      setStepRuns(steps || []);
    } catch (e) {
      setStepRuns([]);
    }
  };

  const handleRetry = async () => {
    if (!selectedRun) return;
    setRetrying(true);
    try {
      await runsApi.retry(selectedRun.id);
      alert('Workflow resumed and retry initiated successfully!');
      await loadRuns();
      const updatedRun = await runsApi.get(selectedRun.id);
      setSelectedRun(updatedRun);
      const updatedSteps = await runsApi.getSteps(selectedRun.id);
      setStepRuns(updatedSteps || []);
    } catch (err: any) {
      alert(`Retry failed: ${err.message}`);
    } finally {
      setRetrying(false);
    }
  };

  return (
    <AppShell>
      <div className="flex flex-col w-full max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-text-primary">
              Execution History
            </h1>
            <p className="text-sm text-text-secondary mt-1">
              Inspect past workflow invocations, monitor latency, and debug step failures.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={loadRuns}
              className="h-9 px-3 bg-surface-card hover:bg-surface-subtle text-text-primary font-semibold text-xs rounded-lg border border-border-subtle shadow-xs transition-colors flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">refresh</span>
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-subtle/50 mb-6">
          {/* Status Tabs */}
          <div className="flex items-center gap-1 p-1 bg-surface-subtle/60 rounded-lg border border-border-subtle self-start">
            {['all', 'completed', 'failed', 'running'].map((tab) => (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1 rounded-md text-xs font-semibold capitalize transition-all ${
                  statusFilter === tab
                    ? 'bg-surface-card text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-text-muted text-[18px]">
              search
            </span>
            <input
              type="text"
              placeholder="Filter by workflow..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadRuns()}
              className="w-full sm:w-64 h-9 pl-9 pr-3 rounded-lg bg-surface-card border border-border-subtle text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-text-secondary"
            />
          </div>
        </div>

        {/* Runs Table */}
        <div className="bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-hidden">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-subtle text-text-secondary text-[11px] font-semibold uppercase tracking-wider">
                  <th className="py-3 px-6">Status</th>
                  <th className="py-3 px-6">Workflow</th>
                  <th className="py-3 px-6">Execution ID</th>
                  <th className="py-3 px-6">Started At</th>
                  <th className="py-3 px-6">Duration</th>
                  <th className="py-3 px-6 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="text-sm divide-y divide-border-subtle/50">
                {runs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-12 text-center text-xs text-text-secondary font-medium"
                    >
                      No execution runs recorded yet.
                    </td>
                  </tr>
                ) : (
                  runs.map((run) => (
                    <tr
                      key={run.id}
                      onClick={() => handleSelectRun(run)}
                      className="hover:bg-surface-subtle/30 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            run.status === 'completed'
                              ? 'bg-status-success-bg text-status-success'
                              : run.status === 'failed'
                              ? 'bg-status-error-bg text-status-error'
                              : 'bg-status-warning-bg text-status-warning'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              run.status === 'completed'
                                ? 'bg-status-success'
                                : run.status === 'failed'
                                ? 'bg-status-error'
                                : 'bg-status-warning'
                            }`}
                          ></span>
                          <span className="capitalize">{run.status}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-6 font-semibold text-text-primary">
                        {run.workflowName}
                      </td>

                      <td className="py-3.5 px-6 font-mono text-xs text-text-secondary">
                        {run.id.slice(0, 8)}...
                      </td>

                      <td className="py-3.5 px-6 text-xs text-text-secondary font-mono">
                        {new Date(run.startedAt).toLocaleTimeString()}
                      </td>

                      <td className="py-3.5 px-6 text-xs text-text-secondary font-mono">
                        {run.durationMs ? `${run.durationMs}ms` : '—'}
                      </td>

                      <td className="py-3.5 px-6 text-right text-xs font-semibold text-text-secondary group-hover:text-text-primary">
                        View Steps →
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ===================================================================
            Execution Details Drawer (Stitch Screen 16)
        =================================================================== */}
        {selectedRun && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end">
            <div className="w-full max-w-2xl bg-surface-card h-full border-l border-border-subtle shadow-2xl flex flex-col animate-in slide-in-from-right duration-200 overflow-hidden">
              {/* Drawer Header */}
              <div className="p-6 border-b border-border-subtle flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        selectedRun.status === 'completed'
                          ? 'bg-status-success-bg text-status-success'
                          : selectedRun.status === 'failed'
                          ? 'bg-status-error-bg text-status-error'
                          : 'bg-status-warning-bg text-status-warning'
                      }`}
                    >
                      {selectedRun.status.toUpperCase()}
                    </span>
                    <span className="text-xs text-text-muted font-mono">
                      ID: {selectedRun.id}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-text-primary">
                    {selectedRun.workflowName}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  {selectedRun.status === 'failed' && (
                    <button
                      onClick={handleRetry}
                      disabled={retrying}
                      className="px-3 py-1.5 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-semibold text-xs transition-colors flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        replay
                      </span>
                      <span>{retrying ? 'Retrying...' : 'Retry from failed step'}</span>
                    </button>
                  )}
                  <button
                    onClick={() => setSelectedRun(null)}
                    className="p-1.5 rounded text-text-muted hover:text-text-primary"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      close
                    </span>
                  </button>
                </div>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
                {/* Error Banner if failed */}
                {selectedRun.error && (
                  <div className="p-4 rounded-xl bg-status-error-bg border border-status-error/30 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-status-error mb-1">
                      <span className="material-symbols-outlined text-[18px]">
                        error
                      </span>
                      <span>Execution Error</span>
                    </div>
                    <pre className="font-mono text-status-error whitespace-pre-wrap">
                      {selectedRun.error}
                    </pre>
                  </div>
                )}

                {/* Step Waterfall Timeline */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-4">
                    Step-by-Step Waterfall Execution
                  </h3>

                  <div className="flex flex-col gap-4">
                    {stepRuns.length === 0 ? (
                      <p className="text-xs text-text-muted italic">
                        No recorded steps for this run.
                      </p>
                    ) : (
                      stepRuns.map((step, idx) => (
                        <div
                          key={step.id}
                          className="rounded-xl border border-border-subtle p-4 bg-surface-subtle/20"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-sidebar-bg text-brand-lime flex items-center justify-center text-[10px] font-bold">
                                {idx + 1}
                              </span>
                              <span className="text-xs font-semibold text-text-primary font-mono">
                                {step.stepId}
                              </span>
                            </div>

                            <div className="flex items-center gap-3">
                              <span className="text-xs text-text-muted font-mono">
                                {step.durationMs ? `${step.durationMs}ms` : '—'}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  step.status === 'completed'
                                    ? 'bg-status-success-bg text-status-success'
                                    : 'bg-status-error-bg text-status-error'
                                }`}
                              >
                                {step.status}
                              </span>
                            </div>
                          </div>

                          {/* Payload previews */}
                          {step.inputData && (
                            <div className="mt-3">
                              <span className="text-[10px] font-semibold text-text-secondary uppercase">
                                Resolved Input:
                              </span>
                              <pre className="mt-1 p-2.5 rounded bg-surface-card border border-border-subtle font-mono text-[11px] text-text-primary overflow-x-auto max-h-36">
                                {JSON.stringify(step.inputData, null, 2)}
                              </pre>
                            </div>
                          )}

                          {step.outputData && (
                            <div className="mt-3">
                              <span className="text-[10px] font-semibold text-text-secondary uppercase">
                                Provider Response:
                              </span>
                              <pre className="mt-1 p-2.5 rounded bg-surface-card border border-border-subtle font-mono text-[11px] text-text-primary overflow-x-auto max-h-36">
                                {JSON.stringify(step.outputData, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
