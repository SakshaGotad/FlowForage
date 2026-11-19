'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { analyticsApi, integrationsApi } from '@/lib/api';

export default function DashboardPage() {
  const router = useRouter();
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [integrations, setIntegrations] = useState<any[]>([]);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [dashboardData, appList] = await Promise.all([
          analyticsApi.getDashboard().catch(() => null),
          integrationsApi.list().catch(() => []),
        ]);
        setMetrics(dashboardData);
        setIntegrations(appList || []);
      } catch (e) {
        console.error('Failed to load dashboard data', e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const totalWorkflows = metrics?.totalWorkflows ?? 0;
  const activeWorkflows = metrics?.activeWorkflows ?? 0;
  const successfulExecutions = metrics?.successfulExecutions ?? 0;
  const failedExecutions = metrics?.failedExecutions ?? 0;
  const dailyActivity = metrics?.dailyActivity ?? [];
  const recentWorkflows = metrics?.recentWorkflows ?? [];

  return (
    <AppShell>
      <div className="flex flex-col w-full max-w-7xl mx-auto">
        {/* Top Greeting & Action Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-bold tracking-tight text-text-primary flex items-center gap-2">
              Good day, Developer. <span className="select-none">⚡</span>
            </h1>
            <p className="text-sm text-text-secondary">
              Here’s what’s happening with your automations across FlowForage.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/workflows/new"
              className="h-9 px-4 bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-semibold text-sm rounded-lg shadow-sm transition-colors flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>Create Workflow</span>
            </Link>
          </div>
        </div>

        {/* 4 KPI Metric Overview Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
          {/* Card 1: Total Workflows */}
          <Link
            href="/workflows"
            className="bg-surface-card rounded-xl p-5 border border-border-subtle shadow-sm hover:border-border-hover transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-status-neutral-bg flex items-center justify-center text-text-secondary group-hover:bg-[#E7E2EC] transition-colors">
                <span className="material-symbols-outlined text-[24px]">
                  account_tree
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-bold text-text-primary font-mono leading-none mb-1">
                  {loading ? '...' : totalWorkflows}
                </span>
                <span className="text-xs font-medium text-text-secondary">
                  Total Workflows
                </span>
              </div>
            </div>
            <span className="material-symbols-outlined text-text-muted group-hover:text-text-primary group-hover:translate-x-0.5 transition-all text-[20px]">
              chevron_right
            </span>
          </Link>

          {/* Card 2: Active Workflows */}
          <Link
            href="/workflows"
            className="bg-surface-card rounded-xl p-5 border border-border-subtle shadow-sm hover:border-border-hover transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-brand-lime-soft flex items-center justify-center text-status-success group-hover:bg-[#E3ECCD] transition-colors">
                <span className="material-symbols-outlined text-[24px]">
                  play_arrow
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-bold text-text-primary font-mono leading-none mb-1">
                  {loading ? '...' : activeWorkflows}
                </span>
                <span className="text-xs font-medium text-text-secondary">
                  Active Workflows
                </span>
              </div>
            </div>
            <span className="material-symbols-outlined text-text-muted group-hover:text-text-primary group-hover:translate-x-0.5 transition-all text-[20px]">
              chevron_right
            </span>
          </Link>

          {/* Card 3: Successful Executions */}
          <Link
            href="/executions"
            className="bg-surface-card rounded-xl p-5 border border-border-subtle shadow-sm hover:border-border-hover transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-status-success-bg flex items-center justify-center text-status-success group-hover:bg-[#DEEDE0] transition-colors">
                <span className="material-symbols-outlined text-[24px]">
                  check_circle
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-bold text-text-primary font-mono leading-none mb-1">
                  {loading ? '...' : successfulExecutions.toLocaleString()}
                </span>
                <span className="text-xs font-medium text-text-secondary">
                  Successful Runs
                </span>
              </div>
            </div>
            <span className="material-symbols-outlined text-text-muted group-hover:text-text-primary group-hover:translate-x-0.5 transition-all text-[20px]">
              chevron_right
            </span>
          </Link>

          {/* Card 4: Failed Executions */}
          <Link
            href="/executions"
            className="bg-surface-card rounded-xl p-5 border border-border-subtle shadow-sm hover:border-border-hover transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-status-error-bg flex items-center justify-center text-status-error group-hover:bg-[#F5DBDB] transition-colors">
                <span className="material-symbols-outlined text-[24px]">
                  error
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-bold text-text-primary font-mono leading-none mb-1">
                  {loading ? '...' : failedExecutions}
                </span>
                <span className="text-xs font-medium text-text-secondary">
                  Failed Runs
                </span>
              </div>
            </div>
            <span className="material-symbols-outlined text-text-muted group-hover:text-text-primary group-hover:translate-x-0.5 transition-all text-[20px]">
              chevron_right
            </span>
          </Link>
        </div>

        {/* Primary Grid: 8 Cols (Activity + Workflows) & 4 Cols (Integrations) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column (8 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            {/* 14-Day Activity Chart Card */}
            <div className="bg-surface-card rounded-xl p-6 border border-border-subtle shadow-sm flex flex-col">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-border-subtle/50 gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-semibold text-lg text-text-primary">
                      Execution Activity
                    </h2>
                    <span
                      className="material-symbols-outlined text-text-muted text-[16px] cursor-help"
                      title="Daily workflow execution volume aggregated across active integrations"
                    >
                      info
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary">
                    Workflow runs over the last 14 days
                  </p>
                </div>

                <div className="flex items-center gap-4 text-xs font-medium">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-brand-lime"></span>
                    <span className="text-text-secondary">
                      Successful (
                      <span className="font-mono text-text-primary font-semibold">
                        {successfulExecutions}
                      </span>
                      )
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-status-error"></span>
                    <span className="text-text-secondary">
                      Failed (
                      <span className="font-mono text-text-primary font-semibold">
                        {failedExecutions}
                      </span>
                      )
                    </span>
                  </div>
                </div>
              </div>

              {/* Histogram visualization */}
              <div className="w-full mt-4 pt-2 overflow-x-auto">
                <div className="min-w-[560px] h-48 flex items-end justify-between gap-2 px-2 pb-6 border-b border-border-subtle relative">
                  {dailyActivity.map((day: any, idx: number) => {
                    const total = day.successCount + day.failedCount;
                    const maxBarHeight = 120;
                    const successHeight = Math.min(
                      maxBarHeight,
                      Math.max(6, (day.successCount || 0) * 8),
                    );
                    const errorHeight = Math.min(
                      maxBarHeight,
                      (day.failedCount || 0) * 8,
                    );

                    return (
                      <div
                        key={idx}
                        className="flex-1 flex flex-col items-center group relative cursor-pointer"
                      >
                        <div className="w-full max-w-[28px] flex flex-col justify-end items-center h-36">
                          {errorHeight > 0 && (
                            <div
                              className="w-full bg-status-error rounded-t-xs"
                              style={{ height: `${errorHeight}px` }}
                            ></div>
                          )}
                          <div
                            className={`w-full ${
                              total === 0 ? 'bg-surface-subtle' : 'bg-brand-lime'
                            } rounded-t-sm transition-all group-hover:brightness-95`}
                            style={{
                              height: total === 0 ? '6px' : `${successHeight}px`,
                            }}
                          ></div>
                        </div>

                        {/* Tooltip */}
                        <div className="absolute -top-7 px-2 py-0.5 rounded bg-sidebar-bg text-sidebar-text font-mono text-[10px] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-20 shadow-md">
                          {day.label}: {day.successCount} runs
                          {day.failedCount > 0
                            ? ` · ${day.failedCount} err`
                            : ''}
                        </div>

                        <span className="text-[10px] font-mono text-text-muted mt-2">
                          {day.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Recent Workflows Table Panel */}
            <div className="bg-surface-card rounded-xl p-6 border border-border-subtle shadow-sm flex flex-col">
              <div className="flex items-center justify-between pb-4">
                <div>
                  <h2 className="font-semibold text-lg text-text-primary">
                    Recent Workflows
                  </h2>
                  <p className="text-xs text-text-secondary">
                    Your latest configured automations
                  </p>
                </div>
                <Link
                  href="/workflows"
                  className="text-xs font-semibold text-text-secondary hover:text-text-primary transition-colors flex items-center gap-1 group"
                >
                  <span>View all workflows</span>
                  <span className="material-symbols-outlined text-[16px] group-hover:translate-x-0.5 transition-transform">
                    arrow_forward
                  </span>
                </Link>
              </div>

              {recentWorkflows.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center bg-surface-subtle/30 rounded-lg border border-dashed border-border-subtle">
                  <span className="material-symbols-outlined text-text-muted text-[32px] mb-2">
                    account_tree
                  </span>
                  <p className="text-sm font-medium text-text-primary mb-1">
                    No workflows yet
                  </p>
                  <p className="text-xs text-text-secondary mb-4">
                    Get started by creating your first automated connection.
                  </p>
                  <Link
                    href="/workflows/new"
                    className="px-3 py-1.5 rounded-lg bg-brand-lime text-sidebar-bg text-xs font-semibold hover:bg-brand-lime-hover transition-colors"
                  >
                    + Create First Workflow
                  </Link>
                </div>
              ) : (
                <div className="w-full overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-subtle text-text-secondary text-[11px] font-semibold uppercase tracking-wider rounded-lg">
                        <th className="py-2.5 px-4 rounded-l-lg">Workflow</th>
                        <th className="py-2.5 px-4">Trigger → Action</th>
                        <th className="py-2.5 px-4">Last Run</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4 rounded-r-lg text-right"></th>
                      </tr>
                    </thead>
                    <tbody className="text-sm divide-y divide-border-subtle/50">
                      {recentWorkflows.map((wf: any) => (
                        <tr
                          key={wf.id}
                          className="hover:bg-surface-subtle/40 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <span className="font-medium text-text-primary">
                              {wf.name}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded bg-surface-subtle text-[11px] font-mono text-text-primary capitalize">
                                {wf.triggerProvider}
                              </span>
                              <span className="material-symbols-outlined text-text-muted text-[14px]">
                                arrow_forward
                              </span>
                              <span className="px-2 py-0.5 rounded bg-surface-subtle text-[11px] font-mono text-text-primary capitalize">
                                {wf.actionProviders?.[0] || 'step'}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-text-secondary font-mono">
                            {wf.lastRunAt
                              ? new Date(wf.lastRunAt).toLocaleTimeString()
                              : 'Never'}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                wf.status === 'active'
                                  ? 'bg-status-success-bg text-status-success'
                                  : 'bg-status-warning-bg text-status-warning'
                              }`}
                            >
                              {wf.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Link
                              href={`/workflows/${wf.id}/edit`}
                              className="text-text-secondary hover:text-text-primary text-xs font-semibold"
                            >
                              Edit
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

          {/* Right Column (4 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            {/* Connected Applications Card */}
            <div className="bg-surface-card rounded-xl p-6 border border-border-subtle shadow-sm flex flex-col">
              <div className="flex items-center justify-between pb-4 border-b border-border-subtle/50">
                <div>
                  <h2 className="font-semibold text-lg text-text-primary">
                    Supported Apps
                  </h2>
                  <p className="text-xs text-text-secondary">
                    {integrations.length} integrations available
                  </p>
                </div>
                <Link
                  href="/integrations"
                  className="text-xs font-semibold text-text-secondary hover:text-text-primary"
                >
                  Manage
                </Link>
              </div>

              <div className="flex flex-col gap-3 mt-4">
                {integrations.map((app) => (
                  <div
                    key={app.key}
                    className="flex items-center justify-between p-3 rounded-lg bg-surface-subtle/40 hover:bg-surface-subtle transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-surface-card border border-border-subtle flex items-center justify-center font-bold text-xs capitalize">
                        {app.key.slice(0, 2)}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs font-semibold text-text-primary">
                          {app.displayName}
                        </span>
                        <span className="text-[10px] text-text-secondary font-mono">
                          {app.authType}
                        </span>
                      </div>
                    </div>
                    <Link
                      href="/integrations"
                      className="text-xs text-text-secondary hover:text-text-primary font-medium"
                    >
                      Connect
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
