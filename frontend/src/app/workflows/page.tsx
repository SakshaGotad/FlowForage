'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { workflowsApi } from '@/lib/api';

export default function WorkflowsPage() {
  const router = useRouter();
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const loadWorkflows = async () => {
    try {
      setLoading(true);
      const data = await workflowsApi.list();
      setWorkflows(data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkflows();
  }, []);

  const handleToggleStatus = async (wf: any) => {
    const nextStatus = wf.status === 'active' ? 'paused' : 'active';
    try {
      await workflowsApi.updateStatus(wf.id, nextStatus);
      await loadWorkflows();
    } catch (err: any) {
      alert(`Failed to update status: ${err.message}`);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete workflow "${name}"?`)) {
      return;
    }
    try {
      await workflowsApi.delete(id);
      await loadWorkflows();
    } catch (err: any) {
      alert(`Failed to delete workflow: ${err.message}`);
    }
  };

  const filteredWorkflows = workflows.filter((wf) => {
    const matchesSearch =
      wf.name.toLowerCase().includes(search.toLowerCase()) ||
      (wf.description || '').toLowerCase().includes(search.toLowerCase());

    const matchesStatus =
      statusFilter === 'ALL' ||
      wf.status.toUpperCase() === statusFilter.toUpperCase();

    return matchesSearch && matchesStatus;
  });

  return (
    <AppShell>
      <div className="flex flex-col w-full max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-text-primary">
              My Workflows
            </h1>
            <p className="text-sm text-text-secondary mt-1">
              Manage, monitor, and configure your active and draft automations.
            </p>
          </div>

          <Link
            href="/workflows/new"
            className="h-9 px-4 bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-semibold text-sm rounded-lg shadow-sm transition-colors flex items-center gap-2 self-start md:self-auto"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>Create Workflow</span>
          </Link>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-subtle/50 mb-6">
          {/* Status Tabs */}
          <div className="flex items-center gap-1 p-1 bg-surface-subtle/60 rounded-lg border border-border-subtle self-start">
            {['ALL', 'ACTIVE', 'DRAFT', 'PAUSED'].map((tab) => (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                  statusFilter === tab
                    ? 'bg-surface-card text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab.charAt(0) + tab.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-text-muted text-[18px]">
              search
            </span>
            <input
              type="text"
              placeholder="Search workflows..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full sm:w-64 h-9 pl-9 pr-3 rounded-lg bg-surface-card border border-border-subtle text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-text-secondary"
            />
          </div>
        </div>

        {/* Workflows Listing / Empty State */}
        {filteredWorkflows.length === 0 ? (
          /* Stitch Screen 5: Empty State */
          <div className="py-20 flex flex-col items-center justify-center text-center bg-surface-card rounded-2xl border border-dashed border-border-subtle p-8 shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-brand-lime-soft flex items-center justify-center text-status-success mb-4">
              <span className="material-symbols-outlined text-[36px]">
                account_tree
              </span>
            </div>
            <h3 className="text-lg font-bold text-text-primary mb-1">
              No workflows found
            </h3>
            <p className="text-sm text-text-secondary max-w-sm mb-6">
              Connect external apps like GitHub, Todoist, and Slack to automate tasks seamlessly.
            </p>
            <Link
              href="/workflows/new"
              className="px-4 py-2 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg text-sm font-semibold transition-colors flex items-center gap-2 shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>Create your first workflow</span>
            </Link>
          </div>
        ) : (
          <div className="bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-hidden">
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-subtle text-text-secondary text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-3 px-6">Workflow</th>
                    <th className="py-3 px-6">Trigger → Action</th>
                    <th className="py-3 px-6">Status</th>
                    <th className="py-3 px-6">Updated</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-sm divide-y divide-border-subtle/50">
                  {filteredWorkflows.map((wf) => {
                    const trigger = wf.trigger || {};
                    const steps = wf.steps || [];

                    return (
                      <tr
                        key={wf.id}
                        className="hover:bg-surface-subtle/30 transition-colors group"
                      >
                        <td className="py-4 px-6">
                          <div className="flex flex-col">
                            <Link
                              href={`/workflows/${wf.id}/edit`}
                              className="font-semibold text-text-primary hover:underline"
                            >
                              {wf.name}
                            </Link>
                            {wf.description && (
                              <span className="text-xs text-text-secondary mt-0.5 line-clamp-1">
                                {wf.description}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-4 px-6">
                          <div className="flex items-center flex-wrap gap-1.5">
                            <span className="px-2.5 py-1 rounded bg-surface-subtle text-xs font-mono font-medium capitalize">
                              {trigger.provider || 'trigger'}.{trigger.operationKey || 'event'}
                            </span>
                            {steps.map((step: any, idx: number) => (
                              <React.Fragment key={step.id || idx}>
                                <span className="material-symbols-outlined text-text-muted text-[16px]">
                                  arrow_forward
                                </span>
                                <span className="px-2.5 py-1 rounded bg-surface-subtle text-xs font-mono font-medium capitalize">
                                  {step.provider || 'action'}.{step.operationKey || 'step'}
                                </span>
                              </React.Fragment>
                            ))}
                          </div>
                        </td>

                        <td className="py-4 px-6">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              wf.status === 'active'
                                ? 'bg-status-success-bg text-status-success'
                                : wf.status === 'paused'
                                ? 'bg-status-warning-bg text-status-warning'
                                : 'bg-surface-subtle text-text-muted'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                wf.status === 'active'
                                  ? 'bg-status-success'
                                  : wf.status === 'paused'
                                  ? 'bg-status-warning'
                                  : 'bg-text-muted'
                              }`}
                            ></span>
                            <span className="capitalize">{wf.status}</span>
                          </span>
                        </td>

                        <td className="py-4 px-6 text-xs text-text-secondary font-mono">
                          {new Date(wf.updatedAt).toLocaleDateString()}
                        </td>

                        <td className="py-4 px-6 text-right">
                          <div className="flex items-center justify-end gap-3">
                            <button
                              onClick={() => handleToggleStatus(wf)}
                              className="text-xs font-semibold text-text-secondary hover:text-text-primary transition-colors"
                              title={wf.status === 'active' ? 'Pause' : 'Activate'}
                            >
                              {wf.status === 'active' ? 'Pause' : 'Resume'}
                            </button>

                            <Link
                              href={`/workflows/${wf.id}/edit`}
                              className="text-xs font-semibold text-text-primary hover:underline"
                            >
                              Edit
                            </Link>

                            <button
                              onClick={() => handleDelete(wf.id, wf.name)}
                              className="text-xs font-semibold text-status-error hover:underline transition-colors"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
