'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  integrationsApi,
  connectionsApi,
  workflowsApi,
  getStoredUser,
  clearStoredUser,
  isUserOnboarded,
  setUserOnboarded,
} from '@/lib/api';

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [userId, setUserId] = useState<string | null>(null);

  // User state
  const [name, setName] = useState('');
  const [role, setRole] = useState('engineering');
  const [workspaceName, setWorkspaceName] = useState('Personal Workspace');

  // Integrations state
  const [integrations, setIntegrations] = useState<any[]>([]);
  const [selectedApp, setSelectedApp] = useState<string>('github');
  const [manualToken, setManualToken] = useState('');
  const [connectedApps, setConnectedApps] = useState<string[]>([]);
  const [connecting, setConnecting] = useState(false);
  const [connMessage, setConnMessage] = useState<string | null>(null);

  // Template state
  const [selectedTemplate, setSelectedTemplate] = useState('github-todoist');

  useEffect(() => {
    const stored = getStoredUser();
    if (!stored) {
      clearStoredUser();
      router.replace('/login');
      return;
    }

    if (isUserOnboarded(stored.id)) {
      setUserOnboarded(stored.id);
      router.replace('/dashboard');
      return;
    }

    setUserId(stored.id);
    if (stored.name) setName(stored.name);

    // Load available integrations
    integrationsApi.list().then((list) => {
      setIntegrations(list || []);
    }).catch(() => {});
  }, [router]);

  const handleConnectApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualToken) return;

    setConnecting(true);
    setConnMessage(null);

    try {
      await connectionsApi.createManual({
        provider: selectedApp,
        name: `${selectedApp.toUpperCase()} Connection`,
        credentials: {
          accessToken: manualToken,
          apiKey: manualToken,
        },
      });

      setConnectedApps((prev) => [...prev, selectedApp]);
      setConnMessage(`Successfully connected ${selectedApp.toUpperCase()}!`);
      setManualToken('');
    } catch (err: any) {
      setConnMessage(`Connection failed: ${err.message}`);
    } finally {
      setConnecting(false);
    }
  };

  const handleFinishOnboarding = async () => {
    if (userId) {
      setUserOnboarded(userId);
    }

    // If starter template selected, create the starter workflow
    if (selectedTemplate === 'github-todoist') {
      try {
        await workflowsApi.create({
          name: 'Sync GitHub Issues to Todoist',
          description: 'Created during onboarding: sync open GitHub issues directly into Todoist tasks.',
          status: 'active',
          trigger: {
            provider: 'github',
            operationKey: 'issue.created',
          },
          steps: [
            {
              id: 'create_todoist_task',
              provider: 'todoist',
              operationKey: 'task.create',
              inputMapping: {
                content: '{{trigger.output.issue.title}}',
                description: 'Issue #{{trigger.output.issue.number}}: {{trigger.output.issue.body}}',
                project: 'Inbox',
              },
            },
          ],
        });
      } catch (e) {
        console.error('Template workflow creation error:', e);
      }
    }

    router.push('/dashboard');
  };

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-2xl bg-surface-card rounded-2xl border border-border-subtle shadow-xl overflow-hidden flex flex-col">
        {/* Top Progress Header */}
        <div className="p-6 bg-sidebar-bg text-sidebar-text border-b border-[#3A3542] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-brand-lime flex items-center justify-center text-sidebar-bg font-bold text-sm">
              FF
            </div>
            <div>
              <h2 className="text-sm font-semibold tracking-tight">
                FlowForage Onboarding
              </h2>
              <p className="text-[11px] text-sidebar-text-muted">
                Step {step} of 4
              </p>
            </div>
          </div>

          {/* Stepper Dots + Sign Out */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4].map((s) => (
                <div
                  key={s}
                  className={`w-2.5 h-2.5 rounded-full transition-colors ${
                    s === step
                      ? 'bg-brand-lime ring-2 ring-brand-lime/40'
                      : s < step
                      ? 'bg-brand-lime'
                      : 'bg-[#4E4758]'
                  }`}
                ></div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                clearStoredUser();
                router.replace('/login');
              }}
              className="text-[11px] font-medium text-sidebar-text-muted hover:text-sidebar-text px-2 py-1 rounded border border-[#4E4758] transition-colors"
            >
              Sign out
            </button>
          </div>
        </div>

        {/* ===================================================================
            STEP 1: Profile & Persona
        =================================================================== */}
        {step === 1 && (
          <div className="p-8 flex flex-col gap-6 animate-in fade-in duration-200">
            <div>
              <h3 className="text-xl font-bold text-text-primary">
                Welcome to FlowForage!
              </h3>
              <p className="text-xs text-text-secondary mt-1">
                Tell us a bit about yourself so we can customize your automation workspace.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-text-primary mb-1.5">
                  Your Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jane Developer"
                  className="w-full h-10 px-3 rounded-lg bg-surface-subtle/30 border border-border-subtle text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-text-secondary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-primary mb-2">
                  What is your primary focus?
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { key: 'engineering', label: 'Engineering & DevOps', desc: 'Sync issues, PRs & alerts' },
                    { key: 'product', label: 'Product & Tasks', desc: 'Manage roadmaps & tickets' },
                    { key: 'operations', label: 'Team Operations', desc: 'Automate team notifications' },
                    { key: 'personal', label: 'Personal Productivity', desc: 'Connect day-to-day apps' },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setRole(item.key)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        role === item.key
                          ? 'border-brand-lime bg-brand-lime-soft/40 shadow-xs'
                          : 'border-border-subtle bg-surface-subtle/20 hover:border-text-secondary'
                      }`}
                    >
                      <div className="font-semibold text-xs text-text-primary">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-text-secondary mt-0.5">
                        {item.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-border-subtle/50">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-5 py-2 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-semibold text-xs shadow-xs transition-colors"
              >
                Continue →
              </button>
            </div>
          </div>
        )}

        {/* ===================================================================
            STEP 2: Workspace Setup
        =================================================================== */}
        {step === 2 && (
          <div className="p-8 flex flex-col gap-6 animate-in fade-in duration-200">
            <div>
              <h3 className="text-xl font-bold text-text-primary">
                Configure your Workspace
              </h3>
              <p className="text-xs text-text-secondary mt-1">
                Your workspace holds all your workflow definitions, credentials, and run logs.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-text-primary mb-1.5">
                  Workspace Name
                </label>
                <input
                  type="text"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder="e.g. Acme Production"
                  className="w-full h-10 px-3 rounded-lg bg-surface-subtle/30 border border-border-subtle text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-text-secondary"
                />
              </div>

              <div className="p-4 rounded-xl bg-surface-subtle/40 border border-border-subtle text-xs text-text-secondary leading-relaxed">
                <div className="font-semibold text-text-primary mb-1">
                  🔒 Enterprise-grade credential encryption
                </div>
                All third-party credentials (API keys, bot tokens, OAuth tokens) stored in this workspace are encrypted with AES-256-GCM at rest and never shared between users.
              </div>
            </div>

            <div className="flex justify-between pt-4 border-t border-border-subtle/50">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-text-secondary hover:text-text-primary"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-5 py-2 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-semibold text-xs shadow-xs transition-colors"
              >
                Continue →
              </button>
            </div>
          </div>
        )}

        {/* ===================================================================
            STEP 3: Connect First Application
        =================================================================== */}
        {step === 3 && (
          <div className="p-8 flex flex-col gap-6 animate-in fade-in duration-200">
            <div>
              <h3 className="text-xl font-bold text-text-primary">
                Connect your First Application
              </h3>
              <p className="text-xs text-text-secondary mt-1">
                Select an app to connect right now, or continue to skip for later.
              </p>
            </div>

            {connMessage && (
              <div className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 ${
                connMessage.includes('Success')
                  ? 'bg-status-success-bg text-status-success'
                  : 'bg-status-error-bg text-status-error'
              }`}>
                <span className="material-symbols-outlined text-[16px]">
                  {connMessage.includes('Success') ? 'check_circle' : 'error'}
                </span>
                <span>{connMessage}</span>
              </div>
            )}

            {/* Apps Picker */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { key: 'github', name: 'GitHub', desc: 'Repos, Issues, PRs' },
                { key: 'todoist', name: 'Todoist', desc: 'Tasks & Projects' },
                { key: 'slack', name: 'Slack', desc: 'Channels & Messages' },
                { key: 'linear', name: 'Linear', desc: 'Issue Tracking' },
                { key: 'discord', name: 'Discord', desc: 'Bots & Webhooks' },
                { key: 'notion', name: 'Notion', desc: 'Databases & Pages' },
              ].map((app) => {
                const isConn = connectedApps.includes(app.key);
                return (
                  <button
                    key={app.key}
                    type="button"
                    onClick={() => {
                      setSelectedApp(app.key);
                      setConnMessage(null);
                    }}
                    className={`p-3 rounded-xl border text-left transition-all relative ${
                      selectedApp === app.key
                        ? 'border-brand-lime bg-brand-lime-soft/40 shadow-xs'
                        : 'border-border-subtle bg-surface-subtle/20 hover:border-text-secondary'
                    }`}
                  >
                    {isConn && (
                      <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-status-success"></span>
                    )}
                    <div className="font-semibold text-xs text-text-primary capitalize">
                      {app.name}
                    </div>
                    <div className="text-[10px] text-text-secondary mt-0.5">
                      {app.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Connection Options for Selected App */}
            <div className="flex flex-col gap-3">
              {['github', 'slack', 'linear', 'notion'].includes(selectedApp) && (
                <div className="p-4 rounded-xl bg-surface-subtle/40 border border-border-subtle flex flex-col gap-2.5">
                  <label className="text-xs font-semibold text-text-primary capitalize">
                    Method 1: 1-Click OAuth 2.0
                  </label>
                  <p className="text-[11px] text-text-secondary">
                    Authorize FlowForage directly through {selectedApp.toUpperCase()}&apos;s secure login window.
                  </p>
                  <a
                    href={connectionsApi.getOAuthConnectUrl(selectedApp)}
                    className="w-full h-9 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-semibold text-xs transition-colors flex items-center justify-center gap-2 shadow-xs"
                  >
                    <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                    <span className="capitalize">Connect with {selectedApp}</span>
                  </a>
                </div>
              )}

              {/* Manual Token Fallback */}
              <form onSubmit={handleConnectApp} className="p-4 rounded-xl bg-surface-subtle/40 border border-border-subtle flex flex-col gap-3">
                <label className="text-xs font-semibold text-text-primary capitalize">
                  {['github', 'slack', 'linear', 'notion'].includes(selectedApp)
                    ? 'Method 2: Personal Access Token / API Key'
                    : `Enter ${selectedApp.toUpperCase()} API Key / Token`}
                </label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    placeholder={`Paste ${selectedApp.toUpperCase()} Token or Key`}
                    value={manualToken}
                    onChange={(e) => setManualToken(e.target.value)}
                    className="flex-1 h-9 px-3 rounded-lg bg-surface-card border border-border-subtle text-xs text-text-primary font-mono placeholder:text-text-muted focus:outline-none focus:border-text-secondary"
                  />
                  <button
                    type="submit"
                    disabled={connecting || !manualToken}
                    className="px-4 h-9 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-semibold text-xs transition-colors disabled:opacity-50"
                  >
                    {connecting ? 'Saving...' : 'Connect'}
                  </button>
                </div>
                <p className="text-[10px] text-text-muted">
                  Encrypted at rest with AES-256-GCM.
                </p>
              </form>
            </div>

            <div className="flex justify-between pt-4 border-t border-border-subtle/50">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-text-secondary hover:text-text-primary"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="px-5 py-2 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-semibold text-xs shadow-xs transition-colors"
              >
                {connectedApps.length > 0 ? 'Continue →' : 'Skip & Continue →'}
              </button>
            </div>
          </div>
        )}

        {/* ===================================================================
            STEP 4: Starter Automation Template
        =================================================================== */}
        {step === 4 && (
          <div className="p-8 flex flex-col gap-6 animate-in fade-in duration-200">
            <div>
              <h3 className="text-xl font-bold text-text-primary">
                Pick your Starter Workflow
              </h3>
              <p className="text-xs text-text-secondary mt-1">
                Choose a pre-configured workflow template to see FlowForage in action.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {[
                {
                  id: 'github-todoist',
                  title: 'GitHub Issues ➔ Todoist Tasks',
                  desc: 'When an issue is opened on GitHub, automatically create a task on Todoist with mapped title and body.',
                  badge: 'Recommended',
                },
                {
                  id: 'slack-linear',
                  title: 'Slack Messages ➔ Linear Issues',
                  desc: 'Convert critical customer support messages in Slack channels into trackable Linear engineering issues.',
                  badge: 'Popular',
                },
                {
                  id: 'scratch',
                  title: 'Start with an Empty Canvas',
                  desc: 'Build your automation from scratch using our drag-and-drop workflow canvas.',
                  badge: 'Blank',
                },
              ].map((tmpl) => (
                <div
                  key={tmpl.id}
                  onClick={() => setSelectedTemplate(tmpl.id)}
                  className={`p-4 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                    selectedTemplate === tmpl.id
                      ? 'border-brand-lime bg-brand-lime-soft/30 shadow-xs'
                      : 'border-border-subtle bg-surface-subtle/20 hover:border-text-secondary'
                  }`}
                >
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-text-primary">
                        {tmpl.title}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-brand-lime-soft text-status-success">
                        {tmpl.badge}
                      </span>
                    </div>
                    <span className="text-xs text-text-secondary mt-1">
                      {tmpl.desc}
                    </span>
                  </div>

                  <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                    selectedTemplate === tmpl.id
                      ? 'border-brand-lime bg-brand-lime text-sidebar-bg'
                      : 'border-border-subtle'
                  }`}>
                    {selectedTemplate === tmpl.id && (
                      <span className="material-symbols-outlined text-[14px]">
                        check
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-between pt-4 border-t border-border-subtle/50">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-text-secondary hover:text-text-primary"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={handleFinishOnboarding}
                className="px-6 py-2.5 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-bold text-xs shadow-sm transition-colors flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">
                  rocket_launch
                </span>
                <span>Complete Setup & Launch</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
